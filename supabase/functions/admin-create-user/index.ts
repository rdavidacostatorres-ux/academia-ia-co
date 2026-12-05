// Edge Function "admin-create-user" · AcademIA Colombia
// Crea usuarios desde Gestión (solo administradores) y les envía el correo de bienvenida con su usuario
// y contraseña temporal. Al primer ingreso el aula les pide crear su propia contraseña (clave_provisional).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Sitios desde donde se administra; el enlace del correo usa el mismo sitio
const SITIOS = ["https://rdavidacostatorres-ux.github.io/academia-ia-co", "https://academia-ia.co", "https://www.academia-ia.co"];
function sitioDe(volver: unknown) {
  const propio = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
  const permitidos = propio ? [propio, ...SITIOS] : SITIOS;
  try {
    const u = new URL(String(volver || ""));
    const base = (u.origin + u.pathname.replace(/\/[^/]*$/, "")).replace(/\/$/, "");
    if (permitidos.includes(base)) return base;
  } catch { /* sin sitio */ }
  return permitidos[0];
}

async function enviarBienvenida(d: Record<string, unknown>) {
  const url = (Deno.env.get("CORREO_URL") || "").trim(), token = (Deno.env.get("CORREO_TOKEN") || "").trim();
  if (!url || !token) return "sin_configurar";
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, tipo: "cuenta", ...d }) });
    const texto = await r.text();
    let res: Record<string, unknown> = {};
    try { res = JSON.parse(texto); } catch { /* respuesta no JSON */ }
    if (r.ok && res.ok === true) return "enviado";
    console.warn("Correo de bienvenida no enviado:", String(res.error || r.status));
    return "error";
  } catch (e) {
    console.warn("Correo de bienvenida no enviado:", String(e));
    return "error";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return json({ error: "Debes iniciar sesión" }, 401);

  const { data: perfil } = await admin.from("user_roles").select("role").eq("user_id", auth.user.id).maybeSingle();
  if (perfil?.role !== "admin") return json({ error: "Solo un administrador puede crear usuarios" }, 403);

  let body: { nombre?: string; nombres?: string; apellidos?: string; cedula?: string; email?: string; password?: string; role?: string; sitio?: string; enviar_correo?: boolean };
  try { body = await req.json(); } catch { return json({ error: "Solicitud inválida" }, 400); }
  const limpiar = (t: unknown) => String(t || "").replace(/\s+/g, " ").trim();
  const nombres = limpiar(body.nombres);
  const apellidos = limpiar(body.apellidos);
  const cedula = String(body.cedula || "").replace(/\D/g, "");
  const nombre = limpiar(`${nombres} ${apellidos}`) || limpiar(body.nombre);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const role = String(body.role || "student");
  if (!nombre || !email || password.length < 8 || !["student", "teacher", "admin"].includes(role)) {
    return json({ error: "Completa los datos y usa una contraseña de al menos 8 caracteres" }, 400);
  }
  if (role === "student" && (!nombres || !apellidos || cedula.length < 5 || cedula.length > 11)) {
    return json({ error: "Para estudiantes se requieren nombres, apellidos y cédula válida" }, 400);
  }
  if (cedula) {
    const { data: repetida } = await admin.from("user_roles").select("user_id").eq("documento_identidad", cedula).maybeSingle();
    if (repetida) return json({ error: "Esa cédula ya está registrada para otra persona" }, 400);
  }

  const { data: creado, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    // clave_provisional: al entrar, el aula le pide crear su propia contraseña
    user_metadata: { nombre, nombres, apellidos, cedula, clave_provisional: true },
  });
  if (error || !creado?.user) {
    const msg = /already|registered|exists/i.test(error?.message || "") ? "Ya existe un usuario con ese correo" : "No fue posible crear el usuario";
    return json({ error: msg }, 400);
  }

  const { error: rolError } = await admin.from("user_roles")
    .update({ role })  // nombres, apellidos y cédula ya los guardó (normalizados) el registro
    .eq("user_id", creado.user.id);
  if (rolError) return json({ error: "Usuario creado, pero no se pudo asignar el rol" }, 500);

  // Correo de bienvenida con el usuario y la contraseña temporal (se puede omitir con enviar_correo: false)
  let correo = "omitido";
  if (body.enviar_correo !== false) {
    const sitio = sitioDe(body.sitio);
    correo = await enviarBienvenida({
      para: email, nombre, nombres: nombres || nombre, usuario: email, clave: password, rol: role,
      sitio, enlace: `${sitio}/class.html`,
    });
  }

  return json({ user: { id: creado.user.id, email }, correo });
});
