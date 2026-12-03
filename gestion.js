// AcademIA · Gestión (CRM + ERP): menú por rol y carga de cada módulo bajo demanda
import { supabase, $, $$, esc, S, vacio, mensajeError, nombrePersona } from './g-base.js';

/* Secciones: grupo, id, título, icono, módulo, función, roles */
const A = ['admin'], AD = ['admin', 'teacher'], E = ['student'], T = ['teacher'], TE = ['teacher', 'student'];
/* Para el administrador, Gestión tiene dos áreas separadas: educativa (edu) y financiera (fin).
   Docentes y estudiantes solo ven su espacio, sin selector de área. */
const AREAS = { edu: { nombre: 'Educativa', icono: 'fa-graduation-cap' }, fin: { nombre: 'Financiera', icono: 'fa-coins' } };
const SECCIONES = [
  // ---------- Área educativa
  { grupo: 'Inicio', roles: A, area: 'edu' },
  { id: 'panel-educativo', titulo: 'Panel educativo', icono: 'fa-chart-line', mod: 'g-operaciones', fn: 'vistaPanelEducativo', roles: A, area: 'edu' },
  { id: 'auditoria-cursos', titulo: 'Auditoría de cursos', icono: 'fa-clipboard-check', mod: 'g-operaciones', fn: 'vistaAuditoriaCursos', roles: A, area: 'edu' },
  { id: 'reportes-educativos', titulo: 'Reportes educativos', icono: 'fa-file-excel', mod: 'g-operaciones', fn: 'vistaReportesEducativos', roles: A, area: 'edu' },
  { grupo: 'Estudiantes', roles: A, area: 'edu' },
  { id: 'usuarios', titulo: 'Usuarios y perfiles', icono: 'fa-users-cog', mod: 'g-usuarios', fn: 'vistaUsuarios', roles: A, area: 'edu' },
  { id: 'matriculas', titulo: 'Matrículas', icono: 'fa-user-graduate', mod: 'g-usuarios', fn: 'vistaMatriculas', roles: A, area: 'edu' },
  { id: 'admisiones', titulo: 'Admisiones', icono: 'fa-user-plus', mod: 'g-academico', fn: 'vistaAdmisiones', roles: A, area: 'edu' },
  { id: 'catalogo', titulo: 'Catálogo de cursos', icono: 'fa-book-open', mod: 'g-catalogo', fn: 'vistaCatalogo', roles: A, area: 'edu' },
  { grupo: 'Mi espacio', roles: TE },
  { id: 'mi-cuenta', titulo: 'Mi estado de cuenta', icono: 'fa-wallet', mod: 'g-operaciones', fn: 'vistaMiCuenta', roles: E },
  { id: 'mi-horario', titulo: 'Mi horario', icono: 'fa-calendar-week', mod: 'g-operaciones', fn: 'vistaMiHorario', roles: E },
  { id: 'mi-soporte', titulo: 'Soporte', icono: 'fa-life-ring', mod: 'g-operaciones', fn: 'vistaMiSoporte', roles: TE },
  { id: 'tareas', titulo: 'Tareas y agenda', icono: 'fa-tasks', mod: 'g-comercial', fn: 'vistaTareas', roles: T },
  { grupo: 'Académico', roles: AD, area: 'edu' },
  { id: 'horarios', titulo: 'Horarios', tituloDocente: 'Mi horario', icono: 'fa-calendar-week', mod: 'g-academico', fn: 'vistaHorarios', roles: AD, area: 'edu' },
  { id: 'salones', titulo: 'Salones y sedes', icono: 'fa-door-open', mod: 'g-academico', fn: 'vistaSalones', roles: A, area: 'edu' },
  { id: 'carga', titulo: 'Carga académica', icono: 'fa-layer-group', mod: 'g-academico', fn: 'vistaCarga', roles: AD, area: 'edu' },
  { id: 'disponibilidad', titulo: 'Disponibilidad', tituloDocente: 'Mi disponibilidad', icono: 'fa-user-clock', mod: 'g-academico', fn: 'vistaDisponibilidad', roles: AD, area: 'edu' },
  { grupo: 'Docentes', roles: A, area: 'edu' },
  { id: 'personal', titulo: 'Personal', icono: 'fa-id-badge', mod: 'g-talento', fn: 'vistaPersonal', roles: A, area: 'edu' },
  { id: 'horas', titulo: 'Horas dictadas', tituloDocente: 'Mis horas', icono: 'fa-clock', mod: 'g-talento', fn: 'vistaHoras', roles: AD, area: 'edu' },
  // ---------- Área financiera
  { grupo: 'Inicio', roles: A, area: 'fin' },
  { id: 'resumen', titulo: 'Resumen financiero', icono: 'fa-chart-line', mod: 'g-finanzas', fn: 'vistaResumen', roles: A, area: 'fin' },
  { id: 'informes', titulo: 'Informes', icono: 'fa-chart-pie', mod: 'g-operaciones', fn: 'vistaInformes', roles: A, area: 'fin' },
  { id: 'auditoria-facturas', titulo: 'Auditoría', icono: 'fa-clipboard-check', mod: 'g-operaciones', fn: 'vistaAuditoriaFacturas', roles: A, area: 'fin' },
  { id: 'reportes', titulo: 'Reportes financieros', icono: 'fa-file-excel', mod: 'g-operaciones', fn: 'vistaReportes', roles: A, area: 'fin' },
  { grupo: 'Comercial', roles: A, area: 'fin' },
  { id: 'contactos', titulo: 'Contactos', icono: 'fa-address-book', mod: 'g-comercial', fn: 'vistaContactos', roles: A, area: 'fin' },
  { id: 'cuentas', titulo: 'Cuentas', icono: 'fa-building', mod: 'g-comercial', fn: 'vistaCuentas', roles: A, area: 'fin' },
  { id: 'oportunidades', titulo: 'Oportunidades', icono: 'fa-columns', mod: 'g-comercial', fn: 'vistaPipeline', roles: A, area: 'fin' },
  { id: 'cotizaciones', titulo: 'Cotizaciones', icono: 'fa-file-signature', mod: 'g-comercial', fn: 'vistaCotizaciones', roles: A, area: 'fin' },
  { id: 'campanas', titulo: 'Campañas', icono: 'fa-bullhorn', mod: 'g-comercial', fn: 'vistaCampanas', roles: A, area: 'fin' },
  { id: 'tareas', titulo: 'Tareas y agenda', icono: 'fa-tasks', mod: 'g-comercial', fn: 'vistaTareas', roles: A, area: 'fin' },
  { id: 'soporte', titulo: 'Soporte', icono: 'fa-headset', mod: 'g-comercial', fn: 'vistaSoporte', roles: A, area: 'fin' },
  { id: 'automatizaciones', titulo: 'Automatizaciones', icono: 'fa-robot', mod: 'g-comercial', fn: 'vistaAutomatizaciones', roles: A, area: 'fin' },
  { grupo: 'Finanzas', roles: A, area: 'fin' },
  { id: 'ingresos', titulo: 'Ingresos', icono: 'fa-coins', mod: 'g-finanzas', fn: 'vistaIngresos', roles: A, area: 'fin' },
  { id: 'cobranza', titulo: 'Cobranza', icono: 'fa-hand-holding-usd', mod: 'g-finanzas', fn: 'vistaCobranza', roles: A, area: 'fin' },
  { id: 'facturas', titulo: 'Facturas', icono: 'fa-file-invoice-dollar', mod: 'g-finanzas', fn: 'vistaFacturas', roles: A, area: 'fin' },
  { id: 'venta-en-linea', titulo: 'Venta en línea', icono: 'fa-shopping-cart', mod: 'g-venta', fn: 'vistaVentaEnLinea', roles: A, area: 'fin' },
  { id: 'gastos', titulo: 'Gastos', icono: 'fa-receipt', mod: 'g-finanzas', fn: 'vistaGastos', roles: A, area: 'fin' },
  { id: 'nomina', titulo: 'Nómina y honorarios', icono: 'fa-money-check-alt', mod: 'g-talento', fn: 'vistaNomina', roles: A, area: 'fin' },
  { id: 'proveedores', titulo: 'Proveedores', icono: 'fa-truck', mod: 'g-finanzas', fn: 'vistaProveedores', roles: A, area: 'fin' },
  { id: 'conciliacion', titulo: 'Conciliación bancaria', icono: 'fa-university', mod: 'g-finanzas', fn: 'vistaConciliacion', roles: A, area: 'fin' },
  { id: 'contabilidad', titulo: 'Contabilidad', icono: 'fa-balance-scale', mod: 'g-finanzas', fn: 'vistaContabilidad', roles: A, area: 'fin' },
  { grupo: 'Recursos', roles: A, area: 'fin' },
  { id: 'inventario', titulo: 'Inventario', icono: 'fa-boxes', mod: 'g-operaciones', fn: 'vistaInventario', roles: A, area: 'fin' },
  { id: 'compras', titulo: 'Compras', icono: 'fa-shopping-cart', mod: 'g-operaciones', fn: 'vistaCompras', roles: A, area: 'fin' },
];
const ALIAS = { crm: 'oportunidades', auditorias: 'auditoria-cursos' };
const delRol = () => SECCIONES.filter(s => s.roles.includes(S.rol));
const visibles = () => delRol().filter(s => !S.esAdmin || s.area === S.area);
const guardado = k => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const titulo = s => (S.rol !== 'admin' && s.tituloDocente) || s.titulo;

async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace('class.html'); return; }
  const { data: perfil } = await supabase.from('user_roles')
    .select('user_id, role, nombre, nombres, apellidos, email, documento_identidad').eq('user_id', session.user.id).maybeSingle();
  if (!perfil) { location.replace('class.html'); return; }
  S.perfil = perfil; S.rol = perfil.role;
  S.esAdmin = perfil.role === 'admin'; S.esDocente = perfil.role === 'teacher'; S.esEstudiante = perfil.role === 'student';
  $('#gUsuario').textContent = `${perfil.nombres || perfil.nombre || perfil.email} · ${{ admin: 'Administrador', teacher: 'Docente', student: 'Estudiante' }[perfil.role]}`;
  const staff = S.esAdmin || S.esDocente;
  const [cursos, equipo, config, sedes, salones] = await Promise.all([
    supabase.from('cursos').select('id, nombre').order('id'),
    S.esAdmin ? supabase.from('user_roles').select('user_id, nombre, nombres, apellidos, email, role, documento_identidad').in('role', ['teacher', 'admin']) : Promise.resolve({ data: staff ? [perfil] : [] }),
    S.esAdmin ? supabase.from('facturacion_config').select('*').maybeSingle() : Promise.resolve({ data: null }),
    staff ? supabase.from('sedes').select('*').order('nombre') : Promise.resolve({ data: [] }),
    supabase.from('salones').select('*').order('nombre'),
  ]);
  S.cursos = cursos.data || [];
  S.equipo = (equipo.data || []).sort((a, b) => nombrePersona(a).localeCompare(nombrePersona(b), 'es'));
  S.docentes = S.equipo.map(d => ({ ...d, etiqueta: nombrePersona(d) }));
  S.config = config.data; S.sedes = sedes.data || []; S.salones = salones.data || [];
  if (S.esAdmin) {
    const pedida = SECCIONES.find(s => s.id === (ALIAS[location.hash.slice(1)] || location.hash.slice(1)) && s.roles.includes('admin'));
    S.area = pedida?.area || (AREAS[guardado('gestion:area')] ? guardado('gestion:area') : 'edu');
  }
  pintarNav();
  window.__abrirSeccion = abrirSeccion;
  window.addEventListener('hashchange', abrirSeccion);
  abrirSeccion();
}

function pintarNav() {
  const selector = S.esAdmin ? `<div class="g-areas" role="group" aria-label="Área de gestión">${Object.entries(AREAS).map(([k, a]) =>
    `<button type="button" data-area="${k}" aria-pressed="${S.area === k}"><i class="fas ${a.icono}" aria-hidden="true"></i>${a.nombre}</button>`).join('')}</div>` : '';
  $('#gNav').innerHTML = selector + visibles().map(s => s.grupo
    ? `<div class="g-nav-grupo">${esc(s.grupo)}</div>`
    : `<a href="#${s.id}" data-sec="${s.id}"><i class="fas ${s.icono}" aria-hidden="true"></i>${esc(titulo(s))}</a>`).join('');
  $$('#gNav [data-area]').forEach(b => b.addEventListener('click', () => cambiarArea(b.dataset.area)));
  document.body.dataset.area = S.esAdmin ? S.area : '';
}

/* Cambia de área y abre la última sección usada en ella (o la primera). */
function cambiarArea(area) {
  if (!AREAS[area] || area === S.area) return;
  S.area = area; guardar('gestion:area', area);
  pintarNav();
  const secs = visibles().filter(s => s.id);
  const ultima = guardado(`gestion:ultima:${area}`);
  const destino = (secs.find(s => s.id === ultima) || secs[0]).id;
  if (location.hash === `#${destino}`) abrirSeccion(); else location.hash = destino;
}

let turno = 0;
async function abrirSeccion() {
  let id = location.hash.slice(1); id = ALIAS[id] || id;
  if (S.esAdmin) {
    // Un enlace a una sección de la otra área cambia de área sola
    const otra = delRol().find(s => s.id === id && s.area && s.area !== S.area);
    if (otra) { S.area = otra.area; guardar('gestion:area', S.area); pintarNav(); }
  }
  const secs = visibles().filter(s => s.id);
  const sec = secs.find(s => s.id === id) || secs[0];
  if (S.esAdmin) guardar(`gestion:ultima:${S.area}`, sec.id);
  $$('#gNav a').forEach(a => a.dataset.sec === sec.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#gNav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $$('dialog[open]').forEach(d => d.close());
  const main = $('#gMain');
  const mio = ++turno;
  main.innerHTML = `<div class="g-cargando"><span class="g-giro" aria-hidden="true"></span> Cargando…</div>`;
  document.title = `${titulo(sec)} | ${S.esAdmin ? `Gestión ${AREAS[S.area].nombre.toLowerCase()}` : 'Gestión'} AcademIA`;
  try {
    const mod = await import(`./${sec.mod}.js`);
    if (mio !== turno) return;
    await mod[sec.fn](main);
  } catch (e) {
    if (mio !== turno) return;
    console.error(e);
    main.innerHTML = `<div class="g-panel">${vacio('fa-exclamation-triangle', esc(mensajeError(e)))}</div>`;
  }
}

iniciar().catch(e => { $('#gMain').innerHTML = `<div class="g-panel">${vacio('fa-exclamation-triangle', esc(mensajeError(e)))}</div>`; });
