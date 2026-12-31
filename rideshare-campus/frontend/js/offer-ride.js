import {
  apiRequest,
  clearSession,
  getInitials,
  performLogout,
  saveSession
} from './api.js';

const sidebar = document.querySelector('#sidebar');
const backdrop = document.querySelector('#sidebar-backdrop');
document.querySelector('#mobile-menu-btn')?.addEventListener('click', () => {
  sidebar.classList.add('open');
  backdrop.classList.add('open');
});
document.querySelector('#sidebar-close')?.addEventListener('click', () => {
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
});
backdrop?.addEventListener('click', () => {
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
});
document.querySelector('#sidebar-logout')?.addEventListener('click', () => performLogout(false));

const form = document.querySelector('#offer-ride-form');
const submitBtn = document.querySelector('#ride-submit');
const alertEl = document.querySelector('#offer-alert');
const alertText = document.querySelector('#offer-alert-text');

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;
  submitBtn.disabled = true;
  const fd = new FormData(form);

  try {
    await apiRequest('/api/rides', {
      method: 'POST',
      body: JSON.stringify({
        origin: String(fd.get('origin') || '').trim(),
        destination: String(fd.get('destination') || '').trim(),
        departureAt: new Date(fd.get('departureAt')).toISOString(),
        seatsAvailable: Number(fd.get('seatsAvailable')),
        distanceKm: Number(fd.get('distanceKm')),
        costShare: Number(fd.get('costShare')),
        vehicleModel: String(fd.get('vehicleModel') || '').trim()
      })
    });
    showAlert('Ride published! Redirecting to Find a Ride…', 'success');
    setTimeout(() => {
      window.location.href = '/find-ride';
    }, 800);
  } catch (error) {
    showAlert(error.message, 'error');
    submitBtn.disabled = false;
  }
});

(async () => {
  try {
    const data = await apiRequest('/api/auth/me');
    saveSession({ user: data.user }, true);
    document.querySelector('#topbar-avatar').textContent = getInitials(data.user.fullName || data.user.email);
    document.querySelector('#topbar-name').textContent = data.user.fullName?.split(' ')[0] || 'Student';
    const domain = data.user.emailDomain || data.user.email.split('@')[1] || 'Campus';
    document.querySelector('#topbar-college').textContent = domain.split('.')[0].toUpperCase();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/offer-ride';
    }
  }
})();
