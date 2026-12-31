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
const toast = document.querySelector('#success-toast');
const toastTitle = document.querySelector('#toast-title');
const toastMessage = document.querySelector('#toast-message');

const fields = {
  origin: document.querySelector('#origin'),
  destination: document.querySelector('#destination'),
  travelDate: document.querySelector('#travelDate'),
  departureTime: document.querySelector('#departureTime'),
  vehicleModel: document.querySelector('#vehicleModel'),
  registrationNumber: document.querySelector('#registrationNumber'),
  seatsAvailable: document.querySelector('#seatsAvailable'),
  estimatedFuelCost: document.querySelector('#estimatedFuelCost'),
  distanceKm: document.querySelector('#distanceKm'),
  fuelSharingEnabled: document.querySelector('#fuelSharingEnabled')
};

const REGISTRATION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s-]{3,23}$/;

// Set minimum travel date to today
const today = new Date();
const pad = (n) => String(n).padStart(2, '0');
const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
fields.travelDate.min = todayStr;
fields.travelDate.value = todayStr;
const defaultHour = (today.getHours() + 2) % 24;
fields.departureTime.value = `${pad(defaultHour)}:00`;

function formatCurrency(val) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(val || 0));
}

function showAlert(message, type = 'error') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showToast(title, message) {
  toastTitle.textContent = title;
  toastMessage.textContent = message;
  toast.hidden = false;
  setTimeout(() => {
    toast.hidden = true;
  }, 5000);
}

function setError(name, message = '') {
  const errEl = document.querySelector(`#${name}-error`);
  if (errEl) errEl.textContent = message;
  fields[name]?.classList.toggle('invalid', Boolean(message));
}

function updatePreview() {
  const origin = fields.origin.value.trim() || 'Starting Location';
  const destination = fields.destination.value.trim() || 'Destination';
  const date = fields.travelDate.value;
  const time = fields.departureTime.value;
  const seats = Math.max(1, Math.min(8, Number(fields.seatsAvailable.value) || 1));
  const fuelCost = Math.max(0, Number(fields.estimatedFuelCost.value) || 0);
  const sharing = fields.fuelSharingEnabled.checked;
  const perPerson = sharing ? fuelCost / (seats + 1) : 0;

  document.querySelector('#preview-route').textContent = `${origin} → ${destination}`;
  document.querySelector('#preview-schedule').textContent =
    date && time ? `${date} · ${time}` : 'Select date & time';
  document.querySelector('#preview-car').textContent =
    fields.vehicleModel.value.trim() || 'Not specified';
  document.querySelector('#preview-reg').textContent =
    fields.registrationNumber.value.trim().toUpperCase() || '—';
  document.querySelector('#preview-seats').textContent = `${seats} ${seats === 1 ? 'seat' : 'seats'}`;
  document.querySelector('#preview-fuel').textContent = formatCurrency(fuelCost);

  const costBox = document.querySelector('#preview-cost-box');
  const costLabel = document.querySelector('#preview-cost-label');
  const costValue = document.querySelector('#preview-cost-value');
  const toggleDesc = document.querySelector('#fuel-toggle-desc');

  if (sharing) {
    costBox.classList.remove('free');
    costLabel.textContent = `Split across ${seats + 1} people`;
    costValue.textContent = `${formatCurrency(perPerson)} / person`;
    toggleDesc.textContent = `Fuel cost split equally across driver + ${seats} passenger${seats === 1 ? '' : 's'}.`;
  } else {
    costBox.classList.add('free');
    costLabel.textContent = 'Fuel sharing turned off';
    costValue.textContent = 'Free Ride';
    toggleDesc.textContent = 'Driver covers full fuel cost — students ride free.';
  }
}

Object.values(fields).forEach((el) => {
  el.addEventListener('input', updatePreview);
  el.addEventListener('change', updatePreview);
});

function validateForm() {
  let valid = true;
  const origin = fields.origin.value.trim();
  const destination = fields.destination.value.trim();
  const date = fields.travelDate.value;
  const time = fields.departureTime.value;
  const car = fields.vehicleModel.value.trim();
  const reg = fields.registrationNumber.value.trim().toUpperCase();
  const seats = Number(fields.seatsAvailable.value);
  const fuel = Number(fields.estimatedFuelCost.value);

  if (origin.length < 2) {
    setError('origin', 'Enter a starting location (at least 2 characters).');
    valid = false;
  } else {
    setError('origin', '');
  }

  if (destination.length < 2) {
    setError('destination', 'Enter a destination (at least 2 characters).');
    valid = false;
  } else if (origin && origin.toLowerCase() === destination.toLowerCase()) {
    setError('destination', 'Destination must differ from starting location.');
    valid = false;
  } else {
    setError('destination', '');
  }

  if (!date) {
    setError('travelDate', 'Select a travel date.');
    valid = false;
  } else {
    setError('travelDate', '');
  }

  if (!time) {
    setError('departureTime', 'Select a departure time.');
    valid = false;
  } else if (date) {
    const [y, m, d] = date.split('-').map(Number);
    const [h, min] = time.split(':').map(Number);
    const combined = new Date(y, m - 1, d, h, min, 0, 0);
    if (combined.getTime() < Date.now() - 60 * 1000) {
      setError('departureTime', 'Departure date & time must be in the future.');
      valid = false;
    } else {
      setError('departureTime', '');
    }
  }

  if (car.length < 2) {
    setError('vehicleModel', 'Enter your car model.');
    valid = false;
  } else {
    setError('vehicleModel', '');
  }

  if (!REGISTRATION_PATTERN.test(reg)) {
    setError('registrationNumber', 'Enter valid registration details (4–24 alphanumeric chars).');
    valid = false;
  } else {
    setError('registrationNumber', '');
  }

  if (!Number.isInteger(seats) || seats < 1 || seats > 8) {
    setError('seatsAvailable', 'Seats must be between 1 and 8.');
    valid = false;
  } else {
    setError('seatsAvailable', '');
  }

  if (Number.isNaN(fuel) || fuel < 0 || fuel > 5000) {
    setError('estimatedFuelCost', 'Enter a valid fuel cost (0–5000).');
    valid = false;
  } else {
    setError('estimatedFuelCost', '');
  }

  return valid;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;

  if (!validateForm()) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Posting Ride…';

  try {
    const payload = {
      origin: fields.origin.value.trim(),
      destination: fields.destination.value.trim(),
      travelDate: fields.travelDate.value,
      departureTime: fields.departureTime.value,
      vehicleModel: fields.vehicleModel.value.trim(),
      registrationNumber: fields.registrationNumber.value.trim().toUpperCase(),
      seatsAvailable: Number(fields.seatsAvailable.value),
      estimatedFuelCost: Number(fields.estimatedFuelCost.value),
      distanceKm: Number(fields.distanceKm.value) || 8,
      fuelSharingEnabled: fields.fuelSharingEnabled.checked
    };

    const res = await apiRequest('/api/rides', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    showToast(
      'Ride Posted Successfully!',
      `${res.ride.origin} → ${res.ride.destination} is now live with ${res.ride.seatsAvailable} seats.`
    );
    showAlert('Your ride has been saved to MongoDB and is now open for student bookings!', 'success');

    form.reset();
    fields.travelDate.value = todayStr;
    fields.departureTime.value = `${pad(defaultHour)}:00`;
    fields.seatsAvailable.value = 3;
    fields.estimatedFuelCost.value = 8;
    fields.distanceKm.value = 10;
    fields.fuelSharingEnabled.checked = true;
    updatePreview();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/offer-ride';
      return;
    }
    showAlert(error.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Post Ride';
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
    document.querySelector('#preview-driver').textContent = `Driver: ${data.user.fullName}`;
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/offer-ride';
      return;
    }
  }
  updatePreview();
})();
