// AcademIA · Gestión → Catálogo de cursos
// Los cursos que muestra la página inicial (tabla catalogo_cursos): agregar, editar, ocultar y eliminar.
// La página lee este catálogo al cargar; los cambios se ven al recargarla.
import { supabase, $, $$, esc, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, chip, S } from './g-base.js';

const AREAS = [['sal', 'Salud y emergencias', 'SAL'], ['emp', 'Empresas e instituciones', 'EMP'], ['sol', 'Energía solar fotovoltaica', 'SOL'], ['ac', 'Ingeniería, energía e IA', 'AC']];
const nombreArea = id => (AREAS.find(a => a[0] === id) || [])[1] || id;
let filtro = { area: '', buscar: '' };

export async function vistaCatalogo(main) {
  const [{ data, error }, { data: ofertas }] = await Promise.all([
    supabase.from('catalogo_cursos').select('*').order('area').order('orden').order('codigo'),
    supabase.from('oferta_cursos').select('codigo, activo, precio_cop, curso_id'),
  ]);
  if (error) throw error;
  const venta = new Map((ofertas || []).filter(o => o.codigo).map(o => [o.codigo, o]));
  const posArea = id => AREAS.findIndex(a => a[0] === id);
  const todos = (data || []).sort((x, y) => posArea(x.area) - posArea(y.area) || (x.orden || 0) - (y.orden || 0) || x.codigo.localeCompare(y.codigo));
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const lista = todos.filter(c => (!filtro.area || c.area === filtro.area) &&
    (!filtro.buscar || norm(c.codigo + ' ' + c.nombre + ' ' + c.ruta).includes(norm(filtro.buscar))));
  const visibles = todos.filter(c => c.activo).length;

  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Catálogo de cursos</h1><p>Los cursos que aparecen en la página inicial, organizados por área y nivel. Aquí agregas, editas, ocultas o eliminas cursos; la página los muestra al recargarla. Para venderlos en línea ponles precio en <a href="#venta-en-linea">Venta en línea</a>.</p></div>
        <div class="g-herramientas">
          <input type="search" data-buscar placeholder="Buscar curso o código" aria-label="Buscar curso o código" value="${esc(filtro.buscar)}">
          <select data-area aria-label="Área">${opciones(AREAS.map(a => [a[0], a[1]]), filtro.area, 'Todas las áreas')}</select>
          <button type="button" class="g-boton" data-nuevo><i class="fas fa-plus" aria-hidden="true"></i> Agregar curso</button>
        </div>
      </div>
      <p class="g-sub">${visibles} cursos visibles en la página${todos.length > visibles ? ` · ${todos.length - visibles} ocultos` : ''}.</p>
      <div class="g-panel">${lista.length ? `<table class="g-tabla"><thead><tr><th>Código</th><th>Curso</th><th>Área · nivel</th><th>En la página</th><th>Venta en línea</th><th></th></tr></thead><tbody>${lista.map(c => {
        const o = venta.get(c.codigo);
        return `<tr>
        <td><strong>${esc(c.codigo)}</strong></td>
        <td>${esc(c.nombre)}${c.duracion || c.formato ? `<span class="g-sub">${esc(c.duracion || c.formato)}</span>` : ''}</td>
        <td>${esc(nombreArea(c.area))}<span class="g-sub">${esc(c.nivel)}${c.ruta ? ' · ' + esc(c.ruta) : ''}</span></td>
        <td>${c.activo ? chip('Visible', 'g-chip-pagada') : chip('Oculto')}</td>
        <td>${o ? (o.activo && o.precio_cop > 0 && o.curso_id ? chip('A la venta', 'g-chip-pagada') : chip('Sin activar')) : '<span class="g-sub">—</span>'}</td>
        <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-editar="${esc(c.codigo)}">Editar</button></td></tr>`;
      }).join('')}</tbody></table>` : vacio('fa-book', 'No hay cursos con ese filtro.')}</div>
    </section>`;
  const recargar = () => vistaCatalogo(main);
  $('[data-area]', main).addEventListener('change', e => { filtro.area = e.target.value; recargar(); });
  let tm; $('[data-buscar]', main).addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { filtro.buscar = e.target.value; recargar().then(() => { const i = $('[data-buscar]', main); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 300); });
  $('[data-nuevo]', main).addEventListener('click', () => ficha(null, todos, venta, recargar));
  $$('[data-editar]', main).forEach(b => b.addEventListener('click', () => ficha(todos.find(c => c.codigo === b.dataset.editar), todos, venta, recargar)));
}

function siguienteCodigo(todos, area) {
  const pre = (AREAS.find(a => a[0] === area) || [])[2] || 'CUR';
  const nums = todos.filter(c => c.codigo.startsWith(pre + '-')).map(c => parseInt(c.codigo.split('-')[1], 10) || 0);
  return `${pre}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0')}`;
}

function ficha(c, todos, venta, alGuardar) {
  const nuevo = !c;
  const area0 = c?.area || filtro.area || 'sal';
  const niveles = a => [...new Map(todos.filter(x => x.area === a).map(x => [x.nivel + '|' + x.ruta, x])).values()];
  const { dlg, form, cerrar } = dialogo({
    titulo: nuevo ? 'Agregar curso al catálogo' : `Editar ${c.codigo}`, ancho: true,
    cuerpo: `<datalist id="g-cat-niveles"></datalist><datalist id="g-cat-rutas"></datalist>
      <div class="g-rejilla">
        ${campo('Área', `<select name="area" required>${opciones(AREAS.map(a => [a[0], a[1]]), area0)}</select>`)}
        ${campo('Código', `<input name="codigo" required value="${esc(c?.codigo || siguienteCodigo(todos, area0))}" ${nuevo ? '' : 'readonly'} pattern="[A-Za-z]{2,5}-[0-9]{2,3}" title="Letras, guion y número, por ejemplo SAL-34">`)}
        ${campo('Nombre del curso', `<input name="nombre" required value="${esc(c?.nombre || '')}">`, 'g-ancho')}
        ${campo('Nivel', `<input name="nivel" required list="g-cat-niveles" value="${esc(c?.nivel || '')}" placeholder="Nivel 1">`)}
        ${campo('Ruta (nombre del nivel)', `<input name="ruta" list="g-cat-rutas" value="${esc(c?.ruta || '')}" placeholder="Básico y humanización">`)}
        ${campo('Orden en el nivel', `<input name="orden" type="number" step="1" value="${c?.orden ?? ''}" placeholder="Al final">`)}
        ${campo('Duración', `<input name="duracion" value="${esc(c?.duracion || '')}" placeholder="30 horas">`)}
        ${campo('Formato', `<input name="formato" value="${esc(c?.formato || '')}" placeholder="Virtual · 5 módulos">`)}
        ${campo('Horas del nivel (opcional)', `<input name="horas_nivel" value="${esc(c?.horas_nivel || '')}" placeholder="60 horas">`)}
        ${campo('Descripción', `<textarea name="descripcion" rows="3">${esc(c?.descripcion || '')}</textarea>`, 'g-ancho')}
        ${campo('Para quién es', `<input name="para" value="${esc(c?.para || '')}">`, 'g-ancho')}
        ${campo('Nota', `<input name="nota" value="${esc(c?.nota || '')}" placeholder="Prerrequisitos u observaciones">`, 'g-ancho')}
        ${campo('Contenidos (uno por línea)', `<textarea name="contenidos" rows="5">${esc((c?.contenidos || []).join('\n'))}</textarea>`, 'g-ancho')}
      </div>
      <label style="display:flex;gap:8px;align-items:center;font-weight:500;margin:12px 0 0"><input type="checkbox" name="activo" style="width:auto;min-height:0" ${c ? (c.activo ? 'checked' : '') : 'checked'}> Visible en la página</label>`,
    pie: `${nuevo ? '' : '<button type="button" class="g-boton g-boton-peligro" data-eliminar>Eliminar</button>'}<span style="flex:1"></span>
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar</button>`,
    alEnviar: async (d) => {
      const codigo = String(d.codigo).trim().toUpperCase();
      const limpio = v => String(v || '').trim() || null;
      const area = d.area, nivel = String(d.nivel).trim(), ruta = String(d.ruta || '').trim();
      let orden = d.orden === '' ? null : Math.round(Number(d.orden));
      if (orden == null || Number.isNaN(orden)) {
        const mismos = todos.filter(x => x.area === area && x.codigo !== codigo);
        orden = (mismos.length ? Math.max(...mismos.map(x => x.orden || 0)) : 0) + 10;
      }
      const fila = { area, nivel, ruta, orden, nombre: String(d.nombre).trim(), horas_nivel: limpio(d.horas_nivel), duracion: limpio(d.duracion),
        formato: limpio(d.formato), descripcion: limpio(d.descripcion), para: limpio(d.para), nota: limpio(d.nota),
        contenidos: String(d.contenidos || '').split('\n').map(x => x.trim()).filter(Boolean),
        activo: !!form.elements.activo.checked, actualizado_en: new Date().toISOString() };
      const r = nuevo ? await supabase.from('catalogo_cursos').insert({ codigo, ...fila })
                      : await supabase.from('catalogo_cursos').update(fila).eq('codigo', codigo);
      if (r.error) throw new Error(/duplicate|llave duplicada|already exists/i.test(r.error.message) ? `Ya existe un curso con el código ${codigo}.`
        : /check/i.test(r.error.message) ? 'El código debe ser letras, guion y número, por ejemplo SAL-34.' : mensajeError(r.error));
      toast(nuevo ? 'Curso agregado al catálogo' : 'Curso actualizado');
      cerrar(); alGuardar();
    },
  });
  const selArea = form.elements.area, cod = form.elements.codigo;
  const pintarListas = () => {
    const g = niveles(selArea.value);
    $('#g-cat-niveles', dlg).innerHTML = [...new Set(g.map(x => x.nivel))].map(n => `<option value="${esc(n)}">`).join('');
    $('#g-cat-rutas', dlg).innerHTML = [...new Set(g.map(x => x.ruta).filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('');
  };
  pintarListas();
  selArea.addEventListener('change', () => { pintarListas(); if (nuevo) cod.value = siguienteCodigo(todos, selArea.value); });
  // Al elegir un nivel existente, propone su ruta y horas
  form.elements.nivel.addEventListener('change', () => {
    const x = niveles(selArea.value).find(n => n.nivel === form.elements.nivel.value.trim());
    if (x && !form.elements.ruta.value) form.elements.ruta.value = x.ruta || '';
    if (x && !form.elements.horas_nivel.value && x.horas_nivel) form.elements.horas_nivel.value = x.horas_nivel;
  });
  $('[data-eliminar]', dlg)?.addEventListener('click', async () => {
    const o = venta.get(c.codigo);
    if (o && o.activo) return form.mostrarError('Este curso está a la venta en línea. Primero quítalo de la venta en Venta en línea, o desmarca "Visible en la página" para ocultarlo.');
    if (!await confirmar(`Eliminar ${c.codigo}`, `Se borra <strong>${esc(c.nombre)}</strong> del catálogo de forma definitiva y deja de aparecer en la página. Si solo quieres sacarlo por un tiempo, usa "Visible en la página". Esto no se puede deshacer.`, 'Eliminar')) return;
    const { error } = await supabase.from('catalogo_cursos').delete().eq('codigo', c.codigo);
    if (error) return toast(mensajeError(error), true);
    toast('Curso eliminado del catálogo'); cerrar(); alGuardar();
  });
}
