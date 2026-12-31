import { apiRequest, clearSession, getInitials, performLogout, saveSession } from './api.js';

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

const tabBtns = document.querySelectorAll('.tab-btn[data-tab]');
const gridEl = document.querySelector('#bookings-grid');
const upcomingCountEl = document.querySelector('#upcoming-count');
const completedCountEl = document.querySelector('#completed-count');
const alertEl = document.querySelector('#bookings-alert');
const alertText = document.querySelector('#bookings-alert-text');
const detailsModal = document.querySelector('#details-modal');
const detailsBody = document.querySelector('#details-body');

let allBookings = [];
let activeTab = 'upcoming';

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

function formatDate(val) {
  if (!val) return '—';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date(val));
}

function formatTime(val) {
  if (!val) return '—';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(val));
}

function openDetailsModal(booking) {
  const ride = booking.ride || {};
  detailsBody.innerHTML = `
    <div style="text-align:center;">
      <span class="confirm-code">${booking.bookingCode || 'RIDE'}</span>
    </div>
    <ul class="modal-summary-list">
      <li><span>Status</span><strong style="text-transform:uppercase;">${booking.displayStatus || booking.status}</strong></li>
      <li><span>Route</span><strong>${ride.origin || '—'} → ${ride.destination || '—'}</strong></li>
      <li><span>Date</span><strong>${formatDate(ride.departureAt)}</strong></li>
      <li><span>Departure Time</span><strong>${formatTime(ride.departureAt)}</strong></li>
      <li><span>Driver</span><strong>${ride.driverName || 'Campus Driver'}</strong></li>
      <li><span>Car Model</span><strong>${ride.vehicleModel || 'Campus Compact Sedan'}</strong></li>
      <li><span>Registration</span><strong>${ride.registrationNumber || 'Verified'}</strong></li>
      <li><span>Seats Booked</span><strong>${booking.seatsBooked}</strong></li>
      <li><span>Fuel-Sharing Price</span><strong>${Number(booking.totalCost || 0) > 0 ? formatCurrency(booking.totalCost) : 'Free'}</strong></li>
      <li><span>Estimated CO₂ Saved</span><strong>${Number(booking.co2SavedKg || 0).toFixed(1)} kg</strong></li>
    </ul>
    <div class="modal-actions">
      <a class="btn btn-outline" href="/live-tracking">Live Tracking</a>
      <button class="btn btn-primary" type="button" id="dm-ok">Close</button>
    </div>
  `;
  detailsBody.querySelector('#dm-ok').addEventListener('click', () => {
    detailsModal.hidden = true;
  });
  detailsModal.hidden = false;
}

document.querySelector('#details-close')?.addEventListener('click', () => {
  detailsModal.hidden = true;
});
detailsModal?.addEventListener('click', (e) => {
  if (e.target === detailsModal) detailsModal.hidden = true;
});

function createBookingCard(booking) {
  const ride = booking.ride || {};
  const status = booking.displayStatus || booking.status || 'confirmed';
  const isUpcoming = Boolean(booking.isUpcoming);

  const card = document.createElement('article');
  card.className = 'booking-card';

  const header = document.createElement('div');
  header.className = 'driver-header';

  const profile = document.createElement('div');
  profile.className = 'driver-profile';
  const avatar = document.createElement('span');
  avatar.className = 'driver-avatar';
  avatar.textContent = getInitials(ride.driverName || 'CD');
  const info = document.createElement('div');
  info.className = 'driver-info';
  const driverName = document.createElement('h4');
  driverName.className = 'driver-name';
  driverName.textContent = ride.driverName || 'Campus Driver';
  const sub = document.createElement('div');
  sub.className = 'driver-sub';
  sub.textContent = `${ride.vehicleModel || 'Campus Vehicle'}${ride.registrationNumber ? ` · ${ride.registrationNumber}` : ''}`;
  info.append(driverName, sub);
  profile.append(avatar, info);

  const statusPill = document.createElement('span');
  statusPill.className = `booking-status-pill ${status}`;
  statusPill.textContent = status;
  header.append(profile, statusPill);

  const routeStrip = document.createElement('div');
  routeStrip.className = 'route-strip';
  routeStrip.innerHTML = `
    <div class="route-point"><small>From</small><strong></strong></div>
    <div class="route-connector"><span class="line"></span><span>${booking.seatsBooked} seat${booking.seatsBooked === 1 ? '' : 's'}</span><span class="line"></span></div>
    <div class="route-point"><small>To</small><strong></strong></div>
  `;
  const strongs = routeStrip.querySelectorAll('.route-point strong');
  strongs[0].textContent = ride.origin || 'Campus Pickup';
  strongs[1].textContent = ride.destination || 'Destination';

  const chips = document.createElement('div');
  chips.className = 'ride-detail-chips';
  [
    `Date: ${formatDate(ride.departureAt)}`,
    `Time: ${formatTime(ride.departureAt)}`,
    `Price: ${Number(booking.totalCost || 0) > 0 ? formatCurrency(booking.totalCost) : 'Free'}`,
    `Code: ${booking.bookingCode || '—'}`
  ].forEach((txt) => {
    const chip = document.createElement('span');
    chip.className = 'detail-chip';
    chip.textContent = txt;
    chips.append(chip);
  });

  const actions = document.createElement('div');
  actions.className = 'booking-actions';

  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'btn btn-outline btn-sm';
  viewBtn.textContent = 'View Details';
  viewBtn.addEventListener('click', () => openDetailsModal(booking));
  actions.append(viewBtn);

  if (isUpcoming) {
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-delete';
    cancelBtn.style.padding = '9px 16px';
    cancelBtn.style.flex = '1';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', async () => {
      cancelBtn.disabled = true;
      cancelBtn.textContent = 'Cancelling…';
      try {
        const res = await apiRequest(`/api/rides/bookings/${encodeURIComponent(booking._id)}/cancel`, {
          method: 'PATCH'
        });
        showAlert(res.message || 'Booking cancelled.', 'info');
        await loadBookings();
      } catch (error) {
        showAlert(error.message, 'error');
        cancelBtn.disabled = false;
        cancelBtn.textContent = 'Cancel';
      }
    });
    actions.append(cancelBtn);
  }

  card.append(header, routeStrip, chips, actions);
  return card;
}

function renderActiveTab() {
  const upcoming = allBookings.filter((b) => b.isUpcoming);
  const completed = allBookings.filter((b) => !b.isUpcoming);
  upcomingCountEl.textContent = String(upcoming.length);
  completedCountEl.textContent = String(completed.length);

  const list = activeTab === 'upcoming' ? upcoming : completed;
  gridEl.replaceChildren();

  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.style.gridColumn = '1 / -1';
    empty.textContent =
      activeTab === 'upcoming'
        ? 'No upcoming bookings yet. Visit Find a Ride to book your next campus trip!'
        : 'No completed or cancelled bookings yet.';
    gridEl.append(empty);
    return;
  }

  gridEl.append(...list.map(createBookingCard));
}

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    tabBtns.forEach((b) => {
      const active = b.dataset.tab === activeTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    renderActiveTab();
  });
});

async function loadBookings() {
  try {
    allBookings = await apiRequest('/api/rides/bookings');
    renderActiveTab();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/my-bookings';
      return;
    }
    gridEl.innerHTML = `<p class="empty-state" style="grid-column:1 / -1;">${error.message}</p>`;
  }
}

(async () => {
  try {
    const data = await apiRequest('/api/auth/me');
    saveSession({ user: data.user }, true);
    document.querySelector('#topbar-avatar').textContent = getInitials(data.user.fullName || data.user.email);
    document.querySelector('#topbar-name').textContent = data.user.fullName?.split(' ')[0] || 'Student';
    const domain = data.user.emailDomain || data.user.email.split('@')[1] || 'Campus';
    document.querySelector('#topbar-college').textContent = domain.split('.')[0].toUpperCase();
    await loadBookings();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/my-bookings';
    }
  }
})();
