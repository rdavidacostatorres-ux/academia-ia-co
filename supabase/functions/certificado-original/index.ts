// Entrega el PDF original de un certificado de AcademIA cuando quien consulta
// demuestra tenerlo: código de integridad, clave de verificación o cédula del titular.
// El PDF sigue cifrado; la clave va en la cabecera x-clave para que el navegador lo abra.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-clave, x-certificado, x-carpeta",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  let id = "", prueba = "";
  try { ({ id, prueba } = await req.json()); } catch { return json({ error: "solicitud" }, 400); }
  if (!id || !prueba || String(id).length > 40 || String(prueba).length > 40) return json({ error: "solicitud" }, 400);

  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "?").split(",")[0].trim();
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc("abrir_certificado", { p_id: String(id), p_prueba: String(prueba), p_ip: ip });
  if (error) return json({ error: "registro" }, 502);
  const r = data?.[0];
  if (!r) return json({ error: "no_coincide" }, 403);
  if (r.limite) return json({ error: "limite" }, 429);
  if (!r.pdf_drive_id) return json({ clave: r.clave, carpeta: r.url_drive, sin_pdf: true });

  const res = await fetch(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(r.pdf_drive_id)}&export=download&confirm=t`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const esPdf = buf.length > 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
  if (!res.ok || !esPdf) return json({ error: "drive", clave: r.clave, carpeta: r.url_drive }, 502);
  return new Response(buf, {
    headers: {
      ...CORS,
      "Content-Type": "application/pdf",
      "Cache-Control": "no-store",
      "x-clave": r.clave,
      "x-certificado": r.id_certificado,
      "x-carpeta": r.url_drive || "",
    },
  });
});
