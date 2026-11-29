// AcademIA · Gestión: resumen, CRM, horarios, carga académica, ingresos y facturas
import { supabase } from './supabase-client.js';

/* ================================================================ utilidades */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cop = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n) || 0);
const copCorto = n => {
  n = Number(n) || 0;
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M';
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3).toLocaleString('es-CO') + ' mil';
  return '$' + n.toLocaleString('es-CO');
};
const numero = n => (Number(n) || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 });
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
const fecha = d => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' }) : '';
const fechaCorta = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '') : '';
const fechaHora = d => d ? new Date(d).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
const mesCorto = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 15).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '') + (m === 1 ? ' ' + String(y).slice(2) : ''); };
const sumarDias = (iso, d) => { const f = new Date(iso + 'T12:00:00'); f.setDate(f.getDate() + d); return f.toISOString().slice(0, 10); };
const periodoActual = () => { const [y, m] = hoy().split('-').map(Number); return `${y}-${m <= 6 ? 1 : 2}`; };
const hhmm = t => String(t || '').slice(0, 5);
const minutos = t => { const [h, m] = hhmm(t).split(':').map(Number); return h * 60 + m; };
const soloDigitos = v => String(v || '').replace(/\D/g, '');

function toast(msg, error = false) {
  const t = $('#gToast');
  t.textContent = msg;
  t.classList.toggle('g-toast-error', error);
  t.classList.add('g-ver');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('g-ver'), error ? 5200 : 2800);
}
const mensajeError = e => {
  const m = e?.message || String(e || 'Error');
  if (/duplicate key.*carga_academica/i.test(m)) return 'Ese docente ya tiene asignado ese curso en el periodo.';
  if (/violates check constraint.*hora/i.test(m)) return 'La hora de fin debe ser posterior a la de inicio.';
  if (/periodo_check/i.test(m)) return 'El periodo debe tener la forma 2026-1 o 2026-2.';
  if (/row-level security|permission denied/i.test(m)) return 'Tu usuario no tiene permiso para hacer esto.';
  return m;
};

/* Diálogo genérico: devuelve { dlg, form, cerrar } */
function dialogo({ titulo, cuerpo, pie = '', ancho = false, alEnviar }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'g-dialogo' + (ancho ? ' g-ancho' : '');
  dlg.innerHTML = `
    <form novalidate>
      <div class="g-dialogo-cab"><h2>${esc(titulo)}</h2><button type="button" class="g-cerrar" data-cerrar aria-label="Cerrar"><i class="fas fa-times"></i></button></div>
      <div class="g-dialogo-cuerpo">${cuerpo}<p class="g-error" data-error hidden></p></div>
      ${pie ? `<div class="g-dialogo-pie">${pie}</div>` : ''}
    </form>`;
  document.body.append(dlg);
  const form = $('form', dlg);
  const cerrar = () => { dlg.close(); };
  dlg.addEventListener('close', () => dlg.remove());
  $$('[data-cerrar]', dlg).forEach(b => b.addEventListener('click', cerrar));
  const err = $('[data-error]', dlg);
  form.mostrarError = m => { err.textContent = m; err.hidden = !m; if (m) err.scrollIntoView({ block: 'nearest' }); };
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!alEnviar) return;
    const boton = ev.submitter;
    if (!form.reportValidity()) return;
    form.mostrarError('');
    $$('button', form).forEach(b => b.disabled = true);
    try { await alEnviar(Object.fromEntries(new FormData(form)), boton?.value || '', form); }
    catch (e) { form.mostrarError(mensajeError(e)); }
    finally { $$('button', form).forEach(b => b.disabled = false); }
  });
  dlg.showModal();
  return { dlg, form, cerrar };
}
function confirmar(titulo, texto, etiqueta = 'Confirmar', peligro = true) {
  return new Promise(res => {
    let ok = false;
    const { dlg, cerrar } = dialogo({
      titulo, cuerpo: `<p style="margin:0">${texto}</p>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
            <button type="submit" class="g-boton ${peligro ? 'g-boton-peligro' : ''}">${esc(etiqueta)}</button>`,
      alEnviar: async () => { ok = true; cerrar(); }
    });
    dlg.addEventListener('close', () => res(ok));
  });
}
const opciones = (lista, valor, vacio) =>
  (vacio !== undefined ? `<option value="">${esc(vacio)}</option>` : '') +
  lista.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
const campo = (etiqueta, control, extra = '') => `<label class="g-campo ${extra}"><span>${esc(etiqueta)}</span>${control}</label>`;
const vacio = (icono, texto, boton = '') => `<div class="g-vacio"><i class="fas ${icono}" aria-hidden="true"></i>${texto}${boton ? `<div>${boton}</div>` : ''}</div>`;
const nulo = v => (v === '' || v === undefined ? null : v);

/* ================================================================ estado */
const S = { perfil: null, esAdmin: false, cursos: [], docentes: [], config: null, rango: 'mes', desde: null, hasta: null, periodo: periodoActual(), docenteFiltro: '' };
const nombreCurso = id => S.cursos.find(c => String(c.id) === String(id))?.nombre || '';
const nombreDocente = id => { const d = S.docentes.find(x => x.user_id === id); return d ? d.etiqueta : ''; };

/* Color fijo por curso (orden por id, sin ciclar: desde el noveno usan gris) */
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const colorCurso = id => { const i = S.cursos.findIndex(c => String(c.id) === String(id)); return i >= 0 && i < SERIES.length ? SERIES[i] : '#8b8d96'; };

const SECCIONES = [
  { id: 'resumen', titulo: 'Resumen', icono: 'fa-chart-line', admin: true },
  { id: 'crm', titulo: 'CRM · Interesados', icono: 'fa-address-book', admin: true },
  { grupo: 'Académico' },
  { id: 'horarios', titulo: 'Horarios docentes', icono: 'fa-calendar-week' },
  { id: 'carga', titulo: 'Carga académica', icono: 'fa-layer-group' },
  { grupo: 'Finanzas', admin: true },
  { id: 'ingresos', titulo: 'Ingresos', icono: 'fa-coins', admin: true },
  { id: 'facturas', titulo: 'Facturas', icono: 'fa-file-invoice-dollar', admin: true },
];

/* ================================================================ arranque */
async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace('class.html'); return; }
  const { data: perfil } = await supabase.from('user_roles')
    .select('user_id, role, nombre, nombres, apellidos, email').eq('user_id', session.user.id).maybeSingle();
  if (!perfil || !['admin', 'teacher'].includes(perfil.role)) { location.replace('class.html'); return; }
  S.perfil = perfil;
  S.esAdmin = perfil.role === 'admin';
  $('#gUsuario').textContent = `${perfil.nombres || perfil.nombre || perfil.email} · ${S.esAdmin ? 'Administrador' : 'Docente'}`;

  const [cursos, docentes, config] = await Promise.all([
    supabase.from('cursos').select('id, nombre').order('id'),
    S.esAdmin ? supabase.from('user_roles').select('user_id, nombre, nombres, apellidos, email, role').in('role', ['teacher', 'admin']) : Promise.resolve({ data: [perfil] }),
    S.esAdmin ? supabase.from('facturacion_config').select('*').maybeSingle() : Promise.resolve({ data: null }),
  ]);
  S.cursos = cursos.data || [];
  S.docentes = (docentes.data || []).map(d => ({
    ...d, etiqueta: [d.nombres, d.apellidos].filter(Boolean).join(' ') || d.nombre || d.email
  })).sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'));
  S.config = config.data;

  pintarNav();
  window.addEventListener('hashchange', abrirSeccion);
  abrirSeccion();
}

function seccionesVisibles() { return SECCIONES.filter(s => S.esAdmin || !s.admin); }
function pintarNav() {
  $('#gNav').innerHTML = seccionesVisibles().map(s => s.grupo
    ? `<div class="g-nav-grupo">${esc(s.grupo)}</div>`
    : `<a href="#${s.id}" data-sec="${s.id}"><i class="fas ${s.icono}" aria-hidden="true"></i>${esc(!S.esAdmin && s.id === 'horarios' ? 'Mi horario' : s.titulo)}</a>`).join('');
}
function abrirSeccion() {
  const validas = seccionesVisibles().filter(s => s.id).map(s => s.id);
  let id = location.hash.slice(1);
  if (!validas.includes(id)) id = validas[0];
  $$('#gNav a').forEach(a => a.dataset.sec === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const main = $('#gMain');
  main.innerHTML = `<div class="g-cargando"><span class="g-giro" aria-hidden="true"></span> Cargando…</div>`;
  ({ resumen: vistaResumen, crm: vistaCRM, horarios: vistaHorarios, carga: vistaCarga, ingresos: vistaIngresos, facturas: vistaFacturas }[id])(main)
    .catch(e => { main.innerHTML = `<div class="g-panel">${vacio('fa-exclamation-triangle', esc(mensajeError(e)))}</div>`; });
  document.title = `${SECCIONES.find(s => s.id === id).titulo} | Gestión AcademIA`;
}
const recargar = () => abrirSeccion();

/* ================================================================ RESUMEN */
function calcularRango() {
  const h = hoy(); const [y, m] = h.split('-');
  if (S.rango === 'mes') { S.desde = `${y}-${m}-01`; S.hasta = h; }
  else if (S.rango === 'trimestre') { const d = new Date(+y, +m - 3, 1); S.desde = d.toISOString().slice(0, 8) + '01'; S.hasta = h; }
  else if (S.rango === 'anio') { S.desde = `${y}-01-01`; S.hasta = h; }
}
async function vistaResumen(main) {
  if (S.rango !== 'otro') calcularRango();
  const { data: r, error } = await supabase.rpc('resumen_gestion', { p_desde: S.desde, p_hasta: S.hasta });
  if (error) throw error;
  const etapas = r.crm_por_etapa || {};
  const maxCurso = Math.max(1, ...r.por_curso.map(x => x.total));
  const maxMetodo = Math.max(1, ...r.por_metodo.map(x => x.total));
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Resumen</h1><p>El dinero que entra, lo que falta por cobrar y cómo van los interesados.</p></div>
        <div class="g-herramientas">
          <div class="g-segmentado" role="group" aria-label="Periodo">
            ${[['mes', 'Este mes'], ['trimestre', '3 meses'], ['anio', 'Este año'], ['otro', 'Fechas']].map(([v, t]) =>
              `<button type="button" data-rango="${v}" aria-pressed="${S.rango === v}">${t}</button>`).join('')}
          </div>
          <span data-fechas ${S.rango === 'otro' ? '' : 'hidden'} style="display:inline-flex;gap:6px">
            <input type="date" data-desde value="${S.desde}" aria-label="Desde"><input type="date" data-hasta value="${S.hasta}" aria-label="Hasta">
          </span>
        </div>
      </div>

      <div class="g-titular">
        <div><span>Ingresos del periodo</span><strong class="g-cifra g-cifra-grande">${cop(r.ingresos_total)}</strong>
          <small>${r.ingresos_cantidad} ${r.ingresos_cantidad === 1 ? 'pago' : 'pagos'} · ${fecha(S.desde)} – ${fecha(S.hasta)}</small></div>
        <div><span>Por cobrar</span><strong class="g-cifra">${cop(r.facturas_pendientes_cop)}</strong>
          <a href="#facturas">${r.facturas_pendientes} ${r.facturas_pendientes === 1 ? 'factura pendiente' : 'facturas pendientes'}</a></div>
        <div><span>Seguimientos para hoy</span><strong class="g-cifra">${r.crm_seguimientos_hoy}</strong>
          <a href="#crm">Abrir CRM</a></div>
        <div><span>Comunidad</span><strong class="g-cifra">${r.estudiantes}</strong>
          <small>estudiantes · ${r.docentes} docentes · ${r.cursos} cursos</small></div>
      </div>

      <div class="g-dos">
        <div class="g-panel">
          <div class="g-panel-cab"><h2>Ingresos por mes</h2><p>Pesos colombianos</p></div>
          ${r.por_mes.length ? graficoMeses(r.por_mes) : vacio('fa-chart-bar', 'Aún no hay ingresos en este periodo.', `<a class="g-boton g-boton-claro g-boton-chico" href="#ingresos">Registrar un ingreso</a>`)}
        </div>
        <div class="g-panel">
          <div class="g-panel-cab"><h2>Por medio de pago</h2></div>
          ${r.por_metodo.length ? `<div class="g-barras">${r.por_metodo.map(x => barra(METODOS[x.metodo] || x.metodo, x.total, maxMetodo)).join('')}</div>` : vacio('fa-wallet', 'Sin pagos registrados.')}
        </div>
      </div>

      <div class="g-panel" style="margin-top:16px">
        <div class="g-panel-cab"><h2>Ingresos por curso</h2><p>${r.por_curso.length} ${r.por_curso.length === 1 ? 'curso' : 'cursos'} con pagos</p></div>
        ${r.por_curso.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Curso</th><th style="width:40%"><span class="g-sub" style="display:inline">Participación</span></th><th class="num">Pagos</th><th class="num">Total</th></tr></thead>
          <tbody>${r.por_curso.map(x => `<tr><td>${esc(x.curso)}</td>
            <td><div class="g-barra"><div class="g-pista" style="height:8px"><b style="width:${(x.total / maxCurso * 100).toFixed(1)}%"></b></div></div></td>
            <td class="num">${x.pagos}</td><td class="num">${cop(x.total)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td></td><td class="num">${r.ingresos_cantidad}</td><td class="num">${cop(r.ingresos_total)}</td></tr></tfoot>
        </table></div>` : vacio('fa-graduation-cap', 'Cuando entren pagos verás aquí cuánto deja cada curso.')}
      </div>

      <div class="g-panel" style="margin-top:16px">
        <div class="g-panel-cab"><h2>Embudo de interesados</h2><a href="#crm">Ver tablero</a></div>
        <div class="g-embudo">${ETAPAS.map(([k, t]) => `<a href="#crm"><strong class="num">${etapas[k] || 0}</strong><span>${t}</span></a>`).join('')}</div>
      </div>
    </section>`;
  $$('[data-rango]', main).forEach(b => b.addEventListener('click', () => {
    S.rango = b.dataset.rango;
    if (S.rango === 'otro') { $('[data-fechas]', main).hidden = false; $$('[data-rango]', main).forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    recargar();
  }));
  $$('[data-desde],[data-hasta]', main).forEach(i => i.addEventListener('change', () => {
    S.desde = $('[data-desde]', main).value || S.desde; S.hasta = $('[data-hasta]', main).value || S.hasta; S.rango = 'otro'; recargar();
  }));
  activarTips(main);
}
function graficoMeses(meses) {
  const max = Math.max(...meses.map(m => m.total));
  const paso = escalaLimpia(max);
  const tope = paso * Math.ceil(max / paso || 1);
  const marcas = []; for (let v = 0; v <= tope; v += paso) marcas.push(v);
  const mayor = meses.reduce((a, b) => b.total > a.total ? b : a);
  return `<div class="g-columnas" role="img" aria-label="Ingresos por mes: ${meses.map(m => mesCorto(m.mes) + ' ' + cop(m.total)).join(', ')}">
    <div class="g-ejes">${marcas.map(v => `<div style="bottom:${v / tope * 100}%"><span>${copCorto(v).replace(' mil', 'k')}</span></div>`).join('')}</div>
    ${meses.map(m => { const h = m.total / tope * 100; return `<div class="g-col" tabindex="0" data-tip="${esc(mesCorto(m.mes))}: ${esc(cop(m.total))}" style="--h:${h}%">
      <b style="height:${h}%"></b>${m === mayor ? `<span class="g-punta">${esc(copCorto(m.total))}</span>` : ''}<em>${esc(mesCorto(m.mes))}</em></div>`; }).join('')}
  </div>`;
}
function escalaLimpia(max) {
  if (!max) return 1;
  const bruto = max / 4, mag = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= bruto);
}
const barra = (etiqueta, valor, max) => `<div class="g-barra"><span>${esc(etiqueta)}</span><span class="num">${cop(valor)}</span>
  <div class="g-pista"><b style="width:${(valor / max * 100).toFixed(1)}%"></b></div></div>`;
function activarTips(raiz) {
  let tip;
  const mostrar = el => {
    tip ??= Object.assign(document.createElement('div'), { className: 'g-tip' });
    const caja = el.closest('.g-columnas').getBoundingClientRect(), r = el.getBoundingClientRect(), b = $('b', el).getBoundingClientRect();
    tip.textContent = el.dataset.tip;
    el.closest('.g-columnas').append(tip);
    tip.style.left = (r.left + r.width / 2 - caja.left) + 'px';
    tip.style.top = (b.top - caja.top - 8) + 'px';
  };
  $$('.g-col', raiz).forEach(el => {
    el.addEventListener('mouseenter', () => mostrar(el)); el.addEventListener('focus', () => mostrar(el));
    el.addEventListener('mouseleave', () => tip?.remove()); el.addEventListener('blur', () => tip?.remove());
  });
}

/* ================================================================ CRM */
const ETAPAS = [['nuevo', 'Nuevo'], ['contactado', 'Contactado'], ['interesado', 'Interesado'], ['negociacion', 'Por pagar'], ['matriculado', 'Matriculado'], ['perdido', 'Perdido']];
const COLOR_ETAPA = { nuevo: '#c9a9ac', contactado: '#b77d83', interesado: '#a9545c', negociacion: '#852027', matriculado: '#1f7a45', perdido: '#9a9ca5' };
const ORIGENES = [['manual', 'Registro manual'], ['web', 'Página web'], ['whatsapp', 'WhatsApp'], ['referido', 'Referido'], ['redes', 'Redes sociales'], ['evento', 'Evento'], ['pago_pse', 'Pago PSE'], ['otro', 'Otro']];
const TIPOS_ACT = [['nota', 'Nota', 'fa-sticky-note'], ['llamada', 'Llamada', 'fa-phone'], ['whatsapp', 'WhatsApp', 'fa-comment'], ['correo', 'Correo', 'fa-envelope'], ['reunion', 'Reunión', 'fa-users'], ['cambio_etapa', 'Cambio de etapa', 'fa-exchange-alt']];
let crmBusqueda = '', crmCurso = '';

async function vistaCRM(main) {
  const { data, error } = await supabase.from('crm_contactos').select('*').order('actualizado_en', { ascending: false });
  if (error) throw error;
  const t = crmBusqueda.toLowerCase();
  const lista = data.filter(c => (!crmCurso || String(c.curso_interes_id) === crmCurso) &&
    (!t || [c.nombres, c.apellidos, c.email, c.telefono, c.empresa, c.documento].join(' ').toLowerCase().includes(t)));
  const h = hoy();
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>CRM · Interesados</h1><p>Arrastra cada tarjeta a su etapa. Los pagos por PSE llegan solos a “Por pagar” y pasan a “Matriculado” cuando se aprueban.</p></div>
        <div class="g-herramientas">
          <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Buscar nombre, correo o teléfono" value="${esc(crmBusqueda)}" aria-label="Buscar interesados"></label>
          <select data-curso aria-label="Filtrar por curso">${opciones(S.cursos.map(c => [c.id, c.nombre]), crmCurso, 'Todos los cursos')}</select>
          <button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Nuevo interesado</button>
        </div>
      </div>
      <div class="g-tablero">
        ${ETAPAS.map(([k, titulo]) => {
          const col = lista.filter(c => c.etapa === k);
          const valor = col.reduce((s, c) => s + (c.valor_estimado_cop || 0), 0);
          return `<div class="g-columna" data-etapa="${k}">
            <div class="g-columna-cab"><h3><i style="background:${COLOR_ETAPA[k]}"></i>${titulo} <span class="g-sub" style="display:inline">${col.length}</span></h3>${valor ? `<small class="num">${copCorto(valor)}</small>` : ''}</div>
            ${col.map(c => `<button type="button" class="g-tarjeta" draggable="true" data-id="${c.id}">
              <strong>${esc([c.nombres, c.apellidos].filter(Boolean).join(' '))}</strong>
              <span class="g-sub">${esc(nombreCurso(c.curso_interes_id) || c.empresa || c.email || c.telefono || 'Sin curso de interés')}</span>
              <span class="g-tarjeta-pie"><span>${esc(ORIGENES.find(o => o[0] === c.origen)?.[1] || '')}</span>
              ${c.proximo_contacto && !['matriculado', 'perdido'].includes(c.etapa) ? `<span class="${c.proximo_contacto <= h ? 'g-vence' : ''}"><i class="far fa-clock" aria-hidden="true"></i> ${esc(fechaCorta(c.proximo_contacto))}</span>` : c.valor_estimado_cop ? `<span class="num">${copCorto(c.valor_estimado_cop)}</span>` : ''}</span>
            </button>`).join('') || `<p class="g-sub" style="padding:6px 4px;margin:0">Sin tarjetas</p>`}
          </div>`;
        }).join('')}
      </div>
    </section>`;
  const buscar = $('[data-buscar]', main);
  buscar.addEventListener('input', () => { crmBusqueda = buscar.value; clearTimeout(buscar.t); buscar.t = setTimeout(async () => { await vistaCRM(main); const b = $('[data-buscar]', main); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); });
  $('[data-curso]', main).addEventListener('change', e => { crmCurso = e.target.value; vistaCRM(main); });
  $('[data-nuevo]', main).addEventListener('click', () => fichaContacto(null, main));
  $$('.g-tarjeta', main).forEach(tj => {
    tj.addEventListener('click', () => fichaContacto(data.find(c => c.id === tj.dataset.id), main));
    tj.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', tj.dataset.id); tj.classList.add('g-arrastrando'); });
    tj.addEventListener('dragend', () => tj.classList.remove('g-arrastrando'));
  });
  $$('.g-columna', main).forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('g-sobre'); });
    col.addEventListener('dragleave', () => col.classList.remove('g-sobre'));
    col.addEventListener('drop', async e => {
      e.preventDefault(); col.classList.remove('g-sobre');
      const id = e.dataTransfer.getData('text/plain'), c = data.find(x => x.id === id);
      if (!c || c.etapa === col.dataset.etapa) return;
      const { error } = await supabase.from('crm_contactos').update({ etapa: col.dataset.etapa }).eq('id', id);
      if (error) return toast(mensajeError(error), true);
      toast(`${c.nombres} pasó a “${ETAPAS.find(x => x[0] === col.dataset.etapa)[1]}”`);
      vistaCRM(main);
    });
  });
}

async function fichaContacto(c, main) {
  const nuevo = !c;
  c ||= { etapa: 'nuevo', origen: 'manual' };
  const tel = soloDigitos(c.telefono);
  const wa = tel ? `https://wa.me/${tel.length === 10 ? '57' + tel : tel}` : '';
  const { form, cerrar, dlg } = dialogo({
    titulo: nuevo ? 'Nuevo interesado' : [c.nombres, c.apellidos].filter(Boolean).join(' '),
    ancho: !nuevo,
    cuerpo: `
      ${!nuevo && (wa || c.email) ? `<div class="g-rapidos" style="margin-bottom:16px">
        ${wa ? `<a class="g-boton g-boton-claro g-boton-chico" href="${esc(wa)}" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> Escribir por WhatsApp</a>` : ''}
        ${c.email ? `<a class="g-boton g-boton-claro g-boton-chico" href="mailto:${esc(c.email)}"><i class="far fa-envelope" aria-hidden="true"></i> Enviar correo</a>` : ''}
      </div>` : ''}
      <div class="g-rejilla">
        ${campo('Nombres', `<input name="nombres" required value="${esc(c.nombres)}" autocomplete="off">`)}
        ${campo('Apellidos', `<input name="apellidos" value="${esc(c.apellidos)}" autocomplete="off">`)}
        ${campo('Teléfono / WhatsApp', `<input name="telefono" type="tel" value="${esc(c.telefono)}" placeholder="300 123 4567">`)}
        ${campo('Correo', `<input name="email" type="email" value="${esc(c.email)}">`)}
        ${campo('Curso de interés', `<select name="curso_interes_id">${opciones(S.cursos.map(x => [x.id, x.nombre]), c.curso_interes_id, 'Sin definir')}</select>`)}
        ${campo('Etapa', `<select name="etapa">${opciones(ETAPAS, c.etapa)}</select>`)}
        ${campo('Origen', `<select name="origen">${opciones(ORIGENES.filter(o => o[0] !== 'pago_pse' || c.origen === 'pago_pse'), c.origen)}</select>`)}
        ${campo('Valor estimado (COP)', `<input name="valor_estimado_cop" type="number" min="0" step="1000" value="${esc(c.valor_estimado_cop)}">`)}
        ${campo('Empresa', `<input name="empresa" value="${esc(c.empresa)}">`)}
        ${campo('Próximo contacto', `<input name="proximo_contacto" type="date" value="${esc(c.proximo_contacto)}">`)}
        ${campo('Notas', `<textarea name="notas" rows="3">${esc(c.notas)}</textarea>`, 'g-ancho')}
      </div>
      ${nuevo ? '' : `<div class="g-separador">
        <div class="g-panel-cab"><h3>Seguimiento</h3></div>
        <div style="display:grid;grid-template-columns:150px 1fr auto;gap:8px;margin-bottom:14px" class="g-nueva-act">
          <select data-act-tipo aria-label="Tipo de actividad">${opciones(TIPOS_ACT.filter(x => x[0] !== 'cambio_etapa').map(x => [x[0], x[1]]), 'llamada')}</select>
          <input data-act-detalle placeholder="¿Qué pasó? Ej.: Pidió el temario, llamar el lunes" aria-label="Detalle de la actividad">
          <button type="button" class="g-boton g-boton-claro" data-act-agregar>Agregar</button>
        </div>
        <ol class="g-linea-tiempo" data-actividades><li><span class="g-sub">Cargando…</span></li></ol>
      </div>`}`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar><i class="far fa-trash-alt" aria-hidden="true"></i> Eliminar</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Crear interesado' : 'Guardar cambios'}</button>`,
    alEnviar: async d => {
      const fila = {
        nombres: d.nombres.trim(), apellidos: nulo(d.apellidos.trim()), telefono: nulo(d.telefono.trim()), email: nulo(d.email.trim()),
        curso_interes_id: nulo(d.curso_interes_id), etapa: d.etapa, origen: d.origen, valor_estimado_cop: nulo(d.valor_estimado_cop),
        empresa: nulo(d.empresa.trim()), proximo_contacto: nulo(d.proximo_contacto), notas: nulo(d.notas.trim()),
      };
      const q = nuevo ? supabase.from('crm_contactos').insert({ ...fila, responsable_id: S.perfil.user_id }) : supabase.from('crm_contactos').update(fila).eq('id', c.id);
      const { error } = await q;
      if (error) throw error;
      cerrar(); toast(nuevo ? 'Interesado creado' : 'Cambios guardados'); vistaCRM(main);
    }
  });
  if (nuevo) return;
  const pintarActividades = async () => {
    const { data } = await supabase.from('crm_actividades').select('*').eq('contacto_id', c.id).order('creado_en', { ascending: false });
    $('[data-actividades]', dlg).innerHTML = (data || []).map(a => {
      const t = TIPOS_ACT.find(x => x[0] === a.tipo) || TIPOS_ACT[0];
      return `<li><i class="fas ${t[2]}" aria-hidden="true"></i><div><strong>${esc(t[1])}</strong> · ${esc(a.detalle)}<time>${esc(fechaHora(a.creado_en))}</time></div></li>`;
    }).join('') || `<li><span class="g-sub" style="grid-column:1/-1">Aún no hay actividades. Registra la primera llamada o mensaje.</span></li>`;
  };
  pintarActividades();
  const agregar = async () => {
    const det = $('[data-act-detalle]', dlg);
    if (!det.value.trim()) return det.focus();
    const { error } = await supabase.from('crm_actividades').insert({ contacto_id: c.id, tipo: $('[data-act-tipo]', dlg).value, detalle: det.value.trim() });
    if (error) return form.mostrarError(mensajeError(error));
    det.value = ''; pintarActividades();
  };
  $('[data-act-agregar]', dlg).addEventListener('click', agregar);
  $('[data-act-detalle]', dlg).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } });
  $('[data-borrar]', dlg).addEventListener('click', async () => {
    if (!await confirmar('Eliminar interesado', `Se borrará a <b>${esc(c.nombres)}</b> y todo su seguimiento. No se puede deshacer.`, 'Eliminar')) return;
    const { error } = await supabase.from('crm_contactos').delete().eq('id', c.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Interesado eliminado'); vistaCRM(main);
  });
}

/* ================================================================ HORARIOS */
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MODALIDADES = [['virtual', 'Virtual'], ['presencial', 'Presencial'], ['hibrida', 'Híbrida']];

async function periodosDisponibles() {
  const [a, b] = await Promise.all([supabase.from('horarios').select('periodo'), supabase.from('carga_academica').select('periodo')]);
  const set = new Set([periodoActual(), S.periodo, ...(a.data || []).map(x => x.periodo), ...(b.data || []).map(x => x.periodo)]);
  return [...set].sort().reverse();
}
const selectorPeriodo = periodos => `<select data-periodo aria-label="Periodo académico">${opciones(periodos.map(p => [p, 'Periodo ' + p]), S.periodo)}<option value="__nuevo">Otro periodo…</option></select>`;
function enlazarPeriodo(main, fn) {
  $('[data-periodo]', main).addEventListener('change', e => {
    if (e.target.value !== '__nuevo') { S.periodo = e.target.value; fn(main); return; }
    e.target.value = S.periodo;
    const [y, m] = periodoActual().split('-').map(Number);
    const { cerrar } = dialogo({
      titulo: 'Otro periodo',
      cuerpo: campo('Periodo académico', `<input name="p" required pattern="\\d{4}-(1|2|[A-Za-z0-9]+)" value="${m === 1 ? y + '-2' : (y + 1) + '-1'}"><small>Usa la forma 2027-1 o 2027-2</small>`),
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Abrir periodo</button>`,
      alEnviar: async d => { S.periodo = d.p.trim(); cerrar(); fn(main); }
    });
  });
}

async function vistaHorarios(main) {
  let q = supabase.from('horarios').select('*').eq('periodo', S.periodo).order('dia').order('hora_inicio');
  if (S.esAdmin && S.docenteFiltro) q = q.eq('docente_id', S.docenteFiltro);
  const [{ data, error }, periodos] = await Promise.all([q, periodosDisponibles()]);
  if (error) throw error;
  const verDocente = S.esAdmin && !S.docenteFiltro;
  const usaDomingo = data.some(h => h.dia === 7);
  const dias = usaDomingo ? 7 : 6;
  const ini = Math.min(7 * 60, ...data.map(h => Math.floor(minutos(h.hora_inicio) / 60) * 60));
  const fin = Math.max(19 * 60, ...data.map(h => Math.ceil(minutos(h.hora_fin) / 60) * 60));
  const alto = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hora')) || 46;
  const px = m => (m - ini) / 60 * alto;
  const horasSemana = data.reduce((s, h) => s + (minutos(h.hora_fin) - minutos(h.hora_inicio)) / 60, 0);
  const cursosUsados = [...new Set(data.map(h => h.curso_id).filter(Boolean))];

  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>${S.esAdmin ? 'Horarios docentes' : 'Mi horario'}</h1>
          <p>${S.esAdmin ? 'Haz clic en un espacio vacío para programar una clase. El sistema avisa si un docente queda con dos clases a la misma hora.' : 'Tus clases programadas en el periodo. Si necesitas un cambio, pídelo a la administración.'}</p></div>
        <div class="g-herramientas">
          ${selectorPeriodo(periodos)}
          ${S.esAdmin ? `<select data-docente aria-label="Docente">${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), S.docenteFiltro, 'Todos los docentes')}</select>
          <button type="button" class="g-boton" data-agregar><i class="fas fa-plus" aria-hidden="true"></i> Programar clase</button>` : ''}
        </div>
      </div>
      ${S.esAdmin && !S.docentes.some(d => d.role === 'teacher') ? `<div class="g-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><p>Todavía no hay docentes registrados. Créalos en el aula (Configuración → Crear usuario, rol Docente) para asignarles clases.</p></div>` : ''}
      <div class="g-semana" style="--dias:${dias}">
        <div class="g-semana-cab" aria-hidden="true"></div>
        ${DIAS.slice(0, dias).map(d => `<div class="g-semana-cab">${d}</div>`).join('')}
        <div class="g-horas" style="height:${px(fin)}px">${Array.from({ length: (fin - ini) / 60 }, (_, i) => `<span>${i ? String(ini / 60 + i).padStart(2, '0') + ':00' : ''}</span>`).join('')}</div>
        ${DIAS.slice(0, dias).map((_, i) => {
          const delDia = data.filter(h => h.dia === i + 1);
          carriles(delDia);
          return `<div class="g-dia" data-dia="${i + 1}" style="height:${px(fin)}px" ${S.esAdmin ? `title="Clic para programar una clase el ${DIAS[i].toLowerCase()}"` : ''}>
            ${delDia.map(h => { const c = colorCurso(h.curso_id); const w = 100 / h._de; return `<button type="button" class="g-bloque" data-id="${h.id}"
              style="top:${px(minutos(h.hora_inicio))}px;height:${Math.max(px(minutos(h.hora_fin)) - px(minutos(h.hora_inicio)) - 2, 20)}px;left:calc(${h._carril * w}% + 3px);width:calc(${w}% - 6px);right:auto;--color-bloque:${c};--fondo-bloque:${c}1f"
              aria-label="${esc(nombreCurso(h.curso_id) || 'Clase')}, ${DIAS[i]} de ${hhmm(h.hora_inicio)} a ${hhmm(h.hora_fin)}">
              <strong>${esc(nombreCurso(h.curso_id) || 'Clase')}</strong>
              <span>${hhmm(h.hora_inicio)}–${hhmm(h.hora_fin)}${verDocente ? ' · ' + esc(nombreDocente(h.docente_id)) : ''}</span>
              ${h.lugar ? `<span>${/^https?:\/\//.test(h.lugar) ? 'Clase virtual (enlace)' : esc(h.lugar)}</span>` : ''}</button>`; }).join('')}
          </div>`;
        }).join('')}
      </div>
      ${cursosUsados.length ? `<div class="g-leyenda">${cursosUsados.map(id => `<span><i style="background:${colorCurso(id)}"></i>${esc(nombreCurso(id))}</span>`).join('')}</div>` : ''}

      <div class="g-panel" style="margin-top:16px">
        <div class="g-panel-cab"><h2>Lista de clases</h2><p class="num">${data.length} ${data.length === 1 ? 'bloque' : 'bloques'} · ${numero(horasSemana)} h por semana</p></div>
        ${data.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Día</th><th>Hora</th><th>Curso</th>${S.esAdmin ? '<th>Docente</th>' : ''}<th>Modalidad</th><th>Lugar o enlace</th>${S.esAdmin ? '<th></th>' : ''}</tr></thead>
          <tbody>${data.map(h => `<tr><td>${DIAS[h.dia - 1]}</td><td class="num">${hhmm(h.hora_inicio)}–${hhmm(h.hora_fin)}</td><td>${esc(nombreCurso(h.curso_id) || '—')}</td>
            ${S.esAdmin ? `<td>${esc(nombreDocente(h.docente_id))}</td>` : ''}<td>${esc(MODALIDADES.find(m => m[0] === h.modalidad)?.[1])}</td>
            <td>${/^https?:\/\//.test(h.lugar || '') ? `<a href="${esc(h.lugar)}" target="_blank" rel="noopener">Abrir enlace</a>` : esc(h.lugar || '—')}</td>
            ${S.esAdmin ? `<td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-editar="${h.id}">Editar</button></td>` : ''}</tr>`).join('')}</tbody>
        </table></div>` : vacio('fa-calendar-week', S.esAdmin ? 'No hay clases programadas en este periodo.' : 'No tienes clases programadas en este periodo.')}
      </div>
    </section>`;
  enlazarPeriodo(main, vistaHorarios);
  if (!S.esAdmin) return;
  $('[data-docente]', main).addEventListener('change', e => { S.docenteFiltro = e.target.value; vistaHorarios(main); });
  $('[data-agregar]', main).addEventListener('click', () => fichaHorario({ dia: 1, hora_inicio: '08:00', hora_fin: '10:00' }, main));
  $$('.g-dia', main).forEach(col => col.addEventListener('click', e => {
    if (e.target.closest('.g-bloque')) return;
    const y = e.clientY - col.getBoundingClientRect().top;
    const m = Math.floor((ini + y / alto * 60) / 30) * 30;
    const t = v => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
    fichaHorario({ dia: Number(col.dataset.dia), hora_inicio: t(m), hora_fin: t(Math.min(m + 120, 23 * 60 + 30)) }, main);
  }));
  $$('[data-id].g-bloque, [data-editar]', main).forEach(b => b.addEventListener('click', () => fichaHorario(data.find(h => h.id === (b.dataset.id || b.dataset.editar)), main)));
}
/* Reparte en carriles los bloques que se cruzan (varios docentes a la misma hora) */
function carriles(bloques) {
  const orden = [...bloques].sort((a, b) => minutos(a.hora_inicio) - minutos(b.hora_inicio));
  let grupo = [], finGrupo = -1;
  const cerrar = () => { const n = Math.max(...grupo.map(b => b._carril)) + 1; grupo.forEach(b => b._de = n); grupo = []; };
  for (const b of orden) {
    if (grupo.length && minutos(b.hora_inicio) >= finGrupo) cerrar();
    const ocupados = grupo.filter(g => minutos(g.hora_fin) > minutos(b.hora_inicio)).map(g => g._carril);
    b._carril = 0; while (ocupados.includes(b._carril)) b._carril++;
    grupo.push(b); finGrupo = Math.max(finGrupo, minutos(b.hora_fin));
  }
  if (grupo.length) cerrar();
}
function fichaHorario(h, main) {
  const nuevo = !h.id;
  const { cerrar, dlg } = dialogo({
    titulo: nuevo ? 'Programar clase' : 'Editar clase',
    cuerpo: `<div class="g-rejilla">
      ${campo('Docente', `<select name="docente_id" required>${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), h.docente_id || S.docenteFiltro, 'Elige un docente')}</select>`, 'g-ancho')}
      ${campo('Curso', `<select name="curso_id">${opciones(S.cursos.map(c => [c.id, c.nombre]), h.curso_id, 'Otra actividad (sin curso)')}</select>`, 'g-ancho')}
      ${campo('Día', `<select name="dia">${opciones(DIAS.map((d, i) => [i + 1, d]), h.dia)}</select>`)}
      ${campo('Periodo', `<input name="periodo" required pattern="\\d{4}-(1|2|[A-Za-z0-9]+)" value="${esc(h.periodo || S.periodo)}">`)}
      ${campo('Hora de inicio', `<input name="hora_inicio" type="time" required step="900" value="${hhmm(h.hora_inicio)}">`)}
      ${campo('Hora de fin', `<input name="hora_fin" type="time" required step="900" value="${hhmm(h.hora_fin)}">`)}
      ${campo('Modalidad', `<select name="modalidad">${opciones(MODALIDADES, h.modalidad || 'virtual')}</select>`)}
      ${campo('Salón o enlace de la clase', `<input name="lugar" value="${esc(h.lugar)}" placeholder="Salón 204 o https://meet.google.com/…">`)}
      ${campo('Notas', `<input name="notas" value="${esc(h.notas)}">`, 'g-ancho')}
    </div>`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar><i class="far fa-trash-alt" aria-hidden="true"></i> Quitar del horario</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Programar' : 'Guardar'}</button>`,
    alEnviar: async d => {
      if (d.hora_fin <= d.hora_inicio) throw new Error('La hora de fin debe ser posterior a la de inicio.');
      const fila = { docente_id: d.docente_id, curso_id: nulo(d.curso_id), dia: Number(d.dia), periodo: d.periodo.trim(), hora_inicio: d.hora_inicio, hora_fin: d.hora_fin, modalidad: d.modalidad, lugar: nulo(d.lugar.trim()), notas: nulo(d.notas.trim()) };
      const { error } = nuevo ? await supabase.from('horarios').insert(fila) : await supabase.from('horarios').update(fila).eq('id', h.id);
      if (error) throw error;
      S.periodo = fila.periodo;
      cerrar(); toast(nuevo ? 'Clase programada' : 'Horario actualizado'); vistaHorarios(main);
    }
  });
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Quitar clase', 'La clase se quitará del horario del docente.', 'Quitar')) return;
    const { error } = await supabase.from('horarios').delete().eq('id', h.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Clase quitada'); vistaHorarios(main);
  });
}

/* ================================================================ CARGA ACADÉMICA */
const ROLES_CARGA = [['titular', 'Titular'], ['auxiliar', 'Auxiliar'], ['tutor', 'Tutor']];
async function vistaCarga(main) {
  const [res, resumen, periodos] = await Promise.all([
    supabase.from('carga_academica').select('*').eq('periodo', S.periodo).order('creado_en'),
    supabase.from('v_carga_docentes').select('*').eq('periodo', S.periodo),
    periodosDisponibles(),
  ]);
  if (res.error) throw res.error;
  const carga = res.data, filas = (resumen.data || []).sort((a, b) => b.horas_contratadas - a.horas_contratadas);
  const tot = filas.reduce((s, f) => ({ h: s.h + Number(f.horas_contratadas), sem: s.sem + Number(f.horas_semana), c: s.c + Number(f.costo_cop) }), { h: 0, sem: 0, c: 0 });
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Carga académica</h1><p>${S.esAdmin ? 'Qué cursos dicta cada docente, cuántas horas tiene contratadas y cuánto cuesta. Las horas por semana salen del horario.' : 'Los cursos que tienes asignados en el periodo.'}</p></div>
        <div class="g-herramientas">${selectorPeriodo(periodos)}
          ${S.esAdmin ? `<button type="button" class="g-boton" data-agregar><i class="fas fa-plus" aria-hidden="true"></i> Asignar curso</button>` : ''}</div>
      </div>
      ${S.esAdmin ? `<div class="g-panel">
        <div class="g-panel-cab"><h2>Por docente</h2><p>Periodo ${esc(S.periodo)}</p></div>
        ${filas.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Docente</th><th class="num">Cursos</th><th class="num">Horas contratadas</th><th class="num">Horas por semana en el horario</th><th class="num">Costo estimado</th></tr></thead>
          <tbody>${filas.map(f => `<tr><td>${esc(f.docente)}</td><td class="num">${f.cursos}</td><td class="num">${numero(f.horas_contratadas)} h</td>
            <td class="num">${numero(f.horas_semana)} h${Number(f.horas_semana) === 0 && Number(f.horas_contratadas) > 0 ? ' <span class="g-chip g-chip-emitida">sin horario</span>' : ''}</td>
            <td class="num">${f.costo_cop ? cop(f.costo_cop) : '—'}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td></td><td class="num">${numero(tot.h)} h</td><td class="num">${numero(tot.sem)} h</td><td class="num">${cop(tot.c)}</td></tr></tfoot>
        </table></div>` : vacio('fa-layer-group', 'Nadie tiene carga asignada en este periodo.')}
      </div>` : ''}
      <div class="g-panel">
        <div class="g-panel-cab"><h2>Asignaciones</h2><p>${carga.length} ${carga.length === 1 ? 'curso asignado' : 'cursos asignados'}</p></div>
        ${carga.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr>${S.esAdmin ? '<th>Docente</th>' : ''}<th>Curso</th><th>Rol</th><th class="num">Horas</th>${S.esAdmin ? '<th class="num">Valor hora</th><th class="num">Subtotal</th><th></th>' : ''}</tr></thead>
          <tbody>${carga.map(c => `<tr>${S.esAdmin ? `<td>${esc(nombreDocente(c.docente_id))}</td>` : ''}
            <td>${esc(nombreCurso(c.curso_id))}${c.observaciones ? `<span class="g-sub">${esc(c.observaciones)}</span>` : ''}</td>
            <td>${esc(ROLES_CARGA.find(r => r[0] === c.rol)?.[1])}</td><td class="num">${numero(c.horas_contratadas)} h</td>
            ${S.esAdmin ? `<td class="num">${c.valor_hora_cop != null ? cop(c.valor_hora_cop) : '—'}</td><td class="num">${c.valor_hora_cop != null ? cop(c.valor_hora_cop * c.horas_contratadas) : '—'}</td>
            <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-editar="${c.id}">Editar</button></td>` : ''}</tr>`).join('')}</tbody>
        </table></div>` : vacio('fa-chalkboard-teacher', S.esAdmin ? 'Asigna el primer curso a un docente para este periodo.' : 'No tienes cursos asignados en este periodo.')}
      </div>
    </section>`;
  enlazarPeriodo(main, vistaCarga);
  if (!S.esAdmin) return;
  $('[data-agregar]', main).addEventListener('click', () => fichaCarga({}, main));
  $$('[data-editar]', main).forEach(b => b.addEventListener('click', () => fichaCarga(carga.find(c => c.id === b.dataset.editar), main)));
}
function fichaCarga(c, main) {
  const nuevo = !c.id;
  const { cerrar, dlg } = dialogo({
    titulo: nuevo ? 'Asignar curso a un docente' : 'Editar asignación',
    cuerpo: `<div class="g-rejilla">
      ${campo('Docente', `<select name="docente_id" required>${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), c.docente_id, 'Elige un docente')}</select>`, 'g-ancho')}
      ${campo('Curso', `<select name="curso_id" required>${opciones(S.cursos.map(x => [x.id, x.nombre]), c.curso_id, 'Elige un curso')}</select>`, 'g-ancho')}
      ${campo('Periodo', `<input name="periodo" required pattern="\\d{4}-(1|2|[A-Za-z0-9]+)" value="${esc(c.periodo || S.periodo)}">`)}
      ${campo('Rol', `<select name="rol">${opciones(ROLES_CARGA, c.rol || 'titular')}</select>`)}
      ${campo('Horas contratadas en el periodo', `<input name="horas_contratadas" type="number" min="0.5" step="0.5" required value="${esc(c.horas_contratadas)}">`)}
      ${campo('Valor por hora (COP)', `<input name="valor_hora_cop" type="number" min="0" step="1000" value="${esc(c.valor_hora_cop)}">`)}
      ${campo('Observaciones', `<input name="observaciones" value="${esc(c.observaciones)}">`, 'g-ancho')}
    </div>${S.cursos.length ? '' : '<div class="g-aviso" style="margin:14px 0 0"><i class="fas fa-info-circle"></i><p>Primero crea un curso en el aula.</p></div>'}`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar>Quitar asignación</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Asignar' : 'Guardar'}</button>`,
    alEnviar: async d => {
      const fila = { docente_id: d.docente_id, curso_id: Number(d.curso_id), periodo: d.periodo.trim(), rol: d.rol, horas_contratadas: Number(d.horas_contratadas), valor_hora_cop: nulo(d.valor_hora_cop), observaciones: nulo(d.observaciones.trim()) };
      const { error } = nuevo ? await supabase.from('carga_academica').insert(fila) : await supabase.from('carga_academica').update(fila).eq('id', c.id);
      if (error) throw error;
      S.periodo = fila.periodo;
      cerrar(); toast(nuevo ? 'Curso asignado' : 'Asignación actualizada'); vistaCarga(main);
    }
  });
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Quitar asignación', 'El docente dejará de tener este curso en su carga del periodo.', 'Quitar')) return;
    const { error } = await supabase.from('carga_academica').delete().eq('id', c.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Asignación quitada'); vistaCarga(main);
  });
}

/* ================================================================ INGRESOS */
const METODOS = { transferencia: 'Transferencia', efectivo: 'Efectivo', tarjeta: 'Tarjeta', pse: 'PSE', convenio: 'Convenio', otro: 'Otro' };
const fIng = { desde: null, hasta: null, curso: '', metodo: '' };
async function vistaIngresos(main) {
  fIng.desde ??= hoy().slice(0, 8) + '01'; fIng.hasta ??= hoy();
  let q = supabase.from('ingresos').select('*').gte('fecha', fIng.desde).lte('fecha', fIng.hasta).order('fecha', { ascending: false }).order('creado_en', { ascending: false });
  if (fIng.curso) q = q.eq('curso_id', fIng.curso);
  if (fIng.metodo) q = q.eq('metodo', fIng.metodo);
  const [{ data, error }, fac] = await Promise.all([q, supabase.from('facturas').select('id, numero, estado, ingreso_id').not('ingreso_id', 'is', null).neq('estado', 'anulada')]);
  if (error) throw error;
  const factPor = new Map((fac.data || []).map(f => [f.ingreso_id, f]));
  const total = data.reduce((s, i) => s + i.monto_cop, 0);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Ingresos</h1><p>Todo el dinero que entra. Los pagos PSE aprobados se registran solos; transferencias, efectivo o convenios se agregan aquí.</p></div>
        <div class="g-herramientas">
          <button type="button" class="g-boton g-boton-claro" data-csv><i class="fas fa-download" aria-hidden="true"></i> Exportar CSV</button>
          <button type="button" class="g-boton" data-agregar><i class="fas fa-plus" aria-hidden="true"></i> Registrar ingreso</button>
        </div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <input type="date" data-f="desde" value="${fIng.desde}" aria-label="Desde"><input type="date" data-f="hasta" value="${fIng.hasta}" aria-label="Hasta">
        <select data-f="curso" aria-label="Curso">${opciones(S.cursos.map(c => [c.id, c.nombre]), fIng.curso, 'Todos los cursos')}</select>
        <select data-f="metodo" aria-label="Medio de pago">${opciones(Object.entries(METODOS), fIng.metodo, 'Todos los medios')}</select>
      </div>
      <div class="g-panel">
        ${data.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Fecha</th><th>Concepto</th><th>Pagador</th><th>Medio</th><th class="num">Monto</th><th>Factura</th><th></th></tr></thead>
          <tbody>${data.map(i => { const f = factPor.get(i.id); return `<tr>
            <td class="num">${esc(fecha(i.fecha))}</td>
            <td>${esc(i.concepto)}${i.curso_id ? `<span class="g-sub">${esc(nombreCurso(i.curso_id))}</span>` : ''}</td>
            <td>${esc(i.pagador_nombre)}${i.pagador_documento ? `<span class="g-sub">Doc. ${esc(i.pagador_documento)}</span>` : ''}</td>
            <td>${esc(METODOS[i.metodo])}${i.referencia ? `<span class="g-sub">Ref. ${esc(i.referencia)}</span>` : ''}</td>
            <td class="num"><strong>${cop(i.monto_cop)}</strong></td>
            <td>${f ? `<a href="#facturas" data-ver-factura="${f.id}">${esc(f.numero || 'Borrador')}</a>` : `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-facturar="${i.id}">Facturar</button>`}</td>
            <td class="g-acciones-fila">${i.metodo === 'pse' && i.pago_referencia ? '<span class="g-chip" title="Registrado por el pago en línea">Automático</span>' : `<button type="button" class="g-boton g-boton-claro g-boton-chico g-icono" data-editar="${i.id}" aria-label="Editar ingreso"><i class="fas fa-pen"></i></button>`}</td>
          </tr>`; }).join('')}</tbody>
          <tfoot><tr><td colspan="4">${data.length} ${data.length === 1 ? 'ingreso' : 'ingresos'}</td><td class="num">${cop(total)}</td><td colspan="2"></td></tr></tfoot>
        </table></div>` : vacio('fa-coins', 'No hay ingresos en estas fechas.', `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-agregar2>Registrar un ingreso</button>`)}
      </div>
    </section>`;
  $$('[data-f]', main).forEach(el => el.addEventListener('change', () => { fIng[el.dataset.f] = el.value; vistaIngresos(main); }));
  $$('[data-agregar],[data-agregar2]', main).forEach(b => b.addEventListener('click', () => fichaIngreso({}, main)));
  $$('[data-editar]', main).forEach(b => b.addEventListener('click', () => fichaIngreso(data.find(i => i.id === b.dataset.editar), main)));
  $$('[data-facturar]', main).forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const { data: id, error } = await supabase.rpc('facturar_ingreso', { p_ingreso: b.dataset.facturar });
    if (error) { b.disabled = false; return toast(mensajeError(error), true); }
    location.hash = 'facturas'; setTimeout(() => abrirFactura(id), 300);
  }));
  $$('[data-ver-factura]', main).forEach(a => a.addEventListener('click', () => setTimeout(() => abrirFactura(a.dataset.verFactura), 300)));
  $('[data-csv]', main).addEventListener('click', () => descargarCSV(`ingresos_${fIng.desde}_${fIng.hasta}.csv`,
    [['Fecha', 'Concepto', 'Curso', 'Pagador', 'Documento', 'Correo', 'Medio', 'Referencia', 'Monto COP', 'Factura']].concat(
      data.map(i => [i.fecha, i.concepto, nombreCurso(i.curso_id), i.pagador_nombre, i.pagador_documento, i.pagador_email, METODOS[i.metodo], i.referencia, i.monto_cop, factPor.get(i.id)?.numero || '']))));
}
function fichaIngreso(i, main) {
  const nuevo = !i.id;
  const { cerrar, dlg } = dialogo({
    titulo: nuevo ? 'Registrar ingreso' : 'Editar ingreso',
    cuerpo: `<div class="g-rejilla">
      ${campo('Fecha', `<input name="fecha" type="date" required value="${esc(i.fecha || hoy())}">`)}
      ${campo('Monto (COP)', `<input name="monto_cop" type="number" min="1" step="1" required value="${esc(i.monto_cop)}">`)}
      ${campo('Curso', `<select name="curso_id">${opciones(S.cursos.map(c => [c.id, c.nombre]), i.curso_id, 'Sin curso')}</select>`)}
      ${campo('Medio de pago', `<select name="metodo">${opciones(Object.entries(METODOS).filter(([k]) => k !== 'pse' || i.metodo === 'pse'), i.metodo || 'transferencia')}</select>`)}
      ${campo('Concepto', `<input name="concepto" required value="${esc(i.concepto)}" placeholder="Matrícula, cuota 2 de 3, convenio empresa…">`, 'g-ancho')}
      ${campo('Pagador', `<input name="pagador_nombre" required value="${esc(i.pagador_nombre)}">`)}
      ${campo('Documento del pagador', `<input name="pagador_documento" value="${esc(i.pagador_documento)}" inputmode="numeric">`)}
      ${campo('Correo del pagador', `<input name="pagador_email" type="email" value="${esc(i.pagador_email)}">`)}
      ${campo('Referencia o comprobante', `<input name="referencia" value="${esc(i.referencia)}">`)}
      ${campo('Notas', `<input name="notas" value="${esc(i.notas)}">`, 'g-ancho')}
    </div>`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar>Eliminar</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Registrar' : 'Guardar'}</button>`,
    alEnviar: async d => {
      const fila = { fecha: d.fecha, monto_cop: Number(d.monto_cop), curso_id: nulo(d.curso_id), metodo: d.metodo, concepto: d.concepto.trim(), pagador_nombre: d.pagador_nombre.trim(), pagador_documento: nulo(d.pagador_documento.trim()), pagador_email: nulo(d.pagador_email.trim()), referencia: nulo(d.referencia.trim()), notas: nulo(d.notas.trim()) };
      const { error } = nuevo ? await supabase.from('ingresos').insert(fila) : await supabase.from('ingresos').update(fila).eq('id', i.id);
      if (error) throw error;
      cerrar(); toast(nuevo ? 'Ingreso registrado' : 'Ingreso actualizado'); vistaIngresos(main);
    }
  });
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Eliminar ingreso', `Se borrará el ingreso de <b>${esc(cop(i.monto_cop))}</b>. Si tiene factura, la factura se conserva.`, 'Eliminar')) return;
    const { error } = await supabase.from('ingresos').delete().eq('id', i.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Ingreso eliminado'); vistaIngresos(main);
  });
}
function descargarCSV(nombre, filas) {
  const csv = filas.map(f => f.map(v => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })), download: nombre });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ================================================================ FACTURAS */
const ESTADOS_F = { borrador: 'Borrador', emitida: 'Pendiente de pago', pagada: 'Pagada', anulada: 'Anulada' };
const TIPOS_DOC = [['CC', 'Cédula de ciudadanía'], ['NIT', 'NIT'], ['CE', 'Cédula de extranjería'], ['PPT', 'Permiso de protección temporal'], ['PA', 'Pasaporte'], ['TI', 'Tarjeta de identidad']];
let fFac = { estado: '', buscar: '' };
const chipEstado = e => `<span class="g-chip g-chip-${e}">${esc(ESTADOS_F[e])}</span>`;

async function vistaFacturas(main) {
  const { data, error } = await supabase.from('facturas').select('*').order('creado_en', { ascending: false });
  if (error) throw error;
  const t = fFac.buscar.toLowerCase();
  const lista = data.filter(f => (!fFac.estado || f.estado === fFac.estado) && (!t || [f.numero, f.cliente_nombre, f.cliente_documento].join(' ').toLowerCase().includes(t)));
  const pendiente = data.filter(f => f.estado === 'emitida').reduce((s, f) => s + Number(f.total_cop), 0);
  const faltanDatos = !S.config?.nit || !S.config?.direccion;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Facturas</h1><p>Crea la factura como borrador, revísala y emítela: el número se asigna en orden y ya no se puede modificar. Puedes imprimirla o guardarla en PDF.</p></div>
        <div class="g-herramientas">
          <button type="button" class="g-boton g-boton-claro" data-config><i class="fas fa-cog" aria-hidden="true"></i> Datos de facturación</button>
          <button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> Nueva factura</button>
        </div>
      </div>
      ${faltanDatos ? `<div class="g-aviso"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i><p><b>Completa los datos del emisor</b> (NIT y dirección) antes de emitir: se imprimen en cada factura.</p><button type="button" class="g-boton g-boton-claro g-boton-chico" data-config2>Completar ahora</button></div>` : ''}
      <div class="g-herramientas" style="margin-bottom:14px">
        <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Número, cliente o documento" value="${esc(fFac.buscar)}" aria-label="Buscar facturas"></label>
        <select data-estado aria-label="Estado">${opciones(Object.entries(ESTADOS_F), fFac.estado, 'Todos los estados')}</select>
        ${pendiente ? `<span class="g-sub num" style="margin-left:auto">Por cobrar: <b style="color:var(--tinta)">${cop(pendiente)}</b></span>` : ''}
      </div>
      <div class="g-panel">
        ${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th class="num">Total</th><th>Estado</th><th></th></tr></thead>
          <tbody>${lista.map(f => `<tr>
            <td><strong>${esc(f.numero || '—')}</strong></td>
            <td class="num">${esc(fecha(f.fecha_emision || f.creado_en))}${f.estado === 'emitida' && f.fecha_vencimiento && f.fecha_vencimiento < hoy() ? '<span class="g-sub g-vence">Vencida</span>' : ''}</td>
            <td>${esc(f.cliente_nombre)}<span class="g-sub">${esc(f.cliente_tipo_doc)} ${esc(f.cliente_documento)}</span></td>
            <td class="num"><strong>${cop(f.total_cop)}</strong></td>
            <td>${chipEstado(f.estado)}</td>
            <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${f.id}">${f.estado === 'borrador' ? 'Editar' : 'Ver'}</button></td>
          </tr>`).join('')}</tbody>
        </table></div>` : vacio('fa-file-invoice', data.length ? 'Ninguna factura coincide con el filtro.' : 'Aún no hay facturas. Crea una aquí o desde un ingreso con el botón “Facturar”.')}
      </div>
    </section>`;
  const buscar = $('[data-buscar]', main);
  buscar.addEventListener('input', () => { fFac.buscar = buscar.value; clearTimeout(buscar.t); buscar.t = setTimeout(async () => { await vistaFacturas(main); const b = $('[data-buscar]', main); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); });
  $('[data-estado]', main).addEventListener('change', e => { fFac.estado = e.target.value; vistaFacturas(main); });
  $$('[data-config],[data-config2]', main).forEach(b => b.addEventListener('click', fichaConfig));
  $('[data-nueva]', main).addEventListener('click', () => editorFactura(null));
  $$('[data-abrir]', main).forEach(b => b.addEventListener('click', () => abrirFactura(b.dataset.abrir)));
}
const refrescarFacturas = () => { if (location.hash === '#facturas') vistaFacturas($('#gMain')); };

async function abrirFactura(id) {
  const [{ data: f, error }, { data: items }] = await Promise.all([
    supabase.from('facturas').select('*').eq('id', id).single(),
    supabase.from('factura_items').select('*').eq('factura_id', id).order('orden'),
  ]);
  if (error) return toast(mensajeError(error), true);
  if (f.estado === 'borrador') editorFactura(f, items); else verFactura(f, items);
}

function editorFactura(f, items = []) {
  const nueva = !f;
  f ||= { cliente_tipo_doc: 'CC', iva_pct: S.config?.iva_pct ?? 0, descuento_cop: 0 };
  if (!items.length) items = [{ descripcion: '', cantidad: 1, valor_unitario_cop: '' }];
  const filaItem = (it = {}) => `<tr>
    <td><input name="it_desc" required value="${esc(it.descripcion)}" placeholder="Curso, matrícula, material…" aria-label="Descripción">
      <select name="it_curso" aria-label="Curso relacionado" style="margin-top:4px;font-size:.85rem;min-height:32px">${opciones(S.cursos.map(c => [c.id, c.nombre]), it.curso_id, 'Sin curso relacionado')}</select></td>
    <td><input name="it_cant" type="number" min="0.01" step="0.01" required value="${esc(it.cantidad ?? 1)}" aria-label="Cantidad"></td>
    <td><input name="it_valor" type="number" min="0" step="1" required value="${esc(it.valor_unitario_cop)}" aria-label="Valor unitario"></td>
    <td class="num" data-sub></td>
    <td><button type="button" class="g-boton g-boton-claro g-icono" data-quitar aria-label="Quitar línea"><i class="fas fa-times"></i></button></td></tr>`;
  const { dlg, form, cerrar } = dialogo({
    titulo: nueva ? 'Nueva factura' : 'Borrador de factura',
    ancho: true,
    cuerpo: `
      <h3 style="margin-bottom:10px">Cliente</h3>
      <div class="g-rejilla g-rejilla-3">
        ${campo('Nombre o razón social', `<input name="cliente_nombre" required value="${esc(f.cliente_nombre)}">`, 'g-ancho')}
        ${campo('Tipo de documento', `<select name="cliente_tipo_doc">${opciones(TIPOS_DOC, f.cliente_tipo_doc)}</select>`)}
        ${campo('Número de documento', `<input name="cliente_documento" required value="${esc(f.cliente_documento === 'Sin documento' ? '' : f.cliente_documento)}">`)}
        ${campo('Correo', `<input name="cliente_email" type="email" value="${esc(f.cliente_email)}">`)}
        ${campo('Teléfono', `<input name="cliente_telefono" value="${esc(f.cliente_telefono)}">`)}
        ${campo('Dirección', `<input name="cliente_direccion" value="${esc(f.cliente_direccion)}">`, 'g-ancho' )}
      </div>
      <div class="g-separador">
        <h3 style="margin-bottom:10px">Detalle</h3>
        <div class="g-tabla-envoltura" style="margin:0;padding:0"><table class="g-items">
          <thead><tr><th>Descripción</th><th>Cantidad</th><th>Valor unitario</th><th class="num">Subtotal</th><th></th></tr></thead>
          <tbody data-items>${items.map(filaItem).join('')}</tbody>
        </table></div>
        <button type="button" class="g-boton g-boton-claro g-boton-chico" data-mas style="margin-top:8px"><i class="fas fa-plus" aria-hidden="true"></i> Agregar línea</button>
      </div>
      <div class="g-separador" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:start">
        <div class="g-rejilla">
          ${campo('Descuento (COP)', `<input name="descuento_cop" type="number" min="0" step="1" value="${esc(f.descuento_cop || 0)}">`)}
          ${campo('IVA (%)', `<input name="iva_pct" type="number" min="0" max="100" step="0.01" value="${esc(f.iva_pct ?? 0)}">`)}
          ${campo('Vence en (días)', `<input name="dias" type="number" min="0" step="1" value="0">`)}
          ${campo('Notas para el cliente', `<input name="notas" value="${esc(f.notas)}" placeholder="Forma de pago, cuenta bancaria…">`)}
        </div>
        <dl class="g-totales" data-totales></dl>
      </div>`,
    pie: `${nueva ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar>Eliminar borrador</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton g-boton-claro" value="guardar">Guardar borrador</button>
      <button type="submit" class="g-boton" value="emitir"><i class="fas fa-check" aria-hidden="true"></i> Emitir factura</button>`,
    alEnviar: async (d, accion) => {
      const filas = $$('[data-items] tr', dlg).map((tr, i) => ({
        orden: i + 1, descripcion: $('[name=it_desc]', tr).value.trim(), curso_id: nulo($('[name=it_curso]', tr).value),
        cantidad: Number($('[name=it_cant]', tr).value), valor_unitario_cop: Math.round(Number($('[name=it_valor]', tr).value)),
      }));
      if (!filas.length) throw new Error('Agrega al menos una línea.');
      const cab = {
        cliente_nombre: d.cliente_nombre.trim(), cliente_tipo_doc: d.cliente_tipo_doc, cliente_documento: d.cliente_documento.trim(),
        cliente_email: nulo(d.cliente_email.trim()), cliente_telefono: nulo(d.cliente_telefono.trim()), cliente_direccion: nulo(d.cliente_direccion.trim()),
        descuento_cop: Math.round(Number(d.descuento_cop) || 0), iva_pct: Number(d.iva_pct) || 0, notas: nulo(d.notas.trim()),
      };
      let id = f.id;
      if (!id) {
        const { data, error } = await supabase.from('facturas').insert(cab).select('id').single();
        if (error) throw error; id = data.id; f.id = id;
      } else {
        const { error } = await supabase.from('facturas').update(cab).eq('id', id);
        if (error) throw error;
        const { error: e2 } = await supabase.from('factura_items').delete().eq('factura_id', id);
        if (e2) throw e2;
      }
      const { error: e3 } = await supabase.from('factura_items').insert(filas.map(x => ({ ...x, factura_id: id })));
      if (e3) throw e3;
      if (accion === 'emitir') {
        if (!S.config?.nit && !await confirmar('Faltan datos del emisor', 'La factura saldrá sin NIT ni dirección del emisor. ¿Emitirla de todas formas?', 'Emitir sin esos datos', false)) { refrescarFacturas(); return; }
        if (!await confirmar('Emitir factura', `Se asignará el siguiente número consecutivo y la factura ya no se podrá editar (solo anular). Total: <b>${esc($('dd.g-total', dlg)?.textContent || '')}</b>.`, 'Emitir', false)) { refrescarFacturas(); return; }
        const { data: emitida, error } = await supabase.rpc('emitir_factura', { p_id: id, p_dias_vencimiento: Number(d.dias) || 0 });
        if (error) throw error;
        cerrar(); toast(`Factura ${emitida.numero} emitida`); refrescarFacturas(); abrirFactura(id);
      } else { cerrar(); toast('Borrador guardado'); refrescarFacturas(); }
    }
  });
  const recalcular = () => {
    let sub = 0;
    $$('[data-items] tr', dlg).forEach(tr => {
      const v = Number($('[name=it_cant]', tr).value) * Number($('[name=it_valor]', tr).value) || 0;
      sub += v; $('[data-sub]', tr).textContent = cop(Math.round(v));
    });
    sub = Math.round(sub);
    const desc = Math.round(Number($('[name=descuento_cop]', dlg).value) || 0), base = Math.max(sub - desc, 0);
    const iva = Math.round(base * (Number($('[name=iva_pct]', dlg).value) || 0) / 100);
    $('[data-totales]', dlg).innerHTML = `<dt>Subtotal</dt><dd>${cop(sub)}</dd>${desc ? `<dt>Descuento</dt><dd>− ${cop(desc)}</dd>` : ''}
      <dt>IVA ${numero($('[name=iva_pct]', dlg).value || 0)}%</dt><dd>${cop(iva)}</dd><dt class="g-total">Total</dt><dd class="g-total">${cop(base + iva)}</dd>`;
  };
  const enlazarFila = tr => $('[data-quitar]', tr).addEventListener('click', () => { if ($$('[data-items] tr', dlg).length > 1) { tr.remove(); recalcular(); } });
  $$('[data-items] tr', dlg).forEach(enlazarFila);
  $('[data-mas]', dlg).addEventListener('click', () => { $('[data-items]', dlg).insertAdjacentHTML('beforeend', filaItem()); const tr = $('[data-items] tr:last-child', dlg); enlazarFila(tr); $('[name=it_desc]', tr).focus(); recalcular(); });
  $('[data-items]', dlg).addEventListener('change', e => {
    if (e.target.name !== 'it_curso' || !e.target.value) return;
    const desc = $('[name=it_desc]', e.target.closest('tr'));
    if (!desc.value.trim()) desc.value = nombreCurso(e.target.value);
  });
  form.addEventListener('input', recalcular);
  recalcular();
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Eliminar borrador', 'El borrador se eliminará. Como no fue emitido, no gasta número.', 'Eliminar')) return;
    const { error } = await supabase.from('facturas').delete().eq('id', f.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Borrador eliminado'); refrescarFacturas();
  });
}

function documentoFactura(f, items) {
  const e = f.emisor || {};
  return `<article class="g-documento">
    <header class="g-doc-cab">
      <div class="g-doc-emisor"><img src="logo.png" alt="">
        <div><strong>${esc(e.razon_social || 'AcademIA')}</strong>
          ${e.nit ? `NIT ${esc(e.nit)}<br>` : ''}${e.regimen ? `${esc(e.regimen)}<br>` : ''}
          ${[e.direccion, e.ciudad].filter(Boolean).map(esc).join(' · ')}<br>
          ${[e.telefono, e.email].filter(Boolean).map(esc).join(' · ')}</div></div>
      <div class="g-doc-numero"><h2>${esc(e.titulo || 'Factura de venta')}</h2><div class="g-doc-n">${esc(f.numero)}</div>
        Fecha de emisión: ${esc(fecha(f.fecha_emision))}<br>
        ${f.fecha_vencimiento && f.fecha_vencimiento !== f.fecha_emision ? `Vence: ${esc(fecha(f.fecha_vencimiento))}<br>` : ''}
        ${f.estado === 'pagada' ? '<span class="g-sello g-sello-pagada">PAGADA</span>' : f.estado === 'anulada' ? '<span class="g-sello g-sello-anulada">ANULADA</span>' : ''}</div>
    </header>
    <section class="g-doc-cliente">
      <div><b>Cliente:</b> ${esc(f.cliente_nombre)}</div>
      <div><b>${esc(f.cliente_tipo_doc)}:</b> ${esc(f.cliente_documento)}</div>
      ${f.cliente_direccion ? `<div><b>Dirección:</b> ${esc(f.cliente_direccion)}</div>` : ''}
      ${f.cliente_telefono ? `<div><b>Teléfono:</b> ${esc(f.cliente_telefono)}</div>` : ''}
      ${f.cliente_email ? `<div><b>Correo:</b> ${esc(f.cliente_email)}</div>` : ''}
    </section>
    <table><thead><tr><th>Descripción</th><th class="num">Cantidad</th><th class="num">Valor unitario</th><th class="num">Valor</th></tr></thead>
      <tbody>${items.map(it => `<tr><td>${esc(it.descripcion)}</td><td class="num">${numero(it.cantidad)}</td><td class="num">${cop(it.valor_unitario_cop)}</td><td class="num">${cop(Math.round(it.cantidad * it.valor_unitario_cop))}</td></tr>`).join('')}</tbody></table>
    <dl class="g-totales"><dt>Subtotal</dt><dd>${cop(f.subtotal_cop)}</dd>${Number(f.descuento_cop) ? `<dt>Descuento</dt><dd>− ${cop(f.descuento_cop)}</dd>` : ''}
      <dt>IVA ${numero(f.iva_pct)}%</dt><dd>${cop(f.iva_cop)}</dd><dt class="g-total">Total a pagar</dt><dd class="g-total">${cop(f.total_cop)}</dd></dl>
    <footer class="g-doc-pie">
      ${f.notas ? `<p style="margin:0 0 6px"><b>Notas:</b> ${esc(f.notas)}</p>` : ''}
      ${f.estado === 'anulada' ? `<p style="margin:0 0 6px;color:var(--peligro)"><b>Anulada:</b> ${esc(f.motivo_anulacion)}</p>` : ''}
      ${e.resolucion ? `<p style="margin:0 0 6px">${esc(e.resolucion)}</p>` : ''}
      ${e.nota_pie ? `<p style="margin:0">${esc(e.nota_pie)}</p>` : ''}
    </footer>
  </article>`;
}
function verFactura(f, items) {
  const { dlg, cerrar } = dialogo({
    titulo: `${f.emisor?.titulo || 'Factura'} ${f.numero}`,
    ancho: true,
    cuerpo: documentoFactura(f, items),
    pie: `${f.estado !== 'anulada' ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-anular>Anular</button>` : ''}
      <button type="button" class="g-boton g-boton-claro" data-imprimir><i class="fas fa-print" aria-hidden="true"></i> Imprimir o guardar PDF</button>
      ${f.estado === 'emitida' ? `<button type="button" class="g-boton g-boton-ok" data-pagar><i class="fas fa-check" aria-hidden="true"></i> Registrar pago</button>` : ''}`,
  });
  $('[data-imprimir]', dlg).addEventListener('click', () => {
    $('#gImprimir').innerHTML = documentoFactura(f, items);
    const t = document.title; document.title = `${f.numero} ${f.cliente_nombre}`;
    window.print(); document.title = t;
  });
  $('[data-pagar]', dlg)?.addEventListener('click', () => {
    cerrar();
    const { cerrar: c2 } = dialogo({
      titulo: `Registrar pago de ${f.numero}`,
      cuerpo: `<p style="margin:0 0 14px">${f.ingreso_id ? 'Esta factura ya tiene un ingreso asociado; solo se marcará como pagada.' : `Se registrará un ingreso de <b>${esc(cop(f.total_cop))}</b> y la factura quedará pagada.`}</p>
        <div class="g-rejilla">${campo('Medio de pago', `<select name="metodo">${opciones(Object.entries(METODOS).filter(([k]) => k !== 'pse'), 'transferencia')}</select>`)}
        ${campo('Fecha del pago', `<input name="fecha" type="date" value="${hoy()}" required>`)}
        ${campo('Referencia o comprobante', `<input name="referencia">`, 'g-ancho')}</div>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton g-boton-ok">Marcar como pagada</button>`,
      alEnviar: async d => {
        const { error } = await supabase.rpc('registrar_pago_factura', { p_id: f.id, p_metodo: d.metodo, p_fecha: d.fecha, p_referencia: nulo(d.referencia.trim()) });
        if (error) throw error;
        c2(); toast(`${f.numero} quedó pagada`); refrescarFacturas();
      }
    });
  });
  $('[data-anular]', dlg)?.addEventListener('click', () => {
    cerrar();
    const { cerrar: c2 } = dialogo({
      titulo: `Anular ${f.numero}`,
      cuerpo: `<p style="margin:0 0 14px">La factura conserva su número pero queda sin validez. Para cobrar de nuevo, crea una factura nueva.${f.ingreso_id ? ' El ingreso registrado no se borra.' : ''}</p>
        ${campo('Motivo de la anulación', `<textarea name="motivo" required rows="3" placeholder="Ej.: datos del cliente errados"></textarea>`)}`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton g-boton-peligro">Anular factura</button>`,
      alEnviar: async d => {
        const { error } = await supabase.rpc('anular_factura', { p_id: f.id, p_motivo: d.motivo });
        if (error) throw error;
        c2(); toast(`${f.numero} anulada`); refrescarFacturas();
      }
    });
  });
}

function fichaConfig() {
  const c = S.config || {};
  const { cerrar } = dialogo({
    titulo: 'Datos de facturación',
    ancho: true,
    cuerpo: `
      <div class="g-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><p>En Colombia, quien está obligado a facturar debe emitir <b>factura electrónica validada por la DIAN</b>. Este sistema numera, controla e imprime tus documentos; para que tengan validez fiscal se deben transmitir con un proveedor autorizado o el facturador gratuito de la DIAN. Si no estás obligado a facturar, usa el título “Cuenta de cobro”.</p></div>
      <div class="g-rejilla">
        ${campo('Título del documento', `<input name="titulo_documento" required list="gTitulos" value="${esc(c.titulo_documento || 'Factura de venta')}"><datalist id="gTitulos"><option value="Factura de venta"><option value="Cuenta de cobro"><option value="Documento equivalente"></datalist>`)}
        ${campo('Razón social', `<input name="razon_social" required value="${esc(c.razon_social)}">`)}
        ${campo('NIT', `<input name="nit" value="${esc(c.nit)}" placeholder="900.000.000-0">`)}
        ${campo('Régimen o responsabilidad', `<input name="regimen" value="${esc(c.regimen)}" placeholder="No responsable de IVA">`)}
        ${campo('Dirección', `<input name="direccion" value="${esc(c.direccion)}">`)}
        ${campo('Ciudad', `<input name="ciudad" value="${esc(c.ciudad)}">`)}
        ${campo('Teléfono', `<input name="telefono" value="${esc(c.telefono)}">`)}
        ${campo('Correo', `<input name="email" type="email" value="${esc(c.email)}">`)}
        ${campo('Resolución de numeración DIAN', `<input name="resolucion" value="${esc(c.resolucion)}" placeholder="Resolución No. … del … , rango AC-1 a AC-1000">`, 'g-ancho')}
        ${campo('Nota al pie', `<input name="nota_pie" value="${esc(c.nota_pie)}">`, 'g-ancho')}
        ${campo('Prefijo', `<input name="prefijo" required pattern="[A-Za-z0-9]{1,6}" value="${esc(c.prefijo || 'AC')}" style="text-transform:uppercase"><small>Letras o números, hasta 6</small>`)}
        ${campo('Siguiente número', `<input name="siguiente_numero" type="number" min="1" step="1" required value="${esc(c.siguiente_numero || 1)}"><small>Cámbialo solo si continúas una numeración anterior</small>`)}
        ${campo('IVA por defecto (%)', `<input name="iva_pct" type="number" min="0" max="100" step="0.01" value="${esc(c.iva_pct ?? 0)}">`)}
      </div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar datos</button>`,
    alEnviar: async d => {
      const fila = {
        titulo_documento: d.titulo_documento.trim(), razon_social: d.razon_social.trim(), nit: nulo(d.nit.trim()), regimen: nulo(d.regimen.trim()),
        direccion: nulo(d.direccion.trim()), ciudad: nulo(d.ciudad.trim()), telefono: nulo(d.telefono.trim()), email: nulo(d.email.trim()),
        resolucion: nulo(d.resolucion.trim()), nota_pie: nulo(d.nota_pie.trim()), prefijo: d.prefijo.trim().toUpperCase(),
        siguiente_numero: Number(d.siguiente_numero), iva_pct: Number(d.iva_pct) || 0, actualizado_en: new Date().toISOString(),
      };
      const { data, error } = await supabase.from('facturacion_config').update(fila).eq('id', true).select().single();
      if (error) throw error;
      S.config = data; cerrar(); toast('Datos de facturación guardados'); refrescarFacturas();
    }
  });
}

iniciar().catch(e => { $('#gMain').innerHTML = `<div class="g-panel">${vacio('fa-exclamation-triangle', esc(mensajeError(e)))}</div>`; });
