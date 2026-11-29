// AcademIA · Gestión (CRM + ERP): menú por rol y carga de cada módulo bajo demanda
import { supabase, $, $$, esc, S, vacio, mensajeError, nombrePersona } from './g-base.js';

/* Secciones: grupo, id, título, icono, módulo, función, roles */
const A = ['admin'], AD = ['admin', 'teacher'], E = ['student'], T = ['teacher'], TE = ['teacher', 'student'];
const SECCIONES = [
  { grupo: 'Inicio', roles: A },
  { id: 'resumen', titulo: 'Resumen', icono: 'fa-chart-line', mod: 'g-finanzas', fn: 'vistaResumen', roles: A },
  { id: 'informes', titulo: 'Informes', icono: 'fa-chart-pie', mod: 'g-operaciones', fn: 'vistaInformes', roles: A },
  { id: 'reportes', titulo: 'Reportes y Drive', icono: 'fa-file-excel', mod: 'g-operaciones', fn: 'vistaReportes', roles: A },
  { id: 'auditorias', titulo: 'Auditorías', icono: 'fa-clipboard-check', mod: 'g-operaciones', fn: 'vistaAuditorias', roles: A },
  { grupo: 'Personas', roles: A },
  { id: 'usuarios', titulo: 'Usuarios y perfiles', icono: 'fa-users-cog', mod: 'g-usuarios', fn: 'vistaUsuarios', roles: A },
  { id: 'matriculas', titulo: 'Matrículas', icono: 'fa-user-graduate', mod: 'g-usuarios', fn: 'vistaMatriculas', roles: A },
  { grupo: 'Mi espacio', roles: TE },
  { id: 'mi-cuenta', titulo: 'Mi estado de cuenta', icono: 'fa-wallet', mod: 'g-operaciones', fn: 'vistaMiCuenta', roles: E },
  { id: 'mi-horario', titulo: 'Mi horario', icono: 'fa-calendar-week', mod: 'g-operaciones', fn: 'vistaMiHorario', roles: E },
  { id: 'mi-soporte', titulo: 'Soporte', icono: 'fa-life-ring', mod: 'g-operaciones', fn: 'vistaMiSoporte', roles: TE },
  { id: 'tareas', titulo: 'Tareas y agenda', icono: 'fa-tasks', mod: 'g-comercial', fn: 'vistaTareas', roles: T },
  { grupo: 'Comercial', roles: A },
  { id: 'contactos', titulo: 'Contactos', icono: 'fa-address-book', mod: 'g-comercial', fn: 'vistaContactos', roles: A },
  { id: 'cuentas', titulo: 'Cuentas', icono: 'fa-building', mod: 'g-comercial', fn: 'vistaCuentas', roles: A },
  { id: 'oportunidades', titulo: 'Oportunidades', icono: 'fa-columns', mod: 'g-comercial', fn: 'vistaPipeline', roles: A },
  { id: 'cotizaciones', titulo: 'Cotizaciones', icono: 'fa-file-signature', mod: 'g-comercial', fn: 'vistaCotizaciones', roles: A },
  { id: 'campanas', titulo: 'Campañas', icono: 'fa-bullhorn', mod: 'g-comercial', fn: 'vistaCampanas', roles: A },
  { id: 'tareas', titulo: 'Tareas y agenda', icono: 'fa-tasks', mod: 'g-comercial', fn: 'vistaTareas', roles: A },
  { id: 'soporte', titulo: 'Soporte', icono: 'fa-headset', mod: 'g-comercial', fn: 'vistaSoporte', roles: A },
  { id: 'automatizaciones', titulo: 'Automatizaciones', icono: 'fa-robot', mod: 'g-comercial', fn: 'vistaAutomatizaciones', roles: A },
  { grupo: 'Académico', roles: AD },
  { id: 'admisiones', titulo: 'Admisiones', icono: 'fa-user-graduate', mod: 'g-academico', fn: 'vistaAdmisiones', roles: A },
  { id: 'horarios', titulo: 'Horarios', tituloDocente: 'Mi horario', icono: 'fa-calendar-week', mod: 'g-academico', fn: 'vistaHorarios', roles: AD },
  { id: 'salones', titulo: 'Salones y sedes', icono: 'fa-door-open', mod: 'g-academico', fn: 'vistaSalones', roles: A },
  { id: 'carga', titulo: 'Carga académica', icono: 'fa-layer-group', mod: 'g-academico', fn: 'vistaCarga', roles: AD },
  { id: 'disponibilidad', titulo: 'Disponibilidad', tituloDocente: 'Mi disponibilidad', icono: 'fa-user-clock', mod: 'g-academico', fn: 'vistaDisponibilidad', roles: AD },
  { grupo: 'Talento humano', roles: AD },
  { id: 'personal', titulo: 'Personal', icono: 'fa-id-badge', mod: 'g-talento', fn: 'vistaPersonal', roles: A },
  { id: 'horas', titulo: 'Horas dictadas', tituloDocente: 'Mis horas', icono: 'fa-clock', mod: 'g-talento', fn: 'vistaHoras', roles: AD },
  { id: 'nomina', titulo: 'Nómina y honorarios', icono: 'fa-money-check-alt', mod: 'g-talento', fn: 'vistaNomina', roles: A },
  { grupo: 'Finanzas', roles: A },
  { id: 'ingresos', titulo: 'Ingresos', icono: 'fa-coins', mod: 'g-finanzas', fn: 'vistaIngresos', roles: A },
  { id: 'cobranza', titulo: 'Cobranza', icono: 'fa-hand-holding-usd', mod: 'g-finanzas', fn: 'vistaCobranza', roles: A },
  { id: 'facturas', titulo: 'Facturas', icono: 'fa-file-invoice-dollar', mod: 'g-finanzas', fn: 'vistaFacturas', roles: A },
  { id: 'gastos', titulo: 'Gastos', icono: 'fa-receipt', mod: 'g-finanzas', fn: 'vistaGastos', roles: A },
  { id: 'proveedores', titulo: 'Proveedores', icono: 'fa-truck', mod: 'g-finanzas', fn: 'vistaProveedores', roles: A },
  { id: 'conciliacion', titulo: 'Conciliación bancaria', icono: 'fa-university', mod: 'g-finanzas', fn: 'vistaConciliacion', roles: A },
  { id: 'contabilidad', titulo: 'Contabilidad', icono: 'fa-balance-scale', mod: 'g-finanzas', fn: 'vistaContabilidad', roles: A },
  { grupo: 'Recursos', roles: A },
  { id: 'inventario', titulo: 'Inventario', icono: 'fa-boxes', mod: 'g-operaciones', fn: 'vistaInventario', roles: A },
  { id: 'compras', titulo: 'Compras', icono: 'fa-shopping-cart', mod: 'g-operaciones', fn: 'vistaCompras', roles: A },
];
const ALIAS = { crm: 'oportunidades' };
const visibles = () => SECCIONES.filter(s => s.roles.includes(S.rol));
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
  pintarNav();
  window.__abrirSeccion = abrirSeccion;
  window.addEventListener('hashchange', abrirSeccion);
  abrirSeccion();
}

function pintarNav() {
  $('#gNav').innerHTML = visibles().map(s => s.grupo
    ? `<div class="g-nav-grupo">${esc(s.grupo)}</div>`
    : `<a href="#${s.id}" data-sec="${s.id}"><i class="fas ${s.icono}" aria-hidden="true"></i>${esc(titulo(s))}</a>`).join('');
}

let turno = 0;
async function abrirSeccion() {
  const secs = visibles().filter(s => s.id);
  let id = location.hash.slice(1); id = ALIAS[id] || id;
  const sec = secs.find(s => s.id === id) || secs[0];
  $$('#gNav a').forEach(a => a.dataset.sec === sec.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#gNav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $$('dialog[open]').forEach(d => d.close());
  const main = $('#gMain');
  const mio = ++turno;
  main.innerHTML = `<div class="g-cargando"><span class="g-giro" aria-hidden="true"></span> Cargando…</div>`;
  document.title = `${titulo(sec)} | Gestión AcademIA`;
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
