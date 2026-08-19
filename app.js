// ===================================
//  RAMDEV DOSA – SALES TRACKER APP
//  app.js – Full application logic
// ===================================

const STORAGE_KEY   = 'ramdev_dosa_entries';
const SCRIPT_URL_KEY = 'ramdev_dosa_script_url';

// ── State ──────────────────────────────────────────────────
let entries       = loadEntries();
let scriptUrl     = localStorage.getItem(SCRIPT_URL_KEY) || '';
let editingKey    = null;   // date string being edited
let deletingKey   = null;   // date string being deleted
let activeTab     = 'entry';

// ── DOM Refs ───────────────────────────────────────────────
const splash        = document.getElementById('splash-screen');
const setupModal    = document.getElementById('setup-modal');
const app           = document.getElementById('app');

const scriptInput   = document.getElementById('script-url-input');
const saveSetupBtn  = document.getElementById('save-setup-btn');
const skipSetupBtn  = document.getElementById('skip-setup-btn');
const openSettingsBtn = document.getElementById('open-settings-btn');

const tabs          = document.querySelectorAll('.tab');
const tabContents   = document.querySelectorAll('.tab-content');

const entryDate     = document.getElementById('entry-date');
const cashInput     = document.getElementById('cash-amount');
const onlineInput   = document.getElementById('online-amount');
const submitBtn     = document.getElementById('submit-btn');
const previewCash   = document.getElementById('preview-cash');
const previewOnline = document.getElementById('preview-online');
const previewTotal  = document.getElementById('preview-total');

const historyFilter = document.getElementById('history-filter-month');
const clearFilterBtn= document.getElementById('clear-filter-btn');
const historyList   = document.getElementById('history-list');

const sumMonthSelect= document.getElementById('summary-month-select');
const sumCash       = document.getElementById('sum-cash');
const sumOnline     = document.getElementById('sum-online');
const sumGrand      = document.getElementById('sum-grand');
const sumDays       = document.getElementById('sum-days');
const barChart      = document.getElementById('bar-chart');

const editModal     = document.getElementById('edit-modal');
const editDateLabel = document.getElementById('edit-date-label');
const editCash      = document.getElementById('edit-cash');
const editOnline    = document.getElementById('edit-online');
const saveEditBtn   = document.getElementById('save-edit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const deleteModal   = document.getElementById('delete-modal');
const deleteDateLabel = document.getElementById('delete-date-label');
const confirmDeleteBtn= document.getElementById('confirm-delete-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');

const syncStatus    = document.getElementById('sync-status');
const toast         = document.getElementById('toast');

// ── INIT ───────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Set today's date
  entryDate.value = todayString();

  // Show splash, then decide setup vs app
  setTimeout(() => {
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.style.display = 'none';
      if (!scriptUrl) {
        setupModal.classList.remove('hidden');
      } else {
        showApp();
      }
    }, 500);
  }, 1800);
});

// ── SETUP MODAL ────────────────────────────────────────────
saveSetupBtn.addEventListener('click', () => {
  const url = scriptInput.value.trim();
  if (url && !url.startsWith('https://script.google.com')) {
    showToast('⚠️ Enter a valid Google Apps Script URL', 'error');
    return;
  }
  if (url) {
    scriptUrl = url;
    localStorage.setItem(SCRIPT_URL_KEY, url);
  }
  setupModal.classList.add('hidden');
  showApp();
});

skipSetupBtn.addEventListener('click', () => {
  setupModal.classList.add('hidden');
  showApp();
});

openSettingsBtn.addEventListener('click', () => {
  scriptInput.value = scriptUrl;
  setupModal.classList.remove('hidden');
});

function showApp() {
  app.classList.remove('hidden');
  updateSyncBadge();
  renderHistory();
  renderSummary();
  populateSummaryMonths();
}

// ── TAB NAVIGATION ─────────────────────────────────────────
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    tabs.forEach(t => t.classList.toggle('active', t === tab));
    tabContents.forEach(c => {
      c.classList.toggle('active', c.id === 'tab-content-' + target);
      c.classList.toggle('hidden', c.id !== 'tab-content-' + target);
    });
    activeTab = target;
    if (target === 'history') renderHistory();
    if (target === 'summary') { populateSummaryMonths(); renderSummary(); }
  });
});

// ── LIVE PREVIEW ───────────────────────────────────────────
function updatePreview() {
  const cash   = parseNum(cashInput.value);
  const online = parseNum(onlineInput.value);
  const total  = cash + online;
  previewCash.textContent   = formatRupee(cash);
  previewOnline.textContent = formatRupee(online);
  previewTotal.textContent  = formatRupee(total);
}
cashInput.addEventListener('input', updatePreview);
onlineInput.addEventListener('input', updatePreview);

// ── SUBMIT ENTRY ───────────────────────────────────────────
submitBtn.addEventListener('click', async () => {
  const date   = entryDate.value;
  const cash   = parseNum(cashInput.value);
  const online = parseNum(onlineInput.value);

  if (!date) { showToast('📅 Please select a date', 'error'); return; }
  if (cash === 0 && online === 0) { showToast('💰 Enter at least one amount', 'error'); return; }

  // Build entry (per row: one Cash row + one Online row, matching sheet format)
  const entry = { date, cash, online, savedAt: new Date().toISOString() };

  // Store locally
  entries[date] = entry;
  saveEntries();

  // Try cloud sync
  await syncToSheet(entry);

  // Reset form
  cashInput.value   = '';
  onlineInput.value = '';
  updatePreview();

  showToast('✅ Entry saved for ' + formatDateDisplay(date), 'success');

  // Refresh other tabs
  renderHistory();
  populateSummaryMonths();
  renderSummary();
});

// ── HISTORY ────────────────────────────────────────────────
historyFilter.addEventListener('change', renderHistory);
clearFilterBtn.addEventListener('click', () => {
  historyFilter.value = '';
  renderHistory();
});

function renderHistory() {
  const filterMonth = historyFilter.value; // "YYYY-MM" or ""
  let keys = Object.keys(entries).sort((a, b) => b.localeCompare(a));

  if (filterMonth) {
    keys = keys.filter(k => k.startsWith(filterMonth));
  }

  if (keys.length === 0) {
    historyList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>No entries found.<br>${filterMonth ? 'Try a different month.' : 'Add your first entry!'}</p>
      </div>`;
    return;
  }

  historyList.innerHTML = keys.map(key => {
    const e    = entries[key];
    const d    = new Date(key + 'T00:00:00');
    const day  = d.getDate();
    const mon  = d.toLocaleString('en-IN', { month: 'short' });
    const total= e.cash + e.online;
    return `
      <div class="history-item" data-key="${key}">
        <div class="history-date-badge">
          <div class="day">${day}</div>
          <div class="month">${mon}</div>
        </div>
        <div class="history-amounts">
          <div class="history-row">
            <span class="label">💵 Cash</span>
            <span class="val" style="color:var(--cash-color)">${formatRupee(e.cash)}</span>
          </div>
          <div class="history-row">
            <span class="label">📱 Online</span>
            <span class="val" style="color:var(--online-color)">${formatRupee(e.online)}</span>
          </div>
          <div class="history-total">
            <span>Total</span>
            <span style="color:var(--primary)">${formatRupee(total)}</span>
          </div>
        </div>
        <div class="history-actions">
          <button class="icon-btn edit-btn" data-key="${key}" title="Edit">✏️</button>
          <button class="icon-btn del delete-btn" data-key="${key}" title="Delete">🗑️</button>
        </div>
      </div>`;
  }).join('');

  // Attach events
  historyList.querySelectorAll('.edit-btn').forEach(btn =>
    btn.addEventListener('click', () => openEditModal(btn.dataset.key))
  );
  historyList.querySelectorAll('.delete-btn').forEach(btn =>
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.key))
  );
}

// ── EDIT MODAL ─────────────────────────────────────────────
function openEditModal(key) {
  editingKey = key;
  const e = entries[key];
  editDateLabel.textContent = '📅 ' + formatDateDisplay(key);
  editCash.value   = e.cash   || '';
  editOnline.value = e.online || '';
  editModal.classList.remove('hidden');
}

saveEditBtn.addEventListener('click', async () => {
  if (!editingKey) return;
  const cash   = parseNum(editCash.value);
  const online = parseNum(editOnline.value);
  entries[editingKey] = { ...entries[editingKey], cash, online, updatedAt: new Date().toISOString() };
  saveEntries();
  await syncToSheet(entries[editingKey]);
  editModal.classList.add('hidden');
  editingKey = null;
  renderHistory();
  renderSummary();
  showToast('✅ Entry updated', 'success');
});

cancelEditBtn.addEventListener('click', () => {
  editModal.classList.add('hidden');
  editingKey = null;
});
document.getElementById('edit-modal-overlay').addEventListener('click', () => {
  editModal.classList.add('hidden');
  editingKey = null;
});

// ── DELETE MODAL ───────────────────────────────────────────
function openDeleteModal(key) {
  deletingKey = key;
  deleteDateLabel.textContent = 'Delete entry for ' + formatDateDisplay(key) + '?';
  deleteModal.classList.remove('hidden');
}

confirmDeleteBtn.addEventListener('click', () => {
  if (!deletingKey) return;
  delete entries[deletingKey];
  saveEntries();
  deleteModal.classList.add('hidden');
  deletingKey = null;
  renderHistory();
  populateSummaryMonths();
  renderSummary();
  showToast('🗑️ Entry deleted', 'error');
});

cancelDeleteBtn.addEventListener('click', () => {
  deleteModal.classList.add('hidden');
  deletingKey = null;
});
document.getElementById('delete-modal-overlay').addEventListener('click', () => {
  deleteModal.classList.add('hidden');
  deletingKey = null;
});

// ── SUMMARY ────────────────────────────────────────────────
function populateSummaryMonths() {
  const months = [...new Set(Object.keys(entries).map(k => k.slice(0, 7)))].sort().reverse();
  const current = sumMonthSelect.value;

  sumMonthSelect.innerHTML = months.map(m => {
    const d = new Date(m + '-01');
    const label = d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    return `<option value="${m}" ${m === current ? 'selected' : ''}>${label}</option>`;
  }).join('');

  if (!current && months.length) sumMonthSelect.value = months[0];
}

sumMonthSelect.addEventListener('change', renderSummary);

function renderSummary() {
  const month = sumMonthSelect.value;
  const keys  = Object.keys(entries).filter(k => !month || k.startsWith(month)).sort();

  let totalCash = 0, totalOnline = 0, days = 0;
  const dayData = [];

  keys.forEach(k => {
    const e = entries[k];
    totalCash   += e.cash;
    totalOnline += e.online;
    days++;
    dayData.push({ key: k, total: e.cash + e.online });
  });

  sumCash.textContent   = formatRupee(totalCash);
  sumOnline.textContent = formatRupee(totalOnline);
  sumGrand.textContent  = formatRupee(totalCash + totalOnline);
  sumDays.textContent   = days;

  // Bar chart
  const maxVal = Math.max(...dayData.map(d => d.total), 1);
  barChart.innerHTML = dayData.length === 0
    ? '<div class="empty-state" style="padding:20px"><p>No data for this month.</p></div>'
    : dayData.map(d => {
        const pct = Math.round((d.total / maxVal) * 100);
        const dateD = new Date(d.key + 'T00:00:00');
        const label = dateD.getDate() + '/' + (dateD.getMonth() + 1);
        return `
          <div class="bar-row">
            <span class="bar-date">${label}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%"></div>
            </div>
            <span class="bar-val">${formatRupeeShort(d.total)}</span>
          </div>`;
      }).join('');
}

// ── GOOGLE SHEET SYNC ──────────────────────────────────────
// NOTE: Google Apps Script doesn't support CORS preflight (OPTIONS).
// We use 'no-cors' mode which means the browser won't expose the response,
// but the POST still reaches the server and data is saved.
// We send data as a simple text body (not application/json) to avoid preflight.
async function syncToSheet(entry) {
  if (!scriptUrl) return;

  updateSyncBadge('syncing');
  try {
    // Build payload as plain text JSON — sent with text/plain to avoid CORS preflight
    const rows = [];
    if (entry.cash   > 0) rows.push([entry.date, entry.cash,   'Cash']);
    if (entry.online > 0) rows.push([entry.date, entry.online, 'Online']);

    const payload = JSON.stringify({ action: 'upsert', date: entry.date, rows });

    // Use no-cors + text/plain — this avoids the CORS preflight OPTIONS request
    // The request WILL reach Apps Script even though we can't read the response
    await fetch(scriptUrl, {
      method: 'POST',
      mode: 'no-cors',          // ← KEY FIX: bypasses CORS preflight
      headers: { 'Content-Type': 'text/plain' },  // ← simple header = no preflight
      body: payload,
    });

    // With no-cors we can't read the response, but if no network error = success
    updateSyncBadge('on');
    console.log('Synced to sheet:', entry.date);
  } catch (err) {
    console.warn('Sync failed:', err);
    updateSyncBadge('off');
    showToast('⚠️ Saved locally – cloud sync failed', 'error');
  }
}

function updateSyncBadge(state) {
  if (!scriptUrl) {
    syncStatus.textContent = '☁️ Local Mode';
    syncStatus.className = 'header-sub cloud-off';
    return;
  }
  if (state === 'syncing') {
    syncStatus.innerHTML = '<span class="spinner"></span> Syncing…';
    syncStatus.className = 'header-sub cloud-off';
  } else if (state === 'on') {
    syncStatus.textContent = '✅ Cloud Synced';
    syncStatus.className = 'header-sub cloud-on';
  } else {
    syncStatus.textContent = '☁️ Sync Failed';
    syncStatus.className = 'header-sub cloud-off';
  }
}

// ── TOAST ──────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className   = 'toast ' + type;
  // force reflow
  void toast.offsetWidth;
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 2800);
}

// ── STORAGE ────────────────────────────────────────────────
function loadEntries() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}
function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// ── UTILITIES ──────────────────────────────────────────────
function todayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseNum(v) {
  const n = parseFloat(v);
  return isNaN(n) || n < 0 ? 0 : n;
}

function formatRupee(n) {
  return '₹' + n.toLocaleString('en-IN');
}

function formatRupeeShort(n) {
  if (n >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
  if (n >= 1000)   return '₹' + (n / 1000).toFixed(1) + 'k';
  return '₹' + n;
}

function formatDateDisplay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
