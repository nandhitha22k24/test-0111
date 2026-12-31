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

const alertEl = document.querySelector('#wallet-alert');
const alertText = document.querySelector('#wallet-alert-text');
const modal = document.querySelector('#add-money-modal');
const addForm = document.querySelector('#add-money-form');
const amountInput = document.querySelector('#add-amount');
const submitBtn = document.querySelector('#add-money-submit');
const txListEl = document.querySelector('#tx-list');
const filterBtns = document.querySelectorAll('.tx-filter-btn[data-type]');

let activeType = '';
let notifWidget = null;

function formatCurrency(val) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number(val || 0));
}

function showAlert(message, type = 'success') {
  alertEl.className = `alert alert-${type}`;
  alertText.textContent = message;
  alertEl.hidden = false;
  setTimeout(() => {
    if (alertText.textContent === message) alertEl.hidden = true;
  }, 4500);
}

function renderTransactions(transactions) {
  txListEl.replaceChildren();
  if (!transactions.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No wallet transactions yet. Click "+ Add Money" to add funds.';
    txListEl.append(empty);
    return;
  }

  transactions.forEach((tx) => {
    const isIn = tx.direction === 'in';
    const item = document.createElement('article');
    item.className = 'tx-item';

    const left = document.createElement('div');
    left.className = 'tx-left';

    const icon = document.createElement('span');
    icon.className = `tx-icon ${isIn ? 'in' : 'out'}`;
    icon.textContent = isIn ? '+' : '−';

    const info = document.createElement('div');
    info.className = 'tx-info';
    const title = document.createElement('strong');
    title.textContent = tx.description;
    const sub = document.createElement('small');
    const dateStr = new Date(tx.createdAt).toLocaleString();
    sub.textContent = `${tx.reference} · ${tx.type.replace('_', ' ')} · ${dateStr}`;
    info.append(title, sub);
    left.append(icon, info);

    const right = document.createElement('div');
    right.className = 'tx-right';
    const amt = document.createElement('span');
    amt.className = `tx-amount ${isIn ? 'in' : 'out'}`;
    amt.textContent = `${isIn ? '+' : '-'}${formatCurrency(tx.amount)}`;
    const bal = document.createElement('span');
    bal.className = 'tx-balance-after';
    bal.textContent = `Balance: ${formatCurrency(tx.balanceAfter)}`;
    right.append(amt, bal);

    item.append(left, right);
    txListEl.append(item);
  });
}

async function loadWallet() {
  try {
    const query = activeType ? `?type=${encodeURIComponent(activeType)}` : '';
    const data = await apiRequest(`/api/wallet${query}`);
    document.querySelector('#wallet-balance').textContent = formatCurrency(data.balance);
    document.querySelector('#total-credits').textContent = formatCurrency(data.totals?.credits || 0);
    document.querySelector('#total-fuel').textContent = formatCurrency(data.totals?.fuelContributions || 0);
    document.querySelector('#total-payments').textContent = formatCurrency(data.totals?.ridePayments || 0);
    renderTransactions(data.transactions || []);
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/wallet';
      return;
    }
    showAlert(error.message, 'error');
  }
}

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeType = btn.dataset.type || '';
    filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
    loadWallet();
  });
});

document.querySelector('#open-add-money-btn')?.addEventListener('click', () => {
  modal.hidden = false;
});
document.querySelector('#add-money-close')?.addEventListener('click', () => {
  modal.hidden = true;
});
document.querySelector('#add-money-cancel')?.addEventListener('click', () => {
  modal.hidden = true;
});
modal?.addEventListener('click', (e) => {
  if (e.target === modal) modal.hidden = true;
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    amountInput.value = btn.dataset.amount;
  });
});

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = 'Adding…';

  try {
    const res = await apiRequest('/api/wallet/add', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(amountInput.value),
        note: document.querySelector('#add-note').value.trim()
      })
    });
    modal.hidden = true;
    addForm.reset();
    amountInput.value = 25;
    showAlert(res.message || 'Funds added!', 'success');
    await loadWallet();
    notifWidget?.refresh();
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Add Funds';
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
    notifWidget = initNotificationBell('#notif-mount');
    await loadWallet();
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = '/login?next=/wallet';
    }
  }
})();

// Fuel Cost-Sharing Calculator
function updateFuelCalculator() {
  const fuel = Math.max(0, Number(document.querySelector('#calc-fuel')?.value || 0));
  const passengers = Math.max(1, Math.min(8, Number(document.querySelector('#calc-passengers')?.value || 1)));
  const rule = document.querySelector('#calc-rule')?.value || 'equal';

  let perPassenger = 0;
  let driverShare = 0;

  if (rule === 'passengers_only') {
    perPassenger = fuel / passengers;
    driverShare = 0;
  } else if (rule === 'driver_half') {
    driverShare = fuel * 0.5;
    perPassenger = (fuel * 0.5) / passengers;
  } else {
    perPassenger = fuel / (passengers + 1);
    driverShare = perPassenger;
  }

  document.querySelector('#calc-per-person').textContent = formatCurrency(perPassenger);
  document.querySelector('#calc-total-out').textContent = formatCurrency(fuel);
  document.querySelector('#calc-pass-out').textContent = String(passengers);
  document.querySelector('#calc-driver-out').textContent = formatCurrency(driverShare);
}

['#calc-fuel', '#calc-passengers', '#calc-rule'].forEach((sel) => {
  const el = document.querySelector(sel);
  el?.addEventListener('input', updateFuelCalculator);
  el?.addEventListener('change', updateFuelCalculator);
});
updateFuelCalculator();
