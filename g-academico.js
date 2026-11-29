// AcademIA · Gestión académica
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;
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
  const [{ data, error }, periodos, disp] = await Promise.all([q, periodosDisponibles(), supabase.from('disponibilidad_docente').select('*')]);
  const fueraDisp = h => { const ds = (disp.data || []).filter(x => x.docente_id === h.docente_id); return ds.length > 0 && !ds.some(x => x.dia === h.dia && minutos(x.hora_inicio) <= minutos(h.hora_inicio) && minutos(x.hora_fin) >= minutos(h.hora_fin)); };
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
              ${h.salon_id || h.lugar ? `<span>${h.salon_id ? esc(nombreSalon(h.salon_id)) : /^https?:\/\//.test(h.lugar) ? 'Clase virtual (enlace)' : esc(h.lugar)}</span>` : ''}</button>`; }).join('')}
          </div>`;
        }).join('')}
      </div>
      ${cursosUsados.length ? `<div class="g-leyenda">${cursosUsados.map(id => `<span><i style="background:${colorCurso(id)}"></i>${esc(nombreCurso(id))}</span>`).join('')}</div>` : ''}

      <div class="g-panel" style="margin-top:16px">
        <div class="g-panel-cab"><h2>Lista de clases</h2><p class="num">${data.length} ${data.length === 1 ? 'bloque' : 'bloques'} · ${numero(horasSemana)} h por semana</p></div>
        ${data.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Día</th><th>Hora</th><th>Curso</th>${S.esAdmin ? '<th>Docente</th>' : ''}<th>Modalidad</th><th>Salón o enlace</th>${S.esAdmin ? '<th></th>' : ''}</tr></thead>
          <tbody>${data.map(h => `<tr><td>${DIAS[h.dia - 1]}</td><td class="num">${hhmm(h.hora_inicio)}–${hhmm(h.hora_fin)}</td><td>${esc(nombreCurso(h.curso_id) || '—')}</td>
            ${S.esAdmin ? `<td>${esc(nombreDocente(h.docente_id))}</td>` : ''}<td>${esc(MODALIDADES.find(m => m[0] === h.modalidad)?.[1])}</td>
            <td>${h.salon_id ? esc(nombreSalon(h.salon_id)) + ' ' : ''}${/^https?:\/\//.test(h.lugar || '') ? `<a href="${esc(h.lugar)}" target="_blank" rel="noopener">Abrir enlace</a>` : esc(h.lugar || (h.salon_id ? '' : '—'))}${S.esAdmin && fueraDisp(h) ? ' <span class="g-chip g-chip-emitida">Fuera de su disponibilidad</span>' : ''}</td>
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
      ${campo('Salón', `<select name="salon_id">${opciones(S.salones.filter(x => x.activo).map(x => [x.id, x.nombre + (x.tipo === 'virtual' ? ' (virtual)' : x.capacidad ? ' · ' + x.capacidad + ' cupos' : '')]), h.salon_id, 'Sin salón asignado')}</select>`)}
      ${campo('Enlace o lugar', `<input name="lugar" value="${esc(h.lugar)}" placeholder="https://meet.google.com/… o detalle">`)}
      ${campo('Notas', `<input name="notas" value="${esc(h.notas)}">`, 'g-ancho')}
    </div>`,
    pie: `${nuevo ? '' : `<button type="button" class="g-boton g-boton-peligro g-izq" data-borrar><i class="far fa-trash-alt" aria-hidden="true"></i> Quitar del horario</button>`}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>
      <button type="submit" class="g-boton">${nuevo ? 'Programar' : 'Guardar'}</button>`,
    alEnviar: async d => {
      if (d.hora_fin <= d.hora_inicio) throw new Error('La hora de fin debe ser posterior a la de inicio.');
      const fila = { docente_id: d.docente_id, curso_id: nulo(d.curso_id), dia: Number(d.dia), periodo: d.periodo.trim(), hora_inicio: d.hora_inicio, hora_fin: d.hora_fin, modalidad: d.modalidad, salon_id: nulo(d.salon_id), lugar: nulo(d.lugar.trim()), notas: nulo(d.notas.trim()) };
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

/* ================================================================ ADMISIONES (cupos, becas, pruebas de nivel) */
async function vistaAdmisiones(main) {
  const [ad, contactos, planes] = await Promise.all([
    supabase.from('v_admisiones').select('*'),
    supabase.from('crm_contactos').select('id, nombres, apellidos, curso_interes_id, etapa, beca_pct, prueba_nivel, telefono').order('actualizado_en', { ascending: false }),
    supabase.from('planes_pago').select('id, estudiante_nombre, curso_id, descuento_pct, motivo_descuento, estado').gt('descuento_pct', 0),
  ]);
  if (ad.error) throw ad.error;
  const filas = (ad.data || []).filter(r => !r.periodo || r.periodo === S.periodo || !(ad.data || []).some(x => x.curso_id === r.curso_id && x.periodo === S.periodo));
  const porCurso = new Map(); filas.forEach(r => { if (!porCurso.has(r.curso_id) || r.periodo === S.periodo) porCurso.set(r.curso_id, r); });
  const pruebas = (contactos.data || []).filter(c => c.prueba_nivel || c.beca_pct > 0);
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Admisiones y matrículas</h1><p>Cupos por curso y periodo, interesados en proceso, becas y pruebas de nivel. Los inscritos salen del aula.</p></div>
        <div class="g-herramientas"><select data-periodo aria-label="Periodo">${opciones([...new Set([S.periodo, periodoActual(), ...(ad.data || []).map(r => r.periodo).filter(Boolean)])].sort().reverse().map(p => [p, 'Periodo ' + p]), S.periodo)}</select></div>
      </div>
      <div class="g-panel">
        <div class="g-panel-cab"><h2>Cupos del periodo ${esc(S.periodo)}</h2><p>Haz clic en “Cupo” para definirlo</p></div>
        ${porCurso.size ? `<div class="g-tabla-envoltura"><table class="g-tabla">
          <thead><tr><th>Curso</th><th class="num">Cupo</th><th class="num">Inscritos</th><th style="width:22%">Ocupación</th><th class="num">En proceso</th><th class="num">Con beca</th><th>Inicio</th><th></th></tr></thead>
          <tbody>${[...porCurso.values()].map(r => { const cupoP = r.periodo === S.periodo ? r.cupo : null; const oc = cupoP ? Math.min(100, pct(r.inscritos, cupoP)) : 0; return `<tr>
            <td><strong>${esc(r.curso)}</strong></td><td class="num">${cupoP ?? '—'}</td><td class="num">${r.inscritos}</td>
            <td>${cupoP ? `<div class="g-barra" style="grid-template-columns:1fr auto"><div class="g-pista" style="grid-column:1;height:8px;background:#f0ecec;border-radius:4px"><b style="width:${oc}%;${oc >= 90 ? 'background:var(--aviso)' : ''}"></b></div><span class="num">${oc}%</span></div>${r.inscritos >= cupoP ? '<span class="g-sub g-vence">Sin cupos</span>' : `<span class="g-sub">${cupoP - r.inscritos} disponibles</span>`}` : '<span class="g-sub">Sin cupo definido</span>'}</td>
            <td class="num">${r.en_proceso}</td><td class="num">${r.con_beca}</td><td class="num">${r.periodo === S.periodo && r.fecha_inicio ? esc(fecha(r.fecha_inicio)) : '—'}</td>
            <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-cupo="${r.curso_id}">Cupo</button></td></tr>`; }).join('')}</tbody></table></div>`
          : vacio('fa-graduation-cap', 'Crea cursos en el aula para definir sus cupos.')}
      </div>
      <div class="g-dos" style="margin-top:16px">
        <div class="g-panel"><div class="g-panel-cab"><h2>Pruebas de nivel y becas</h2><p>Desde la ficha del contacto</p></div>
          ${pruebas.length ? `<table class="g-tabla"><tbody>${pruebas.slice(0, 30).map(c => `<tr><td>${esc([c.nombres, c.apellidos].filter(Boolean).join(' '))}<span class="g-sub">${esc(nombreCurso(c.curso_interes_id) || '')}</span></td>
            <td>${c.prueba_nivel ? esc(c.prueba_nivel) : '—'}</td><td class="num">${c.beca_pct ? 'Beca ' + numero(c.beca_pct) + '%' : ''}</td><td>${esc(ETAPAS.find(e => e[0] === c.etapa)?.[1])}</td></tr>`).join('')}</tbody></table>`
            : vacio('fa-clipboard-check', 'Registra el resultado de la prueba de nivel o la beca en la ficha de cada interesado (Comercial → Contactos).')}</div>
        <div class="g-panel"><div class="g-panel-cab"><h2>Descuentos aplicados</h2><p>En planes de pago</p></div>
          ${(planes.data || []).length ? `<table class="g-tabla"><tbody>${planes.data.map(p => `<tr><td>${esc(p.estudiante_nombre)}<span class="g-sub">${esc(nombreCurso(p.curso_id))}</span></td><td class="num">${numero(p.descuento_pct)}%</td><td>${esc(p.motivo_descuento || '')}</td></tr>`).join('')}</tbody></table>`
            : vacio('fa-percent', 'Los descuentos y becas se aplican al crear el plan de pagos (Finanzas → Cobranza).')}</div>
      </div>
    </section>`;
  $('[data-periodo]', main).addEventListener('change', e => { S.periodo = e.target.value; vistaAdmisiones(main); });
  $$('[data-cupo]', main).forEach(b => b.addEventListener('click', () => {
    const r = porCurso.get(Number(b.dataset.cupo)) || porCurso.get(b.dataset.cupo);
    const actual = r?.periodo === S.periodo ? r : {};
    const { cerrar } = dialogo({
      titulo: `Cupo · ${r.curso}`,
      cuerpo: `<div class="g-rejilla">${campo('Periodo', `<input name="periodo" required pattern="\\d{4}-(1|2|[A-Za-z0-9]+)" value="${esc(S.periodo)}">`)}
        ${campo('Cupo máximo', `<input name="cupo" type="number" min="1" required value="${esc(actual.cupo ?? '')}">`)}
        ${campo('Fecha de inicio', `<input name="fecha_inicio" type="date" value="${esc(actual.fecha_inicio ?? '')}">`)}</div>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar cupo</button>`,
      alEnviar: async d => {
        const fila = { curso_id: r.curso_id, periodo: d.periodo.trim(), cupo: Number(d.cupo), fecha_inicio: nulo(d.fecha_inicio) };
        await supabase.from('curso_cupos').delete().eq('curso_id', r.curso_id).eq('periodo', fila.periodo);
        const { error } = await supabase.from('curso_cupos').insert(fila);
        if (error) throw error;
        cerrar(); toast('Cupo guardado'); vistaAdmisiones(main);
      }
    });
  }));
}

/* ================================================================ SALONES Y SEDES */
async function vistaSalones(main) {
  const { data: sedes } = await supabase.from('sedes').select('*').order('nombre');
  S.sedes = sedes || [];
  await vistaTabla(main, {
    tabla: 'salones', titulo: 'Salones y sedes', nuevo: 'Nuevo salón', icono: 'fa-door-open',
    descripcion: 'Salones físicos y virtuales. Al programar clases, el sistema impide que un salón físico quede con dos clases a la misma hora.',
    orden: [['nombre', true]], buscarEn: ['nombre', 'recursos'],
    filtros: [{ n: 'tipo', e: 'Tipo', op: [['fisico', 'Físico'], ['virtual', 'Virtual']], vacio: 'Todos los tipos' },
              { n: 'sede_id', e: 'Sede', op: () => S.sedes.map(s => [s.id, s.nombre]), vacio: 'Todas las sedes' }],
    herramientas: `<button type="button" class="g-boton g-boton-claro" data-sedes><i class="fas fa-building" aria-hidden="true"></i> Sedes (${S.sedes.length})</button>`,
    columnas: [
      { e: 'Salón', v: r => `<strong>${esc(r.nombre)}</strong>${r.recursos ? `<span class="g-sub">${esc(r.recursos)}</span>` : ''}` },
      { e: 'Tipo', v: r => r.tipo === 'virtual' ? 'Virtual' : 'Físico' }, { e: 'Sede', v: r => esc(nombreSede(r.sede_id) || '—') },
      { e: 'Capacidad', v: r => r.capacidad ? String(r.capacidad) : '—', num: true },
      { e: 'Estado', v: r => r.activo ? chip('Disponible', 'g-chip-pagada') : chip('Inactivo') },
    ],
    campos: [
      { n: 'nombre', e: 'Nombre', req: true }, { n: 'tipo', e: 'Tipo', tipo: 'select', op: [['fisico', 'Físico'], ['virtual', 'Virtual']], req: true },
      { n: 'sede_id', e: 'Sede', tipo: 'select', op: () => S.sedes.map(s => [s.id, s.nombre]) }, { n: 'capacidad', e: 'Capacidad', tipo: 'number', min: 1, step: 1 },
      { n: 'enlace', e: 'Enlace (salón virtual)', ph: 'https://meet.google.com/…' }, { n: 'recursos', e: 'Recursos', ph: 'Proyector, tablero, 20 computadores' },
      { n: 'activo', e: 'Estado', tipo: 'check', texto: 'Disponible para programar' },
    ],
    defecto: { tipo: 'fisico', activo: true }, tituloEditar: r => r.nombre,
    despuesGuardar: async () => { const { data } = await supabase.from('salones').select('*').order('nombre'); S.salones = data || []; },
    enlazar: (m, _l, recarga) => $('[data-sedes]', m).addEventListener('click', () => gestionarSedes(recarga)),
  });
}
function gestionarSedes(alCambiar) {
  const pintar = () => S.sedes.length ? `<table class="g-tabla"><tbody>${S.sedes.map(s => `<tr><td><strong>${esc(s.nombre)}</strong><span class="g-sub">${esc([s.direccion, s.ciudad].filter(Boolean).join(' · '))}</span></td>
    <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-sede="${s.id}">Editar</button></td></tr>`).join('')}</tbody></table>` : '<p class="g-sub">Aún no hay sedes.</p>';
  const { dlg, cerrar } = dialogo({
    titulo: 'Sedes', cuerpo: `<div data-lista>${pintar()}</div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button><button type="button" class="g-boton" data-nueva-sede><i class="fas fa-plus" aria-hidden="true"></i> Nueva sede</button>`,
  });
  const cfg = { tabla: 'sedes', nuevo: 'Nueva sede', tituloEditar: r => r.nombre, textoBorrar: () => 'Los salones, gastos e ingresos de esta sede quedarán sin sede.',
    campos: [{ n: 'nombre', e: 'Nombre', req: true }, { n: 'ciudad', e: 'Ciudad' }, { n: 'direccion', e: 'Dirección', ancho: true }, { n: 'telefono', e: 'Teléfono' }, { n: 'activa', e: 'Estado', tipo: 'check', texto: 'Activa' }],
    defecto: { ciudad: 'Barranquilla', activa: true } };
  const listo = async () => { const { data } = await supabase.from('sedes').select('*').order('nombre'); S.sedes = data || []; cerrar(); alCambiar?.(); };
  $('[data-nueva-sede]', dlg).addEventListener('click', () => fichaRegistro(cfg, null, listo));
  $$('[data-sede]', dlg).forEach(b => b.addEventListener('click', () => fichaRegistro(cfg, S.sedes.find(s => s.id === b.dataset.sede), listo)));
}

/* ================================================================ DISPONIBILIDAD DOCENTE */
let dispDocente = '';
async function vistaDisponibilidad(main) {
  const docente = S.esAdmin ? (dispDocente || S.docentes.find(d => d.role === 'teacher')?.user_id || S.perfil.user_id) : S.perfil.user_id;
  const [{ data, error }, { data: hs }] = await Promise.all([
    supabase.from('disponibilidad_docente').select('*').eq('docente_id', docente).order('dia').order('hora_inicio'),
    supabase.from('horarios').select('*').eq('docente_id', docente).eq('periodo', S.periodo)]);
  if (error) throw error;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>${S.esAdmin ? 'Disponibilidad docente' : 'Mi disponibilidad'}</h1><p>Franjas en las que ${S.esAdmin ? 'el docente puede' : 'puedes'} dictar clase. Al programar el horario se marca cualquier clase fuera de estas franjas.</p></div>
        <div class="g-herramientas">
          ${S.esAdmin ? `<select data-docente aria-label="Docente">${opciones(S.docentes.map(d => [d.user_id, d.etiqueta]), docente)}</select>` : ''}
          <button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> Agregar franja</button>
        </div>
      </div>
      <div class="g-panel">${data.length ? `<table class="g-tabla"><thead><tr><th>Día</th><th>Desde</th><th>Hasta</th><th class="num">Horas</th><th></th></tr></thead><tbody>${data.map(x => `<tr>
        <td>${DIAS[x.dia - 1]}</td><td class="num">${hhmm(x.hora_inicio)}</td><td class="num">${hhmm(x.hora_fin)}</td><td class="num">${numero((minutos(x.hora_fin) - minutos(x.hora_inicio)) / 60)}</td>
        <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-peligro g-boton-chico" data-quitar="${x.id}">Quitar</button></td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">Total semanal disponible · programadas en ${esc(S.periodo)}: ${numero((hs || []).reduce((s, h) => s + (minutos(h.hora_fin) - minutos(h.hora_inicio)) / 60, 0))} h</td><td class="num">${numero(data.reduce((s, x) => s + (minutos(x.hora_fin) - minutos(x.hora_inicio)) / 60, 0))} h</td><td></td></tr></tfoot></table>`
        : vacio('fa-user-clock', 'Sin franjas registradas: se asume disponibilidad completa.')}</div>
    </section>`;
  $('[data-docente]', main)?.addEventListener('change', e => { dispDocente = e.target.value; vistaDisponibilidad(main); });
  $('[data-nueva]', main).addEventListener('click', () => {
    const { cerrar } = dialogo({
      titulo: 'Agregar franja disponible',
      cuerpo: `<div class="g-rejilla g-rejilla-3">${campo('Día', `<select name="dia">${opciones(DIAS.map((d, i) => [i + 1, d]), 1)}</select>`)}
        ${campo('Desde', '<input name="hora_inicio" type="time" required value="07:00" step="900">')}${campo('Hasta', '<input name="hora_fin" type="time" required value="12:00" step="900">')}</div>`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Agregar</button>`,
      alEnviar: async d => {
        if (d.hora_fin <= d.hora_inicio) throw new Error('La hora final debe ser posterior a la inicial.');
        const { error } = await supabase.from('disponibilidad_docente').insert({ docente_id: docente, dia: Number(d.dia), hora_inicio: d.hora_inicio, hora_fin: d.hora_fin });
        if (error) throw error;
        cerrar(); toast('Franja agregada'); vistaDisponibilidad(main);
      }
    });
  });
  $$('[data-quitar]', main).forEach(b => b.addEventListener('click', async () => {
    const { error } = await supabase.from('disponibilidad_docente').delete().eq('id', b.dataset.quitar);
    if (error) return toast(mensajeError(error), true);
    toast('Franja quitada'); vistaDisponibilidad(main);
  }));
}

export { vistaHorarios, vistaCarga, vistaAdmisiones, vistaSalones, vistaDisponibilidad };
