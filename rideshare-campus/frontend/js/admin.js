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

const alertEl = document.querySelector('#admin-alert');
const alertText = document.querySelector('#admin-alert-text');
const usersBody = document.querySelector('#admin-users-body');
const ridesBody = document.querySelector('#admin-rides-body');
const userSearchInput = document.querySelector('#user-search');
const rideSearchInput = document.querySelector('#ride-search');

let chartInstance = null;

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 4500);
}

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
  if (chartInstance) chartInstance.destroy();

  const labels = monthlyStats.length ? monthlyStats.map((m) => m.label) : ['No Data'];
  const values = monthlyStats.length ? monthlyStats.map((m) => m.rides) : [0];

  chartInstance = new window.Chart(canvas, {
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
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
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

async function loadStats() {
  const data = await apiRequest('/api/admin/stats');
  document.querySelector('#adm-users').textContent = String(data.stats.totalUsers || 0);
  document.querySelector('#adm-rides').textContent = String(data.stats.totalRides || 0);
  document.querySelector('#adm-savings').textContent = formatCurrency(data.stats.totalSavings || 0);
  document.querySelector('#adm-co2').textContent = `${Number(data.stats.totalCo2Saved || 0).toFixed(1)} kg`;
  renderChart(data.monthlyStats || []);
  renderActivities(data.recentActivities || []);
}

async function loadUsers() {
  const q = encodeURIComponent(userSearchInput?.value.trim() || '');
  const data = await apiRequest(`/api/admin/users?search=${q}`);
  usersBody.replaceChildren();

  if (!data.users.length) {
    usersBody.innerHTML = '<tr><td colspan="6" style="padding:16px;text-align:center;color:var(--text-muted);">No matching student accounts.</td></tr>';
    return;
  }

  data.users.forEach((u) => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid var(--ice-bg)';

    tr.innerHTML = `
      <td style="padding:10px 8px;font-weight:600;color:var(--navy-900);"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;display:flex;gap:6px;flex-wrap:wrap;"></td>
    `;
    const tds = tr.querySelectorAll('td');
    tds[0].textContent = u.fullName;
    tds[1].textContent = u.email;
    tds[2].textContent = u.studentId;

    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'btn btn-outline btn-sm';
    verifyBtn.textContent = u.emailVerified ? 'Verified ✓' : 'Verify';
    verifyBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ emailVerified: !u.emailVerified })
        });
        showAlert(`${u.fullName} verification updated.`, 'success');
        await Promise.all([loadUsers(), loadStats()]);
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
    tds[3].append(verifyBtn);

    const roleSelect = document.createElement('select');
    roleSelect.className = 'dash-input';
    roleSelect.style.minHeight = '34px';
    roleSelect.style.padding = '4px 8px';
    ['student', 'faculty', 'admin'].forEach((role) => {
      const opt = document.createElement('option');
      opt.value = role;
      opt.textContent = role;
      if (u.role === role) opt.selected = true;
      roleSelect.append(opt);
    });
    roleSelect.addEventListener('change', async () => {
      try {
        await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ role: roleSelect.value })
        });
        showAlert(`Role updated to ${roleSelect.value}.`, 'success');
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
    tds[4].append(roleSelect);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-delete';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, { method: 'DELETE' });
        showAlert('Account removed.', 'info');
        await Promise.all([loadUsers(), loadStats()]);
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
    tds[5].append(delBtn);

    usersBody.append(tr);
  });
}

async function loadRides() {
  const q = encodeURIComponent(rideSearchInput?.value.trim() || '');
  const data = await apiRequest(`/api/admin/rides?search=${q}`);
  ridesBody.replaceChildren();

  if (!data.rides.length) {
    ridesBody.innerHTML = '<tr><td colspan="5" style="padding:16px;text-align:center;color:var(--text-muted);">No matching rides found.</td></tr>';
    return;
  }

  data.rides.forEach((r) => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid var(--ice-bg)';
    tr.innerHTML = `
      <td style="padding:10px 8px;font-weight:600;color:var(--navy-900);"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
      <td style="padding:10px 8px;"></td>
    `;
    const tds = tr.querySelectorAll('td');
    tds[0].textContent = `${r.origin} → ${r.destination}`;
    tds[1].textContent = r.driverName || 'Campus Driver';
    tds[2].textContent = String(r.seatsAvailable);

    const statusSel = document.createElement('select');
    statusSel.className = 'dash-input';
    statusSel.style.minHeight = '34px';
    statusSel.style.padding = '4px 8px';
    ['active', 'completed', 'cancelled'].forEach((st) => {
      const opt = document.createElement('option');
      opt.value = st;
      opt.textContent = st;
      if (r.status === st) opt.selected = true;
      statusSel.append(opt);
    });
    statusSel.addEventListener('change', async () => {
      try {
        await apiRequest(`/api/admin/rides/${encodeURIComponent(r._id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: statusSel.value })
        });
        showAlert('Ride status updated.', 'success');
        await loadStats();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
    tds[3].append(statusSel);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-delete';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/rides/${encodeURIComponent(r._id)}`, { method: 'DELETE' });
        showAlert('Ride removed.', 'info');
        await Promise.all([loadRides(), loadStats()]);
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
    tds[4].append(delBtn);

    ridesBody.append(tr);
  });
}

userSearchInput?.addEventListener('input', () => loadUsers().catch(() => {}));
rideSearchInput?.addEventListener('input', () => loadRides().catch(() => {}));

(async () => {
  try {
    const me = await apiRequest('/api/auth/me');
    saveSession({ user: me.user }, true);
    document.querySelector('#topbar-avatar').textContent = getInitials(me.user.fullName || me.user.email);
    document.querySelector('#topbar-name').textContent = me.user.fullName?.split(' ')[0] || 'Admin';
    initNotificationBell('#notif-mount');

    await Promise.all([loadStats(), loadUsers(), loadRides()]);
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/admin';
      return;
    }
    if (error.status === 403) {
      showAlert('Admin access required. Sign in with an authorized administrator account.', 'error');
      usersBody.innerHTML = '<tr><td colspan="6" style="padding:16px;text-align:center;color:var(--danger);">403 Forbidden — Administrator role required.</td></tr>';
      ridesBody.innerHTML = '<tr><td colspan="5" style="padding:16px;text-align:center;color:var(--danger);">403 Forbidden — Administrator role required.</td></tr>';
    } else {
      showAlert(error.message, 'error');
    }
  }
})();
