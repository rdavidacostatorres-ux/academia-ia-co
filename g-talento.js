// AcademIA · Talento humano
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, exportarExcel, descargarPDF, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;

/* ================================================================ PERSONAL (docentes y administrativos) */
const AREAS = [['docencia', 'Docencia'], ['administrativa', 'Administrativa'], ['comercial', 'Comercial'], ['directiva', 'Directiva'], ['apoyo', 'Apoyo']];
const VINCULOS = [['prestacion_servicios', 'Prestación de servicios'], ['laboral', 'Contrato laboral']];
const TIPOS_DOCPER = [['hoja_vida', 'Hoja de vida'], ['contrato', 'Contrato'], ['documento_identidad', 'Documento de identidad'], ['titulo', 'Título o diploma'], ['certificacion', 'Certificación'], ['seguridad_social', 'Planilla de seguridad social'], ['otro', 'Otro']];
async function vistaPersonal(main) {
  const { data: docs } = await supabase.from('personal_documentos').select('personal_id, tipo, vence');
  const h = hoy();
  await vistaTabla(main, {
    tabla: 'personal', titulo: 'Personal', nuevo: 'Nueva persona', icono: 'fa-id-badge', csv: true,
    descripcion: 'Docentes y personal administrativo: contrato, vinculación, valor hora o salario, seguridad social y hoja de vida.',
    orden: [['estado', true], ['nombres', true]], buscarEn: ['nombres', 'apellidos', 'documento', 'cargo', 'email'], ph: 'Nombre, documento o cargo',
    filtros: [{ n: 'area', e: 'Área', op: AREAS, vacio: 'Todas las áreas' }, { n: 'tipo_vinculacion', e: 'Vinculación', op: VINCULOS, vacio: 'Toda vinculación' },
              { n: 'estado', e: 'Estado', op: [['activo', 'Activos'], ['retirado', 'Retirados']], vacio: 'Activos y retirados' }],
    filtrosIniciales: { estado: 'activo' },
    herramientas: `<button type="button" class="g-boton g-boton-claro" data-importar><i class="fas fa-user-plus" aria-hidden="true"></i> Traer docentes del aula</button>`,
    columnas: [
      { e: 'Persona', v: r => `<strong>${esc(nombrePersona(r))}</strong><span class="g-sub">${esc([r.cargo, AREAS.find(a => a[0] === r.area)?.[1]].filter(Boolean).join(' · '))}</span>`, csv: r => nombrePersona(r) },
      { e: 'Documento', v: r => esc([r.tipo_doc, r.documento].filter(Boolean).join(' ')) },
      { e: 'Vinculación', v: r => esc(VINCULOS.find(v => v[0] === r.tipo_vinculacion)?.[1]) + (r.fecha_fin && r.fecha_fin < sumarDias(h, 30) && r.estado === 'activo' ? ` <span class="g-chip g-chip-emitida">Contrato vence ${esc(fechaCorta(r.fecha_fin))}</span>` : '') },
      { e: 'Valor', v: r => r.tipo_vinculacion === 'laboral' ? (r.salario_mensual ? cop(r.salario_mensual) + '/mes' : '—') : (r.valor_hora ? cop(r.valor_hora) + '/hora' : r.salario_mensual ? cop(r.salario_mensual) + '/mes' : '—'), num: true },
      { e: 'Documentos', v: r => { const ds = (docs || []).filter(d => d.personal_id === r.id); const hv = ds.some(d => d.tipo === 'hoja_vida'); return `${ds.length}${hv ? '' : ' <span class="g-chip g-chip-emitida">Falta hoja de vida</span>'}`; } },
      { e: 'Estado', v: r => r.estado === 'activo' ? chip('Activo', 'g-chip-pagada') : chip('Retirado') },
    ],
    campos: [
      { separador: 'Datos personales' },
      { n: 'nombres', e: 'Nombres', req: true }, { n: 'apellidos', e: 'Apellidos' },
      { n: 'tipo_doc', e: 'Tipo de documento', tipo: 'select', op: [['CC', 'CC'], ['CE', 'CE'], ['PPT', 'PPT'], ['PA', 'Pasaporte']], req: true }, { n: 'documento', e: 'Número de documento' },
      { n: 'email', e: 'Correo', tipo: 'email' }, { n: 'telefono', e: 'Teléfono' }, { n: 'direccion', e: 'Dirección', ancho: true },
      { n: 'formacion', e: 'Formación', ph: 'Ej.: Magíster en IA', ancho: true },
      { separador: 'Contrato' },
      { n: 'user_id', e: 'Cuenta en el aula', tipo: 'select', op: () => S.equipo.map(u => [u.user_id, nombrePersona(u) + ' · ' + (u.role === 'admin' ? 'admin' : 'docente')]), vacio: 'Sin cuenta' },
      { n: 'cargo', e: 'Cargo' }, { n: 'area', e: 'Área', tipo: 'select', op: AREAS, req: true },
      { n: 'tipo_vinculacion', e: 'Vinculación', tipo: 'select', op: VINCULOS, req: true },
      { n: 'valor_hora', e: 'Valor por hora (COP)', tipo: 'money', step: 1000, ayuda: 'Para honorarios por hora dictada' },
      { n: 'salario_mensual', e: 'Salario u honorario mensual fijo (COP)', tipo: 'money', step: 1000 },
      { n: 'fecha_inicio', e: 'Inicio del contrato', tipo: 'date' }, { n: 'fecha_fin', e: 'Fin del contrato', tipo: 'date' },
      { n: 'eps', e: 'EPS' }, { n: 'afp', e: 'Fondo de pensiones' },
      { n: 'arl_riesgo', e: 'Clase de riesgo ARL', tipo: 'select', op: [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV'], [5, 'V']], req: true },
      { n: 'estado', e: 'Estado', tipo: 'select', op: [['activo', 'Activo'], ['retirado', 'Retirado']], req: true },
      { n: 'notas', e: 'Notas', tipo: 'textarea', ancho: true },
    ],
    defecto: { tipo_doc: 'CC', area: 'docencia', tipo_vinculacion: 'prestacion_servicios', arl_riesgo: 1, estado: 'activo' },
    preparar: f => ({ ...f, arl_riesgo: Number(f.arl_riesgo) }),
    tituloEditar: r => nombrePersona(r), ancho: true,
    extraFicha: r => `<div class="g-separador"><div class="g-panel-cab"><h3>Documentos</h3>
        <label class="g-boton g-boton-claro g-boton-chico" style="cursor:pointer"><i class="fas fa-upload" aria-hidden="true"></i> Subir<input type="file" data-subir hidden accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"></label></div>
        <div style="display:flex;gap:8px;margin-bottom:10px"><select data-tipo-doc aria-label="Tipo de documento" style="max-width:240px">${opciones(TIPOS_DOCPER, 'hoja_vida')}</select><input type="date" data-vence aria-label="Vence" style="max-width:180px" title="Vence (opcional)"></div>
        <div data-docs class="g-sub">Cargando…</div></div>`,
    alAbrir: async (r, dlg) => {
      if (!r.id) return;
      const pintar = async () => {
        const { data } = await supabase.from('personal_documentos').select('*').eq('personal_id', r.id).order('subido_en', { ascending: false });
        $('[data-docs]', dlg).innerHTML = (data || []).length ? `<table class="g-tabla"><tbody>${data.map(d => `<tr><td>${esc(TIPOS_DOCPER.find(t => t[0] === d.tipo)?.[1])}<span class="g-sub">${esc(d.nombre)}</span></td>
          <td class="num">${d.vence ? `<span class="${d.vence < hoy() ? 'g-vence' : ''}">Vence ${esc(fechaCorta(d.vence))}</span>` : ''}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-ver="${esc(d.path)}">Ver</button> <button type="button" class="g-boton g-boton-peligro g-boton-chico g-icono" data-borrar-doc="${d.id}" aria-label="Eliminar"><i class="fas fa-times"></i></button></td></tr>`).join('')}</tbody></table>` : 'Aún no hay documentos.';
        $$('[data-ver]', dlg).forEach(b => b.addEventListener('click', () => abrirArchivo(b.dataset.ver)));
        $$('[data-borrar-doc]', dlg).forEach(b => b.addEventListener('click', async () => {
          if (!await confirmar('Eliminar documento', 'El documento se quitará de la ficha.', 'Eliminar')) return;
          await supabase.from('personal_documentos').delete().eq('id', b.dataset.borrarDoc); pintar();
        }));
      };
      pintar();
      $('[data-subir]', dlg).addEventListener('change', async e => {
        const archivo = e.target.files[0]; if (!archivo) return;
        try {
          const ruta = await subirArchivo('personal/' + r.id, archivo);
          const { error } = await supabase.from('personal_documentos').insert({ personal_id: r.id, tipo: $('[data-tipo-doc]', dlg).value, nombre: archivo.name, path: ruta, vence: nulo($('[data-vence]', dlg).value) });
          if (error) throw error;
          toast('Documento subido'); pintar();
        } catch (err) { toast(mensajeError(err), true); }
        e.target.value = '';
      });
    },
    enlazar: (m, lista, recarga) => $('[data-importar]', m).addEventListener('click', async () => {
      const { data: ya } = await supabase.from('personal').select('user_id');
      const faltan = S.equipo.filter(u => u.role === 'teacher' && !(ya || []).some(p => p.user_id === u.user_id));
      if (!faltan.length) return toast('Todos los docentes del aula ya tienen ficha.');
      const { error } = await supabase.from('personal').insert(faltan.map(u => ({ user_id: u.user_id, nombres: u.nombres || u.nombre || u.email, apellidos: u.apellidos || null, email: u.email, area: 'docencia', tipo_vinculacion: 'prestacion_servicios' })));
      if (error) return toast(mensajeError(error), true);
      toast(`${faltan.length} ${faltan.length === 1 ? 'docente agregado' : 'docentes agregados'}. Completa su valor hora.`); recarga();
    }),
  });
}

/* ================================================================ HORAS DICTADAS */
const fHoras = { mes: hoy().slice(0, 7), docente: '', estado: '' };
async function vistaHoras(main) {
  const ini = fHoras.mes + '-01', fin = new Date(+fHoras.mes.slice(0, 4), +fHoras.mes.slice(5), 0).toISOString().slice(0, 10);
  let q = supabase.from('registro_horas').select('*').gte('fecha', ini).lte('fecha', fin).order('fecha').order('creado_en');
  if (S.esAdmin && fHoras.docente) q = q.eq('docente_id', fHoras.docente);
  if (fHoras.estado) q = q.eq('estado', fHoras.estado);
  const { data, error } = await q;
  if (error) throw error;
  const tot = e => data.filter(r => !e || r.estado === e).reduce((s, r) => s + Number(r.horas), 0);
  const ESTH = [['pendiente', 'Pendiente'], ['aprobada', 'Aprobada'], ['rechazada', 'Rechazada']];
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>${S.esAdmin ? 'Horas dictadas' : 'Mis horas dictadas'}</h1><p>${S.esAdmin ? 'Genera las horas desde el horario, revisa y aprueba. Las horas aprobadas se pagan en Nómina y honorarios.' : 'Tus horas registradas en el mes. Puedes reportar una hora adicional; la administración la aprueba.'}</p></div>
        <div class="g-herramientas">
          <input type="month" data-mes value="${fHoras.mes}" aria-label="Mes">
          ${S.esAdmin ? `<select data-docente aria-label="Docente">${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), fHoras.docente, 'Todos los docentes')}</select>` : ''}
          <select data-estado aria-label="Estado">${opciones(ESTH, fHoras.estado, 'Todos los estados')}</select>
          ${S.esAdmin ? `<button type="button" class="g-boton g-boton-claro" data-generar><i class="fas fa-magic" aria-hidden="true"></i> Generar desde el horario</button>` : ''}
          <button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> ${S.esAdmin ? 'Registrar horas' : 'Reportar horas'}</button>
        </div>
      </div>
      <div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div><span>Aprobadas</span><strong class="g-cifra num">${numero(tot('aprobada'))} h</strong></div>
        <div><span>Por revisar</span><strong class="g-cifra num">${numero(tot('pendiente'))} h</strong>${S.esAdmin && tot('pendiente') ? '<button type="button" class="g-boton g-boton-ok g-boton-chico" data-aprobar-todo style="margin-top:6px">Aprobar todas las pendientes</button>' : ''}</div>
        <div><span>Rechazadas</span><strong class="g-cifra num">${numero(tot('rechazada'))} h</strong></div>
      </div>
      <div class="g-panel">${data.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Fecha</th>${S.esAdmin ? '<th>Docente</th>' : ''}<th>Curso</th><th class="num">Horas</th><th>Origen</th><th>Estado</th>${S.esAdmin ? '<th></th>' : ''}</tr></thead>
        <tbody>${data.map(r => `<tr><td class="num">${esc(fecha(r.fecha))}</td>${S.esAdmin ? `<td>${esc(nombreDocente(r.docente_id))}</td>` : ''}<td>${esc(nombreCurso(r.curso_id) || '—')}${r.notas ? `<span class="g-sub">${esc(r.notas)}</span>` : ''}</td>
          <td class="num">${numero(r.horas)}</td><td>${r.origen === 'horario' ? 'Horario' : 'Reportada'}</td>
          <td>${chip(ESTH.find(e => e[0] === r.estado)[1], r.estado === 'aprobada' ? 'g-chip-pagada' : r.estado === 'rechazada' ? 'g-chip-anulada' : 'g-chip-emitida')}</td>
          ${S.esAdmin ? `<td class="g-acciones-fila">${r.estado !== 'aprobada' ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-estado-h="aprobada" data-id="${r.id}">Aprobar</button>` : ''} ${r.estado !== 'rechazada' ? `<button type="button" class="g-boton g-boton-claro g-boton-chico" data-estado-h="rechazada" data-id="${r.id}">Rechazar</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="${S.esAdmin ? 3 : 2}">Total del mes</td><td class="num">${numero(tot())} h</td><td colspan="${S.esAdmin ? 3 : 2}"></td></tr></tfoot></table></div>`
        : vacio('fa-clock', S.esAdmin ? 'No hay horas este mes. Usa “Generar desde el horario” para crearlas a partir de las clases programadas.' : 'No tienes horas registradas este mes.')}</div>
    </section>`;
  const recarga = () => vistaHoras(main);
  $('[data-mes]', main).addEventListener('change', e => { if (e.target.value) { fHoras.mes = e.target.value; recarga(); } });
  $('[data-docente]', main)?.addEventListener('change', e => { fHoras.docente = e.target.value; recarga(); });
  $('[data-estado]', main).addEventListener('change', e => { fHoras.estado = e.target.value; recarga(); });
  $('[data-generar]', main)?.addEventListener('click', async () => {
    const { data: n, error } = await supabase.rpc('generar_horas_desde_horario', { p_desde: ini, p_hasta: fin });
    if (error) return toast(mensajeError(error), true);
    toast(n ? `${n} ${n === 1 ? 'registro creado' : 'registros creados'} desde el horario` : 'No hay clases nuevas para registrar (solo cuenta hasta hoy).'); recarga();
  });
  $('[data-aprobar-todo]', main)?.addEventListener('click', async () => {
    const ids = data.filter(r => r.estado === 'pendiente').map(r => r.id);
    const { error } = await supabase.from('registro_horas').update({ estado: 'aprobada' }).in('id', ids);
    if (error) return toast(mensajeError(error), true);
    toast(`${ids.length} registros aprobados`); recarga();
  });
  $$('[data-estado-h]', main).forEach(b => b.addEventListener('click', async () => {
    const { error } = await supabase.from('registro_horas').update({ estado: b.dataset.estadoH }).eq('id', b.dataset.id);
    if (error) return toast(mensajeError(error), true);
    recarga();
  }));
  $('[data-nueva]', main).addEventListener('click', () => {
    const { cerrar } = dialogo({
      titulo: S.esAdmin ? 'Registrar horas' : 'Reportar horas dictadas',
      cuerpo: `<div class="g-rejilla">
        ${S.esAdmin ? campo('Docente', `<select name="docente_id" required>${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), fHoras.docente, 'Elige un docente')}</select>`, 'g-ancho') : ''}
        ${campo('Fecha', `<input name="fecha" type="date" required value="${hoy()}" max="${hoy()}">`)}${campo('Horas', '<input name="horas" type="number" min="0.25" max="24" step="0.25" required>')}
        ${campo('Curso', `<select name="curso_id">${opciones(S.cursos.map(c => [c.id, c.nombre]), '', 'Sin curso')}</select>`, 'g-ancho')}
        ${campo('Detalle', '<input name="notas" placeholder="Ej.: clase de refuerzo, tutoría">', 'g-ancho')}</div>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">${S.esAdmin ? 'Registrar' : 'Enviar para aprobación'}</button>`,
      alEnviar: async d => {
        const fila = { docente_id: S.esAdmin ? d.docente_id : S.perfil.user_id, fecha: d.fecha, horas: Number(d.horas), curso_id: nulo(d.curso_id), notas: nulo(d.notas.trim()), origen: 'manual', estado: S.esAdmin ? 'aprobada' : 'pendiente' };
        const { error } = await supabase.from('registro_horas').insert(fila);
        if (error) throw error;
        cerrar(); toast(S.esAdmin ? 'Horas registradas' : 'Horas enviadas para aprobación'); recarga();
      }
    });
  });
}

/* ================================================================ NÓMINA Y HONORARIOS */
let mesNomina = hoy().slice(0, 7);
const ETQ_APORTES = { salud: 'Salud', pension: 'Pensión', arl: 'ARL', caja: 'Caja de compensación', icbf: 'ICBF', sena: 'SENA', cesantias: 'Cesantías', intereses_cesantias: 'Intereses de cesantías', prima: 'Prima', vacaciones: 'Vacaciones', ibc: 'IBC estimado' };
async function vistaNomina(main) {
  const [{ data, error }, { data: personas }, { data: param }] = await Promise.all([
    supabase.from('liquidaciones').select('*').eq('periodo', mesNomina).order('tipo').order('creado_en'),
    supabase.from('personal').select('*'), supabase.from('nomina_parametros').select('*').maybeSingle()]);
  if (error) throw error;
  const persona = id => (personas || []).find(p => p.id === id) || {};
  const tot = k => data.reduce((s, l) => s + Number(l[k] || 0), 0);
  const ESTL = { borrador: 'Borrador', aprobada: 'Aprobada', pagada: 'Pagada' };
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Nómina y honorarios</h1><p>Liquida el mes: empleados por contrato laboral (salario, aportes y prestaciones) y contratistas por horas dictadas aprobadas (honorarios y retención). Al pagar se registra el gasto.</p></div>
        <div class="g-herramientas">
          <input type="month" data-mes value="${mesNomina}" aria-label="Mes">
          <button type="button" class="g-boton g-boton-claro" data-param><i class="fas fa-sliders-h" aria-hidden="true"></i> Parámetros ${param?.anio || ''}</button>
          ${data.length ? `<button type="button" class="g-boton g-boton-claro" data-excel><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button>` : ''}
          <button type="button" class="g-boton" data-liquidar><i class="fas fa-calculator" aria-hidden="true"></i> ${data.length ? 'Recalcular borradores' : 'Liquidar el mes'}</button>
        </div>
      </div>
      <div class="g-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><p>Valores calculados con los parámetros de ${param?.anio || 2026} (salario mínimo ${cop(param?.smmlv)}, auxilio de transporte ${cop(param?.aux_transporte)}). Son una liquidación de apoyo: valídala con tu contador antes de pagar y paga los aportes por la planilla PILA.</p></div>
      <div class="g-titular">
        <div><span>Neto a pagar</span><strong class="g-cifra g-cifra-grande">${cop(tot('neto'))}</strong><small>${data.length} ${data.length === 1 ? 'persona' : 'personas'}</small></div>
        <div><span>Devengado</span><strong class="g-cifra">${cop(tot('devengado') + tot('aux_transporte'))}</strong></div>
        <div><span>Retenciones y deducciones</span><strong class="g-cifra">${cop(tot('salud') + tot('pension') + tot('fsp') + tot('retencion'))}</strong></div>
        <div><span>Costo total para AcademIA</span><strong class="g-cifra">${cop(tot('costo_total'))}</strong></div>
      </div>
      <div class="g-panel">${data.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Persona</th><th>Tipo</th><th class="num">Base</th><th class="num">Devengado</th><th class="num">Deducciones</th><th class="num">Neto</th><th>Estado</th><th></th></tr></thead>
        <tbody>${data.map(l => { const p = persona(l.personal_id); return `<tr>
          <td><strong>${esc(nombrePersona(p))}</strong><span class="g-sub">${esc(p.cargo || '')}</span></td>
          <td>${l.tipo === 'laboral' ? 'Nómina' : 'Honorarios'}${l.tipo !== 'laboral' ? (l.planilla_verificada ? '<span class="g-sub" style="color:var(--ok)">Planilla verificada</span>' : '<span class="g-sub g-vence">Falta verificar planilla</span>') : ''}</td>
          <td class="num">${l.tipo === 'laboral' ? `${l.dias} días` : l.horas ? `${numero(l.horas)} h × ${cop(l.valor_hora)}` : 'Mensual fijo'}</td>
          <td class="num">${cop(l.devengado + l.aux_transporte)}</td><td class="num">${cop(l.salud + l.pension + l.fsp + l.retencion + l.otros_descuentos)}</td>
          <td class="num"><strong>${cop(l.neto)}</strong></td><td>${chip(ESTL[l.estado], l.estado === 'pagada' ? 'g-chip-pagada' : l.estado === 'aprobada' ? 'g-chip-emitida' : 'g-chip-borrador')}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-ver="${l.id}">Ver</button></td></tr>`; }).join('')}</tbody>
        <tfoot><tr><td colspan="5">Total</td><td class="num">${cop(tot('neto'))}</td><td colspan="2"></td></tr></tfoot></table></div>`
        : vacio('fa-calculator', 'Aún no hay liquidación para este mes. Revisa que el personal tenga salario o valor hora y que las horas del mes estén aprobadas, y luego pulsa “Liquidar el mes”.')}</div>
    </section>`;
  const recarga = () => vistaNomina(main);
  $('[data-mes]', main).addEventListener('change', e => { if (e.target.value) { mesNomina = e.target.value; recarga(); } });
  $('[data-liquidar]', main).addEventListener('click', async () => {
    const { data: n, error } = await supabase.rpc('liquidar_periodo', { p_periodo: mesNomina });
    if (error) return toast(mensajeError(error), true);
    toast(n ? `${n} ${n === 1 ? 'liquidación calculada' : 'liquidaciones calculadas'}` : 'No había nada nuevo para liquidar.'); recarga();
  });
  $('[data-param]', main).addEventListener('click', () => parametrosNomina(param, recarga));
  $('[data-excel]', main)?.addEventListener('click', () => exportarExcel(`Nómina y honorarios ${mesNomina}.xlsx`, [{ nombre: mesNomina, pesos: [5, 6, 7, 8, 9, 10, 11, 12, 13], filas: [['Persona', 'Documento', 'Cargo', 'Tipo', 'Base', 'Devengado', 'Auxilio de transporte', 'Salud', 'Pensión', 'Fondo de solidaridad', 'Retención', 'Otros descuentos', 'Neto', 'Costo total', 'Estado', 'Planilla verificada']]
    .concat(data.map(l => { const p = persona(l.personal_id); return [nombrePersona(p), p.documento, p.cargo, l.tipo === 'laboral' ? 'Nómina' : 'Honorarios', l.tipo === 'laboral' ? `${l.dias} días` : l.horas ? `${l.horas} h` : 'Mensual', l.devengado, l.aux_transporte, l.salud, l.pension, l.fsp, l.retencion, l.otros_descuentos, l.neto, l.costo_total, ESTL[l.estado], l.tipo === 'laboral' ? '' : (l.planilla_verificada ? 'Sí' : 'No')]; })) }])
    .then(() => toast('Excel descargado'), e => toast(mensajeError(e), true)));
  $$('[data-ver]', main).forEach(b => b.addEventListener('click', () => verLiquidacion(data.find(l => l.id === b.dataset.ver), persona, recarga)));
}
function verLiquidacion(l, persona, alCambiar) {
  const p = persona(l.personal_id);
  const filas = (obj, signo = '') => Object.entries(obj || {}).filter(([k]) => k !== 'ibc').map(([k, v]) => `<tr><td>${esc(ETQ_APORTES[k] || k)}</td><td class="num">${signo}${cop(v)}</td></tr>`).join('');
  const cuerpo = `<article class="g-documento">
    <header class="g-doc-cab"><div class="g-doc-emisor">${B.marcaDocumento()}<div><strong>${esc(S.config?.razon_social || 'AcademIA')}</strong>${S.config?.nit ? 'NIT ' + esc(S.config.nit) : ''}</div></div>
      <div class="g-doc-numero"><h2>${l.tipo === 'laboral' ? 'Comprobante de nómina' : 'Liquidación de honorarios'}</h2><div class="g-doc-n">${esc(l.periodo)}</div></div></header>
    <section class="g-doc-cliente"><div><b>Nombre:</b> ${esc(nombrePersona(p))}</div><div><b>${esc(p.tipo_doc || 'CC')}:</b> ${esc(p.documento || '—')}</div><div><b>Cargo:</b> ${esc(p.cargo || '—')}</div>
      <div><b>Base:</b> ${l.tipo === 'laboral' ? `${l.dias} días · salario ${cop(p.salario_mensual)}` : l.horas ? `${numero(l.horas)} horas × ${cop(l.valor_hora)}` : 'Honorario mensual'}</div></section>
    <table><tbody>
      <tr><td><b>${l.tipo === 'laboral' ? 'Salario devengado' : 'Honorarios'}</b></td><td class="num">${cop(l.devengado)}</td></tr>
      ${l.aux_transporte ? `<tr><td>Auxilio de transporte</td><td class="num">${cop(l.aux_transporte)}</td></tr>` : ''}
      ${l.salud ? `<tr><td>Salud (empleado)</td><td class="num">− ${cop(l.salud)}</td></tr>` : ''}${l.pension ? `<tr><td>Pensión (empleado)</td><td class="num">− ${cop(l.pension)}</td></tr>` : ''}
      ${l.fsp ? `<tr><td>Fondo de solidaridad pensional</td><td class="num">− ${cop(l.fsp)}</td></tr>` : ''}${l.retencion ? `<tr><td>Retención en la fuente</td><td class="num">− ${cop(l.retencion)}</td></tr>` : ''}
      ${l.otros_descuentos ? `<tr><td>Otros descuentos</td><td class="num">− ${cop(l.otros_descuentos)}</td></tr>` : ''}
    </tbody></table>
    <dl class="g-totales"><dt class="g-total">Neto a pagar</dt><dd class="g-total">${cop(l.neto)}</dd></dl>
    ${l.tipo === 'laboral' ? `<h3 style="margin:18px 0 6px">A cargo de AcademIA</h3><table><tbody>${filas(l.aportes_empleador)}${filas(l.provisiones)}<tr><td><b>Costo total</b></td><td class="num"><b>${cop(l.costo_total)}</b></td></tr></tbody></table>`
      : Object.keys(l.aportes_contratista || {}).length ? `<h3 style="margin:18px 0 6px">Aportes que debe pagar el contratista (referencia)</h3><table><tbody><tr><td>IBC (40% del valor, mínimo 1 SMMLV)</td><td class="num">${cop(l.aportes_contratista.ibc)}</td></tr>${filas(l.aportes_contratista)}</tbody></table>` : ''}
    <footer class="g-doc-pie">Liquidación de apoyo calculada por el sistema de gestión. Verifica valores con tu contador.</footer></article>`;
  const { dlg, cerrar } = dialogo({
    titulo: `${nombrePersona(p)} · ${l.periodo}`, ancho: true,
    cuerpo: cuerpo + (l.estado !== 'pagada' ? `<div class="g-separador g-rejilla">
      ${campo('Otros descuentos (COP)', `<input name="otros" type="number" min="0" step="1" value="${l.otros_descuentos}" ${l.estado === 'borrador' ? '' : 'readonly'}>`)}
      ${l.tipo !== 'laboral' ? `<label class="g-campo"><span>Seguridad social</span><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="planilla" style="width:auto;min-height:0" ${l.planilla_verificada ? 'checked' : ''}> Verifiqué la planilla PILA del contratista</label></label>` : ''}
      ${campo('Notas', `<input name="notas" value="${esc(l.notas)}">`, 'g-ancho')}</div>` : ''),
    pie: `<button type="button" class="g-boton g-boton-claro g-izq" data-imprimir><i class="fas fa-file-pdf" aria-hidden="true"></i> Descargar PDF</button>
      ${l.estado !== 'pagada' ? `<button type="submit" class="g-boton g-boton-claro" value="guardar">Guardar</button>` : ''}
      ${l.estado === 'borrador' ? `<button type="submit" class="g-boton" value="aprobar">Aprobar</button>` : ''}
      ${l.estado === 'aprobada' ? `<button type="submit" class="g-boton g-boton-claro" value="borrador">Volver a borrador</button><button type="submit" class="g-boton g-boton-ok" value="pagar"><i class="fas fa-check" aria-hidden="true"></i> Registrar pago</button>` : ''}`,
    alEnviar: async (d, accion, f) => {
      const otros = Math.round(Number(d.otros) || 0);
      const cambios = { notas: nulo((d.notas || '').trim()), planilla_verificada: !!f.elements.planilla?.checked };
      if (l.estado === 'borrador') Object.assign(cambios, { otros_descuentos: otros, neto: l.neto + l.otros_descuentos - otros });
      if (accion === 'aprobar') cambios.estado = 'aprobada';
      if (accion === 'borrador') cambios.estado = 'borrador';
      const { error } = await supabase.from('liquidaciones').update(cambios).eq('id', l.id);
      if (error) throw error;
      if (accion === 'pagar') {
        const { error: e2 } = await supabase.rpc('pagar_liquidacion', { p_id: l.id, p_metodo: 'transferencia', p_fecha: hoy() });
        if (e2) throw e2;
      }
      cerrar(); toast({ aprobar: 'Liquidación aprobada', pagar: 'Pago registrado como gasto', borrador: 'Volvió a borrador' }[accion] || 'Guardado'); alCambiar?.();
    }
  });
  $('[data-imprimir]', dlg).addEventListener('click', () => descargarPDF(cuerpo, `${l.tipo === 'laboral' ? 'Nómina' : 'Honorarios'} ${l.periodo} ${nombrePersona(p)}`).then(() => toast('PDF descargado'), e => toast(mensajeError(e), true)));
}
function parametrosNomina(p, alCambiar) {
  const C = [
    ['anio', 'Año', 1], ['smmlv', 'Salario mínimo (SMMLV)', 1], ['aux_transporte', 'Auxilio de transporte', 1],
    ['salud_empleado', 'Salud empleado %'], ['pension_empleado', 'Pensión empleado %'], ['salud_empleador', 'Salud empleador %'], ['pension_empleador', 'Pensión empleador %'],
    ['arl_pct', 'ARL riesgo I %'], ['caja_pct', 'Caja de compensación %'], ['icbf_pct', 'ICBF %'], ['sena_pct', 'SENA %'],
    ['cesantias_pct', 'Cesantías %'], ['intereses_cesantias_pct', 'Intereses cesantías % mensual'], ['prima_pct', 'Prima %'], ['vacaciones_pct', 'Vacaciones %'],
    ['fsp_desde_smmlv', 'Fondo solidaridad desde (SMMLV)'], ['fsp_pct', 'Fondo solidaridad %'], ['retencion_honorarios_pct', 'Retención honorarios %'],
    ['ibc_independiente_pct', 'IBC independiente %'], ['salud_independiente', 'Salud independiente %'], ['pension_independiente', 'Pensión independiente %']];
  const { cerrar } = dialogo({
    titulo: 'Parámetros de nómina', ancho: true,
    cuerpo: `<div class="g-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><p>Valores por defecto de 2026: salario mínimo $1.750.905 y auxilio de transporte $249.095 (decretos de diciembre de 2025). Actualízalos cada año y confirma los porcentajes con tu contador.</p></div>
      <div class="g-rejilla g-rejilla-3">${C.map(([k, e, entero]) => campo(e, `<input name="${k}" type="number" step="${entero ? 1 : 0.001}" min="0" required value="${esc(p?.[k])}">`)).join('')}
      <label class="g-campo g-ancho"><span>Exoneración de aportes</span><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="exonera_parafiscales" style="width:auto;min-height:0" ${p?.exonera_parafiscales ? 'checked' : ''}> Exonerado de salud empleador, SENA e ICBF para quienes ganan menos de 10 SMMLV (art. 114-1 E.T.)</label></label></div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar parámetros</button>`,
    alEnviar: async (d, _a, f) => {
      const fila = Object.fromEntries(C.map(([k]) => [k, Number(d[k])]));
      fila.exonera_parafiscales = f.elements.exonera_parafiscales.checked; fila.actualizado_en = new Date().toISOString();
      const { error } = await supabase.from('nomina_parametros').update(fila).eq('id', true);
      if (error) throw error;
      cerrar(); toast('Parámetros guardados. Recalcula los borradores del mes.'); alCambiar?.();
    }
  });
}

export { vistaPersonal, vistaHoras, vistaNomina };
