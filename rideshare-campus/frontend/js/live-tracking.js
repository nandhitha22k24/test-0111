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

const alertEl = document.querySelector('#track-alert');
const alertText = document.querySelector('#track-alert-text');
const simulateBtn = document.querySelector('#simulate-btn');

// Default campus route waypoints (Pickup -> intermediate route -> Destination)
const routeWaypoints = [
  [12.9716, 77.5946], // College Pickup Point
  [12.9742, 77.5988],
  [12.9769, 77.6032],
  [12.9794, 77.6075],
  [12.9821, 77.6119],
  [12.9850, 77.6164]  // Campus Destination
];

let map = null;
let driverMarker = null;
let stepIndex = 0;
let progress = 0;
let simTimer = null;
let isSimulating = true;

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 4500);
}

function formatTime(val) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(val));
}

function initMap() {
  if (!window.L) {
    document.querySelector('#tracking-map').innerHTML =
      '<div class="empty-state" style="margin:24px;">Map library unavailable offline. Open with internet access to load OpenStreetMap tiles.</div>';
    return;
  }

  const pickup = routeWaypoints[0];
  const dest = routeWaypoints[routeWaypoints.length - 1];

  map = window.L.map('tracking-map').setView(routeWaypoints[2], 14);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  // Route polyline
  window.L.polyline(routeWaypoints, {
    color: '#2563eb',
    weight: 5,
    opacity: 0.85,
    dashArray: '8, 8'
  }).addTo(map);

  // College pickup marker
  window.L.circleMarker(pickup, {
    radius: 10,
    fillColor: '#2563eb',
    color: '#ffffff',
    weight: 3,
    fillOpacity: 1
  })
    .bindPopup(`<strong>Pickup:</strong> ${document.querySelector('#track-pickup').textContent}`)
    .addTo(map);

  // Destination marker
  window.L.circleMarker(dest, {
    radius: 10,
    fillColor: '#059669',
    color: '#ffffff',
    weight: 3,
    fillOpacity: 1
  })
    .bindPopup(`<strong>Destination:</strong> ${document.querySelector('#track-dest').textContent}`)
    .addTo(map);

  // Live driver marker
  const carIcon = window.L.divIcon({
    className: '',
    html: '<div class="driver-pin"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg></div>',
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });

  driverMarker = window.L.marker(pickup, { icon: carIcon })
    .bindPopup('<strong>Driver Live Location</strong><br>En route to destination')
    .addTo(map);

  map.fitBounds(window.L.latLngBounds(routeWaypoints), { padding: [45, 45] });
  startSimulation();
}

function interpolate(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function startSimulation() {
  if (simTimer) clearInterval(simTimer);
  simTimer = setInterval(() => {
    if (!isSimulating || !driverMarker) return;
    progress += 0.08;
    if (progress >= 1) {
      progress = 0;
      stepIndex = (stepIndex + 1) % (routeWaypoints.length - 1);
    }
    const pos = interpolate(routeWaypoints[stepIndex], routeWaypoints[stepIndex + 1], progress);
    driverMarker.setLatLng(pos);

    const remainingSteps = routeWaypoints.length - 1 - stepIndex - progress;
    const etaMins = Math.max(1, Math.round(remainingSteps * 3.2));
    document.querySelector('#track-eta').textContent = `${etaMins} min`;
    document.querySelector('#track-status').textContent =
      etaMins <= 2 ? 'Arriving Now' : 'En Route';
  }, 900);
}

simulateBtn?.addEventListener('click', () => {
  isSimulating = !isSimulating;
  simulateBtn.textContent = isSimulating ? 'Pause Simulation' : 'Resume Simulation';
});

async function handleShareLocation() {
  const baseUrl = `${window.location.origin}/live-tracking`;
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const shareLink = `${baseUrl}?lat=${latitude.toFixed(5)}&lng=${longitude.toFixed(5)}`;
        if (map && window.L) {
          window.L.circleMarker([latitude, longitude], {
            radius: 8,
            fillColor: '#0ea5e9',
            color: '#fff',
            weight: 2,
            fillOpacity: 1
          })
            .bindPopup('Your shared location')
            .addTo(map);
          map.setView([latitude, longitude], 14);
        }
        try {
          await navigator.clipboard.writeText(shareLink);
          showAlert('Live location pinned & shareable link copied to clipboard!', 'success');
        } catch {
          showAlert(`Location pinned: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, 'info');
        }
      },
      async () => {
        try {
          await navigator.clipboard.writeText(baseUrl);
          showAlert('Tracking link copied to clipboard (location permission denied).', 'info');
        } catch {
          showAlert('Enable location access in your browser to share live GPS coordinates.', 'info');
        }
      }
    );
    return;
  }

  try {
    await navigator.clipboard.writeText(baseUrl);
    showAlert('Live tracking link copied to clipboard!', 'success');
  } catch {
    showAlert(`Share this link: ${baseUrl}`, 'info');
  }
}

document.querySelector('#share-location-btn')?.addEventListener('click', handleShareLocation);
document.querySelector('#share-location-panel-btn')?.addEventListener('click', handleShareLocation);

async function loadTripDetails() {
  try {
    const bookings = await apiRequest('/api/rides/bookings?tab=upcoming');
    const latest = bookings[0]?.ride;
    if (latest) {
      document.querySelector('#track-route').textContent = `${latest.origin} → ${latest.destination}`;
      document.querySelector('#track-pickup').textContent = latest.origin;
      document.querySelector('#track-dest').textContent = latest.destination;
      document.querySelector('#track-driver').textContent = latest.driverName || 'Campus Driver';
      document.querySelector('#track-vehicle').textContent = latest.registrationNumber
        ? `${latest.vehicleModel || 'Car'} (${latest.registrationNumber})`
        : latest.vehicleModel || 'Campus Compact Sedan';
      document.querySelector('#track-distance').textContent = `${latest.distanceKm || 8} km`;
      document.querySelector('#track-departure').textContent = formatTime(latest.departureAt);
    }
  } catch {
    // Keep clean default campus demo trip details if none booked yet.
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
    await loadTripDetails();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/live-tracking';
      return;
    }
  }
  initMap();
})();
