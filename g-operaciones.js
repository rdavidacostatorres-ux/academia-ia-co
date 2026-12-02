// AcademIA · Inventario, compras, informes y portal
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, exportarExcel, descargarPDF, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;

/* ================================================================ INVENTARIO */
const CAT_INV = [['equipo_tecnologico', 'Equipo tecnológico'], ['mobiliario', 'Mobiliario'], ['libros', 'Libros'], ['uniformes', 'Uniformes'], ['papeleria', 'Papelería'], ['aseo', 'Aseo'], ['otro', 'Otro']];
const EST_INV = [['bueno', 'Bueno'], ['regular', 'Regular'], ['danado', 'Dañado'], ['de_baja', 'De baja']];
async function vistaInventario(main) {
  await vistaTabla(main, {
    tabla: 'inventario', titulo: 'Inventario', nuevo: 'Nuevo artículo', icono: 'fa-boxes', csv: true, orden: [['nombre', true]],
    descripcion: 'Equipos, libros, uniformes y suministros por sede y salón. Las compras recibidas suman existencias solas; registra entregas y salidas desde cada artículo.',
    buscarEn: ['nombre', 'codigo', 'serial', 'asignado_a'], ph: 'Nombre, código, serial o responsable',
    filtros: [{ n: 'categoria', e: 'Categoría', op: CAT_INV, vacio: 'Todas las categorías' }, { n: 'sede_id', e: 'Sede', op: () => S.sedes.map(s => [s.id, s.nombre]), vacio: 'Todas las sedes' },
              { n: 'estado', e: 'Estado', op: EST_INV, vacio: 'Todos los estados' }],
    antes: data => { const bajos = data.filter(i => Number(i.stock_minimo) > 0 && Number(i.cantidad) <= Number(i.stock_minimo)); const valor = data.reduce((s, i) => s + Number(i.cantidad) * (i.costo_unitario || 0), 0);
      return `<div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><span>Artículos</span><strong class="g-cifra num">${data.length}</strong></div>
        <div><span>Valor estimado</span><strong class="g-cifra">${cop(valor)}</strong></div><div><span>Bajo el mínimo</span><strong class="g-cifra num" style="${bajos.length ? 'color:var(--peligro)' : ''}">${bajos.length}</strong>${bajos.length ? `<small>${esc(bajos.slice(0, 3).map(b => b.nombre).join(', '))}</small>` : ''}</div></div>`; },
    columnas: [
      { e: 'Artículo', v: r => `<strong>${esc(r.nombre)}</strong><span class="g-sub">${esc([r.codigo, r.serial && 'S/N ' + r.serial, CAT_INV.find(c => c[0] === r.categoria)?.[1]].filter(Boolean).join(' · '))}</span>` },
      { e: 'Existencias', v: r => `${numero(r.cantidad)} ${esc(r.unidad)}${Number(r.stock_minimo) > 0 && Number(r.cantidad) <= Number(r.stock_minimo) ? ' <span class="g-chip g-chip-anulada" style="text-decoration:none">Bajo mínimo</span>' : ''}`, num: true, csv: r => r.cantidad },
      { e: 'Ubicación', v: r => esc([nombreSede(r.sede_id), nombreSalon(r.salon_id)].filter(Boolean).join(' · ') || '—') + (r.asignado_a ? `<span class="g-sub">A cargo de ${esc(r.asignado_a)}</span>` : '') },
      { e: 'Estado', v: r => chip(EST_INV.find(e => e[0] === r.estado)?.[1], r.estado === 'bueno' ? 'g-chip-pagada' : r.estado === 'danado' ? 'g-chip-anulada' : '') },
      { e: 'Valor unitario', v: r => r.costo_unitario ? cop(r.costo_unitario) : '—', num: true },
    ],
    campos: [
      { n: 'nombre', e: 'Nombre', req: true, ancho: true }, { n: 'codigo', e: 'Código interno', ph: 'INV-001' }, { n: 'categoria', e: 'Categoría', tipo: 'select', op: CAT_INV, req: true },
      { n: 'cantidad', e: 'Existencias', tipo: 'number', min: 0, step: 1, soloNuevo: true, ayuda: 'Después se ajusta con movimientos' }, { n: 'unidad', e: 'Unidad', ph: 'unidad, caja, resma' },
      { n: 'stock_minimo', e: 'Existencia mínima', tipo: 'number', min: 0, step: 1 }, { n: 'costo_unitario', e: 'Valor unitario (COP)', tipo: 'money' },
      { n: 'sede_id', e: 'Sede', tipo: 'select', op: () => S.sedes.map(s => [s.id, s.nombre]) }, { n: 'salon_id', e: 'Salón', tipo: 'select', op: () => S.salones.map(s => [s.id, s.nombre]) },
      { n: 'asignado_a', e: 'Asignado a', ph: 'Persona responsable' }, { n: 'estado', e: 'Estado', tipo: 'select', op: EST_INV, req: true },
      { n: 'serial', e: 'Serial' }, { n: 'fecha_compra', e: 'Fecha de compra', tipo: 'date' }, { n: 'notas', e: 'Notas', tipo: 'textarea', ancho: true },
    ],
    defecto: { categoria: 'equipo_tecnologico', unidad: 'unidad', cantidad: 1, stock_minimo: 0, estado: 'bueno' },
    preparar: f => ({ ...f, stock_minimo: f.stock_minimo ?? 0, ...(f.cantidad === undefined ? {} : { cantidad: f.cantidad ?? 0 }) }),
    tituloEditar: r => r.nombre,
    extraFicha: r => `<div class="g-separador"><div class="g-panel-cab"><h3>Movimientos</h3></div>
      <div style="display:grid;grid-template-columns:140px 110px 1fr auto;gap:8px;margin-bottom:12px">
        <select data-mov-tipo aria-label="Tipo">${opciones([['entrada', 'Entrada'], ['salida', 'Salida o entrega'], ['ajuste', 'Ajuste (conteo)']], 'salida')}</select>
        <input data-mov-cant type="number" min="0.01" step="any" placeholder="Cantidad" aria-label="Cantidad"><input data-mov-det placeholder="Detalle: a quién, para qué" aria-label="Detalle">
        <button type="button" class="g-boton g-boton-claro" data-mov-ok>Registrar</button></div>
      <div data-movs class="g-sub">Cargando…</div></div>`,
    alAbrir: async (r, dlg) => {
      if (!r.id) return;
      const pintar = async () => {
        const { data } = await supabase.from('inventario_movimientos').select('*').eq('item_id', r.id).order('creado_en', { ascending: false });
        $('[data-movs]', dlg).innerHTML = (data || []).length ? `<table class="g-tabla"><tbody>${data.map(m => `<tr><td class="num">${esc(fecha(m.fecha))}</td><td>${{ entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste a' }[m.tipo]} ${numero(m.cantidad)}</td><td>${esc(m.detalle || '')}</td></tr>`).join('')}</tbody></table>` : 'Sin movimientos.';
      };
      pintar();
      $('[data-mov-ok]', dlg).addEventListener('click', async () => {
        const cant = Number($('[data-mov-cant]', dlg).value);
        if (!cant) return $('[data-mov-cant]', dlg).focus();
        const { error } = await supabase.from('inventario_movimientos').insert({ item_id: r.id, tipo: $('[data-mov-tipo]', dlg).value, cantidad: cant, detalle: nulo($('[data-mov-det]', dlg).value.trim()) });
        if (error) return toast(mensajeError(error), true);
        toast('Movimiento registrado'); $('[data-mov-cant]', dlg).value = ''; $('[data-mov-det]', dlg).value = ''; pintar();
      });
    },
  });
}

/* ================================================================ COMPRAS */
async function vistaCompras(main) {
  const [{ data: provs }, { data: items }] = await Promise.all([supabase.from('proveedores').select('id, nombre').order('nombre'), supabase.from('inventario').select('id, nombre').order('nombre')]);
  await vistaTabla(main, {
    tabla: 'compras', titulo: 'Compras', nuevo: 'Nueva orden de compra', icono: 'fa-shopping-cart',
    descripcion: 'Órdenes de compra a proveedores. Al recibirla, los artículos entran al inventario y el pago queda registrado como gasto.',
    buscarEn: ['numero', 'notas'], filtros: [{ n: 'estado', e: 'Estado', op: [['pedida', 'Pedida'], ['recibida', 'Recibida'], ['anulada', 'Anulada']], vacio: 'Todos los estados' }],
    orden: [['fecha', false]],
    columnas: [
      { e: 'Orden', v: r => `<strong>${esc(r.numero)}</strong><span class="g-sub">${esc(fecha(r.fecha))}</span>` },
      { e: 'Proveedor', v: r => esc((provs || []).find(p => p.id === r.proveedor_id)?.nombre || '—') },
      { e: 'Total', v: r => r.total_cop ? cop(r.total_cop) : '—', num: true },
      { e: 'Estado', v: r => chip({ pedida: 'Pedida', recibida: 'Recibida', anulada: 'Anulada' }[r.estado], r.estado === 'recibida' ? 'g-chip-pagada' : r.estado === 'pedida' ? 'g-chip-emitida' : 'g-chip-anulada') },
    ],
    abrir: (r, recarga) => editorCompra(r, provs || [], items || [], recarga),
  });
}
async function editorCompra(c, provs, items, alCambiar) {
  const nueva = !c;
  c ||= { fecha: hoy(), estado: 'pedida' };
  const lineas = nueva ? [{}] : ((await supabase.from('compra_items').select('*').eq('compra_id', c.id)).data || []);
  const editable = c.estado === 'pedida';
  const fila = (it = {}) => `<tr><td><select name="ci_item" ${editable ? '' : 'disabled'} aria-label="Artículo">${opciones(items.map(i => [i.id, i.nombre]), it.item_id, 'Artículo nuevo')}</select>
      <input name="ci_desc" value="${esc(it.descripcion)}" placeholder="Descripción" style="margin-top:4px" ${editable ? '' : 'readonly'} required aria-label="Descripción"></td>
    <td><input name="ci_cant" type="number" min="0.01" step="any" value="${esc(it.cantidad ?? 1)}" required ${editable ? '' : 'readonly'} aria-label="Cantidad"></td>
    <td><input name="ci_valor" type="number" min="0" step="1" value="${esc(it.valor_unitario)}" required ${editable ? '' : 'readonly'} aria-label="Valor unitario"></td>
    <td>${editable ? `<button type="button" class="g-boton g-boton-claro g-icono" data-quitar aria-label="Quitar"><i class="fas fa-times"></i></button>` : ''}</td></tr>`;
  const { dlg, cerrar } = dialogo({
    titulo: nueva ? 'Nueva orden de compra' : `Orden ${c.numero}`, ancho: true,
    cuerpo: `<div class="g-rejilla g-rejilla-3">
      ${campo('Proveedor', `<select name="proveedor_id" ${editable ? '' : 'disabled'}>${opciones(provs.map(p => [p.id, p.nombre]), c.proveedor_id, 'Sin proveedor')}</select>`)}
      ${campo('Fecha', `<input name="fecha" type="date" required value="${esc(c.fecha)}" ${editable ? '' : 'readonly'}>`)}
      ${campo('Sede', `<select name="sede_id" ${editable ? '' : 'disabled'}>${opciones(S.sedes.map(s => [s.id, s.nombre]), c.sede_id, 'Sin sede')}</select>`)}
      ${campo('Notas', `<input name="notas" value="${esc(c.notas)}" ${editable ? '' : 'readonly'}>`, 'g-ancho')}</div>
      <div class="g-separador"><table class="g-items"><thead><tr><th>Artículo</th><th>Cantidad</th><th>Valor unitario</th><th></th></tr></thead><tbody data-lineas>${lineas.map(fila).join('')}</tbody></table>
      ${editable ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-mas style="margin-top:8px"><i class="fas fa-plus" aria-hidden="true"></i> Agregar línea</button>` : ''}
      <p style="text-align:right;margin:10px 0 0"><b>Total: <span data-total></span></b></p></div>`,
    pie: `${!nueva && editable ? `<button type="button" class="g-boton g-boton-peligro g-izq" data-anular>Anular</button>` : ''}<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button>
      ${editable ? `<button type="submit" class="g-boton g-boton-claro" value="guardar">Guardar</button><button type="submit" class="g-boton g-boton-ok" value="recibir"><i class="fas fa-check" aria-hidden="true"></i> Recibida y pagada</button>` : ''}`,
    alEnviar: async (d, accion) => {
      const ls = $$('[data-lineas] tr', dlg).map(tr => ({ item_id: nulo($('[name=ci_item]', tr).value), descripcion: $('[name=ci_desc]', tr).value.trim(), cantidad: Number($('[name=ci_cant]', tr).value), valor_unitario: Math.round(Number($('[name=ci_valor]', tr).value)) }));
      const cab = { proveedor_id: nulo(d.proveedor_id), fecha: d.fecha, sede_id: nulo(d.sede_id), notas: nulo(d.notas.trim()), total_cop: ls.reduce((s, l) => s + Math.round(l.cantidad * l.valor_unitario), 0) };
      if (!c.id) { const { data, error } = await supabase.from('compras').insert(cab).select().single(); if (error) throw error; Object.assign(c, data); }
      else { const { error } = await supabase.from('compras').update(cab).eq('id', c.id); if (error) throw error; await supabase.from('compra_items').delete().eq('compra_id', c.id); }
      const { error: e2 } = await supabase.from('compra_items').insert(ls.map(l => ({ ...l, compra_id: c.id }))); if (e2) throw e2;
      if (accion === 'recibir') {
        if (!await confirmar('Recibir compra', `Los artículos entrarán al inventario y se registrará un gasto de <b>${cop(cab.total_cop)}</b>.`, 'Recibir', false)) { alCambiar?.(); return; }
        const { error } = await supabase.rpc('recibir_compra', { p_id: c.id, p_metodo: 'transferencia' }); if (error) throw error;
      }
      cerrar(); toast(accion === 'recibir' ? `Compra ${c.numero} recibida` : `Orden ${c.numero} guardada`); alCambiar?.();
    }
  });
  const total = () => { $('[data-total]', dlg).textContent = cop($$('[data-lineas] tr', dlg).reduce((s, tr) => s + Number($('[name=ci_cant]', tr).value) * Number($('[name=ci_valor]', tr).value) || 0, 0)); };
  const enlazar = tr => { $('[data-quitar]', tr)?.addEventListener('click', () => { if ($$('[data-lineas] tr', dlg).length > 1) { tr.remove(); total(); } });
    $('[name=ci_item]', tr).addEventListener('change', e => { const d = $('[name=ci_desc]', tr); if (e.target.value && !d.value) d.value = items.find(i => i.id === e.target.value)?.nombre || ''; }); };
  $$('[data-lineas] tr', dlg).forEach(enlazar);
  $('[data-mas]', dlg)?.addEventListener('click', () => { $('[data-lineas]', dlg).insertAdjacentHTML('beforeend', fila()); enlazar($('[data-lineas] tr:last-child', dlg)); });
  $('form', dlg).addEventListener('input', total); total();
  $('[data-anular]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Anular orden', 'La orden quedará anulada.', 'Anular')) return;
    await supabase.from('compras').update({ estado: 'anulada' }).eq('id', c.id); cerrar(); toast('Orden anulada'); alCambiar?.();
  });
}

/* ================================================================ INFORMES */
async function vistaInformes(main) {
  const r = rangoFechas('informes', 'anio');
  const { data: j, error } = await supabase.rpc('informe_comercial', { p_desde: r.desde, p_hasta: r.hasta });
  if (error) throw error;
  const total = Object.values(j.embudo).reduce((s, n) => s + n, 0);
  const tk = j.tickets;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera"><div><h1>Informes comerciales</h1><p>Conversión de interesados, rendimiento del equipo comercial, cotizaciones, campañas y servicio al cliente. La asistencia y el rendimiento académico están en el área educativa.</p></div>
        <div class="g-herramientas">${controlRango('informes')}<button type="button" class="g-boton g-boton-claro" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button></div></div>
      <div class="g-titular">
        <div><span>Tasa de conversión</span><strong class="g-cifra g-cifra-grande">${pct(j.embudo.matriculado || 0, total)}%</strong><small>${j.embudo.matriculado || 0} matriculados de ${total} interesados</small></div>
        <div><span>Cotizaciones aceptadas</span><strong class="g-cifra">${j.cotizaciones.aceptadas} de ${j.cotizaciones.total}</strong><small>${cop(j.cotizaciones.valor_aceptado)}</small></div>
        <div><span>Soporte resuelto a tiempo</span><strong class="g-cifra">${pct(tk.a_tiempo, tk.resueltos)}%</strong><small>${tk.resueltos} de ${tk.total} resueltas · ${numero(tk.horas_promedio)} h en promedio</small></div>
        <div><span>Satisfacción</span><strong class="g-cifra">${tk.satisfaccion ? numero(tk.satisfaccion) + ' / 5' : '—'}</strong></div>
      </div>
      <div class="g-dos">
        <div class="g-panel"><div class="g-panel-cab"><h2>Conversión por origen</h2></div>
          ${j.por_origen.length ? `<table class="g-tabla"><thead><tr><th>Origen</th><th class="num">Interesados</th><th class="num">Matriculados</th><th class="num">Conversión</th></tr></thead><tbody>${j.por_origen.map(x => `<tr><td>${esc(ORIGENES.find(o => o[0] === x.origen)?.[1] || x.origen)}</td><td class="num">${x.total}</td><td class="num">${x.matriculados}</td><td class="num"><strong>${pct(x.matriculados, x.total)}%</strong></td></tr>`).join('')}</tbody></table>` : vacio('fa-filter', 'Sin interesados en el periodo.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Rendimiento del equipo</h2></div>
          ${j.por_responsable.length ? `<table class="g-tabla"><thead><tr><th>Responsable</th><th class="num">Casos</th><th class="num">Matrículas</th><th class="num">Tareas hechas</th><th class="num">Vencidas</th></tr></thead><tbody>${j.por_responsable.map(x => `<tr><td>${esc(x.responsable)}</td><td class="num">${x.total}</td><td class="num">${x.matriculados} <span class="g-sub" style="display:inline">${pct(x.matriculados, x.total)}%</span></td><td class="num">${x.tareas_hechas}</td><td class="num ${x.tareas_vencidas ? 'g-vence' : ''}">${x.tareas_vencidas}</td></tr>`).join('')}</tbody></table>` : vacio('fa-users', 'Sin datos del equipo.')}</div>
      </div>
      <div class="g-panel" style="margin-top:16px"><div class="g-panel-cab"><h2>Campañas</h2></div>
          ${j.por_campana.length ? `<table class="g-tabla"><thead><tr><th>Campaña</th><th class="num">Interesados</th><th class="num">Matrículas</th><th class="num">Costo por matrícula</th></tr></thead><tbody>${j.por_campana.map(x => `<tr><td>${esc(x.campana)}</td><td class="num">${x.total}</td><td class="num">${x.matriculados}</td><td class="num">${x.presupuesto && x.matriculados ? cop(Math.round(x.presupuesto / x.matriculados)) : '—'}</td></tr>`).join('')}</tbody></table>` : vacio('fa-bullhorn', 'Crea campañas y asígnalas a los contactos.')}</div>
    </section>`;
  enlazarRango(main, 'informes', vistaInformes);
  $('[data-excel]', main).addEventListener('click', () => exportarExcel(`Informes AcademIA ${r.desde} a ${r.hasta}.xlsx`, [
    { nombre: 'Conversión', filas: [['Indicador', 'Valor'], ['Interesados', total], ['Matriculados', j.embudo.matriculado || 0], ['Conversión %', pct(j.embudo.matriculado || 0, total)],
      ['Cotizaciones', j.cotizaciones.total], ['Cotizaciones aceptadas', j.cotizaciones.aceptadas], ['Valor aceptado', j.cotizaciones.valor_aceptado],
      ['Solicitudes de soporte', tk.total], ['Resueltas', tk.resueltos], ['Resueltas a tiempo', tk.a_tiempo], ['Horas promedio de respuesta', tk.horas_promedio], ['Satisfacción (1 a 5)', tk.satisfaccion]] },
    { nombre: 'Por origen', filas: [['Origen', 'Interesados', 'Matriculados', 'Conversión %']].concat(j.por_origen.map(x => [ORIGENES.find(o => o[0] === x.origen)?.[1] || x.origen, x.total, x.matriculados, pct(x.matriculados, x.total)])) },
    { nombre: 'Equipo', filas: [['Responsable', 'Casos', 'Matrículas', 'Tareas hechas', 'Tareas vencidas']].concat(j.por_responsable.map(x => [x.responsable, x.total, x.matriculados, x.tareas_hechas, x.tareas_vencidas])) },
    { nombre: 'Campañas', pesos: [1], filas: [['Campaña', 'Presupuesto', 'Interesados', 'Matrículas']].concat(j.por_campana.map(x => [x.campana, x.presupuesto, x.total, x.matriculados])) },
  ]).then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
}

/* ================================================================ PORTAL DEL ESTUDIANTE */
async function vistaMiCuenta(main) {
  const [cuotas, ingresos, facturas] = await Promise.all([
    supabase.from('v_cuotas').select('*').order('vence'), supabase.from('ingresos').select('*').order('fecha', { ascending: false }),
    supabase.from('facturas').select('*').order('fecha_emision', { ascending: false })]);
  const cs = cuotas.data || [], is = ingresos.data || [], fs = facturas.data || [];
  const pendiente = cs.filter(c => c.estado === 'pendiente').reduce((s, c) => s + c.monto, 0);
  const vencido = cs.filter(c => c.estado_real === 'vencida').reduce((s, c) => s + c.monto, 0);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera"><div><h1>Mi estado de cuenta</h1><p>Tus cuotas, pagos y facturas en AcademIA. Si algo no cuadra, escríbenos en Soporte.</p></div></div>
      ${!S.perfil.documento_identidad ? '<div class="g-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><p>Tu cuenta no tiene cédula registrada; por eso podrían no verse todos tus pagos. Pídela a soporte.</p></div>' : ''}
      <div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div><span>Saldo pendiente</span><strong class="g-cifra g-cifra-grande">${cop(pendiente)}</strong></div>
        <div><span>Vencido</span><strong class="g-cifra" style="${vencido ? 'color:var(--peligro)' : ''}">${cop(vencido)}</strong></div>
        <div><span>Pagado</span><strong class="g-cifra">${cop(is.reduce((s, i) => s + i.monto_cop, 0))}</strong></div>
      </div>
      <div class="g-panel"><div class="g-panel-cab"><h2>Cuotas</h2></div>${cs.length ? `<table class="g-tabla"><thead><tr><th>Curso</th><th>Cuota</th><th>Vence</th><th class="num">Valor</th><th>Estado</th></tr></thead><tbody>${cs.map(c => `<tr><td>${esc(nombreCurso(c.curso_id) || '—')}</td><td>${c.numero} de ${c.total_cuotas}</td><td class="num">${esc(fecha(c.vence))}</td><td class="num">${cop(c.monto)}</td><td>${chip({ pagada: 'Pagada', vencida: 'Vencida', pendiente: 'Pendiente', anulada: 'Anulada' }[c.estado_real], { pagada: 'g-chip-pagada', vencida: 'g-chip-anulada', pendiente: 'g-chip-emitida' }[c.estado_real] || '')}</td></tr>`).join('')}</tbody></table>` : vacio('fa-calendar-check', 'No tienes cuotas pendientes.')}</div>
      <div class="g-dos" style="margin-top:16px">
        <div class="g-panel"><div class="g-panel-cab"><h2>Pagos</h2></div>${is.length ? `<table class="g-tabla"><tbody>${is.map(i => `<tr><td class="num">${esc(fecha(i.fecha))}</td><td>${esc(i.concepto)}</td><td class="num">${cop(i.monto_cop)}</td></tr>`).join('')}</tbody></table>` : vacio('fa-receipt', 'Sin pagos registrados.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Facturas</h2></div>${fs.length ? `<table class="g-tabla"><tbody>${fs.map(f => `<tr><td><strong>${esc(f.numero)}</strong><span class="g-sub">${esc(fecha(f.fecha_emision))}</span></td><td class="num">${cop(f.total_cop)}</td><td>${chip({ emitida: 'Pendiente', pagada: 'Pagada', anulada: 'Anulada' }[f.estado])}</td></tr>`).join('')}</tbody></table>` : vacio('fa-file-invoice', 'Sin facturas a tu nombre.')}</div>
      </div>
    </section>`;
}
async function vistaMiHorario(main) {
  const { data, error } = await supabase.from('horarios').select('*').order('dia').order('hora_inicio');
  if (error) throw error;
  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const periodos = [...new Set(data.map(h => h.periodo))].sort().reverse();
  const actual = periodos.includes(S.periodo) ? S.periodo : periodos[0];
  const lista = data.filter(h => h.periodo === actual);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera"><div><h1>Mi horario</h1><p>Las clases de los cursos en los que estás inscrito${actual ? ` · periodo ${esc(actual)}` : ''}.</p></div></div>
      <div class="g-panel">${lista.length ? DIAS.map((d, i) => { const del = lista.filter(h => h.dia === i + 1); return del.length ? `<h3 style="margin:14px 0 6px">${d}</h3><table class="g-tabla"><tbody>${del.map(h => `<tr><td class="num" style="width:130px">${hhmm(h.hora_inicio)}–${hhmm(h.hora_fin)}</td><td><strong>${esc(nombreCurso(h.curso_id))}</strong></td><td>${h.salon_id ? esc(nombreSalon(h.salon_id)) : ''}${/^https?:\/\//.test(h.lugar || '') ? `<a href="${esc(h.lugar)}" target="_blank" rel="noopener">Entrar a la clase</a>` : esc(h.lugar || '')}</td></tr>`).join('')}</tbody></table>` : ''; }).join('')
        : vacio('fa-calendar-week', 'Aún no hay clases programadas en tus cursos.')}</div>
    </section>`;
}
async function vistaMiSoporte(main) {
  const { data, error } = await supabase.from('tickets').select('*').order('creado_en', { ascending: false });
  if (error) throw error;
  const C = await import('./g-comercial.js');
  const mias = data.filter(t => t.solicitante_id === S.perfil.user_id);
  const asignadas = data.filter(t => t.responsable_id === S.perfil.user_id && t.solicitante_id !== S.perfil.user_id);
  const tabla = ts => `<table class="g-tabla"><thead><tr><th>#</th><th>Asunto</th><th>Estado</th><th>Actualizada</th><th></th></tr></thead><tbody>${ts.map(t => `<tr><td class="num">${t.numero}</td><td><strong>${esc(t.asunto)}</strong></td><td>${chip(C.ESTADOS_TICKET.find(e => e[0] === t.estado)?.[1], ['resuelto', 'cerrado'].includes(t.estado) ? 'g-chip-pagada' : 'g-chip-emitida')}</td><td class="num">${esc(fechaHora(t.actualizado_en))}</td><td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${t.id}">Abrir</button></td></tr>`).join('')}</tbody></table>`;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera"><div><h1>Soporte</h1><p>Escríbenos dudas académicas, de pagos, certificados o del aula. Te respondemos aquí mismo.</p></div>
        <div class="g-herramientas"><button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Nueva solicitud</button></div></div>
      ${asignadas.length ? `<div class="g-panel"><div class="g-panel-cab"><h2>Asignadas a mí</h2></div>${tabla(asignadas)}</div>` : ''}
      <div class="g-panel"><div class="g-panel-cab"><h2>Mis solicitudes</h2></div>${mias.length ? tabla(mias) : vacio('fa-life-ring', 'No has enviado solicitudes.')}</div>
    </section>`;
  const recarga = () => vistaMiSoporte(main);
  $('[data-nuevo]', main).addEventListener('click', () => C.nuevoTicket(recarga, false));
  $$('[data-abrir]', main).forEach(b => b.addEventListener('click', () => C.verTicket(data.find(t => t.id === b.dataset.abrir), recarga, id => id === S.perfil.user_id ? 'Tú' : '')));
}

export { vistaInventario, vistaCompras, vistaInformes, vistaMiCuenta, vistaMiHorario, vistaMiSoporte };

/* ================================================================ REPORTES Y DRIVE */
const DRIVE_REP_AREA = { educativa: 'https://drive.google.com/drive/folders/1W68hMj4QeWpVzmJXvSwGsHn5iwlLxaM2', financiera: 'https://drive.google.com/drive/folders/1zGm3wzlaYThlw-dYxP-4nK2dlHoxnlpa' };
const DRIVE_FACTURAS = 'https://drive.google.com/drive/folders/1UKjz2e2tMF68YxqPPfzq825kXUe7l-bx';
const MET_X = { transferencia: 'Transferencia', efectivo: 'Efectivo', tarjeta: 'Tarjeta', pse: 'PSE', convenio: 'Convenio', debito: 'Débito automático', otro: 'Otro' };
const GRAVEDAD = { alta: ['Alta', 'g-chip-alta'], media: ['Media', 'g-chip-emitida'], baja: ['Baja', 'g-chip-borrador'] };
const filasEstudiantes = d => [['Curso', 'Estudiante', 'Documento', 'Clases', 'Presentes', 'Tardanzas', 'Justificadas', 'Ausencias', 'Asistencia %', 'Avance %',
  'Evaluaciones aprobadas', 'Promedio evaluaciones %', 'Entregas', 'Nota entregas', 'Último acceso', 'Alerta']]
  .concat((d.estudiantes_rendimiento || []).map(x => [x.curso, x.estudiante, x.documento, x.clases, x.presentes, x.tardanzas, x.justificadas, x.ausencias,
    x.asistencia_pct ?? '', x.avance_pct ?? '', x.evaluaciones, x.promedio_evaluaciones ?? '', x.entregas, x.nota_entregas ?? '',
    x.ultimo_acceso ? fechaHora(x.ultimo_acceso) : 'Nunca', x.alerta || '']));
const filasDocentes = d => [['Docente', 'Cursos', 'Estudiantes', 'Horas dictadas', 'Horas aprobadas', 'Clases registradas', 'Asistencia de sus estudiantes %',
  'Entregas calificadas', 'Días promedio para calificar', 'Entregas por calificar', 'Evaluaciones por corregir', 'Respuestas en foros', 'Alerta']]
  .concat((d.docentes_rendimiento || []).map(x => [x.docente, x.cursos, x.estudiantes, Number(x.horas_dictadas), Number(x.horas_aprobadas), x.clases_registradas,
    x.asistencia_pct ?? '', x.entregas_calificadas, x.dias_para_calificar ?? '', x.entregas_por_calificar, x.evaluaciones_por_corregir, x.respuestas_foro, x.alerta || '']));
const filasAudCursos = l => [['Gravedad', 'Curso', 'Hallazgo', 'Cantidad', 'Qué hacer']].concat((l || []).map(x => [GRAVEDAD[x.gravedad][0], x.curso, x.hallazgo, x.cantidad, x.detalle]));
const filasAudFacturas = l => [['Gravedad', 'Factura', 'Fecha', 'Cliente', 'Hallazgo', 'Detalle']].concat((l || []).map(x => [GRAVEDAD[x.gravedad][0], x.factura || '', x.fecha || '', x.cliente || '', x.hallazgo, x.detalle]));

/* Hojas del reporte completo, separadas por área: educativa o financiera */
const HOJAS_EDU = ['Resumen educativo', 'Estudiantes', 'Docentes', 'Auditoría cursos', 'Matrículas'];
async function excelCompleto(desde, hasta, area = 'financiera') {
  const { data: d, error } = await supabase.rpc('datos_reporte_admin', { p_desde: desde, p_hasta: hasta });
  if (error) throw error;
  const k = d.kpis;
  const est = d.estudiantes_rendimiento || [], doc = d.docentes_rendimiento || [];
  const conAsis = est.filter(x => x.asistencia_pct != null);
  const hojas = [
    { nombre: 'Resumen educativo', anchos: [44, 18], filas: [['Indicador', 'Valor'], ['Periodo', `${fecha(desde)} a ${fecha(hasta)}`],
      ['Matrículas del periodo', k.matriculas], ['Estudiantes (total)', k.estudiantes], ['Docentes (total)', k.docentes],
      ['Asistencia promedio %', conAsis.length ? Math.round(conAsis.reduce((s, x) => s + Number(x.asistencia_pct), 0) / conAsis.length * 10) / 10 : ''],
      ['Estudiantes con alertas', est.filter(x => x.alerta).length], ['Docentes con alertas', doc.filter(x => x.alerta).length],
      ['Hallazgos de gravedad alta en cursos', (d.auditoria_cursos || []).filter(x => x.gravedad === 'alta').length]] },
    { nombre: 'Resumen financiero', pesos: [1], anchos: [40, 18], filas: [['Indicador', 'Valor'],
      ['Periodo', `${fecha(desde)} a ${fecha(hasta)}`], ['Ingresos del periodo', k.ingresos], ['Número de pagos', k.pagos], ['Gastos del periodo', k.egresos],
      ['Resultado (ingresos − gastos)', k.ingresos - k.egresos], ['Cartera vencida (hoy)', k.cartera_vencida], ['Cartera por vencer (hoy)', k.cartera_por_vencer],
      ['Facturas por cobrar (hoy)', k.facturas_por_cobrar], ['Interesados nuevos', k.interesados_nuevos], ['Matrículas del periodo', k.matriculas],
      ['Estudiantes (total)', k.estudiantes], ['Docentes (total)', k.docentes], ['Soporte abierto', k.tickets_abiertos], [],
      ['Embudo de interesados (total actual)', ''], ...ETAPAS.map(([c, e]) => [e, d.crm_etapas[c] || 0])] },
    { nombre: 'Ingresos', pesos: [8], fechas: [0], filas: [['Fecha', 'Concepto', 'Curso', 'Pagador', 'Documento', 'Medio', 'Referencia', 'Sede', 'Valor', 'Conciliado']]
      .concat(d.ingresos.map(i => [i.fecha, i.concepto, i.curso, i.pagador, i.documento, MET_X[i.metodo] || i.metodo, i.referencia, i.sede, i.monto, i.conciliado ? 'Sí' : 'No'])) },
    { nombre: 'Gastos', pesos: [8, 9, 10], fechas: [0], filas: [['Fecha', 'Categoría', 'Concepto', 'Beneficiario', 'Medio', 'Referencia', 'Sede', 'Curso', 'Valor', 'IVA', 'Retención']]
      .concat(d.egresos.map(e => [e.fecha, e.categoria, e.concepto, e.beneficiario, MET_X[e.metodo] || e.metodo, e.referencia, e.sede, e.curso, e.monto, e.iva, e.retencion])) },
    { nombre: 'Por mes', pesos: [1, 2, 3], filas: [['Mes', 'Ingresos', 'Gastos', 'Resultado']].concat(d.por_mes.map(m => [m.mes, m.ingresos, m.egresos, m.ingresos - m.egresos])) },
    { nombre: 'Por curso', pesos: [2, 3, 4], filas: [['Curso', 'Pagos', 'Ingresos', 'Gastos', 'Margen']].concat(d.por_curso.map(c => [c.curso, c.pagos, c.ingresos, c.egresos, c.ingresos - c.egresos])) },
    { nombre: 'Cartera', pesos: [5], fechas: [4], filas: [['Estudiante', 'Documento', 'Curso', 'Cuota', 'Vence', 'Valor', 'Estado', 'Días de mora']]
      .concat(d.cartera.map(c => [c.estudiante, c.documento, c.curso, c.cuota, c.vence, c.monto, c.estado === 'vencida' ? 'Vencida' : 'Pendiente', c.dias_mora])) },
    { nombre: 'Facturas', pesos: [5, 6, 7, 8], fechas: [1, 2], filas: [['Número', 'Fecha', 'Vence', 'Cliente', 'Documento', 'Subtotal', 'Descuento', 'IVA', 'Total', 'Estado', 'PDF en Drive']]
      .concat(d.facturas.map(f => [f.numero, f.fecha, f.vence, f.cliente, f.documento, f.subtotal, f.descuento, f.iva, f.total, { emitida: 'Pendiente de pago', pagada: 'Pagada', anulada: 'Anulada' }[f.estado], f.pdf || ''])) },
    { nombre: 'IVA', pesos: [1], anchos: [44, 18], filas: [['Concepto', 'Valor'], ['IVA generado en facturas', d.iva?.generado || 0], ['Descuentos de IVA aplicados', d.iva?.descuento || 0],
      ['IVA facturado a clientes', d.iva?.facturado || 0], ['IVA pagado en gastos (descontable)', d.iva?.descontable || 0],
      ['Saldo estimado (facturado − descontable)', (d.iva?.facturado || 0) - (d.iva?.descontable || 0)], [],
      ['Cálculo de apoyo: valídalo con tu contador antes de declarar.', '']] },
    { nombre: 'Estudiantes', filas: filasEstudiantes(d) },
    { nombre: 'Docentes', filas: filasDocentes(d) },
    { nombre: 'Auditoría cursos', filas: filasAudCursos(d.auditoria_cursos) },
    { nombre: 'Auditoría facturas', fechas: [2], filas: filasAudFacturas(d.auditoria_facturas) },
    { nombre: 'Nómina', pesos: [5, 6, 7, 8], filas: [['Mes', 'Persona', 'Cargo', 'Tipo', 'Base', 'Devengado', 'Deducciones', 'Neto', 'Costo total', 'Estado']]
      .concat(d.nomina.map(n => [n.periodo, n.persona, n.cargo, n.tipo === 'laboral' ? 'Nómina' : 'Honorarios', n.base, n.devengado, n.deducciones, n.neto, n.costo_total, n.estado])) },
    { nombre: 'CRM', filas: [['Origen', 'Interesados', 'Matriculados', 'Conversión %']].concat(d.crm_origen.map(o => [ORIGENES.find(x => x[0] === o.origen)?.[1] || o.origen, o.total, o.matriculados, pct(o.matriculados, o.total)])) },
    { nombre: 'Matrículas', filas: [['Curso', 'Matrículas del periodo']].concat(d.matriculas.map(m => [m.curso, m.matriculas])) },
  ];
  const edu = area === 'educativa';
  await exportarExcel(`Reporte ${edu ? 'educativo' : 'financiero'} AcademIA ${desde} a ${hasta}.xlsx`, hojas.filter(h => HOJAS_EDU.includes(h.nombre) === edu));
}
async function vistaReportes(main) { return reportesArea(main, 'financiera'); }
async function vistaReportesEducativos(main) { return reportesArea(main, 'educativa'); }
async function reportesArea(main, area) {
  const edu = area === 'educativa', clave = edu ? 'reportes-edu' : 'reportes', recargar = () => reportesArea(main, area);
  const r = rangoFechas(clave, 'mes');
  const [{ data: reps, error }, { data: facs }] = await Promise.all([
    supabase.from('reportes_drive').select('*').in('area', edu ? ['educativa'] : ['financiera', 'completa']).order('creado_en', { ascending: false }).limit(60),
    edu ? Promise.resolve({ data: [] }) : supabase.from('facturas').select('id, numero, cliente_nombre, estado, pdf_drive_url, pdf_estado, pdf_generado_en').neq('estado', 'borrador').order('consecutivo', { ascending: false }).limit(60)]);
  if (error) throw error;
  const sinPdf = (facs || []).filter(f => f.pdf_estado !== f.estado).length;
  const TIPO = { semanal: 'Semanal', mensual: 'Mensual', solicitado: 'Solicitado' };
  const contenido = edu ? 'matrículas, asistencia y rendimiento de estudiantes, rendimiento de docentes y auditoría de cursos'
    : 'ventas, gastos, IVA, cartera, facturas, nómina, CRM y auditoría de facturas';
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Reportes ${edu ? 'educativos' : 'financieros'}</h1><p>Descarga el reporte ${edu ? 'educativo' : 'financiero'} en Excel (${contenido}) o pídelo en Drive. Cada lunes se guarda solo el de la semana anterior, y el día 1 el del mes anterior. Se guardan en la carpeta privada <b>Gestión AcademIA Colombia</b> de contacto@academia-ia.cl, sin datos ${edu ? 'financieros' : 'de rendimiento académico'}.</p></div>
        <div class="g-herramientas">${controlRango(clave)}
          <button type="button" class="g-boton g-boton-claro" data-drive><i class="fab fa-google-drive" aria-hidden="true"></i> Guardar en Drive</button>
          <button type="button" class="g-boton" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Descargar Excel</button></div>
      </div>
      <div class="g-titular" style="grid-template-columns:repeat(${edu ? 2 : 3},minmax(0,1fr))">
        <div><span>Reportes en Drive</span><strong class="g-cifra num">${(reps || []).filter(x => x.estado === 'listo').length}</strong><small><a href="${DRIVE_REP_AREA[area]}" target="_blank" rel="noopener">Abrir carpeta ${edu ? 'Reportes › Educativa' : 'Reportes › Financiera'}</a></small></div>
        <div><span>En cola para Drive</span><strong class="g-cifra num">${(reps || []).filter(x => x.estado === 'pendiente').length}</strong><small>Se guardan en la siguiente ejecución automática</small></div>
        ${edu ? '' : `<div><span>Facturas con PDF en Drive</span><strong class="g-cifra num">${(facs || []).length - sinPdf} de ${(facs || []).length}</strong><small><a href="${DRIVE_FACTURAS}" target="_blank" rel="noopener">Abrir carpeta Facturas</a></small></div>`}
      </div>
      <div class="${edu ? '' : 'g-dos'}">
        <div class="g-panel"><div class="g-panel-cab"><h2>Reportes</h2><p>Semanal cada lunes (semana anterior) · mensual el día 1</p></div>
          ${(reps || []).length ? `<table class="g-tabla"><thead><tr><th>Tipo</th><th>Periodo</th><th>Estado</th><th></th></tr></thead><tbody>${reps.map(x => `<tr>
            <td>${esc(TIPO[x.tipo])}${x.area === 'completa' ? '<span class="g-sub">Completo (antes de separar las áreas)</span>' : ''}</td><td class="num">${esc(fechaCorta(x.desde))} – ${esc(fecha(x.hasta))}</td>
            <td>${x.estado === 'listo' ? chip('En Drive', 'g-chip-pagada') : x.estado === 'error' ? `${chip('Error', 'g-chip-anulada')}<span class="g-sub">${esc(x.detalle || '')}</span>` : chip('En cola', 'g-chip-emitida')}</td>
            <td class="g-acciones-fila">${x.url ? `<a class="g-boton g-boton-claro g-boton-chico" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir</a>` : x.estado !== 'listo' ? `<button type="button" class="g-boton g-boton-claro g-boton-chico g-icono" data-quitar="${x.id}" aria-label="Quitar de la cola"><i class="fas fa-times"></i></button>` : ''}</td></tr>`).join('')}</tbody></table>`
            : vacio('fa-file-excel', 'Aún no hay reportes en Drive. Pide uno con “Guardar en Drive”.')}</div>
        ${edu ? '' : `<div class="g-panel"><div class="g-panel-cab"><h2>Facturas en PDF</h2><p>Se guardan al emitirlas y se actualizan al pagarlas o anularlas</p></div>
          ${(facs || []).length ? `<table class="g-tabla"><tbody>${facs.map(f => `<tr><td><strong>${esc(f.numero)}</strong><span class="g-sub">${esc(f.cliente_nombre)}</span></td>
            <td>${f.pdf_estado === f.estado && f.pdf_drive_url ? `<a href="${esc(f.pdf_drive_url)}" target="_blank" rel="noopener"><i class="fab fa-google-drive" aria-hidden="true"></i> Ver PDF</a>` : chip(f.pdf_drive_url ? 'Actualizando' : 'En cola', 'g-chip-emitida')}</td></tr>`).join('')}</tbody></table>`
            : vacio('fa-file-pdf', 'Cuando emitas facturas aparecerán aquí con su PDF en Drive. Desde cada factura también puedes descargar el PDF al instante.')}</div>`}
      </div>
    </section>`;
  enlazarRango(main, clave, recargar);
  $('[data-excel]', main).addEventListener('click', async ev => {
    const b = ev.currentTarget; b.disabled = true; b.innerHTML = '<span class="g-giro" aria-hidden="true"></span> Generando…';
    try { await excelCompleto(r.desde, r.hasta, area); toast('Excel descargado'); } catch (e) { toast(mensajeError(e), true); }
    finally { b.disabled = false; b.innerHTML = '<i class="fas fa-file-excel" aria-hidden="true"></i> Descargar Excel'; }
  });
  $('[data-drive]', main).addEventListener('click', async () => {
    const { error: e } = await supabase.from('reportes_drive').insert({ tipo: 'solicitado', area, desde: r.desde, hasta: r.hasta,
      titulo: `Reporte ${edu ? 'educativo' : 'financiero'} ${fechaCorta(r.desde)} – ${fecha(r.hasta)}` });
    if (e) return toast(mensajeError(e), true);
    toast('Reporte en cola para Drive'); recargar();
  });
  $$('[data-quitar]', main).forEach(b => b.addEventListener('click', async () => {
    const { error: e } = await supabase.from('reportes_drive').delete().eq('id', b.dataset.quitar);
    if (e) return toast(mensajeError(e), true);
    recargar();
  }));
}
/* ================================================================ AUDITORÍAS */
async function vistaAuditoriaCursos(main) { return auditoria(main, 'cursos'); }
async function vistaAuditoriaFacturas(main) { return auditoria(main, 'facturas'); }
async function auditoria(main, tipo) {
  const cursosT = tipo === 'cursos', clave = cursosT ? 'aud-cursos' : 'aud-facturas', recargar = () => auditoria(main, tipo);
  const r = rangoFechas(clave, 'mes');
  const { data, error } = await supabase.rpc('auditoria_admin', { p_desde: r.desde, p_hasta: r.hasta });
  if (error) throw error;
  const l = (cursosT ? data?.cursos : data?.facturas) || [];
  const cuenta = g => l.filter(x => x.gravedad === g).length;
  const fila = x => `<td>${chip(GRAVEDAD[x.gravedad][0], GRAVEDAD[x.gravedad][1])}</td>`;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Auditoría de ${tipo}</h1><p>${cursosT ? 'Revisión automática del estado actual de los cursos: docentes, contenido, evaluaciones, seguimiento y certificados. También llega cada lunes en el informe educativo de Drive.'
          : 'Revisión automática de las facturas del periodo: numeración, totales, IVA, pagos, vencimientos, duplicados e ingresos sin factura. También llega cada lunes en el informe financiero de Drive.'}</p></div>
        <div class="g-herramientas">${cursosT ? '' : controlRango(clave)}
          <button type="button" class="g-boton" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Descargar Excel</button></div>
      </div>
      <div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div><span>Gravedad alta</span><strong class="g-cifra num">${cuenta('alta')}</strong><small>Atender primero</small></div>
        <div><span>Gravedad media</span><strong class="g-cifra num">${cuenta('media')}</strong><small>Mejoras recomendadas</small></div>
        <div><span>Gravedad baja</span><strong class="g-cifra num">${cuenta('baja')}</strong><small>${cursosT ? `${l.length} hallazgos en total` : `${esc(fechaCorta(r.desde))} – ${esc(fecha(r.hasta))}`}</small></div>
      </div>
      <div class="g-panel">
        ${l.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">${cursosT
          ? `<thead><tr><th>Gravedad</th><th>Curso</th><th>Hallazgo</th><th class="num">Cantidad</th><th>Qué hacer</th></tr></thead>
            <tbody>${l.map(x => `<tr>${fila(x)}<td><strong>${esc(x.curso)}</strong></td><td>${esc(x.hallazgo)}</td><td class="num">${esc(x.cantidad)}</td><td class="g-sub">${esc(x.detalle)}</td></tr>`).join('')}</tbody>`
          : `<thead><tr><th>Gravedad</th><th>Factura</th><th>Fecha</th><th>Cliente</th><th>Hallazgo</th><th>Detalle</th></tr></thead>
            <tbody>${l.map(x => `<tr>${fila(x)}<td><strong>${esc(x.factura || '—')}</strong></td><td class="num">${x.fecha ? esc(fechaCorta(x.fecha)) : ''}</td>
              <td>${esc(x.cliente || '')}</td><td>${esc(x.hallazgo)}</td><td class="g-sub">${esc(x.detalle || '')}</td></tr>`).join('')}</tbody>`}</table></div>`
          : vacio('fa-circle-check', cursosT ? 'Los cursos no tienen hallazgos.' : 'Las facturas del periodo no tienen hallazgos.')}</div>
    </section>`;
  if (!cursosT) enlazarRango(main, clave, recargar);
  $('[data-excel]', main).addEventListener('click', () => exportarExcel(`Auditoría de ${tipo} AcademIA ${cursosT ? hoy() : `${r.desde} a ${r.hasta}`}.xlsx`, [
    cursosT ? { nombre: 'Auditoría cursos', filas: filasAudCursos(l) } : { nombre: 'Auditoría facturas', fechas: [2], filas: filasAudFacturas(l) }])
    .then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
}

/* ================================================================ PANEL EDUCATIVO */
const promedio = l => l.length ? Math.round(l.reduce((s, n) => s + Number(n), 0) / l.length * 10) / 10 : null;
async function vistaPanelEducativo(main) {
  const r = rangoFechas('panel-edu', 'mes');
  const { data: d, error } = await supabase.rpc('panel_educativo_admin', { p_desde: r.desde, p_hasta: r.hasta });
  if (error) throw error;
  const est = d.estudiantes || [], doc = d.docentes || [], aud = d.auditoria_cursos || [];
  const asis = promedio(est.filter(x => x.asistencia_pct != null).map(x => x.asistencia_pct));
  const conAlerta = est.filter(x => x.alerta);
  const docPend = doc.filter(x => (x.entregas_por_calificar || 0) + (x.evaluaciones_por_corregir || 0) > 0);
  const porCurso = Object.values(est.reduce((m, x) => {
    const c = (m[x.curso] ||= { curso: x.curso, n: 0, asis: [], avance: [] });
    c.n++; if (x.asistencia_pct != null) c.asis.push(x.asistencia_pct); if (x.avance_pct != null) c.avance.push(x.avance_pct);
    return m; }, {})).map(c => ({ ...c, asis: promedio(c.asis), avance: promedio(c.avance) })).sort((a, b) => a.curso.localeCompare(b.curso, 'es'));
  const pctTxt = v => v == null ? '—' : `${numero(v)}%`;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Panel educativo</h1><p>Asistencia, avance y rendimiento de estudiantes y docentes. Sin datos financieros.</p></div>
        <div class="g-herramientas">${controlRango('panel-edu')}
          <button type="button" class="g-boton g-boton-claro" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button></div>
      </div>
      <div class="g-titular">
        <div><span>Asistencia promedio</span>${asis == null ? '<strong class="g-cifra">Sin clases registradas</strong>' : `<strong class="g-cifra g-cifra-grande">${pctTxt(asis)}</strong>`}<small>${est.length} ${est.length === 1 ? 'estudiante inscrito' : 'estudiantes inscritos'} · ${d.matriculas} ${d.matriculas === 1 ? 'matrícula' : 'matrículas'} en el periodo</small></div>
        <div><span>Estudiantes con alertas</span><strong class="g-cifra">${conAlerta.length}</strong><small>Inasistencia, sin ingresar o actividades pendientes</small></div>
        <div><span>Docentes con pendientes</span><strong class="g-cifra">${docPend.length} de ${doc.length}</strong><small>Entregas o evaluaciones por calificar</small></div>
        <div><span>Hallazgos altos en cursos</span><strong class="g-cifra">${aud.filter(x => x.gravedad === 'alta').length}</strong><a href="#auditoria-cursos">Ver auditoría de cursos</a></div>
      </div>
      <div class="g-dos">
        <div class="g-panel"><div class="g-panel-cab"><h2>Asistencia por curso</h2><p>Promedio de los estudiantes del curso</p></div>
          ${porCurso.length ? `<div class="g-barras">${porCurso.map(c => `<div class="g-barra"><span class="g-barra-nombre">${esc(c.curso)}<span class="g-sub">${c.n} ${c.n === 1 ? 'estudiante' : 'estudiantes'} · avance ${pctTxt(c.avance)}</span></span><span class="num">${pctTxt(c.asis)}</span>${c.asis == null ? '' : `<div class="g-pista"><b style="width:${c.asis}%"></b></div>`}</div>`).join('')}</div>`
            : vacio('fa-user-check', 'Aún no hay estudiantes inscritos en cursos.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Estudiantes que necesitan atención</h2><p>${conAlerta.length > 12 ? `Los 12 primeros de ${conAlerta.length} · todos en el Excel` : 'Según asistencia, ingresos y entregas'}</p></div>
          ${conAlerta.length ? `<div class="g-tabla-envoltura"><table class="g-tabla"><thead><tr><th>Estudiante y alerta</th><th class="num">Asistencia</th><th class="num">Avance</th></tr></thead><tbody>${conAlerta.slice(0, 12).map(x => `<tr>
            <td><strong>${esc(x.estudiante)}</strong><span class="g-sub">${esc(x.curso)}</span><span class="g-alerta-edu"><i class="fas fa-exclamation-circle" aria-hidden="true"></i> ${esc(x.alerta)}</span></td><td class="num">${pctTxt(x.asistencia_pct)}</td><td class="num">${pctTxt(x.avance_pct)}</td></tr>`).join('')}</tbody></table></div>`
            : vacio('fa-circle-check', 'Ningún estudiante tiene alertas en este periodo.')}</div>
      </div>
      <div class="g-panel" style="margin-top:16px"><div class="g-panel-cab"><h2>Rendimiento de docentes</h2><p>Horas, asistencia de sus estudiantes y tiempos de calificación</p></div>
        ${doc.length ? `<div class="g-tabla-envoltura"><table class="g-tabla"><thead><tr><th>Docente</th><th class="num">Estudiantes</th><th class="num">Horas dictadas</th><th class="num">Asistencia</th><th class="num">Días para calificar</th><th class="num">Por calificar</th><th>Alerta</th></tr></thead><tbody>${doc.map(x => `<tr>
          <td><strong>${esc(x.docente)}</strong><span class="g-sub">${esc(x.cursos || '')}</span></td><td class="num">${x.estudiantes}</td><td class="num">${numero(x.horas_dictadas)}</td>
          <td class="num">${pctTxt(x.asistencia_pct)}</td><td class="num">${x.dias_para_calificar == null ? '—' : numero(x.dias_para_calificar)}</td>
          <td class="num ${(x.entregas_por_calificar || 0) + (x.evaluaciones_por_corregir || 0) ? 'g-vence' : ''}">${(x.entregas_por_calificar || 0) + (x.evaluaciones_por_corregir || 0)}</td><td class="g-sub">${esc(x.alerta || '')}</td></tr>`).join('')}</tbody></table></div>`
          : vacio('fa-chalkboard-teacher', 'Aún no hay docentes asignados a cursos.')}</div>
    </section>`;
  enlazarRango(main, 'panel-edu', vistaPanelEducativo);
  $('[data-excel]', main).addEventListener('click', () => exportarExcel(`Rendimiento AcademIA ${r.desde} a ${r.hasta}.xlsx`, [
    { nombre: 'Estudiantes', filas: filasEstudiantes({ estudiantes_rendimiento: est }) },
    { nombre: 'Docentes', filas: filasDocentes({ docentes_rendimiento: doc }) },
    { nombre: 'Auditoría cursos', filas: filasAudCursos(aud) }]).then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
}

export { vistaReportes, vistaReportesEducativos, excelCompleto, vistaAuditoriaCursos, vistaAuditoriaFacturas, vistaPanelEducativo };
