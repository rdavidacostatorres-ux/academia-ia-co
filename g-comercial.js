// AcademIA · Gestión comercial (CRM)
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, exportarExcel, descargarPDF, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;

/* ================================================================ catálogos comerciales */
const ESTADOS_COT = { borrador: 'Borrador', enviada: 'Enviada', aceptada: 'Aceptada', rechazada: 'Rechazada', vencida: 'Vencida' };
const CANALES = [['correo', 'Correo'], ['whatsapp', 'WhatsApp'], ['redes', 'Redes sociales'], ['evento', 'Evento'], ['web', 'Página web'], ['referidos', 'Referidos'], ['alianza', 'Alianza'], ['otro', 'Otro']];
const TIPOS_TAREA = [['tarea', 'Tarea', 'fa-check'], ['llamada', 'Llamada', 'fa-phone'], ['whatsapp', 'WhatsApp', 'fa-comment'], ['correo', 'Correo', 'fa-envelope'], ['reunion', 'Reunión', 'fa-users'], ['cobro', 'Cobro', 'fa-hand-holding-usd']];
const CAT_TICKET = [['academico', 'Académico'], ['pagos', 'Pagos'], ['plataforma', 'Plataforma / aula'], ['certificados', 'Certificados'], ['queja', 'Queja o reclamo'], ['otro', 'Otro']];
const PRIORIDADES = [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['urgente', 'Urgente']];
const ESTADOS_TICKET = [['abierto', 'Abierto'], ['en_proceso', 'En proceso'], ['esperando', 'Esperando respuesta'], ['resuelto', 'Resuelto'], ['cerrado', 'Cerrado']];
const SECTORES = [['educacion', 'Educación'], ['energia', 'Energía'], ['industria', 'Industria'], ['salud', 'Salud'], ['gobierno', 'Gobierno'], ['tecnologia', 'Tecnología'], ['servicios', 'Servicios'], ['otro', 'Otro']];
const equipoOp = () => S.equipo.filter(u => u.role === 'admin').map(u => [u.user_id, nombrePersona(u)]);
const nombreContacto = c => [c?.nombres, c?.apellidos].filter(Boolean).join(' ');
let campanasCache = [], cuentasCache = [];
async function cargarCampanasCuentas() {
  const [a, b] = await Promise.all([supabase.from('crm_campanas').select('id, nombre, estado').order('creado_en', { ascending: false }),
    supabase.from('crm_cuentas').select('id, nombre, nit').order('nombre')]);
  campanasCache = a.data || []; cuentasCache = b.data || [];
}

/* ================================================================ CONTACTOS (base de datos central) */
const fCont = { buscar: '', etapa: '', origen: '', responsable: '', campana: '', etiqueta: '' };
async function vistaContactos(main) {
  await cargarCampanasCuentas();
  const { data, error } = await supabase.from('crm_contactos').select('*').order('actualizado_en', { ascending: false });
  if (error) throw error;
  const t = fCont.buscar.toLowerCase();
  const etiquetas = [...new Set(data.flatMap(c => c.etiquetas || []))].sort();
  const lista = data.filter(c => (!fCont.etapa || c.etapa === fCont.etapa) && (!fCont.origen || c.origen === fCont.origen)
    && (!fCont.responsable || c.responsable_id === fCont.responsable) && (!fCont.campana || c.campana_id === fCont.campana)
    && (!fCont.etiqueta || (c.etiquetas || []).includes(fCont.etiqueta))
    && (!t || [c.nombres, c.apellidos, c.email, c.telefono, c.empresa, c.documento, c.cargo].join(' ').toLowerCase().includes(t)));
  const conCorreo = lista.filter(c => c.email && c.acepta_comunicaciones);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Contactos</h1><p>Toda la información de interesados, estudiantes y clientes en un solo lugar: datos, empresa, historial de conversaciones y compras.</p></div>
        <div class="g-herramientas">
          <button type="button" class="g-boton g-boton-claro" data-csv><i class="fas fa-file-excel" aria-hidden="true"></i> Segmento en Excel</button>
          <button type="button" class="g-boton g-boton-claro" data-correos ${conCorreo.length ? '' : 'disabled'}><i class="far fa-copy" aria-hidden="true"></i> Copiar ${conCorreo.length} correos</button>
          <button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Nuevo contacto</button>
        </div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Nombre, correo, teléfono, empresa" value="${esc(fCont.buscar)}" aria-label="Buscar contactos"></label>
        <select data-f="etapa" aria-label="Etapa">${opciones(ETAPAS, fCont.etapa, 'Todas las etapas')}</select>
        <select data-f="origen" aria-label="Origen">${opciones(ORIGENES, fCont.origen, 'Todos los orígenes')}</select>
        <select data-f="responsable" aria-label="Responsable">${opciones(equipoOp(), fCont.responsable, 'Todos los responsables')}</select>
        ${campanasCache.length ? `<select data-f="campana" aria-label="Campaña">${opciones(campanasCache.map(k => [k.id, k.nombre]), fCont.campana, 'Todas las campañas')}</select>` : ''}
        ${etiquetas.length ? `<select data-f="etiqueta" aria-label="Etiqueta">${opciones(etiquetas.map(e => [e, e]), fCont.etiqueta, 'Todas las etiquetas')}</select>` : ''}
        <span class="g-sub num" style="margin-left:auto">${lista.length} de ${data.length}</span>
      </div>
      <div class="g-panel">
        ${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Nombre</th><th>Contacto</th><th>Curso de interés</th><th>Etapa</th><th>Responsable</th><th></th></tr></thead>
          <tbody>${lista.map((c, i) => `<tr>
            <td><strong>${esc(nombreContacto(c))}</strong><span class="g-sub">${esc([c.cargo, c.empresa || cuentasCache.find(k => k.id === c.cuenta_id)?.nombre].filter(Boolean).join(' · '))}</span>
              ${(c.etiquetas || []).length ? `<span class="g-sub">${c.etiquetas.map(e => chip(e)).join(' ')}</span>` : ''}</td>
            <td>${esc(c.telefono || '')}<span class="g-sub">${esc(c.email || '')}</span></td>
            <td>${esc(nombreCurso(c.curso_interes_id) || '—')}${c.beca_pct ? `<span class="g-sub">Beca ${numero(c.beca_pct)}%</span>` : ''}</td>
            <td><span class="g-chip"><i style="width:8px;height:8px;border-radius:50%;display:inline-block;background:${COLOR_ETAPA[c.etapa]}"></i>${esc(ETAPAS.find(e => e[0] === c.etapa)?.[1])}</span></td>
            <td>${esc(nombreAdmin(c.responsable_id) || '—')}</td>
            <td class="g-acciones-fila">${enlaceWA(c.telefono) ? `<a class="g-boton g-boton-claro g-boton-chico g-icono" href="${esc(enlaceWA(c.telefono))}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="fab fa-whatsapp"></i></a> ` : ''}<button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${i}">Abrir</button></td></tr>`).join('')}</tbody>
        </table></div>` : vacio('fa-address-book', data.length ? 'Ningún contacto coincide con los filtros.' : 'Aún no hay contactos. Llegan solos desde la página web y los pagos PSE, o créalos aquí.')}
      </div>
    </section>`;
  const recarga = () => vistaContactos(main);
  const b = $('[data-buscar]', main);
  b.addEventListener('input', () => { fCont.buscar = b.value; clearTimeout(b.t); b.t = setTimeout(async () => { await recarga(); const x = $('[data-buscar]', main); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); });
  $$('[data-f]', main).forEach(s => s.addEventListener('change', () => { fCont[s.dataset.f] = s.value; recarga(); }));
  $('[data-nuevo]', main).addEventListener('click', () => fichaContacto(null, recarga));
  $$('[data-abrir]', main).forEach(x => x.addEventListener('click', () => fichaContacto(lista[Number(x.dataset.abrir)], recarga)));
  $('[data-correos]', main).addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(conCorreo.map(c => c.email).join(', ')); toast(`${conCorreo.length} correos copiados. Pégalos en CCO de tu correo.`); }
    catch { toast('No se pudo copiar automáticamente.', true); }
  });
  $('[data-csv]', main).addEventListener('click', () => descargarCSV(`contactos_${hoy()}.csv`,
    [['Nombres', 'Apellidos', 'Correo', 'Teléfono', 'Empresa', 'Cargo', 'Curso de interés', 'Etapa', 'Origen', 'Etiquetas', 'Acepta comunicaciones']].concat(
      lista.map(c => [c.nombres, c.apellidos, c.email, c.telefono, c.empresa, c.cargo, nombreCurso(c.curso_interes_id), ETAPAS.find(e => e[0] === c.etapa)?.[1], ORIGENES.find(o => o[0] === c.origen)?.[1], (c.etiquetas || []).join(' | '), c.acepta_comunicaciones ? 'Sí' : 'No']))));
}

async function fichaContacto(c, alCambiar) {
  if (!campanasCache.length && !cuentasCache.length) await cargarCampanasCuentas();
  const nuevo = !c;
  c ||= { etapa: 'nuevo', origen: 'manual', acepta_comunicaciones: true, responsable_id: S.perfil.user_id };
  const wa = enlaceWA(c.telefono, `Hola ${c.nombres || ''}, te escribimos de AcademIA.`);
  const campos = [
    { n: 'nombres', e: 'Nombres', req: true }, { n: 'apellidos', e: 'Apellidos' },
    { n: 'telefono', e: 'Teléfono / WhatsApp', tipo: 'tel', ph: '300 123 4567' }, { n: 'email', e: 'Correo', tipo: 'email' },
    { n: 'documento', e: 'Documento' }, { n: 'cargo', e: 'Cargo' },
    { n: 'cuenta_id', e: 'Empresa (cuenta)', tipo: 'select', op: () => cuentasCache.map(k => [k.id, k.nombre]), vacio: 'Persona natural' },
    { n: 'empresa', e: 'Empresa (texto libre)' },
    { n: 'curso_interes_id', e: 'Curso de interés', tipo: 'select', op: () => S.cursos.map(x => [x.id, x.nombre]) },
    { n: 'etapa', e: 'Etapa', tipo: 'select', op: ETAPAS, req: true },
    { n: 'origen', e: 'Origen', tipo: 'select', op: () => ORIGENES.filter(o => o[0] !== 'pago_pse' || c.origen === 'pago_pse'), req: true },
    { n: 'campana_id', e: 'Campaña', tipo: 'select', op: () => campanasCache.map(k => [k.id, k.nombre]), vacio: 'Ninguna' },
    { n: 'responsable_id', e: 'Responsable', tipo: 'select', op: equipoOp, vacio: 'Asignar automáticamente' },
    { n: 'valor_estimado_cop', e: 'Valor estimado (COP)', tipo: 'money', step: 1000 },
    { n: 'proximo_contacto', e: 'Próximo contacto', tipo: 'date' },
    { n: 'beca_pct', e: 'Beca o descuento (%)', tipo: 'number', min: 0, max: 100, step: 0.5 },
    { n: 'prueba_nivel', e: 'Prueba de nivel / entrevista', ph: 'Resultado o puntaje' },
    { n: 'etiquetas', e: 'Etiquetas', tipo: 'tags', ph: 'empresa, egresado, becado…' },
    { n: 'acepta_comunicaciones', e: 'Comunicaciones', tipo: 'check', texto: 'Acepta recibir información de AcademIA' },
    { n: 'notas', e: 'Notas', tipo: 'textarea', ancho: true },
  ];
  const { form, cerrar, dlg } = dialogo({
    titulo: nuevo ? 'Nuevo contacto' : nombreContacto(c), ancho: true,
    cuerpo: `${!nuevo && (wa || c.email) ? `<div class="g-rapidos" style="margin-bottom:16px">
        ${wa ? `<a class="g-boton g-boton-claro g-boton-chico" href="${esc(wa)}" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>` : ''}
        ${c.email ? `<a class="g-boton g-boton-claro g-boton-chico" href="mailto:${esc(c.email)}"><i class="far fa-envelope" aria-hidden="true"></i> Correo</a>` : ''}
        <button type="button" class="g-boton g-boton-claro g-boton-chico" data-tarea><i class="far fa-calendar-plus" aria-hidden="true"></i> Programar tarea</button>
        <button type="button" class="g-boton g-boton-claro g-boton-chico" data-cotizar><i class="fas fa-file-signature" aria-hidden="true"></i> Cotizar</button>
      </div>` : ''}
      ${formCampos(campos, c)}
      ${nuevo ? '' : `<div class="g-separador">
        <div class="g-panel-cab"><h3>Historial</h3></div>
        <div style="display:grid;grid-template-columns:150px 1fr auto;gap:8px;margin-bottom:14px">
          <select data-act-tipo aria-label="Tipo de actividad">${opciones(TIPOS_ACT.filter(x => x[0] !== 'cambio_etapa').map(x => [x[0], x[1]]), 'llamada')}</select>
          <input data-act-detalle placeholder="¿Qué pasó? Ej.: Pidió el temario, llamar el lunes" aria-label="Detalle de la actividad">
          <button type="button" class="g-boton g-boton-claro" data-act-agregar>Agregar</button>
        </div>
        <ol class="g-linea-tiempo" data-actividades><li><span class="g-sub">Cargando…</span></li></ol>
        <div class="g-panel-cab" style="margin-top:18px"><h3>Compras y pagos</h3></div><div data-compras class="g-sub">Cargando…</div>
      </div>`}`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar><i class="far fa-trash-alt" aria-hidden="true"></i> Eliminar</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Crear contacto' : 'Guardar cambios'}</button>`,
    alEnviar: async (_d, _a, f) => {
      const fila = leerCampos(campos, f);
      const { error } = nuevo ? await supabase.from('crm_contactos').insert(fila) : await supabase.from('crm_contactos').update(fila).eq('id', c.id);
      if (error) throw error;
      cerrar(); toast(nuevo ? 'Contacto creado' : 'Cambios guardados'); alCambiar?.();
    }
  });
  if (nuevo) return;
  const pintarHistorial = async () => {
    const [act, tar] = await Promise.all([
      supabase.from('crm_actividades').select('*').eq('contacto_id', c.id).order('creado_en', { ascending: false }),
      supabase.from('crm_tareas').select('*').eq('contacto_id', c.id).order('vence', { ascending: false })]);
    const items = [...(act.data || []).map(a => ({ f: a.creado_en, h: (() => { const t = TIPOS_ACT.find(x => x[0] === a.tipo) || TIPOS_ACT[0]; return `<li><i class="fas ${t[2]}" aria-hidden="true"></i><div><strong>${esc(t[1])}</strong> · ${esc(a.detalle)}<time>${esc(fechaHora(a.creado_en))}</time></div></li>`; })() })),
      ...(tar.data || []).map(t => ({ f: t.vence, h: `<li><i class="fas ${t.estado === 'hecha' ? 'fa-check' : 'fa-clock'}" aria-hidden="true"></i><div><strong>Tarea${t.estado === 'hecha' ? ' hecha' : ''}</strong> · ${esc(t.titulo)}<time>${t.estado === 'hecha' ? 'Completada ' + esc(fechaHora(t.completada_en)) : 'Vence ' + esc(fechaHora(t.vence))}</time></div></li>` }))]
      .sort((a, b) => b.f.localeCompare(a.f));
    $('[data-actividades]', dlg).innerHTML = items.map(x => x.h).join('') || `<li><span class="g-sub" style="grid-column:1/-1">Sin actividades todavía.</span></li>`;
  };
  pintarHistorial();
  (async () => {
    const doc = soloDigitos(c.documento), mail = (c.email || '').toLowerCase();
    let ing = [];
    if (doc || mail || c.pago_referencia) {
      const { data } = await supabase.from('ingresos').select('fecha, concepto, monto_cop, metodo, pagador_documento, pagador_email, pago_referencia').order('fecha', { ascending: false }).limit(500);
      ing = (data || []).filter(i => (doc && soloDigitos(i.pagador_documento) === doc) || (mail && (i.pagador_email || '').toLowerCase() === mail) || (c.pago_referencia && i.pago_referencia === c.pago_referencia));
    }
    const total = ing.reduce((s, i) => s + i.monto_cop, 0);
    $('[data-compras]', dlg).innerHTML = ing.length ? `<table class="g-tabla"><tbody>${ing.map(i => `<tr><td class="num">${esc(fecha(i.fecha))}</td><td>${esc(i.concepto)}</td><td>${esc(METODOS[i.metodo])}</td><td class="num">${cop(i.monto_cop)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3">Total comprado</td><td class="num">${cop(total)}</td></tr></tfoot></table>` : 'Sin compras registradas con su documento o correo.';
  })();
  const agregar = async () => {
    const det = $('[data-act-detalle]', dlg);
    if (!det.value.trim()) return det.focus();
    const { error } = await supabase.from('crm_actividades').insert({ contacto_id: c.id, tipo: $('[data-act-tipo]', dlg).value, detalle: det.value.trim() });
    if (error) return form.mostrarError(mensajeError(error));
    det.value = ''; pintarHistorial();
  };
  $('[data-act-agregar]', dlg).addEventListener('click', agregar);
  $('[data-act-detalle]', dlg).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } });
  $('[data-tarea]', dlg)?.addEventListener('click', () => fichaTarea({ contacto_id: c.id, titulo: 'Llamar a ' + c.nombres, tipo: 'llamada', responsable_id: c.responsable_id || S.perfil.user_id }, pintarHistorial));
  $('[data-cotizar]', dlg)?.addEventListener('click', () => { cerrar(); editorCotizacion(null, [], { contacto_id: c.id, cuenta_id: c.cuenta_id, cliente_nombre: nombreContacto(c), cliente_documento: c.documento, cliente_email: c.email, cliente_telefono: c.telefono, curso: c.curso_interes_id }); });
  $('[data-borrar]', dlg).addEventListener('click', async () => {
    if (!await confirmar('Eliminar contacto', `Se borrará a <b>${esc(c.nombres)}</b> con todo su historial y tareas. No se puede deshacer.`, 'Eliminar')) return;
    const { error } = await supabase.from('crm_contactos').delete().eq('id', c.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Contacto eliminado'); alCambiar?.();
  });
}

/* ================================================================ CUENTAS (empresas) */
async function vistaCuentas(main) {
  const [{ data: contactos }, { data: facturas }] = await Promise.all([
    supabase.from('crm_contactos').select('id, cuenta_id, nombres, apellidos, cargo, etapa'),
    supabase.from('facturas').select('cliente_documento, total_cop, estado').neq('estado', 'anulada').neq('estado', 'borrador')]);
  const nitLimpio = v => soloDigitos(String(v || '').split('-')[0]);
  const comprasDe = r => (facturas || []).filter(f => r.nit && nitLimpio(f.cliente_documento) === nitLimpio(r.nit)).reduce((s, f) => s + Number(f.total_cop), 0);
  await vistaTabla(main, {
    tabla: 'crm_cuentas', titulo: 'Cuentas', nuevo: 'Nueva cuenta', icono: 'fa-building',
    descripcion: 'Empresas e instituciones con las que trabajas: sus contactos, cotizaciones y compras.',
    orden: [['nombre', true]], buscarEn: ['nombre', 'nit', 'ciudad'], ph: 'Nombre, NIT o ciudad', csv: true,
    filtros: [{ n: 'sector', e: 'Sector', op: SECTORES, vacio: 'Todos los sectores' }],
    vacio: 'Registra las empresas que compran cursos para sus equipos.',
    columnas: [
      { e: 'Empresa', v: r => `<strong>${esc(r.nombre)}</strong><span class="g-sub">${esc([r.nit && 'NIT ' + r.nit, r.ciudad].filter(Boolean).join(' · '))}</span>` },
      { e: 'Sector', v: r => esc(SECTORES.find(s => s[0] === r.sector)?.[1] || '—') },
      { e: 'Contactos', v: r => String((contactos || []).filter(k => k.cuenta_id === r.id).length), num: true },
      { e: 'Compras facturadas', v: r => cop(comprasDe(r)), num: true, csv: r => comprasDe(r) },
      { e: 'Responsable', v: r => esc(nombreAdmin(r.responsable_id) || '—') },
    ],
    campos: [
      { n: 'nombre', e: 'Razón social', req: true, ancho: true }, { n: 'nit', e: 'NIT', ph: '900.000.000-0' },
      { n: 'sector', e: 'Sector', tipo: 'select', op: SECTORES }, { n: 'telefono', e: 'Teléfono' }, { n: 'email', e: 'Correo', tipo: 'email' },
      { n: 'direccion', e: 'Dirección' }, { n: 'ciudad', e: 'Ciudad' }, { n: 'sitio_web', e: 'Sitio web' },
      { n: 'responsable_id', e: 'Responsable', tipo: 'select', op: equipoOp }, { n: 'notas', e: 'Notas', tipo: 'textarea', ancho: true },
    ],
    defecto: { responsable_id: S.perfil.user_id, ciudad: 'Barranquilla' },
    tituloEditar: r => r.nombre,
    extraFicha: r => {
      const ks = (contactos || []).filter(k => k.cuenta_id === r.id);
      return `<div class="g-separador"><h3 style="margin-bottom:8px">Contactos de la empresa</h3>${ks.length ? `<ul style="margin:0;padding-left:18px">${ks.map(k => `<li>${esc(nombreContacto(k))}${k.cargo ? ' · ' + esc(k.cargo) : ''} · ${esc(ETAPAS.find(e => e[0] === k.etapa)?.[1])}</li>`).join('')}</ul>` : '<p class="g-sub" style="margin:0">Asigna esta empresa en la ficha de cada contacto.</p>'}
        <p style="margin:12px 0 0"><b>Compras facturadas:</b> ${cop(comprasDe(r))}</p></div>`;
    },
  });
}

/* ================================================================ OPORTUNIDADES (embudo) */
let crmBusqueda = '', crmCurso = '', crmResp = '';
async function vistaPipeline(main) {
  const { data, error } = await supabase.from('crm_contactos').select('*').order('actualizado_en', { ascending: false });
  if (error) throw error;
  const t = crmBusqueda.toLowerCase();
  const lista = data.filter(c => (!crmCurso || String(c.curso_interes_id) === crmCurso) && (!crmResp || c.responsable_id === crmResp) &&
    (!t || [c.nombres, c.apellidos, c.email, c.telefono, c.empresa, c.documento].join(' ').toLowerCase().includes(t)));
  const h = hoy();
  const abiertos = lista.filter(c => !['matriculado', 'perdido'].includes(c.etapa));
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Oportunidades</h1><p>Arrastra cada tarjeta a su etapa. En juego: <b class="num">${cop(abiertos.reduce((s, c) => s + (c.valor_estimado_cop || 0), 0))}</b> en ${abiertos.length} oportunidades abiertas.</p></div>
        <div class="g-herramientas">
          <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Buscar" value="${esc(crmBusqueda)}" aria-label="Buscar oportunidades"></label>
          <select data-curso aria-label="Curso">${opciones(S.cursos.map(c => [c.id, c.nombre]), crmCurso, 'Todos los cursos')}</select>
          <select data-resp aria-label="Responsable">${opciones(equipoOp(), crmResp, 'Todo el equipo')}</select>
          <button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Nueva oportunidad</button>
        </div>
      </div>
      <div class="g-tablero">
        ${ETAPAS.map(([k, titulo]) => {
          const col = lista.filter(c => c.etapa === k);
          const valor = col.reduce((s, c) => s + (c.valor_estimado_cop || 0), 0);
          return `<div class="g-columna" data-etapa="${k}">
            <div class="g-columna-cab"><h3><i style="background:${COLOR_ETAPA[k]}"></i>${titulo} <span class="g-sub" style="display:inline">${col.length}</span></h3>${valor ? `<small class="num">${copCorto(valor)}</small>` : ''}</div>
            ${col.map(c => `<button type="button" class="g-tarjeta" draggable="true" data-id="${c.id}">
              <strong>${esc(nombreContacto(c))}</strong>
              <span class="g-sub">${esc(nombreCurso(c.curso_interes_id) || c.empresa || c.email || c.telefono || 'Sin curso de interés')}</span>
              <span class="g-tarjeta-pie"><span>${esc((nombreAdmin(c.responsable_id) || '').split(' ')[0] || ORIGENES.find(o => o[0] === c.origen)?.[1] || '')}</span>
              ${c.proximo_contacto && !['matriculado', 'perdido'].includes(c.etapa) ? `<span class="${c.proximo_contacto <= h ? 'g-vence' : ''}"><i class="far fa-clock" aria-hidden="true"></i> ${esc(fechaCorta(c.proximo_contacto))}</span>` : c.valor_estimado_cop ? `<span class="num">${copCorto(c.valor_estimado_cop)}</span>` : ''}</span>
            </button>`).join('') || `<p class="g-sub" style="padding:6px 4px;margin:0">Sin tarjetas</p>`}
          </div>`;
        }).join('')}
      </div>
    </section>`;
  const recarga = () => vistaPipeline(main);
  const buscar = $('[data-buscar]', main);
  buscar.addEventListener('input', () => { crmBusqueda = buscar.value; clearTimeout(buscar.t); buscar.t = setTimeout(async () => { await recarga(); const b = $('[data-buscar]', main); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); });
  $('[data-curso]', main).addEventListener('change', e => { crmCurso = e.target.value; recarga(); });
  $('[data-resp]', main).addEventListener('change', e => { crmResp = e.target.value; recarga(); });
  $('[data-nuevo]', main).addEventListener('click', () => fichaContacto(null, recarga));
  $$('.g-tarjeta', main).forEach(tj => {
    tj.addEventListener('click', () => fichaContacto(data.find(c => c.id === tj.dataset.id), recarga));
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
      recarga();
    });
  });
}

/* ================================================================ COTIZACIONES */
const fCot = { estado: '', buscar: '' };
async function vistaCotizaciones(main) {
  const { data, error } = await supabase.from('cotizaciones').select('*').order('creado_en', { ascending: false });
  if (error) throw error;
  const h = hoy(), t = fCot.buscar.toLowerCase();
  const estadoReal = q => q.estado === 'enviada' && q.validez < h ? 'vencida' : q.estado;
  const lista = data.filter(q => (!fCot.estado || estadoReal(q) === fCot.estado) && (!t || [q.numero, q.cliente_nombre, q.cliente_documento].join(' ').toLowerCase().includes(t)));
  const abiertas = data.filter(q => ['borrador', 'enviada'].includes(estadoReal(q)));
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Cotizaciones</h1><p>Propuestas formales con número propio. Al aceptarla se crea la factura en borrador con los mismos ítems.</p></div>
        <div class="g-herramientas"><button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> Nueva cotización</button></div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Número o cliente" value="${esc(fCot.buscar)}" aria-label="Buscar cotizaciones"></label>
        <select data-estado aria-label="Estado">${opciones(Object.entries(ESTADOS_COT), fCot.estado, 'Todos los estados')}</select>
        <span class="g-sub num" style="margin-left:auto">Abiertas: <b style="color:var(--tinta)">${cop(abiertas.reduce((s, q) => s + Number(q.total_cop), 0))}</b></span>
      </div>
      <div class="g-panel">${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th class="num">Total</th><th>Estado</th><th></th></tr></thead>
        <tbody>${lista.map(q => `<tr><td><strong>${esc(q.numero)}</strong></td><td class="num">${esc(fecha(q.fecha))}<span class="g-sub">Válida hasta ${esc(fechaCorta(q.validez))}</span></td>
          <td>${esc(q.cliente_nombre)}</td><td class="num"><strong>${cop(q.total_cop)}</strong></td>
          <td>${chip(ESTADOS_COT[estadoReal(q)], { aceptada: 'g-chip-pagada', enviada: 'g-chip-emitida', rechazada: 'g-chip-anulada', vencida: 'g-chip-anulada', borrador: 'g-chip-borrador' }[estadoReal(q)])}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${q.id}">Abrir</button></td></tr>`).join('')}</tbody>
      </table></div>` : vacio('fa-file-signature', data.length ? 'Ninguna cotización coincide.' : 'Crea tu primera cotización o hazla desde la ficha de un contacto.')}</div>
    </section>`;
  const b = $('[data-buscar]', main);
  b.addEventListener('input', () => { fCot.buscar = b.value; clearTimeout(b.t); b.t = setTimeout(async () => { await vistaCotizaciones(main); const x = $('[data-buscar]', main); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); });
  $('[data-estado]', main).addEventListener('change', e => { fCot.estado = e.target.value; vistaCotizaciones(main); });
  $('[data-nueva]', main).addEventListener('click', () => editorCotizacion(null, []));
  $$('[data-abrir]', main).forEach(x => x.addEventListener('click', async () => {
    const q = data.find(z => z.id === x.dataset.abrir);
    const { data: items } = await supabase.from('cotizacion_items').select('*').eq('cotizacion_id', q.id).order('orden');
    editorCotizacion(q, items || []);
  }));
}
const refrescar = sec => { if (location.hash === '#' + sec) recargar(); };

function editorCotizacion(q, items, pre = {}) {
  const nueva = !q;
  q ||= { cliente_tipo_doc: 'CC', iva_pct: S.config?.iva_pct ?? 0, descuento_cop: 0, validez: sumarDias(hoy(), 15), estado: 'borrador', ...pre };
  if (!items.length) items = [{ descripcion: pre.curso ? nombreCurso(pre.curso) : '', curso_id: pre.curso || null, cantidad: 1, valor_unitario_cop: '' }];
  const editable = ['borrador', 'enviada'].includes(q.estado);
  const filaItem = (it = {}) => `<tr>
    <td><input name="it_desc" required value="${esc(it.descripcion)}" placeholder="Curso, programa, material…" aria-label="Descripción" ${editable ? '' : 'readonly'}>
      <select name="it_curso" aria-label="Curso" style="margin-top:4px;font-size:.85rem;min-height:32px" ${editable ? '' : 'disabled'}>${opciones(S.cursos.map(c => [c.id, c.nombre]), it.curso_id, 'Sin curso')}</select></td>
    <td><input name="it_cant" type="number" min="0.01" step="0.01" required value="${esc(it.cantidad ?? 1)}" aria-label="Cantidad" ${editable ? '' : 'readonly'}></td>
    <td><input name="it_valor" type="number" min="0" step="1" required value="${esc(it.valor_unitario_cop)}" aria-label="Valor unitario" ${editable ? '' : 'readonly'}></td>
    <td class="num" data-sub></td>
    <td>${editable ? `<button type="button" class="g-boton g-boton-claro g-icono" data-quitar aria-label="Quitar"><i class="fas fa-times"></i></button>` : ''}</td></tr>`;
  const { dlg, form, cerrar } = dialogo({
    titulo: nueva ? 'Nueva cotización' : `Cotización ${q.numero}`, ancho: true,
    cuerpo: `
      ${!nueva ? `<p style="margin:0 0 14px">${chip(ESTADOS_COT[q.estado])} ${q.factura_id ? ' · Facturada' : ''}</p>` : ''}
      <div class="g-rejilla g-rejilla-3">
        ${campo('Cliente', `<input name="cliente_nombre" required value="${esc(q.cliente_nombre)}" ${editable ? '' : 'readonly'}>`, 'g-ancho')}
        ${campo('Empresa (cuenta)', `<select name="cuenta_id" ${editable ? '' : 'disabled'}>${opciones(cuentasCache.map(k => [k.id, k.nombre]), q.cuenta_id, 'Ninguna')}</select>`)}
        ${campo('Tipo de documento', `<select name="cliente_tipo_doc" ${editable ? '' : 'disabled'}>${opciones([['CC', 'CC'], ['NIT', 'NIT'], ['CE', 'CE'], ['PPT', 'PPT'], ['PA', 'Pasaporte']], q.cliente_tipo_doc)}</select>`)}
        ${campo('Documento', `<input name="cliente_documento" value="${esc(q.cliente_documento)}" ${editable ? '' : 'readonly'}>`)}
        ${campo('Correo', `<input name="cliente_email" type="email" value="${esc(q.cliente_email)}" ${editable ? '' : 'readonly'}>`)}
        ${campo('Teléfono', `<input name="cliente_telefono" value="${esc(q.cliente_telefono)}" ${editable ? '' : 'readonly'}>`)}
        ${campo('Válida hasta', `<input name="validez" type="date" required value="${esc(q.validez)}" ${editable ? '' : 'readonly'}>`)}
      </div>
      <div class="g-separador"><table class="g-items"><thead><tr><th>Descripción</th><th>Cantidad</th><th>Valor unitario</th><th class="num">Subtotal</th><th></th></tr></thead>
        <tbody data-items>${items.map(filaItem).join('')}</tbody></table>
        ${editable ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-mas style="margin-top:8px"><i class="fas fa-plus" aria-hidden="true"></i> Agregar línea</button>` : ''}</div>
      <div class="g-separador" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:start">
        <div class="g-rejilla">
          ${campo('Descuento (COP)', `<input name="descuento_cop" type="number" min="0" step="1" value="${esc(q.descuento_cop || 0)}" ${editable ? '' : 'readonly'}>`)}
          ${campo('IVA (%)', `<input name="iva_pct" type="number" min="0" max="100" step="0.01" value="${esc(q.iva_pct ?? 0)}" ${editable ? '' : 'readonly'}>`)}
          ${campo('Condiciones', `<textarea name="condiciones" rows="3" placeholder="Forma de pago, fechas, modalidad…" ${editable ? '' : 'readonly'}>${esc(q.condiciones)}</textarea>`, 'g-ancho')}
        </div>
        <dl class="g-totales" data-totales></dl>
      </div>`,
    pie: `${!nueva && q.estado === 'borrador' ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar>Eliminar</button>` : '<span class="g-izq"></span>'}
      ${!nueva ? `<button type="button" class="g-boton g-boton-claro" data-imprimir><i class="fas fa-file-pdf" aria-hidden="true"></i> Descargar PDF</button>` : ''}
      ${!nueva && q.cliente_telefono ? `<a class="g-boton g-boton-claro" target="_blank" rel="noopener" href="${esc(enlaceWA(q.cliente_telefono, `Hola, te compartimos la cotización ${q.numero} de AcademIA por ${cop(q.total_cop)}. Quedamos atentos.`))}"><i class="fab fa-whatsapp" aria-hidden="true"></i> Enviar</a>` : ''}
      ${editable && !nueva ? `<button type="submit" class="g-boton g-boton-claro" value="guardar">Guardar</button>` : ''}
      ${!nueva && q.estado === 'borrador' ? `<button type="submit" class="g-boton g-boton-claro" value="enviada">Marcar enviada</button>` : ''}
      ${!nueva && editable ? `<button type="submit" class="g-boton g-boton-peligro" value="rechazada">Rechazada</button><button type="submit" class="g-boton g-boton-ok" value="aceptada"><i class="fas fa-check" aria-hidden="true"></i> Aceptada</button>` : ''}
      ${nueva ? `<button type="submit" class="g-boton" value="guardar">Crear cotización</button>` : ''}
      ${q.factura_id ? `<a class="g-boton" href="#facturas">Ver factura</a>` : ''}`,
    alEnviar: async (d, accion) => {
      if (editable) {
        const filas = $$('[data-items] tr', dlg).map((tr, i) => ({ orden: i + 1, descripcion: $('[name=it_desc]', tr).value.trim(), curso_id: nulo($('[name=it_curso]', tr).value), cantidad: Number($('[name=it_cant]', tr).value), valor_unitario_cop: Math.round(Number($('[name=it_valor]', tr).value)) }));
        const cab = { cliente_nombre: d.cliente_nombre.trim(), cuenta_id: nulo(d.cuenta_id), contacto_id: q.contacto_id || null, cliente_tipo_doc: d.cliente_tipo_doc, cliente_documento: nulo(d.cliente_documento.trim()),
          cliente_email: nulo(d.cliente_email.trim()), cliente_telefono: nulo(d.cliente_telefono.trim()), validez: d.validez, descuento_cop: Math.round(Number(d.descuento_cop) || 0), iva_pct: Number(d.iva_pct) || 0, condiciones: nulo(d.condiciones.trim()) };
        if (!q.id) { const { data, error } = await supabase.from('cotizaciones').insert(cab).select().single(); if (error) throw error; Object.assign(q, data); }
        else { const { error } = await supabase.from('cotizaciones').update(cab).eq('id', q.id); if (error) throw error;
          const { error: e2 } = await supabase.from('cotizacion_items').delete().eq('cotizacion_id', q.id); if (e2) throw e2; }
        const { error: e3 } = await supabase.from('cotizacion_items').insert(filas.map(x => ({ ...x, cotizacion_id: q.id }))); if (e3) throw e3;
      }
      if (['enviada', 'rechazada', 'aceptada'].includes(accion)) {
        if (accion === 'aceptada' && !await confirmar('Cotización aceptada', 'Se marcará como aceptada y se creará el borrador de factura con estos ítems.', 'Aceptar', false)) return;
        const { error } = await supabase.from('cotizaciones').update({ estado: accion }).eq('id', q.id);
        if (error) throw error;
        if (accion === 'aceptada') {
          const { data: z } = await supabase.from('cotizaciones').select('factura_id').eq('id', q.id).single();
          if (!z?.factura_id) await supabase.rpc('cotizacion_a_factura', { p_id: q.id });
        }
      }
      cerrar(); toast({ aceptada: 'Cotización aceptada: la factura quedó en borrador', enviada: 'Marcada como enviada', rechazada: 'Marcada como rechazada' }[accion] || `Cotización ${q.numero} guardada`);
      refrescar('cotizaciones');
    }
  });
  const recalcular = () => {
    let sub = 0;
    $$('[data-items] tr', dlg).forEach(tr => { const v = Number($('[name=it_cant]', tr).value) * Number($('[name=it_valor]', tr).value) || 0; sub += v; $('[data-sub]', tr).textContent = cop(Math.round(v)); });
    sub = Math.round(sub); const desc = Math.round(Number($('[name=descuento_cop]', dlg).value) || 0), base = Math.max(sub - desc, 0), iva = Math.round(base * (Number($('[name=iva_pct]', dlg).value) || 0) / 100);
    $('[data-totales]', dlg).innerHTML = `<dt>Subtotal</dt><dd>${cop(sub)}</dd>${desc ? `<dt>Descuento</dt><dd>− ${cop(desc)}</dd>` : ''}<dt>IVA</dt><dd>${cop(iva)}</dd><dt class="g-total">Total</dt><dd class="g-total">${cop(base + iva)}</dd>`;
  };
  const enlazar = tr => $('[data-quitar]', tr)?.addEventListener('click', () => { if ($$('[data-items] tr', dlg).length > 1) { tr.remove(); recalcular(); } });
  $$('[data-items] tr', dlg).forEach(enlazar);
  $('[data-mas]', dlg)?.addEventListener('click', () => { $('[data-items]', dlg).insertAdjacentHTML('beforeend', filaItem()); enlazar($('[data-items] tr:last-child', dlg)); recalcular(); });
  $('[data-items]', dlg).addEventListener('change', e => { if (e.target.name === 'it_curso' && e.target.value) { const d = $('[name=it_desc]', e.target.closest('tr')); if (!d.value.trim()) d.value = nombreCurso(e.target.value); } });
  form.addEventListener('input', recalcular); recalcular();
  $('[data-borrar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Eliminar cotización', 'La cotización en borrador se eliminará.', 'Eliminar')) return;
    const { error } = await supabase.from('cotizaciones').delete().eq('id', q.id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Cotización eliminada'); refrescar('cotizaciones');
  });
  $('[data-imprimir]', dlg)?.addEventListener('click', () => {
    const its = $$('[data-items] tr', dlg).map(tr => ({ descripcion: $('[name=it_desc]', tr).value, cantidad: Number($('[name=it_cant]', tr).value), valor_unitario_cop: Number($('[name=it_valor]', tr).value) }));
    const e = S.config || {};
    $('#gImprimir').innerHTML = `<article class="g-documento"><header class="g-doc-cab"><div class="g-doc-emisor">${B.marcaDocumento()}<div><strong>${esc(e.razon_social || 'AcademIA')}</strong>${e.nit ? 'NIT ' + esc(e.nit) + '<br>' : ''}${[e.direccion, e.ciudad].filter(Boolean).map(esc).join(' · ')}<br>${[e.telefono, e.email].filter(Boolean).map(esc).join(' · ')}</div></div>
      <div class="g-doc-numero"><h2>Cotización</h2><div class="g-doc-n">${esc(q.numero)}</div>Fecha: ${esc(fecha(q.fecha))}<br>Válida hasta: ${esc(fecha(q.validez))}</div></header>
      <section class="g-doc-cliente"><div><b>Cliente:</b> ${esc(q.cliente_nombre)}</div>${q.cliente_documento ? `<div><b>${esc(q.cliente_tipo_doc)}:</b> ${esc(q.cliente_documento)}</div>` : ''}${q.cliente_email ? `<div><b>Correo:</b> ${esc(q.cliente_email)}</div>` : ''}${q.cliente_telefono ? `<div><b>Teléfono:</b> ${esc(q.cliente_telefono)}</div>` : ''}</section>
      <table><thead><tr><th>Descripción</th><th class="num">Cantidad</th><th class="num">Valor unitario</th><th class="num">Valor</th></tr></thead><tbody>${its.map(it => `<tr><td>${esc(it.descripcion)}</td><td class="num">${numero(it.cantidad)}</td><td class="num">${cop(it.valor_unitario_cop)}</td><td class="num">${cop(Math.round(it.cantidad * it.valor_unitario_cop))}</td></tr>`).join('')}</tbody></table>
      <dl class="g-totales">${$('[data-totales]', dlg).innerHTML}</dl>
      <footer class="g-doc-pie">${q.condiciones ? `<p style="margin:0 0 6px"><b>Condiciones:</b> ${esc(q.condiciones)}</p>` : ''}<p style="margin:0">Esta cotización no es una factura.</p></footer></article>`;
    descargarPDF($('#gImprimir').innerHTML, `${q.numero} ${q.cliente_nombre}`).catch(err => toast(mensajeError(err), true));
  });
}

/* ================================================================ CAMPAÑAS (marketing) */
async function vistaCampanas(main) {
  const { data: contactos } = await supabase.from('crm_contactos').select('campana_id, etapa');
  const cuenta = (r, m) => (contactos || []).filter(c => c.campana_id === r.id && (!m || c.etapa === 'matriculado')).length;
  await vistaTabla(main, {
    tabla: 'crm_campanas', titulo: 'Campañas', nuevo: 'Nueva campaña', icono: 'fa-bullhorn',
    descripcion: 'Planea campañas por canal y mide cuántos interesados y matrículas trae cada una. Asigna la campaña en la ficha del contacto o exporta el segmento desde Contactos.',
    buscarEn: ['nombre', 'objetivo', 'segmento'],
    filtros: [{ n: 'estado', e: 'Estado', op: [['planeada', 'Planeada'], ['activa', 'Activa'], ['finalizada', 'Finalizada']], vacio: 'Todos los estados' },
              { n: 'canal', e: 'Canal', op: CANALES, vacio: 'Todos los canales' }],
    columnas: [
      { e: 'Campaña', v: r => `<strong>${esc(r.nombre)}</strong><span class="g-sub">${esc(CANALES.find(c => c[0] === r.canal)?.[1])}${r.inicio ? ' · ' + esc(fechaCorta(r.inicio)) + (r.fin ? ' – ' + esc(fechaCorta(r.fin)) : '') : ''}</span>` },
      { e: 'Estado', v: r => chip({ planeada: 'Planeada', activa: 'Activa', finalizada: 'Finalizada' }[r.estado], r.estado === 'activa' ? 'g-chip-pagada' : '') },
      { e: 'Interesados', v: r => String(cuenta(r)), num: true },
      { e: 'Matriculados', v: r => `${cuenta(r, true)} <span class="g-sub" style="display:inline">${pct(cuenta(r, true), cuenta(r))}%</span>`, num: true },
      { e: 'Presupuesto', v: r => r.presupuesto_cop ? cop(r.presupuesto_cop) : '—', num: true },
      { e: 'Costo por interesado', v: r => r.presupuesto_cop && cuenta(r) ? cop(Math.round(r.presupuesto_cop / cuenta(r))) : '—', num: true },
    ],
    campos: [
      { n: 'nombre', e: 'Nombre', req: true, ancho: true }, { n: 'canal', e: 'Canal', tipo: 'select', op: CANALES, req: true },
      { n: 'estado', e: 'Estado', tipo: 'select', op: [['planeada', 'Planeada'], ['activa', 'Activa'], ['finalizada', 'Finalizada']], req: true },
      { n: 'inicio', e: 'Inicio', tipo: 'date' }, { n: 'fin', e: 'Fin', tipo: 'date' },
      { n: 'presupuesto_cop', e: 'Presupuesto (COP)', tipo: 'money', step: 1000 },
      { n: 'segmento', e: 'Segmento', ph: 'Ej.: ingenieros de Barranquilla, egresados 2025' },
      { n: 'objetivo', e: 'Objetivo', tipo: 'textarea', ancho: true }, { n: 'notas', e: 'Mensaje o notas', tipo: 'textarea', ancho: true },
    ],
    defecto: { canal: 'redes', estado: 'planeada', inicio: hoy() }, tituloEditar: r => r.nombre,
  });
}

/* ================================================================ TAREAS Y AGENDA */
const fTar = { quien: 'mias', ver: 'pendientes' };
async function vistaTareas(main) {
  let q = supabase.from('crm_tareas').select('*').order('vence', { ascending: true });
  if (fTar.quien === 'mias' || !S.esAdmin) q = q.eq('responsable_id', S.perfil.user_id);
  else if (fTar.quien && fTar.quien !== 'todas') q = q.eq('responsable_id', fTar.quien);
  q = fTar.ver === 'pendientes' ? q.eq('estado', 'pendiente') : q.neq('estado', 'pendiente');
  const [{ data, error }, { data: conts }] = await Promise.all([q, supabase.from('crm_contactos').select('id, nombres, apellidos, telefono, email')]);
  if (error) throw error;
  const contacto = id => (conts || []).find(c => c.id === id);
  const ahora = new Date(), finHoy = new Date(hoy() + 'T23:59:59-05:00'), en7 = new Date(finHoy.getTime() + 7 * 864e5);
  const grupos = fTar.ver === 'pendientes' ? [
    ['Vencidas', data.filter(t => new Date(t.vence) < ahora)],
    ['Hoy', data.filter(t => new Date(t.vence) >= ahora && new Date(t.vence) <= finHoy)],
    ['Próximos 7 días', data.filter(t => new Date(t.vence) > finHoy && new Date(t.vence) <= en7)],
    ['Más adelante', data.filter(t => new Date(t.vence) > en7)]] : [['Completadas o canceladas', data.slice().reverse()]];
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Tareas y agenda</h1><p>Llamadas, reuniones y pendientes del equipo. Las automatizaciones crean tareas solas (primer contacto, bienvenida, cobros).</p></div>
        <div class="g-herramientas">
          <div class="g-segmentado" role="group" aria-label="Ver"><button type="button" data-ver="pendientes" aria-pressed="${fTar.ver === 'pendientes'}">Pendientes</button><button type="button" data-ver="hechas" aria-pressed="${fTar.ver !== 'pendientes'}">Hechas</button></div>
          ${S.esAdmin ? `<select data-quien aria-label="Responsable">${opciones([['mias', 'Mis tareas'], ['todas', 'Todo el equipo'], ...equipoOp()], fTar.quien)}</select>` : ''}
          <button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> Nueva tarea</button>
        </div>
      </div>
      ${grupos.map(([titulo, ts]) => ts.length ? `<div class="g-panel">
        <div class="g-panel-cab"><h2>${titulo}</h2><p>${ts.length}</p></div>
        <div class="g-tabla-envoltura"><table class="g-tabla"><tbody>${ts.map(t => { const c = contacto(t.contacto_id); const tipo = TIPOS_TAREA.find(x => x[0] === t.tipo) || TIPOS_TAREA[0]; return `<tr>
          <td style="width:42px">${t.estado === 'pendiente' ? `<input type="checkbox" data-hecha="${t.id}" aria-label="Marcar como hecha" style="width:20px;height:20px;min-height:0">` : `<i class="fas fa-check" style="color:var(--ok)"></i>`}</td>
          <td><strong>${esc(t.titulo)}</strong>${t.detalle ? `<span class="g-sub">${esc(t.detalle)}</span>` : ''}</td>
          <td><i class="fas ${tipo[2]}" aria-hidden="true" style="color:var(--gris-claro)"></i> ${esc(tipo[1])}${t.automatica ? '<span class="g-sub">Automática</span>' : ''}</td>
          <td>${c ? `${esc(nombreContacto(c))}${c.telefono && enlaceWA(c.telefono) ? ` <a href="${esc(enlaceWA(c.telefono))}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="fab fa-whatsapp"></i></a>` : ''}` : '—'}</td>
          <td class="num ${t.estado === 'pendiente' && new Date(t.vence) < ahora ? 'g-vence' : ''}">${esc(fechaHora(t.vence))}</td>
          ${S.esAdmin ? `<td>${esc((nombreAdmin(t.responsable_id) || '').split(' ').slice(0, 2).join(' '))}</td>` : ''}
          <td class="g-acciones-fila">${S.esAdmin ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-editar="${t.id}">Editar</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>` : '').join('')
      || `<div class="g-panel">${vacio('fa-tasks', fTar.ver === 'pendientes' ? 'No hay tareas pendientes. ¡Todo al día!' : 'Aún no hay tareas completadas.')}</div>`}
    </section>`;
  const recarga = () => vistaTareas(main);
  $$('[data-ver]', main).forEach(b => b.addEventListener('click', () => { fTar.ver = b.dataset.ver; recarga(); }));
  $('[data-quien]', main)?.addEventListener('change', e => { fTar.quien = e.target.value; recarga(); });
  $('[data-nueva]', main).addEventListener('click', () => fichaTarea({ responsable_id: S.perfil.user_id }, recarga));
  $$('[data-editar]', main).forEach(b => b.addEventListener('click', () => fichaTarea(data.find(t => t.id === b.dataset.editar), recarga)));
  $$('[data-hecha]', main).forEach(ch => ch.addEventListener('change', async () => {
    const { error } = await supabase.from('crm_tareas').update({ estado: 'hecha', completada_en: new Date().toISOString() }).eq('id', ch.dataset.hecha);
    if (error) { ch.checked = false; return toast(mensajeError(error), true); }
    toast('Tarea completada'); ch.closest('tr').style.opacity = .4; setTimeout(recarga, 500);
  }));
}
async function fichaTarea(t, alCambiar) {
  const { data: conts } = await supabase.from('crm_contactos').select('id, nombres, apellidos').order('nombres');
  const cfg = {
    tabla: 'crm_tareas', nuevo: 'Nueva tarea', tituloEditar: r => r.titulo,
    campos: [
      { n: 'titulo', e: 'Tarea', req: true, ancho: true },
      { n: 'tipo', e: 'Tipo', tipo: 'select', op: TIPOS_TAREA.map(x => [x[0], x[1]]), req: true },
      { n: 'vence', e: 'Fecha y hora', tipo: 'datetime', req: true },
      { n: 'contacto_id', e: 'Contacto', tipo: 'select', op: (conts || []).map(c => [c.id, nombreContacto(c)]), vacio: 'Sin contacto' },
      { n: 'responsable_id', e: 'Responsable', tipo: 'select', op: () => S.equipo.map(u => [u.user_id, nombrePersona(u)]), req: true },
      { n: 'estado', e: 'Estado', tipo: 'select', op: [['pendiente', 'Pendiente'], ['hecha', 'Hecha'], ['cancelada', 'Cancelada']], req: true },
      { n: 'detalle', e: 'Detalle', tipo: 'textarea', ancho: true },
    ],
    preparar: fila => ({ ...fila, completada_en: fila.estado === 'pendiente' ? null : (t.completada_en || new Date().toISOString()) }),
  };
  fichaRegistro(cfg, t.id ? t : null, alCambiar);
  if (!t.id) { const dlg = $$('dialog[open]').pop(); const f = $('form', dlg);
    f.elements.titulo.value = t.titulo || ''; f.elements.tipo.value = t.tipo || 'tarea'; f.elements.estado.value = 'pendiente';
    f.elements.vence.value = aLocal(new Date(Date.now() + 864e5).toISOString()); if (t.contacto_id) f.elements.contacto_id.value = t.contacto_id;
    f.elements.responsable_id.value = t.responsable_id || S.perfil.user_id; }
}

/* ================================================================ SOPORTE (servicio al cliente) */
const fTic = { estado: 'abiertos', prioridad: '', resp: '' };
async function vistaSoporte(main) {
  let q = supabase.from('tickets').select('*').order('creado_en', { ascending: false });
  if (fTic.prioridad) q = q.eq('prioridad', fTic.prioridad);
  if (fTic.resp) q = q.eq('responsable_id', fTic.resp);
  const [{ data, error }, perfiles] = await Promise.all([q, supabase.from('user_roles').select('user_id, nombre, nombres, apellidos, email')]);
  if (error) throw error;
  const persona = id => nombrePersona((perfiles.data || []).find(p => p.user_id === id)) || '—';
  const lista = data.filter(t => fTic.estado === 'abiertos' ? !['resuelto', 'cerrado'].includes(t.estado) : !fTic.estado || t.estado === fTic.estado);
  const ahora = new Date();
  const atrasados = lista.filter(t => t.vence && new Date(t.vence) < ahora && !['resuelto', 'cerrado'].includes(t.estado)).length;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Soporte</h1><p>Solicitudes, quejas y dudas de estudiantes y clientes. Cada una tiene responsable y plazo según su prioridad; las notas internas no las ve el estudiante.</p></div>
        <div class="g-herramientas"><button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Registrar solicitud</button></div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <select data-f="estado" aria-label="Estado">${opciones([['abiertos', 'Abiertas'], ...ESTADOS_TICKET], fTic.estado, 'Todas')}</select>
        <select data-f="prioridad" aria-label="Prioridad">${opciones(PRIORIDADES, fTic.prioridad, 'Todas las prioridades')}</select>
        ${S.esAdmin ? `<select data-f="resp" aria-label="Responsable">${opciones(S.equipo.map(u => [u.user_id, nombrePersona(u)]), fTic.resp, 'Todos los responsables')}</select>` : ''}
        ${atrasados ? `<span class="g-chip g-chip-anulada" style="text-decoration:none;margin-left:auto">${atrasados} fuera de plazo</span>` : ''}
      </div>
      <div class="g-panel">${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>#</th><th>Asunto</th><th>Solicitante</th><th>Prioridad</th><th>Estado</th><th>Plazo</th><th></th></tr></thead>
        <tbody>${lista.map(t => `<tr><td class="num">${t.numero}</td><td><strong>${esc(t.asunto)}</strong><span class="g-sub">${esc(CAT_TICKET.find(c => c[0] === t.categoria)?.[1])}${t.curso_id ? ' · ' + esc(nombreCurso(t.curso_id)) : ''}</span></td>
          <td>${esc(persona(t.solicitante_id))}</td><td>${chip(PRIORIDADES.find(p => p[0] === t.prioridad)?.[1], t.prioridad === 'urgente' || t.prioridad === 'alta' ? 'g-chip-emitida' : '')}</td>
          <td>${chip(ESTADOS_TICKET.find(e => e[0] === t.estado)?.[1], ['resuelto', 'cerrado'].includes(t.estado) ? 'g-chip-pagada' : '')}</td>
          <td class="num ${t.vence && new Date(t.vence) < ahora && !['resuelto', 'cerrado'].includes(t.estado) ? 'g-vence' : ''}">${t.vence ? esc(fechaHora(t.vence)) : '—'}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${t.id}">Abrir</button></td></tr>`).join('')}</tbody></table></div>`
        : vacio('fa-headset', 'No hay solicitudes en esta vista.')}</div>
    </section>`;
  const recarga = () => vistaSoporte(main);
  $$('[data-f]', main).forEach(s => s.addEventListener('change', () => { fTic[s.dataset.f] = s.value; recarga(); }));
  $('[data-nuevo]', main).addEventListener('click', () => nuevoTicket(recarga, true));
  $$('[data-abrir]', main).forEach(b => b.addEventListener('click', () => verTicket(data.find(t => t.id === b.dataset.abrir), recarga, persona)));
}
function nuevoTicket(alCambiar, staff = false) {
  const { cerrar } = dialogo({
    titulo: staff ? 'Registrar solicitud' : 'Nueva solicitud de ayuda',
    cuerpo: `<div class="g-rejilla">
      ${campo('Asunto', '<input name="asunto" required maxlength="140">', 'g-ancho')}
      ${campo('Tema', `<select name="categoria">${opciones(CAT_TICKET, 'academico')}</select>`)}
      ${campo('Prioridad', `<select name="prioridad">${opciones(staff ? PRIORIDADES : PRIORIDADES.slice(0, 3), 'media')}</select>`)}
      ${campo('Curso relacionado', `<select name="curso_id">${opciones(S.cursos.map(c => [c.id, c.nombre]), '', 'Ninguno')}</select>`, 'g-ancho')}
      ${campo('Cuéntanos qué pasa', '<textarea name="descripcion" required rows="5"></textarea>', 'g-ancho')}</div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Enviar solicitud</button>`,
    alEnviar: async d => {
      const { data, error } = await supabase.from('tickets').insert({ asunto: d.asunto.trim(), categoria: d.categoria, prioridad: d.prioridad, curso_id: nulo(d.curso_id), descripcion: d.descripcion.trim() }).select('numero').single();
      if (error) throw error;
      cerrar(); toast(`Solicitud #${data.numero} registrada`); alCambiar?.();
    }
  });
}
async function verTicket(t, alCambiar, persona = () => '') {
  const staff = S.esAdmin || t.responsable_id === S.perfil.user_id;
  const { dlg, cerrar } = dialogo({
    titulo: `#${t.numero} · ${t.asunto}`, ancho: true,
    cuerpo: `
      ${staff ? `<div class="g-rejilla g-rejilla-3" style="margin-bottom:16px">
        ${campo('Estado', `<select name="estado">${opciones(ESTADOS_TICKET, t.estado)}</select>`)}
        ${campo('Prioridad', `<select name="prioridad">${opciones(PRIORIDADES, t.prioridad)}</select>`)}
        ${S.esAdmin ? campo('Responsable', `<select name="responsable_id">${opciones(S.equipo.map(u => [u.user_id, nombrePersona(u)]), t.responsable_id, 'Sin asignar')}</select>`) : ''}
      </div>` : `<p style="margin:0 0 12px">${chip(ESTADOS_TICKET.find(e => e[0] === t.estado)?.[1])}</p>`}
      <div class="g-panel" style="background:var(--fondo)"><strong>${esc(persona(t.solicitante_id) || 'Solicitante')}</strong> <span class="g-sub" style="display:inline">· ${esc(fechaHora(t.creado_en))}</span><p style="margin:6px 0 0;white-space:pre-wrap">${esc(t.descripcion)}</p></div>
      <ol class="g-linea-tiempo" data-mensajes style="margin-top:14px;max-height:none"></ol>
      ${t.estado !== 'cerrado' ? `<div class="g-separador">${campo('Responder', '<textarea name="mensaje" rows="3" placeholder="Escribe tu respuesta"></textarea>')}
        ${staff ? `<label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" name="interno" style="width:auto;min-height:0"> Nota interna (el solicitante no la ve)</label>` : ''}</div>` : ''}
      ${!staff && ['resuelto', 'cerrado'].includes(t.estado) && !t.satisfaccion ? `<div class="g-separador"><h3>¿Cómo te atendimos?</h3><div class="g-rapidos" style="margin-top:8px">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="g-boton g-boton-claro" data-calificar="${n}">${'★'.repeat(n)}</button>`).join('')}</div></div>` : ''}
      ${t.satisfaccion ? `<p class="g-sub" style="margin-top:12px">Calificación: ${'★'.repeat(t.satisfaccion)}</p>` : ''}`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button>${t.estado !== 'cerrado' || staff ? `<button type="submit" class="g-boton">${staff ? 'Guardar y responder' : 'Enviar respuesta'}</button>` : ''}`,
    alEnviar: async (d, _a, f) => {
      if (staff) {
        const cambios = { estado: d.estado, prioridad: d.prioridad };
        if (S.esAdmin) cambios.responsable_id = nulo(d.responsable_id);
        const { error } = await supabase.from('tickets').update(cambios).eq('id', t.id);
        if (error) throw error;
      }
      if (d.mensaje?.trim()) {
        const { error } = await supabase.from('ticket_mensajes').insert({ ticket_id: t.id, mensaje: d.mensaje.trim(), interno: !!f.elements.interno?.checked });
        if (error) throw error;
      }
      cerrar(); toast('Solicitud actualizada'); alCambiar?.();
    }
  });
  const { data: msgs } = await supabase.from('ticket_mensajes').select('*').eq('ticket_id', t.id).order('creado_en');
  $('[data-mensajes]', dlg).innerHTML = (msgs || []).map(m => `<li><i class="fas ${m.interno ? 'fa-lock' : m.autor_id === t.solicitante_id ? 'fa-user' : 'fa-headset'}" aria-hidden="true"></i>
    <div><strong>${esc(m.autor_id === S.perfil.user_id ? 'Tú' : persona(m.autor_id) || (m.autor_id === t.solicitante_id ? 'Solicitante' : 'AcademIA'))}</strong>${m.interno ? ' · <em>nota interna</em>' : ''}
    <p style="margin:2px 0 0;white-space:pre-wrap">${esc(m.mensaje)}</p><time>${esc(fechaHora(m.creado_en))}</time></div></li>`).join('');
  $$('[data-calificar]', dlg).forEach(b => b.addEventListener('click', async () => {
    const { error } = await supabase.rpc('calificar_ticket', { p_id: t.id, p_puntaje: Number(b.dataset.calificar) });
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('¡Gracias por calificarnos!'); alCambiar?.();
  }));
}

/* ================================================================ AUTOMATIZACIONES */
async function vistaAutomatizaciones(main) {
  const { data, error } = await supabase.from('automatizaciones').select('*').order('nombre');
  if (error) throw error;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera"><div><h1>Automatizaciones</h1><p>Reglas que trabajan solas en la base de datos. Actívalas o desactívalas cuando quieras.</p></div></div>
      <div class="g-panel"><div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Regla</th><th class="num">Veces usada</th><th>Última vez</th><th>Activa</th></tr></thead>
        <tbody>${data.map(a => `<tr><td><strong>${esc(a.nombre)}</strong><span class="g-sub">${esc(a.descripcion)}</span></td>
          <td class="num">${a.ejecuciones}</td><td class="num">${a.ultima_ejecucion ? esc(fechaHora(a.ultima_ejecucion)) : '—'}</td>
          <td><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-clave="${esc(a.clave)}" ${a.activa ? 'checked' : ''} style="width:20px;height:20px;min-height:0"> ${a.activa ? 'Sí' : 'No'}</label></td></tr>`).join('')}</tbody>
      </table></div></div>
      <div class="g-aviso" style="margin-top:16px"><i class="fas fa-info-circle" aria-hidden="true"></i><p>Los recordatorios por <b>WhatsApp</b> se envían con un clic desde Cobranza, Tareas y Contactos (el mensaje va listo). El <b>envío automático de correos</b> necesita conectar un servicio de correo (por ejemplo Resend o Brevo); cuando lo tengas, se agrega como una regla más.</p></div>
    </section>`;
  $$('[data-clave]', main).forEach(ch => ch.addEventListener('change', async () => {
    const { error } = await supabase.from('automatizaciones').update({ activa: ch.checked }).eq('clave', ch.dataset.clave);
    if (error) { ch.checked = !ch.checked; return toast(mensajeError(error), true); }
    toast(ch.checked ? 'Regla activada' : 'Regla desactivada'); vistaAutomatizaciones(main);
  }));
}

export { vistaContactos, vistaCuentas, vistaPipeline, vistaCotizaciones, vistaCampanas, vistaTareas, vistaSoporte, vistaAutomatizaciones,
  fichaContacto, fichaTarea, nuevoTicket, verTicket, CAT_TICKET, ESTADOS_TICKET, PRIORIDADES };
