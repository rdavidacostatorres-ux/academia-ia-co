/**
 * AcademIA · Correos del aula: bienvenida después del pago en línea (tipo 'bienvenida')
 *           y aviso de usuario creado desde Gestión (tipo 'cuenta')
 *
 * Lo llama la función wompi-webhook de Supabase cuando un pago queda aprobado.
 * Envía, desde la cuenta que publica este script (contacto@academia-ia.cl):
 *   - usuario (correo) y contraseña provisional, o el aviso de usar su contraseña de siempre,
 *   - el enlace para entrar al aula virtual,
 *   - la factura en PDF adjunta.
 *
 * Instalación (una sola vez, con la cuenta contacto@academia-ia.cl):
 *   1. script.google.com → Nuevo proyecto → pega este archivo → guarda como "AcademIA correo".
 *   2. Ejecuta la función configurar() y autoriza los permisos (Gmail y conexiones externas).
 *      En "Registro de ejecución" aparece el TOKEN: cópialo.
 *   3. Implementar → Nueva implementación → Tipo: Aplicación web.
 *      Ejecutar como: Yo (contacto@academia-ia.cl). Quién tiene acceso: Cualquier usuario.
 *      Copia la URL que termina en /exec.
 *   4. En Supabase → Edge Functions → Secrets agrega:
 *        CORREO_URL   = la URL /exec
 *        CORREO_TOKEN = el TOKEN del paso 2
 *   5. Opcional: ejecuta probar() para recibir en tu correo un ejemplo con datos ficticios.
 *
 * El token nunca se escribe en este archivo; vive en las propiedades del script.
 */

const SITIO_POR_DEFECTO = 'https://rdavidacostatorres-ux.github.io/academia-ia-co';
const WHATSAPP = 'https://wa.me/573165556054';

function configurar() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('TOKEN', token);
  }
  Logger.log('CORREO_TOKEN para Supabase: ' + token);
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token || !d.token || !iguales_(String(d.token), token)) return salida_({ ok: false, error: 'token' });
    if (d.tipo !== 'bienvenida' && d.tipo !== 'cuenta') return salida_({ ok: false, error: 'tipo' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.para || ''))) return salida_({ ok: false, error: 'correo' });
    if (d.tipo === 'cuenta') enviarCuenta_(d); else enviarBienvenida_(d);
    return salida_({ ok: true });
  } catch (err) {
    return salida_({ ok: false, error: String(err && err.message || err) });
  }
}

function enviarBienvenida_(d) {
  const sitio = String(d.sitio || SITIO_POR_DEFECTO).replace(/\/$/, '');
  const opciones = {
    htmlBody: correoHtml_(d, sitio),
    name: 'AcademIA',
    replyTo: 'contacto@academia-ia.cl',
  };
  if (d.factura && d.factura.numero) {
    const pdf = Utilities.newBlob(facturaHtml_(d.factura, logoDataUri_(sitio)), 'text/html', 'factura.html')
      .getAs('application/pdf').setName('Factura ' + d.factura.numero + ' · AcademIA.pdf');
    opciones.attachments = [pdf];
  }
  const asunto = d.clave
    ? 'Bienvenido a AcademIA: tu usuario y contraseña para entrar al aula'
    : 'Pago confirmado: ya estás matriculado en AcademIA';
  GmailApp.sendEmail(d.para, asunto, correoTexto_(d), opciones);
}

/* ---------- Cuenta creada desde Gestión ---------- */

const ROLES_ = { student: 'estudiante', teacher: 'docente', admin: 'administrador' };

function enviarCuenta_(d) {
  const sitio = String(d.sitio || SITIO_POR_DEFECTO).replace(/\/$/, '');
  const rol = ROLES_[d.rol] || 'estudiante';
  const enlace = d.enlace || (sitio + '/class.html');
  const nombre = d.nombres || d.nombre || '';
  const texto = [
    'Hola ' + nombre + ',', '',
    '¡Bienvenido a AcademIA! Tu usuario como ' + rol + ' del aula virtual ya fue creado.', '',
    'Usuario: ' + d.usuario,
    'Contraseña temporal: ' + d.clave,
    'La primera vez que entres te pediremos crear tu propia contraseña.', '',
    'Entra al aula virtual: ' + enlace, '',
    '¿Dudas? Escríbenos por WhatsApp: ' + WHATSAPP, '', 'AcademIA · Instituto de formación'
  ].join('\n');
  GmailApp.sendEmail(d.para, 'Bienvenido a AcademIA: tu usuario fue creado', texto, {
    htmlBody: cuentaHtml_(d, sitio, rol, enlace, nombre), name: 'AcademIA', replyTo: 'contacto@academia-ia.cl',
  });
}

function cuentaHtml_(d, sitio, rol, enlace, nombre) {
  const tinta = '#25262c', vino = '#a92b32', suave = '#5f626c', linea = '#dedee3', papel = '#f7f7f8';
  const bienvenida = {
    estudiante: 'Desde hoy haces parte de una comunidad que aprende para aplicar. En el aula encontrarás tus cursos, materiales, tareas y evaluaciones, y al terminar recibirás un certificado que cualquiera puede verificar en línea.',
    docente: 'Gracias por sumarte al equipo docente. En el aula podrás publicar tus clases y materiales, calificar las entregas y acompañar a tus estudiantes.',
    administrador: 'Ya tienes acceso al aula y a Gestión, donde se administran usuarios, matrículas, cursos, facturas y la venta en línea.',
  }[rol];
  const acceso = fila_('Usuario', esc_(d.usuario)) + fila_('Contraseña temporal',
    '<span style="font-family:Consolas,Menlo,monospace;font-size:20px;letter-spacing:.04em;font-weight:700;white-space:nowrap">' + esc_(d.clave) + '</span>');
  return '<!doctype html><html lang="es"><body style="margin:0;padding:0;background:' + papel + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + papel + ';padding:28px 12px"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ' + linea + ';border-radius:16px;font-family:Arial,Helvetica,sans-serif">' +
    '<tr><td style="padding:24px 28px;border-bottom:1px solid ' + linea + '">' +
      '<img src="' + sitio + '/logo-final.png" width="40" height="40" alt="" style="vertical-align:middle;border:0">' +
      '<span style="vertical-align:middle;margin-left:10px;font-size:20px;font-weight:800;color:' + tinta + '">Academ<span style="color:' + vino + '">IA</span></span>' +
    '</td></tr>' +
    '<tr><td style="padding:28px">' +
      '<h1 style="margin:0 0 8px;font-size:24px;line-height:1.25;color:' + tinta + '">¡Bienvenido a AcademIA, ' + esc_(nombre) + '!</h1>' +
      '<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:' + tinta + '">Tu usuario como <b>' + rol + '</b> del aula virtual ya fue creado.</p>' +
      '<p style="margin:0 0 6px;font-size:15px;line-height:1.55;color:' + suave + '">' + bienvenida + '</p>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0;background:' + papel + ';border-radius:12px">' +
        '<tr><td style="padding:18px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + acceso + '</table></td></tr></table>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td style="background:' + vino + ';border-radius:999px">' +
        '<a href="' + esc_(enlace) + '" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">Entrar al aula virtual</a></td></tr></table>' +
      '<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:' + suave + '">La primera vez que entres te pediremos crear tu propia contraseña. Después puedes cambiarla cuando quieras con el botón «Cambiar contraseña». Por seguridad, no compartas este correo.</p>' +
    '</td></tr>' +
    '<tr><td style="padding:18px 28px;border-top:1px solid ' + linea + ';font-size:12px;line-height:1.5;color:' + suave + '">' +
      '¿Dudas? Escríbenos por <a href="' + WHATSAPP + '" style="color:' + vino + '">WhatsApp</a> o responde este correo.<br>' +
      'AcademIA · Instituto de formación · Barranquilla, Colombia' +
    '</td></tr></table></td></tr></table></body></html>';
}

/* ---------- Correo ---------- */

function correoTexto_(d) {
  const l = [];
  l.push('Hola ' + (d.nombres || d.nombre || '') + ',', '');
  l.push('Tu pago fue aprobado y ya estás matriculado en:');
  (d.cursos || []).forEach(function (c) { l.push('  - ' + c); });
  l.push('', 'Usuario: ' + d.usuario);
  l.push(d.clave ? 'Contraseña provisional: ' + d.clave : 'Contraseña: la que ya usas en AcademIA.');
  if (d.clave) l.push('La primera vez que entres te pediremos crear tu propia contraseña.');
  l.push('', 'Entra al aula virtual: ' + d.enlace);
  if (d.factura && d.factura.numero) l.push('', 'Adjuntamos la factura ' + d.factura.numero + ' por ' + pesos_(d.factura.total) + '.');
  l.push('', '¿Dudas? Escríbenos por WhatsApp: ' + WHATSAPP, '', 'AcademIA · Instituto de formación');
  return l.join('\n');
}

function correoHtml_(d, sitio) {
  const tinta = '#25262c', vino = '#a92b32', suave = '#5f626c', linea = '#dedee3', papel = '#f7f7f8';
  const cursos = (d.cursos || []).map(function (c) {
    return '<tr><td style="padding:10px 0;border-bottom:1px solid ' + linea + ';font-size:15px;color:' + tinta + '">' + esc_(c) + '</td></tr>';
  }).join('');
  const acceso = d.clave
    ? fila_('Usuario', esc_(d.usuario)) + fila_('Contraseña provisional',
        '<span style="font-family:Consolas,Menlo,monospace;font-size:20px;letter-spacing:.04em;font-weight:700;white-space:nowrap">' + esc_(d.clave) + '</span>')
    : fila_('Usuario', esc_(d.usuario)) + fila_('Contraseña', 'La que ya usas en AcademIA');
  const nota = d.clave
    ? 'La primera vez que entres te pediremos crear tu propia contraseña. Por seguridad, no compartas este correo.'
    : 'Si no recuerdas tu contraseña, en la ventana de ingreso deja la contraseña vacía y te enviaremos un enlace de acceso.';
  const factura = (d.factura && d.factura.numero)
    ? '<p style="margin:24px 0 0;font-size:14px;color:' + suave + '">Adjuntamos la factura <b style="color:' + tinta + '">' + esc_(d.factura.numero) +
      '</b> por <b style="color:' + tinta + ';white-space:nowrap">' + pesos_(d.factura.total) + '</b>.</p>'
    : '';
  return '<!doctype html><html lang="es"><body style="margin:0;padding:0;background:' + papel + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + papel + ';padding:28px 12px"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ' + linea + ';border-radius:16px;font-family:Arial,Helvetica,sans-serif">' +
    '<tr><td style="padding:24px 28px;border-bottom:1px solid ' + linea + '">' +
      '<img src="' + sitio + '/logo-final.png" width="40" height="40" alt="" style="vertical-align:middle;border:0">' +
      '<span style="vertical-align:middle;margin-left:10px;font-size:20px;font-weight:800;color:' + tinta + '">Academ<span style="color:' + vino + '">IA</span></span>' +
    '</td></tr>' +
    '<tr><td style="padding:28px">' +
      '<h1 style="margin:0 0 8px;font-size:24px;line-height:1.25;color:' + tinta + '">Hola ' + esc_(d.nombres || d.nombre || '') + ', ya estás matriculado</h1>' +
      '<p style="margin:0 0 18px;font-size:15px;line-height:1.55;color:' + suave + '">Tu pago fue aprobado. Estos son tus cursos:</p>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + cursos + '</table>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0;background:' + papel + ';border-radius:12px">' +
        '<tr><td style="padding:18px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + acceso + '</table></td></tr></table>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td style="background:' + vino + ';border-radius:999px">' +
        '<a href="' + esc_(d.enlace) + '" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">Entrar al aula virtual</a></td></tr></table>' +
      '<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:' + suave + '">' + nota + '</p>' + factura +
    '</td></tr>' +
    '<tr><td style="padding:18px 28px;border-top:1px solid ' + linea + ';font-size:12px;line-height:1.5;color:' + suave + '">' +
      '¿Dudas? Escríbenos por <a href="' + WHATSAPP + '" style="color:' + vino + '">WhatsApp</a> o responde este correo.<br>' +
      'AcademIA · Instituto de formación · Barranquilla, Colombia' +
    '</td></tr></table></td></tr></table></body></html>';
}

function fila_(etiqueta, valor) {
  return '<tr><td style="padding:6px 0 2px;font-size:13px;color:#5f626c">' + etiqueta + '</td></tr>' +
    '<tr><td style="padding:0 0 10px;font-size:16px;color:#25262c;font-weight:700;word-break:break-all">' + valor + '</td></tr>';
}

/* ---------- Factura (HTML que Google convierte en PDF) ---------- */

function facturaHtml_(f, logo) {
  const e = f.emisor || {}, c = f.cliente || {};
  const items = (f.items || []).map(function (it, i) {
    const cant = Number(it.cantidad || 1), val = Number(it.valor || 0);
    return '<tr>' +
      '<td style="padding:8px;border-bottom:1px solid #dedee3;color:#686b76">' + (i + 1) + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #dedee3">' + esc_(it.descripcion) + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #dedee3;text-align:center">' + cant + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #dedee3;text-align:right">' + pesos_(val) + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #dedee3;text-align:right">' + pesos_(cant * val) + '</td></tr>';
  }).join('');
  const total = function (k, v, fuerte) {
    return '<tr><td style="padding:5px 8px;text-align:right;color:' + (fuerte ? '#25262c' : '#5f626c') + ';' + (fuerte ? 'font-weight:700;font-size:13px' : '') + '">' + k + '</td>' +
      '<td style="padding:5px 8px;text-align:right;width:130px;' + (fuerte ? 'font-weight:700;font-size:13px;color:#a92b32' : '') + '">' + v + '</td></tr>';
  };
  return '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#25262c;margin:28px">' +
    '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
      '<td style="vertical-align:top">' + (logo ? '<img src="' + logo + '" width="54" height="54" style="vertical-align:middle">' : '') +
        '<span style="vertical-align:middle;margin-left:8px;font-size:20px;font-weight:bold">Academ<span style="color:#a92b32">IA</span></span>' +
        '<div style="margin-top:8px;line-height:1.5"><b>' + esc_(e.razon_social || '') + '</b><br>NIT ' + esc_(e.nit || '') + '<br>' +
        esc_(e.direccion || '') + ' · ' + esc_(e.ciudad || '') + '<br>' + esc_(e.telefono || '') + ' · ' + esc_(e.email || '') + '<br>' +
        esc_(e.regimen || '') + (e.responsabilidad_iva ? ' · ' + esc_(e.responsabilidad_iva) : '') + '</div></td>' +
      '<td style="vertical-align:top;text-align:right">' +
        '<div style="font-size:16px;font-weight:bold">' + esc_(e.titulo || 'Factura de venta') + '</div>' +
        '<div style="font-size:18px;font-weight:bold;color:#a92b32;margin-top:4px">' + esc_(f.numero) + '</div>' +
        '<div style="margin-top:8px;line-height:1.5">Fecha de emisión: ' + esc_(f.fecha || '') + '<br>Forma de pago: ' + esc_(f.forma_pago || 'Contado') +
        '<br>Medio de pago: ' + esc_(f.medio_pago || 'Pago en línea') + '</div>' +
        (e.resolucion ? '<div style="margin-top:6px;color:#5f626c">' + esc_(e.resolucion) + '</div>' : '') +
      '</td></tr></table>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background:#f7f7f8"><tr><td style="padding:10px 12px;line-height:1.6">' +
      '<b>Cliente:</b> ' + esc_(c.nombre || '') + ' · <b>C.C.</b> ' + esc_(c.documento || '') + '<br>' +
      '<b>Correo:</b> ' + esc_(c.email || '') + (c.telefono ? ' · <b>Teléfono:</b> ' + esc_(c.telefono) : '') +
    '</td></tr></table>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-collapse:collapse">' +
      '<tr style="background:#25262c;color:#ffffff"><th style="padding:8px;text-align:left;width:24px">#</th><th style="padding:8px;text-align:left">Descripción</th>' +
      '<th style="padding:8px;text-align:center;width:50px">Cant.</th><th style="padding:8px;text-align:right;width:110px">Valor unitario</th><th style="padding:8px;text-align:right;width:110px">Total</th></tr>' +
      items + '</table>' +
    '<table cellpadding="0" cellspacing="0" style="margin-top:10px;margin-left:auto">' +
      total('Subtotal', pesos_(f.subtotal)) + total('IVA', pesos_(f.iva)) + total('Total pagado', pesos_(f.total), true) + '</table>' +
    (f.notas ? '<p style="margin-top:16px;color:#5f626c">' + esc_(f.notas) + '</p>' : '') +
    (e.terminos ? '<p style="margin-top:10px;color:#5f626c;font-size:9px;line-height:1.5">' + esc_(e.terminos) + '</p>' : '') +
    (e.nota_pie ? '<p style="margin-top:6px;color:#5f626c;font-size:9px">' + esc_(e.nota_pie) + '</p>' : '') +
    '</body></html>';
}

/* ---------- Utilidades ---------- */

function logoDataUri_(sitio) {
  try {
    const r = UrlFetchApp.fetch(sitio + '/logo-final.png', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return '';
    return 'data:image/png;base64,' + Utilities.base64Encode(r.getContent());
  } catch (err) { return ''; }
}
function pesos_(n) {
  const v = Math.round(Number(n || 0));
  return '$ ' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function iguales_(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function salida_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Envía a tu propio correo un ejemplo con datos ficticios (no crea cuentas ni facturas). */
function probar() {
  const yo = Session.getActiveUser().getEmail();
  enviarBienvenida_({
    para: yo, nombres: 'Persona', nombre: 'Persona Ficticia', usuario: 'persona@ejemplo.com', clave: 'Ab3k-Q7mz-W9pt',
    enlace: SITIO_POR_DEFECTO + '/index.html#login', sitio: SITIO_POR_DEFECTO,
    cursos: ['Introducción a la Inteligencia Artificial', 'Gemelos digitales y Machine Learning'],
    factura: {
      numero: 'EJEMPLO-00000', fecha: Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy'),
      subtotal: 770000, iva: 0, total: 770000, forma_pago: 'Contado', medio_pago: 'PSE',
      notas: 'Ejemplo con datos ficticios. No es una factura real.',
      emisor: { titulo: 'Factura de venta', razon_social: 'GRUPO ACADEMIA S.A.S.', nit: '902108071-0', direccion: 'Calle 77B # 57-103',
        ciudad: 'Barranquilla, Atlántico', telefono: '+57 316 555 6054', email: 'contacto@academia-ia.cl', regimen: 'Régimen simple de tributación' },
      cliente: { nombre: 'Persona Ficticia', documento: '00000000', email: 'persona@ejemplo.com', telefono: '3000000000' },
      items: [{ descripcion: 'Matrícula · Introducción a la Inteligencia Artificial', cantidad: 1, valor: 350000 },
              { descripcion: 'Matrícula · Gemelos digitales y Machine Learning', cantidad: 1, valor: 420000 }],
    },
  });
  Logger.log('Ejemplo enviado a ' + yo);
}

/** Envía a tu propio correo un ejemplo del aviso de usuario creado desde Gestión (datos ficticios). */
function probarCuenta() {
  const yo = Session.getActiveUser().getEmail();
  enviarCuenta_({ para: yo, nombres: 'Persona', nombre: 'Persona Ficticia', usuario: 'persona@ejemplo.com', clave: 'Aca-EJEMPLO-123', rol: 'student', sitio: SITIO_POR_DEFECTO });
  Logger.log('Ejemplo de cuenta creada enviado a ' + yo);
}
