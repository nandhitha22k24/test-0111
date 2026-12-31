import { apiRequest } from './api.js';

function timeAgo(iso) {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function initNotificationBell(containerSelector = '#notif-mount') {
  const mount = document.querySelector(containerSelector);
  if (!mount) return;

  mount.innerHTML = `
    <div class="notif-wrap">
      <button class="icon-btn" id="notif-bell-btn" type="button" aria-label="Notifications" aria-expanded="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        <span class="notif-badge" id="notif-unread-badge" hidden>0</span>
      </button>

      <div class="notif-panel" id="notif-panel" hidden>
        <div class="notif-panel-head">
          <strong>Notifications</strong>
          <button class="notif-mark-all" id="notif-mark-all" type="button">Mark all read</button>
        </div>
        <div class="notif-list" id="notif-list">
          <p class="empty-state" style="margin:12px;">Loading notifications…</p>
        </div>
      </div>
    </div>
  `;

  const btn = mount.querySelector('#notif-bell-btn');
  const badge = mount.querySelector('#notif-unread-badge');
  const panel = mount.querySelector('#notif-panel');
  const list = mount.querySelector('#notif-list');
  const markAllBtn = mount.querySelector('#notif-mark-all');

  function updateBadge(count) {
    const num = Number(count || 0);
    badge.textContent = num > 99 ? '99+' : String(num);
    badge.hidden = num <= 0;
  }

  function renderItems(items) {
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.style.margin = '12px';
      empty.textContent = 'No notifications yet.';
      list.append(empty);
      return;
    }

    items.forEach((n) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `notif-item${n.read ? '' : ' unread'}`;

      const title = document.createElement('strong');
      title.textContent = n.title;
      const body = document.createElement('span');
      body.textContent = n.body;
      const time = document.createElement('small');
      time.textContent = timeAgo(n.createdAt);

      row.append(title, body, time);
      row.addEventListener('click', async () => {
        if (!n.read) {
          try {
            const res = await apiRequest(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
              method: 'PATCH'
            });
            row.classList.remove('unread');
            updateBadge(res.unreadCount);
          } catch {
            // ignore
          }
        }
        if (n.link) {
          window.location.href = n.link;
        }
      });
      list.append(row);
    });
  }

  async function refresh() {
    try {
      const data = await apiRequest('/api/notifications');
      updateBadge(data.unreadCount);
      renderItems(data.notifications || []);
    } catch {
      // Keep badge silent if offline
    }
  }

  btn.addEventListener('click', async (event) => {
    event.stopPropagation();
    const isHidden = panel.hidden;
    panel.hidden = !isHidden;
    btn.setAttribute('aria-expanded', String(isHidden));
    if (isHidden) {
      await refresh();
    }
  });

  markAllBtn.addEventListener('click', async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      updateBadge(0);
      await refresh();
    } catch {
      // ignore
    }
  });

  document.addEventListener('click', (event) => {
    if (!mount.contains(event.target)) {
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
  });

  refresh();
  return { refresh };
}
