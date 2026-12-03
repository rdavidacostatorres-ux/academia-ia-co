// AcademIA · Aula: quien entra con la contraseña provisional del correo de bienvenida
// debe crear su propia contraseña antes de seguir. La marca clave_provisional la pone el pago en línea.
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
.cp-dlg .cp-ayuda{margin:8px 0 0;font-size:13px}
.cp-dlg .cp-msg{margin:12px 0 0;font-size:14px;font-weight:700;color:#a3211a;min-height:1em}
.cp-dlg .cp-msg.ok{color:#1d7a45}
@media(max-width:480px){.cp-dlg{padding:26px 20px}}`;

async function revisar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.user_metadata?.clave_provisional) return;
  if (document.getElementById('cpDlg')) return;

  const estilo = document.createElement('style');
  estilo.textContent = CSS;
  document.head.appendChild(estilo);
  const dlg = document.createElement('dialog');
  dlg.className = 'cp-dlg';
  dlg.id = 'cpDlg';
  dlg.setAttribute('aria-labelledby', 'cpTitulo');
  dlg.innerHTML = `
    <form id="cpForm" novalidate>
      <h2 id="cpTitulo">Crea tu contraseña</h2>
      <p>Entraste con la contraseña provisional que te enviamos por correo. Para proteger tu cuenta, crea ahora la tuya.</p>
      <label for="cpClave">Nueva contraseña</label>
      <input id="cpClave" type="password" autocomplete="new-password" minlength="8" required>
      <p class="cp-ayuda">Mínimo 8 caracteres, con letras y números.</p>
      <label for="cpClave2">Repite la contraseña</label>
      <input id="cpClave2" type="password" autocomplete="new-password" minlength="8" required>
      <button type="submit">Guardar y entrar al aula</button>
      <p class="cp-msg" id="cpMsg" role="alert"></p>
    </form>`;
  document.body.appendChild(dlg);
  let listo = false;
  dlg.addEventListener('cancel', (e) => e.preventDefault()); // no se cierra con Escape
  dlg.addEventListener('close', () => { if (!listo) dlg.showModal(); }); // ni aunque el navegador lo fuerce
  dlg.showModal();
  const form = dlg.querySelector('form'), msg = dlg.querySelector('#cpMsg'), boton = dlg.querySelector('button');
  const c1 = dlg.querySelector('#cpClave'), c2 = dlg.querySelector('#cpClave2');
  c1.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.className = 'cp-msg';
    const v = c1.value;
    if (v.length < 8 || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(v) || !/\d/.test(v)) { msg.textContent = 'Usa mínimo 8 caracteres, con letras y números.'; c1.focus(); return; }
    if (v !== c2.value) { msg.textContent = 'Las dos contraseñas no coinciden.'; c2.focus(); return; }
    boton.disabled = true; boton.textContent = 'Guardando…'; msg.textContent = '';
    const { error } = await supabase.auth.updateUser({ password: v, data: { clave_provisional: false } });
    if (error) {
      boton.disabled = false; boton.textContent = 'Guardar y entrar al aula';
      msg.textContent = /same|different|igual/i.test(error.message)
        ? 'La nueva contraseña debe ser distinta de la provisional.'
        : 'No pudimos guardar la contraseña. Intenta de nuevo.';
      return;
    }
    listo = true;
    msg.className = 'cp-msg ok'; msg.textContent = 'Listo. Tu contraseña quedó guardada.';
    setTimeout(() => dlg.close(), 900);
  });
}

revisar();
supabase.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_IN') revisar(); });
