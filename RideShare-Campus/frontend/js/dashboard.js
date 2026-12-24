(function () {
  const user = api.user();
  if (!user || !api.token()) {
    window.location.href = '/pages/login.html?next=' + encodeURIComponent('/pages/dashboard.html');
    return;
  }

  function initials(name) {
    return (name || 'S').trim().split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  const userName = user.name || 'Student';
  document.getElementById('userPill').textContent = `Hi, ${userName.split(' ')[0]}`;
  document.getElementById('userAvatar').textContent = initials(userName);
  document.getElementById('sideAvatar').textContent = initials(userName);
  document.getElementById('sideName').textContent = userName;
  document.getElementById('sideRole').textContent = user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Campus member';
  document.getElementById('welcomeTitle').textContent = `Welcome back, ${userName.split(' ')[0]}`;

  const logoutBtn = document.getElementById('logoutBtn');
  const myBookingsEl = document.getElementById('myBookings');
  const myRidesEl = document.getElementById('myRides');
  const statBookings = document.getElementById('statBookings');
  const statRides = document.getElementById('statRides');
  const statSeats = document.getElementById('statSeats');

  logoutBtn.addEventListener('click', () => {
    api.clearAuth();
    window.location.href = '/';
  });

  function statusBadge(status) {
    const s = (status || 'unknown').toLowerCase();
    let cls = 'badge';
    if (s === 'cancelled' || s === 'completed') cls += ' muted';
    if (s === 'full' || s === 'pending') cls += ' warn';
    return `<span class="${cls}">${escapeHtml(s)}</span>`;
  }

  function updateStats(bookings, rides) {
    statBookings.textContent = bookings.filter((b) => b.status !== 'cancelled').length;
    statRides.textContent = rides.length;
    statSeats.textContent = rides.reduce((sum, r) => sum + Number(r.seatsAvailable || 0), 0);
  }

  let cachedBookings = [];
  let cachedRides = [];

  async function loadBookings() {
    try {
      const bookings = await api.get('/bookings/mine');
      cachedBookings = bookings;
      updateStats(cachedBookings, cachedRides);
      if (!bookings.length) {
        myBookingsEl.innerHTML = '<div class="empty-inline">No bookings yet. <a href="/#rides">Find a ride</a>.</div>';
        return;
      }
      myBookingsEl.innerHTML = bookings.map((b) => {
        const ride = b.ride || {};
        const driver = ride.driver && ride.driver.name ? escapeHtml(ride.driver.name) : 'Driver';
        const when = ride.departureTime ? escapeHtml(formatDateTime(ride.departureTime)) : 'Time TBD';
        const route = `${escapeHtml(ride.origin || '?')} → ${escapeHtml(ride.destination || '?')}`;
        const canCancel = b.status !== 'cancelled';
        return `
          <div class="list-item">
            <div class="list-item-top">
              <div>
                <h3>${route}</h3>
                <p>${when} · with ${driver}</p>
              </div>
              ${statusBadge(b.status)}
            </div>
            <div class="meta">${b.seats} seat${b.seats === 1 ? '' : 's'} booked</div>
            ${canCancel ? `<div class="list-item-actions"><button class="btn btn-danger btn-sm" data-cancel-booking="${escapeHtml(b._id)}">${icon('close')} Cancel booking</button></div>` : ''}
          </div>`;
      }).join('');
    } catch (err) {
      myBookingsEl.innerHTML = `<div class="empty-inline">Could not load bookings: ${escapeHtml(err.message)}</div>`;
    }
  }

  async function loadMyRides() {
    try {
      const rides = await api.get('/rides/mine');
      cachedRides = rides;
      updateStats(cachedBookings, cachedRides);
      if (!rides.length) {
        myRidesEl.innerHTML = '<div class="empty-inline">You haven\'t offered any rides. <a href="/#offer">Offer one</a>.</div>';
        return;
      }
      myRidesEl.innerHTML = rides.map((r) => {
        const route = `${escapeHtml(r.origin || '?')} → ${escapeHtml(r.destination || '?')}`;
        const when = r.departureTime ? escapeHtml(formatDateTime(r.departureTime)) : 'Time TBD';
        const price = Number(r.price || 0) === 0 ? 'Free' : `₹${r.price}/seat`;
        return `
          <div class="list-item">
            <div class="list-item-top">
              <div>
                <h3>${route}</h3>
                <p>${when} · ${price}</p>
              </div>
              ${statusBadge(r.status)}
            </div>
            <div class="meta">${escapeHtml(String(r.seatsAvailable))} seat(s) available</div>
            <div class="list-item-actions">
              <button class="btn btn-danger btn-sm" data-delete-ride="${escapeHtml(r._id)}">${icon('trash')} Delete ride</button>
            </div>
          </div>`;
      }).join('');
    } catch (err) {
      myRidesEl.innerHTML = `<div class="empty-inline">Could not load rides: ${escapeHtml(err.message)}</div>`;
    }
  }

  myBookingsEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cancel-booking]');
    if (!btn) return;
    if (!confirm('Cancel this booking?')) return;
    btn.disabled = true;
    try {
      await api.patch(`/bookings/${btn.getAttribute('data-cancel-booking')}/cancel`);
      await Promise.all([loadBookings(), loadMyRides()]);
    } catch (err) {
      alert(err.message || 'Could not cancel booking');
      btn.disabled = false;
    }
  });

  myRidesEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-ride]');
    if (!btn) return;
    if (!confirm('Delete this ride?')) return;
    btn.disabled = true;
    try {
      await api.del(`/rides/${btn.getAttribute('data-delete-ride')}`);
      await loadMyRides();
    } catch (err) {
      alert(err.message || 'Could not delete ride');
      btn.disabled = false;
    }
  });

  loadBookings();
  loadMyRides();
})();
