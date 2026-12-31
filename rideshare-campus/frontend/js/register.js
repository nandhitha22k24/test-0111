import { apiRequest, initMobileNav, saveSession } from './api.js';

initMobileNav();

const form = document.querySelector('#register-form');
const fullNameInput = document.querySelector('#fullName');
const emailInput = document.querySelector('#email');
const studentIdInput = document.querySelector('#studentId');
const passwordInput = document.querySelector('#password');
const confirmPasswordInput = document.querySelector('#confirmPassword');

const passwordToggle = document.querySelector('#password-toggle');
const eyeIconPassword = document.querySelector('#eye-icon-password');
const confirmPasswordToggle = document.querySelector('#confirm-password-toggle');
const eyeIconConfirm = document.querySelector('#eye-icon-confirm');

const submitBtn = document.querySelector('#register-submit');
const submitText = document.querySelector('#register-submit-text');

const fullNameError = document.querySelector('#fullName-error');
const emailError = document.querySelector('#email-error');
const studentIdError = document.querySelector('#studentId-error');
const passwordError = document.querySelector('#password-error');
const confirmPasswordError = document.querySelector('#confirmPassword-error');
const domainHint = document.querySelector('#domain-hint');

const strengthBars = document.querySelectorAll('.strength-bar');
const strengthLabel = document.querySelector('#strength-label');
const ruleItems = {
  length: document.querySelector('[data-rule="length"]'),
  upper: document.querySelector('[data-rule="upper"]'),
  lower: document.querySelector('[data-rule="lower"]'),
  number: document.querySelector('[data-rule="number"]'),
  special: document.querySelector('[data-rule="special"]')
};

const formAlert = document.querySelector('#form-alert');
const formAlertText = document.querySelector('#form-alert-text');

const FULL_NAME_PATTERN = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/-]{3,23}$/;
const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

const EYE_OPEN =
  '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />';
const EYE_CLOSED =
  '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.4 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" />';

let allowedEmailDomains = ['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au'];

function formatDomainList(domains) {
  const genericSuffixes = new Set(['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au']);
  return domains.map((d) => (genericSuffixes.has(d) || !d.includes('.') ? `.${d}` : d)).join(', ');
}

function showAlert(message, type = 'error') {
  formAlert.className = `alert alert-${type}`;
  formAlertText.textContent = message;
  formAlert.hidden = false;
  formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearAlert() {
  formAlert.hidden = true;
  formAlertText.textContent = '';
}

function setFieldState(input, errorEl, errorMessage = '', markValid = false) {
  errorEl.textContent = errorMessage;
  input.classList.toggle('invalid', Boolean(errorMessage));
  input.classList.toggle('valid', !errorMessage && markValid);
  input.setAttribute('aria-invalid', String(Boolean(errorMessage)));
}

function isAuthorizedDomain(email) {
  const domain = email.split('@')[1]?.toLowerCase() || '';
  if (!domain) return false;
  return allowedEmailDomains.some((allowed) => {
    const clean = allowed.toLowerCase().replace(/^\.+/, '');
    return domain === clean || domain.endsWith(`.${clean}`);
  });
}

function validateFullName() {
  const value = fullNameInput.value.trim().replace(/\s+/g, ' ');
  if (!value) {
    setFieldState(fullNameInput, fullNameError, 'Full Name is required.');
    return false;
  }
  if (value.length < 2 || value.length > 80 || !FULL_NAME_PATTERN.test(value)) {
    setFieldState(fullNameInput, fullNameError, 'Enter 2–80 characters using letters, spaces, hyphens, or periods.');
    return false;
  }
  setFieldState(fullNameInput, fullNameError, '', true);
  return true;
}

function validateEmail() {
  const value = emailInput.value.trim().toLowerCase();
  if (!value) {
    setFieldState(emailInput, emailError, 'College Email is required.');
    return false;
  }
  if (!EMAIL_PATTERN.test(value)) {
    setFieldState(emailInput, emailError, 'Enter a valid email address (e.g., student@college.edu).');
    return false;
  }
  if (!isAuthorizedDomain(value)) {
    setFieldState(
      emailInput,
      emailError,
      `Unauthorized email domain. Use an approved college domain (${formatDomainList(allowedEmailDomains)}).`
    );
    return false;
  }
  setFieldState(emailInput, emailError, '', true);
  return true;
}

function validateStudentId() {
  const value = studentIdInput.value.trim().toUpperCase();
  if (!value) {
    setFieldState(studentIdInput, studentIdError, 'Student ID is required.');
    return false;
  }
  if (!STUDENT_ID_PATTERN.test(value)) {
    setFieldState(
      studentIdInput,
      studentIdError,
      'Student ID must be 4–24 characters using letters, numbers, hyphens (-), or slashes (/).'
    );
    return false;
  }
  setFieldState(studentIdInput, studentIdError, '', true);
  return true;
}

function updatePasswordStrength(password) {
  const checks = {
    length: password.length >= 8 && password.length <= 72,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };

  let metCount = 0;
  for (const [key, passed] of Object.entries(checks)) {
    ruleItems[key]?.classList.toggle('met', passed);
    if (passed) metCount += 1;
  }

  let level = 0;
  let cls = '';
  let label = 'Enter password';
  if (password.length > 0) {
    if (metCount <= 2) {
      level = 1;
      cls = 'weak';
      label = 'Weak';
    } else if (metCount === 3) {
      level = 2;
      cls = 'fair';
      label = 'Fair';
    } else if (metCount === 4) {
      level = 3;
      cls = 'good';
      label = 'Good';
    } else {
      level = 4;
      cls = 'strong';
      label = 'Strong';
    }
  }

  strengthBars.forEach((bar, index) => {
    bar.className = 'strength-bar';
    if (index < level) {
      bar.classList.add(cls);
    }
  });
  strengthLabel.textContent = label;
}

function validatePassword() {
  const value = passwordInput.value;
  updatePasswordStrength(value);

  if (!value) {
    setFieldState(passwordInput, passwordError, 'Password is required.');
    return false;
  }
  if (!STRONG_PASSWORD_PATTERN.test(value)) {
    setFieldState(
      passwordInput,
      passwordError,
      'Use 8–72 chars with uppercase, lowercase, a number, and a symbol.'
    );
    return false;
  }
  setFieldState(passwordInput, passwordError, '', true);
  return true;
}

function validateConfirmPassword() {
  const value = confirmPasswordInput.value;
  if (!value) {
    setFieldState(confirmPasswordInput, confirmPasswordError, 'Please confirm your password.');
    return false;
  }
  if (value !== passwordInput.value) {
    setFieldState(confirmPasswordInput, confirmPasswordError, 'Passwords do not match.');
    return false;
  }
  setFieldState(confirmPasswordInput, confirmPasswordError, '', true);
  return true;
}

function bindPasswordToggle(button, input, iconEl, showLabel, hideLabel) {
  button.addEventListener('click', () => {
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(isHidden));
    button.setAttribute('aria-label', isHidden ? hideLabel : showLabel);
    iconEl.innerHTML = isHidden ? EYE_CLOSED : EYE_OPEN;
  });
}

bindPasswordToggle(passwordToggle, passwordInput, eyeIconPassword, 'Show password', 'Hide password');
bindPasswordToggle(
  confirmPasswordToggle,
  confirmPasswordInput,
  eyeIconConfirm,
  'Show confirm password',
  'Hide confirm password'
);

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  if (isLoading) {
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = 'Registering…';
    submitBtn.replaceChildren(spinner, label);
  } else {
    submitBtn.replaceChildren(submitText);
    submitText.textContent = 'Register Student Account';
  }
}

// Live validation bindings
fullNameInput.addEventListener('blur', validateFullName);
fullNameInput.addEventListener('input', () => {
  if (fullNameError.textContent || fullNameInput.classList.contains('valid')) validateFullName();
});

emailInput.addEventListener('blur', validateEmail);
emailInput.addEventListener('input', () => {
  if (emailError.textContent || emailInput.classList.contains('valid')) validateEmail();
});

studentIdInput.addEventListener('blur', validateStudentId);
studentIdInput.addEventListener('input', () => {
  if (studentIdError.textContent || studentIdInput.classList.contains('valid')) validateStudentId();
});

passwordInput.addEventListener('input', () => {
  updatePasswordStrength(passwordInput.value);
  if (passwordError.textContent || passwordInput.classList.contains('valid')) validatePassword();
  if (confirmPasswordInput.value) validateConfirmPassword();
});
passwordInput.addEventListener('blur', validatePassword);

confirmPasswordInput.addEventListener('input', () => {
  if (confirmPasswordError.textContent || confirmPasswordInput.classList.contains('valid')) {
    validateConfirmPassword();
  }
});
confirmPasswordInput.addEventListener('blur', validateConfirmPassword);

// Load authorized email domains dynamically from backend
async function loadAuthConfig() {
  try {
    const config = await apiRequest('/api/auth/config');
    if (Array.isArray(config.allowedEmailDomains) && config.allowedEmailDomains.length > 0) {
      allowedEmailDomains = config.allowedEmailDomains;
      domainHint.textContent = `Authorized domains: ${formatDomainList(allowedEmailDomains)}`;
    }
  } catch {
    // Keep safe default domain list in UI; backend still enforces strictly.
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();

  const validations = [
    [validateFullName(), fullNameInput],
    [validateEmail(), emailInput],
    [validateStudentId(), studentIdInput],
    [validatePassword(), passwordInput],
    [validateConfirmPassword(), confirmPasswordInput]
  ];

  const firstInvalid = validations.find(([ok]) => !ok);
  if (firstInvalid) {
    firstInvalid[1].focus();
    return;
  }

  setLoading(true);
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: fullNameInput.value.trim().replace(/\s+/g, ' '),
        email: emailInput.value.trim().toLowerCase(),
        studentId: studentIdInput.value.trim().toUpperCase(),
        password: passwordInput.value,
        confirmPassword: confirmPasswordInput.value
      })
    });

    saveSession(data, true);
    showAlert(
      `Welcome, ${data.user.fullName}! Your Student ID (${data.user.studentId}) is registered. Redirecting…`,
      'success'
    );
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 800);
  } catch (error) {
    showAlert(error.message, 'error');
    setLoading(false);
  }
});

loadAuthConfig();
