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

const alertEl = document.querySelector('#review-alert');
const alertText = document.querySelector('#review-alert-text');
const listEl = document.querySelector('#reviews-list');
const selectEl = document.querySelector('#review-ride');
const form = document.querySelector('#review-form');
const submitBtn = document.querySelector('#review-submit');

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 4500);
}

function renderStars(count) {
  const n = Math.max(0, Math.min(5, Math.round(Number(count || 0))));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

async function loadReviews() {
  const data = await apiRequest('/api/reviews');
  document.querySelector('#overall-rating').textContent = `${Number(data.averageRating || 0).toFixed(1)} ★`;
  document.querySelector('#total-reviews').textContent = String(data.totalReviews || 0);

  listEl.replaceChildren();
  const reviews = data.reviews || [];
  if (!reviews.length) {
    listEl.innerHTML = '<p class="empty-state">No reviews yet. Complete a ride to be the first reviewer!</p>';
    return;
  }

  reviews.forEach((rv) => {
    const card = document.createElement('article');
    card.className = 'ride-item';

    const top = document.createElement('div');
    top.style.display = 'flex';
    top.style.alignItems = 'center';
    top.style.justifyContent = 'space-between';
    top.style.marginBottom = '8px';

    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.alignItems = 'center';
    left.style.gap = '10px';

    let avatarEl;
    if (rv.reviewerAvatar) {
      avatarEl = document.createElement('img');
      avatarEl.src = rv.reviewerAvatar;
      avatarEl.alt = rv.reviewerName;
      avatarEl.className = 'user-avatar';
      avatarEl.style.objectFit = 'cover';
    } else {
      avatarEl = document.createElement('span');
      avatarEl.className = 'user-avatar';
      avatarEl.textContent = getInitials(rv.reviewerName || 'CS');
    }

    const nameBox = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = rv.reviewerName || 'Campus Student';
    const sub = document.createElement('div');
    sub.style.fontSize = '0.76rem';
    sub.style.color = 'var(--text-muted)';
    sub.textContent = rv.ride
      ? `${rv.ride.origin} → ${rv.ride.destination} · Driver: ${rv.driverName}`
      : `Driver: ${rv.driverName}`;
    nameBox.append(name, sub);
    left.append(avatarEl, nameBox);

    const stars = document.createElement('span');
    stars.style.color = '#d97706';
    stars.style.fontWeight = '700';
    stars.textContent = renderStars(rv.rating);

    top.append(left, stars);

    const comment = document.createElement('p');
    comment.style.margin = '0';
    comment.style.fontSize = '0.9rem';
    comment.style.color = 'var(--text-body)';
    comment.textContent = rv.comment;

    card.append(top, comment);
    listEl.append(card);
  });
}

async function loadEligibleRides() {
  const data = await apiRequest('/api/reviews/eligible');
  const rides = data.eligibleRides || [];
  selectEl.replaceChildren();

  if (!rides.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'No completed rides eligible for review yet';
    selectEl.append(opt);
    submitBtn.disabled = true;
    return;
  }

  submitBtn.disabled = false;
  rides.forEach((r) => {
    const opt = document.createElement('option');
    opt.value = r.rideId;
    opt.textContent = `${r.origin} → ${r.destination} (${r.driverName})`;
    selectEl.append(opt);
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submitBtn.disabled = true;
  try {
    const res = await apiRequest('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({
        rideId: selectEl.value,
        rating: Number(document.querySelector('#review-rating').value),
        comment: document.querySelector('#review-comment').value.trim()
      })
    });
    showAlert(res.message || 'Review submitted!', 'success');
    form.reset();
    await Promise.all([loadReviews(), loadEligibleRides()]);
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
    initNotificationBell('#notif-mount');
    await Promise.all([loadReviews(), loadEligibleRides()]);
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/reviews';
    }
  }
})();
