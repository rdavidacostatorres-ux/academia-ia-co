// AcademIA · Gestión: utilidades compartidas, estado y motor de listas/formularios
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
const S = { perfil: null, rol: '', esAdmin: false, esDocente: false, esEstudiante: false, cursos: [], docentes: [], equipo: [], sedes: [], salones: [], config: null,
  rango: 'mes', desde: null, hasta: null, periodo: periodoActual(), docenteFiltro: '', rangos: {} };
const nombreCurso = id => S.cursos.find(c => String(c.id) === String(id))?.nombre || '';
const nombreDocente = id => { const d = S.docentes.find(x => x.user_id === id); return d ? d.etiqueta : ''; };

/* Color fijo por curso (orden por id, sin ciclar: desde el noveno usan gris) */
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const colorCurso = id => { const i = S.cursos.findIndex(c => String(c.id) === String(id)); return i >= 0 && i < SERIES.length ? SERIES[i] : '#8b8d96'; };
const ETAPAS = [['nuevo', 'Nuevo'], ['contactado', 'Contactado'], ['interesado', 'Interesado'], ['negociacion', 'Por pagar'], ['matriculado', 'Matriculado'], ['perdido', 'Perdido']];
const COLOR_ETAPA = { nuevo: '#c9a9ac', contactado: '#b77d83', interesado: '#a9545c', negociacion: '#852027', matriculado: '#1f7a45', perdido: '#9a9ca5' };
const ORIGENES = [['manual', 'Registro manual'], ['web', 'Página web'], ['whatsapp', 'WhatsApp'], ['referido', 'Referido'], ['redes', 'Redes sociales'], ['evento', 'Evento'], ['pago_pse', 'Pago PSE'], ['otro', 'Otro']];
const TIPOS_ACT = [['nota', 'Nota', 'fa-sticky-note'], ['llamada', 'Llamada', 'fa-phone'], ['whatsapp', 'WhatsApp', 'fa-comment'], ['correo', 'Correo', 'fa-envelope'], ['reunion', 'Reunión', 'fa-users'], ['cambio_etapa', 'Cambio de etapa', 'fa-exchange-alt']];

const METODOS = { transferencia: 'Transferencia', efectivo: 'Efectivo', tarjeta: 'Tarjeta', pse: 'PSE', convenio: 'Convenio', otro: 'Otro' };

function descargarCSV(nombre, filas) {
  const csv = filas.map(f => f.map(v => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })), download: nombre });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}


/* ================================================================ más utilidades */
const ahoraLocal = () => { const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const aLocal = iso => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const enlaceWA = (tel, texto = '') => { const t = soloDigitos(tel); if (!t) return ''; return `https://wa.me/${t.length === 10 ? '57' + t : t}${texto ? '?text=' + encodeURIComponent(texto) : ''}`; };
const nombrePersona = p => p ? ([p.nombres, p.apellidos].filter(Boolean).join(' ') || p.nombre || p.email || '') : '';
const nombreAdmin = id => nombrePersona(S.equipo.find(x => x.user_id === id)) || '';
const nombreSede = id => S.sedes.find(x => x.id === id)?.nombre || '';
const nombreSalon = id => S.salones.find(x => x.id === id)?.nombre || '';
const chip = (texto, clase = '') => `<span class="g-chip ${clase}">${esc(texto)}</span>`;
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const recargar = () => window.__abrirSeccion?.();

/* Rango de fechas reutilizable */
function rangoFechas(clave, porDefecto = 'mes') {
  S.rangos ??= {};
  const r = S.rangos[clave] ??= { tipo: porDefecto };
  const h = hoy(); const [y, m] = h.split('-');
  if (r.tipo === 'mes') { r.desde = `${y}-${m}-01`; r.hasta = h; }
  if (r.tipo === 'trimestre') { const d = new Date(+y, +m - 3, 1); r.desde = d.toISOString().slice(0, 8) + '01'; r.hasta = h; }
  if (r.tipo === 'anio') { r.desde = `${y}-01-01`; r.hasta = h; }
  return r;
}
function controlRango(clave) {
  const r = S.rangos[clave];
  return `<div class="g-segmentado" role="group" aria-label="Periodo" data-rango-grupo="${clave}">
    ${[['mes', 'Este mes'], ['trimestre', '3 meses'], ['anio', 'Este año'], ['otro', 'Fechas']].map(([v, t]) =>
      `<button type="button" data-rango-tipo="${v}" aria-pressed="${r.tipo === v}">${t}</button>`).join('')}</div>
    <span data-rango-fechas ${r.tipo === 'otro' ? '' : 'hidden'} style="display:inline-flex;gap:6px">
      <input type="date" data-rango-desde value="${r.desde}" aria-label="Desde"><input type="date" data-rango-hasta value="${r.hasta}" aria-label="Hasta"></span>`;
}
function enlazarRango(main, clave, fn) {
  const r = S.rangos[clave];
  $$('[data-rango-tipo]', main).forEach(b => b.addEventListener('click', () => {
    r.tipo = b.dataset.rangoTipo;
    if (r.tipo === 'otro') { $('[data-rango-fechas]', main).hidden = false; $$('[data-rango-tipo]', main).forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    fn(main);
  }));
  $$('[data-rango-desde],[data-rango-hasta]', main).forEach(i => i.addEventListener('change', () => {
    r.desde = $('[data-rango-desde]', main).value || r.desde; r.hasta = $('[data-rango-hasta]', main).value || r.hasta; r.tipo = 'otro'; fn(main);
  }));
}

/* Archivos privados (bucket "gestion") */
async function subirArchivo(carpeta, archivo) {
  if (archivo.size > 20 * 1024 * 1024) throw new Error('El archivo supera 20 MB.');
  const ext = (archivo.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from('gestion').upload(ruta, archivo, { contentType: archivo.type || undefined });
  if (error) throw error;
  return ruta;
}
async function abrirArchivo(ruta) {
  const { data, error } = await supabase.storage.from('gestion').createSignedUrl(ruta, 300);
  if (error) return toast(mensajeError(error), true);
  window.open(data.signedUrl, '_blank', 'noopener');
}

/* ================================================================ motor de listas y formularios */
const filtrosTabla = {};
function controlCampo(c, valor) {
  const v = valor ?? c.defecto ?? '';
  const comun = `name="${c.n}" ${c.req ? 'required' : ''} ${c.lectura ? 'readonly' : ''}`;
  const op = typeof c.op === 'function' ? c.op() : c.op;
  switch (c.tipo) {
    case 'select': return `<select ${comun}>${opciones(op, v, c.req ? (c.vacio ?? 'Elige una opción') : (c.vacio ?? 'Sin definir'))}</select>`;
    case 'textarea': return `<textarea ${comun} rows="${c.filas || 3}" placeholder="${esc(c.ph || '')}">${esc(v)}</textarea>`;
    case 'check': return `<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="${c.n}" style="width:auto;min-height:0" ${v === true || v === 'true' ? 'checked' : ''}> ${esc(c.texto || '')}</label>`;
    case 'money': return `<input ${comun} type="number" min="${c.min ?? 0}" step="${c.step ?? 1}" value="${esc(v)}" inputmode="numeric">`;
    case 'number': return `<input ${comun} type="number" ${c.min != null ? `min="${c.min}"` : ''} ${c.max != null ? `max="${c.max}"` : ''} step="${c.step ?? 'any'}" value="${esc(v)}">`;
    case 'datetime': return `<input ${comun} type="datetime-local" value="${esc(v ? aLocal(v) : '')}">`;
    case 'tags': return `<input ${comun} value="${esc(Array.isArray(v) ? v.join(', ') : v)}" placeholder="${esc(c.ph || 'Separadas por coma')}">`;
    default: return `<input ${comun} type="${c.tipo || 'text'}" value="${esc(v)}" placeholder="${esc(c.ph || '')}" ${c.patron ? `pattern="${c.patron}"` : ''}>`;
  }
}
function leerCampos(campos, form) {
  const fila = {};
  for (const c of campos) {
    if (c.soloVer) continue;
    const el = form.elements[c.n];
    if (!el) continue;
    if (c.tipo === 'check') { fila[c.n] = el.checked; continue; }
    let v = typeof el.value === 'string' ? el.value.trim() : el.value;
    if (c.tipo === 'number' || c.tipo === 'money') v = v === '' ? null : Number(v);
    else if (c.tipo === 'tags') v = v ? v.split(',').map(x => x.trim()).filter(Boolean) : [];
    else if (c.tipo === 'datetime') v = v ? new Date(v).toISOString() : null;
    else if (v === '') v = null;
    if (c.mayus && v) v = v.toUpperCase();
    fila[c.n] = v;
  }
  return fila;
}
const formCampos = (campos, r = {}) => `<div class="g-rejilla">${campos.map(c =>
  c.separador ? `<h3 class="g-ancho" style="margin:8px 0 -4px">${esc(c.separador)}</h3>` :
  campo(c.e, controlCampo(c, r[c.n]) + (c.ayuda ? `<small>${esc(c.ayuda)}</small>` : ''), c.ancho ? 'g-ancho' : '')).join('')}</div>`;

/* Formulario de un registro (crear/editar) */
function fichaRegistro(cfg, r, alGuardar) {
  const nuevo = !r?.id;
  r ||= { ...(cfg.defecto || {}) };
  const campos = cfg.campos.filter(c => !(c.soloNuevo && !nuevo));
  const { dlg, cerrar, form } = dialogo({
    titulo: nuevo ? (cfg.tituloNuevo || cfg.nuevo) : (cfg.tituloEditar?.(r) || 'Editar'),
    ancho: cfg.ancho || campos.length > 8,
    cuerpo: (cfg.antesForm?.(r, nuevo) || '') + formCampos(campos, r) + (nuevo ? '' : (cfg.extraFicha?.(r) || '')),
    pie: `${!nuevo && cfg.borrar !== false && (!cfg.puedeBorrar || cfg.puedeBorrar(r)) ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar><i class="far fa-trash-alt" aria-hidden="true"></i> Eliminar</button>` : ''}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Guardar' : 'Guardar cambios'}</button>`,
    alEnviar: async (_d, _a, f) => {
      let fila = leerCampos(campos, f);
      if (cfg.preparar) fila = await cfg.preparar(fila, r, f, nuevo);
      const q = nuevo ? supabase.from(cfg.tabla).insert(fila).select().single() : supabase.from(cfg.tabla).update(fila).eq(cfg.clave || 'id', r[cfg.clave || 'id']).select().single();
      const { data, error } = await q;
      if (error) throw error;
      if (cfg.despuesGuardar) await cfg.despuesGuardar(data, f, nuevo);
      cerrar(); toast(nuevo ? (cfg.okNuevo || 'Guardado') : 'Cambios guardados'); alGuardar?.(data);
    }
  });
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Eliminar', cfg.textoBorrar?.(r) || 'El registro se eliminará y no se puede deshacer.', 'Eliminar')) return;
    const { error } = await supabase.from(cfg.tabla).delete().eq(cfg.clave || 'id', r[cfg.clave || 'id']);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Eliminado'); alGuardar?.(null);
  });
  cfg.alAbrir?.(r, dlg, form, nuevo);
  return dlg;
}

/* Vista de lista con búsqueda, filtros, tabla y formulario */
async function vistaTabla(main, cfg) {
  const f = filtrosTabla[cfg.clave_vista || cfg.tabla] ??= { buscar: '', ...(cfg.filtrosIniciales || {}) };
  let q = supabase.from(cfg.vista || cfg.tabla).select(cfg.select || '*');
  for (const fl of cfg.filtros || []) if (f[fl.n]) q = fl.aplicar ? fl.aplicar(q, f[fl.n]) : q.eq(fl.n, f[fl.n]);
  if (cfg.consulta) q = cfg.consulta(q, f);
  for (const [col, asc] of cfg.orden || [['creado_en', false]]) q = q.order(col, { ascending: asc });
  const { data, error } = await q;
  if (error) throw error;
  const t = (f.buscar || '').toLowerCase();
  const lista = (cfg.filtrar ? data.filter(r => cfg.filtrar(r, f)) : data)
    .filter(r => !t || (cfg.buscarEn || ['nombre']).map(k => typeof k === 'function' ? k(r) : r[k]).join(' ').toLowerCase().includes(t));
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>${esc(cfg.titulo)}</h1>${cfg.descripcion ? `<p>${cfg.descripcion}</p>` : ''}</div>
        <div class="g-herramientas">${cfg.herramientas || ''}
          ${cfg.csv ? `<button type="button" class="g-boton g-boton-claro" data-csv><i class="fas fa-download" aria-hidden="true"></i> Exportar</button>` : ''}
          ${cfg.nuevo && !cfg.soloLectura ? `<button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> ${esc(cfg.nuevo)}</button>` : ''}</div>
      </div>
      ${typeof cfg.antes === 'function' ? cfg.antes(data, f) : (cfg.antes || '')}
      <div class="g-herramientas" style="margin-bottom:14px">
        ${cfg.buscarEn !== false ? `<label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="${esc(cfg.ph || 'Buscar')}" value="${esc(f.buscar)}" aria-label="Buscar"></label>` : ''}
        ${(cfg.filtros || []).map(fl => `<select data-filtro="${fl.n}" aria-label="${esc(fl.e)}">${opciones(typeof fl.op === 'function' ? fl.op() : fl.op, f[fl.n], fl.vacio || 'Todos')}</select>`).join('')}
        ${cfg.resumenFiltro ? `<span class="g-sub num" style="margin-left:auto">${cfg.resumenFiltro(lista)}</span>` : ''}
      </div>
      <div class="g-panel">
        ${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr>${cfg.columnas.map(c => `<th class="${c.num ? 'num' : ''}">${esc(c.e)}</th>`).join('')}<th></th></tr></thead>
          <tbody>${lista.map((r, i) => `<tr>${cfg.columnas.map(c => `<td class="${c.num ? 'num' : ''}">${typeof c.v === 'function' ? c.v(r) : esc(r[c.v] ?? '')}</td>`).join('')}
            <td class="g-acciones-fila">${cfg.accionesFila?.(r) || ''}${cfg.soloLectura ? '' : `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${i}">${esc(cfg.textoAbrir || 'Abrir')}</button>`}</td></tr>`).join('')}</tbody>
          ${cfg.pie ? `<tfoot>${cfg.pie(lista)}</tfoot>` : ''}
        </table></div>` : vacio(cfg.icono || 'fa-inbox', data.length ? 'Nada coincide con la búsqueda.' : (cfg.vacio || 'Todavía no hay registros.'),
            cfg.nuevo && !cfg.soloLectura && !data.length ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-nuevo2>${esc(cfg.nuevo)}</button>` : '')}
      </div>
      ${typeof cfg.despues === 'function' ? '' : (cfg.despues || '')}
    </section>`;
  const recarga = () => vistaTabla(main, cfg);
  const buscar = $('[data-buscar]', main);
  buscar?.addEventListener('input', () => { f.buscar = buscar.value; clearTimeout(buscar.t); buscar.t = setTimeout(async () => { await recarga(); const b = $('[data-buscar]', main); b?.focus(); b?.setSelectionRange(b.value.length, b.value.length); }, 250); });
  $$('[data-filtro]', main).forEach(s => s.addEventListener('change', () => { f[s.dataset.filtro] = s.value; recarga(); }));
  const abrir = r => cfg.abrir ? cfg.abrir(r, recarga) : fichaRegistro(cfg, r, recarga);
  $$('[data-nuevo],[data-nuevo2]', main).forEach(b => b.addEventListener('click', () => abrir(null)));
  $$('[data-abrir]', main).forEach(b => b.addEventListener('click', () => abrir(lista[Number(b.dataset.abrir)])));
  $('[data-csv]', main)?.addEventListener('click', () => descargarCSV(`${cfg.tabla}_${hoy()}.csv`,
    [cfg.columnas.map(c => c.e)].concat(lista.map(r => cfg.columnas.map(c => (c.csv ? c.csv(r) : typeof c.v === 'function' ? c.v(r).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : r[c.v]))))));
  if (typeof cfg.despues === 'function') await cfg.despues(main, data, recarga);
  cfg.enlazar?.(main, lista, recarga);
}

export {
  supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla
};
