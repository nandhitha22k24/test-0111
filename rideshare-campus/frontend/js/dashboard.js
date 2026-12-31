import {
  apiRequest,
  clearSession,
  getInitials,
  performLogout,
  saveSession
} from './api.js';
import { openBookingModal } from './booking-modal.js';
import { initNotificationBell } from './notifications.js';

const VIEW_TITLES = {
  dashboard: 'Dashboard',
  'find-ride': 'Find a Ride',
  'offer-ride': 'Offer a Ride',
  'my-bookings': 'My Bookings',
  'live-tracking': 'Live Tracking',
  'chat-notifications': 'Chat & Notifications',
  wallet: 'Wallet',
  'safety-center': 'Safety Center',
  'ratings-reviews': 'Ratings & Reviews',
  'my-profile': 'My Profile'
};

const sidebar = document.querySelector('#sidebar');
const backdrop = document.querySelector('#sidebar-backdrop');
const mobileMenuBtn = document.querySelector('#mobile-menu-btn');
const sidebarCloseBtn = document.querySelector('#sidebar-close');
const sidebarItems = document.querySelectorAll('.sidebar-item[data-view]');
const views = document.querySelectorAll('.dash-view');
const topbarTitle = document.querySelector('#topbar-title');
const globalAlert = document.querySelector('#global-alert');
const globalAlertText = document.querySelector('#global-alert-text');

const refreshStatsBtn = document.querySelector('#refresh-stats-btn');
const rideSearchInput = document.querySelector('#ride-search');
const offerRideForm = document.querySelector('#offer-ride-form');
const rideSubmitBtn = document.querySelector('#ride-submit');
const sidebarLogoutBtn = document.querySelector('#sidebar-logout');
const logoutAllBtn = document.querySelector('#logout-all-btn');

let currentUser = null;
let allRides = [];

function showAlert(message, type = 'success') {
  globalAlert.className = `alert alert-${type}`;
  globalAlertText.textContent = message;
  globalAlert.hidden = false;
  setTimeout(() => {
    if (globalAlertText.textContent === message) {
      globalAlert.hidden = true;
    }
  }, 4500);
}

function openSidebar() {
  sidebar.classList.add('open');
  backdrop.classList.add('open');
}

function closeSidebar() {
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
}

mobileMenuBtn?.addEventListener('click', openSidebar);
sidebarCloseBtn?.addEventListener('click', closeSidebar);
backdrop?.addEventListener('click', closeSidebar);

function switchView(viewId) {
  const target = VIEW_TITLES[viewId] ? viewId : 'dashboard';
  sidebarItems.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === target);
  });
  views.forEach((section) => {
    section.classList.toggle('active', section.id === `view-${target}`);
  });
  topbarTitle.textContent = VIEW_TITLES[target];
  if (window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }
  closeSidebar();

  if (target === 'my-profile') {
    loadSessions();
  } else if (target === 'my-bookings') {
    loadBookings();
  } else if (target === 'find-ride') {
    loadRides();
  }
}

sidebarItems.forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('[data-goto]').forEach((el) => {
  el.addEventListener('click', () => switchView(el.dataset.goto));
});

sidebarLogoutBtn?.addEventListener('click', () => performLogout(false));
logoutAllBtn?.addEventListener('click', () => performLogout(true));

function formatDeparture(value) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value || 0));
}

function hydrateUserProfile(user, college = {}) {
  const firstName = user.fullName ? user.fullName.split(' ')[0] : 'Student';
  document.querySelector('#topbar-avatar').textContent = getInitials(user.fullName || user.email);
  document.querySelector('#topbar-name').textContent = firstName;
  document.querySelector('#topbar-college').textContent = college.name || 'Campus';

  document.querySelector('#welcome-heading').textContent = `Welcome back, ${firstName}!`;
  document.querySelector('#banner-college-name').textContent = college.name || 'Verified Campus';
  document.querySelector('#banner-domain-pill').textContent = college.domain || user.email.split('@')[1] || '';

  const idPill = document.querySelector('#banner-student-id');
  if (user.studentId) {
    idPill.textContent = `ID: ${user.studentId}`;
    idPill.hidden = false;
  } else {
    idPill.hidden = true;
  }

  document.querySelector('#info-college').textContent = college.name || '—';
  document.querySelector('#info-domain').textContent = college.domain || '—';
  document.querySelector('#info-student-id').textContent = user.studentId || 'Not set';
  document.querySelector('#info-department').textContent = college.department || user.department || 'Student';

  document.querySelector('#profile-name').textContent = user.fullName || '—';
  document.querySelector('#profile-email').textContent = user.email || '—';
  document.querySelector('#profile-college').textContent = college.name || '—';
  document.querySelector('#profile-student-id').textContent = user.studentId || 'Not set';
  document.querySelector('#profile-department').textContent = college.department || user.department || 'Student';
  document.querySelector('#profile-role').textContent = (user.role || 'student').toUpperCase();
}

async function loadDashboardStats() {
  const updatedEl = document.querySelector('#stats-updated');
  updatedEl.textContent = 'Updating…';

  try {
    const data = await apiRequest('/api/dashboard/stats');
    const { stats, myActivity, college, recentRides, updatedAt } = data;

    document.querySelector('#stat-active-rides').textContent = String(stats.activeRides);
    document.querySelector('#stat-co2-saved').textContent = `${stats.co2SavedKg.toFixed(1)} kg`;
    document.querySelector('#stat-total-savings').textContent = formatCurrency(stats.totalSavings);
    document.querySelector('#stat-campus-users').textContent = String(stats.campusUsers);

    document.querySelector('#wallet-savings').textContent = formatCurrency(stats.totalSavings);
    document.querySelector('#wallet-co2').textContent = `${stats.co2SavedKg.toFixed(1)} kg`;
    document.querySelector('#wallet-bookings').textContent = String(stats.totalBookings);

    document.querySelector('#info-rides-posted').textContent = String(myActivity.ridesPosted);
    document.querySelector('#info-my-bookings').textContent = String(myActivity.activeBookings);
    document.querySelector('#bookings-badge').textContent = String(myActivity.activeBookings);

    hydrateUserProfile(currentUser, college);
    renderRideList(recentRides || [], document.querySelector('#overview-ride-list'), true);

    const time = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(updatedAt));
    updatedEl.textContent = `Live · Updated ${time}`;
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/dashboard';
      return;
    }
    updatedEl.textContent = 'Failed to load stats';
    showAlert(error.message || 'Could not fetch live dashboard statistics.', 'error');
  }
}

function createRideCard(ride, compact = false) {
  const card = document.createElement('article');
  card.className = 'ride-item';

  const topRow = document.createElement('div');
  topRow.className = 'ride-row-top';

  const route = document.createElement('p');
  route.className = 'ride-route';
  const origin = document.createElement('span');
  origin.textContent = ride.origin;
  const arrow = document.createElement('span');
  arrow.className = 'arrow';
  arrow.textContent = '→';
  const destination = document.createElement('span');
  destination.textContent = ride.destination;
  route.append(origin, arrow, destination);
  topRow.append(route);

  const actions = document.createElement('div');
  actions.className = 'ride-actions-row';

  const isOwner = currentUser && ride.driver && String(ride.driver) === String(currentUser.id);
  const isAdmin = currentUser?.role === 'admin';

  if (!isOwner && ride.seatsAvailable > 0) {
    const bookBtn = document.createElement('button');
    bookBtn.type = 'button';
    bookBtn.className = 'btn btn-primary btn-sm';
    bookBtn.textContent = 'Book Ride';
    bookBtn.addEventListener('click', () => {
      openBookingModal(ride, {
        onSuccess: async (res) => {
          showAlert(res.message || 'Booking confirmed!', 'success');
          await Promise.all([loadDashboardStats(), loadRides(), loadBookings()]);
        }
      });
    });
    actions.append(bookBtn);
  }

  if (isOwner || isAdmin) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-delete';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/rides/${encodeURIComponent(ride._id)}`, { method: 'DELETE' });
        showAlert('Ride removed.', 'info');
        await Promise.all([loadDashboardStats(), loadRides()]);
    initNotificationBell('#notif-mount');
      } catch (error) {
        showAlert(error.message, 'error');
      }
    });
    actions.append(delBtn);
  }

  if (actions.children.length > 0) {
    topRow.append(actions);
  }

  const meta = document.createElement('div');
  meta.className = 'ride-meta';
  const items = [
    formatDeparture(ride.departureAt),
    `${ride.seatsAvailable} ${ride.seatsAvailable === 1 ? 'seat' : 'seats'} open`,
    `${ride.distanceKm || 8} km`,
    ride.costShare ? `${formatCurrency(ride.costShare)}/seat` : 'Free share',
    `Driver: ${ride.driverName || 'Campus Driver'}`
  ];
  items.forEach((text) => {
    const span = document.createElement('span');
    span.textContent = text;
    meta.append(span);
  });

  card.append(topRow, meta);
  return card;
}

function renderRideList(rides, container, compact = false) {
  container.replaceChildren();
  if (!rides.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No upcoming campus rides yet. Click "Offer a Ride" to post the first one!';
    container.append(empty);
    return;
  }
  container.append(...rides.map((ride) => createRideCard(ride, compact)));
}

async function loadRides() {
  try {
    allRides = await apiRequest('/api/rides');
    filterAndRenderRides();
  } catch {
    document.querySelector('#ride-list').innerHTML =
      '<p class="empty-state">Could not load rides from backend.</p>';
  }
}

function filterAndRenderRides() {
  const query = (rideSearchInput?.value || '').trim().toLowerCase();
  const filtered = query
    ? allRides.filter(
        (r) =>
          (r.origin || '').toLowerCase().includes(query) ||
          (r.destination || '').toLowerCase().includes(query) ||
          (r.driverName || '').toLowerCase().includes(query)
      )
    : allRides;

  document.querySelector('#ride-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'ride' : 'rides'}`;
  renderRideList(filtered, document.querySelector('#ride-list'), false);
}

rideSearchInput?.addEventListener('input', filterAndRenderRides);

async function loadBookings() {
  const container = document.querySelector('#bookings-list');
  try {
    const bookings = await apiRequest('/api/rides/bookings');
    container.replaceChildren();
    if (!bookings.length) {
      container.innerHTML =
        '<p class="empty-state">No bookings yet. Browse Find a Ride to reserve a seat!</p>';
      return;
    }
    bookings.forEach((b) => {
      const card = document.createElement('article');
      card.className = 'ride-item';
      const title = document.createElement('p');
      title.className = 'ride-route';
      title.textContent = b.ride
        ? `${b.ride.origin} → ${b.ride.destination}`
        : 'Campus Ride (archived)';
      const meta = document.createElement('div');
      meta.className = 'ride-meta';
      const codePart = b.bookingCode ? `Code: ${b.bookingCode} · ` : '';
      meta.textContent = `${codePart}${b.seatsBooked} seat(s) · Saved ${formatCurrency(b.amountSaved)} · ${Number(b.co2SavedKg || 0).toFixed(1)} kg CO₂ · Status: ${b.status}`;
      card.append(title, meta);
      container.append(card);
    });
  } catch (error) {
    container.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }
}

async function loadSessions() {
  const container = document.querySelector('#sessions-list');
  try {
    const { sessions } = await apiRequest('/api/auth/sessions');
    container.replaceChildren();
    if (!sessions.length) {
      container.innerHTML = '<p class="empty-state">No active sessions found.</p>';
      return;
    }
    sessions.forEach((s) => {
      const row = document.createElement('div');
      row.className = 'session-item';
      const left = document.createElement('div');
      const dev = document.createElement('strong');
      dev.textContent = s.current ? 'This device (current)' : 'Active device';
      const sub = document.createElement('small');
      sub.textContent = `${s.ipAddress || 'unknown'} · Expires ${new Date(s.expiresAt).toLocaleDateString()}`;
      left.append(dev, sub);
      row.append(left);
      container.append(row);
    });
  } catch (error) {
    container.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }
}

offerRideForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  rideSubmitBtn.disabled = true;
  const fd = new FormData(offerRideForm);

  try {
    await apiRequest('/api/rides', {
      method: 'POST',
      body: JSON.stringify({
        origin: String(fd.get('origin') || '').trim(),
        destination: String(fd.get('destination') || '').trim(),
        departureAt: new Date(fd.get('departureAt')).toISOString(),
        seatsAvailable: Number(fd.get('seatsAvailable')),
        distanceKm: Number(fd.get('distanceKm')),
        costShare: Number(fd.get('costShare'))
      })
    });
    offerRideForm.reset();
    offerRideForm.elements.seatsAvailable.value = 3;
    offerRideForm.elements.distanceKm.value = 8;
    offerRideForm.elements.costShare.value = 2;
    showAlert('Ride posted! Dashboard statistics updated.', 'success');
    await Promise.all([loadDashboardStats(), loadRides()]);
    initNotificationBell('#notif-mount');
    switchView('find-ride');
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    rideSubmitBtn.disabled = false;
  }
});

refreshStatsBtn?.addEventListener('click', loadDashboardStats);

async function bootstrap() {
  try {
    const data = await apiRequest('/api/auth/me');
    currentUser = data.user;
    saveSession({ user: currentUser }, true);
    hydrateUserProfile(currentUser, {
      domain: currentUser.emailDomain || currentUser.email.split('@')[1],
      department: currentUser.department
    });

    const initialHash = window.location.hash.replace('#', '');
    if (initialHash && VIEW_TITLES[initialHash]) {
      switchView(initialHash);
    }

    await Promise.all([loadDashboardStats(), loadRides()]);
    initNotificationBell('#notif-mount');
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/dashboard';
      return;
    }
    showAlert('Unable to connect to RideShare Campus backend.', 'error');
  }
}

bootstrap();
