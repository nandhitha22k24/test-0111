import {
  apiRequest,
  clearSession,
  hydrateNavAuth,
  initMobileNav,
  performLogout,
  saveSession
} from './api.js';

initMobileNav();

const welcomeTitle = document.querySelector('#welcome-title');
const welcomeSubtitle = document.querySelector('#welcome-subtitle');
const rideList = document.querySelector('#ride-list');
const rideCount = document.querySelector('#ride-count');
const rideForm = document.querySelector('#offer-ride-form');
const rideSubmit = document.querySelector('#ride-submit');
const rideAlert = document.querySelector('#ride-alert');
const rideAlertText = document.querySelector('#ride-alert-text');
const logoutAllBtn = document.querySelector('#logout-all-btn');

let currentUser = null;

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

  const headerRow = document.createElement('div');
  headerRow.className = 'ride-header-row';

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
  headerRow.append(route);

  const isOwner =
    currentUser && ride.driver && String(ride.driver) === String(currentUser.id);
  const isAdmin = currentUser?.role === 'admin';
  if (isOwner || isAdmin) {
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'ride-delete-btn';
    deleteBtn.textContent = 'Remove';
    deleteBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/rides/${encodeURIComponent(ride._id)}`, {
          method: 'DELETE'
        });
        showAlert('Ride removed.', 'info');
        await loadRides();
      } catch (error) {
        showAlert(error.message, 'error');
      }
    });
    headerRow.append(deleteBtn);
  }

  const meta = document.createElement('div');
  meta.className = 'ride-meta';
  const departure = document.createElement('span');
  departure.textContent = formatDeparture(ride.departureAt);
  const seats = document.createElement('span');
  seats.textContent = `${ride.seatsAvailable} ${ride.seatsAvailable === 1 ? 'seat' : 'seats'} open`;
  const driver = document.createElement('span');
  driver.textContent = `Driver: ${ride.driverName || 'Campus Driver'}`;
  meta.append(departure, seats, driver);

  card.append(headerRow, meta);
  return card;
}

async function verifyActiveSession() {
  try {
    const data = await apiRequest('/api/auth/me');
    currentUser = data.user;
    saveSession({ user: data.user }, true);
    hydrateNavAuth();

    welcomeTitle.textContent = `Welcome, ${currentUser.fullName.split(' ')[0]}!`;
    const idPart = currentUser.studentId ? `ID: ${currentUser.studentId} · ` : '';
    welcomeSubtitle.textContent = `${idPart}${currentUser.email} · Share Ride. Save Cost. Go Together.`;
    return true;
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/dashboard';
      return false;
    }
    showAlert('Could not verify your session right now. Please try again.', 'error');
    return false;
  }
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
  } catch {
    rideCount.textContent = 'Offline';
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Unable to load rides right now. Check that the backend server and MongoDB are running.';
    rideList.replaceChildren(empty);
  }
}

logoutAllBtn?.addEventListener('click', () => {
  performLogout(true);
});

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
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/dashboard';
      return;
    }
    showAlert(error.message, 'error');
  } finally {
    rideSubmit.disabled = false;
  }
});

(async () => {
  const ok = await verifyActiveSession();
  if (ok) {
    await loadRides();
  }
})();
