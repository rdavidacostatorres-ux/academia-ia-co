const dialog = document.getElementById('loginDialog');
const form = document.getElementById('publicLoginForm');
const status = document.getElementById('loginStatus');
const submit = form.querySelector('button[type="submit"]');
const toggle = document.getElementById('toggleRegistration');
const { nombres, apellidos, cedula, email, password } = form.elements;
let clientPromise;
let busy = false;
let registering = false;
const destination = new URL('class.html', window.location.href).href;

function client() {
  return clientPromise ??= import('./supabase-client.js').then(module => module.supabase)
    .catch(error => { clientPromise = null; throw error; });
}

function openLogin(event) {
  event?.preventDefault();
  status.textContent = '';
  if (!dialog.open) dialog.showModal();
  document.getElementById('publicLoginEmail').focus();
}
document.querySelectorAll('[data-login]').forEach(button => button.addEventListener('click', openLogin));
document.getElementById('closeLogin').addEventListener('click', () => dialog.close());
toggle.addEventListener('click', () => setRegistrationMode(!registering));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
if (location.hash === '#login') openLogin();

function setRegistrationMode(enabled) {
  registering = enabled;
  document.getElementById('registrationName').hidden = !enabled;
  for (const campo of [nombres, apellidos, cedula]) {
    campo.disabled = !enabled;
    campo.required = enabled;
  }
  password.required = enabled;
  password.minLength = enabled ? 8 : 0;
  password.autocomplete = enabled ? 'new-password' : 'current-password';
  password.value = '';
  document.getElementById('publicLoginTitle').textContent = enabled ? 'Crear cuenta de estudiante' : 'Iniciar sesión';
  document.getElementById('loginDescription').textContent = enabled
    ? 'Una vez creada la cuenta, el equipo del aula puede matricularte en tus cursos.'
    : 'Ingresa para continuar con tus cursos.';
  document.getElementById('loginHelp').textContent = enabled
    ? 'Usa una contraseña de al menos 8 caracteres.'
    : 'Si prefieres recibir un enlace por correo, deja la contraseña vacía.';
  submit.textContent = enabled ? 'Crear cuenta' : 'Iniciar sesión';
  toggle.textContent = enabled ? 'Ya tengo una cuenta' : 'Crear cuenta de estudiante';
  status.textContent = '';
  (enabled ? nombres : email).focus();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  if (registering && (!nombres.value.trim() || !apellidos.value.trim())) {
    status.textContent = 'Escribe tus nombres y apellidos completos, como aparecen en tu documento.';
    (nombres.value.trim() ? apellidos : nombres).focus();
    return;
  }
  const cedulaLimpia = cedula.value.replace(/\D/g, '');
  if (registering && (cedulaLimpia.length < 5 || cedulaLimpia.length > 11)) {
    status.textContent = 'Escribe tu número de cédula (solo números).';
    cedula.focus();
    return;
  }
  busy = true;
  toggle.disabled = true;
  submit.disabled = true;
  submit.textContent = registering ? 'Creando cuenta…' : 'Ingresando…';
  status.textContent = '';
  try {
    const supabase = await client();
    const credentials = { email: email.value.trim().toLowerCase(), password: password.value };
    if (registering) {
      const { data, error } = await supabase.auth.signUp({
        ...credentials,
        options: {
          data: {
            nombre: `${nombres.value.trim()} ${apellidos.value.trim()}`,
            nombres: nombres.value.trim(), apellidos: apellidos.value.trim(), cedula: cedulaLimpia
          },
          emailRedirectTo: destination
        }
      });
      if (error) throw error;
      if (data.session) {
        location.assign(destination);
      } else {
        setRegistrationMode(false);
        status.textContent = 'Revisa tu correo para confirmar tu cuenta. Si ya tienes una cuenta, puedes iniciar sesión.';
      }
      return;
    }
    const result = credentials.password
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signInWithOtp({ email: credentials.email, options: { emailRedirectTo: destination, shouldCreateUser: false } });
    if (result.error) throw result.error;
    if (credentials.password && result.data?.session) {
      location.assign(destination);
    } else if (credentials.password) {
      throw new Error('No se pudo confirmar la sesión. Intenta nuevamente.');
    } else {
      status.textContent = 'Revisa tu correo. El enlace te llevará directamente al aula virtual.';
    }
  } catch (error) {
    const authMessages = {
      signup_disabled: 'El registro está deshabilitado. Contacta al equipo del aula para obtener una cuenta.',
      weak_password: 'La contraseña no cumple los requisitos de seguridad.',
      email_not_confirmed: 'Confirma tu correo antes de iniciar sesión.',
      over_email_send_rate_limit: 'Espera unos minutos antes de solicitar otro correo.',
      user_already_exists: 'Ya tienes una cuenta. Puedes iniciar sesión.'
    };
    status.textContent = authMessages[error.code] || (error.message === 'Invalid login credentials'
      ? 'Correo o contraseña incorrectos. Intenta nuevamente.'
      : registering
        ? 'No se pudo crear la cuenta. Revisa los datos e intenta nuevamente.'
        : 'No se pudo iniciar sesión. Revisa tus datos e intenta nuevamente.');
  } finally {
    busy = false;
    toggle.disabled = false;
    submit.disabled = false;
    submit.textContent = registering ? 'Crear cuenta' : 'Iniciar sesión';
  }
});
