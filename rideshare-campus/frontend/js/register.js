import { apiRequest, initMobileNav, saveSession } from './api.js';

initMobileNav();

const form = document.querySelector('#register-form');
const fullNameInput = document.querySelector('#fullName');
const emailInput = document.querySelector('#email');
const departmentInput = document.querySelector('#department');
const passwordInput = document.querySelector('#password');
const passwordToggle = document.querySelector('#password-toggle');
const eyeIcon = document.querySelector('#eye-icon');
const submitBtn = document.querySelector('#register-submit');
const submitText = document.querySelector('#register-submit-text');

const fullNameError = document.querySelector('#fullName-error');
const emailError = document.querySelector('#email-error');
const passwordError = document.querySelector('#password-error');
const formAlert = document.querySelector('#form-alert');
const formAlertText = document.querySelector('#form-alert-text');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function showAlert(message, type = 'error') {
  formAlert.className = `alert alert-${type}`;
  formAlertText.textContent = message;
  formAlert.hidden = false;
}

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  input.classList.toggle('invalid', Boolean(message));
}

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

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  if (isLoading) {
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    const label = document.createElement('span');
    label.textContent = 'Creating account…';
    submitBtn.replaceChildren(spinner, label);
  } else {
    submitBtn.replaceChildren(submitText);
    submitText.textContent = 'Create Account';
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  formAlert.hidden = true;

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();
  const department = departmentInput.value.trim();
  const password = passwordInput.value;

  let valid = true;
  if (fullName.length < 2) {
    setFieldError(fullNameInput, fullNameError, 'Please enter your full name.');
    valid = false;
  } else {
    setFieldError(fullNameInput, fullNameError, '');
  }

  if (!EMAIL_PATTERN.test(email)) {
    setFieldError(emailInput, emailError, 'Please enter a valid College Email ID.');
    valid = false;
  } else {
    setFieldError(emailInput, emailError, '');
  }

  if (password.length < 8) {
    setFieldError(passwordInput, passwordError, 'Password must be at least 8 characters long.');
    valid = false;
  } else {
    setFieldError(passwordInput, passwordError, '');
  }

  if (!valid) return;

  setLoading(true);
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, department, password })
    });
    saveSession(data, true);
    showAlert('Account created! Redirecting to campus rides…', 'success');
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 600);
  } catch (error) {
    showAlert(error.message, 'error');
    setLoading(false);
  }
});
