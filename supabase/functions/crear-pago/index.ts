// Edge Function "crear-pago" · AcademIA Colombia
// Registra la intención de pago de uno o varios cursos (carrito) y devuelve el enlace al checkout de Wompi
// (PSE, Nequi, tarjetas, Bancolombia). Los precios salen de la base de datos, nunca del navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => {
  // Deja en el registro el motivo de cada rechazo (los mensajes no llevan datos personales)
  if (status >= 400) console.warn(`crear-pago ${status}: ${(body as { error?: string })?.error ?? ""}`);
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
};

const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y", "e", "da", "van", "von"]);
// Mismo formato de nombres que el agente de certificados ("Díaz de la Hoz")
const nombrePropio = (t: unknown) => String(t || "").replace(/\s+/g, " ").trim().toLowerCase().split(" ")
  .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p.split("-").map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join("-")))
  .filter(Boolean).join(" ");

async function sha256(texto: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Sitios desde donde se puede pagar; el regreso de Wompi y el enlace del correo usan el mismo sitio
const SITIOS = ["https://rdavidacostatorres-ux.github.io/academia-ia-co", "https://academia-ia.co", "https://www.academia-ia.co"];
function sitioDe(volver: unknown) {
  const propio = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
  const permitidos = propio ? [propio, ...SITIOS] : SITIOS;
  try {
    const u = new URL(String(volver || ""));
    const base = (u.origin + u.pathname.replace(/\/[^/]*$/, "")).replace(/\/$/, "");
    if (permitidos.includes(base)) return base;
  } catch { /* sin URL de regreso */ }
  return permitidos[0];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const publicKey = (Deno.env.get("WOMPI_PUBLIC_KEY") || "").trim(); // sin espacios ni saltos al pegar
  const integridad = (Deno.env.get("WOMPI_INTEGRITY_SECRET") || "").trim();
  if (!publicKey || !integridad) {
    return json({ error: "Los pagos en línea se están configurando. Escríbenos por WhatsApp para inscribirte." }, 503);
  }
  // Revisión de las llaves (solo se registra el problema, nunca el valor)
  const modoPub = publicKey.startsWith("pub_test_") ? "test" : publicKey.startsWith("pub_prod_") ? "prod" : "?";
  const modoInt = integridad.startsWith("test_integrity_") ? "test" : integridad.startsWith("prod_integrity_") ? "prod" : "?";
  if (modoPub === "?" || modoInt === "?" || modoPub !== modoInt) {
    console.error(`Llaves de Wompi mal configuradas: pública=${modoPub}, integridad=${modoInt}, largo integridad=${integridad.length}`);
    return json({ error: "Los pagos en línea tienen un problema de configuración. Escríbenos por WhatsApp para inscribirte." }, 503);
  }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "Solicitud inválida" }, 400); }
  const limpiar = (t: unknown) => String(t || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const slugs = [...new Set((Array.isArray(b.items) ? b.items : [b.slug]).map((s) => String(s || "").trim()).filter(Boolean))];
  const nombres = nombrePropio(limpiar(b.nombres));
  const apellidos = nombrePropio(limpiar(b.apellidos));
  const cedula = String(b.cedula || "").replace(/\D/g, "");
  const email = String(b.email || "").trim().toLowerCase();
  const telefono = String(b.telefono || "").replace(/\D/g, "").slice(-10);
  if (!slugs.length) return json({ error: "Tu carrito está vacío" }, 400);
  if (slugs.length > 10) return json({ error: "Puedes pagar hasta 10 cursos a la vez" }, 400);
  if (!nombres || !apellidos) return json({ error: "Escribe tus nombres y apellidos completos" }, 400);
  if (cedula.length < 5 || cedula.length > 11) return json({ error: "Escribe un número de cédula válido" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Escribe un correo válido" }, 400);
  if (telefono.length !== 10) return json({ error: "Escribe un celular de 10 dígitos" }, 400);
  if (b.acepta !== true) return json({ error: "Debes aceptar el tratamiento de datos" }, 400);

  // Límite por conexión: evita que un robot llene la base con pagos falsos
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "?").split(",")[0].trim();
  const { data: excedido } = await db.rpc("_limite", { p_ip: ip, p_tipo: "pago", p_max: 15, p_min: 10 });
  if (excedido === true) return json({ error: "Hiciste muchos intentos seguidos. Espera unos minutos y vuelve a intentarlo." }, 429);

  const { data: ofertas } = await db.from("oferta_cursos").select("*").in("slug", slugs);
  const validas = (ofertas || []).filter((o) => o.activo && o.precio_cop > 0 && o.curso_id);
  if (validas.length !== slugs.length) {
    const faltan = slugs.filter((s) => !validas.some((o) => o.slug === s));
    const nombresFaltan = (ofertas || []).filter((o) => faltan.includes(o.slug)).map((o) => o.nombre);
    return json({ error: `${nombresFaltan.length ? nombresFaltan.join(", ") : "Uno de los cursos"} ya no está disponible para pago en línea. Quítalo del carrito.`, quitar: faltan }, 400);
  }

  // La cédula no puede pertenecer a otra cuenta
  const { data: dueno } = await db.from("user_roles").select("email").eq("documento_identidad", cedula).maybeSingle();
  if (dueno && String(dueno.email || "").toLowerCase() !== email) {
    return json({ error: "Esa cédula ya está registrada con otro correo. Usa ese correo o escríbenos por WhatsApp." }, 400);
  }
  // ¿Ya está matriculado en alguno?
  const { data: perfil } = await db.from("user_roles").select("user_id").ilike("email", email).maybeSingle();
  if (perfil) {
    const { data: ya } = await db.from("inscripciones").select("curso_id")
      .eq("estudiante_id", perfil.user_id).in("curso_id", validas.map((o) => o.curso_id));
    if (ya?.length) {
      const repetidos = validas.filter((o) => ya.some((i) => i.curso_id === o.curso_id));
      return json({ error: `Ya estás matriculado en ${repetidos.map((o) => o.nombre).join(", ")}. Quítalo del carrito e ingresa al aula virtual.`,
        quitar: repetidos.map((o) => o.slug) }, 400);
    }
  }

  // Los precios de la oferta son antes de IVA: se cobra subtotal + IVA (mismo redondeo que la factura)
  const { data: conf } = await db.from("facturacion_config").select("iva_pct").eq("id", true).maybeSingle();
  const ivaPct = Number(conf?.iva_pct || 0);
  const subtotal = validas.reduce((s, o) => s + o.precio_cop, 0);
  const iva = Math.round(subtotal * ivaPct / 100);
  const total = subtotal + iva;
  const sitio = sitioDe(b.volver);
  const referencia = `PAGO-${Date.now()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const centavos = total * 100;
  const { error } = await db.from("pagos").insert({
    referencia, slug: validas[0].slug, curso_id: validas[0].curso_id, nombres, apellidos, cedula, email, telefono,
    monto_cop: total, subtotal_cop: subtotal, iva_cop: iva, iva_pct: ivaPct, sitio,
  });
  if (error) return json({ error: "No se pudo iniciar el pago. Intenta de nuevo." }, 500);
  const { error: errItems } = await db.from("pago_items").insert(validas.map((o) => ({
    referencia, slug: o.slug, curso_id: o.curso_id, nombre: o.nombre, precio_cop: o.precio_cop,
  })));
  if (errItems) {
    await db.from("pagos").delete().eq("referencia", referencia);
    return json({ error: "No se pudo iniciar el pago. Intenta de nuevo." }, 500);
  }

  const firma = await sha256(`${referencia}${centavos}COP${integridad}`);
  const p = new URLSearchParams({
    "public-key": publicKey,
    currency: "COP",
    "amount-in-cents": String(centavos),
    reference: referencia,
    "signature:integrity": firma,
    "redirect-url": `${sitio}/index.html?pago=${encodeURIComponent(referencia)}`,
    "customer-data:email": email,
    "customer-data:full-name": `${nombres} ${apellidos}`,
    "customer-data:phone-number": telefono,
    "customer-data:phone-number-prefix": "+57",
    "customer-data:legal-id": cedula,
    "customer-data:legal-id-type": "CC",
  });
  return json({ referencia, subtotal, iva, total, url: `https://checkout.wompi.co/p/?${p.toString()}` });
});
