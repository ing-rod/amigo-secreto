(() => {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const message = document.getElementById('message');
  const loginButton = document.getElementById('login-button');
  const resetButton = document.getElementById('reset-button');

  const configured =
    window.SUPABASE_URL && window.SUPABASE_URL.startsWith('https://') &&
    window.SUPABASE_PUBLISHABLE_KEY &&
    !window.SUPABASE_PUBLISHABLE_KEY.startsWith('PEGA_');

  if (!configured || !window.supabase?.createClient) {
    message.textContent = 'La pantalla está lista. Falta configurar la conexión con Supabase.';
    return;
  }

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.className = 'message';
    message.textContent = '';
    loginButton.disabled = true;
    loginButton.textContent = 'Entrando…';
    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.value.trim(),
        password: password.value
      });
      if (error) throw error;
      message.className = 'message success';
      message.textContent = 'Acceso correcto. El panel de administración se conectará en el siguiente paso.';
    } catch (error) {
      message.textContent = error.message || 'No se pudo iniciar sesión.';
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = 'Entrar';
    }
  });

  resetButton.addEventListener('click', async () => {
    message.className = 'message';
    if (!email.value.trim()) {
      message.textContent = 'Escribe primero tu correo electrónico.';
      email.focus();
      return;
    }
    try {
      const { error } = await client.auth.resetPasswordForEmail(email.value.trim(), {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      message.className = 'message success';
      message.textContent = 'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.';
    } catch (error) {
      message.textContent = error.message || 'No se pudo enviar el correo de recuperación.';
    }
  });
})();
