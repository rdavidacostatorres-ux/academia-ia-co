// AcademIA · Usuarios, perfiles y matrículas
import * as B from './g-base.js';
const { supabase, $, $$, esc, cop, copCorto, numero, hoy, fecha, fechaCorta, fechaHora, mesCorto, sumarDias, periodoActual, hhmm, minutos,
  soloDigitos, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, nulo, S, nombreCurso, nombreDocente, SERIES, colorCurso,
  ETAPAS, COLOR_ETAPA, ORIGENES, TIPOS_ACT, METODOS, descargarCSV, ahoraLocal, aLocal, enlaceWA, nombrePersona, nombreAdmin, nombreSede,
  nombreSalon, chip, pct, recargar, rangoFechas, controlRango, enlazarRango, subirArchivo, abrirArchivo, controlCampo, leerCampos,
  formCampos, fichaRegistro, vistaTabla } = B;

/* ================================================================ utilidades de usuarios */
const ROLES = [['student', 'Estudiante'], ['teacher', 'Docente'], ['admin', 'Administrador']];
const nombreRol = r => ROLES.find(x => x[0] === r)?.[1] || r;
const generarClave = () => {
  const c = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', a = new Uint32Array(10);
  crypto.getRandomValues(a);
  return 'Aca-' + [...a].map(x => c[x % c.length]).join('');
};
async function crearCuenta({ nombres, apellidos, cedula, email, password, role }) {
  const { data, error } = await supabase.functions.invoke('admin-create-user', { body: { nombres, apellidos, cedula, email, password, role, nombre: `${nombres} ${apellidos}`.trim(), sitio: location.href } });
  if (error) {
    let m = error.message;
    try { const j = await error.context.json(); m = j.error || m; } catch { /* sin detalle */ }
    throw new Error(m);
  }
  if (data?.error) throw new Error(data.error);
  ultimoCorreo = data.correo || 'omitido';
  return data.user.id;
}
let ultimoCorreo = 'omitido';
const avisoCorreo = (email) => ultimoCorreo === 'enviado'
  ? `<p class="g-sub" style="margin:10px 0 0;color:var(--ok,#1d7a45)"><i class="fas fa-envelope" aria-hidden="true"></i> Le enviamos un correo de bienvenida a ${esc(email)} con su usuario y su contraseña temporal.</p>`
  : `<p class="g-error" style="margin:10px 0 0">No se pudo enviar el correo de bienvenida. Entrégale los datos de acceso con el botón de copiar.</p>`;
async function matricular(ids, curso, rol = 'student') {
  const filas = ids.map(id => ({ estudiante_id: id, curso_id: Number(curso), role_in_curso: rol }));
  const ok = [], fallos = [];
  for (const f of filas) {
    const { error } = await supabase.from('inscripciones').insert(f);
    if (error && !/duplicate key/i.test(error.message)) fallos.push([f.estudiante_id, mensajeError(error)]); else ok.push(f.estudiante_id);
  }
  return { ok, fallos };
}
const faltanDatos = u => !u.nombres || !u.apellidos || !u.documento_identidad;
async function cargarUsuarios() {
  const [u, i, c] = await Promise.all([
    supabase.from('user_roles').select('user_id, role, nombre, nombres, apellidos, email, documento_identidad, fecha_creacion').order('fecha_creacion', { ascending: false }),
    supabase.from('inscripciones').select('id, estudiante_id, curso_id, role_in_curso, fecha_inscripcion'),
    supabase.from('curso_cupos').select('curso_id, periodo, cupo').eq('periodo', S.periodo)]);
  if (u.error) throw u.error;
  return { usuarios: u.data || [], insc: i.data || [], cupos: c.data || [] };
}
function copiarAccesos(lista) {
  const texto = lista.map(x => `${x.nombre}\nUsuario: ${x.email}\nContraseña temporal: ${x.password}\nAula: ${location.origin}${location.pathname.replace(/[^/]*$/, '')}class.html`).join('\n\n');
  navigator.clipboard.writeText(texto).then(() => toast('Datos de acceso copiados'), () => toast('No se pudo copiar', true));
}

/* ================================================================ USUARIOS Y PERFILES */
const fUsu = { rol: 'student', buscar: '' };
async function vistaUsuarios(main) {
  const { usuarios, insc } = await cargarUsuarios();
  const t = fUsu.buscar.toLowerCase();
  const lista = usuarios.filter(u => (!fUsu.rol || u.role === fUsu.rol) && (!t || [u.nombre, u.nombres, u.apellidos, u.email, u.documento_identidad].join(' ').toLowerCase().includes(t)));
  const cursosDe = id => insc.filter(i => i.estudiante_id === id);
  const cuenta = r => usuarios.filter(u => u.role === r).length;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Usuarios y perfiles</h1><p>Crea las cuentas de estudiantes, docentes y administradores, completa sus datos y matricúlalos en sus cursos. Cada cuenta entra al aula con su correo y una contraseña temporal.</p></div>
        <div class="g-herramientas">
          <button type="button" class="g-boton g-boton-claro" data-importar><i class="fas fa-file-import" aria-hidden="true"></i> Importar estudiantes</button>
          <button type="button" class="g-boton" data-nuevo><i class="fas fa-user-plus" aria-hidden="true"></i> Crear usuario</button>
        </div>
      </div>
      <div class="g-herramientas" style="margin-bottom:14px">
        <div class="g-segmentado" role="group" aria-label="Rol">${[['student', `Estudiantes (${cuenta('student')})`], ['teacher', `Docentes (${cuenta('teacher')})`], ['admin', `Administradores (${cuenta('admin')})`], ['', 'Todos']].map(([v, e]) => `<button type="button" data-rol="${v}" aria-pressed="${fUsu.rol === v}">${e}</button>`).join('')}</div>
        <label class="g-buscar"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-buscar placeholder="Nombre, correo o cédula" value="${esc(fUsu.buscar)}" aria-label="Buscar usuarios"></label>
      </div>
      <div class="g-panel">${lista.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Nombre</th><th>Cédula</th><th>Rol</th><th>Cursos</th><th>Creado</th><th></th></tr></thead>
        <tbody>${lista.map(u => { const cs = cursosDe(u.user_id); return `<tr>
          <td><strong>${esc(nombrePersona(u))}</strong><span class="g-sub">${esc(u.email || '')}</span></td>
          <td class="num">${esc(u.documento_identidad || '—')}${u.role === 'student' && faltanDatos(u) ? '<span class="g-sub g-vence">Faltan datos para matricular</span>' : ''}</td>
          <td>${chip(nombreRol(u.role), u.role === 'admin' ? 'g-chip-emitida' : u.role === 'teacher' ? 'g-chip-pagada' : '')}</td>
          <td>${cs.length ? cs.map(i => `<span class="g-sub" style="display:block">${esc(nombreCurso(i.curso_id))}${i.role_in_curso === 'teacher' ? ' (docente)' : ''}</span>`).join('') : '<span class="g-sub">Sin cursos</span>'}</td>
          <td class="num">${esc(fecha(u.fecha_creacion))}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-abrir="${u.user_id}">Abrir</button></td></tr>`; }).join('')}</tbody></table></div>`
        : vacio('fa-users', fUsu.buscar ? 'Nadie coincide con la búsqueda.' : `Aún no hay ${fUsu.rol ? { student: 'estudiantes', teacher: 'docentes', admin: 'administradores' }[fUsu.rol] : 'usuarios'}. Crea la primera cuenta o importa una lista.`)}</div>
    </section>`;
  const recarga = () => vistaUsuarios(main);
  $$('[data-rol]', main).forEach(b => b.addEventListener('click', () => { fUsu.rol = b.dataset.rol; recarga(); }));
  const b = $('[data-buscar]', main);
  b.addEventListener('input', () => { fUsu.buscar = b.value; clearTimeout(b.t); b.t = setTimeout(async () => { await recarga(); const x = $('[data-buscar]', main); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); });
  $$('[data-nuevo],[data-nuevo2]', main).forEach(x => x.addEventListener('click', () => nuevoUsuario(fUsu.rol || 'student', recarga)));
  $('[data-importar]', main).addEventListener('click', () => importarEstudiantes(usuarios, recarga));
  $$('[data-abrir]', main).forEach(x => x.addEventListener('click', () => fichaUsuario(usuarios.find(u => u.user_id === x.dataset.abrir), insc, recarga)));
}

function nuevoUsuario(rol, alCambiar) {
  const clave = generarClave();
  const { dlg, cerrar, form } = dialogo({
    titulo: 'Crear usuario', ancho: true,
    cuerpo: `<div class="g-rejilla">
      ${campo('Tipo de cuenta', `<select name="role">${opciones(ROLES, rol)}</select>`)}
      ${campo('Correo (será su usuario)', '<input name="email" type="email" required autocomplete="off">')}
      ${campo('Nombres', '<input name="nombres" required autocomplete="off">')}${campo('Apellidos', '<input name="apellidos" data-req-est autocomplete="off">')}
      ${campo('Cédula', '<input name="cedula" inputmode="numeric" data-req-est autocomplete="off"><small data-ayuda-ced>Obligatoria para estudiantes (la usa el certificado)</small>')}
      ${campo('Contraseña temporal', `<div style="display:flex;gap:6px"><input name="password" required minlength="8" value="${clave}" autocomplete="new-password" style="font-family:ui-monospace,monospace"><button type="button" class="g-boton g-boton-claro g-icono" data-otra aria-label="Generar otra"><i class="fas fa-sync-alt"></i></button></div><small>Compártela con la persona; podrá cambiarla después</small>`)}
      <div class="g-ancho" data-cursos-bloque>
        <span class="g-campo"><span data-cursos-titulo>Matricular en</span></span>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px;margin-top:6px">${S.cursos.map(c => `<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="curso" value="${c.id}" style="width:auto;min-height:0"> ${esc(c.nombre)}</label>`).join('') || '<span class="g-sub">Aún no hay cursos creados.</span>'}</div>
      </div>
      <label class="g-ancho" data-ficha style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="ficha" checked style="width:auto;min-height:0"> Crear también su ficha en Talento humano</label>
      ${campo('Valor por hora (COP)', '<input name="valor_hora" type="number" min="0" step="1000" placeholder="Opcional">', '')}
    </div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Crear cuenta</button>`,
    alEnviar: async (d, _a, f) => {
      const cedula = soloDigitos(d.cedula);
      if (d.role === 'student' && (!d.apellidos.trim() || cedula.length < 5 || cedula.length > 11)) throw new Error('Para estudiantes escribe apellidos y una cédula válida (5 a 11 números).');
      const id = await crearCuenta({ nombres: d.nombres.trim(), apellidos: d.apellidos.trim(), cedula, email: d.email.trim().toLowerCase(), password: d.password, role: d.role });
      const cursos = $$('[name=curso]:checked', f).map(x => x.value);
      let fallos = [];
      for (const c of cursos) fallos = fallos.concat((await matricular([id], c, d.role === 'teacher' ? 'teacher' : 'student')).fallos);
      if (d.role === 'teacher' && f.elements.ficha.checked) {
        await supabase.from('personal').insert({ user_id: id, nombres: d.nombres.trim(), apellidos: d.apellidos.trim() || null, documento: cedula || null, email: d.email.trim().toLowerCase(), area: 'docencia', tipo_vinculacion: 'prestacion_servicios', valor_hora: nulo(d.valor_hora) ? Number(d.valor_hora) : null });
      }
      if (d.role === 'teacher') { const { data } = await supabase.from('user_roles').select('user_id, nombre, nombres, apellidos, email, role').eq('user_id', id).maybeSingle(); if (data) { S.equipo.push(data); S.docentes.push({ ...data, etiqueta: nombrePersona(data) }); } }
      cerrar(); alCambiar?.();
      const acceso = { nombre: `${d.nombres} ${d.apellidos}`.trim(), email: d.email.trim().toLowerCase(), password: d.password };
      dialogo({
        titulo: 'Cuenta creada',
        cuerpo: `<p style="margin:0 0 12px"><b>${esc(acceso.nombre)}</b> ya puede entrar al aula${cursos.length ? ` y su matrícula quedó registrada${cursos.length > 1 ? " en " + cursos.length + " cursos" : ""}` : ""}.</p>
          <div class="g-panel" style="background:var(--fondo);font-family:ui-monospace,monospace">Usuario: ${esc(acceso.email)}<br>Contraseña temporal: ${esc(acceso.password)}</div>
          ${avisoCorreo(acceso.email)}
          ${fallos.length ? `<p class="g-error">${esc(fallos.map(x => x[1]).join(' · '))}</p>` : ''}
          <p class="g-sub" style="margin-top:10px">Al entrar por primera vez, el aula le pedirá crear su propia contraseña. Esta contraseña temporal no se vuelve a mostrar. Si se pierde, usa “Enviar enlace para cambiar contraseña” en su ficha.</p>`,
        pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button><button type="button" class="g-boton" data-copiar><i class="far fa-copy" aria-hidden="true"></i> Copiar datos de acceso</button>`,
      }).dlg.querySelector('[data-copiar]').addEventListener('click', () => copiarAccesos([acceso]));
    }
  });
  const ajustar = () => {
    const r = form.elements.role.value;
    $$('[data-req-est]', dlg).forEach(i => i.required = r === 'student');
    $('[data-ayuda-ced]', dlg).textContent = r === 'student' ? 'Obligatoria para estudiantes (la usa el certificado)' : 'Opcional';
    $('[data-cursos-titulo]', dlg).textContent = r === 'teacher' ? 'Docente de los cursos' : r === 'admin' ? 'Cursos (opcional)' : 'Matricular en';
    $('[data-ficha]', dlg).hidden = r !== 'teacher';
    form.elements.valor_hora.closest('.g-campo').hidden = r !== 'teacher';
    $('[data-cursos-bloque]', dlg).hidden = r === 'admin';
  };
  form.elements.role.addEventListener('change', ajustar); ajustar();
  $('[data-otra]', dlg).addEventListener('click', () => { form.elements.password.value = generarClave(); });
}

function fichaUsuario(u, insc, alCambiar) {
  const propios = insc.filter(i => i.estudiante_id === u.user_id);
  const disponibles = S.cursos.filter(c => !propios.some(i => String(i.curso_id) === String(c.id)));
  const yo = u.user_id === S.perfil.user_id;
  const { dlg, cerrar, form } = dialogo({
    titulo: nombrePersona(u) || u.email, ancho: true,
    cuerpo: `<div class="g-rejilla">
      ${campo('Nombres', `<input name="nombres" value="${esc(u.nombres || u.nombre || '')}" required>`)}${campo('Apellidos', `<input name="apellidos" value="${esc(u.apellidos)}">`)}
      ${campo('Cédula', `<input name="cedula" inputmode="numeric" value="${esc(u.documento_identidad)}">`)}
      ${campo('Tipo de cuenta', `<select name="role" ${yo ? 'disabled' : ''}>${opciones(ROLES, u.role)}</select>${yo ? '<small>No puedes cambiar tu propio rol</small>' : ''}`)}
      ${campo('Correo', `<input value="${esc(u.email)}" readonly>`, 'g-ancho')}
    </div>
    <div class="g-separador">
      <div class="g-panel-cab"><h3>Cursos</h3></div>
      ${propios.length ? `<table class="g-tabla"><tbody>${propios.map(i => `<tr><td>${esc(nombreCurso(i.curso_id))}</td><td>${i.role_in_curso === 'teacher' ? 'Docente' : 'Estudiante'}</td><td class="num">Desde ${esc(fecha(i.fecha_inscripcion))}</td>
        <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-peligro g-boton-chico" data-retirar="${i.id}">Retirar</button></td></tr>`).join('')}</tbody></table>` : '<p class="g-sub" style="margin:0">Sin cursos.</p>'}
      ${disponibles.length ? `<div style="display:flex;gap:8px;margin-top:12px"><select data-curso aria-label="Curso">${opciones(disponibles.map(c => [c.id, c.nombre]), '', 'Elegir curso')}</select>
        <button type="button" class="g-boton g-boton-claro" data-matricular>${u.role === 'teacher' ? 'Asignar como docente' : 'Matricular'}</button></div>` : ''}
    </div>`,
    pie: `<button type="button" class="g-boton g-boton-claro g-izq" data-clave><i class="fas fa-key" aria-hidden="true"></i> Enviar enlace para cambiar contraseña</button>
      ${u.role === 'student' ? `<a class="g-boton g-boton-claro" href="#cobranza">Plan de pagos</a>` : ''}
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button><button type="submit" class="g-boton">Guardar datos</button>`,
    alEnviar: async d => {
      const ced = soloDigitos(d.cedula);
      if (ced && (ced.length < 5 || ced.length > 11)) throw new Error('La cédula debe tener entre 5 y 11 números.');
      if (ced && d.nombres.trim() && d.apellidos.trim()) {
        const { error } = await supabase.rpc('guardar_datos_matricula', { p_usuario: u.user_id, p_nombres: d.nombres, p_apellidos: d.apellidos, p_cedula: ced });
        if (error) throw error;
      } else {
        const { error } = await supabase.from('user_roles').update({ nombres: d.nombres.trim(), apellidos: nulo(d.apellidos.trim()), nombre: `${d.nombres} ${d.apellidos}`.trim(), documento_identidad: ced || null }).eq('user_id', u.user_id);
        if (error) throw error;
      }
      if (!yo && d.role && d.role !== u.role) {
        if (!await confirmar('Cambiar tipo de cuenta', `${esc(nombrePersona(u))} pasará de <b>${esc(nombreRol(u.role))}</b> a <b>${esc(nombreRol(d.role))}</b>${d.role === 'admin' ? ' y tendrá acceso a todo el sistema, incluidas finanzas' : ''}.`, 'Cambiar', d.role === 'admin')) return;
        const { error } = await supabase.from('user_roles').update({ role: d.role }).eq('user_id', u.user_id);
        if (error) throw error;
      }
      cerrar(); toast('Datos guardados'); alCambiar?.();
    }
  });
  $('[data-matricular]', dlg)?.addEventListener('click', async () => {
    const c = $('[data-curso]', dlg).value;
    if (!c) return $('[data-curso]', dlg).focus();
    const { fallos } = await matricular([u.user_id], c, u.role === 'teacher' ? 'teacher' : 'student');
    if (fallos.length) return form.mostrarError(fallos[0][1]);
    cerrar(); toast(u.role === 'teacher' ? 'Docente asignado al curso' : 'Matrícula registrada'); alCambiar?.();
  });
  $$('[data-retirar]', dlg).forEach(b => b.addEventListener('click', async () => {
    if (!await confirmar('Retirar del curso', 'La persona dejará de ver el curso en el aula. Sus entregas y notas se conservan.', 'Retirar')) return;
    const { error } = await supabase.from('inscripciones').delete().eq('id', b.dataset.retirar);
    if (error) return toast(mensajeError(error), true);
    cerrar(); toast('Retirado del curso'); alCambiar?.();
  }));
  $('[data-clave]', dlg).addEventListener('click', async () => {
    if (!u.email) return;
    const destino = location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html#login';
    const { error } = await supabase.auth.resetPasswordForEmail(u.email, { redirectTo: destino });
    if (error) return toast(mensajeError(error), true);
    toast(`Enlace enviado a ${u.email}`);
  });
}

/* Importar estudiantes desde CSV o Excel guardado como CSV */
function importarEstudiantes(usuarios, alCambiar) {
  let filas = [];
  const { dlg, cerrar, form } = dialogo({
    titulo: 'Importar estudiantes', ancho: true,
    cuerpo: `<p style="margin:0 0 12px">Sube un archivo CSV (en Excel: Archivo → Guardar como → CSV) con las columnas <b>nombres, apellidos, cedula, correo</b>. Se crea la cuenta de cada uno con una contraseña temporal y, si eliges un curso, quedan matriculados.</p>
      <div class="g-rejilla">${campo('Archivo', '<input type="file" name="archivo" accept=".csv,text/csv" required>')}
        ${campo('Matricular en', `<select name="curso">${opciones(S.cursos.map(c => [c.id, c.nombre]), '', 'No matricular todavía')}</select>`)}</div>
      <div data-previa style="margin-top:14px"></div>`,
    pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton" data-crear disabled>Crear cuentas</button>`,
    alEnviar: async d => {
      const validas = filas.filter(f => !f.problema);
      const accesos = [], errores = [];
      const btn = $('[data-crear]', dlg);
      for (const [n, f] of validas.entries()) {
        btn.textContent = `Creando ${n + 1} de ${validas.length}…`;
        try {
          const password = generarClave();
          const id = await crearCuenta({ ...f, password, role: 'student' });
          if (d.curso) { const r = await matricular([id], d.curso); if (r.fallos.length) errores.push(`${f.email}: ${r.fallos[0][1]}`); }
          accesos.push({ nombre: `${f.nombres} ${f.apellidos}`, email: f.email, password, correo: ultimoCorreo });
        } catch (e) { errores.push(`${f.email}: ${mensajeError(e)}`); }
      }
      cerrar(); alCambiar?.();
      const res = dialogo({
        titulo: `${accesos.length} ${accesos.length === 1 ? 'cuenta creada' : 'cuentas creadas'}`,
        cuerpo: `${accesos.length ? `<p style="margin:0 0 10px">${accesos.filter(a => a.correo === 'enviado').length} de ${accesos.length} recibieron el correo de bienvenida con su usuario y contraseña temporal. Descarga o copia los datos de acceso como respaldo; las contraseñas no se vuelven a mostrar.</p>` : ''}
          ${errores.length ? `<div class="g-error" style="white-space:pre-wrap">${esc(errores.join('\n'))}</div>` : ''}`,
        pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cerrar</button>${accesos.length ? `<button type="button" class="g-boton g-boton-claro" data-copiar>Copiar</button><button type="button" class="g-boton" data-bajar><i class="fas fa-download" aria-hidden="true"></i> Descargar accesos</button>` : ''}`,
      });
      res.dlg.querySelector('[data-copiar]')?.addEventListener('click', () => copiarAccesos(accesos));
      res.dlg.querySelector('[data-bajar]')?.addEventListener('click', () => descargarCSV(`accesos_estudiantes_${hoy()}.csv`, [['Nombre', 'Usuario', 'Contraseña temporal']].concat(accesos.map(a => [a.nombre, a.email, a.password]))));
    }
  });
  form.elements.archivo.addEventListener('change', async e => {
    const a = e.target.files[0]; if (!a) return;
    try {
      filas = leerListaEstudiantes(await a.text(), usuarios);
      const validas = filas.filter(f => !f.problema).length;
      $('[data-previa]', dlg).innerHTML = `<p style="margin:0 0 8px"><b>${validas}</b> listos para crear${filas.length - validas ? ` · <span class="g-vence">${filas.length - validas} con problemas (se omiten)</span>` : ''}</p>
        <div class="g-tabla-envoltura" style="max-height:300px;overflow:auto"><table class="g-tabla"><thead><tr><th>Nombres</th><th>Apellidos</th><th>Cédula</th><th>Correo</th><th></th></tr></thead>
        <tbody>${filas.map(f => `<tr><td>${esc(f.nombres)}</td><td>${esc(f.apellidos)}</td><td class="num">${esc(f.cedula)}</td><td>${esc(f.email)}</td><td>${f.problema ? `<span class="g-vence">${esc(f.problema)}</span>` : '<i class="fas fa-check" style="color:var(--ok)"></i>'}</td></tr>`).join('')}</tbody></table></div>`;
      $('[data-crear]', dlg).disabled = !validas;
      $('[data-crear]', dlg).textContent = `Crear ${validas} ${validas === 1 ? 'cuenta' : 'cuentas'}`;
    } catch (err) { $('[data-previa]', dlg).innerHTML = `<p class="g-error">${esc(mensajeError(err))}</p>`; }
  });
}
function leerListaEstudiantes(texto, usuarios) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (lineas.length < 2) throw new Error('El archivo no tiene filas.');
  const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ';' : (lineas[0].includes('\t') ? '\t' : ',');
  const partir = l => { const o = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(cur); cur = ''; } else cur += ch; } o.push(cur); return o.map(x => x.trim()); };
  const cab = partir(lineas[0]).map(h => h.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const idx = (...k) => cab.findIndex(h => k.some(x => h.includes(x)));
  const iN = idx('nombre'), iA = idx('apellido'), iC = idx('cedula', 'documento', 'identificacion', 'cc'), iE = idx('correo', 'email', 'mail');
  if (iN < 0 || iA < 0 || iC < 0 || iE < 0) throw new Error('Faltan columnas: el archivo debe tener nombres, apellidos, cedula y correo.');
  const cedulas = new Set(usuarios.map(u => u.documento_identidad).filter(Boolean)), correos = new Set(usuarios.map(u => (u.email || '').toLowerCase()));
  const vistasC = new Set(), vistasE = new Set();
  return lineas.slice(1).map(partir).map(c => {
    const f = { nombres: c[iN] || '', apellidos: c[iA] || '', cedula: soloDigitos(c[iC]), email: (c[iE] || '').toLowerCase() };
    f.problema = !f.nombres || !f.apellidos ? 'Falta nombre o apellido'
      : f.cedula.length < 5 || f.cedula.length > 11 ? 'Cédula inválida'
      : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email) ? 'Correo inválido'
      : cedulas.has(f.cedula) || vistasC.has(f.cedula) ? 'Cédula ya registrada'
      : correos.has(f.email) || vistasE.has(f.email) ? 'Correo ya registrado' : '';
    vistasC.add(f.cedula); vistasE.add(f.email);
    return f;
  });
}

/* ================================================================ MATRÍCULAS POR CURSO */
let cursoMat = '';
async function vistaMatriculas(main) {
  const { usuarios, insc, cupos } = await cargarUsuarios();
  cursoMat ||= String(S.cursos[0]?.id || '');
  const persona = id => usuarios.find(u => u.user_id === id) || {};
  const del = insc.filter(i => String(i.curso_id) === cursoMat);
  const est = del.filter(i => i.role_in_curso === 'student'), docs = del.filter(i => i.role_in_curso === 'teacher');
  const cupo = cupos.find(c => String(c.curso_id) === cursoMat)?.cupo;
  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Matrículas</h1><p>Elige un curso para ver quiénes están inscritos, matricular a varios estudiantes a la vez y asignar sus docentes.</p></div>
        <div class="g-herramientas">
          <select data-curso aria-label="Curso" style="min-width:280px">${opciones(S.cursos.map(c => [c.id, c.nombre]), cursoMat, S.cursos.length ? undefined : 'No hay cursos')}</select>
          ${S.cursos.length ? `<button type="button" class="g-boton g-boton-claro" data-docente><i class="fas fa-chalkboard-teacher" aria-hidden="true"></i> Asignar docente</button>
          <button type="button" class="g-boton" data-matricular><i class="fas fa-user-graduate" aria-hidden="true"></i> Matricular estudiantes</button>` : ''}
        </div>
      </div>
      ${!S.cursos.length ? `<div class="g-panel">${vacio('fa-book', 'Primero crea un curso en el aula (botón “Crear curso”).', '<a class="g-boton g-boton-claro g-boton-chico" href="class.html">Ir al aula</a>')}</div>` : `
      <div class="g-titular" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div><span>Estudiantes</span><strong class="g-cifra num">${est.length}${cupo ? ` <small>de ${cupo}</small>` : ''}</strong>${cupo ? `<small>${Math.max(cupo - est.length, 0)} cupos libres · periodo ${esc(S.periodo)}</small>` : '<small><a href="#admisiones">Definir cupo</a></small>'}</div>
        <div><span>Docentes</span><strong class="g-cifra num">${docs.length}</strong><small>${esc(docs.map(i => nombrePersona(persona(i.estudiante_id))).join(', ') || 'Sin docente asignado')}</small></div>
        <div><span>Matriculados este mes</span><strong class="g-cifra num">${est.filter(i => (i.fecha_inscripcion || '').slice(0, 7) === hoy().slice(0, 7)).length}</strong></div>
      </div>
      <div class="g-panel">${del.length ? `<div class="g-tabla-envoltura"><table class="g-tabla">
        <thead><tr><th>Nombre</th><th>Cédula</th><th>Rol en el curso</th><th>Desde</th><th></th></tr></thead>
        <tbody>${[...docs, ...est].map(i => { const p = persona(i.estudiante_id); return `<tr><td><strong>${esc(nombrePersona(p))}</strong><span class="g-sub">${esc(p.email || '')}</span></td>
          <td class="num">${esc(p.documento_identidad || '—')}</td><td>${i.role_in_curso === 'teacher' ? chip('Docente', 'g-chip-pagada') : 'Estudiante'}</td><td class="num">${esc(fecha(i.fecha_inscripcion))}</td>
          <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-peligro g-boton-chico" data-retirar="${i.id}">Retirar</button></td></tr>`; }).join('')}</tbody></table></div>`
        : vacio('fa-user-graduate', 'Nadie inscrito en este curso todavía.')}</div>`}
    </section>`;
  const recarga = () => vistaMatriculas(main);
  $('[data-curso]', main)?.addEventListener('change', e => { cursoMat = e.target.value; recarga(); });
  $$('[data-retirar]', main).forEach(b => b.addEventListener('click', async () => {
    if (!await confirmar('Retirar del curso', 'La persona dejará de ver el curso en el aula. Sus entregas y notas se conservan.', 'Retirar')) return;
    const { error } = await supabase.from('inscripciones').delete().eq('id', b.dataset.retirar);
    if (error) return toast(mensajeError(error), true);
    toast('Retirado del curso'); recarga();
  }));
  const elegir = rol => {
    const ya = new Set(del.map(i => i.estudiante_id));
    const cand = usuarios.filter(u => (rol === 'student' ? u.role === 'student' : ['teacher', 'admin'].includes(u.role)) && !ya.has(u.user_id));
    const { dlg, cerrar } = dialogo({
      titulo: rol === 'student' ? `Matricular en ${nombreCurso(cursoMat)}` : `Docente de ${nombreCurso(cursoMat)}`, ancho: true,
      cuerpo: `${cand.length ? `<label class="g-buscar" style="display:block;margin-bottom:10px"><i class="fas fa-search" aria-hidden="true"></i><input type="search" data-filtrar placeholder="Buscar por nombre, correo o cédula" aria-label="Buscar"></label>
        <div style="max-height:360px;overflow:auto;border:1px solid var(--linea);border-radius:8px">${cand.map(u => `<label data-fila="${esc([nombrePersona(u), u.email, u.documento_identidad].join(' ').toLowerCase())}" style="display:flex;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid #f0ecec;${rol === 'student' && faltanDatos(u) ? 'opacity:.55' : ''}">
          <input type="checkbox" name="u" value="${u.user_id}" style="width:auto;min-height:0" ${rol === 'student' && faltanDatos(u) ? 'disabled' : ''}>
          <span><strong>${esc(nombrePersona(u))}</strong> <span class="g-sub" style="display:inline">${esc(u.email || '')}${u.documento_identidad ? ' · CC ' + esc(u.documento_identidad) : ''}</span>${rol === 'student' && faltanDatos(u) ? '<span class="g-sub g-vence">Completa nombres, apellidos y cédula en su ficha</span>' : ''}</span></label>`).join('')}</div>`
        : vacio('fa-users', rol === 'student' ? 'No hay estudiantes sin matricular en este curso. Crea las cuentas en Usuarios.' : 'No hay docentes disponibles. Créalos en Usuarios.', '<a class="g-boton g-boton-claro g-boton-chico" href="#usuarios">Ir a Usuarios</a>')}`,
      pie: `<button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button>${cand.length ? `<button type="submit" class="g-boton">${rol === 'student' ? 'Matricular seleccionados' : 'Asignar'}</button>` : ''}`,
      alEnviar: async (_d, _a, f) => {
        const ids = $$('[name=u]:checked', f).map(x => x.value);
        if (!ids.length) throw new Error('Selecciona al menos una persona.');
        const { ok, fallos } = await matricular(ids, cursoMat, rol);
        if (fallos.length && !ok.length) throw new Error(fallos[0][1]);
        cerrar(); toast(`${ok.length} ${rol === 'student' ? (ok.length === 1 ? 'estudiante matriculado' : 'estudiantes matriculados') : 'docente(s) asignado(s)'}${fallos.length ? ` · ${fallos.length} con error` : ''}`); recarga();
      }
    });
    $('[data-filtrar]', dlg)?.addEventListener('input', e => { const t = e.target.value.toLowerCase(); $$('[data-fila]', dlg).forEach(l => { l.style.display = l.dataset.fila.includes(t) ? 'flex' : 'none'; }); });
  };
  $('[data-matricular]', main)?.addEventListener('click', () => elegir('student'));
  $('[data-docente]', main)?.addEventListener('click', () => elegir('teacher'));
}

export { vistaUsuarios, vistaMatriculas };
