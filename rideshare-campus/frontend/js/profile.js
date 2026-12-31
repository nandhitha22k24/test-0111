import { apiRequest, clearSession, getInitials, performLogout, saveSession } from './api.js';
import { initNotificationBell } from './notifications.js';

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

const alertEl = document.querySelector('#profile-alert');
const alertText = document.querySelector('#profile-alert-text');
const form = document.querySelector('#edit-profile-form');
const saveBtn = document.querySelector('#save-profile-btn');

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 4500);
}

function formatCurrency(val) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number(val || 0));
}

function renderProfile(user) {
  const initials = getInitials(user.fullName || user.email);
  document.querySelector('#topbar-avatar').textContent = initials;
  document.querySelector('#topbar-name').textContent = user.fullName?.split(' ')[0] || 'Student';
  const domain = user.emailDomain || user.email.split('@')[1] || 'Campus';
  document.querySelector('#topbar-college').textContent = domain.split('.')[0].toUpperCase();

  document.querySelector('#profile-full-name').textContent = user.fullName || 'Student';
  document.querySelector('#profile-email').textContent = user.email || '';

  const avatarWrap = document.querySelector('#profile-avatar-wrap');
  avatarWrap.replaceChildren();
  if (user.profilePicture) {
    const img = document.createElement('img');
    img.src = user.profilePicture;
    img.alt = user.fullName;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    avatarWrap.append(img);
  } else {
    avatarWrap.textContent = initials;
  }

  const badge = document.querySelector('#profile-verify-badge');
  if (user.emailVerified) {
    badge.className = 'status-badge verified';
    badge.textContent = 'Verified Student';
  } else {
    badge.className = 'status-badge pending';
    badge.textContent = 'Pending Verification';
  }

  document.querySelector('#edit-fullName').value = user.fullName || '';
  document.querySelector('#edit-department').value = user.department || '';
  document.querySelector('#edit-avatar').value = user.profilePicture || '';
}

async function loadSummary() {
  const [statsData, walletData] = await Promise.all([
    apiRequest('/api/dashboard/stats'),
    apiRequest('/api/wallet')
  ]);
  const totalRides =
    (statsData.myActivity?.ridesPosted || 0) + (statsData.myActivity?.activeBookings || 0);
  document.querySelector('#p-total-rides').textContent = String(totalRides);
  document.querySelector('#p-money-saved').textContent = formatCurrency(statsData.stats?.totalSavings || 0);
  document.querySelector('#p-co2').textContent = `${Number(statsData.stats?.co2SavedKg || 0).toFixed(1)} kg`;
  document.querySelector('#p-fuel').textContent = formatCurrency(walletData.totals?.fuelContributions || 0);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  saveBtn.disabled = true;
  try {
    const res = await apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        fullName: document.querySelector('#edit-fullName').value.trim(),
        department: document.querySelector('#edit-department').value.trim(),
        profilePicture: document.querySelector('#edit-avatar').value.trim()
      })
    });
    saveSession({ user: res.user }, true);
    renderProfile(res.user);
    showAlert(res.message || 'Profile updated!', 'success');
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

(async () => {
  try {
    const data = await apiRequest('/api/auth/me');
    saveSession({ user: data.user }, true);
    renderProfile(data.user);
    initNotificationBell('#notif-mount');
    await loadSummary();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/profile';
    }
  }
})();
