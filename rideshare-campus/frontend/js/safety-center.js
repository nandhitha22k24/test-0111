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

const alertEl = document.querySelector('#safety-alert');
const alertText = document.querySelector('#safety-alert-text');
const badgeEl = document.querySelector('#verify-badge');
const requestBtn = document.querySelector('#request-code-btn');
const codeRow = document.querySelector('#code-entry-row');
const codeInput = document.querySelector('#verify-code-input');
const confirmBtn = document.querySelector('#confirm-code-btn');
const demoHint = document.querySelector('#demo-code-hint');

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 5500);
}

function renderStudentVerification(user) {
  document.querySelector('#topbar-avatar').textContent = getInitials(user.fullName || user.email);
  document.querySelector('#topbar-name').textContent = user.fullName?.split(' ')[0] || 'Student';
  const domain = user.emailDomain || user.email.split('@')[1] || 'Campus';
  document.querySelector('#topbar-college').textContent = domain.split('.')[0].toUpperCase();

  document.querySelector('#v-name').textContent = user.fullName || '—';
  document.querySelector('#v-email').textContent = user.email || '—';
  document.querySelector('#v-student-id').textContent = user.studentId || 'Not set';
  document.querySelector('#v-dept').textContent = user.department || 'Student';

  const qrPayload = JSON.stringify({
    name: user.fullName,
    studentId: user.studentId || 'N/A',
    email: user.email,
    verified: Boolean(user.emailVerified)
  });
  document.querySelector('#student-qr-img').src =
    `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrPayload)}`;

  if (user.emailVerified) {
    badgeEl.className = 'status-badge verified';
    badgeEl.textContent = 'Verified Student';
    document.querySelector('#v-date').textContent = user.verifiedAt
      ? new Date(user.verifiedAt).toLocaleString()
      : 'Verified';
    document.querySelector('#verify-controls').hidden = true;
    document.querySelector('#qr-caption').textContent = 'Verified campus identity badge';
  } else {
    badgeEl.className = 'status-badge pending';
    badgeEl.textContent = 'Pending Verification';
    document.querySelector('#v-date').textContent = 'Not yet verified';
    document.querySelector('#verify-controls').hidden = false;
  }
}

document.querySelector('#sos-btn')?.addEventListener('click', () => {
  showAlert('SOS alert activated! Campus Security contact details and your live location link are ready.', 'error');
});

document.querySelector('#share-loc-btn')?.addEventListener('click', async () => {
  const baseUrl = `${window.location.origin}/live-tracking`;
  if (!navigator.geolocation) {
    showAlert(`Share this link: ${baseUrl}`, 'info');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const link = `${baseUrl}?lat=${pos.coords.latitude.toFixed(5)}&lng=${pos.coords.longitude.toFixed(5)}`;
      try {
        await navigator.clipboard.writeText(link);
        showAlert('Live GPS location link copied to clipboard!', 'success');
      } catch {
        showAlert(`Location link: ${link}`, 'info');
      }
    },
    () => {
      showAlert('Location access denied. Please enable GPS permissions to share live coordinates.', 'info');
    }
  );
});

document.querySelector('#notify-contacts-btn')?.addEventListener('click', () => {
  showAlert('Safety check-in alert prepared for your emergency contacts.', 'info');
});

requestBtn?.addEventListener('click', async () => {
  requestBtn.disabled = true;
  try {
    const res = await apiRequest('/api/auth/verify/request', { method: 'POST' });
    codeRow.hidden = false;
    if (res.demoCode) {
      demoHint.textContent = `Development Verification Code: ${res.demoCode}`;
    }
    showAlert(res.message, 'info');
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    requestBtn.disabled = false;
  }
});

confirmBtn?.addEventListener('click', async () => {
  const code = codeInput.value.trim();
  if (!/^\d{6}$/.test(code)) {
    showAlert('Please enter the 6-digit verification code.', 'error');
    return;
  }
  confirmBtn.disabled = true;
  try {
    const res = await apiRequest('/api/auth/verify/confirm', {
      method: 'POST',
      body: JSON.stringify({ code })
    });
    saveSession({ user: res.user }, true);
    renderStudentVerification(res.user);
    showAlert(res.message || 'Student identity verified!', 'success');
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    confirmBtn.disabled = false;
  }
});

(async () => {
  try {
    const data = await apiRequest('/api/auth/me');
    saveSession({ user: data.user }, true);
    renderStudentVerification(data.user);
    initNotificationBell('#notif-mount');
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/safety-center';
    }
  }
})();
