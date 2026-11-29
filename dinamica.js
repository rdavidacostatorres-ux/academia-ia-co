// AcademIA · Portada dinámica: barra de progreso, aparición al desplazarse, cifras animadas
// y realce de tarjetas. Respeta "reducir movimiento" del sistema.
(() => {
  const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('dyn');

  /* Barra de progreso de lectura */
  const barra = document.createElement('div');
  barra.className = 'dyn-progreso';
  barra.setAttribute('aria-hidden', 'true');
  document.body.prepend(barra);
  const alDesplazar = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    barra.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  addEventListener('scroll', alDesplazar, { passive: true });
  alDesplazar();

  /* Cifras bajo la portada */
  const hero = document.querySelector('.hero');
  const cursos = document.querySelectorAll('.catalog-card').length;
  const areas = new Set([...document.querySelectorAll('.catalog-meta span:first-child')].map(s => s.textContent.trim())).size;
  if (hero) {
    const cifras = document.createElement('section');
    cifras.className = 'dyn-cifras';
    cifras.setAttribute('aria-label', 'AcademIA en cifras');
    cifras.innerHTML = `
      <div class="container dyn-cifras-grid">
        <div><strong data-contar="${cursos}">${cursos}</strong><span>cursos activos</span></div>
        <div><strong data-contar="${areas}">${areas}</strong><span>áreas de formación</span></div>
        <div><strong data-contar="" id="dynCertificados">—</strong><span>certificados emitidos y verificables</span></div>
        <div><strong>24/7</strong><span>verificación de certificados en línea</span></div>
      </div>`;
    hero.insertAdjacentElement('afterend', cifras);
  }

  const contar = el => {
    const fin = Number(el.dataset.contar);
    if (!Number.isFinite(fin) || el.dataset.contado) return;
    el.dataset.contado = '1';
    if (reducir || fin === 0) { el.textContent = fin; return; }
    const t0 = performance.now(), dur = 1100;
    const paso = t => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  };

  // Certificados emitidos: cifra real desde la base de datos (si está disponible)
  import('./supabase-client.js').then(({ supabase }) => supabase.rpc('estadisticas_publicas')).then(({ data }) => {
    const n = data?.[0]?.certificados_emitidos;
    const el = document.getElementById('dynCertificados');
    if (el && Number.isFinite(n)) {
      el.dataset.contar = n;
      el.textContent = '0';
      if (el.closest('.dyn-visible') || el.getBoundingClientRect().top < innerHeight) contar(el);
    } else if (el) el.closest('div').remove();
  }).catch(() => document.getElementById('dynCertificados')?.closest('div')?.remove());

  /* Aparición al desplazarse, escalonada por grupo */
  const grupos = [
    '.intro-strip-grid > *', '.section-heading', '.catalog-card', '.method-grid article', '.method-photo',
    '.teachers-intro', '.teacher-card', '.verify-layout > *', '.faq-layout > div:first-child', '.faq-list details',
    '.contact-copy', '.contact-form', '.dyn-cifras-grid > div'
  ];
  const objetivos = [];
  grupos.forEach(sel => document.querySelectorAll(sel).forEach((el, i) => {
    el.classList.add('dyn-aparecer');
    el.style.setProperty('--dyn-retraso', `${Math.min(i, 6) * 80}ms`);
    objetivos.push(el);
  }));
  if (reducir || !('IntersectionObserver' in window)) {
    objetivos.forEach(el => el.classList.add('dyn-visible'));
    document.querySelectorAll('[data-contar]').forEach(contar);
  } else {
    const io = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('dyn-visible');
      e.target.querySelectorAll?.('[data-contar]').forEach(contar);
      io.unobserve(e.target);
    }), { threshold: .14, rootMargin: '0px 0px -40px 0px' });
    objetivos.forEach(el => io.observe(el));
  }

  /* Realce de tarjetas que sigue al puntero (solo con mouse) */
  if (!reducir && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.catalog-card, .teacher-card').forEach(card => {
      card.classList.add('dyn-brillo');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--dyn-x', `${e.clientX - r.left}px`);
        card.style.setProperty('--dyn-y', `${e.clientY - r.top}px`);
      });
    });
    const foto = document.querySelector('.hero-visual img');
    if (foto) addEventListener('scroll', () => {
      if (scrollY < innerHeight) foto.style.transform = `scale(1.04) translateY(${scrollY * 0.06}px)`;
    }, { passive: true });
  }
})();
