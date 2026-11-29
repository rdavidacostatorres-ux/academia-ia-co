const header = document.getElementById('siteHeader');
const menuToggle = document.getElementById('menuToggle');
const navigation = document.getElementById('siteNav');
const contactForm = document.getElementById('contactForm');

function closeMenu() {
  navigation.classList.remove('open');
  document.body.classList.remove('menu-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Abrir menú');
}

function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 12);
}

menuToggle.addEventListener('click', () => {
  const open = navigation.classList.toggle('open');
  document.body.classList.toggle('menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
});

navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    closeMenu();
    menuToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!navigation.classList.contains('open')) return;
  if (!navigation.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
});
window.addEventListener('resize', () => {
  if (window.innerWidth > 920) closeMenu();
});
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

contactForm.addEventListener('submit', () => {
  const button = contactForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Enviando consulta…';
  document.getElementById('formStatus').textContent = 'Estamos enviando tu mensaje.';
});

document.getElementById('currentYear').textContent = new Date().getFullYear();

document.querySelectorAll('[data-course]').forEach(link => {
  link.addEventListener('click', () => {
    const select = document.getElementById('contactCourse');
    select.value = link.dataset.course;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
});
