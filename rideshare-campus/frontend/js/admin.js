import { apiRequest, clearSession, getInitials, performLogout, saveSession } from './api.js';
import { initNotificationBell } from './notifications.js';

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

function formatCurrency(val) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number(val || 0));
}

function renderChart(monthlyStats) {
  const canvas = document.querySelector('#monthly-rides-chart');
  if (!canvas || !window.Chart) return;

  const labels = monthlyStats.length ? monthlyStats.map((m) => m.label) : ['No Data'];
  const values = monthlyStats.length ? monthlyStats.map((m) => m.rides) : [0];

  new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Rides Posted',
          data: values,
          backgroundColor: '#2563eb',
          borderRadius: 8,
          maxBarThickness: 44
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      }
    }
  });
}

function renderActivities(activities) {
  const listEl = document.querySelector('#activities-list');
  listEl.replaceChildren();
  if (!activities.length) {
    listEl.innerHTML = '<p class="empty-state">No recent campus activity yet.</p>';
    return;
  }

  activities.forEach((act) => {
    const item = document.createElement('div');
    item.className = 'ride-item';
    const title = document.createElement('strong');
    title.style.display = 'block';
    title.style.fontSize = '0.9rem';
    title.style.color = 'var(--navy-900)';
    title.textContent = act.title;

    const detail = document.createElement('div');
    detail.style.fontSize = '0.82rem';
    detail.style.color = 'var(--text-body)';
    detail.textContent = act.detail;

    const time = document.createElement('small');
    time.style.fontSize = '0.72rem';
    time.style.color = 'var(--text-muted)';
    time.textContent = new Date(act.createdAt).toLocaleString();

    item.append(title, detail, time);
    listEl.append(item);
  });
}

(async () => {
  try {
    const me = await apiRequest('/api/auth/me');
    saveSession({ user: me.user }, true);
    document.querySelector('#topbar-avatar').textContent = getInitials(me.user.fullName || me.user.email);
    document.querySelector('#topbar-name').textContent = me.user.fullName?.split(' ')[0] || 'Admin';
    initNotificationBell('#notif-mount');

    const data = await apiRequest('/api/admin/stats');
    document.querySelector('#adm-users').textContent = String(data.stats.totalUsers || 0);
    document.querySelector('#adm-rides').textContent = String(data.stats.totalRides || 0);
    document.querySelector('#adm-savings').textContent = formatCurrency(data.stats.totalSavings || 0);
    document.querySelector('#adm-co2').textContent = `${Number(data.stats.totalCo2Saved || 0).toFixed(1)} kg`;

    renderChart(data.monthlyStats || []);
    renderActivities(data.recentActivities || []);
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/admin';
    }
  }
})();
