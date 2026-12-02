// AcademIA · Ruta de aprendizaje: experiencia simple para estudiantes y docentes.
// Inicio del estudiante, presentación del curso con "Tu progreso", módulos en una sola
// pantalla (video → material de apoyo → complementario → actividad → foro → evaluación),
// evaluaciones de una pregunta a la vez y un editor de módulos para el docente.
// Lee el estado del aula a través de window.__aula (definido en class.js).
import { supabase } from './supabase-client.js';

const A = () => window.__aula;
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const toast = (m, t = 'success') => (A()?.toast ? A().toast(m, t) : console.log(m));
const mismo = (a, b) => String(a ?? '') === String(b ?? '');
const fechaCorta = f => new Date(f).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

let moduloActivo = null;       // id del módulo abierto ('' = contenido general)
let cursoDelModulo = null;
let vistaEstudiante = false;   // vista previa del docente
let ultimoRegistro = '';

/* ------------------------------------------------------------ modelo de datos */
function modulosDe(curso) {
  const a = A();
  const lista = a.modulos.filter(m => mismo(m.curso_id, curso.id)).sort((x, y) => Number(x.orden) - Number(y.orden));
  const tieneGeneral = [...a.guias, ...a.capsulas, ...a.tests, ...a.tareas]
    .some(i => mismo(i.curso_id, curso.id) && !i.modulo_id && (i.estado === undefined || i.estado !== 'archivado'));
  if (tieneGeneral || !lista.length) lista.push({ id: '', titulo: lista.length ? 'Contenido general' : 'Contenido del curso', esGeneral: true, curso_id: curso.id });
  return lista;
}

function pasosDe(curso, modulo, { staff = false } = {}) {
  const a = A();
  const de = i => mismo(i.curso_id, curso.id) && mismo(i.modulo_id || '', modulo.id || '');
  const ord = (x, y) => Number(x.orden || 0) - Number(y.orden || 0) || String(x.titulo).localeCompare(String(y.titulo));
  return {
    videos: a.capsulas.filter(c => de(c) && c.tipo === 'video').sort(ord),
    apoyo: a.guias.filter(de).sort(ord),
    complementario: a.capsulas.filter(c => de(c) && c.tipo !== 'video').sort(ord),
    tareas: a.tareas.filter(de).sort(ord),
    tests: a.tests.filter(t => de(t) && (staff ? t.estado !== 'archivado' : t.estado === 'publicado')).sort(ord),
  };
}

const intentoDe = test => A().testIntentos.find(i => mismo(i.test_id, test.id) && mismo(i.estudiante_id, A().usuarioId));
const entregaDe = tarea => (A().entregas || []).find(e => mismo(e.tarea_id, tarea.id) && mismo(e.estudiante_id, A().usuarioId));

function estadoTest(test) {
  const intento = intentoDe(test);
  if (intento) {
    if (A().aprueba(intento, test)) return { clave: 'ok', texto: 'Aprobada', intento };
    if (intento.estado === 'corregido') return { clave: 'no', texto: 'No aprobada', intento };
    return { clave: 'espera', texto: 'Enviada · en revisión', intento };
  }
  if (test.fecha_limite && new Date(test.fecha_limite) < new Date()) return { clave: 'vencida', texto: 'Plazo vencido' };
  return { clave: 'disponible', texto: 'Disponible' };
}

function avanceModulo(curso, modulo) {
  const p = pasosDe(curso, modulo);
  const hechos = [
    ...p.videos.map(c => A().completado('capsula', c.id)),
    ...p.apoyo.map(g => A().completado('guia', g.id)),
    ...p.complementario.map(c => A().completado('capsula', c.id)),
    ...p.tareas.map(t => !!entregaDe(t)),
    ...p.tests.map(t => estadoTest(t).clave === 'ok'),
  ];
  const total = hechos.length;
  const hecho = hechos.filter(Boolean).length;
  return { total, hecho, completo: total > 0 && hecho === total, pct: total ? Math.round(hecho / total * 100) : 0 };
}

function estadosModulos(curso) {
  const mods = modulosDe(curso);
  let previoIncompleto = false;
  return mods.map(m => {
    const av = avanceModulo(curso, m);
    const bloqueado = !!curso.modulos_secuenciales && !m.esGeneral && previoIncompleto && !vistaEstudiante;
    if (!m.esGeneral && av.total > 0 && !av.completo) previoIncompleto = true;
    const estado = bloqueado ? 'bloqueado' : av.completo ? 'completado' : av.total === 0 ? 'vacio' : av.hecho > 0 ? 'en-curso' : 'pendiente';
    return { modulo: m, ...av, bloqueado, estado };
  });
}

function moduloSugerido(curso, estados) {
  const acceso = A().accesos.find(x => mismo(x.curso_id, curso.id));
  const ultimo = acceso && estados.find(e => mismo(e.modulo.id, acceso.ultimo_modulo_id) && !e.bloqueado);
  if (ultimo && !ultimo.completo) return ultimo;
  return estados.find(e => !e.bloqueado && !e.completo && e.total > 0) || ultimo || estados.find(e => !e.bloqueado) || estados[0];
}

const ICONO_ESTADO = {
  completado: '<i class="fas fa-circle-check" aria-hidden="true"></i>',
  'en-curso': '<i class="fas fa-circle-play" aria-hidden="true"></i>',
  pendiente: '<i class="far fa-circle" aria-hidden="true"></i>',
  vacio: '<i class="far fa-circle" aria-hidden="true"></i>',
  bloqueado: '<i class="fas fa-lock" aria-hidden="true"></i>',
};
const TEXTO_ESTADO = { completado: 'Completado', 'en-curso': 'En curso', pendiente: 'Por iniciar', vacio: 'Sin contenido aún', bloqueado: 'Bloqueado' };

function minutosCurso(curso) {
  return A().capsulas.filter(c => mismo(c.curso_id, curso.id)).reduce((t, c) => t + (parseFloat(c.duracion) || 0), 0);
}
// Convierte líneas "- texto" / "1. texto" en lista; si no hay viñetas usa el markdown del aula
function textoLista(texto) {
  const lineas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const vin = /^([-*•]|\d+[.)])\s+/;
  if (lineas.length && lineas.every(l => vin.test(l))) return `<ul>${lineas.map(l => `<li>${esc(l.replace(vin, ''))}</li>`).join('')}</ul>`;
  return A().markdown(texto);
}
/* ------------------------------------------------------------ portadas */
// Cada curso tiene portada: la imagen que suba el docente o, si no hay, el logo de AcademIA.
const logoUrl = () => document.querySelector('.logo-img-small')?.src || document.querySelector('link[rel="icon"]')?.href || 'logo-final.png';
function portada(curso) {
  return `<div class="portada">
    <div class="portada-logo" aria-hidden="true"><img src="${esc(logoUrl())}" alt=""><span class="portada-marca"><strong>AcademIA</strong> Aula</span></div>
    ${curso.imagen_url ? `<img class="portada-img" data-portada="${esc(curso.imagen_url)}" alt="">` : ''}
  </div>`;
}
function cambiarPortada(id) {
  const curso = A().cursos.find(c => mismo(c.id, id));
  if (curso) abrirAjustes(curso);
}

const horasTexto = min => `${min ? (min / 60).toFixed(min % 60 === 0 ? 0 : 1).replace('.', ',') : 0} h`;

/* ======================================================= MÓDULO (estudiante) */
async function renderModulos(contenedor) {
  const a = A();
  const curso = a.cursoActual;
  if (!curso || !contenedor) return;
  if (!mismo(cursoDelModulo, curso.id)) { moduloActivo = null; cursoDelModulo = curso.id; }
  const estados = estadosModulos(curso);
  let actual = estados.find(e => moduloActivo !== null && mismo(e.modulo.id, moduloActivo));
  if (!actual) actual = moduloSugerido(curso, estados);
  moduloActivo = actual.modulo.id;
  const idx = estados.indexOf(actual);
  const numerados = estados.filter(e => !e.modulo.esGeneral);
  const numero = e => e.modulo.esGeneral ? '' : `Módulo ${numerados.indexOf(e) + 1}`;
  const resumen = a.resumen(curso);
  // Actividades y evaluaciones de todo el curso, para mostrarlas arriba
  const tareasTodas = [], testsTodos = [];
  estados.forEach(e => {
    const p = pasosDe(curso, e.modulo);
    p.tareas.forEach(t => tareasTodas.push({ t, e, hecho: !!entregaDe(t) }));
    p.tests.forEach(t => testsTodos.push({ t, e, st: estadoTest(t) }));
  });
  const pendientes = [
    ...testsTodos.filter(x => ['disponible', 'no'].includes(x.st.clave)).map(x => ({ tipo: 'evaluacion', icono: 'fa-clipboard-check', etiqueta: x.st.clave === 'no' ? 'Evaluación por repasar' : 'Evaluación', titulo: x.t.titulo, fecha: x.t.fecha_limite, e: x.e })),
    ...tareasTodas.filter(x => !x.hecho).map(x => ({ tipo: 'tarea', icono: 'fa-pen-to-square', etiqueta: 'Actividad', titulo: x.t.titulo, fecha: x.t.fecha_limite, e: x.e })),
  ].sort((x, y) => String(x.fecha || '9').localeCompare(String(y.fecha || '9')));
  const vencida = f => f && new Date(f) < new Date();

  contenedor.classList.add('ruta-activa');
  contenedor.innerHTML = `
    ${vistaEstudiante ? `<div class="ruta-aviso-preview"><i class="fas fa-eye" aria-hidden="true"></i> Estás viendo el curso como lo ve un estudiante. Los botones de avance están desactivados.
      <button type="button" class="ruta-btn-sec" data-accion="salir-preview">Volver al editor</button></div>` : ''}
    <div class="ruta">
      <nav class="ruta-indice" aria-label="Avance y módulos del curso">
        <div class="ruta-cabecera-avance">
          <div class="ruta-indice-avance">
            <span>Tu avance en el curso</span>
            ${a.barra(resumen.porcentaje)}
          </div>
          <ul class="ruta-cifras-curso">
            <li><i class="fas fa-layer-group" aria-hidden="true"></i><strong>${estados.filter(e => e.completo).length}/${estados.filter(e => e.total).length}</strong><span>módulos</span></li>
            ${tareasTodas.length ? `<li class="${tareasTodas.some(x => !x.hecho) ? 'is-pendiente' : 'is-ok'}"><i class="fas fa-pen-to-square" aria-hidden="true"></i><strong>${tareasTodas.filter(x => x.hecho).length}/${tareasTodas.length}</strong><span>actividades entregadas</span></li>` : ''}
            ${testsTodos.length ? `<li class="${testsTodos.some(x => x.st.clave !== 'ok') ? 'is-pendiente' : 'is-ok'}"><i class="fas fa-clipboard-check" aria-hidden="true"></i><strong>${testsTodos.filter(x => x.st.clave === 'ok').length}/${testsTodos.length}</strong><span>evaluaciones aprobadas</span></li>` : ''}
          </ul>
        </div>
        ${pendientes.length ? `<div class="ruta-pendientes">
          <h4>Pendiente por hacer</h4>
          <ul>${pendientes.slice(0, 4).map(p => `
            <li><button type="button" class="ruta-pendiente ${vencida(p.fecha) ? 'is-vencida' : ''}" data-ir-modulo="${esc(p.e.modulo.id)}" data-ir-paso="${p.tipo}" ${p.e.bloqueado ? 'aria-disabled="true"' : ''}>
              <i class="fas ${p.icono}" aria-hidden="true"></i>
              <span><small>${esc(p.etiqueta)} · ${esc(numero(p.e) || p.e.modulo.titulo)}</small><strong>${esc(p.titulo)}</strong>
              ${p.fecha ? `<em>${vencida(p.fecha) ? 'Venció' : 'Hasta'} ${esc(fechaCorta(p.fecha))}</em>` : ''}</span>
              <i class="fas fa-arrow-right ruta-pendiente-ir" aria-hidden="true"></i>
            </button></li>`).join('')}</ul>
          ${pendientes.length > 4 ? `<p class="ruta-paso-ayuda">y ${pendientes.length - 4} más en los módulos.</p>` : ''}
        </div>` : (tareasTodas.length || testsTodos.length ? '<p class="ruta-al-dia"><i class="fas fa-circle-check" aria-hidden="true"></i> Estás al día con tus actividades y evaluaciones.</p>' : '')}
        <ol>
          ${estados.map(e => `
            <li>
              <button type="button" class="ruta-indice-item is-${e.estado} ${e === actual ? 'is-actual' : ''}" data-modulo="${esc(e.modulo.id)}"
                ${e.bloqueado ? 'aria-disabled="true"' : ''} ${e === actual ? 'aria-current="step"' : ''}>
                <span class="ruta-indice-icono">${ICONO_ESTADO[e.estado]}</span>
                <span class="ruta-indice-texto">
                  ${numero(e) ? `<small>${numero(e)}</small>` : ''}
                  <strong>${esc(e.modulo.titulo)}</strong>
                  <em>${e.bloqueado ? 'Completa el módulo anterior' : e.total ? `${e.hecho} de ${e.total} pasos · ${TEXTO_ESTADO[e.estado]}` : TEXTO_ESTADO.vacio}</em>
                </span>
              </button>
            </li>`).join('')}
        </ol>
      </nav>
      <article class="ruta-modulo" aria-labelledby="ruta-modulo-titulo">
        <header class="ruta-modulo-cabecera">
          <span class="ruta-modulo-num">${numero(actual) ? `${numero(actual)} de ${numerados.length}` : 'Material del curso'}</span>
          <h3 id="ruta-modulo-titulo">${esc(actual.modulo.titulo)}</h3>
          ${actual.modulo.descripcion ? `<p>${esc(actual.modulo.descripcion)}</p>` : ''}
          ${actual.total ? `<div class="ruta-modulo-avance"><span class="ruta-chip is-${actual.estado}">${ICONO_ESTADO[actual.estado]} ${TEXTO_ESTADO[actual.estado]}</span><span>${actual.hecho} de ${actual.total} pasos completados</span></div>` : ''}
        </header>
        ${actual.bloqueado ? pasoBloqueado(estados, idx, numero) : await pasosHTML(curso, actual)}
        <footer class="ruta-modulo-pie">
          ${idx > 0 ? `<button type="button" class="ruta-btn-sec" data-modulo="${esc(estados[idx - 1].modulo.id)}"><i class="fas fa-arrow-left" aria-hidden="true"></i> Módulo anterior</button>` : '<span></span>'}
          ${idx < estados.length - 1 ? (estados[idx + 1].bloqueado
            ? `<span class="ruta-pie-nota"><i class="fas fa-lock" aria-hidden="true"></i> Completa este módulo para continuar</span>`
            : `<button type="button" class="ruta-btn" data-modulo="${esc(estados[idx + 1].modulo.id)}">Siguiente módulo <i class="fas fa-arrow-right" aria-hidden="true"></i></button>`)
            : (resumen.certificadoDisponible ? `<button type="button" class="ruta-btn" data-accion="certificado"><i class="fas fa-certificate" aria-hidden="true"></i> Ver mi certificado</button>` : '<span></span>')}
        </footer>
      </article>
    </div>`;

  contenedor.querySelectorAll('[data-modulo]').forEach(b => b.addEventListener('click', () => {
    const e = estados.find(x => mismo(x.modulo.id, b.dataset.modulo));
    if (!e || e.bloqueado) return toast('Completa el módulo anterior para desbloquear este.', 'info');
    moduloActivo = e.modulo.id;
    renderModulos(contenedor).then(() => $('#ruta-modulo-titulo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }));
  contenedor.querySelectorAll('[data-ir-modulo]').forEach(b => b.addEventListener('click', async () => {
    const e = estados.find(x => mismo(x.modulo.id, b.dataset.irModulo));
    if (!e || e.bloqueado) return toast('Completa el módulo anterior para desbloquear este.', 'info');
    moduloActivo = e.modulo.id;
    await renderModulos(contenedor);
    const paso = contenedor.querySelector(`.ruta-paso[data-paso="${b.dataset.irPaso}"]`);
    paso?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    paso?.classList.add('is-resaltado'); setTimeout(() => paso?.classList.remove('is-resaltado'), 1800);
  }));
  contenedor.querySelector('[data-accion="salir-preview"]')?.addEventListener('click', () => { vistaEstudiante = false; repintarContenido(); });
  contenedor.querySelector('[data-accion="certificado"]')?.addEventListener('click', () => window.activarPestanaCurso('certificado'));
  enlazarPasos(contenedor, curso, actual.modulo);
  if (actual.modulo.id && !vistaEstudiante && a.esEstudiante()) {
    const clave = `${curso.id}:${actual.modulo.id}`;
    if (clave !== ultimoRegistro) { ultimoRegistro = clave; a.registrarAcceso(curso.id, actual.modulo.id); }
  }
}

function pasoBloqueado(estados, idx, numero) {
  const previo = [...estados.slice(0, idx)].reverse().find(e => !e.completo && e.total > 0);
  return `<div class="ruta-bloqueado"><i class="fas fa-lock" aria-hidden="true"></i>
    <strong>Este módulo se desbloquea al terminar el anterior</strong>
    <p>${previo ? `Te faltan ${previo.total - previo.hecho} pasos en ${esc(numero(previo) || previo.modulo.titulo)}.` : ''}</p>
    ${previo ? `<button type="button" class="ruta-btn" data-modulo="${esc(previo.modulo.id)}">Ir a ${esc(numero(previo) || 'ese módulo')}</button>` : ''}</div>`;
}

function botonMarcar(tipo, id, textoPend, textoOk) {
  const hecho = A().completado(tipo, id);
  if (hecho) return `<span class="ruta-hecho"><i class="fas fa-circle-check" aria-hidden="true"></i> ${textoOk}</span>`;
  return `<button type="button" class="ruta-btn-marcar" data-marcar="${tipo}:${esc(id)}" ${vistaEstudiante ? 'disabled' : ''}><i class="far fa-circle-check" aria-hidden="true"></i> ${textoPend}</button>`;
}

async function pasosHTML(curso, est) {
  const a = A();
  const m = est.modulo;
  const p = pasosDe(curso, m);
  const pasos = [];
  const listo = arr => arr.length > 0;

  if (listo(p.videos)) pasos.push({
    clave: 'video', titulo: 'Clase en video', icono: 'fa-circle-play',
    hecho: p.videos.every(c => a.completado('capsula', c.id)),
    html: p.videos.map(c => `
      <div class="ruta-recurso">
        ${a.reproductor(c)}
        <div class="ruta-recurso-fila">
          <div><h5>${esc(c.titulo)}</h5>${c.duracion ? `<small><i class="far fa-clock" aria-hidden="true"></i> ${esc(c.duracion)} min</small>` : ''}</div>
          ${botonMarcar('capsula', c.id, 'Marcar como visto', 'Visto')}
        </div>
        ${c.descripcion ? `<p>${esc(c.descripcion)}</p>` : ''}
        ${!a.reproductor(c).includes('<iframe') && !a.reproductor(c).includes('<video') && a.url(c.url) ? `<a class="ruta-enlace" href="${esc(a.url(c.url))}" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square" aria-hidden="true"></i> Abrir el video</a>` : ''}
      </div>`).join(''),
  });
  if (listo(p.apoyo)) pasos.push({
    clave: 'apoyo', titulo: 'Material de apoyo', icono: 'fa-file-arrow-down', ayuda: 'Descarga las guías y documentos del módulo.',
    hecho: p.apoyo.every(g => a.completado('guia', g.id)),
    html: p.apoyo.map(g => `
      <div class="ruta-recurso">
        <div class="ruta-recurso-fila">
          <div><h5>${esc(g.titulo)}</h5></div>
          ${botonMarcar('guia', g.id, 'Marcar como revisado', 'Revisado')}
        </div>
        ${g.contenido ? `<div class="ruta-texto">${a.markdown(g.contenido)}</div>` : ''}
        <div class="ruta-archivos">
          ${(g.archivos || []).map(f => `<a class="ruta-archivo" href="${esc(a.url(f.url))}" target="_blank" rel="noopener"><i class="fas fa-download" aria-hidden="true"></i><span>${esc(f.nombre)}</span></a>`).join('')}
          ${(g.enlaces || []).map(l => { const u = typeof l === 'string' ? l : l.url; return u ? `<a class="ruta-archivo" href="${esc(a.url(u))}" target="_blank" rel="noopener"><i class="fas fa-link" aria-hidden="true"></i><span>${esc((typeof l === 'object' && (l.texto || l.titulo)) || u)}</span></a>` : ''; }).join('')}
        </div>
      </div>`).join(''),
  });
  if (listo(p.complementario)) pasos.push({
    clave: 'complementario', titulo: 'Material complementario', icono: 'fa-book-open-reader', ayuda: 'Lecturas, presentaciones y enlaces para profundizar.',
    hecho: p.complementario.every(c => a.completado('capsula', c.id)),
    html: p.complementario.map(c => `
      <div class="ruta-recurso">
        <div class="ruta-recurso-fila">
          <div><h5>${esc(c.titulo)}</h5>${c.descripcion ? `<small>${esc(c.descripcion)}</small>` : ''}</div>
          ${botonMarcar('capsula', c.id, 'Marcar como revisado', 'Revisado')}
        </div>
        ${a.url(c.url) ? `<a class="ruta-enlace" href="${esc(a.url(c.url))}" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square" aria-hidden="true"></i> Abrir recurso</a>` : ''}
      </div>`).join(''),
  });
  if (listo(p.tareas)) pasos.push({
    clave: 'tarea', titulo: 'Actividad', icono: 'fa-pen-to-square',
    hecho: p.tareas.every(t => !!entregaDe(t)),
    html: p.tareas.map(t => {
      const e = entregaDe(t);
      return `<div class="ruta-recurso">
        <div class="ruta-recurso-fila">
          <div><h5>${esc(t.titulo)}</h5>${t.fecha_limite ? `<small><i class="far fa-calendar" aria-hidden="true"></i> Entrega hasta ${esc(fechaCorta(t.fecha_limite))}</small>` : ''}</div>
          ${e ? `<span class="ruta-hecho"><i class="fas fa-circle-check" aria-hidden="true"></i> ${e.estado === 'calificado' ? `Calificada: ${Number(e.calificacion ?? 0).toFixed(1)}/${esc(t.puntos)}` : 'Entregada'}</span>`
            : `<button type="button" class="ruta-btn-marcar" data-entregar="${esc(t.id)}" ${vistaEstudiante ? 'disabled' : ''}><i class="fas fa-upload" aria-hidden="true"></i> Entregar actividad</button>`}
        </div>
        ${t.descripcion ? `<div class="ruta-texto">${a.markdown(t.descripcion)}</div>` : ''}
      </div>`;
    }).join(''),
  });
  if (m.foro_activo && m.id) pasos.push({
    clave: 'foro', titulo: 'Foro del módulo', icono: 'fa-comments', ayuda: 'Pregunta, comparte casos y responde a tus compañeros.',
    hecho: false, opcional: true,
    html: `<div class="ruta-foro" data-foro="${esc(m.id)}"><p class="ruta-cargando">Cargando conversación…</p></div>`,
  });
  if (listo(p.tests)) pasos.push({
    clave: 'evaluacion', titulo: 'Evaluación del módulo', icono: 'fa-clipboard-check',
    hecho: p.tests.every(t => estadoTest(t).clave === 'ok'),
    html: p.tests.map(t => {
      const st = estadoTest(t);
      const n = (t.preguntas || []).length;
      const pct = st.intento && Number(t.puntaje_total) ? Math.round(Number(st.intento.puntaje_obtenido || 0) / Number(t.puntaje_total) * 100) : null;
      return `<div class="ruta-recurso ruta-eval is-${st.clave}">
        <div class="ruta-recurso-fila">
          <div><h5>${esc(t.titulo)}</h5>
            <small>${n} ${n === 1 ? 'pregunta' : 'preguntas'} · aprobación con ${A().aprobacion(t)}%${t.fecha_limite ? ` · hasta ${esc(fechaCorta(t.fecha_limite))}` : ''}</small></div>
          <span class="ruta-chip is-${st.clave}">${esc(st.texto)}${pct !== null ? ` · ${pct}%` : ''}</span>
        </div>
        ${t.descripcion ? `<p>${esc(t.descripcion)}</p>` : ''}
        <div class="ruta-acciones">
          ${st.intento ? `<button type="button" class="ruta-btn-sec" data-resultado="${esc(st.intento.id)}"><i class="fas fa-eye" aria-hidden="true"></i> Ver resultado</button>`
            : st.clave === 'disponible' ? `<button type="button" class="ruta-btn" data-test="${esc(t.id)}" ${vistaEstudiante ? 'disabled' : ''}><i class="fas fa-play" aria-hidden="true"></i> Iniciar evaluación</button>` : ''}
        </div>
      </div>`;
    }).join(''),
  });

  if (!pasos.length) return `<div class="ruta-vacio"><i class="fas fa-seedling" aria-hidden="true"></i><p>Tu docente aún está preparando el contenido de este módulo. Vuelve pronto.</p></div>`;
  const primeroPendiente = pasos.findIndex(p => !p.hecho && !p.opcional);
  return `<ol class="ruta-pasos">${pasos.map((p, i) => `
    <li class="ruta-paso ${p.hecho ? 'is-hecho' : ''} ${i === primeroPendiente ? 'is-siguiente' : ''} ${['tarea', 'evaluacion'].includes(p.clave) ? 'is-clave' : ''}" data-paso="${p.clave}">
      <div class="ruta-paso-marca" aria-hidden="true">${p.hecho ? '<i class="fas fa-check"></i>' : i + 1}</div>
      <div class="ruta-paso-cuerpo" aria-label="${esc(p.titulo)}">
        <h4><i class="fas ${p.icono}" aria-hidden="true"></i> ${esc(p.titulo)}${p.opcional ? ' <small>(opcional)</small>' : ''}</h4>
        ${p.ayuda ? `<p class="ruta-paso-ayuda">${esc(p.ayuda)}</p>` : ''}
        ${p.html}
      </div>
    </li>`).join('')}</ol>`;
}

function enlazarPasos(raiz, curso, modulo) {
  raiz.querySelectorAll('[data-marcar]').forEach(b => b.addEventListener('click', async () => {
    const [tipo, id] = b.dataset.marcar.split(':');
    b.disabled = true;
    await window.marcarContenidoCompletado(tipo, id);
  }));
  raiz.querySelectorAll('[data-entregar]').forEach(b => b.addEventListener('click', () => window.mostrarFormularioEntrega(Number(b.dataset.entregar), curso.id)));
  raiz.querySelectorAll('[data-test]').forEach(b => b.addEventListener('click', () => window.resolverTest(b.dataset.test)));
  raiz.querySelectorAll('[data-resultado]').forEach(b => b.addEventListener('click', () => window.verResultadoTest(b.dataset.resultado)));
  raiz.querySelectorAll('[data-foro]').forEach(div => pintarForo(div, curso, modulo));
}

/* ------------------------------------------------------------------ foro */
const nombresCache = new Map();
async function nombres(ids) {
  const faltan = [...new Set(ids)].filter(id => id && !nombresCache.has(id));
  if (faltan.length) {
    const { data } = await supabase.from('user_roles').select('user_id, nombre, nombres, apellidos, role').in('user_id', faltan);
    (data || []).forEach(u => {
      const completo = [u.nombres, u.apellidos].filter(Boolean).join(' ') || u.nombre || 'Participante';
      const partes = completo.split(/\s+/);
      nombresCache.set(u.user_id, { corto: partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1][0]}.` : partes[0], docente: ['teacher', 'admin'].includes(String(u.role).toLowerCase()) });
    });
    faltan.forEach(id => { if (!nombresCache.has(id)) nombresCache.set(id, { corto: 'Participante', docente: false }); });
  }
  return id => nombresCache.get(id) || { corto: 'Participante', docente: false };
}

async function pintarForo(div, curso, modulo, { abierto = null } = {}) {
  const a = A();
  const { data, error } = await supabase.from('foro_mensajes').select('*').eq('modulo_id', modulo.id).order('creado_en');
  if (error) { div.innerHTML = '<p class="ruta-error">No se pudo cargar el foro. Recarga la página.</p>'; return; }
  const quien = await nombres((data || []).map(m => m.autor_id));
  const raices = (data || []).filter(m => !m.respuesta_a);
  const respuestas = id => (data || []).filter(m => mismo(m.respuesta_a, id));
  const puedeBorrar = m => mismo(m.autor_id, a.usuarioId) || a.puedeGestionar();
  const msg = (m, esRespuesta) => {
    const q = quien(m.autor_id);
    return `<div class="ruta-msg ${esRespuesta ? 'is-respuesta' : ''}">
      <div class="ruta-msg-cab"><strong>${esc(q.corto)}</strong>${q.docente ? '<span class="ruta-chip is-docente">Docente</span>' : ''}<time>${esc(a.haceCuanto(m.creado_en))}</time>
        ${puedeBorrar(m) ? `<button type="button" class="ruta-icono" data-borrar-msg="${esc(m.id)}" aria-label="Eliminar mensaje"><i class="fas fa-trash" aria-hidden="true"></i></button>` : ''}</div>
      <p>${esc(m.mensaje).replace(/\n/g, '<br>')}</p>
    </div>`;
  };
  div.innerHTML = `
    ${raices.length ? raices.map(r => `
      <div class="ruta-hilo">
        ${msg(r, false)}
        ${respuestas(r.id).map(x => msg(x, true)).join('')}
        <details class="ruta-responder" ${mismo(abierto, r.id) ? 'open' : ''}><summary>Responder</summary>
          <form data-responder="${esc(r.id)}"><textarea required maxlength="4000" rows="2" aria-label="Tu respuesta" placeholder="Escribe tu respuesta"></textarea>
          <button class="ruta-btn-sec" type="submit">Enviar respuesta</button></form></details>
      </div>`).join('') : '<p class="ruta-paso-ayuda">Aún no hay mensajes. Abre la conversación con una pregunta o un caso.</p>'}
    <form class="ruta-foro-nuevo" data-nuevo>
      <label for="foro-${esc(modulo.id)}">Nuevo mensaje</label>
      <textarea id="foro-${esc(modulo.id)}" required maxlength="4000" rows="3" placeholder="¿Qué duda tienes sobre este módulo?"></textarea>
      <button class="ruta-btn" type="submit" ${vistaEstudiante ? 'disabled' : ''}><i class="fas fa-paper-plane" aria-hidden="true"></i> Publicar</button>
    </form>`;
  const enviar = async (form, respuestaA) => {
    const texto = form.querySelector('textarea').value.trim();
    if (!texto) return;
    const boton = form.querySelector('button'); boton.disabled = true;
    const { error: e } = await supabase.from('foro_mensajes').insert({ modulo_id: modulo.id, curso_id: curso.id, mensaje: texto, respuesta_a: respuestaA || null });
    if (e) { boton.disabled = false; return toast('No se pudo publicar: ' + e.message, 'error'); }
    await pintarForo(div, curso, modulo, { abierto: respuestaA });
  };
  div.querySelector('[data-nuevo]').addEventListener('submit', e => { e.preventDefault(); enviar(e.target); });
  div.querySelectorAll('[data-responder]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); enviar(f, f.dataset.responder); }));
  div.querySelectorAll('[data-borrar-msg]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Eliminar este mensaje?')) return;
    const { error: e } = await supabase.from('foro_mensajes').delete().eq('id', b.dataset.borrarMsg);
    if (e) return toast('No se pudo eliminar: ' + e.message, 'error');
    pintarForo(div, curso, modulo);
  }));
}

/* ======================================================= PRESENTACIÓN */
async function renderPresentacion() {
  const a = A();
  const curso = a.cursoActual;
  const seccion = $('#presentacion-section');
  if (!curso || !seccion) return;
  const usar = a.esEstudiante() || vistaEstudiante;
  document.body.classList.toggle('ruta-presentacion-estudiante', usar);
  let caja = $('#ruta-presentacion');
  if (!usar) { caja?.remove(); return; }
  if (!caja) { caja = document.createElement('div'); caja.id = 'ruta-presentacion'; seccion.prepend(caja); }
  const r = a.resumen(curso);
  const estados = estadosModulos(curso);
  const numMods = estados.filter(e => !e.modulo.esGeneral).length;
  const acceso = a.accesos.find(x => mismo(x.curso_id, curso.id));
  const sugerido = moduloSugerido(curso, estados);
  const profes = await a.profesores(curso.id).catch(() => []);
  const { data: clases } = await supabase.from('reuniones').select('id, titulo, fecha_hora, enlace_videollamada, grabacion_url')
    .eq('curso_id', curso.id).gte('fecha_hora', new Date(Date.now() - 3 * 3600e3).toISOString()).order('fecha_hora').limit(3);
  const empezado = r.porcentaje > 0;
  caja.innerHTML = `
    <header class="ruta-portada">
      <div class="ruta-portada-img">${portada(curso)}</div>
      <div class="ruta-portada-texto">
        <h2>${esc(curso.nombre)}</h2>
        <ul class="ruta-datos">
          <li><strong>${r.porcentaje}%</strong> completado</li>
          <li><strong>${numMods || estados.length}</strong> ${numMods === 1 ? 'módulo' : 'módulos'}</li>
          <li><strong>${horasTexto(minutosCurso(curso))}</strong> de contenido</li>
          <li>${acceso ? `Último acceso <strong>${esc(a.haceCuanto(acceso.ultimo_acceso))}</strong>` : 'Primer ingreso'}</li>
        </ul>
        <button type="button" class="ruta-btn ruta-btn-grande" data-accion="continuar">
          <i class="fas fa-play" aria-hidden="true"></i> ${r.porcentaje >= 100 ? 'Repasar el curso' : empezado ? 'Continuar curso' : 'Comenzar curso'}
        </button>
        ${sugerido && empezado && r.porcentaje < 100 ? `<p class="ruta-portada-sig">Sigue en: ${esc(sugerido.modulo.titulo)}</p>` : ''}
      </div>
    </header>
    <div class="ruta-pres-grid">
      <div class="ruta-pres-info">
        <div><h3>Descripción</h3><p>${esc(curso.descripcion || 'Sin descripción.')}</p></div>
        <div class="ruta-objetivos"><h3>Objetivos</h3>${curso.objetivos ? textoLista(curso.objetivos) : '<p>El docente aún no ha definido los objetivos.</p>'}</div>
        <div><h3>Requisitos</h3>${curso.requisitos ? textoLista(curso.requisitos) : '<p>No se requieren conocimientos previos.</p>'}</div>
        ${profes?.length ? `<div><h3>${profes.length === 1 ? 'Docente' : 'Docentes'}</h3><p>${profes.map(p => esc(p.nombre || p.email)).join(', ')}</p></div>` : ''}
        ${clases?.length ? `<div><h3>Clases en vivo</h3><ul class="ruta-clases">${clases.map(c => `
          <li><div><strong>${esc(c.titulo)}</strong><small>${esc(fechaCorta(c.fecha_hora))}</small></div>
          ${c.enlace_videollamada ? `<a class="ruta-btn-sec" href="${esc(a.url(c.enlace_videollamada))}" target="_blank" rel="noopener"><i class="fas fa-video" aria-hidden="true"></i> Unirme</a>` : ''}</li>`).join('')}</ul></div>` : ''}
      </div>
      <aside class="ruta-progreso" aria-label="Tu progreso">
        <h3>Tu progreso</h3>
        ${a.barra(r.porcentaje)}
        <ul>
          <li><i class="fas fa-circle-play" aria-hidden="true"></i><span>Videos vistos</span><strong>${r.videosCompletados}/${r.videosTotal}</strong></li>
          <li><i class="fas fa-file-lines" aria-hidden="true"></i><span>Documentos revisados</span><strong>${r.documentosCompletados}/${r.documentosTotal}</strong></li>
          <li><i class="fas fa-clipboard-check" aria-hidden="true"></i><span>Evaluaciones aprobadas</span><strong>${r.evaluacionesAprobadas}/${r.evaluacionesTotal}</strong></li>
          <li><i class="fas fa-layer-group" aria-hidden="true"></i><span>Módulos completados</span><strong>${estados.filter(e => e.completo).length}/${estados.filter(e => e.total).length}</strong></li>
        </ul>
        ${r.certificadoDisponible
          ? `<button type="button" class="ruta-btn" data-accion="certificado"><i class="fas fa-certificate" aria-hidden="true"></i> Tu certificado está listo</button>`
          : '<p class="ruta-pista"><i class="fas fa-lightbulb" aria-hidden="true"></i> Completa todos los módulos y aprueba las evaluaciones para obtener tu certificado.</p>'}
      </aside>
    </div>`;
  a.portadas(caja);
  caja.querySelector('[data-accion="continuar"]').addEventListener('click', () => {
    if (sugerido) moduloActivo = sugerido.modulo.id;
    window.activarPestanaCurso('contenido');
  });
  caja.querySelector('[data-accion="certificado"]')?.addEventListener('click', () => window.activarPestanaCurso('certificado'));
}

/* ======================================================= INICIO (estudiante) */
async function renderInicio() {
  const a = A();
  const caja = $('#ruta-inicio');
  if (!caja || !a) return;
  if (!a.esEstudiante()) { window.mostrarSeccion('cursos'); return; }
  const { data: { user } } = await supabase.auth.getUser();
  const { data: perfil } = user ? await supabase.from('user_roles').select('nombres, nombre').eq('user_id', user.id).maybeSingle() : { data: null };
  const nombre = perfil?.nombres?.split(' ')[0] || String(perfil?.nombre || '').split(' ')[0] || '';
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const cursos = a.cursos;
  const ordenados = [...cursos].sort((x, y) => {
    const ax = a.accesos.find(z => mismo(z.curso_id, x.id))?.ultimo_acceso || '';
    const ay = a.accesos.find(z => mismo(z.curso_id, y.id))?.ultimo_acceso || '';
    return ay.localeCompare(ax);
  });
  const tieneContenido = c => [...a.capsulas, ...a.guias, ...a.tests].some(i => mismo(i.curso_id, c.id));
  const conAcceso = ordenados.filter(c => a.accesos.some(z => mismo(z.curso_id, c.id)));
  const enCurso = conAcceso.find(c => a.resumen(c).porcentaje < 100)
    || [...cursos].sort((x, y) => a.resumen(y).porcentaje - a.resumen(x).porcentaje).find(c => a.resumen(c).porcentaje < 100 && tieneContenido(c))
    || ordenados[0];
  const completos = cursos.filter(c => a.resumen(c).porcentaje >= 100).length;
  const certificados = cursos.filter(c => a.resumen(c).certificadoDisponible).length;
  const ahora = new Date();
  const { data: misEntregas } = user ? await supabase.from('entregas').select('tarea_id').eq('estudiante_id', user.id) : { data: [] };
  const entregada = t => (misEntregas || []).some(e => mismo(e.tarea_id, t.id));
  const pendientes = a.tests.filter(t => t.estado === 'publicado' && !intentoDe(t) && (!t.fecha_limite || new Date(t.fecha_limite) > ahora))
    .map(t => ({ tipo: 'Evaluación', titulo: t.titulo, curso: cursos.find(c => mismo(c.id, t.curso_id)), fecha: t.fecha_limite, icono: 'fa-clipboard-check' }))
    .concat(a.tareas.filter(t => !entregada(t) && (!t.fecha_limite || new Date(t.fecha_limite) > ahora))
      .map(t => ({ tipo: 'Actividad', titulo: t.titulo, curso: cursos.find(c => mismo(c.id, t.curso_id)), fecha: t.fecha_limite, icono: 'fa-pen-to-square', tarea: t })))
    .filter(p => p.curso)
    .sort((x, y) => String(x.fecha || '9').localeCompare(String(y.fecha || '9'))).slice(0, 5);
  const ids = cursos.map(c => c.id);
  const { data: clases } = ids.length ? await supabase.from('reuniones').select('titulo, fecha_hora, enlace_videollamada, curso_id')
    .in('curso_id', ids).gte('fecha_hora', new Date(Date.now() - 3 * 3600e3).toISOString())
    .lte('fecha_hora', new Date(Date.now() + 8 * 864e5).toISOString()).order('fecha_hora').limit(3) : { data: [] };

  let tarjetaContinuar = '';
  if (enCurso) {
    const r = a.resumen(enCurso);
    const est = estadosModulos(enCurso);
    const sug = moduloSugerido(enCurso, est);
    const acc = a.accesos.find(z => mismo(z.curso_id, enCurso.id));
    tarjetaContinuar = `
      <article class="ruta-continuar">
        <div>
          <span class="ruta-continuar-eti">${r.porcentaje > 0 ? 'Continúa donde quedaste' : 'Empieza tu curso'}</span>
          <h3>${esc(enCurso.nombre)}</h3>
          ${sug ? `<p>${esc(sug.modulo.titulo)}${sug.total ? ` · ${sug.hecho} de ${sug.total} pasos` : ''}</p>` : ''}
          ${a.barra(r.porcentaje)}
          <div class="ruta-continuar-pie">
            <button type="button" class="ruta-btn ruta-btn-grande" data-continuar="${esc(enCurso.id)}"><i class="fas fa-play" aria-hidden="true"></i> ${r.porcentaje > 0 ? 'Continuar curso' : 'Entrar al curso'}</button>
            <small>${acc ? `Último acceso ${esc(a.haceCuanto(acc.ultimo_acceso))}` : ''}</small>
          </div>
        </div>
      </article>`;
  }
  caja.innerHTML = `
    <div class="ruta-inicio">
      <header class="ruta-saludo">
        <h2 id="ruta-inicio-titulo">${saludo}${nombre ? `, ${esc(nombre)}` : ''}</h2>
        <p>${cursos.length ? 'Aprende a tu ritmo: cada módulo te lleva paso a paso.' : 'Aún no tienes cursos. Cuando te matriculen aparecerán aquí.'}</p>
      </header>
      ${tarjetaContinuar}
      ${cursos.length ? `<ul class="ruta-cifras">
        <li><strong>${cursos.length}</strong><span>${cursos.length === 1 ? 'curso' : 'cursos'}</span></li>
        <li><strong>${completos}</strong><span>${completos === 1 ? 'completado' : 'completados'}</span></li>
        <li><strong>${certificados}</strong><span>${certificados === 1 ? 'certificado listo' : 'certificados listos'}</span></li>
      </ul>` : ''}
      <div class="ruta-inicio-grid">
        <div class="ruta-bloque"><h3>Por hacer</h3>
          ${pendientes.length ? `<ul class="ruta-lista">${pendientes.map(p => `
            <li><button type="button" data-ir="${esc(p.curso.id)}" data-pestana="${p.tipo === 'Evaluación' ? 'tests' : 'contenido'}">
              <i class="fas ${p.icono}" aria-hidden="true"></i>
              <span><strong>${esc(p.titulo)}</strong><small>${esc(p.tipo)} · ${esc(p.curso.nombre)}${p.fecha ? ` · hasta ${esc(fechaCorta(p.fecha))}` : ''}</small></span>
            </button></li>`).join('')}</ul>` : '<p class="ruta-paso-ayuda">No tienes evaluaciones ni actividades pendientes.</p>'}
        </div>
        <div class="ruta-bloque"><h3>Próximas clases en vivo</h3>
          ${clases?.length ? `<ul class="ruta-clases">${clases.map(c => `
            <li><div><strong>${esc(c.titulo)}</strong><small>${esc(fechaCorta(c.fecha_hora))}</small></div>
            ${c.enlace_videollamada ? `<a class="ruta-btn-sec" href="${esc(a.url(c.enlace_videollamada))}" target="_blank" rel="noopener"><i class="fas fa-video" aria-hidden="true"></i> Unirme</a>` : ''}</li>`).join('')}</ul>`
            : '<p class="ruta-paso-ayuda">No hay clases en vivo programadas esta semana.</p>'}
        </div>
      </div>
      <nav class="ruta-accesos" aria-label="Accesos rápidos">
        <a href="#" data-seccion="cursos"><i class="fas fa-book-open" aria-hidden="true"></i> Mis cursos</a>
        <a href="#" data-seccion="certificados"><i class="fas fa-certificate" aria-hidden="true"></i> Certificados</a>
        <a href="gestion.html#mi-horario"><i class="fas fa-clock" aria-hidden="true"></i> Mi horario</a>
        <a href="gestion.html#mi-cuenta"><i class="fas fa-wallet" aria-hidden="true"></i> Estado de cuenta</a>
        <a href="gestion.html#mi-soporte"><i class="fas fa-headset" aria-hidden="true"></i> Soporte</a>
      </nav>
    </div>`;
  a.portadas(caja);
  caja.querySelectorAll('[data-continuar]').forEach(b => b.addEventListener('click', async () => {
    await window.entrarCurso(b.dataset.continuar);
    if (a.resumen(a.cursoActual).porcentaje > 0) window.activarPestanaCurso('contenido');
  }));
  caja.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', async () => {
    await window.entrarCurso(b.dataset.ir); window.activarPestanaCurso(b.dataset.pestana);
  }));
  caja.querySelectorAll('[data-seccion]').forEach(l => l.addEventListener('click', e => { e.preventDefault(); window.mostrarSeccion(l.dataset.seccion); }));
}

/* ======================================================= EDITOR (docente) */
const SECCIONES = [
  { clave: 'videos', titulo: 'Clase en video', icono: 'fa-circle-play', subir: 'video', vacio: 'Pega el enlace de YouTube, Vimeo o Drive de la clase.' },
  { clave: 'apoyo', titulo: 'Material de apoyo', icono: 'fa-file-arrow-down', subir: 'apoyo', vacio: 'Sube guías en PDF, Word o PowerPoint para descargar.' },
  { clave: 'complementario', titulo: 'Material complementario', icono: 'fa-book-open-reader', subir: 'complementario', vacio: 'Agrega lecturas, artículos o enlaces para profundizar.' },
  { clave: 'tareas', titulo: 'Actividad', icono: 'fa-pen-to-square' },
  { clave: 'tests', titulo: 'Evaluación del módulo', icono: 'fa-clipboard-check', vacio: 'Crea una evaluación con preguntas de selección múltiple.' },
];
const TABLA = { videos: 'capsulas', apoyo: 'guias', complementario: 'capsulas', tareas: 'tareas', tests: 'tests' };
const EDITAR = { videos: 'editarCapsula', apoyo: 'editarGuia', complementario: 'editarCapsula', tareas: 'editarTarea', tests: 'editarTest' };
const BORRAR = { videos: 'eliminarCapsula', apoyo: 'eliminarGuia', complementario: 'eliminarCapsula', tareas: 'eliminarTarea', tests: 'eliminarTest' };

async function renderEditor(contenedor) {
  const a = A();
  const curso = a.cursoActual;
  if (!curso || !contenedor) return;
  contenedor.classList.add('ruta-activa');
  const mods = modulosDe(curso);
  const reales = mods.filter(m => !m.esGeneral);
  const gestiona = a.puedeGestionar();
  contenedor.innerHTML = `
    <div class="ruta-editor">
      <div class="ruta-editor-barra">
        <p>Organiza cada módulo en el orden en que lo vive el estudiante: <strong>video → material de apoyo → complementario → foro → evaluación</strong>.</p>
        <div class="ruta-acciones">
          <button type="button" class="ruta-btn-sec" data-ed="preview"><i class="fas fa-eye" aria-hidden="true"></i> Ver como estudiante</button>
          <button type="button" class="ruta-btn-sec" data-ed="seguimiento"><i class="fas fa-chart-simple" aria-hidden="true"></i> Avance de estudiantes</button>
          ${gestiona ? '<button type="button" class="ruta-btn-sec" data-ed="ajustes"><i class="fas fa-sliders" aria-hidden="true"></i> Ajustes del curso</button>' : ''}
        </div>
      </div>
      ${mods.map(m => {
        const p = pasosDe(curso, m, { staff: true });
        const n = reales.indexOf(m);
        return `<div class="ruta-ed-modulo" aria-labelledby="ed-${esc(m.id || 'general')}">
          <header class="ruta-ed-cab">
            <div>
              <small>${m.esGeneral ? 'Sin módulo' : `Módulo ${n + 1}`}</small>
              <h4 id="ed-${esc(m.id || 'general')}">${esc(m.titulo)}</h4>
              ${m.descripcion ? `<p>${esc(m.descripcion)}</p>` : ''}
            </div>
            ${m.esGeneral || !gestiona ? '' : `<div class="ruta-ed-herr">
              <button type="button" class="ruta-icono" data-mover-mod="${esc(m.id)}" data-dir="-1" ${n === 0 ? 'disabled' : ''} aria-label="Subir módulo"><i class="fas fa-arrow-up" aria-hidden="true"></i></button>
              <button type="button" class="ruta-icono" data-mover-mod="${esc(m.id)}" data-dir="1" ${n === reales.length - 1 ? 'disabled' : ''} aria-label="Bajar módulo"><i class="fas fa-arrow-down" aria-hidden="true"></i></button>
              <button type="button" class="ruta-icono" data-editar-mod="${esc(m.id)}" aria-label="Editar nombre y descripción"><i class="fas fa-pen" aria-hidden="true"></i></button>
              <button type="button" class="ruta-icono is-peligro" data-borrar-mod="${esc(m.id)}" aria-label="Eliminar módulo"><i class="fas fa-trash" aria-hidden="true"></i></button>
            </div>`}
          </header>
          <ol class="ruta-ed-pasos">
            ${SECCIONES.filter(s => s.clave !== 'tareas' || p.tareas.length).map(s => `
              <li class="ruta-ed-paso">
                <div class="ruta-ed-paso-cab"><h5><i class="fas ${s.icono}" aria-hidden="true"></i> ${s.titulo}</h5>
                  ${gestiona && s.subir ? `<button type="button" class="ruta-btn-mini" data-subir="${s.subir}" data-mod="${esc(m.id)}"><i class="fas fa-plus" aria-hidden="true"></i> Agregar</button>` : ''}
                  ${gestiona && s.clave === 'tests' ? `<button type="button" class="ruta-btn-mini" data-nuevo-test="${esc(m.id)}"><i class="fas fa-plus" aria-hidden="true"></i> Crear evaluación</button>` : ''}
                </div>
                ${p[s.clave].length ? `<ul class="ruta-ed-items">${p[s.clave].map(it => `
                  <li>
                    <span class="ruta-ed-item-titulo">${esc(it.titulo)}${it.visibilidad === 'privado' || it.estado === 'borrador' ? ' <span class="ruta-chip is-borrador">Borrador</span>' : ''}</span>
                    ${gestiona ? `<span class="ruta-ed-item-herr">
                      <label class="ruta-sr" for="mv-${s.clave}-${esc(it.id)}">Mover a</label>
                      <select id="mv-${s.clave}-${esc(it.id)}" data-mover-item="${s.clave}:${esc(it.id)}" aria-label="Mover a otro módulo">
                        ${mods.map(o => `<option value="${esc(o.id)}" ${mismo(o.id, m.id) ? 'selected' : ''}>${esc(o.esGeneral ? 'Sin módulo' : o.titulo)}</option>`).join('')}
                      </select>
                      <button type="button" class="ruta-icono" data-editar-item="${s.clave}:${esc(it.id)}" aria-label="Editar ${esc(it.titulo)}"><i class="fas fa-pen" aria-hidden="true"></i></button>
                      <button type="button" class="ruta-icono is-peligro" data-borrar-item="${s.clave}:${esc(it.id)}" aria-label="Eliminar ${esc(it.titulo)}"><i class="fas fa-trash" aria-hidden="true"></i></button>
                    </span>` : ''}
                  </li>`).join('')}</ul>` : `<p class="ruta-ed-vacio">${esc(s.vacio || 'Sin contenido.')}</p>`}
              </li>
              ${s.clave === 'complementario' && !m.esGeneral ? `
              <li class="ruta-ed-paso">
                <div class="ruta-ed-paso-cab"><h5><i class="fas fa-comments" aria-hidden="true"></i> Foro del módulo</h5>
                  ${gestiona ? `<label class="ruta-interruptor"><input type="checkbox" data-foro-mod="${esc(m.id)}" ${m.foro_activo ? 'checked' : ''}><span>${m.foro_activo ? 'Abierto' : 'Cerrado'}</span></label>` : ''}</div>
                ${m.foro_activo ? `<details class="ruta-ed-foro"><summary>Ver y responder mensajes</summary><div data-foro-ed="${esc(m.id)}"><p class="ruta-cargando">Cargando…</p></div></details>`
                  : '<p class="ruta-ed-vacio">Ábrelo para que los estudiantes pregunten y comenten casos.</p>'}
              </li>` : ''}`).join('')}
          </ol>
        </div>`;
      }).join('')}
    </div>`;
  enlazarEditor(contenedor, curso, mods);
}

function enlazarEditor(raiz, curso, mods) {
  const a = A();
  const recarga = () => repintarContenido();
  raiz.querySelector('[data-ed="preview"]').addEventListener('click', () => { vistaEstudiante = true; moduloActivo = null; repintarContenido(); renderPresentacion(); });
  raiz.querySelector('[data-ed="seguimiento"]').addEventListener('click', () => abrirSeguimiento(curso));
  raiz.querySelector('[data-ed="ajustes"]')?.addEventListener('click', () => abrirAjustes(curso));
  raiz.querySelectorAll('[data-subir]').forEach(b => b.addEventListener('click', () => window.amAbrirSubida?.(curso.id, b.dataset.mod, b.dataset.subir)));
  raiz.querySelectorAll('[data-nuevo-test]').forEach(b => b.addEventListener('click', async () => {
    await window.activarPestanaCurso('tests');
    const sel = $('#testModulo'); if (sel) sel.value = b.dataset.nuevoTest;
    $('#testTitulo')?.focus();
    $('#testTitulo')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  raiz.querySelectorAll('[data-editar-item]').forEach(b => b.addEventListener('click', () => {
    const [clave, id] = b.dataset.editarItem.split(':');
    window[EDITAR[clave]]?.(clave === 'tests' ? id : Number(id));
  }));
  raiz.querySelectorAll('[data-borrar-item]').forEach(b => b.addEventListener('click', async () => {
    const [clave, id] = b.dataset.borrarItem.split(':');
    await window[BORRAR[clave]]?.(clave === 'tests' ? id : Number(id));
    recarga();
  }));
  raiz.querySelectorAll('[data-mover-item]').forEach(sel => sel.addEventListener('change', async () => {
    const [clave, id] = sel.dataset.moverItem.split(':');
    const destino = sel.value || null;
    const { error } = await supabase.from(TABLA[clave]).update({ modulo_id: destino }).eq('id', id);
    if (error) return toast('No se pudo mover: ' + error.message, 'error');
    const lista = { capsulas: a.capsulas, guias: a.guias, tareas: a.tareas, tests: a.tests }[TABLA[clave]];
    const item = lista.find(x => mismo(x.id, id)); if (item) item.modulo_id = destino;
    toast('Material movido.');
    recarga();
  }));
  raiz.querySelectorAll('[data-mover-mod]').forEach(b => b.addEventListener('click', async () => {
    const reales = mods.filter(m => !m.esGeneral);
    const i = reales.findIndex(m => mismo(m.id, b.dataset.moverMod));
    const j = i + Number(b.dataset.dir);
    if (i < 0 || j < 0 || j >= reales.length) return;
    // renumera para que el orden quede limpio (1, 2, 3…)
    [reales[i], reales[j]] = [reales[j], reales[i]];
    const cambios = reales.map((m, k) => ({ m, orden: k + 1 })).filter(x => Number(x.m.orden) !== x.orden);
    for (const { m, orden } of cambios) {
      const { error } = await supabase.from('curso_modulos').update({ orden }).eq('id', m.id);
      if (error) return toast('No se pudo reordenar: ' + error.message, 'error');
      m.orden = orden;
    }
    recarga();
  }));
  raiz.querySelectorAll('[data-editar-mod]').forEach(b => b.addEventListener('click', () => abrirModulo(mods.find(m => mismo(m.id, b.dataset.editarMod)))));
  raiz.querySelectorAll('[data-borrar-mod]').forEach(b => b.addEventListener('click', async () => { await window.eliminarModulo(b.dataset.borrarMod); recarga(); }));
  raiz.querySelectorAll('[data-foro-mod]').forEach(chk => chk.addEventListener('change', async () => {
    const m = mods.find(x => mismo(x.id, chk.dataset.foroMod));
    const { error } = await supabase.from('curso_modulos').update({ foro_activo: chk.checked }).eq('id', m.id);
    if (error) { chk.checked = !chk.checked; return toast('No se pudo cambiar el foro: ' + error.message, 'error'); }
    m.foro_activo = chk.checked;
    toast(chk.checked ? 'Foro abierto para los estudiantes.' : 'Foro cerrado.');
    recarga();
  }));
  raiz.querySelectorAll('[data-foro-ed]').forEach(div => {
    const det = div.closest('details');
    det.addEventListener('toggle', () => { if (det.open) pintarForo(div, curso, mods.find(m => mismo(m.id, div.dataset.foroEd))); }, { once: true });
  });
}

/* --------------------------------------------------------- diálogos */
function dialogo(titulo, cuerpo, { ancho = 520 } = {}) {
  cerrarDialogo();
  const capa = document.createElement('div');
  capa.id = 'ruta-dialogo';
  capa.className = 'ruta-capa';
  capa.innerHTML = `<div class="ruta-dialogo" role="dialog" aria-modal="true" aria-labelledby="ruta-dlg-t" style="max-width:${ancho}px">
    <button type="button" class="ruta-cerrar" aria-label="Cerrar">&times;</button>
    <h3 id="ruta-dlg-t">${titulo}</h3>${cuerpo}</div>`;
  document.body.appendChild(capa);
  capa.addEventListener('click', e => { if (e.target === capa) cerrarDialogo(); });
  $('.ruta-cerrar', capa).addEventListener('click', cerrarDialogo);
  document.addEventListener('keydown', escDialogo);
  setTimeout(() => capa.querySelector('input, textarea, select, button:not(.ruta-cerrar)')?.focus(), 30);
  return capa;
}
function escDialogo(e) { if (e.key === 'Escape') cerrarDialogo(); }
function cerrarDialogo() { document.removeEventListener('keydown', escDialogo); $('#ruta-dialogo')?.remove(); }

function abrirModulo(m) {
  if (!m) return;
  const capa = dialogo('Editar módulo', `
    <form class="ruta-form">
      <label>Nombre<input name="titulo" required maxlength="140" value="${esc(m.titulo)}"></label>
      <label>Descripción breve <small>(qué aprenderá el estudiante)</small><textarea name="descripcion" rows="3" maxlength="600">${esc(m.descripcion || '')}</textarea></label>
      <div class="ruta-form-pie"><button type="submit" class="ruta-btn">Guardar cambios</button></div>
    </form>`);
  $('form', capa).addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const cambios = { titulo: String(f.get('titulo')).trim(), descripcion: String(f.get('descripcion')).trim() || null };
    const { error } = await supabase.from('curso_modulos').update(cambios).eq('id', m.id);
    if (error) return toast('No se pudo guardar: ' + error.message, 'error');
    Object.assign(m, cambios);
    cerrarDialogo(); toast('Módulo actualizado.'); repintarContenido();
  });
}

function abrirAjustes(curso) {
  const capa = dialogo('Portada y ajustes del curso', `
    <form class="ruta-form">
      <div class="ruta-ajuste-portada">
        <div class="ruta-portada-img" id="ruta-prev-portada">${portada(curso)}</div>
        <p class="ruta-paso-ayuda">${curso.imagen_url ? 'Esta es la portada actual.' : 'Mientras no subas una imagen, el curso usa el logo de AcademIA como portada.'}</p>
        <label>Subir imagen de portada <small>(JPG o PNG horizontal, ideal 1600×700, máx. 5 MB)</small><input type="file" name="portada" accept="image/png,image/jpeg,image/webp"></label>
        ${curso.imagen_url ? '<label class="ruta-check"><input type="checkbox" name="quitar"> Quitar la portada</label>' : ''}
      </div>
      <label class="ruta-check"><input type="checkbox" name="secuencial" ${curso.modulos_secuenciales ? 'checked' : ''}>
        <span><strong>Avance en orden</strong> · cada módulo se desbloquea al completar el anterior</span></label>
      <div class="ruta-form-pie"><button type="submit" class="ruta-btn">Guardar ajustes</button></div>
    </form>`);
  A().portadas(capa);
  $('[name="portada"]', capa).addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const problema = A().validarPortada(f);
    if (problema) { e.target.value = ''; return toast(problema, 'warning'); }
    $('#ruta-prev-portada').innerHTML = `<div class="portada"><img class="portada-img" src="${URL.createObjectURL(f)}" alt="Nueva portada"></div>`;
  });
  $('form', capa).addEventListener('submit', async e => {
    e.preventDefault();
    const boton = $('button[type="submit"]', capa); boton.disabled = true; boton.textContent = 'Guardando…';
    const f = new FormData(e.target);
    const cambios = { modulos_secuenciales: f.get('secuencial') === 'on' };
    const archivo = f.get('portada');
    if (archivo && archivo.size) {
      try { cambios.imagen_url = await A().subirPortada(curso.id, archivo); }
      catch (error) { boton.disabled = false; boton.textContent = 'Guardar ajustes'; return toast('No se pudo subir la imagen: ' + error.message, 'error'); }
    } else if (f.get('quitar') === 'on') cambios.imagen_url = null;
    const { error } = await supabase.from('cursos').update(cambios).eq('id', curso.id);
    if (error) { boton.disabled = false; boton.textContent = 'Guardar ajustes'; return toast('No se pudo guardar: ' + error.message, 'error'); }
    Object.assign(curso, cambios);
    const enLista = A().cursos.find(c => mismo(c.id, curso.id)); if (enLista && enLista !== curso) Object.assign(enLista, cambios);
    cerrarDialogo(); toast('Ajustes guardados.'); A().refrescar();
  });
}

async function abrirSeguimiento(curso) {
  const capa = dialogo('Avance de estudiantes', '<p class="ruta-cargando">Calculando avance…</p>', { ancho: 860 });
  const cuerpo = capa.querySelector('.ruta-dialogo');
  const [ins, prog, ints, accs] = await Promise.all([
    supabase.from('inscripciones').select('estudiante_id, role_in_curso').eq('curso_id', curso.id),
    supabase.from('progreso_contenido').select('estudiante_id, contenido_tipo, contenido_id, estado').eq('curso_id', curso.id),
    supabase.from('test_intentos').select('estudiante_id, test_id, estado, puntaje_obtenido').eq('curso_id', curso.id),
    supabase.from('accesos_curso').select('estudiante_id, ultimo_acceso, ultimo_modulo_id').eq('curso_id', curso.id),
  ]);
  const error = [ins, prog, ints, accs].find(r => r.error)?.error;
  if (error) { cuerpo.querySelector('.ruta-cargando').textContent = 'No se pudo cargar el avance: ' + error.message; return; }
  const estudiantes = (ins.data || []).filter(i => (i.role_in_curso || 'student') === 'student').map(i => i.estudiante_id);
  const quien = await nombres(estudiantes);
  const { data: perfiles } = estudiantes.length ? await supabase.from('user_roles').select('user_id, nombres, apellidos, nombre').in('user_id', estudiantes) : { data: [] };
  const nombreCompleto = id => { const p = (perfiles || []).find(x => x.user_id === id); return p ? ([p.nombres, p.apellidos].filter(Boolean).join(' ') || p.nombre) : quien(id).corto; };
  const mods = modulosDe(curso);
  const testsCurso = A().tests.filter(t => mismo(t.curso_id, curso.id) && t.estado === 'publicado');
  const filas = estudiantes.map(id => {
    const hecho = (tipo, cid) => (prog.data || []).some(p => p.estudiante_id === id && p.contenido_tipo === tipo && mismo(p.contenido_id, cid) && p.estado === 'completado');
    const aprobado = t => { const i = (ints.data || []).find(x => x.estudiante_id === id && mismo(x.test_id, t.id)); return i && A().aprueba(i, t); };
    let total = 0, ok = 0, modsOk = 0, modsTot = 0;
    mods.forEach(m => {
      const p = pasosDe(curso, m);
      const marcas = [...p.videos.map(c => hecho('capsula', c.id)), ...p.apoyo.map(g => hecho('guia', g.id)), ...p.complementario.map(c => hecho('capsula', c.id)), ...p.tests.map(aprobado)];
      total += marcas.length; ok += marcas.filter(Boolean).length;
      if (marcas.length) { modsTot++; if (marcas.every(Boolean)) modsOk++; }
    });
    const acc = (accs.data || []).find(x => x.estudiante_id === id);
    const modAct = acc && mods.find(m => mismo(m.id, acc.ultimo_modulo_id));
    return { id, nombre: nombreCompleto(id), pct: total ? Math.round(ok / total * 100) : 0, modsOk, modsTot,
      evals: testsCurso.filter(aprobado).length, acceso: acc?.ultimo_acceso, modulo: modAct?.titulo };
  }).sort((x, y) => x.pct - y.pct);
  const inactivo = f => !f.acceso || Date.now() - new Date(f.acceso) > 7 * 864e5;
  cuerpo.querySelector('.ruta-cargando').outerHTML = estudiantes.length ? `
    <p class="ruta-paso-ayuda">${filas.filter(inactivo).length} de ${filas.length} estudiantes no ingresan hace más de 7 días. Ordenado de menor a mayor avance.</p>
    <div class="ruta-tabla-caja"><table class="ruta-tabla">
      <thead><tr><th scope="col">Estudiante</th><th scope="col">Avance</th><th scope="col">Módulos</th><th scope="col">Evaluaciones aprobadas</th><th scope="col">Último acceso</th></tr></thead>
      <tbody>${filas.map(f => `<tr class="${inactivo(f) ? 'is-inactivo' : ''}">
        <th scope="row">${esc(f.nombre)}${f.modulo ? `<small>En: ${esc(f.modulo)}</small>` : ''}</th>
        <td>${A().barra(f.pct)}</td>
        <td>${f.modsOk}/${f.modsTot}</td>
        <td>${f.evals}/${testsCurso.length}</td>
        <td>${f.acceso ? esc(A().haceCuanto(f.acceso)) : '<span class="ruta-chip is-no">Nunca</span>'}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="ruta-paso-ayuda">Aún no hay estudiantes matriculados en este curso.</p>';
}

/* ======================================================= EVALUACIÓN paso a paso */
function convertirEvaluacion() {
  const caja = document.querySelector('#modal .test-solve-modal');
  if (!caja || caja.dataset.paso) return;
  const tarjetas = [...caja.querySelectorAll('.test-question-card')];
  if (!tarjetas.length) return;
  caja.dataset.paso = '1';
  caja.classList.add('ruta-eval-paso');
  const acciones = caja.querySelector('.form-actions');
  const enviar = acciones?.querySelector('.auth-submit');
  const total = tarjetas.length;
  const letras = 'ABCDEFGHIJ';
  tarjetas.forEach(t => t.querySelectorAll('.test-option').forEach((op, i) => {
    op.insertAdjacentHTML('afterbegin', `<span class="ruta-letra" aria-hidden="true">${letras[i] || i + 1}</span>`);
  }));
  const barra = document.createElement('div');
  barra.className = 'ruta-eval-progreso';
  barra.innerHTML = '<span></span><div class="ruta-eval-pista"><div></div></div>';
  caja.querySelector('.test-answer-list').before(barra);
  const nav = document.createElement('div');
  nav.className = 'ruta-eval-nav';
  nav.innerHTML = `<button type="button" class="ruta-btn-sec" data-nav="-1"><i class="fas fa-arrow-left" aria-hidden="true"></i> Anterior</button>
    <button type="button" class="ruta-btn" data-nav="1">Siguiente pregunta <i class="fas fa-arrow-right" aria-hidden="true"></i></button>`;
  acciones.before(nav);
  let i = 0;
  const respondida = t => {
    const radios = t.querySelectorAll('input[type="radio"]');
    if (radios.length) return [...radios].some(r => r.checked);
    const ta = t.querySelector('textarea'); return !ta || ta.value.trim().length > 0;
  };
  const mostrar = () => {
    tarjetas.forEach((t, k) => { t.hidden = k !== i; });
    barra.querySelector('span').textContent = `Pregunta ${i + 1} de ${total}`;
    barra.querySelector('.ruta-eval-pista div').style.width = `${Math.round((i + 1) / total * 100)}%`;
    nav.querySelector('[data-nav="-1"]').style.visibility = i === 0 ? 'hidden' : 'visible';
    const ultima = i === total - 1;
    nav.querySelector('[data-nav="1"]').hidden = ultima;
    if (enviar) { enviar.hidden = !ultima; enviar.innerHTML = '<i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar evaluación'; }
    tarjetas[i].querySelector('input, textarea')?.focus({ preventScroll: true });
  };
  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-nav]'); if (!b) return;
    const d = Number(b.dataset.nav);
    if (d > 0 && !respondida(tarjetas[i])) return toast('Responde esta pregunta para continuar.', 'info');
    i = Math.max(0, Math.min(total - 1, i + d)); mostrar();
  });
  if (enviar) enviar.addEventListener('click', e => {
    const falta = tarjetas.findIndex(t => !respondida(t));
    if (falta >= 0) { e.stopImmediatePropagation(); e.preventDefault(); i = falta; mostrar(); toast(`Falta responder la pregunta ${falta + 1}.`, 'warning'); }
  }, { capture: true });
  tarjetas.forEach(t => t.querySelectorAll('input[type="radio"]').forEach(r => r.addEventListener('change', () => {
    if (i < total - 1) setTimeout(() => { i++; mostrar(); }, 350);   // avance automático al elegir
  })));
  mostrar();
}

/* --------------------------------------------------------- utilidades */
function repintarContenido() {
  const c = $('#aprendizaje-content');
  if (!c || !A()?.cursoActual) return;
  if (A().esEstudiante() || vistaEstudiante) renderModulos(c); else renderEditor(c);
  document.body.classList.toggle('ruta-preview', vistaEstudiante);
}

function alActualizar() {
  if ($('#inicio-section')?.classList.contains('active')) renderInicio();
}

/* ======================================================= PANEL LATERAL (estilo Gestión) */
const ENLACES = {
  student: [['fa-clock', 'Mi horario', 'gestion.html#mi-horario'], ['fa-wallet', 'Estado de cuenta', 'gestion.html#mi-cuenta'], ['fa-headset', 'Soporte', 'gestion.html#mi-soporte']],
  teacher: [['fa-clock', 'Mi horario', 'gestion.html#horarios'], ['fa-user-clock', 'Mis horas', 'gestion.html#horas'], ['fa-headset', 'Soporte', 'gestion.html#mi-soporte']],
  admin: [['fa-chart-line', 'Resumen', 'gestion.html#resumen'], ['fa-users-gear', 'Usuarios y perfiles', 'gestion.html#usuarios'], ['fa-user-graduate', 'Matrículas', 'gestion.html#matriculas'],
    ['fa-calendar-week', 'Horarios', 'gestion.html#horarios'], ['fa-file-invoice-dollar', 'Facturas', 'gestion.html#facturas'], ['fa-briefcase', 'Todo Gestión', 'gestion.html']],
};
function armarPanel() {
  const a = A();
  const menu = $('.sidebar .main-menu');
  if (!menu || !a?.rol || menu.dataset.panel) return;
  menu.dataset.panel = '1';
  document.body.classList.add('panel-gestion');
  const rol = ['admin', 'administracion', 'administrador'].includes(String(a.rol).toLowerCase()) ? 'admin' : String(a.rol).toLowerCase() === 'teacher' ? 'teacher' : 'student';
  // Marca de la cabecera: logo + "AcademIA Aula", como en Gestión
  const cab = $('.sidebar .sidebar-header');
  if (cab && !cab.querySelector('.panel-marca')) cab.insertAdjacentHTML('beforeend', '<span class="panel-marca"><strong>AcademIA</strong> Aula</span>');
  // Cada opción sabe a qué sección lleva (para marcar la activa)
  menu.querySelectorAll('.menu-item[onclick]').forEach(li => {
    const m = li.getAttribute('onclick').match(/mostrarSeccion\('([^']+)'\)/);
    if (m) {
      li.dataset.seccion = m[1]; li.setAttribute('role', 'link'); li.tabIndex = 0;
      // En el teléfono el menú muestra solo íconos: el nombre queda para lectores de pantalla y como ayuda al pasar el mouse
      const nombre = li.textContent.replace(/\s+/g, ' ').trim();
      if (nombre && !li.hasAttribute('aria-label')) { li.setAttribute('aria-label', nombre); li.title = nombre; }
    }
  });
  const grupo = (texto, antesDe) => {
    const li = document.createElement('li');
    li.className = 'panel-grupo'; li.setAttribute('role', 'presentation'); li.textContent = texto;
    if (antesDe) antesDe.before(li); else menu.appendChild(li);
    return li;
  };
  const enlace = ([icono, texto, href]) => {
    const li = document.createElement('li');
    li.className = 'menu-item panel-enlace';
    li.innerHTML = `<a href="${href}" aria-label="${esc(texto)}" title="${esc(texto)}"><i class="fas ${icono}" aria-hidden="true"></i><span>${esc(texto)}</span></a>`;
    menu.appendChild(li);
  };
  const id = x => menu.querySelector(`[data-seccion="${x}"]`);
  if (rol === 'student') {
    grupo('Aprendizaje', id('inicio'));
    grupo('Mi cuenta', id('perfil'));
    ENLACES.student.forEach(enlace);
  } else {
    grupo('Aula', id('cursos'));
    const acerca = id('acerca');
    grupo(rol === 'admin' ? 'Gestión' : 'Mi trabajo');
    ENLACES[rol].forEach(enlace);
    if (acerca) { grupo('General'); menu.appendChild(acerca); }
  }
  marcarActivo();
}

function marcarActivo() {
  const actual = document.querySelector('main section.active, #inicio-section.active, #cursos-section.active, #curso-detalle-section.active')?.id?.replace('-section', '') || '';
  const clave = { 'curso-detalle': 'cursos', 'crear-curso': 'cursos' }[actual] || actual;
  document.querySelectorAll('.sidebar .menu-item[data-seccion]').forEach(li => {
    const activo = li.dataset.seccion === clave;
    li.classList.toggle('active', activo);
    if (activo) li.setAttribute('aria-current', 'page'); else li.removeAttribute('aria-current');
  });
}

/* ======================================================= BARRA DEL CURSO (vertical / teléfono) */
function navCurso() {
  const nav = document.querySelector('#curso-detalle-section > .curso-nav');
  if (!nav || nav.dataset.ruta) return;
  nav.dataset.ruta = '1';
  nav.id = nav.id || 'curso-nav';
  nav.setAttribute('aria-label', 'Secciones del curso');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'curso-nav-toggle';
  boton.setAttribute('aria-expanded', 'false');
  boton.setAttribute('aria-controls', nav.id);
  nav.before(boton);
  const pintar = () => {
    const activo = nav.querySelector('button.active') || nav.querySelector('button');
    boton.innerHTML = `<span class="cnt-eti">Sección del curso</span><span class="cnt-actual">${activo ? activo.innerHTML : ''}</span><i class="fas fa-chevron-down cnt-flecha" aria-hidden="true"></i>`;
  };
  pintar();
  new MutationObserver(pintar).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const cerrar = () => { nav.classList.remove('is-abierta'); boton.setAttribute('aria-expanded', 'false'); };
  boton.addEventListener('click', () => {
    const abierta = nav.classList.toggle('is-abierta');
    boton.setAttribute('aria-expanded', String(abierta));
    if (abierta) nav.querySelector('button.active, button')?.focus();
  });
  nav.addEventListener('click', e => {
    if (!e.target.closest('button')) return;
    cerrar();
    if (window.matchMedia('(max-width: 767px)').matches) {
      setTimeout(() => document.getElementById('curso-contenido')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  });
  nav.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('is-abierta')) { cerrar(); boton.focus(); } });
}

/* --------------------------------------------------------- arranque */
window.aulaRuta = {
  renderInicio, renderModulos, renderEditor, renderPresentacion, alActualizar, repintar: repintarContenido, portada, cambiarPortada,
  get vistaEstudiante() { return vistaEstudiante; },
};

navCurso();

// En el teléfono el menú lateral empieza justo debajo de la barra superior, mida lo que mida
function ajustarAlturaBarra() {
  const barra = document.querySelector('.navbar');
  if (!barra) return;
  const alto = Math.max(48, Math.round(barra.getBoundingClientRect().bottom));
  document.documentElement.style.setProperty('--ruta-nav-h', alto + 'px');
}
ajustarAlturaBarra();
window.addEventListener('resize', ajustarAlturaBarra);
window.addEventListener('orientationchange', () => setTimeout(ajustarAlturaBarra, 300));
document.getElementById('mobileSidebarToggle')?.addEventListener('click', ajustarAlturaBarra);

(function esperarPanel() {
  if (A()?.rol && document.querySelector('.sidebar .main-menu')) { armarPanel(); ajustarAlturaBarra(); return; }
  setTimeout(esperarPanel, 200);
})();
window.addEventListener('hashchange', marcarActivo);
document.addEventListener('keydown', e => {
  const li = e.target.closest?.('.sidebar .menu-item[data-seccion]');
  if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); li.click(); }
});

(function enganchar() {
  if (typeof window.resolverTest !== 'function' || !document.getElementById('modal')) return setTimeout(enganchar, 100);
  const resolver = window.resolverTest;
  window.resolverTest = async (...args) => { const r = await resolver(...args); convertirEvaluacion(); return r; };
  // Al cerrar cualquier ventana (entrega, resultado, edición) se refresca el módulo abierto
  const modal = document.getElementById('modal');
  if (modal) new MutationObserver(() => {
    if (modal.style.display === 'none' && $('#contenido-section')?.classList.contains('active')) setTimeout(repintarContenido, 600);
  }).observe(modal, { attributes: true, attributeFilter: ['style'] });
  const pestana = window.activarPestanaCurso;
  window.activarPestanaCurso = async seccion => {
    if (seccion !== 'contenido' && vistaEstudiante) { vistaEstudiante = false; document.body.classList.remove('ruta-preview'); renderPresentacion(); }
    return pestana(seccion);
  };
})();
