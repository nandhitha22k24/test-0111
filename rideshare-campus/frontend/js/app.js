const rideList = document.querySelector('#ride-list');
const rideCount = document.querySelector('#ride-count');
const rideForm = document.querySelector('#ride-form');
const formMessage = document.querySelector('#form-message');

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
  arrow.className = 'route-arrow';
  arrow.setAttribute('aria-hidden', 'true');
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
  meta.append(departure, seats);

  card.append(route, meta);
  return card;
}

async function loadRides() {
  try {
    const response = await fetch('/api/rides');
    if (!response.ok) {
      throw new Error('Could not load rides.');
    }

    const rides = await response.json();
    rideCount.textContent = `${rides.length} ${rides.length === 1 ? 'ride' : 'rides'}`;
    rideList.replaceChildren();

    if (rides.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No rides posted yet. Be the first to share a trip.';
      rideList.append(empty);
      return;
    }

    rideList.append(...rides.map(createRideCard));
  } catch (error) {
    rideCount.textContent = 'Unavailable';
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Rides could not be loaded. Check that the server and database are running.';
    rideList.replaceChildren(empty);
  }
}

rideForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formMessage.textContent = '';
  formMessage.classList.remove('error');

  const submitButton = rideForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  const formData = new FormData(rideForm);
  const ride = {
    origin: formData.get('origin').trim(),
    destination: formData.get('destination').trim(),
    departureAt: new Date(formData.get('departureAt')).toISOString(),
    seatsAvailable: Number(formData.get('seatsAvailable'))
  };

  try {
    const response = await fetch('/api/rides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ride)
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Could not post this ride.');
    }

    rideForm.reset();
    rideForm.elements.seatsAvailable.value = 2;
    formMessage.textContent = 'Your ride is posted.';
    await loadRides();
  } catch (error) {
    formMessage.textContent = error.message;
    formMessage.classList.add('error');
  } finally {
    submitButton.disabled = false;
  }
});

loadRides();
