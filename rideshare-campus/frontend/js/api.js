const TOKEN_KEY = 'rideshare_campus_token';
const USER_KEY = 'rideshare_campus_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveSession({ token, user }, remember = true) {
  clearSession();
  const storage = remember ? localStorage : sessionStorage;
  if (token) storage.setItem(TOKEN_KEY, token);
  if (user) storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function getInitials(name = 'RS') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Request failed. Please try again.');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export function initMobileNav() {
  const toggle = document.querySelector('#nav-toggle');
  const menu = document.querySelector('#nav-menu');
  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

export function hydrateNavAuth() {
  const actions = document.querySelector('#nav-actions');
  if (!actions) return;

  const user = getStoredUser();
  if (!user) return;

  const initials = getInitials(user.fullName || user.email || 'RS');
  actions.innerHTML = '';

  const chip = document.createElement('a');
  chip.href = '/dashboard';
  chip.className = 'user-chip';
  const avatar = document.createElement('span');
  avatar.className = 'user-avatar';
  avatar.textContent = initials;
  const label = document.createElement('span');
  label.textContent = user.fullName ? user.fullName.split(' ')[0] : 'Dashboard';
  chip.append(avatar, label);

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.className = 'btn btn-outline btn-sm';
  logoutBtn.textContent = 'Log out';
  logoutBtn.addEventListener('click', async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout.
    }
    clearSession();
    window.location.href = '/';
  });

  actions.append(chip, logoutBtn);
}
