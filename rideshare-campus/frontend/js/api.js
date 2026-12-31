const USER_KEY = 'rideshare_campus_user';

export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Auth token is stored in an HttpOnly cookie set by the backend (immune to XSS).
// Only non-sensitive user display metadata is cached client-side for the navbar.
export function saveSession({ user }, remember = true) {
  clearSession();
  const storage = remember ? localStorage : sessionStorage;
  if (user) {
    storage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearSession() {
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(USER_KEY);
  // Clean up any legacy token keys
  localStorage.removeItem('rideshare_campus_token');
  sessionStorage.removeItem('rideshare_campus_token');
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
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(path, {
    credentials: 'include',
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
    error.code = data.code;
    error.data = data;
    throw error;
  }

  return data;
}

export async function performLogout(allDevices = false) {
  try {
    await apiRequest(allDevices ? '/api/auth/logout-all' : '/api/auth/logout', {
      method: 'POST'
    });
  } catch {
    // Clear local metadata even if server session is already gone.
  }
  clearSession();
  window.location.href = '/login';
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
  logoutBtn.addEventListener('click', () => performLogout(false));

  actions.append(chip, logoutBtn);
}
