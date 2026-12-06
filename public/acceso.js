const byId = (id) => document.getElementById(id);

let mode = location.pathname === '/registro' ? 'register' : 'login';

async function api(name, data) {
  const response = await fetch('/api/' + name, data ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    keepalive: true,
  } : {});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Servicio no disponible');
  return result;
}

function resetPasswordVisibility() {
  for (const button of document.querySelectorAll('.password-toggle')) {
    const input = byId(button.dataset.target);
    if (!input) continue;
    input.type = 'password';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', button.dataset.target === 'confirm-password'
      ? 'Mostrar confirmación de contraseña'
      : 'Mostrar contraseña');
    button.querySelector('.eye-open').hidden = false;
    button.querySelector('.eye-closed').hidden = true;
  }
}

function applyMode(nextMode, updateUrl = true) {
  mode = nextMode === 'register' ? 'register' : 'login';
  const isRegister = mode === 'register';

  byId('tab-login').setAttribute('aria-selected', String(!isRegister));
  byId('tab-register').setAttribute('aria-selected', String(isRegister));

  document.title = (isRegister ? 'Registrarse' : 'Iniciar sesión') + ' · EcoRuta Oaxaca';
  byId('auth-title').textContent = isRegister ? 'Crear cuenta' : 'Iniciar sesión';
  byId('auth-subtitle').textContent = isRegister
    ? 'Regístrate para confirmar qué residuos reciben los centros de acopio.'
    : 'Ingresa con tu cuenta para confirmar los residuos recibidos en cada centro.';

  byId('user-hint').hidden = !isRegister;
  byId('password-hint').hidden = !isRegister;
  byId('confirm-field').hidden = !isRegister;

  const passwordInput = byId('password');
  const confirmInput = byId('confirm-password');
  passwordInput.autocomplete = isRegister ? 'new-password' : 'current-password';
  passwordInput.placeholder = isRegister ? 'Mínimo 12 caracteres' : 'Ingresa tu contraseña';
  confirmInput.required = isRegister;
  if (!isRegister) confirmInput.value = '';

  byId('submit-btn').textContent = isRegister ? 'Crear cuenta' : 'Entrar';
  byId('auth-status').textContent = '';
  byId('auth-status').classList.remove('error', 'success');

  const switchContainer = byId('auth-switch');
  switchContainer.replaceChildren();
  const prompt = document.createTextNode(isRegister ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? ');
  const switchLink = document.createElement('a');
  switchLink.href = isRegister ? '/login' : '/registro';
  switchLink.textContent = isRegister ? 'Inicia sesión' : 'Regístrate aquí';
  switchLink.addEventListener('click', (event) => {
    event.preventDefault();
    applyMode(isRegister ? 'login' : 'register');
  });
  switchContainer.append(prompt, switchLink);

  resetPasswordVisibility();

  if (updateUrl) {
    const targetPath = isRegister ? '/registro' : '/login';
    if (location.pathname !== targetPath) {
      history.replaceState(null, '', targetPath);
    }
  }
}

for (const button of document.querySelectorAll('.password-toggle')) {
  button.addEventListener('click', () => {
    const input = byId(button.dataset.target);
    if (!input) return;
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    button.setAttribute('aria-pressed', String(!showing));
    const base = button.dataset.target === 'confirm-password' ? 'confirmación de contraseña' : 'contraseña';
    button.setAttribute('aria-label', (showing ? 'Mostrar ' : 'Ocultar ') + base);
    button.querySelector('.eye-open').hidden = !showing;
    button.querySelector('.eye-closed').hidden = showing;
    input.focus();
  });
}

byId('tab-login').addEventListener('click', () => applyMode('login'));
byId('tab-register').addEventListener('click', () => applyMode('register'));

function showSession(account) {
  const signedIn = Boolean(account);
  byId('auth-guest').hidden = signedIn;
  byId('auth-signed-in').hidden = !signedIn;
  if (signedIn) {
    byId('signed-in-text').textContent = account.role === 'admin'
      ? `Has iniciado sesión como administrador (${account.username}).`
      : `Has iniciado sesión como ${account.username}.`;
    const homeLink = byId('auth-signed-in').querySelector('a.button');
    if (homeLink) {
      homeLink.href = account.role === 'admin' ? '/#resultados' : '/';
      homeLink.textContent = account.role === 'admin' ? 'Ir al panel de administración' : 'Ir al directorio';
    }
  }
}

function setStatus(message, type = '') {
  const status = byId('auth-status');
  status.textContent = message;
  status.classList.remove('error', 'success');
  if (type) status.classList.add(type);
}

byId('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const user = byId('user').value.trim();
  const password = byId('password').value;
  const confirmPassword = byId('confirm-password').value;

  if (!user) {
    setStatus('Ingresa tu nombre de usuario.', 'error');
    byId('user').focus();
    return;
  }
  if (!password) {
    setStatus('Ingresa tu contraseña.', 'error');
    byId('password').focus();
    return;
  }
  if (mode === 'register') {
    if (password.length < 12) {
      setStatus('La contraseña debe tener al menos 12 caracteres.', 'error');
      byId('password').focus();
      return;
    }
    if (password !== confirmPassword) {
      setStatus('Las contraseñas no coinciden.', 'error');
      byId('confirm-password').focus();
      return;
    }
  }

  const submitBtn = byId('submit-btn');
  submitBtn.disabled = true;
  setStatus('Un momento…');

  try {
    const endpoint = mode === 'register' ? 'registro' : 'entrar';
    const result = await api(endpoint, { user, password });
    form.reset();
    resetPasswordVisibility();
    const isAdmin = result.account?.role === 'admin';
    setStatus(mode === 'register' ? 'Tu cuenta está lista. Redirigiendo…' : 'Sesión iniciada. Redirigiendo…', 'success');
    window.location.href = isAdmin ? '/#resultados' : '/';
  } catch (error) {
    setStatus(error.message, 'error');
    submitBtn.disabled = false;
  }
});

byId('auth-logout').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api('salir', {});
    showSession(null);
    setStatus('Sesión cerrada.', 'success');
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

applyMode(mode, false);

try {
  const { account } = await api('cuenta');
  showSession(account);
} catch {
  setStatus('El servicio de cuentas no está disponible.', 'error');
}
