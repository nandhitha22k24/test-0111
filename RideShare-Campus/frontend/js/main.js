(function () {
  const authActions = document.getElementById('authActions');
  const userActions = document.getElementById('userActions');
  const userPill = document.getElementById('userPill');
  const userAvatar = document.getElementById('userAvatar');
  const logoutBtn = document.getElementById('logoutBtn');
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  const ridesList = document.getElementById('ridesList');
  const searchForm = document.getElementById('searchForm');
  const refreshRides = document.getElementById('refreshRides');
  const offerForm = document.getElementById('offerForm');
  const offerMsg = document.getElementById('offerMsg');

  function initials(name) {
    return (name || 'S').trim().split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      mainNav.classList.toggle('open');
      menuToggle.innerHTML = icons[mainNav.classList.contains('open') ? 'close' : 'menu'];
    });
    mainNav.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        mainNav.classList.remove('open');
        menuToggle.innerHTML = icons.menu;
      }
    });
  }

  function syncAuthUI() {
    const user = api.user();
    if (user) {
      authActions.classList.add('hidden');
      userActions.classList.remove('hidden');
      userPill.textContent = user.name ? `Hi, ${user.name.split(' ')[0]}` : 'Account';
      userAvatar.textContent = initials(user.name);
    } else {
      authActions.classList.remove('hidden');
      userActions.classList.add('hidden');
    }
  }

  function rideCard(ride) {
    const seats = Number(ride.seatsAvailable || 0);
    const price = Number(ride.price || 0);
    const priceLabel = price === 0 ? 'Free' : `₹${price}`;
    const priceSub = price === 0 ? 'Cost shared' : 'per seat';
    const seatsClass = seats <= 1 ? 'seats-chip low' : 'seats-chip';
    const driver = ride.driver && ride.driver.name ? escapeHtml(ride.driver.name) : 'Student driver';
    const status = String(ride.status || 'open').toLowerCase();
    return `
      <article class="ride-card">
        <div class="ride-top">
          <span class="status-chip ${status}">${escapeHtml(status)}</span>
          <span class="${seatsClass}">${icon('users')} ${seats} seat${seats === 1 ? '' : 's'} left</span>
        </div>
        <div class="ride-route">
          <div class="route-rail">
            <span class="route-dot"></span>
            <span class="route-line"></span>
            <span class="route-dot dest"></span>
          </div>
          <div class="route-places">
            <div><span class="route-label">From</span><div class="route-place">${escapeHtml(ride.origin)}</div></div>
            <div><span class="route-label">To</span><div class="route-place">${escapeHtml(ride.destination)}</div></div>
          </div>
        </div>
        <div class="ride-meta">
          <div class="meta-row">${icon('clock')} <span>${escapeHtml(formatDateTime(ride.departureTime))}</span></div>
          <div class="meta-row">${icon('user')} <span>${driver}</span></div>
        </div>
        <div class="ride-footer">
          <div>
            <div class="ride-price">${priceLabel}<small>${priceSub}</small></div>
            <div class="driver-mini">${icon('shieldCheck')} Verified student</div>
          </div>
          <button class="btn btn-primary btn-sm" data-book-id="${escapeHtml(ride._id)}" ${seats < 1 ? 'disabled' : ''}>${icon('arrowRight')} Book seat</button>
        </div>
      </article>`;
  }

  async function loadRides(params = {}) {
    ridesList.innerHTML = '<div class="empty-state"><p>Loading rides...</p></div>';
    try {
      const query = new URLSearchParams();
      if (params.origin) query.set('origin', params.origin);
      if (params.destination) query.set('destination', params.destination);
      if (params.date) query.set('date', params.date);
      const qs = query.toString();
      const rides = await api.get(`/rides${qs ? `?${qs}` : ''}`);
      if (!rides.length) {
        ridesList.innerHTML = `
          <div class="empty-state">
            <span class="empty-icon" data-icon="car"></span>
            <h3>No rides found</h3>
            <p>Try a different route or date, or offer one yourself.</p>
          </div>`;
        document.querySelectorAll('#ridesList [data-icon]').forEach((el) => {
          el.innerHTML = icons[el.getAttribute('data-icon')] || '';
        });
        return;
      }
      ridesList.innerHTML = rides.map(rideCard).join('');
    } catch (err) {
      ridesList.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" data-icon="refresh"></span>
          <h3>Could not load rides</h3>
          <p>${escapeHtml(err.message || 'Check that the server is running.')}</p>
        </div>`;
      document.querySelectorAll('#ridesList [data-icon]').forEach((el) => {
        el.innerHTML = icons[el.getAttribute('data-icon')] || '';
      });
    }
  }

  async function handleBook(rideId, btn) {
    const user = api.user();
    if (!user) {
      window.location.href = '/pages/login.html?next=' + encodeURIComponent('/#rides');
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Booking...';
    try {
      await api.post('/bookings', { rideId, seats: 1 });
      await loadRides(getSearchParams());
    } catch (err) {
      alert(err.message || 'Could not book ride');
      btn.disabled = false;
      btn.innerHTML = `${icon('arrowRight')} Book seat`;
    }
  }

  function getSearchParams() {
    return {
      origin: document.getElementById('searchOrigin').value.trim(),
      destination: document.getElementById('searchDestination').value.trim(),
      date: document.getElementById('searchDate').value,
    };
  }

  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      loadRides(getSearchParams());
      document.getElementById('rides').scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (refreshRides) {
    refreshRides.addEventListener('click', () => loadRides(getSearchParams()));
  }

  if (ridesList) {
    ridesList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book-id]');
      if (btn) handleBook(btn.getAttribute('data-book-id'), btn);
    });
  }

  if (offerForm) {
    offerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      offerMsg.textContent = '';
      offerMsg.className = 'form-msg';
      const user = api.user();
      if (!user) {
        window.location.href = '/pages/login.html?next=' + encodeURIComponent('/#offer');
        return;
      }
      const payload = {
        origin: document.getElementById('offerOrigin').value.trim(),
        destination: document.getElementById('offerDestination').value.trim(),
        departureTime: document.getElementById('offerTime').value,
        seatsAvailable: Number(document.getElementById('offerSeats').value),
        price: Number(document.getElementById('offerPrice').value),
        notes: document.getElementById('offerNotes').value.trim(),
      };
      const submit = offerForm.querySelector('button[type="submit"]');
      submit.disabled = true;
      submit.textContent = 'Posting...';
      try {
        await api.post('/rides', payload);
        offerForm.reset();
        document.getElementById('offerSeats').value = 2;
        document.getElementById('offerPrice').value = 0;
        offerMsg.textContent = 'Ride posted successfully.';
        offerMsg.classList.add('success');
        await loadRides(getSearchParams());
      } catch (err) {
        offerMsg.textContent = err.message || 'Could not post ride.';
        offerMsg.classList.add('error');
      } finally {
        submit.disabled = false;
        submit.innerHTML = `${icon('plus')} Post ride`;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      api.clearAuth();
      syncAuthUI();
      loadRides(getSearchParams());
    });
  }

  syncAuthUI();
  loadRides();
})();
