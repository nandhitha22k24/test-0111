import { apiRequest, getStoredUser, initMobileNav, saveSession } from './api.js';

initMobileNav();

const form = document.querySelector('#login-form');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const rememberInput = document.querySelector('#remember-me');
const passwordToggle = document.querySelector('#password-toggle');
const eyeIcon = document.querySelector('#eye-icon');
const submitBtn = document.querySelector('#login-submit');
const submitText = document.querySelector('#login-submit-text');
const googleBtn = document.querySelector('#google-btn');
const forgotLink = document.querySelector('#forgot-link');

const emailError = document.querySelector('#email-error');
const passwordError = document.querySelector('#password-error');
const formAlert = document.querySelector('#form-alert');
const formAlertText = document.querySelector('#form-alert-text');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
let authConfig = { googleEnabled: false, googleClientId: null, allowedEmailDomains: [] };

function getSafeRedirectTarget() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next') || '/dashboard';
  if (next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/dashboard';
}

// Redirect already-logged-in users to dashboard if desired.
if (getStoredUser()) {
  showAlert('You are already signed in. Log in to switch accounts or visit Find Rides.', 'info');
}

function showAlert(message, type = 'error') {
  formAlert.className = `alert alert-${type}`;
  formAlertText.textContent = message;
  formAlert.hidden = false;
}

function clearAlert() {
  formAlert.hidden = true;
  formAlertText.textContent = '';
}

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  input.classList.toggle('invalid', Boolean(message));
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  if (isLoading) {
    submitText.innerHTML = '';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = 'Signing in…';
    submitBtn.replaceChildren(spinner, label);
  } else {
    submitBtn.replaceChildren(submitText);
    submitText.textContent = 'Login';
  }
}

function validateEmail() {
  const value = emailInput.value.trim().toLowerCase();
  if (!value) {
    setFieldError(emailInput, emailError, 'Please enter your College Email ID.');
    return false;
  }
  if (!EMAIL_PATTERN.test(value)) {
    setFieldError(emailInput, emailError, 'Please enter a valid email address (e.g., name@college.edu).');
    return false;
  }
  if (authConfig.allowedEmailDomains.length > 0) {
    const domain = value.split('@')[1] || '';
    const allowed = authConfig.allowedEmailDomains.some(
      (item) => domain === item || domain.endsWith(`.${item}`)
    );
    if (!allowed) {
      const genericSuffixes = new Set(['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au']);
      const formattedDomains = authConfig.allowedEmailDomains
        .map((item) => (genericSuffixes.has(item) || !item.includes('.') ? `.${item}` : item))
        .join(', ');
      setFieldError(
        emailInput,
        emailError,
        `Use an authorized college email domain (${formattedDomains}).`
      );
      return false;
    }
  }
  setFieldError(emailInput, emailError, '');
  return true;
}

function validatePassword() {
  const value = passwordInput.value;
  if (!value) {
    setFieldError(passwordInput, passwordError, 'Please enter your password.');
    return false;
  }
  if (value.length < 6) {
    setFieldError(passwordInput, passwordError, 'Password must be at least 6 characters.');
    return false;
  }
  setFieldError(passwordInput, passwordError, '');
  return true;
}

// Password visibility toggle
const EYE_OPEN =
  '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />';
const EYE_CLOSED =
  '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.4 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" />';

passwordToggle.addEventListener('click', () => {
  const isHidden = passwordInput.type === 'password';
  passwordInput.type = isHidden ? 'text' : 'password';
  passwordToggle.setAttribute('aria-pressed', String(isHidden));
  passwordToggle.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  eyeIcon.innerHTML = isHidden ? EYE_CLOSED : EYE_OPEN;
});

// Live inline validation
emailInput.addEventListener('blur', validateEmail);
emailInput.addEventListener('input', () => {
  if (emailError.textContent) validateEmail();
});
passwordInput.addEventListener('blur', validatePassword);
passwordInput.addEventListener('input', () => {
  if (passwordError.textContent) validatePassword();
});

// Forgot password helpful message
forgotLink.addEventListener('click', (event) => {
  event.preventDefault();
  showAlert('Please contact your campus RideShare administrator to reset your password.', 'info');
});

// Load backend auth config (for Google Client ID & allowed college email domains)
async function loadAuthConfig() {
  try {
    authConfig = await apiRequest('/api/auth/config');
    if (authConfig.googleEnabled && authConfig.googleClientId) {
      initGoogleSdk(authConfig.googleClientId);
    }
  } catch {
    // Keep defaults if config endpoint is temporarily unreachable.
  }
}

function initGoogleSdk(clientId) {
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.defer = true;
  script.onload = () => {
    if (!window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response) => {
        clearAlert();
        try {
          const data = await apiRequest('/api/auth/google', {
            method: 'POST',
            body: JSON.stringify({ credential: response.credential })
          });
          saveSession(data, rememberInput.checked);
          showAlert('Signed in with Google! Redirecting…', 'success');
          setTimeout(() => {
            window.location.href = '/dashboard';
          }, 500);
        } catch (error) {
          showAlert(error.message, 'error');
        }
      }
    });
  };
  document.head.appendChild(script);
}

// Continue with Google button handler
googleBtn.addEventListener('click', async () => {
  clearAlert();
  if (authConfig.googleEnabled && window.google?.accounts?.id) {
    window.google.accounts.id.prompt();
    return;
  }

  try {
    await apiRequest('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({})
    });
  } catch (error) {
    showAlert(error.message, 'info');
  }
});

// Submit login form to backend
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();

  const isEmailValid = validateEmail();
  const isPasswordValid = validatePassword();

  if (!isEmailValid) {
    emailInput.focus();
    return;
  }
  if (!isPasswordValid) {
    passwordInput.focus();
    return;
  }

  setLoading(true);
  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: emailInput.value.trim().toLowerCase(),
        password: passwordInput.value
      })
    });

    saveSession(data, rememberInput.checked);
    showAlert(`Welcome back, ${data.user.fullName}! Redirecting to campus rides…`, 'success');
    setTimeout(() => {
      window.location.href = getSafeRedirectTarget();
    }, 500);
  } catch (error) {
    showAlert(error.message, 'error');
    setLoading(false);
  }
});

loadAuthConfig();
