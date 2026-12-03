// Edge Function "wompi-webhook" · AcademIA Colombia
// Recibe los eventos de Wompi y verifica su firma. Si el pago fue aprobado:
//   1. crea la cuenta del estudiante con una contraseña provisional (o usa la que ya tiene),
//   2. lo matricula en todos los cursos pagados,
//   3. emite la factura,
//   4. envía el correo de bienvenida (usuario, contraseña provisional, enlace al aula y factura en PDF)
//      desde contacto@academia-ia.cl mediante el Apps Script de correo.
// Si algo falla responde 500 y Wompi reintenta; cada paso es idempotente.
import { createClient } from "npm:@supabase/supabase-js@2";

const ok = (msg = "ok") => new Response(msg, { status: 200 });

const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y", "e", "da", "van", "von"]);
const nombrePropio = (t: unknown) => String(t || "").replace(/\s+/g, " ").trim().toLowerCase().split(" ")
  .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p.split("-").map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join("-")))
  .filter(Boolean).join(" ");

async function sha256(texto: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const valorEn = (obj: Record<string, unknown>, ruta: string) =>
  ruta.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);

const ESTADOS: Record<string, string> = { APPROVED: "aprobado", DECLINED: "rechazado", VOIDED: "anulado", ERROR: "error" };

// Contraseña provisional legible: 3 bloques de 4 (sin 0/O, 1/l/I), con mayúscula, minúscula y número
function claveProvisional() {
  const may = "ABCDEFGHJKMNPQRSTUVWXYZ", min = "abcdefghjkmnpqrstuvwxyz", num = "23456789", todo = may + min + num;
  const r = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  let c = "";
  do { c = Array.from({ length: 12 }, () => r(todo)).join(""); }
  while (!/[A-Z]/.test(c) || !/[a-z]/.test(c) || !/\d/.test(c));
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const secreto = (Deno.env.get("WOMPI_EVENTS_SECRET") || "").trim(); // sin espacios ni saltos al pegar
  if (!secreto) return new Response("Sin configurar", { status: 503 });

  let ev: Record<string, any>;
  try { ev = await req.json(); } catch { return new Response("JSON inválido", { status: 400 }); }

  // Verificar que el evento viene de Wompi (checksum firmado con el secreto de eventos)
  const props: string[] = ev?.signature?.properties || [];
  const cadena = props.map((p) => String(valorEn(ev.data || {}, p) ?? "")).join("") + String(ev.timestamp ?? "") + secreto;
  const esperado = await sha256(cadena);
  if (!ev?.signature?.checksum || esperado.toLowerCase() !== String(ev.signature.checksum).toLowerCase()) {
    return new Response("Firma inválida", { status: 401 });
  }
  if (ev.event !== "transaction.updated") return ok("ignorado");

  const tx = ev.data?.transaction || {};
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: pago } = await db.from("pagos").select("*").eq("referencia", tx.reference).maybeSingle();
  if (!pago) return ok("referencia desconocida");
  if (pago.matriculado && pago.correo_estado === "enviado") return ok("ya procesado");
  const ahora = () => new Date().toISOString();
  const nota = (detalle: string) => db.from("pagos").update({ detalle, actualizado_en: ahora() }).eq("referencia", pago.referencia);

  let clave: string | null = null;
  let userId: string | null = pago.user_id;
  const { data: items } = await db.from("pago_items").select("curso_id, nombre, precio_cop").eq("referencia", pago.referencia);
  const cursos = items?.length ? items : [{ curso_id: pago.curso_id, nombre: null, precio_cop: pago.monto_cop }];

  if (!pago.matriculado) {
    const estado = ESTADOS[String(tx.status)] || "pendiente";
    const montoOk = Number(tx.amount_in_cents) === pago.monto_cop * 100 && tx.currency === "COP";
    if (estado === "aprobado" && !montoOk) {
      await db.from("pagos").update({ estado: "error", detalle: "El monto pagado no coincide con el precio", transaccion_id: tx.id,
        actualizado_en: ahora() }).eq("referencia", pago.referencia);
      return ok("monto distinto");
    }
    await db.from("pagos").update({ estado, transaccion_id: tx.id, metodo: tx.payment_method_type || null, actualizado_en: ahora() })
      .eq("referencia", pago.referencia);
    if (estado !== "aprobado") return ok(estado);

    // 1. Cuenta: la que ya existe con ese correo, o una nueva con contraseña provisional
    let nueva = false;
    const { data: perfil } = await db.from("user_roles").select("user_id, nombres, apellidos, documento_identidad")
      .ilike("email", pago.email).maybeSingle();
    if (perfil) {
      userId = perfil.user_id;
    } else {
      clave = claveProvisional();
      const { data: creado, error } = await db.auth.admin.createUser({
        email: pago.email, password: clave, email_confirm: true,
        user_metadata: { nombre: `${pago.nombres} ${pago.apellidos}`, nombres: pago.nombres, apellidos: pago.apellidos,
          cedula: pago.cedula, clave_provisional: true },
      });
      if (error || !creado?.user) {
        await nota("Pago aprobado; no se pudo crear la cuenta: " + (error?.message || "sin detalle"));
        return new Response("reintentar", { status: 500 });
      }
      userId = creado.user.id;
      nueva = true;
    }
    // Datos obligatorios para matricular (nombres, apellidos y cédula)
    const { data: p2 } = await db.from("user_roles").select("nombres, apellidos, documento_identidad").eq("user_id", userId).maybeSingle();
    if (!p2?.nombres || !p2?.apellidos || !p2?.documento_identidad) {
      const nom = p2?.nombres || nombrePropio(pago.nombres), ape = p2?.apellidos || nombrePropio(pago.apellidos);
      await db.from("user_roles").update({ nombres: nom, apellidos: ape, nombre: `${nom} ${ape}`,
        documento_identidad: p2?.documento_identidad || pago.cedula }).eq("user_id", userId);
    }

    // 2. Matrícula en todos los cursos pagados
    const { error: insError } = await db.from("inscripciones")
      .upsert(cursos.map((c) => ({ estudiante_id: userId, curso_id: c.curso_id, role_in_curso: "student" })),
              { onConflict: "estudiante_id,curso_id", ignoreDuplicates: true });
    if (insError) {
      await db.from("pagos").update({ user_id: userId, cuenta_nueva: nueva, detalle: "Pago aprobado; falta matricular: " + insError.message })
        .eq("referencia", pago.referencia);
      return new Response("reintentar", { status: 500 });
    }
    await db.from("pagos").update({ user_id: userId, matriculado: true, cuenta_nueva: nueva, detalle: null, actualizado_en: ahora() })
      .eq("referencia", pago.referencia);
    pago.cuenta_nueva = nueva;
  }

  // 3. Factura (si ya existe, la misma)
  const { data: factura, error: errFactura } = await db.rpc("facturar_pago", { p_referencia: pago.referencia });
  if (errFactura) await nota("Matriculado; la factura no se pudo emitir: " + errFactura.message);

  // 4. Correo de bienvenida
  const url = (Deno.env.get("CORREO_URL") || "").trim(), token = (Deno.env.get("CORREO_TOKEN") || "").trim();
  if (!url || !token) {
    await db.from("pagos").update({ correo_estado: "sin_configurar" }).eq("referencia", pago.referencia);
    return ok("matriculado; correo sin configurar");
  }
  if (pago.cuenta_nueva && !clave && userId) {
    // Reintento: la contraseña anterior nunca llegó al estudiante, se genera otra
    clave = claveProvisional();
    const { error } = await db.auth.admin.updateUserById(userId, { password: clave, user_metadata: { clave_provisional: true } });
    if (error) { await nota("No se pudo renovar la contraseña provisional: " + error.message); return new Response("reintentar", { status: 500 }); }
  }
  const sitio = (pago.sitio || Deno.env.get("SITE_URL") || "https://rdavidacostatorres-ux.github.io/academia-ia-co").replace(/\/$/, "");
  const nombresCursos = cursos.map((c) => c.nombre).filter(Boolean);
  if (!nombresCursos.length) {
    const { data: o } = await db.from("oferta_cursos").select("nombre").eq("slug", pago.slug).maybeSingle();
    if (o?.nombre) nombresCursos.push(o.nombre);
  }
  let enviado = false, detalle = "";
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token, tipo: "bienvenida", referencia: pago.referencia,
        para: pago.email, nombre: `${pago.nombres} ${pago.apellidos}`, nombres: pago.nombres,
        usuario: pago.email, clave, enlace: `${sitio}/index.html#login`, sitio,
        cursos: nombresCursos, total: pago.monto_cop, factura: factura || null,
      }),
    });
    const texto = await r.text();
    let res: Record<string, unknown> = {};
    try { res = JSON.parse(texto); } catch { /* respuesta no JSON */ }
    enviado = r.ok && res.ok === true;
    detalle = enviado ? "" : String(res.error || texto.slice(0, 200) || r.status);
  } catch (e) { detalle = String(e); }

  if (!enviado) {
    await db.from("pagos").update({ correo_estado: "error", detalle: "Matriculado; el correo no salió: " + detalle }).eq("referencia", pago.referencia);
    return new Response("reintentar correo", { status: 500 });
  }
  await db.from("pagos").update({ correo_estado: "enviado", correo_enviado_en: ahora(), detalle: errFactura ? "Correo enviado sin factura" : null })
    .eq("referencia", pago.referencia);
  return ok("matriculado, facturado y notificado");
});
