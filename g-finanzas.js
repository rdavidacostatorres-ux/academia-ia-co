// AcademIA · Finanzas
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, exportarExcel, descargarPDF, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;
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
        <div><h1>Resumen financiero</h1><p>El dinero que entra, lo que falta por cobrar y cómo van los interesados.</p></div>
        <div class="g-herramientas">
          <div class="g-segmentado" role="group" aria-label="Periodo">
            ${[['mes', 'Este mes'], ['trimestre', '3 meses'], ['anio', 'Este año'], ['otro', 'Fechas']].map(([v, t]) =>
              `<button type="button" data-rango="${v}" aria-pressed="${S.rango === v}">${t}</button>`).join('')}
          </div>
          <button type="button" class="g-boton g-boton-claro" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button>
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
          <a href="#tareas">Ver tareas</a></div>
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
        <div class="g-panel-cab"><h2>Embudo de interesados</h2><a href="#oportunidades">Ver tablero</a></div>
        <div class="g-embudo">${ETAPAS.map(([k, t]) => `<a href="#oportunidades"><strong class="num">${etapas[k] || 0}</strong><span>${t}</span></a>`).join('')}</div>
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
  $('[data-excel]', main).addEventListener('click', async ev => {
    const b = ev.currentTarget; b.disabled = true;
    try { const { excelCompleto } = await import('./g-operaciones.js'); await excelCompleto(S.desde, S.hasta); toast('Excel descargado'); }
    catch (e) { toast(mensajeError(e), true); } finally { b.disabled = false; }
  });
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

/* ================================================================ INGRESOS */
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
          <button type="button" class="g-boton g-boton-claro" data-csv><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button>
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
        </table></div>` : vacio('fa-coins', 'No hay ingresos en estas fechas.')}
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
      ${campo('Sede', `<select name="sede_id">${opciones(S.sedes.map(x => [x.id, x.nombre]), i.sede_id, 'Sin sede')}</select>`)}
      ${campo('Notas', `<input name="notas" value="${esc(i.notas)}">`)}
    </div>`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar>Eliminar</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Registrar' : 'Guardar'}</button>`,
    alEnviar: async d => {
      const fila = { fecha: d.fecha, monto_cop: Number(d.monto_cop), curso_id: nulo(d.curso_id), metodo: d.metodo, concepto: d.concepto.trim(), pagador_nombre: d.pagador_nombre.trim(), pagador_documento: nulo(d.pagador_documento.trim()), pagador_email: nulo(d.pagador_email.trim()), referencia: nulo(d.referencia.trim()), sede_id: nulo(d.sede_id), notas: nulo(d.notas.trim()) };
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
      ${faltanDatos ? `<div class="g-aviso"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i><p><b>Completa los datos del emisor</b> (NIT y dirección) en “Datos de facturación” antes de emitir: se imprimen en cada factura.</p></div>` : ''}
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
            <td>${chipEstado(f.estado)}${f.pdf_drive_url ? ` <a href="${esc(f.pdf_drive_url)}" target="_blank" rel="noopener" title="PDF en Drive" aria-label="PDF en Drive" class="g-enlace-icono"><i class="fab fa-google-drive" aria-hidden="true"></i></a>` : ''}</td>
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
    <td><input name="it_unidad" list="gUnidades" maxlength="30" required value="${esc(it.unidad || 'Servicio')}" aria-label="Unidad" style="max-width:120px"></td>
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
          <thead><tr><th>Descripción</th><th>Unidad</th><th>Cantidad</th><th>Precio unitario (sin IVA)</th><th class="num">Subtotal</th><th></th></tr></thead>
          <tbody data-items>${items.map(filaItem).join('')}</tbody>
        </table></div>
        <button type="button" class="g-boton g-boton-claro g-boton-chico" data-mas style="margin-top:8px"><i class="fas fa-plus" aria-hidden="true"></i> Agregar línea</button>
        <datalist id="gUnidades"><option value="Servicio"><option value="Curso"><option value="Hora"><option value="Matrícula"><option value="Unidad"><option value="Persona"></datalist>
      </div>
      <div class="g-separador" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:start">
        <div class="g-rejilla">
          ${campo('Descuento (COP)', `<input name="descuento_cop" type="number" min="0" step="1" value="${esc(f.descuento_cop || 0)}">`)}
          ${campo('IVA (%)', `<input name="iva_pct" type="number" min="0" max="100" step="0.01" value="${esc(f.iva_pct ?? 0)}">`)}
          ${campo('Descuento de IVA (%)', `<input name="iva_descuento_pct" type="number" min="0" max="100" step="0.01" value="${esc(f.iva_descuento_pct ?? 0)}" aria-describedby="ayuda-desc-iva">`)}
          ${campo('Motivo del descuento de IVA', `<input name="iva_descuento_motivo" list="motivos-desc-iva" maxlength="160" value="${esc(f.iva_descuento_motivo || '')}" placeholder="Obligatorio si hay descuento de IVA">
            <datalist id="motivos-desc-iva">
              <option value="Servicio excluido de IVA">
              <option value="Servicio exento de IVA">
              <option value="Beneficio tributario aplicable">
              <option value="Descuento comercial sobre el IVA">
              <option value="Convenio institucional">
            </datalist>`, 'g-ancho')}
          <p class="g-ayuda g-ancho" id="ayuda-desc-iva">El descuento se aplica sobre el IVA calculado: 100 % deja el IVA en cero. Confirma con tu contador que el motivo aplica a esta venta.</p>
          ${campo('Forma de pago', `<select name="forma_pago">${opciones([['Contado', 'Contado'], ['Crédito', 'Crédito']], f.forma_pago || 'Contado')}</select>`)}
          ${campo('Medio de pago', `<select name="medio_pago">${opciones(MEDIOS_PAGO.map(m => [m, m]), f.medio_pago || 'Transferencia débito', 'Sin especificar')}</select>`)}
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
        unidad: ($('[name=it_unidad]', tr).value.trim() || 'Servicio').slice(0, 30),
        cantidad: Number($('[name=it_cant]', tr).value), valor_unitario_cop: Math.round(Number($('[name=it_valor]', tr).value)),
      }));
      if (!filas.length) throw new Error('Agrega al menos una línea.');
      const cab = {
        cliente_nombre: d.cliente_nombre.trim(), cliente_tipo_doc: d.cliente_tipo_doc, cliente_documento: d.cliente_documento.trim(),
        cliente_email: nulo(d.cliente_email.trim()), cliente_telefono: nulo(d.cliente_telefono.trim()), cliente_direccion: nulo(d.cliente_direccion.trim()),
        descuento_cop: Math.round(Number(d.descuento_cop) || 0), iva_pct: Number(d.iva_pct) || 0, notas: nulo(d.notas.trim()),
        forma_pago: d.forma_pago === 'Crédito' ? 'Crédito' : 'Contado', medio_pago: nulo(d.medio_pago),
        iva_descuento_pct: Math.min(100, Math.max(0, Number(d.iva_descuento_pct) || 0)), iva_descuento_motivo: nulo((d.iva_descuento_motivo || '').trim()),
      };
      if (cab.iva_descuento_pct > 0 && !cab.iva_descuento_motivo) throw new Error('Escribe el motivo del descuento de IVA.');
      if (!cab.iva_descuento_pct) cab.iva_descuento_motivo = null;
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
    const ivaBruto = Math.round(base * (Number($('[name=iva_pct]', dlg).value) || 0) / 100);
    const pctDesc = Math.min(100, Math.max(0, Number($('[name=iva_descuento_pct]', dlg).value) || 0));
    const descIva = Math.round(ivaBruto * pctDesc / 100), iva = ivaBruto - descIva;
    $('[name=iva_descuento_motivo]', dlg).required = pctDesc > 0;
    $('[data-totales]', dlg).innerHTML = `<dt>Subtotal</dt><dd>${cop(sub)}</dd>${desc ? `<dt>Descuento</dt><dd>− ${cop(desc)}</dd>` : ''}
      <dt>IVA ${numero($('[name=iva_pct]', dlg).value || 0)}%</dt><dd>${cop(ivaBruto)}</dd>
      ${descIva ? `<dt>Descuento de IVA ${numero(pctDesc)}%</dt><dd>− ${cop(descIva)}</dd><dt>IVA a pagar</dt><dd>${cop(iva)}</dd>` : ''}
      <dt class="g-total">Total</dt><dd class="g-total">${cop(base + iva)}</dd>`;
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

const MEDIOS_PAGO = ['Transferencia débito', 'Transferencia crédito', 'Consignación bancaria', 'PSE', 'Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Otro'];

// Valor en letras: 5000000 → "Cinco millones de pesos"
function enLetras(valor) {
  const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
    'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
    'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
  const menor1000 = (n, apocope) => {
    if (n === 0) return '';
    if (n === 100) return 'cien';
    const c = Math.floor(n / 100), r = n % 100;
    let t = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : '');
    if (apocope) t = t.replace(/veintiuno$/, 'veintiún').replace(/ y uno$/, ' y un').replace(/^uno$/, 'un');
    return [C[c], t].filter(Boolean).join(' ');
  };
  const n = Math.round(Math.abs(Number(valor) || 0));
  if (n === 0) return 'Cero pesos';
  const millones = Math.floor(n / 1e6), miles = Math.floor((n % 1e6) / 1000), resto = n % 1000;
  const partes = [];
  if (n === 1) return 'Un peso';
  if (millones) partes.push(millones === 1 ? 'un millón' : menor1000(millones, true) + ' millones');
  if (miles) partes.push(miles === 1 ? 'mil' : menor1000(miles, true) + ' mil');
  if (resto) partes.push(menor1000(resto, true));
  let texto = partes.join(' ').replace(/\s+/g, ' ').trim();
  texto += (!miles && !resto && millones) ? ' de pesos' : ' pesos';
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function documentoFactura(f, items) {
  const e = f.emisor || S.config || {};
  const sub = Number(f.subtotal_cop) || 0, desc = Number(f.descuento_cop) || 0, pctIva = Number(f.iva_pct) || 0;
  const pctDescIva = Number(f.iva_descuento_pct) || 0;
  const ivaBruto = Number(f.iva_cop) + Number(f.iva_descuento_cop || 0);
  const lineas = items.map((it, i) => {
    const valor = Math.round(Number(it.cantidad) * Number(it.valor_unitario_cop));
    const dl = sub ? Math.round(desc * valor / sub) : 0;
    const imp = Math.round(Math.round((valor - dl) * pctIva / 100) * (1 - pctDescIva / 100));
    return { ...it, n: i + 1, valor, dl, imp };
  });
  const fechaCorta = d => d ? d.split('-').reverse().join('/') : '';
  const generado = f.emitida_en ? new Date(f.emitida_en).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' }) : '';
  const titulo = e.titulo || 'Factura de venta';
  return `<article class="g-documento fx">
    <header class="fx-cab">
      <div class="fx-emisor">
        ${B.marcaDocumento()}
        <h2>${esc(e.razon_social || 'AcademIA')}</h2>
        <p>${[e.nit ? `NIT ${esc(e.nit)}` : '', esc(e.regimen || ''), esc(e.responsabilidad_iva || ''),
              [e.direccion, e.ciudad].filter(Boolean).map(esc).join(', '), esc(e.email || ''), e.telefono ? `Tel: ${esc(e.telefono)}` : ''].filter(Boolean).join('<br>')}</p>
      </div>
      <div class="fx-numero">
        <span class="fx-titulo">${esc(titulo)}</span>
        <strong>${esc(f.numero || 'Borrador')}</strong>
        <p><b>Fecha de creación:</b> ${esc(fechaCorta(f.fecha_emision))}<br><b>Fecha de vencimiento:</b> ${esc(fechaCorta(f.fecha_vencimiento || f.fecha_emision))}</p>
        ${f.estado === 'pagada' ? '<span class="g-sello g-sello-pagada">PAGADA</span>' : f.estado === 'anulada' ? '<span class="g-sello g-sello-anulada">ANULADA</span>' : ''}
      </div>
    </header>
    <section class="fx-cliente">
      <div><p><b>Cliente:</b> ${esc(f.cliente_nombre)}</p><p><b>${esc(f.cliente_tipo_doc)}:</b> ${esc(f.cliente_documento)}</p>
        ${f.cliente_email ? `<p><b>Email:</b> ${esc(f.cliente_email)}</p>` : ''}${f.cliente_telefono ? `<p><b>Teléfono:</b> ${esc(f.cliente_telefono)}</p>` : ''}
        ${f.cliente_direccion ? `<p><b>Dirección:</b> ${esc(f.cliente_direccion)}</p>` : ''}</div>
      <div class="fx-der"><p><b>Moneda:</b> COP</p><p><b>Forma de pago:</b> ${esc(f.forma_pago || 'Contado')}</p></div>
    </section>
    <table class="fx-items">
      <thead><tr><th>ID</th><th>Ítem</th><th>Unidad</th><th class="num">Cantidad</th><th class="num">Precio</th><th class="num">Descuento</th><th class="num">Impuesto</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${lineas.map(l => `<tr><td>${l.n}</td><td><strong>${esc(l.descripcion)}</strong></td><td>${esc(l.unidad || 'Servicio')}</td>
        <td class="num">${numero(l.cantidad)}</td><td class="num">${cop(l.valor_unitario_cop)}</td><td class="num">${l.dl ? cop(l.dl) : ''}</td>
        <td class="num">${l.imp ? cop(l.imp) : ''}</td><td class="num">${cop(l.valor)}</td></tr>`).join('')}</tbody>
    </table>
    <p class="fx-letras">${esc(enLetras(f.total_cop))}</p>
    <div class="fx-relleno"></div>
    ${e.terminos ? `<p class="fx-terminos"><b>Términos y condiciones:</b> ${esc(e.terminos)}</p>` : ''}
    <section class="fx-pie">
      <dl class="fx-datos">
        <div><dt>Moneda:</dt><dd>COP</dd></div>
        ${generado ? `<div><dt>Generado:</dt><dd>${esc(generado)}</dd></div>` : ''}
        <div><dt>Forma de pago:</dt><dd>${esc(f.forma_pago || 'Contado')}</dd></div>
        ${f.medio_pago ? `<div><dt>Medio de pago:</dt><dd>${esc(f.medio_pago)}</dd></div>` : ''}
        <div><dt>Tipo de documento:</dt><dd>${esc(titulo)}</dd></div>
        ${f.notas ? `<div><dt>Notas:</dt><dd>${esc(f.notas)}</dd></div>` : ''}
        ${Number(f.iva_descuento_cop) && f.iva_descuento_motivo ? `<div><dt>Descuento de IVA:</dt><dd>${esc(f.iva_descuento_motivo)}</dd></div>` : ''}
        ${f.estado === 'anulada' ? `<div class="fx-anulada"><dt>Anulada:</dt><dd>${esc(f.motivo_anulacion || '')}</dd></div>` : ''}
      </dl>
      <div class="fx-totales">
        <dl>
          <div><dt>Subtotal</dt><dd>${cop(sub)}</dd></div>
          ${desc ? `<div><dt>Descuento</dt><dd>− ${cop(desc)}</dd></div>` : ''}
          <div><dt>Iva (${numero(pctIva)}%)</dt><dd>${cop(ivaBruto)}</dd></div>
          ${Number(f.iva_descuento_cop) ? `<div><dt>Descuento de IVA (${numero(pctDescIva)}%)</dt><dd>− ${cop(f.iva_descuento_cop)}</dd></div>` : ''}
          <div class="fx-total"><dt>Total</dt><dd>${cop(f.total_cop)}</dd></div>
        </dl>
        <p class="fx-lineas"><b>Total de líneas:</b> ${lineas.length}</p>
      </div>
    </section>
    <footer class="fx-final">
      ${e.resolucion ? `<p>${esc(e.resolucion)}</p>` : ''}
      ${e.nota_pie ? `<p>${esc(e.nota_pie)}</p>` : ''}
    </footer>
  </article>`;
}
function verFactura(f, items) {
  const { dlg, cerrar } = dialogo({
    titulo: `${f.emisor?.titulo || 'Factura'} ${f.numero}`,
    ancho: true,
    cuerpo: documentoFactura(f, items),
    pie: `${f.estado !== 'anulada' ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-anular>Anular</button>` : ''}
      ${f.pdf_drive_url ? `<a class="g-boton g-boton-claro" href="${esc(f.pdf_drive_url)}" target="_blank" rel="noopener"><i class="fab fa-google-drive" aria-hidden="true"></i> Ver en Drive</a>` : ''}
      <button type="button" class="g-boton g-boton-claro" data-imprimir><i class="fas fa-print" aria-hidden="true"></i> Imprimir</button>
      <button type="button" class="g-boton g-boton-claro" data-pdf><i class="fas fa-file-pdf" aria-hidden="true"></i> Descargar PDF</button>
      ${f.estado === 'emitida' ? `<button type="button" class="g-boton g-boton-ok" data-pagar><i class="fas fa-check" aria-hidden="true"></i> Registrar pago</button>` : ''}`,
  });
  $('[data-imprimir]', dlg).addEventListener('click', () => {
    $('#gImprimir').innerHTML = documentoFactura(f, items);
    const t = document.title; document.title = `${f.numero} ${f.cliente_nombre}`;
    window.print(); document.title = t;
  });
  $('[data-pdf]', dlg).addEventListener('click', async ev => {
    const b = ev.currentTarget; b.disabled = true;
    try { await descargarPDF(documentoFactura(f, items), `${f.numero} ${f.cliente_nombre}`); toast('PDF descargado'); }
    catch (e) { toast(mensajeError(e), true); } finally { b.disabled = false; }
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
        ${campo('Régimen', `<input name="regimen" value="${esc(c.regimen)}" placeholder="Régimen simple de tributación">`)}
        ${campo('Responsabilidad de IVA', `<input name="responsabilidad_iva" list="gRespIva" value="${esc(c.responsabilidad_iva)}"><datalist id="gRespIva"><option value="Responsable de IVA"><option value="No responsable de IVA"></datalist>`)}
        ${campo('Dirección', `<input name="direccion" value="${esc(c.direccion)}">`)}
        ${campo('Ciudad', `<input name="ciudad" value="${esc(c.ciudad)}">`)}
        ${campo('Teléfono', `<input name="telefono" value="${esc(c.telefono)}">`)}
        ${campo('Correo', `<input name="email" type="email" value="${esc(c.email)}">`)}
        ${campo('Resolución de numeración DIAN', `<input name="resolucion" value="${esc(c.resolucion)}" placeholder="Resolución No. … del … , rango AC-1 a AC-1000">`, 'g-ancho')}
        ${campo('Términos y condiciones', `<textarea name="terminos" rows="3" maxlength="1200">${esc(c.terminos || '')}</textarea>`, 'g-ancho')}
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
        responsabilidad_iva: nulo((d.responsabilidad_iva || '').trim()), terminos: nulo((d.terminos || '').trim()),
        resolucion: nulo(d.resolucion.trim()), nota_pie: nulo(d.nota_pie.trim()), prefijo: d.prefijo.trim().toUpperCase(),
        siguiente_numero: Number(d.siguiente_numero), iva_pct: Number(d.iva_pct) || 0, actualizado_en: new Date().toISOString(),
      };
      const { data, error } = await supabase.from('facturacion_config').update(fila).eq('id', true).select().single();
      if (error) throw error;
      S.config = data; cerrar(); toast('Datos de facturación guardados'); refrescarFacturas();
    }
  });
}
/* ================================================================ COBRANZA (planes de pago y cuotas) */
const fCob = { ver: 'vencidas', buscar: '' };
async function vistaCobranza(main) {
  const auto = await supabase.rpc('tareas_cobro');
  const { data, error } = await supabase.from('v_cuotas').select('*').order('vence');
  if (error) throw error;
  const h = hoy(), en7 = sumarDias(h, 7), t = fCob.buscar.toLowerCase();
  const filtro = { vencidas: c => c.estado_real === 'vencida', semana: c => c.estado === 'pendiente' && c.vence >= h && c.vence <= en7, pendientes: c => c.estado === 'pendiente', pagadas: c => c.estado === 'pagada', todas: () => true }[fCob.ver];
  const lista = data.filter(filtro).filter(c => !t || [c.estudiante_nombre, c.documento, c.email].join(' ').toLowerCase().includes(t));
  const sum = f => data.filter(f).reduce((s, c) => s + c.monto, 0);
  const msg = c => `Hola ${c.estudiante_nombre.split(' ')[0]}, te recordamos la cuota ${c.numero} de ${c.total_cuotas} de ${nombreCurso(c.curso_id) || 'tu curso'} en AcademIA por ${cop(c.monto)}, ${c.estado_real === 'vencida' ? 'vencida el' : 'con vencimiento el'} ${fecha(c.vence)}. ¿Te ayudamos con el pago?`;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Cobranza</h1><p>Planes de pago por cuotas (matrículas, mensualidades, paquetes). Envía recordatorios por WhatsApp con un clic y registra el pago: la cuota se marca sola.</p></div>
        <div class="g-herramientas"><button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Nuevo plan de pagos</button></div>
      </div>
      ${auto.data ? `<div class="g-aviso"><i class="fas fa-robot" aria-hidden="true"></i><p>Se crearon ${auto.data} ${auto.data === 1 ? 'tarea' : 'tareas'} de cobro por cuotas vencidas (ver Tareas y agenda).</p></div>` : ''}
      <div class="g-titular">
        <div><span>Cartera vencida</span><strong class="g-cifra g-cifra-grande">${cop(sum(c => c.estado_real === 'vencida'))}</strong><small>${data.filter(c => c.estado_real === 'vencida').length} cuotas</small></div>
        <div><span>Vence en 7 días</span><strong class="g-cifra">${cop(sum(c => c.estado === 'pendiente' && c.vence >= h && c.vence <= en7))}</strong></div>
        <div><span>Por cobrar total</span><strong class="g-cifra">${cop(sum(c => c.estado === 'pendiente'))}</strong></div>
        <div><span>Recaudado</span><strong class="g-cifra">${cop(sum(c => c.estado === 'pagada'))}</strong></div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <div class="g-segmentado" role="group" aria-label="Ver">${[['vencidas', 'Vencidas'], ['semana', 'Esta semana'], ['pendientes', 'Pendientes'], ['pagadas', 'Pagadas'], ['todas', 'Todas']].map(([v, e]) => `<button type="button" data-ver="${v}" aria-pressed="${fCob.ver === v}">${e}</button>`).join('')}</div>
        <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Estudiante o documento" value="${esc(fCob.buscar)}" aria-label="Buscar"></label>
        <button type="button" class="g-boton g-boton-claro" data-excel style="margin-left:auto"><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button>
      </div>
      <div class="g-panel">${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Estudiante</th><th>Cuota</th><th>Vence</th><th class="num">Valor</th><th>Estado</th><th></th></tr></thead>
        <tbody>${lista.map(c => `<tr><td><strong>${esc(c.estudiante_nombre)}</strong><span class="g-sub">${esc(nombreCurso(c.curso_id) || '')}${c.documento ? ' · CC ' + esc(c.documento) : ''}</span></td>
          <td>${c.numero} de ${c.total_cuotas}</td><td class="num ${c.estado_real === 'vencida' ? 'g-vence' : ''}">${esc(fecha(c.vence))}${c.dias_mora ? `<span class="g-sub">${c.dias_mora} días de mora</span>` : ''}</td>
          <td class="num"><strong>${cop(c.monto)}</strong></td>
          <td>${chip({ pagada: 'Pagada', vencida: 'Vencida', pendiente: 'Pendiente', anulada: 'Anulada' }[c.estado_real], { pagada: 'g-chip-pagada', vencida: 'g-chip-anulada', pendiente: 'g-chip-emitida' }[c.estado_real] || '')}${c.pagada_en ? `<span class="g-sub">${esc(fecha(c.pagada_en))}</span>` : ''}</td>
          <td class="g-acciones-fila">${c.estado === 'pendiente' ? `${enlaceWA(c.telefono) ? `<a class="g-boton g-boton-claro g-boton-chico" href="${esc(enlaceWA(c.telefono, msg(c)))}" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> Recordar</a> ` : ''}${c.email ? `<a class="g-boton g-boton-claro g-boton-chico g-icono" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Recordatorio de pago AcademIA')}&body=${encodeURIComponent(msg(c))}" aria-label="Correo"><i class="far fa-envelope"></i></a> ` : ''}<button type="button" class="g-boton g-boton-ok g-boton-chico" data-pagar="${c.id}">Pagó</button>` : ''}
            <button type="button" class="g-boton g-boton-claro g-boton-chico" data-plan="${c.plan_id}">Plan</button></td></tr>`).join('')}</tbody></table></div>`
        : vacio('fa-hand-holding-usd', data.length ? 'No hay cuotas en esta vista.' : 'Crea el primer plan de pagos: el sistema divide el valor en cuotas mensuales.')}</div>
    </section>`;
  const recarga = () => vistaCobranza(main);
  $$('[data-ver]', main).forEach(b => b.addEventListener('click', () => { fCob.ver = b.dataset.ver; recarga(); }));
  const b = $('[data-buscar]', main);
  b.addEventListener('input', () => { fCob.buscar = b.value; clearTimeout(b.t); b.t = setTimeout(async () => { await recarga(); const x = $('[data-buscar]', main); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); });
  $('[data-nuevo]', main).addEventListener('click', () => nuevoPlan(recarga));
  $('[data-excel]', main).addEventListener('click', () => exportarExcel(`Cobranza AcademIA ${hoy()}.xlsx`, [{ nombre: 'Cuotas', pesos: [6], fechas: [5, 8], filas: [['Estudiante', 'Documento', 'Correo', 'Teléfono', 'Curso', 'Vence', 'Valor', 'Estado', 'Pagada el', 'Días de mora', 'Cuota']]
    .concat(lista.map(c => [c.estudiante_nombre, c.documento, c.email, c.telefono, nombreCurso(c.curso_id), c.vence, c.monto, { pagada: 'Pagada', vencida: 'Vencida', pendiente: 'Pendiente', anulada: 'Anulada' }[c.estado_real], c.pagada_en || '', c.dias_mora, `${c.numero} de ${c.total_cuotas}`])) }])
    .then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
  $$('[data-pagar]', main).forEach(x => x.addEventListener('click', () => {
    const c = data.find(z => z.id === x.dataset.pagar);
    const { cerrar } = dialogo({
      titulo: `Pago de la cuota ${c.numero} · ${c.estudiante_nombre}`,
      cuerpo: `<p style="margin:0 0 14px">Se registrará un ingreso de <b>${cop(c.monto)}</b> y la cuota quedará pagada.</p><div class="g-rejilla">
        ${campo('Medio de pago', `<select name="metodo">${opciones(Object.entries(METODOS).filter(([k]) => k !== 'pse'), 'transferencia')}</select>`)}
        ${campo('Fecha', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Referencia o comprobante', '<input name="referencia">', 'g-ancho')}</div>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton g-boton-ok">Registrar pago</button>`,
      alEnviar: async d => {
        const { error } = await supabase.rpc('registrar_pago_cuota', { p_cuota: c.id, p_metodo: d.metodo, p_fecha: d.fecha, p_referencia: nulo(d.referencia.trim()) });
        if (error) throw error;
        cerrar(); toast('Pago registrado'); recarga();
      }
    });
  }));
  $$('[data-plan]', main).forEach(x => x.addEventListener('click', () => verPlan(x.dataset.plan, data.filter(c => c.plan_id === x.dataset.plan), recarga)));
}
async function nuevoPlan(alCambiar) {
  const { data: conts } = await supabase.from('crm_contactos').select('id, nombres, apellidos, documento, email, telefono, curso_interes_id, beca_pct').order('nombres');
  const { dlg, cerrar } = dialogo({
    titulo: 'Nuevo plan de pagos', ancho: true,
    cuerpo: `<div class="g-rejilla">
      ${campo('Traer datos de un contacto', `<select name="contacto">${opciones((conts || []).map(c => [c.id, [c.nombres, c.apellidos].filter(Boolean).join(' ')]), '', 'Escribir los datos a mano')}</select>`, 'g-ancho')}
      ${campo('Estudiante o pagador', '<input name="estudiante" required>')}${campo('Documento', '<input name="documento" inputmode="numeric">')}
      ${campo('Correo', '<input name="email" type="email">')}${campo('Teléfono / WhatsApp', '<input name="telefono">')}
      ${campo('Curso', `<select name="curso">${opciones(S.cursos.map(c => [c.id, c.nombre]), '', 'Sin curso')}</select>`, 'g-ancho')}
      ${campo('Valor total (COP)', '<input name="valor" type="number" min="1" step="1" required>')}${campo('Beca o descuento (%)', '<input name="descuento" type="number" min="0" max="100" step="0.5" value="0">')}
      ${campo('Motivo del descuento', '<input name="motivo" placeholder="Beca por mérito, convenio, pronto pago…">', 'g-ancho')}
      ${campo('Número de cuotas', '<input name="cuotas" type="number" min="1" max="36" step="1" value="3" required>')}${campo('Primera cuota vence', `<input name="primera" type="date" required value="${hoy()}">`)}
    </div><p class="g-sub" data-previa style="margin-top:12px"></p>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Crear plan</button>`,
    alEnviar: async d => {
      const { error } = await supabase.rpc('crear_plan_pago', { p_estudiante: d.estudiante, p_documento: d.documento, p_email: d.email, p_telefono: d.telefono, p_curso: nulo(d.curso),
        p_valor: Number(d.valor), p_descuento: Number(d.descuento) || 0, p_motivo: d.motivo, p_cuotas: Number(d.cuotas), p_primera: d.primera, p_contacto: nulo(d.contacto), p_user: null });
      if (error) throw error;
      cerrar(); toast('Plan de pagos creado'); alCambiar?.();
    }
  });
  const f = $('form', dlg);
  const previa = () => { const v = Number(f.elements.valor.value) || 0, n = Number(f.elements.cuotas.value) || 1, neto = Math.round(v * (100 - (Number(f.elements.descuento.value) || 0)) / 100);
    $('[data-previa]', dlg).textContent = v ? `Total con descuento: ${cop(neto)} · ${n} ${n === 1 ? 'cuota' : 'cuotas'} mensuales de ${cop(Math.floor(neto / n))}` : ''; };
  f.addEventListener('input', previa);
  f.elements.contacto.addEventListener('change', e => { const c = (conts || []).find(x => x.id === e.target.value); if (!c) return;
    f.elements.estudiante.value = [c.nombres, c.apellidos].filter(Boolean).join(' '); f.elements.documento.value = c.documento || ''; f.elements.email.value = c.email || ''; f.elements.telefono.value = c.telefono || '';
    if (c.curso_interes_id) f.elements.curso.value = c.curso_interes_id; if (c.beca_pct) f.elements.descuento.value = c.beca_pct; previa(); });
}
async function verPlan(id, cuotas, alCambiar) {
  const { data: p } = await supabase.from('planes_pago').select('*').eq('id', id).single();
  const { dlg, cerrar } = dialogo({
    titulo: `Plan de ${p.estudiante_nombre}`,
    cuerpo: `<p style="margin:0 0 10px">${esc(nombreCurso(p.curso_id) || 'Sin curso')} · Valor ${cop(p.valor_total)}${Number(p.descuento_pct) ? ` · Descuento ${numero(p.descuento_pct)}% (${esc(p.motivo_descuento || '')})` : ''} · ${chip({ activo: 'Activo', terminado: 'Pagado', cancelado: 'Cancelado' }[p.estado])}</p>
      <table class="g-tabla"><thead><tr><th>Cuota</th><th>Vence</th><th class="num">Valor</th><th>Estado</th></tr></thead><tbody>${cuotas.sort((a, b) => a.numero - b.numero).map(c => `<tr><td>${c.numero}</td><td class="num">${esc(fecha(c.vence))}</td><td class="num">${cop(c.monto)}</td><td>${esc({ pagada: 'Pagada ' + fecha(c.pagada_en), vencida: 'Vencida', pendiente: 'Pendiente', anulada: 'Anulada' }[c.estado_real])}</td></tr>`).join('')}</tbody></table>`,
    pie: `${p.estado === 'activo' ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-cancelar>Cancelar plan</button>` : ''}<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button>`,
  });
  $('[data-cancelar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Cancelar plan', 'Las cuotas pendientes dejarán de cobrarse. Las pagadas se conservan.', 'Cancelar plan')) return;
    await supabase.from('cuotas').update({ estado: 'anulada' }).eq('plan_id', id).eq('estado', 'pendiente');
    const { error } = await supabase.from('planes_pago').update({ estado: 'cancelado' }).eq('id', id);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Plan cancelado'); alCambiar?.();
  });
}

/* ================================================================ GASTOS */
const CATEGORIAS_G = [['arriendo', 'Arriendo'], ['servicios', 'Servicios públicos e internet'], ['licencias', 'Licencias y software'], ['honorarios', 'Honorarios'], ['nomina', 'Nómina'],
  ['seguridad_social', 'Seguridad social'], ['marketing', 'Publicidad y marketing'], ['compras', 'Compras e insumos'], ['impuestos', 'Impuestos'], ['bancarios', 'Gastos bancarios'],
  ['mantenimiento', 'Mantenimiento'], ['transporte', 'Transporte'], ['otros', 'Otros']];
const METODOS_G = [['transferencia', 'Transferencia'], ['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['pse', 'PSE'], ['debito', 'Débito automático'], ['otro', 'Otro']];
const fGas = { desde: null, hasta: null };
async function vistaGastos(main) {
  const { data: provs } = await supabase.from('proveedores').select('id, nombre').order('nombre');
  fGas.desde ??= hoy().slice(0, 8) + '01'; fGas.hasta ??= hoy();
  await vistaTabla(main, {
    tabla: 'egresos', clave_vista: 'egresos', titulo: 'Gastos', nuevo: 'Registrar gasto', icono: 'fa-receipt', csv: true,
    descripcion: 'Arriendo, servicios, licencias, publicidad, nómina y demás gastos. Nómina y compras se registran solos al pagarlos.',
    orden: [['fecha', false], ['creado_en', false]], buscarEn: ['concepto', 'beneficiario', 'referencia'], ph: 'Concepto, beneficiario o referencia',
    consulta: q => q.gte('fecha', fGas.desde).lte('fecha', fGas.hasta),
    herramientas: `<input type="date" data-gd value="${fGas.desde}" aria-label="Desde"><input type="date" data-gh value="${fGas.hasta}" aria-label="Hasta">`,
    filtros: [{ n: 'categoria', e: 'Categoría', op: CATEGORIAS_G, vacio: 'Todas las categorías' }, { n: 'sede_id', e: 'Sede', op: () => S.sedes.map(s => [s.id, s.nombre]), vacio: 'Todas las sedes' }],
    resumenFiltro: l => `Total: <b style="color:var(--tinta)">${cop(l.reduce((s, g) => s + g.monto_cop, 0))}</b>`,
    columnas: [
      { e: 'Fecha', v: r => esc(fecha(r.fecha)), num: true, csv: r => r.fecha },
      { e: 'Concepto', v: r => `<strong>${esc(r.concepto)}</strong><span class="g-sub">${esc(CATEGORIAS_G.find(c => c[0] === r.categoria)?.[1])}${r.sede_id ? ' · ' + esc(nombreSede(r.sede_id)) : ''}</span>` },
      { e: 'Beneficiario', v: r => esc((provs || []).find(p => p.id === r.proveedor_id)?.nombre || r.beneficiario || '—') },
      { e: 'Medio', v: r => esc(METODOS_G.find(m => m[0] === r.metodo)?.[1]) + (r.conciliado ? '<span class="g-sub" style="color:var(--ok)">Conciliado</span>' : '') },
      { e: 'Valor', v: r => `<strong>${cop(r.monto_cop)}</strong>${r.iva_cop ? `<span class="g-sub">IVA ${cop(r.iva_cop)}</span>` : ''}`, num: true, csv: r => r.monto_cop },
      { e: 'Soporte', v: r => r.soporte_path ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-soporte="${esc(r.soporte_path)}">Ver</button>` : '—' },
    ],
    campos: [
      { n: 'fecha', e: 'Fecha', tipo: 'date', req: true }, { n: 'categoria', e: 'Categoría', tipo: 'select', op: CATEGORIAS_G, req: true },
      { n: 'concepto', e: 'Concepto', req: true, ancho: true },
      { n: 'proveedor_id', e: 'Proveedor', tipo: 'select', op: () => (provs || []).map(p => [p.id, p.nombre]), vacio: 'Otro' }, { n: 'beneficiario', e: 'Beneficiario (si no es proveedor)' },
      { n: 'monto_cop', e: 'Valor pagado (COP)', tipo: 'money', req: true, min: 1 }, { n: 'iva_cop', e: 'IVA incluido (COP)', tipo: 'money' },
      { n: 'retencion_cop', e: 'Retención practicada (COP)', tipo: 'money' }, { n: 'metodo', e: 'Medio de pago', tipo: 'select', op: METODOS_G, req: true },
      { n: 'sede_id', e: 'Sede', tipo: 'select', op: () => S.sedes.map(s => [s.id, s.nombre]) }, { n: 'curso_id', e: 'Curso relacionado', tipo: 'select', op: () => S.cursos.map(c => [c.id, c.nombre]) },
      { n: 'referencia', e: 'Referencia o número de factura del proveedor', ancho: true },
    ],
    defecto: { fecha: hoy(), categoria: 'otros', metodo: 'transferencia', iva_cop: 0, retencion_cop: 0 },
    preparar: f => ({ ...f, iva_cop: f.iva_cop || 0, retencion_cop: f.retencion_cop || 0 }),
    puedeBorrar: r => !r.liquidacion_id && !r.compra_id,
    tituloEditar: r => r.concepto,
    antesForm: () => '', extraFicha: () => '',
    alAbrir: (r, dlg) => {
      const cuerpo = $('.g-dialogo-cuerpo', dlg);
      cuerpo.insertAdjacentHTML('beforeend', `<div class="g-separador"><label class="g-campo"><span>Soporte (factura o recibo)</span><input type="file" data-archivo accept=".pdf,.jpg,.jpeg,.png">${r.soporte_path ? '<small>Ya tiene un soporte; sube otro para reemplazarlo.</small>' : ''}</label></div>`);
    },
    despuesGuardar: async (fila, f) => {
      const a = $('[data-archivo]', f.closest('dialog'))?.files[0];
      if (a) { const ruta = await subirArchivo('gastos', a); await supabase.from('egresos').update({ soporte_path: ruta }).eq('id', fila.id); }
    },
    enlazar: (m, _l, recarga) => {
      $('[data-gd]', m).addEventListener('change', e => { fGas.desde = e.target.value || fGas.desde; recarga(); });
      $('[data-gh]', m).addEventListener('change', e => { fGas.hasta = e.target.value || fGas.hasta; recarga(); });
      $$('[data-soporte]', m).forEach(b => b.addEventListener('click', () => abrirArchivo(b.dataset.soporte)));
    },
  });
}

/* ================================================================ PROVEEDORES */
async function vistaProveedores(main) {
  const { data: gastos } = await supabase.from('egresos').select('proveedor_id, monto_cop');
  await vistaTabla(main, {
    tabla: 'proveedores', titulo: 'Proveedores', nuevo: 'Nuevo proveedor', icono: 'fa-truck', orden: [['nombre', true]],
    descripcion: 'Empresas y personas a las que AcademIA compra o contrata servicios.', buscarEn: ['nombre', 'nit', 'categoria', 'contacto'], csv: true,
    columnas: [
      { e: 'Proveedor', v: r => `<strong>${esc(r.nombre)}</strong><span class="g-sub">${esc([r.nit && 'NIT ' + r.nit, r.categoria].filter(Boolean).join(' · '))}</span>` },
      { e: 'Contacto', v: r => `${esc(r.contacto || '')}<span class="g-sub">${esc([r.telefono, r.email].filter(Boolean).join(' · '))}</span>` },
      { e: 'Total comprado', v: r => cop((gastos || []).filter(g => g.proveedor_id === r.id).reduce((s, g) => s + g.monto_cop, 0)), num: true },
    ],
    campos: [{ n: 'nombre', e: 'Nombre o razón social', req: true, ancho: true }, { n: 'nit', e: 'NIT o documento' }, { n: 'categoria', e: 'Qué provee', ph: 'Software, arriendo, papelería…' },
      { n: 'contacto', e: 'Persona de contacto' }, { n: 'telefono', e: 'Teléfono' }, { n: 'email', e: 'Correo', tipo: 'email' }, { n: 'notas', e: 'Notas', tipo: 'textarea', ancho: true }],
    tituloEditar: r => r.nombre,
  });
}

/* ================================================================ CONCILIACIÓN BANCARIA */
async function vistaConciliacion(main) {
  const [{ data: movs, error }, { data: ings }, { data: egrs }] = await Promise.all([
    supabase.from('movimientos_banco').select('*').order('fecha', { ascending: false }),
    supabase.from('ingresos').select('id, fecha, concepto, pagador_nombre, monto_cop, conciliado').order('fecha', { ascending: false }).limit(400),
    supabase.from('egresos').select('id, fecha, concepto, beneficiario, monto_cop, conciliado').order('fecha', { ascending: false }).limit(400)]);
  if (error) throw error;
  const pend = movs.filter(m => !m.ingreso_id && !m.egreso_id);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Conciliación bancaria</h1><p>Importa el extracto del banco (CSV) y el sistema empareja cada movimiento con un ingreso o gasto del mismo valor y fecha cercana (±3 días). Lo que no coincida lo emparejas a mano.</p></div>
        <div class="g-herramientas">
          <label class="g-boton g-boton-claro" style="cursor:pointer"><i class="fas fa-file-upload" aria-hidden="true"></i> Importar extracto CSV<input type="file" data-csv accept=".csv,text/csv" hidden></label>
          <button type="button" class="g-boton" data-auto ${pend.length ? '' : 'disabled'}><i class="fas fa-magic" aria-hidden="true"></i> Conciliar automáticamente</button>
        </div>
      </div>
      <div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div><span>Movimientos importados</span><strong class="g-cifra num">${movs.length}</strong></div>
        <div><span>Sin conciliar</span><strong class="g-cifra num">${pend.length}</strong></div>
        <div><span>Ingresos sin ver en el banco</span><strong class="g-cifra num">${(ings || []).filter(i => !i.conciliado).length}</strong><small>De los últimos 400</small></div>
      </div>
      <div class="g-panel">${movs.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Fecha</th><th>Descripción del banco</th><th class="num">Valor</th><th>Emparejado con</th><th></th></tr></thead>
        <tbody>${movs.map(m => { const i = (ings || []).find(x => x.id === m.ingreso_id), e = (egrs || []).find(x => x.id === m.egreso_id); return `<tr>
          <td class="num">${esc(fecha(m.fecha))}</td><td>${esc(m.descripcion || '')}${m.referencia ? `<span class="g-sub">Ref. ${esc(m.referencia)}</span>` : ''}</td>
          <td class="num" style="color:${m.valor < 0 ? 'var(--peligro)' : 'var(--ok)'}"><strong>${m.valor < 0 ? '− ' : ''}${cop(Math.abs(m.valor))}</strong></td>
          <td>${i ? `<i class="fas fa-check" style="color:var(--ok)"></i> ${esc(i.concepto)} · ${esc(i.pagador_nombre)}` : e ? `<i class="fas fa-check" style="color:var(--ok)"></i> ${esc(e.concepto)}` : '<span class="g-chip g-chip-emitida">Sin conciliar</span>'}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-emparejar="${m.id}">${i || e ? 'Cambiar' : 'Emparejar'}</button></td></tr>`; }).join('')}</tbody></table></div>`
        : vacio('fa-university', 'Descarga el extracto de tu banco en CSV (fecha, descripción, valor) e impórtalo aquí.')}</div>
      <p class="g-sub" style="margin-top:10px">Formato aceptado: columnas de fecha (AAAA-MM-DD o DD/MM/AAAA), descripción y valor (o débito y crédito). Separador coma o punto y coma.</p>
    </section>`;
  const recarga = () => vistaConciliacion(main);
  $('[data-auto]', main).addEventListener('click', async () => {
    const { data, error: e } = await supabase.rpc('conciliar_automatico');
    if (e) return toast(mensajeError(e), true);
    toast(`Conciliados: ${data.ingresos} ingresos y ${data.egresos} gastos`); recarga();
  });
  $('[data-csv]', main).addEventListener('change', async ev => {
    const archivo = ev.target.files[0]; if (!archivo) return;
    try {
      const filas = leerExtracto(await archivo.text());
      if (!filas.length) throw new Error('No se encontraron movimientos. Revisa que el archivo tenga fecha, descripción y valor.');
      const lote = archivo.name + ' · ' + new Date().toLocaleString('es-CO');
      let nuevos = 0;
      for (let i = 0; i < filas.length; i += 200) {
        const { data, error: e } = await supabase.from('movimientos_banco').upsert(filas.slice(i, i + 200).map(f => ({ ...f, lote })), { onConflict: 'fecha,valor,descripcion,referencia', ignoreDuplicates: true }).select('id');
        if (e) throw e; nuevos += (data || []).length;
      }
      toast(`${nuevos} movimientos nuevos importados`); recarga();
    } catch (e) { toast(mensajeError(e), true); }
  });
  $$('[data-emparejar]', main).forEach(b => b.addEventListener('click', () => {
    const m = movs.find(x => x.id === b.dataset.emparejar);
    const cand = m.valor > 0 ? (ings || []).filter(i => !i.conciliado || i.id === m.ingreso_id).map(i => [i.id, `${fecha(i.fecha)} · ${i.concepto} · ${i.pagador_nombre} · ${cop(i.monto_cop)}`, Math.abs(i.monto_cop - m.valor)])
      : (egrs || []).filter(e => !e.conciliado || e.id === m.egreso_id).map(e => [e.id, `${fecha(e.fecha)} · ${e.concepto} · ${cop(e.monto_cop)}`, Math.abs(e.monto_cop + m.valor)]);
    cand.sort((a, z) => a[2] - z[2]);
    const { cerrar } = dialogo({
      titulo: `Emparejar ${m.valor < 0 ? 'salida' : 'entrada'} de ${cop(Math.abs(m.valor))}`,
      cuerpo: `<p style="margin:0 0 12px">${esc(fecha(m.fecha))} · ${esc(m.descripcion || '')}</p>${campo(m.valor > 0 ? 'Ingreso registrado' : 'Gasto registrado', `<select name="sel">${opciones(cand.map(c => [c[0], c[1]]), m.ingreso_id || m.egreso_id || '', 'Sin emparejar')}</select>`)}
        <p class="g-sub" style="margin-top:8px">Ordenados por el valor más parecido. Si no está, regístralo primero en ${m.valor > 0 ? 'Ingresos' : 'Gastos'}.</p>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar</button>`,
      alEnviar: async d => {
        const { error: e } = await supabase.rpc('conciliar_movimiento', { p_mov: m.id, p_ingreso: m.valor > 0 ? nulo(d.sel) : null, p_egreso: m.valor < 0 ? nulo(d.sel) : null });
        if (e) throw e;
        cerrar(); toast('Movimiento actualizado'); recarga();
      }
    });
  }));
}
function leerExtracto(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (lineas.length < 2) return [];
  const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ';' : ',';
  const partir = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  const cab = partir(lineas[0]).map(h => h.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const idx = (...ks) => cab.findIndex(h => ks.some(k => h.includes(k)));
  const iF = idx('fecha', 'date'), iD = idx('descrip', 'concepto', 'detalle'), iV = idx('valor', 'monto', 'importe'), iDeb = idx('debito', 'cargo', 'retiro'), iCre = idx('credito', 'abono', 'deposito'), iR = idx('referencia', 'documento', 'ref');
  if (iF < 0 || (iV < 0 && iDeb < 0 && iCre < 0)) throw new Error('El archivo debe tener una columna de fecha y una de valor (o débito y crédito).');
  const num = v => {
    v = String(v || '').replace(/[$\s]/g, '').replace(/^\((.*)\)$/, '-$1'); if (!v) return 0;
    const coma = v.lastIndexOf(','), punto = v.lastIndexOf('.');
    if (coma > -1 && punto > -1) v = coma > punto ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
    else if (coma > -1) v = /^-?\d{1,3}(,\d{3})+$/.test(v) ? v.replace(/,/g, '') : v.replace(',', '.');
    else if (punto > -1 && /^-?\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '');
    return Math.round(Number(v) || 0);
  };
  const fec = v => { v = String(v || '').trim(); let m; if ((m = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if ((m = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/))) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return null; };
  return lineas.slice(1).map(partir).map(c => ({
    fecha: fec(c[iF]), descripcion: iD >= 0 ? c[iD].slice(0, 300) : '', referencia: iR >= 0 ? c[iR].slice(0, 80) : '',
    valor: iV >= 0 ? num(c[iV]) : num(c[iCre]) - Math.abs(num(c[iDeb])),
  })).filter(f => f.fecha && f.valor);
}

/* ================================================================ CONTABILIDAD (estado de resultados e impuestos) */
async function vistaContabilidad(main) {
  const r = rangoFechas('conta', 'anio');
  const { data: j, error } = await supabase.rpc('estado_resultados', { p_desde: r.desde, p_hasta: r.hasta });
  if (error) throw error;
  const util = j.ingresos - j.egresos;
  const maxCat = Math.max(1, ...j.egresos_categoria.map(x => x.total));
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Contabilidad</h1><p>Estado de resultados con lo registrado en Ingresos y Gastos, por mes, sede y curso, más los valores de impuestos para tu contador.</p></div>
        <div class="g-herramientas">${controlRango('conta')}<button type="button" class="g-boton g-boton-claro" data-csv><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button></div>
      </div>
      <div class="g-titular">
        <div><span>Resultado del periodo</span><strong class="g-cifra g-cifra-grande" style="color:${util < 0 ? 'var(--peligro)' : 'var(--ok)'}">${util < 0 ? '− ' : ''}${cop(Math.abs(util))}</strong><small>Margen ${pct(util, j.ingresos)}%</small></div>
        <div><span>Ingresos</span><strong class="g-cifra">${cop(j.ingresos)}</strong></div>
        <div><span>Gastos</span><strong class="g-cifra">${cop(j.egresos)}</strong></div>
        <div><span>Cartera</span><strong class="g-cifra">${cop(j.cartera_vencida)}</strong><small>vencida · ${cop(j.cartera_por_vencer)} por vencer</small></div>
      </div>
      <div class="g-panel"><div class="g-panel-cab"><h2>Por mes</h2></div>
        ${j.por_mes.length ? `<div class="g-tabla-envoltura"><table class="g-tabla"><thead><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Resultado</th></tr></thead>
          <tbody>${j.por_mes.map(m => `<tr><td>${esc(mesCorto(m.mes))} ${m.mes.slice(0, 4)}</td><td class="num">${cop(m.ingresos)}</td><td class="num">${cop(m.egresos)}</td><td class="num" style="color:${m.ingresos - m.egresos < 0 ? 'var(--peligro)' : 'inherit'}"><strong>${cop(m.ingresos - m.egresos)}</strong></td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td class="num">${cop(j.ingresos)}</td><td class="num">${cop(j.egresos)}</td><td class="num">${cop(util)}</td></tr></tfoot></table></div>` : vacio('fa-balance-scale', 'Sin movimientos en este periodo.')}</div>
      <div class="g-dos" style="margin-top:16px">
        <div class="g-panel"><div class="g-panel-cab"><h2>Gastos por categoría</h2></div>
          ${j.egresos_categoria.length ? `<div class="g-barras">${j.egresos_categoria.map(x => `<div class="g-barra"><span>${esc(CATEGORIAS_G.find(c => c[0] === x.categoria)?.[1] || x.categoria)}</span><span class="num">${cop(x.total)}</span><div class="g-pista"><b style="width:${(x.total / maxCat * 100).toFixed(1)}%"></b></div></div>`).join('')}</div>` : vacio('fa-receipt', 'Sin gastos.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Impuestos</h2><p>Para tu contador</p></div>
          <table class="g-tabla"><tbody>
            <tr><td>IVA generado en facturas</td><td class="num">${cop(j.iva_generado)}</td></tr>
            <tr><td>IVA pagado en gastos (descontable)</td><td class="num">${cop(j.iva_descontable)}</td></tr>
            <tr><td><strong>IVA neto estimado</strong></td><td class="num"><strong>${cop(j.iva_generado - j.iva_descontable)}</strong></td></tr>
            <tr><td>Retenciones en la fuente practicadas</td><td class="num">${cop(j.retenciones_practicadas)}</td></tr>
          </tbody></table>
          <p class="g-sub" style="margin:10px 0 0">${j.sin_conciliar ? `${j.sin_conciliar} movimientos bancarios sin conciliar. ` : ''}Las declaraciones (IVA, retención, renta) las presenta el contador con estos soportes.</p></div>
      </div>
      <div class="g-dos" style="margin-top:16px">
        <div class="g-panel"><div class="g-panel-cab"><h2>Por sede</h2></div>${j.por_sede.length ? `<table class="g-tabla"><thead><tr><th>Sede</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Resultado</th></tr></thead><tbody>${j.por_sede.map(x => `<tr><td>${esc(x.sede)}</td><td class="num">${cop(x.ingresos)}</td><td class="num">${cop(x.egresos)}</td><td class="num">${cop(x.ingresos - x.egresos)}</td></tr>`).join('')}</tbody></table>` : vacio('fa-building', 'Asigna sede a ingresos y gastos para ver este cuadro.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Por curso</h2></div>${j.por_curso.length ? `<table class="g-tabla"><thead><tr><th>Curso</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Margen</th></tr></thead><tbody>${j.por_curso.map(x => `<tr><td>${esc(x.curso)}</td><td class="num">${cop(x.ingresos)}</td><td class="num">${cop(x.egresos)}</td><td class="num">${pct(x.ingresos - x.egresos, x.ingresos)}%</td></tr>`).join('')}</tbody></table>` : vacio('fa-graduation-cap', 'Sin movimientos por curso.')}</div>
      </div>
    </section>`;
  enlazarRango(main, 'conta', vistaContabilidad);
  $('[data-csv]', main).addEventListener('click', () => exportarExcel(`Contabilidad AcademIA ${r.desde} a ${r.hasta}.xlsx`, [
    { nombre: 'Por mes', pesos: [1, 2, 3], filas: [['Mes', 'Ingresos', 'Gastos', 'Resultado']].concat(j.por_mes.map(m => [m.mes, m.ingresos, m.egresos, m.ingresos - m.egresos]), [['Total', j.ingresos, j.egresos, util]]) },
    { nombre: 'Gastos por categoría', pesos: [1], filas: [['Categoría', 'Total']].concat(j.egresos_categoria.map(x => [CATEGORIAS_G.find(c => c[0] === x.categoria)?.[1] || x.categoria, x.total])) },
    { nombre: 'Por sede', pesos: [1, 2, 3], filas: [['Sede', 'Ingresos', 'Gastos', 'Resultado']].concat(j.por_sede.map(x => [x.sede, x.ingresos, x.egresos, x.ingresos - x.egresos])) },
    { nombre: 'Por curso', pesos: [1, 2, 3], filas: [['Curso', 'Ingresos', 'Gastos', 'Margen']].concat(j.por_curso.map(x => [x.curso, x.ingresos, x.egresos, x.ingresos - x.egresos])) },
    { nombre: 'Impuestos', pesos: [1], filas: [['Concepto', 'Valor'], ['IVA generado en facturas', j.iva_generado], ['IVA pagado en gastos (descontable)', j.iva_descontable],
      ['IVA neto estimado', j.iva_generado - j.iva_descontable], ['Retenciones practicadas', j.retenciones_practicadas], ['Cartera vencida', j.cartera_vencida], ['Cartera por vencer', j.cartera_por_vencer]] },
  ]).then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
}

export { vistaResumen, vistaIngresos, vistaFacturas, abrirFactura, vistaCobranza, vistaGastos, vistaProveedores, vistaConciliacion, vistaContabilidad };
