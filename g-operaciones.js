// AcademIA · Inventario, compras, informes y portal
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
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
      <div class="g-cabecera"><div><h1>Informes</h1><p>Conversión de interesados, rendimiento del equipo, cotizaciones, servicio al cliente y asistencia.</p></div>
        <div class="g-herramientas">${controlRango('informes')}</div></div>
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
      <div class="g-dos" style="margin-top:16px">
        <div class="g-panel"><div class="g-panel-cab"><h2>Campañas</h2></div>
          ${j.por_campana.length ? `<table class="g-tabla"><thead><tr><th>Campaña</th><th class="num">Interesados</th><th class="num">Matrículas</th><th class="num">Costo por matrícula</th></tr></thead><tbody>${j.por_campana.map(x => `<tr><td>${esc(x.campana)}</td><td class="num">${x.total}</td><td class="num">${x.matriculados}</td><td class="num">${x.presupuesto && x.matriculados ? cop(Math.round(x.presupuesto / x.matriculados)) : '—'}</td></tr>`).join('')}</tbody></table>` : vacio('fa-bullhorn', 'Crea campañas y asígnalas a los contactos.')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Asistencia por curso</h2><p>Clases del aula</p></div>
          ${j.asistencia.length ? `<div class="g-barras">${j.asistencia.map(x => `<div class="g-barra"><span>${esc(x.curso)}</span><span class="num">${numero(x.pct)}%</span><div class="g-pista"><b style="width:${x.pct}%"></b></div></div>`).join('')}</div>` : vacio('fa-user-check', 'Sin asistencias registradas en el aula para este periodo.')}</div>
      </div>
    </section>`;
  enlazarRango(main, 'informes', vistaInformes);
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
