import { apiRequest, getStoredUser, hydrateNavAuth, initMobileNav } from './api.js';

initMobileNav();
hydrateNavAuth();

const user = getStoredUser();
const welcomeTitle = document.querySelector('#welcome-title');
const welcomeSubtitle = document.querySelector('#welcome-subtitle');
const rideList = document.querySelector('#ride-list');
const rideCount = document.querySelector('#ride-count');
const rideForm = document.querySelector('#offer-ride-form');
const rideSubmit = document.querySelector('#ride-submit');
const rideAlert = document.querySelector('#ride-alert');
const rideAlertText = document.querySelector('#ride-alert-text');

if (user?.fullName) {
  welcomeTitle.textContent = `Welcome, ${user.fullName.split(' ')[0]}!`;
  const idPart = user.studentId ? `ID: ${user.studentId} · ` : '';
  welcomeSubtitle.textContent = `${idPart}${user.email} · Share Ride. Save Cost. Go Together.`;
}

function showAlert(message, type = 'success') {
  rideAlert.className = `alert alert-${type}`;
  rideAlertText.textContent = message;
  rideAlert.hidden = false;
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

function createRideCard(ride) {
  const card = document.createElement('article');
  card.className = 'ride-item';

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

  const meta = document.createElement('div');
  meta.className = 'ride-meta';
  const departure = document.createElement('span');
  departure.textContent = formatDeparture(ride.departureAt);
  const seats = document.createElement('span');
  seats.textContent = `${ride.seatsAvailable} ${ride.seatsAvailable === 1 ? 'seat' : 'seats'} open`;
  const driver = document.createElement('span');
  driver.textContent = `Driver: ${ride.driverName || 'Campus Driver'}`;
  meta.append(departure, seats, driver);

  card.append(route, meta);
  return card;
}

async function loadRides() {
  try {
    const rides = await apiRequest('/api/rides');
    rideCount.textContent = `${rides.length} ${rides.length === 1 ? 'ride' : 'rides'}`;
    rideList.replaceChildren();

    if (rides.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No upcoming rides yet. Be the first to share a ride with campus!';
      rideList.append(empty);
      return;
    }

    rideList.append(...rides.map(createRideCard));
  } catch (error) {
    rideCount.textContent = 'Offline';
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Unable to load rides right now. Check that the backend server and MongoDB are running.';
    rideList.replaceChildren(empty);
  }
}

rideForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  rideAlert.hidden = true;
  rideSubmit.disabled = true;

  const formData = new FormData(rideForm);
  const payload = {
    origin: String(formData.get('origin') || '').trim(),
    destination: String(formData.get('destination') || '').trim(),
    departureAt: new Date(formData.get('departureAt')).toISOString(),
    seatsAvailable: Number(formData.get('seatsAvailable'))
  };

  try {
    await apiRequest('/api/rides', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    rideForm.reset();
    rideForm.elements.seatsAvailable.value = 3;
    showAlert('Your campus ride has been posted!', 'success');
    await loadRides();
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    rideSubmit.disabled = false;
  }
});

loadRides();
