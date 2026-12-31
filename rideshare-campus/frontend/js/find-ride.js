import {
  apiRequest,
  clearSession,
  getInitials,
  performLogout,
  saveSession
} from './api.js';
import { openBookingModal } from './booking-modal.js';

const sidebar = document.querySelector('#sidebar');
const backdrop = document.querySelector('#sidebar-backdrop');
const mobileMenuBtn = document.querySelector('#mobile-menu-btn');
const sidebarCloseBtn = document.querySelector('#sidebar-close');
const sidebarLogoutBtn = document.querySelector('#sidebar-logout');

const form = document.querySelector('#find-ride-form');
const searchBtn = document.querySelector('#search-btn');
const clearBtn = document.querySelector('#clear-filters-btn');
const resultsEl = document.querySelector('#search-results');
const resultsCountEl = document.querySelector('#results-count');
const resultsHeadingEl = document.querySelector('#results-heading');
const alertEl = document.querySelector('#search-alert');
const alertTextEl = document.querySelector('#search-alert-text');

let currentUser = null;

mobileMenuBtn?.addEventListener('click', () => {
  sidebar.classList.add('open');
  backdrop.classList.add('open');
});
sidebarCloseBtn?.addEventListener('click', () => {
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
});
backdrop?.addEventListener('click', () => {
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
});
sidebarLogoutBtn?.addEventListener('click', () => performLogout(false));

function showAlert(message, type = 'info') {
  alertEl.className = `alert alert-${type}`;
  alertTextEl.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertTextEl.textContent === message) {
      alertEl.hidden = true;
    }
  }, 4500);
}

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

function createDriverAvatar(ride) {
  if (ride.driverAvatar) {
    const img = document.createElement('img');
    img.className = 'driver-avatar';
    img.src = ride.driverAvatar;
    img.alt = `${ride.driverName || 'Driver'} profile picture`;
    img.addEventListener('error', () => {
      const fallback = document.createElement('span');
      fallback.className = 'driver-avatar';
      fallback.textContent = getInitials(ride.driverName || 'CD');
      img.replaceWith(fallback);
    });
    return img;
  }

  const avatar = document.createElement('span');
  avatar.className = 'driver-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = getInitials(ride.driverName || 'CD');
  return avatar;
}

function createRideResultCard(ride) {
  const card = document.createElement('article');
  card.className = 'ride-result-card';

  // Driver header (profile picture, name, rating, fuel-sharing cost per person)
  const header = document.createElement('div');
  header.className = 'driver-header';

  const profile = document.createElement('div');
  profile.className = 'driver-profile';
  profile.append(createDriverAvatar(ride));

  const info = document.createElement('div');
  info.className = 'driver-info';
  const name = document.createElement('h4');
  name.className = 'driver-name';
  name.textContent = ride.driverName || 'Campus Driver';

  const sub = document.createElement('div');
  sub.className = 'driver-sub';

  const rating = document.createElement('span');
  rating.className = 'rating-pill';
  const ratingVal = Number(ride.driverRating || 4.8).toFixed(1);
  rating.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> ${ratingVal}`;

  const trips = document.createElement('span');
  trips.textContent = `${ride.driverTrips || 12} trips`;

  sub.append(rating, trips);
  info.append(name, sub);
  profile.append(info);

  const costBadge = document.createElement('div');
  costBadge.className = 'cost-badge';
  const costValue = document.createElement('strong');
  costValue.textContent = ride.costShare > 0 ? formatCurrency(ride.costShare) : 'Free';
  const costSub = document.createElement('span');
  costSub.textContent = 'fuel share / person';
  costBadge.append(costValue, costSub);

  header.append(profile, costBadge);

  // Route strip
  const routeStrip = document.createElement('div');
  routeStrip.className = 'route-strip';

  const fromBox = document.createElement('div');
  fromBox.className = 'route-point';
  fromBox.innerHTML = '<small>From</small>';
  const fromVal = document.createElement('strong');
  fromVal.textContent = ride.origin;
  fromBox.append(fromVal);

  const connector = document.createElement('div');
  connector.className = 'route-connector';
  connector.innerHTML = `<span class="line"></span><span>${ride.distanceKm || 8} km</span><span class="line"></span>`;

  const toBox = document.createElement('div');
  toBox.className = 'route-point';
  toBox.innerHTML = '<small>To</small>';
  const toVal = document.createElement('strong');
  toVal.textContent = ride.destination;
  toBox.append(toVal);

  routeStrip.append(fromBox, connector, toBox);

  // Meta chips (Departure time & available seats)
  const chips = document.createElement('div');
  chips.className = 'ride-detail-chips';

  const timeChip = document.createElement('span');
  timeChip.className = 'detail-chip';
  timeChip.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg> `;
  timeChip.append(document.createTextNode(formatDeparture(ride.departureAt)));

  const seatChip = document.createElement('span');
  seatChip.className = 'detail-chip seats';
  seatChip.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg> `;
  seatChip.append(
    document.createTextNode(`${ride.seatsAvailable} ${ride.seatsAvailable === 1 ? 'seat' : 'seats'} left`)
  );

  chips.append(timeChip, seatChip);

  // Bottom row (vehicle + Book Seat)
  const bottom = document.createElement('div');
  bottom.className = 'ride-card-bottom';

  const vehicle = document.createElement('span');
  vehicle.className = 'vehicle-label';
  vehicle.textContent = ride.registrationNumber
    ? `${ride.vehicleModel || 'Campus Compact Sedan'} · ${ride.registrationNumber}`
    : ride.vehicleModel || 'Campus Compact Sedan';
  bottom.append(vehicle);

  const isOwner = currentUser && ride.driver && String(ride.driver) === String(currentUser.id);
  if (isOwner) {
    const badge = document.createElement('span');
    badge.className = 'pill-badge';
    badge.textContent = 'Your Ride';
    bottom.append(badge);
  } else if (ride.seatsAvailable > 0) {
    const bookBtn = document.createElement('button');
    bookBtn.type = 'button';
    bookBtn.className = 'btn btn-primary btn-sm';
    bookBtn.textContent = 'Book Ride';
    bookBtn.addEventListener('click', () => {
      openBookingModal(ride, {
        onSuccess: async (res) => {
          showAlert(res.message || 'Booking confirmed!', 'success');
          await runSearch();
        }
      });
    });
    bottom.append(bookBtn);
  } else {
    const fullBadge = document.createElement('span');
    fullBadge.className = 'pill-badge';
    fullBadge.textContent = 'Fully Booked';
    bottom.append(fullBadge);
  }

  card.append(header, routeStrip, chips, bottom);
  return card;
}

async function runSearch() {
  const params = new URLSearchParams();
  const from = form.elements.from.value.trim();
  const to = form.elements.to.value.trim();
  const date = form.elements.date.value;
  const time = form.elements.time.value;
  const seats = form.elements.seats.value || '1';

  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (date) params.set('date', date);
  if (time) params.set('time', time);
  if (seats) params.set('seats', seats);

  searchBtn.disabled = true;
  resultsCountEl.textContent = 'Searching…';

  try {
    const data = await apiRequest(`/api/rides/search?${params.toString()}`);
    const rides = data.rides || [];
    const hasFilters = Boolean(from || to || date || time || Number(seats) > 1);
    resultsHeadingEl.textContent = hasFilters ? 'Matching Rides' : 'Available Rides';
    resultsCountEl.textContent = `${data.count} ${data.count === 1 ? 'ride' : 'rides'}`;

    resultsEl.replaceChildren();
    if (rides.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = hasFilters
        ? 'No rides matched your search criteria. Try broadening your route, date, or time.'
        : 'No upcoming rides posted yet. Be the first to offer a ride!';
      resultsEl.append(empty);
      return;
    }

    resultsEl.append(...rides.map(createRideResultCard));
  } catch (error) {
    resultsCountEl.textContent = 'Error';
    resultsEl.innerHTML = `<p class="empty-state" style="grid-column: 1 / -1;">${error.message}</p>`;
    showAlert(error.message, 'error');
  } finally {
    searchBtn.disabled = false;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runSearch();
});

clearBtn.addEventListener('click', () => {
  form.reset();
  form.elements.seats.value = 1;
  runSearch();
});

async function bootstrap() {
  try {
    const data = await apiRequest('/api/auth/me');
    currentUser = data.user;
    saveSession({ user: currentUser }, true);
    document.querySelector('#topbar-avatar').textContent = getInitials(currentUser.fullName || currentUser.email);
    document.querySelector('#topbar-name').textContent = currentUser.fullName?.split(' ')[0] || 'Student';
    const domain = currentUser.emailDomain || currentUser.email.split('@')[1] || 'Campus';
    document.querySelector('#topbar-college').textContent = domain.split('.')[0].toUpperCase();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/find-ride';
      return;
    }
  }

  await runSearch();
}

bootstrap();
