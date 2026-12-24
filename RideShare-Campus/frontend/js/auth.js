(function () {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const formMsg = document.getElementById('formMsg');
  const submitBtn = document.getElementById('submitBtn');

  function setMsg(text, type) {
    formMsg.textContent = text;
    formMsg.className = 'form-msg ' + (type || '');
  }

  function nextUrl() {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (next && next.startsWith('/')) return next;
    return '/';
  }

  if (api.user() && api.token()) {
    window.location.href = nextUrl();
    return;
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setMsg('', '');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Logging in...';
      try {
        const data = await api.post('/auth/login', {
          email: document.getElementById('email').value.trim(),
          password: document.getElementById('password').value,
        });
        api.setAuth(data.token, data.user);
        window.location.href = nextUrl();
      } catch (err) {
        setMsg(err.message || 'Login failed', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Log in';
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setMsg('', '');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      try {
        const data = await api.post('/auth/register', {
          name: document.getElementById('name').value.trim(),
          email: document.getElementById('email').value.trim(),
          phone: document.getElementById('phone').value.trim(),
          password: document.getElementById('password').value,
        });
        api.setAuth(data.token, data.user);
        window.location.href = nextUrl();
      } catch (err) {
        setMsg(err.message || 'Registration failed', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create account';
      }
    });
  }
})();
