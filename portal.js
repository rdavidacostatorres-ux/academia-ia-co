// AcademIA · portada: agente de verificación de certificados y pagos PSE (Wompi)
import { supabase } from './supabase-client.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = iso => {
  try { return new Date(iso).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' }); }
  catch { return ''; }
};

/* ---------------- Agente de verificación ---------------- */
const chat = $('verifyChat');
const verifyForm = $('verifyForm');
const verifyInput = $('verifyInput');

function decir(html, quien = 'agente') {
  const burbuja = document.createElement('div');
  burbuja.className = `verify-msg verify-${quien}`;
  burbuja.innerHTML = html;
  chat.appendChild(burbuja);
  chat.scrollTop = chat.scrollHeight;
  return burbuja;
}

async function verificar(codigo) {
  const limpio = String(codigo || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!limpio) return;
  decir(esc(limpio), 'usuario');
  if (!/^(ACAD-\d{4}-\d{4}|[A-Z2-7]{5}-[A-Z2-7]{5})$/.test(limpio)) {
    decir('Ese formato no corresponde a un certificado de AcademIA. Escribe el <strong>ID</strong> (por ejemplo, ACAD-2026-0011) o el <strong>código de integridad</strong> (por ejemplo, 7KQ2M-X4PTA) que aparecen junto al QR.');
    return;
  }
  const pensando = decir('<span class="verify-typing">Consultando el registro oficial…</span>');
  const { data, error } = await supabase.rpc('validar_certificado', { p_codigo: limpio });
  pensando.remove();
  const c = data?.[0];
  if (error) {
    decir('No pude consultar el registro en este momento. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.');
    return;
  }
  if (!c) {
    decir(`<strong class="verify-bad">✕ No encontrado.</strong> No hay un certificado emitido con <strong>${esc(limpio)}</strong>. Revisa que lo hayas escrito igual que en el documento. Si el papel dice que es de AcademIA y no aparece aquí, no lo des por válido y escríbenos.`);
    return;
  }
  if (c.estado === 'revocado') {
    decir(`<strong class="verify-bad">✕ Certificado REVOCADO.</strong> El certificado ${esc(c.id_certificado || limpio)} fue anulado por AcademIA y no tiene validez.`);
    return;
  }
  decir(`<strong class="verify-ok">✓ Certificado válido.</strong>
    <dl class="verify-data">
      <dt>ID</dt><dd>${esc(c.id_certificado || '')}</dd>
      <dt>Titular</dt><dd>${esc(c.nombre_estudiante || '')}</dd>
      <dt>Documento</dt><dd>${esc(c.documento_identidad || '')}</dd>
      <dt>Curso</dt><dd>${esc(c.nombre_curso || '')}</dd>
      <dt>Emitido</dt><dd>${esc(c.emitido_en ? fecha(c.emitido_en) : (c.fecha_texto || ''))}</dd>
      ${c.vigente_hasta ? `<dt>Vigente hasta</dt><dd>${esc(c.vigente_hasta)}</dd>` : ''}
      <dt>Código</dt><dd>${esc(c.codigo || '')}</dd>
    </dl>
    Compara estos datos con el documento físico: deben coincidir exactamente.
    ${c.url_drive ? `<a class="verify-link" href="${esc(c.url_drive)}" target="_blank" rel="noopener">Ver la carpeta oficial de verificación ↗</a>` : ''}`);
}

if (chat && verifyForm) {
  decir('Hola, soy el agente de verificación de AcademIA. Escribe el <strong>ID del certificado</strong> o su <strong>código de integridad</strong> y te digo si es auténtico.');
  verifyForm.addEventListener('submit', event => {
    event.preventDefault();
    const valor = verifyInput.value;
    verifyInput.value = '';
    verificar(valor);
  });
  const desdeUrl = new URLSearchParams(location.search).get('verificar');
  if (desdeUrl) {
    document.getElementById('verificar')?.scrollIntoView();
    verificar(desdeUrl);
  }
}

/* ---------------- Pagos PSE ---------------- */
const pagoDialog = $('pagoDialog');
const pagoForm = $('pagoForm');
const pagoStatus = $('pagoStatus');
let ofertas = new Map();

const pesos = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

async function cargarOfertas() {
  const { data } = await supabase.from('oferta_cursos').select('slug, nombre, precio_cop');
  ofertas = new Map((data || []).map(o => [o.slug, o]));
  document.querySelectorAll('[data-pagar]').forEach(boton => {
    const oferta = ofertas.get(boton.dataset.pagar);
    if (!oferta) return;
    boton.hidden = false;
    boton.querySelector('.pay-price').textContent = pesos(oferta.precio_cop);
    boton.addEventListener('click', () => abrirPago(oferta));
  });
}

function abrirPago(oferta) {
  pagoForm.reset();
  pagoForm.hidden = false;
  pagoForm.elements.slug.value = oferta.slug;
  $('pagoCurso').textContent = oferta.nombre;
  $('pagoPrecio').textContent = pesos(oferta.precio_cop);
  $('pagoTitulo').textContent = 'Inscríbete y paga en línea';
  pagoStatus.textContent = '';
  pagoDialog.showModal();
  pagoForm.elements.nombres.focus();
}

pagoForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!pagoForm.reportValidity()) return;
  const f = pagoForm.elements;
  const boton = pagoForm.querySelector('button[type="submit"]');
  const textoBoton = boton.textContent;
  let items = [];
  try { items = JSON.parse(pagoForm.dataset.items || '[]'); } catch { /* sin carrito */ }
  if (!items.length && f.slug.value) items = [f.slug.value];
  boton.disabled = true;
  boton.textContent = 'Preparando el pago…';
  pagoStatus.textContent = '';
  const { data, error } = await supabase.functions.invoke('crear-pago', {
    body: {
      items, nombres: f.nombres.value, apellidos: f.apellidos.value, cedula: f.cedula.value,
      email: f.email.value, telefono: f.telefono.value, acepta: f.acepta.checked, volver: location.href
    }
  });
  let mensaje = data?.error, quitar = data?.quitar;
  if (error) {
    try { const cuerpo = await error.context?.json(); mensaje = cuerpo?.error; quitar = cuerpo?.quitar; } catch { /* sin cuerpo */ }
  }
  if (!data?.url) {
    pagoStatus.textContent = mensaje || 'No se pudo iniciar el pago. Intenta de nuevo o escríbenos por WhatsApp.';
    if (Array.isArray(quitar) && quitar.length) document.dispatchEvent(new CustomEvent('carrito:quitar', { detail: quitar }));
    boton.disabled = false;
    boton.textContent = textoBoton;
    return;
  }
  location.assign(data.url);
});

$('pagoCerrar')?.addEventListener('click', () => pagoDialog.close());
pagoDialog?.addEventListener('click', event => { if (event.target === pagoDialog) pagoDialog.close(); });

// Regreso desde Wompi: index.html?pago=REFERENCIA
async function seguirPago(referencia) {
  pagoForm.hidden = true;
  $('pagoTitulo').textContent = 'Estado de tu pago';
  $('pagoCurso').textContent = '';
  $('pagoPrecio').textContent = '';
  pagoDialog.showModal();
  for (let intento = 0; intento < 40; intento++) {
    const { data } = await supabase.rpc('estado_pago', { p_referencia: referencia });
    const p = data?.[0];
    if (!p) { pagoStatus.textContent = 'No encontramos ese pago. Si pagaste, escríbenos por WhatsApp con tu comprobante.'; return; }
    $('pagoCurso').textContent = p.curso;
    if (p.estado === 'aprobado' && p.matriculado) {
      pagoStatus.innerHTML = '<strong class="verify-ok">✓ Pago aprobado y matrícula lista.</strong> En unos minutos te llega un correo de contacto@academia-ia.cl con tu usuario, una contraseña provisional, el enlace al aula virtual y tu factura. Si ya tenías cuenta, entra con tu contraseña de siempre.';
      try { localStorage.removeItem('academia:carrito'); } catch { /* sin almacenamiento */ }
      document.dispatchEvent(new CustomEvent('carrito:vaciar'));
      return;
    }
    if (['rechazado', 'anulado', 'error'].includes(p.estado)) {
      pagoStatus.innerHTML = '<strong class="verify-bad">✕ El pago no se completó.</strong> No se hizo ningún cobro y tus cursos siguen en el carrito. Puedes intentarlo de nuevo o escribirnos por WhatsApp.';
      return;
    }
    pagoStatus.textContent = p.estado === 'aprobado'
      ? 'Pago aprobado. Estamos creando tu matrícula…'
      : 'Esperando la confirmación de tu banco (PSE puede tardar unos minutos)…';
    await new Promise(r => setTimeout(r, 6000));
  }
  pagoStatus.textContent = 'Tu banco aún no confirma el pago. Te avisaremos por correo cuando se apruebe; también puedes recargar esta página más tarde.';
}

if (pagoDialog) {
  cargarOfertas();
  const ref = new URLSearchParams(location.search).get('pago');
  if (ref) seguirPago(ref);
}

/* ---------------- Formulario de contacto → CRM ---------------- */
const formContacto = document.getElementById('contactForm');
if (formContacto) {
  let enviado = false;
  formContacto.addEventListener('submit', async ev => {
    if (enviado) return;
    ev.preventDefault();
    if (formContacto.querySelector('[name="_honey"]')?.value) return;
    const v = n => formContacto.querySelector(`[name="${n}"]`)?.value || '';
    try {
      await Promise.race([
        supabase.rpc('registrar_interesado', { p_nombre: v('Nombre'), p_email: v('Correo'), p_curso: v('Curso') || null, p_consulta: v('Consulta') || null, p_mensaje: v('Mensaje') || null, p_telefono: null }),
        new Promise(r => setTimeout(r, 3500)),
      ]);
    } catch { /* el correo se envía igual */ }
    enviado = true;
    HTMLFormElement.prototype.submit.call(formContacto);
  }, { capture: true });
}
