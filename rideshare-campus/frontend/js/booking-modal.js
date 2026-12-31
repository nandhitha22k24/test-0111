import { apiRequest } from './api.js';

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value || 0));
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}

function ensureModalContainer() {
  let overlay = document.querySelector('#rs-booking-modal');
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.id = 'rs-booking-modal';
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.hidden = true;
  document.body.append(overlay);
  return overlay;
}

export function openBookingModal(ride, { onSuccess } = {}) {
  const overlay = ensureModalContainer();
  const maxSeats = Math.max(0, Number(ride.seatsAvailable || 0));
  if (maxSeats < 1) return;

  let selectedSeats = 1;
  const costPerSeat = ride.fuelSharingEnabled === false ? 0 : Number(ride.costShare || 0);

  function closeModal() {
    overlay.hidden = true;
    overlay.replaceChildren();
  }

  function renderForm() {
    const total = costPerSeat * selectedSeats;
    const card = document.createElement('div');
    card.className = 'modal-card';

    card.innerHTML = `
      <div class="modal-header">
        <h3>Confirm Ride Booking</h3>
        <button class="modal-close" type="button" id="bm-close" aria-label="Close booking dialog">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div class="alert alert-error" id="bm-error" hidden></div>
        <ul class="modal-summary-list">
          <li><span>Route</span><strong id="bm-route"></strong></li>
          <li><span>Departure</span><strong id="bm-departure"></strong></li>
          <li><span>Driver</span><strong id="bm-driver"></strong></li>
          <li><span>Vehicle</span><strong id="bm-vehicle"></strong></li>
          <li><span>Remaining Seats</span><strong>${maxSeats} open</strong></li>
        </ul>

        <div class="seat-stepper-row">
          <div>
            <strong style="display:block;font-size:0.9rem;color:#0f2a56;">Seats to Book</strong>
            <small style="color:#6b7f9c;">Max ${maxSeats} available</small>
          </div>
          <div class="seat-stepper">
            <button type="button" id="bm-dec" ${selectedSeats <= 1 ? 'disabled' : ''}>−</button>
            <span id="bm-count">${selectedSeats}</span>
            <button type="button" id="bm-inc" ${selectedSeats >= maxSeats ? 'disabled' : ''}>+</button>
          </div>
        </div>

        <div class="modal-total-box">
          <div>
            <span style="display:block;font-size:0.78rem;font-weight:600;color:#475d7a;">Estimated Fuel Share</span>
            <small style="color:#6b7f9c;">${costPerSeat > 0 ? `${formatCurrency(costPerSeat)} / seat` : 'Free ride'}</small>
          </div>
          <strong id="bm-total">${costPerSeat > 0 ? formatCurrency(total) : 'Free'}</strong>
        </div>

        <div class="modal-actions">
          <button class="btn btn-outline" type="button" id="bm-cancel">Cancel</button>
          <button class="btn btn-primary" type="button" id="bm-confirm">Confirm Booking</button>
        </div>
      </div>
    `;

    card.querySelector('#bm-route').textContent = `${ride.origin} → ${ride.destination}`;
    card.querySelector('#bm-departure').textContent = formatDateTime(ride.departureAt);
    card.querySelector('#bm-driver').textContent = ride.driverName || 'Campus Driver';
    card.querySelector('#bm-vehicle').textContent = ride.registrationNumber
      ? `${ride.vehicleModel || 'Car'} (${ride.registrationNumber})`
      : ride.vehicleModel || 'Campus Compact Sedan';

    card.querySelector('#bm-close').addEventListener('click', closeModal);
    card.querySelector('#bm-cancel').addEventListener('click', closeModal);

    card.querySelector('#bm-dec').addEventListener('click', () => {
      if (selectedSeats > 1) {
        selectedSeats -= 1;
        renderForm();
      }
    });
    card.querySelector('#bm-inc').addEventListener('click', () => {
      if (selectedSeats < maxSeats) {
        selectedSeats += 1;
        renderForm();
      }
    });

    card.querySelector('#bm-confirm').addEventListener('click', async () => {
      const btn = card.querySelector('#bm-confirm');
      const errBox = card.querySelector('#bm-error');
      errBox.hidden = true;
      btn.disabled = true;
      btn.textContent = 'Booking…';

      try {
        const res = await apiRequest(`/api/rides/${encodeURIComponent(ride._id)}/book`, {
          method: 'POST',
          body: JSON.stringify({ seatsBooked: selectedSeats })
        });
        renderConfirmation(res.confirmation || res);
        if (typeof onSuccess === 'function') {
          await onSuccess(res);
        }
      } catch (error) {
        errBox.textContent = error.message;
        errBox.hidden = false;
        btn.disabled = false;
        btn.textContent = 'Confirm Booking';
      }
    });

    overlay.replaceChildren(card);
    overlay.hidden = false;
  }

  function renderConfirmation(conf) {
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header">
        <h3>Booking Confirmed</h3>
        <button class="modal-close" type="button" id="bc-close" aria-label="Close confirmation">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div class="confirm-hero">
          <div class="confirm-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          </div>
          <h4 style="margin:0;font-family:var(--font-display);font-size:1.25rem;color:#0f2a56;">Your seat is reserved!</h4>
          <p style="margin:6px 0 0;font-size:0.88rem;color:#5b6f8c;">Remaining seats have been updated in MongoDB.</p>
          <span class="confirm-code" id="bc-code"></span>
        </div>

        <ul class="modal-summary-list">
          <li><span>Route</span><strong id="bc-route"></strong></li>
          <li><span>Driver &amp; Vehicle</span><strong id="bc-driver"></strong></li>
          <li><span>Seats Booked</span><strong id="bc-seats"></strong></li>
          <li><span>Seats Remaining</span><strong id="bc-remaining"></strong></li>
          <li><span>CO₂ Saved</span><strong id="bc-co2"></strong></li>
          <li><span>Fuel Share Total</span><strong id="bc-cost"></strong></li>
        </ul>

        <div class="modal-actions">
          <a class="btn btn-outline" href="/dashboard#my-bookings">My Bookings</a>
          <button class="btn btn-primary" type="button" id="bc-done">Done</button>
        </div>
      </div>
    `;

    card.querySelector('#bc-code').textContent = conf.bookingCode || 'CONFIRMED';
    card.querySelector('#bc-route').textContent = `${conf.origin || ride.origin} → ${conf.destination || ride.destination}`;
    card.querySelector('#bc-driver').textContent = `${conf.driverName || ride.driverName} · ${conf.vehicleModel || ride.vehicleModel || 'Car'}`;
    card.querySelector('#bc-seats').textContent = `${conf.seatsBooked} seat${conf.seatsBooked === 1 ? '' : 's'}`;
    card.querySelector('#bc-remaining').textContent = `${conf.remainingSeats} left`;
    card.querySelector('#bc-co2').textContent = `${Number(conf.co2SavedKg || 0).toFixed(1)} kg`;
    card.querySelector('#bc-cost').textContent = Number(conf.totalCost || 0) > 0 ? formatCurrency(conf.totalCost) : 'Free';

    card.querySelector('#bc-close').addEventListener('click', closeModal);
    card.querySelector('#bc-done').addEventListener('click', closeModal);
    overlay.replaceChildren(card);
  }

  overlay.onclick = (event) => {
    if (event.target === overlay) closeModal();
  };

  renderForm();
}
