// AcademIA · Mejoras del aula: inicio por rol y "Subir material" en un solo paso.
// Se carga después de class.js y usa la misma sesión de Supabase.
import { supabase } from './supabase-client.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const esperar = (cond, ms = 20000) => new Promise(resolve => {
  const t0 = Date.now();
  const tick = () => { const v = cond(); if (v) return resolve(v); if (Date.now() - t0 > ms) return resolve(null); setTimeout(tick, 150); };
  tick();
});
const toast = (msg, tipo = 'success') => (window.mostrarToast ? window.mostrarToast(msg, tipo) : console.log(msg));

let perfil = null;          // { user_id, nombre, role }
let cursoId = null;         // curso abierto
const ROL = { admin: 'Administrador', teacher: 'Docente', student: 'Estudiante' };

/* ------------------------------------------------------------------ perfil */
async function cargarPerfil() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('user_roles').select('user_id, nombre, nombres, role').eq('user_id', user.id).maybeSingle();
  return data ? { ...data, role: String(data.role || 'student').toLowerCase() } : null;
}
const esPersonal = () => perfil && ['admin', 'teacher'].includes(perfil.role);

/* --------------------------------------------------- inicio según el rol */
function pintarBienvenida() {
  const seccion = $('#cursos-section');
  if (!seccion || !perfil || $('#am-bienvenida')) return;
  if (perfil.role === 'student') return;   // el estudiante tiene su propio Inicio (aula-ruta.js)
  const nombre = perfil.nombres || String(perfil.nombre || '').split(' ')[0] || '';
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const acciones = {
    admin: [
      ['fa-plus-circle', 'Crear curso', "mostrarSeccion('crearCurso')", 'Nuevo curso con módulos'],
      ['fa-user-plus', 'Usuarios y matrículas', "location.href='gestion.html#usuarios'", 'Crear perfiles y matricular'],
      ['fa-cloud-upload-alt', 'Subir material', "window.amAbrirSubidaDesdeInicio()", 'Archivos y enlaces en un paso'],
      ['fa-briefcase', 'Gestión', "location.href='gestion.html'", 'CRM, académico, talento y finanzas'],
    ],
    teacher: [
      ['fa-cloud-upload-alt', 'Subir material', "window.amAbrirSubidaDesdeInicio()", 'Archivos y enlaces en un paso'],
      ['fa-clock', 'Mi horario', "location.href='gestion.html#horarios'", 'Clases y carga académica'],
      ['fa-user-clock', 'Mis horas', "location.href='gestion.html#horas'", 'Horas dictadas y disponibilidad'],
      ['fa-life-ring', 'Soporte', "location.href='gestion.html#mi-soporte'", 'Solicitudes asignadas'],
    ],
    student: [
      ['fa-play-circle', 'Continuar aprendiendo', "window.amContinuar()", 'Vuelve a tu curso'],
      ['fa-clock', 'Mi horario', "location.href='gestion.html#mi-horario'", 'Clases de la semana'],
      ['fa-wallet', 'Estado de cuenta', "location.href='gestion.html#mi-cuenta'", 'Cuotas, pagos y facturas'],
      ['fa-life-ring', 'Soporte', "location.href='gestion.html#mi-soporte'", 'Escríbenos tu duda'],
    ],
  }[perfil.role] || [];
  const panel = document.createElement('div');
  panel.id = 'am-bienvenida';
  panel.className = 'am-bienvenida';
  panel.innerHTML = `
    <div class="am-saludo">
      <span class="am-rol am-rol-${esc(perfil.role)}">${esc(ROL[perfil.role] || 'Usuario')}</span>
      <h2>${esc(saludo)}${nombre ? ', ' + esc(nombre) : ''}</h2>
      <p>${perfil.role === 'student' ? 'Sigue tu avance, entrega tus actividades y obtén tu certificado al terminar.' : 'Gestiona tus cursos y comparte materiales con tus estudiantes en segundos.'}</p>
    </div>
    <div class="am-acciones">
      ${acciones.map(([icono, titulo, accion, detalle]) => `
        <button type="button" class="am-accion" onclick="${accion}">
          <i class="fas ${icono}" aria-hidden="true"></i><strong>${esc(titulo)}</strong><span>${esc(detalle)}</span>
        </button>`).join('')}
    </div>`;
  seccion.prepend(panel);
}

window.amContinuar = () => {
  const boton = document.querySelector('#listaCursos [onclick^="entrarCurso"]');
  if (boton) boton.click(); else toast('Aún no estás matriculado en un curso.', 'info');
};

/* ----------------------------------------- botón dentro del curso abierto */
function pintarBotonCurso() {
  const cabecera = $('#curso-detalle-section .curso-header');
  if (!cabecera || !esPersonal()) return;
  if (!$('#am-subir-curso')) {
    const b = document.createElement('button');
    b.id = 'am-subir-curso';
    b.type = 'button';
    b.className = 'am-subir-btn';
    b.innerHTML = '<i class="fas fa-cloud-upload-alt" aria-hidden="true"></i> Subir material';
    b.addEventListener('click', () => abrirSubida());
    cabecera.appendChild(b);
  }
}

async function idCursoAbierto() {
  if (cursoId) return cursoId;
  const titulo = $('#curso-titulo')?.textContent?.trim();
  if (!titulo) return null;
  const { data } = await supabase.from('cursos').select('id').eq('nombre', titulo).limit(1);
  return data?.[0]?.id ? String(data[0].id) : null;
}

// Desde el editor de módulos: abre la subida con el curso, el módulo y la sección ya elegidos
window.amAbrirSubida = (curso, modulo = null, seccion = null) => abrirSubida(String(curso), null, modulo ?? null, seccion);

window.amAbrirSubidaDesdeInicio = async () => {
  const { data } = await supabase.from('cursos').select('id, nombre').order('nombre');
  const cursos = data || [];
  if (!cursos.length) return toast('Primero crea un curso para poder subir materiales.', 'info');
  abrirSubida(null, cursos);
};

/* ------------------------------------------------- subida en un solo paso */
const TIPOS = [
  { re: /\.(pdf)$/i, tipo: 'PDF', icono: 'fa-file-pdf' },
  { re: /\.(docx?|odt|rtf|txt|md)$/i, tipo: 'Documento', icono: 'fa-file-word' },
  { re: /\.(pptx?|odp|key)$/i, tipo: 'Presentación', icono: 'fa-file-powerpoint' },
  { re: /\.(xlsx?|ods|csv)$/i, tipo: 'Hoja de cálculo', icono: 'fa-file-excel' },
  { re: /\.(png|jpe?g|gif|webp|svg)$/i, tipo: 'Imagen', icono: 'fa-file-image' },
  { re: /\.(mp4|mov|webm|m4v)$/i, tipo: 'Video', icono: 'fa-file-video' },
  { re: /\.(mp3|wav|m4a|ogg)$/i, tipo: 'Audio', icono: 'fa-file-audio' },
  { re: /\.(zip|rar|7z)$/i, tipo: 'Comprimido', icono: 'fa-file-archive' },
  { re: /\.(ipynb|py|r|m|js|java|c|cpp)$/i, tipo: 'Código', icono: 'fa-file-code' },
];
const MAX_MB = 50;
const tituloDe = nombre => nombre.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase());

function clasificarEnlace(url) {
  const u = url.toLowerCase();
  if (/youtube\.com|youtu\.be|vimeo\.com|loom\.com|drive\.google\.com\/file.*\.(mp4|mov)/.test(u)) return { tipo: 'Video', icono: 'fa-play-circle', capsula: 'video' };
  if (/docs\.google\.com\/presentation|slideshare|canva\.com|prezi|genially/.test(u)) return { tipo: 'Presentación', icono: 'fa-file-powerpoint', capsula: 'presentacion' };
  return { tipo: 'Enlace', icono: 'fa-link', capsula: 'articulo' };
}

let items = [];     // { id, kind: 'archivo'|'enlace', file?, url?, titulo, tipo, icono, capsula?, seccion }
let cursosElegibles = null;
let moduloPreferido = null;
let seccionPreferida = null;
// Partes del módulo en el orden en que las vive el estudiante
const SECCIONES = {
  video: 'Clase en video',
  apoyo: 'Material de apoyo (descargable)',
  complementario: 'Material complementario',
};
const seccionesPara = it => it.kind === 'archivo' ? ['apoyo', 'complementario'] : ['video', 'apoyo', 'complementario'];
const seccionInicial = it => {
  const opciones = seccionesPara(it);
  if (seccionPreferida && opciones.includes(seccionPreferida) && !(seccionPreferida === 'video' && it.capsula !== 'video')) return seccionPreferida;
  if (it.kind === 'archivo') return 'apoyo';
  return it.capsula === 'video' ? 'video' : 'complementario';
};

function abrirSubida(idForzado = null, listaCursos = null, modulo = null, seccion = null) {
  cursosElegibles = listaCursos;
  moduloPreferido = modulo;
  seccionPreferida = seccion;
  items = [];
  cerrarSubida();
  const capa = document.createElement('div');
  capa.id = 'am-subida';
  capa.className = 'am-capa';
  capa.innerHTML = `
    <div class="am-dialogo" role="dialog" aria-modal="true" aria-labelledby="am-subida-titulo">
      <button type="button" class="am-cerrar" aria-label="Cerrar">&times;</button>
      <h2 id="am-subida-titulo"><i class="fas fa-cloud-upload-alt" aria-hidden="true"></i> Subir material</h2>
      <p class="am-ayuda">Arrastra archivos o pega enlaces y elige en qué parte del módulo va cada uno. El estudiante los verá en este orden: clase en video, material de apoyo y material complementario.</p>
      <div class="am-fila">
        ${listaCursos ? `<label>Curso<select id="am-curso">${listaCursos.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('')}</select></label>` : ''}
        <label>Módulo<select id="am-modulo"><option value="">Cargando módulos…</option></select></label>
      </div>
      <div class="am-nuevo-modulo" id="am-nuevo-modulo" hidden>
        <input type="text" id="am-nuevo-modulo-nombre" maxlength="120" placeholder="Nombre del nuevo módulo, p. ej.: Módulo 2 · Redes neuronales">
      </div>
      <label class="am-zona" id="am-zona" tabindex="0">
        <input type="file" id="am-archivos" multiple hidden>
        <i class="fas fa-file-upload" aria-hidden="true"></i>
        <strong>Arrastra aquí tus archivos o haz clic para elegirlos</strong>
        <span>PDF, Word, PowerPoint, Excel, imágenes, videos, audios o ZIP · hasta ${MAX_MB} MB cada uno</span>
      </label>
      <div class="am-enlaces">
        <textarea id="am-enlaces" rows="2" placeholder="¿Tienes enlaces? Pega uno por línea (YouTube, Google Drive, Canva, sitios web…)"></textarea>
        <button type="button" class="am-btn-sec" id="am-agregar-enlaces"><i class="fas fa-plus" aria-hidden="true"></i> Agregar enlaces</button>
      </div>
      <ul class="am-lista" id="am-lista" aria-live="polite"></ul>
      <div class="am-pie">
        <label class="am-check"><input type="checkbox" id="am-privado"> Ocultar a los estudiantes por ahora (borrador)</label>
        <button type="button" class="am-btn" id="am-publicar" disabled><i class="fas fa-paper-plane" aria-hidden="true"></i> Publicar 0 materiales</button>
      </div>
    </div>`;
  document.body.appendChild(capa);
  requestAnimationFrame(() => capa.classList.add('am-visible'));

  capa.addEventListener('click', e => { if (e.target === capa) cerrarSubida(); });
  $('.am-cerrar', capa).addEventListener('click', cerrarSubida);
  document.addEventListener('keydown', escCerrar);

  const zona = $('#am-zona', capa);
  const input = $('#am-archivos', capa);
  input.addEventListener('change', () => { agregarArchivos(input.files); input.value = ''; });
  zona.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  ['dragenter', 'dragover'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add('am-encima'); }));
  ['dragleave', 'drop'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove('am-encima'); }));
  zona.addEventListener('drop', e => agregarArchivos(e.dataTransfer.files));
  $('#am-agregar-enlaces', capa).addEventListener('click', agregarEnlaces);
  $('#am-publicar', capa).addEventListener('click', publicar);
  $('#am-modulo', capa).addEventListener('change', e => { $('#am-nuevo-modulo').hidden = e.target.value !== '__nuevo'; });
  $('#am-curso', capa)?.addEventListener('change', () => cargarModulos());

  (async () => {
    if (!listaCursos) cursoId = idForzado || await idCursoAbierto();
    cargarModulos();
  })();
}

function escCerrar(e) { if (e.key === 'Escape') cerrarSubida(); }
function cerrarSubida() {
  document.removeEventListener('keydown', escCerrar);
  $('#am-subida')?.remove();
}
const cursoElegido = () => ($('#am-curso')?.value || cursoId);

async function cargarModulos() {
  const sel = $('#am-modulo');
  if (!sel) return;
  const id = cursoElegido();
  const { data } = id ? await supabase.from('curso_modulos').select('id, titulo, orden').eq('curso_id', id).order('orden') : { data: [] };
  sel.innerHTML = `<option value="">Sin módulo (material general)</option>
    ${(data || []).map(m => `<option value="${esc(m.id)}">${esc(m.titulo)}</option>`).join('')}
    <option value="__nuevo">+ Crear un módulo nuevo…</option>`;
  if (moduloPreferido !== null && moduloPreferido !== undefined && (moduloPreferido === '' || (data || []).some(m => String(m.id) === String(moduloPreferido)))) sel.value = moduloPreferido;
  else if (data?.length) sel.value = data[data.length - 1].id;   // el último módulo, donde suele ir lo nuevo
  $('#am-nuevo-modulo').hidden = true;
}

function agregarArchivos(lista) {
  for (const file of Array.from(lista || [])) {
    if (file.size > MAX_MB * 1024 * 1024) { toast(`"${file.name}" supera ${MAX_MB} MB. Súbelo a Drive o YouTube y pega el enlace.`, 'warning'); continue; }
    const t = TIPOS.find(x => x.re.test(file.name)) || { tipo: 'Archivo', icono: 'fa-file' };
    const it = { id: crypto.randomUUID(), kind: 'archivo', file, titulo: tituloDe(file.name), tipo: t.tipo, icono: t.icono };
    it.seccion = seccionInicial(it);
    items.push(it);
  }
  pintarLista();
}

function agregarEnlaces() {
  const area = $('#am-enlaces');
  const urls = area.value.split(/\s+/).map(s => s.trim()).filter(Boolean);
  let malos = 0;
  for (const url of urls) {
    try { new URL(url); } catch { malos++; continue; }
    const t = clasificarEnlace(url);
    let titulo = '';
    try { const u = new URL(url); titulo = (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '').slice(0, 70); } catch { /* */ }
    const it = { id: crypto.randomUUID(), kind: 'enlace', url, titulo: t.tipo === 'Video' ? 'Video de la clase' : titulo, ...t };
    it.seccion = seccionInicial(it);
    items.push(it);
  }
  area.value = '';
  if (malos) toast(`${malos} enlace(s) no son válidos. Deben empezar por https://`, 'warning');
  pintarLista();
}

function pintarLista() {
  const ul = $('#am-lista');
  if (!ul) return;
  ul.innerHTML = items.map(it => `
    <li class="am-item" data-id="${it.id}">
      <i class="fas ${it.icono}" aria-hidden="true"></i>
      <div class="am-item-datos">
        <input type="text" value="${esc(it.titulo)}" maxlength="140" aria-label="Título del material" data-titulo="${it.id}">
        <span>${esc(it.tipo)}${it.kind === 'archivo' ? ' · ' + (it.file.size / 1048576).toFixed(1) + ' MB' : ''}${it.kind === 'archivo' && it.tipo === 'Video' ? ' · para que se reproduzca en el aula, súbelo a YouTube o Drive y pega el enlace' : ''}</span>
        <label class="am-seccion">Va en
          <select data-seccion="${it.id}">${seccionesPara(it).map(k => `<option value="${k}" ${it.seccion === k ? 'selected' : ''}>${SECCIONES[k]}</option>`).join('')}</select>
        </label>
        <div class="am-barra"><div class="am-barra-fill"></div></div>
      </div>
      <button type="button" class="am-quitar" data-quitar="${it.id}" aria-label="Quitar ${esc(it.titulo)}">&times;</button>
    </li>`).join('');
  ul.querySelectorAll('[data-titulo]').forEach(inp => inp.addEventListener('input', () => {
    const it = items.find(x => x.id === inp.dataset.titulo); if (it) it.titulo = inp.value;
  }));
  ul.querySelectorAll('[data-seccion]').forEach(sel => sel.addEventListener('change', () => {
    const it = items.find(x => x.id === sel.dataset.seccion); if (it) it.seccion = sel.value;
  }));
  ul.querySelectorAll('[data-quitar]').forEach(b => b.addEventListener('click', () => {
    items = items.filter(x => x.id !== b.dataset.quitar); pintarLista();
  }));
  const pub = $('#am-publicar');
  pub.disabled = !items.length;
  pub.innerHTML = `<i class="fas fa-paper-plane" aria-hidden="true"></i> Publicar ${items.length} ${items.length === 1 ? 'material' : 'materiales'}`;
}

function progreso(id, pct, estado) {
  const li = document.querySelector(`.am-item[data-id="${id}"]`);
  if (!li) return;
  $('.am-barra-fill', li).style.width = pct + '%';
  if (estado) li.dataset.estado = estado;
}

async function publicar() {
  const id = cursoElegido();
  if (!id) return toast('Abre un curso o elige uno para subir materiales.', 'warning');
  const pub = $('#am-publicar');
  pub.disabled = true;
  pub.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Publicando…';
  const { data: { user } } = await supabase.auth.getUser();
  const curso = Number(id);
  let moduloId = $('#am-modulo').value || null;
  if (moduloId === '__nuevo') {
    const nombre = $('#am-nuevo-modulo-nombre').value.trim();
    if (!nombre) { pub.disabled = false; pintarLista(); return toast('Escribe el nombre del nuevo módulo.', 'warning'); }
    const { data: mods } = await supabase.from('curso_modulos').select('orden').eq('curso_id', curso).order('orden', { ascending: false }).limit(1);
    const { data: nuevo, error } = await supabase.from('curso_modulos')
      .insert({ curso_id: curso, titulo: nombre, orden: (mods?.[0]?.orden || 0) + 1, user_id: user.id }).select('id').single();
    if (error) { pub.disabled = false; pintarLista(); return toast('No se pudo crear el módulo: ' + error.message, 'error'); }
    moduloId = nuevo.id;
  }
  const visibilidad = $('#am-privado').checked ? 'privado' : 'publico';
  let ok = 0;
  for (const it of [...items]) {
    try {
      progreso(it.id, 15);
      const titulo = (it.titulo || '').trim() || (it.kind === 'archivo' ? tituloDe(it.file.name) : 'Material');
      if (it.kind === 'archivo' && it.seccion === 'complementario') {
        const ext = (it.file.name.split('.').pop() || 'bin').toLowerCase();
        const ruta = `capsulas/${curso}/${crypto.randomUUID().slice(0, 12)}.${ext}`;
        const { data: subida, error: e1 } = await supabase.storage.from('archivos').upload(ruta, it.file, { contentType: it.file.type || undefined });
        if (e1) throw e1;
        progreso(it.id, 70);
        const { data: { publicUrl } } = supabase.storage.from('archivos').getPublicUrl(subida.path);
        const { error } = await supabase.from('capsulas')
          .insert({ curso_id: curso, modulo_id: moduloId, titulo, tipo: /presentaci/i.test(it.tipo) ? 'presentacion' : 'articulo', url: publicUrl, descripcion: '', duracion: null, user_id: user.id });
        if (error) { await supabase.storage.from('archivos').remove([subida.path]); throw error; }
      } else if (it.kind === 'enlace' && it.seccion === 'apoyo') {
        const { error } = await supabase.from('guias')
          .insert({ curso_id: curso, modulo_id: moduloId, titulo, contenido: '', visibilidad, user_id: user.id, enlaces: [{ url: it.url, texto: titulo }], archivos: [] });
        if (error) throw error;
      } else if (it.kind === 'archivo') {
        const { data: guia, error } = await supabase.from('guias')
          .insert({ curso_id: curso, modulo_id: moduloId, titulo, contenido: '', visibilidad, user_id: user.id, enlaces: [], archivos: [] })
          .select('id').single();
        if (error) throw error;
        progreso(it.id, 40);
        const ext = (it.file.name.split('.').pop() || 'bin').toLowerCase();
        const ruta = `guias/${guia.id}/${crypto.randomUUID().slice(0, 12)}.${ext}`;
        const { data: subida, error: e2 } = await supabase.storage.from('archivos').upload(ruta, it.file, { contentType: it.file.type || undefined });
        if (e2) { await supabase.from('guias').delete().eq('id', guia.id); throw e2; }
        progreso(it.id, 85);
        const { data: { publicUrl } } = supabase.storage.from('archivos').getPublicUrl(subida.path);
        const { error: e3 } = await supabase.from('guias').update({
          archivos: [{ nombre: it.file.name, tipo: it.file.type, tamaño: it.file.size, url: publicUrl, path: subida.path }]
        }).eq('id', guia.id);
        if (e3) throw e3;
      } else {
        const tipo = it.seccion === 'video' ? 'video' : (it.capsula === 'video' ? 'articulo' : it.capsula);
        const { error } = await supabase.from('capsulas')
          .insert({ curso_id: curso, modulo_id: moduloId, titulo, tipo, url: it.url, descripcion: '', duracion: null, user_id: user.id });
        if (error) throw error;
      }
      progreso(it.id, 100, 'ok');
      ok++;
    } catch (error) {
      progreso(it.id, 100, 'error');
      toast(`No se pudo publicar "${it.titulo}": ${error.message || error}`, 'error');
    }
  }
  if (ok) {
    toast(`${ok} ${ok === 1 ? 'material publicado' : 'materiales publicados'} correctamente.`, 'success');
    try { sessionStorage.setItem('am-abrir-curso', String(curso)); } catch { /* */ }
    setTimeout(() => location.reload(), 900);   // recarga el aula con el contenido nuevo y vuelve al curso
  } else {
    pub.disabled = false;
    pintarLista();
  }
}

/* --------------------------------------------------------------- arranque */
(async () => {
  await esperar(() => typeof window.entrarCurso === 'function' && typeof window.mostrarSeccion === 'function');
  const original = window.entrarCurso;
  window.entrarCurso = async id => { cursoId = String(id); const r = await original(id); pintarBotonCurso(); return r; };
  // Si class.js abre el curso por dentro (sin pasar por window.entrarCurso), detecta el cambio de título
  const titulo = $('#curso-titulo');
  if (titulo) new MutationObserver(() => { cursoId = null; pintarBotonCurso(); }).observe(titulo, { childList: true, characterData: true, subtree: true });

  perfil = await cargarPerfil();
  if (!perfil) return;
  document.body.classList.add('am-rol-' + perfil.role);
  pintarBienvenida();
  pintarBotonCurso();

  let volver = null;
  try { volver = sessionStorage.getItem('am-abrir-curso'); sessionStorage.removeItem('am-abrir-curso'); } catch { /* */ }
  if (volver) {
    const listo = await esperar(() => document.querySelector(`#listaCursos [onclick*="entrarCurso(${volver})"]`));
    if (listo) { await window.entrarCurso(volver); window.activarPestanaCurso?.('contenido'); }
  }
})();
