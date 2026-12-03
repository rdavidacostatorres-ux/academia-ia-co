// AcademIA · Gestión → Venta en línea
// Qué cursos del catálogo se pueden comprar en la página (carrito + Wompi), a qué precio y en qué curso del aula se matricula.
// El precio es ANTES de IVA: la página y el cobro suman el IVA de la configuración de facturación.
import { supabase, $, $$, esc, cop, toast, mensajeError, dialogo, confirmar, opciones, campo, vacio, chip, S } from './g-base.js';

// Códigos y nombres del catálogo de la portada (inicio.js)
let CATALOGO = [["SAL-01","Primeros auxilios básicos"],["SAL-02","Primeros auxilios psicológicos"],["SAL-03","Soporte Vital Básico (SVB/BLS) y uso del DEA"],["SAL-04","Humanización de los servicios de salud"],["SAL-05","Seguridad del paciente"],["SAL-06","Gestión del duelo"],["SAL-07","Atención integral a víctimas de violencia sexual y de género"],["SAL-08","Atención integral a víctimas de ataques con agentes químicos"],["SAL-09","Atención integral a víctimas del conflicto armado"],["SAL-10","Cuidado integral al adulto mayor"],["SAL-11","Salud mental y manejo de sustancias psicoactivas"],["SAL-12","Manejo del dolor y cuidados paliativos"],["SAL-13","Correcto llenado del certificado de defunción"],["SAL-14","Primeros auxilios avanzados"],["SAL-15","Triage"],["SAL-16","Manejo de hemorragias obstétricas — Código Rojo"],["SAL-17","Conducción de vehículos de emergencia (COVEM)"],["SAL-18","Administración segura de medicamentos"],["SAL-19","Toma y transporte de muestras de laboratorio"],["SAL-20","Manejo de pruebas en punto de atención (POCT)"],["SAL-21","Citología cervicouterina"],["SAL-22","Curso de sutura"],["SAL-23","Electrocardiografía básica y avanzada"],["SAL-24","Soporte Vital Cardiovascular Avanzado (SVCA/ACLS)"],["SAL-25","Soporte Vital en Trauma Prehospitalario (SVT)"],["SAL-26","AIEPI — Atención Integrada a las Enfermedades Prevalentes de la Infancia (clínico y comunitario)"],["SAL-27","Programa Ampliado de Inmunizaciones (PAI)"],["SAL-28","Estrategia IAMII — Instituciones Amigas de la Mujer y la Infancia Integral"],["SAL-29","Diplomado en Urgencias y Emergencias"],["SAL-30","Diplomado en UCI Adulto"],["SAL-31","Diplomado en UCI Pediátrico"],["SAL-32","Diplomado en UCI Neonatal"],["SAL-33","Diplomado en Trauma en Medios Prehospitalarios y Hospitalarios (A.P.H.)"],["EMP-01","Prevención de accidentes y cultura de seguridad"],["EMP-02","Identificación de situaciones de riesgo y actuación preventiva"],["EMP-03","Seguridad y autocuidado en el entorno laboral"],["EMP-04","Salud mental en el entorno laboral"],["EMP-05","Manejo del estrés y situaciones de crisis"],["EMP-06","Comunicación y trabajo en equipo durante emergencias"],["EMP-07","Atención inicial de emergencias y activación del sistema de respuesta"],["EMP-08","Atención de emergencias médicas en entornos laborales"],["EMP-09","Prevención y control de incendios"],["EMP-10","Manejo de extintores y técnicas básicas de extinción"],["EMP-11","Evacuación, organización y respuesta ante emergencias"],["EMP-12","Formación y entrenamiento de brigadas de emergencia"],["EMP-13","Simulacros y ejercicios de respuesta"],["EMP-14","Preparación para emergencias y continuidad de la respuesta institucional"],["SOL-01","Electricidad, normas eléctricas y equipos de protección personal"],["SOL-02","Instalación y mantenimiento de sistemas solares fotovoltaicos aislados"],["SOL-03","Instalación y mantenimiento de sistemas solares fotovoltaicos híbridos"],["SOL-04","Instalación y mantenimiento de sistemas solares fotovoltaicos a red"],["SOL-05","Diseño de sistemas solares fotovoltaicos desde cero"],["SOL-06","Emplazamiento de soportes para sistemas de energía solar fotovoltaica"],["SOL-07","Diseño e instalación de sistemas de bombeo solar"],["AC-01","Introducción a la Inteligencia Artificial"],["AC-02","Gemelos digitales y Machine Learning para mantenimiento predictivo"],["AC-03","Desarrollo de productos mediante plataformas digitales con Onshape"],["AC-04","Control eficiente de sistemas de generación de vapor"],["AC-05","Optimización energética de sistemas basada en ISO 50001"],["AC-06","Medición de huella de carbono para organizaciones"]];
// Si la base tiene el catálogo editable, se usa ese (Gestión → Catálogo de cursos)
supabase.from('catalogo_cursos').select('codigo, nombre').order('codigo').then(({ data }) => { if (data?.length) CATALOGO = data.map(c => [c.codigo, c.nombre]); });
const nombreCatalogo = c => (CATALOGO.find(x => x[0] === c) || [])[1] || '';
const slugDe = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export async function vistaVentaEnLinea(main) {
  const [{ data: ofertas, error }, { data: iva }, { data: pagos }] = await Promise.all([
    supabase.from('oferta_cursos').select('*').order('activo', { ascending: false }).order('nombre'),
    supabase.rpc('iva_actual'),
    supabase.from('pago_items').select('slug, referencia, pagos!inner(estado)').eq('pagos.estado', 'aprobado'),
  ]);
  if (error) throw error;
  const ivaPct = Number(iva) || 0;
  const ventas = {};
  (pagos || []).forEach(p => { ventas[p.slug] = (ventas[p.slug] || 0) + 1; });
  const conIva = n => n + Math.round(n * ivaPct / 100);
  const cursoAula = id => (S.cursos || []).find(c => c.id === id)?.nombre || '';
  const lista = (ofertas || []).filter(o => o.slug !== 'prueba-pago' || o.activo);

  main.innerHTML = `
    <section class="g-seccion">
      <div class="g-cabecera">
        <div><h1>Venta en línea</h1><p>Cursos que se pueden comprar en la página con PSE, Nequi o tarjeta. Al pagar, el estudiante queda matriculado en el curso del aula, recibe su usuario y contraseña provisional y la factura por correo. Los precios se escriben <strong>antes de IVA</strong>; la página y el cobro suman el IVA del ${ivaPct} %.</p></div>
        <div class="g-herramientas"><button type="button" class="g-boton" data-nueva><i class="fas fa-plus" aria-hidden="true"></i> Poner un curso a la venta</button></div>
      </div>
      <div class="g-panel">${lista.length ? `<table class="g-tabla"><thead><tr><th>Curso</th><th>Código en la página</th><th>Matricula en (aula)</th><th class="num">Precio</th><th class="num">Con IVA</th><th>Estado</th><th class="num">Ventas</th><th></th></tr></thead><tbody>${lista.map(o => `<tr>
        <td><strong>${esc(o.nombre)}</strong></td>
        <td>${o.codigo ? esc(o.codigo) : '<span class="g-sub">Sin código: no aparece en la página</span>'}</td>
        <td>${o.curso_id ? esc(cursoAula(o.curso_id) || 'Curso ' + o.curso_id) : '<span class="g-sub">Sin curso</span>'}</td>
        <td class="num">${o.precio_cop ? cop(o.precio_cop) : '—'}</td>
        <td class="num">${o.precio_cop ? cop(conIva(o.precio_cop)) : '—'}</td>
        <td>${o.activo && o.precio_cop > 0 && o.curso_id ? chip('A la venta', 'g-chip-pagada') : chip(o.activo ? 'Incompleto' : 'Pausado')}</td>
        <td class="num">${ventas[o.slug] || 0}</td>
        <td class="g-acciones-fila"><button type="button" class="g-boton g-boton-claro g-boton-chico" data-editar="${esc(o.slug)}">Editar</button></td></tr>`).join('')}</tbody></table>`
        : vacio('fa-shopping-cart', 'Todavía no hay cursos a la venta.', '<button type="button" class="g-boton" data-nueva>Poner un curso a la venta</button>')}</div>
    </section>`;
  const abrir = o => ficha(o, ivaPct, () => vistaVentaEnLinea(main));
  $$('[data-nueva]', main).forEach(b => b.addEventListener('click', () => abrir(null)));
  $$('[data-editar]', main).forEach(b => b.addEventListener('click', () => abrir(lista.find(o => o.slug === b.dataset.editar))));
}

function ficha(o, ivaPct, alGuardar) {
  const nuevo = !o;
  const cursos = (S.cursos || []).map(c => [c.id, c.nombre]);
  const { dlg, form, cerrar } = dialogo({
    titulo: nuevo ? 'Poner un curso a la venta' : 'Editar venta en línea',
    cuerpo: `<datalist id="g-catalogo-codigos">${CATALOGO.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join('')}</datalist>
      <div class="g-rejilla">
        ${campo('Código del curso en la página', `<input name="codigo" list="g-catalogo-codigos" value="${esc(o?.codigo || '')}" placeholder="Ej. AC-01, SAL-03" autocomplete="off">`)}
        ${campo('Nombre que verá el comprador y la factura', `<input name="nombre" required value="${esc(o?.nombre || '')}">`)}
        ${campo('Matricular en el curso del aula', `<select name="curso_id" required>${opciones(cursos, o?.curso_id, 'Elige el curso del aula')}</select>`)}
        ${campo('Precio antes de IVA (COP)', `<input name="precio_cop" type="number" min="1000" step="100" required value="${o?.precio_cop || ''}">`)}
      </div>
      <p class="g-sub" data-total></p>
      <label style="display:flex;gap:8px;align-items:center;font-weight:500;margin:12px 0 4px"><input type="checkbox" name="activo" style="width:auto;min-height:0" ${o ? (o.activo ? 'checked' : '') : 'checked'}> A la venta en la página</label>
      <p class="g-sub">El código une el curso con su ficha en la página; sin código el curso no muestra el botón de compra. Si el curso aún no existe en el aula, créalo primero en el aula virtual; si no está en la página, agrégalo en Gestión educativa → Catálogo de cursos.</p>`,
    pie: `${nuevo ? '' : '<button type="button" class="g-boton g-boton-peligro" data-quitar>Quitar de la venta</button>'}<span style="flex:1"></span>
      <button type="button" class="g-boton g-boton-claro" data-cerrar>Cancelar</button><button type="submit" class="g-boton">Guardar</button>`,
    alEnviar: async (d) => {
      const precio = Math.round(Number(d.precio_cop));
      const codigo = String(d.codigo || '').trim().toUpperCase() || null;
      const fila = { nombre: String(d.nombre).trim(), curso_id: Number(d.curso_id) || null, precio_cop: precio > 0 ? precio : null,
        activo: !!form.elements.activo.checked, codigo, actualizado_en: new Date().toISOString() };
      if (fila.activo && !fila.codigo) throw new Error('Escribe el código del curso en la página (por ejemplo AC-01) para que aparezca el botón de compra.');
      let r;
      if (nuevo) {
        let slug = slugDe(codigo || fila.nombre) || 'curso';
        const { data: ya } = await supabase.from('oferta_cursos').select('slug').eq('slug', slug).maybeSingle();
        if (ya) slug += '-' + Date.now().toString(36).slice(-4);
        r = await supabase.from('oferta_cursos').insert({ slug, ...fila });
      } else r = await supabase.from('oferta_cursos').update(fila).eq('slug', o.slug);
      if (r.error) throw new Error(/codigo/.test(r.error.message) ? 'Ese código ya está asignado a otro curso a la venta.' : mensajeError(r.error));
      toast(fila.activo ? 'Curso a la venta en la página' : 'Cambios guardados');
      cerrar(); alGuardar();
    },
  });
  const total = $('[data-total]', dlg), precio = form.elements.precio_cop, cod = form.elements.codigo, nom = form.elements.nombre;
  const pintar = () => { const n = Math.round(Number(precio.value)) || 0; total.textContent = n ? `El comprador paga ${cop(n + Math.round(n * ivaPct / 100))} (incluye IVA del ${ivaPct} %: ${cop(Math.round(n * ivaPct / 100))}).` : ''; };
  precio.addEventListener('input', pintar); pintar();
  cod.addEventListener('change', () => { const n = nombreCatalogo(cod.value.trim().toUpperCase()); if (n && !nom.value.trim()) nom.value = n; });
  $('[data-quitar]', dlg)?.addEventListener('click', async () => {
    if (!await confirmar('Quitar de la venta', 'El curso deja de mostrar el botón de compra. Los pagos y matrículas anteriores no cambian.', 'Quitar', false)) return;
    const { error } = await supabase.from('oferta_cursos').update({ activo: false, actualizado_en: new Date().toISOString() }).eq('slug', o.slug);
    if (error) return toast(mensajeError(error), true);
    toast('Curso quitado de la venta'); cerrar(); alGuardar();
  });
}
