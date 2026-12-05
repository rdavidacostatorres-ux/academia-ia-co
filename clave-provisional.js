// AcademIA · Contraseñas del aula y de Gestión.
// 1) Quien entra con una contraseña provisional (correo de bienvenida del pago en línea o cuenta creada
//    desde Gestión) debe crear la suya antes de seguir. La marca es user_metadata.clave_provisional.
// 2) Cualquier usuario puede cambiar su contraseña cuando quiera con el botón "Cambiar contraseña".
import { supabase } from './supabase-client.js';

const CSS = `
.cp-dlg{width:min(440px,calc(100% - 32px));border:0;border-radius:22px;padding:32px;background:#fff;color:#25262c;font-family:Manrope,system-ui,sans-serif;box-shadow:0 40px 90px -30px #00000080}
.cp-dlg::backdrop{background:#15161bd9}
.cp-dlg h2{margin:0 0 8px;font-size:24px;line-height:1.2}
.cp-dlg p{margin:0 0 18px;color:#5f626c;font-size:15px;line-height:1.5}
.cp-dlg label{display:block;margin:12px 0 6px;font-size:14px;font-weight:700}
.cp-dlg input{width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;border:1.5px solid #cfd1d8;border-radius:12px;font:600 16px Manrope,system-ui,sans-serif;color:#25262c}
.cp-dlg input:focus{outline:none;border-color:#25262c}
.cp-dlg button{width:100%;margin-top:20px;min-height:50px;border:0;border-radius:999px;background:#a92b32;color:#fff;font:800 16px Manrope,system-ui,sans-serif;cursor:pointer}
.cp-dlg button:hover{background:#852027}.cp-dlg button:disabled{opacity:.6;cursor:progress}
.cp-dlg button.cp-cancelar{margin-top:10px;background:transparent;color:#25262c;border:1.5px solid #cfd1d8}
.cp-dlg button.cp-cancelar:hover{background:#f3f3f5}
.cp-dlg .cp-ayuda{margin:8px 0 0;font-size:13px}
.cp-dlg .cp-msg{margin:12px 0 0;font-size:14px;font-weight:700;color:#a3211a;min-height:1em}
.cp-dlg .cp-msg.ok{color:#1d7a45}
@media(max-width:480px){.cp-dlg{padding:26px 20px}}`;

let estiloPuesto = false;
function ponerEstilo() {
  if (estiloPuesto) return;
  const estilo = document.createElement('style');
  estilo.textContent = CSS;
  document.head.appendChild(estilo);
  estiloPuesto = true;
}

// forzado = true: contraseña provisional, no se puede cerrar ni se pide la actual.
export async function abrirCambioClave({ forzado = false } = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  if (document.getElementById('cpDlg')) return;
  ponerEstilo();
  const dlg = document.createElement('dialog');
  dlg.className = 'cp-dlg';
  dlg.id = 'cpDlg';
  dlg.setAttribute('aria-labelledby', 'cpTitulo');
  dlg.innerHTML = `
    <form id="cpForm" novalidate>
      <h2 id="cpTitulo">${forzado ? 'Crea tu contraseña' : 'Cambiar contraseña'}</h2>
      <p>${forzado
        ? 'Entraste con una contraseña provisional. Para proteger tu cuenta, crea ahora la tuya.'
        : 'Escribe tu contraseña actual y la nueva.'}</p>
      ${forzado ? '' : `<label for="cpActual">Contraseña actual</label>
      <input id="cpActual" type="password" autocomplete="current-password" required>`}
      <label for="cpClave">Nueva contraseña</label>
      <input id="cpClave" type="password" autocomplete="new-password" minlength="8" required>
      <p class="cp-ayuda">Mínimo 8 caracteres, con letras y números.</p>
      <label for="cpClave2">Repite la nueva contraseña</label>
      <input id="cpClave2" type="password" autocomplete="new-password" minlength="8" required>
      <button type="submit">${forzado ? 'Guardar y entrar' : 'Guardar contraseña'}</button>
      ${forzado ? '' : '<button type="button" class="cp-cancelar">Cancelar</button>'}
      <p class="cp-msg" id="cpMsg" role="alert"></p>
    </form>`;
  document.body.appendChild(dlg);
  let listo = false;
  if (forzado) {
    dlg.addEventListener('cancel', (e) => e.preventDefault());               // no se cierra con Escape
    dlg.addEventListener('close', () => { if (!listo) dlg.showModal(); });   // ni aunque el navegador lo fuerce
  } else {
    dlg.addEventListener('close', () => dlg.remove());
    dlg.querySelector('.cp-cancelar').addEventListener('click', () => dlg.close());
  }
  dlg.showModal();
  const form = dlg.querySelector('form'), msg = dlg.querySelector('#cpMsg');
  const boton = dlg.querySelector('button[type="submit"]');
  const actual = dlg.querySelector('#cpActual'), c1 = dlg.querySelector('#cpClave'), c2 = dlg.querySelector('#cpClave2');
  (actual || c1).focus();
  const textoBoton = boton.textContent;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.className = 'cp-msg';
    const v = c1.value;
    if (actual && !actual.value) { msg.textContent = 'Escribe tu contraseña actual.'; actual.focus(); return; }
    if (v.length < 8 || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(v) || !/\d/.test(v)) { msg.textContent = 'Usa mínimo 8 caracteres, con letras y números.'; c1.focus(); return; }
    if (v !== c2.value) { msg.textContent = 'Las dos contraseñas nuevas no coinciden.'; c2.focus(); return; }
    if (actual && actual.value === v) { msg.textContent = 'La nueva contraseña debe ser distinta de la actual.'; c1.focus(); return; }
    boton.disabled = true; boton.textContent = 'Guardando…'; msg.textContent = '';
    const fallar = (texto, foco) => { boton.disabled = false; boton.textContent = textoBoton; msg.textContent = texto; foco?.focus(); };

    if (actual) {
      // Confirma la contraseña actual antes de cambiarla (y renueva la sesión)
      const { data: { session: s } } = await supabase.auth.getSession();
      const { error: errActual } = await supabase.auth.signInWithPassword({ email: s?.user?.email || '', password: actual.value });
      if (errActual) return fallar('La contraseña actual no es correcta.', actual);
    }
    const { error } = await supabase.auth.updateUser({ password: v, data: { clave_provisional: false } });
    if (error) {
      console.warn('Cambio de contraseña:', error.message);
      if (/same|different|igual/i.test(error.message)) return fallar('La nueva contraseña debe ser distinta de la anterior.', c1);
      if (/weak|pwned|leak|compromised|characters/i.test(error.message)) return fallar('Esa contraseña es muy débil o apareció en filtraciones. Elige otra.', c1);
      if (/reauth|nonce|recent/i.test(error.message)) return fallar('Por seguridad, cierra sesión, vuelve a entrar e inténtalo de nuevo.');
      return fallar('No pudimos guardar la contraseña. Intenta de nuevo.');
    }
    listo = true;
    msg.className = 'cp-msg ok'; msg.textContent = 'Listo. Tu contraseña quedó guardada.';
    setTimeout(() => dlg.close(), 900);
  });
}

// Botón "Cambiar contraseña" junto a "Cerrar sesión" (aula) o en la barra de Gestión
function ponerBoton(session) {
  const existente = document.getElementById('cambiarClaveBtn');
  if (!session) { if (existente) existente.style.display = 'none'; return; }
  if (existente) { existente.style.display = ''; return; }
  const logout = document.getElementById('logoutBtn');
  const btn = document.createElement('button');
  btn.id = 'cambiarClaveBtn';
  btn.type = 'button';
  btn.innerHTML = '<i class="fas fa-key" aria-hidden="true"></i> Cambiar contraseña';
  btn.addEventListener('click', () => abrirCambioClave());
  if (logout) {
    btn.className = logout.className;          // mismo estilo que "Cerrar sesión"
    logout.insertAdjacentElement('beforebegin', btn);
  } else {
    const ancla = document.querySelector('.g-top-derecha a[href="class.html"]');
    if (!ancla) return;
    btn.className = ancla.className;
    ancla.insertAdjacentElement('beforebegin', btn);
  }
}

async function revisar() {
  const { data: { session } } = await supabase.auth.getSession();
  ponerBoton(session);
  if (session?.user?.user_metadata?.clave_provisional) abrirCambioClave({ forzado: true });
}

window.abrirCambioClave = abrirCambioClave;
revisar();
supabase.auth.onAuthStateChange((evento) => {
  if (evento === 'SIGNED_IN' || evento === 'INITIAL_SESSION') revisar();
  if (evento === 'SIGNED_OUT') ponerBoton(null);
});
