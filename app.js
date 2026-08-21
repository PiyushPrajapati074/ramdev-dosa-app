// ===================================
//  RAMDEV DOSA – SALES, EXPENSES & SALARY APP
//  app.js – Full application logic
// ===================================

const STORAGE_KEY        = 'ramdev_dosa_entries_v3';
const STAFF_STORAGE_KEY  = 'ramdev_dosa_staff_v1';
const SALARY_LOG_KEY     = 'ramdev_dosa_salary_log_v1';
const SCRIPT_URL_KEY     = 'ramdev_dosa_script_url';

// ── State ──────────────────────────────────────────────────
let entries       = loadEntries();
let staffList     = loadStaff();
let salaryLog     = loadSalaryLog();
let scriptUrl     = localStorage.getItem(SCRIPT_URL_KEY) || '';

let editingKey    = null;
let deletingKey   = null;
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

// Entry Tab
const entryDate          = document.getElementById('entry-date');
const cashIncomeInput    = document.getElementById('cash-income');
const onlineIncomeInput  = document.getElementById('online-income');
const cashExpenseInput   = document.getElementById('cash-expense');
const onlineExpenseInput = document.getElementById('online-expense');
const submitBtn          = document.getElementById('submit-btn');

// History Tab
const historyFilter  = document.getElementById('history-filter-month');
const clearFilterBtn = document.getElementById('clear-filter-btn');
const historyList    = document.getElementById('history-list');

// Salary Tab
const openAddStaffBtn   = document.getElementById('open-add-staff-btn');
const staffChips        = document.getElementById('staff-chips');
const salaryDate        = document.getElementById('salary-date');
const salaryStaffSelect = document.getElementById('salary-staff-select');
const salaryAmount      = document.getElementById('salary-amount');
const saveSalaryEntryBtn= document.getElementById('save-salary-entry-btn');
const salaryLedgerMonth = document.getElementById('salary-ledger-month');
const staffLedgerCards  = document.getElementById('staff-ledger-cards');
const salaryHistoryList = document.getElementById('salary-history-list');

// Add Staff Modal
const addStaffModal     = document.getElementById('add-staff-modal');
const newStaffName      = document.getElementById('new-staff-name');
const newStaffSalary    = document.getElementById('new-staff-salary');
const saveNewStaffBtn   = document.getElementById('save-new-staff-btn');
const cancelAddStaffBtn = document.getElementById('cancel-add-staff-btn');

// Summary Tab
const sumMonthSelect   = document.getElementById('summary-month-select');
const sumTotalSales    = document.getElementById('sum-total-sales');
const sumCashSales     = document.getElementById('sum-cash-sales');
const sumOnlineSales   = document.getElementById('sum-online-sales');
const sumTotalExpenses = document.getElementById('sum-total-expenses');
const sumTotalSalaryExp= document.getElementById('sum-total-salary-exp');
const sumGrossProfit   = document.getElementById('sum-gross-profit');
const sumProfitMinus550= document.getElementById('sum-profit-minus550');
const sumCut5Percent   = document.getElementById('sum-cut-5percent');
const sumFinalProfit   = document.getElementById('sum-final-profit');
const sumRatio         = document.getElementById('sum-ratio');
const barChart         = document.getElementById('bar-chart');

// Edit Entry Modal
const editModal        = document.getElementById('edit-modal');
const editDateLabel    = document.getElementById('edit-date-label');
const editCashIncome   = document.getElementById('edit-cash-income');
const editOnlineIncome = document.getElementById('edit-online-income');
const editCashExpense  = document.getElementById('edit-cash-expense');
const editOnlineExpense= document.getElementById('edit-online-expense');
const saveEditBtn      = document.getElementById('save-edit-btn');
const cancelEditBtn    = document.getElementById('cancel-edit-btn');

// Delete Modal
const deleteModal     = document.getElementById('delete-modal');
const deleteDateLabel = document.getElementById('delete-date-label');
const confirmDeleteBtn= document.getElementById('confirm-delete-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');

const syncStatus    = document.getElementById('sync-status');
const toast         = document.getElementById('toast');

// ── INIT ───────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  entryDate.value  = todayString();
  salaryDate.value = todayString();
  salaryLedgerMonth.value = todayString().slice(0, 7);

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
  }, 1400);
});

// ── SETUP MODAL ────────────────────────────────────────────
saveSetupBtn.addEventListener('click', () => {
  const url = scriptInput.value.trim();
  if (url && !url.startsWith('https://script.google.com')) {
    showToast('⚠️ સાચું Google Apps Script URL ઉમેરો', 'error');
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
  renderStaffSection();
  renderSalaryHistory();
  renderStaffLedger();
  populateSummaryMonths();
  renderSummary();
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
    if (target === 'salary')  { renderStaffSection(); renderStaffLedger(); renderSalaryHistory(); }
    if (target === 'summary') { populateSummaryMonths(); renderSummary(); }
  });
});

// ── SUBMIT DAILY ENTRY ──────────────────────────────────────
submitBtn.addEventListener('click', async () => {
  const date     = entryDate.value;
  const cashIn   = parseNum(cashIncomeInput.value);
  const onlineIn = parseNum(onlineIncomeInput.value);
  const cashExp  = parseNum(cashExpenseInput.value);
  const onlineExp= parseNum(onlineExpenseInput.value);

  if (!date) { showToast('📅 કૃપા કરીને તારીખ પસંદ કરો', 'error'); return; }
  if (cashIn === 0 && onlineIn === 0 && cashExp === 0 && onlineExp === 0) {
    showToast('💰 ઓછામાં ઓછી એક આવક અથવા ખર્ચ ઉમેરો', 'error'); return;
  }

  const totIn  = cashIn + onlineIn;
  const totExp = cashExp + onlineExp;
  const dailyNet = totIn - totExp;

  const entry = {
    date,
    cashIncome: cashIn,
    onlineIncome: onlineIn,
    cashExpense: cashExp,
    onlineExpense: onlineExp,
    totalIncome: totIn,
    totalExpense: totExp,
    dailyNetProfit: dailyNet,
    savedAt: new Date().toISOString()
  };

  entries[date] = entry;
  saveEntries();
  await syncToSheet(entry);

  cashIncomeInput.value    = '';
  onlineIncomeInput.value  = '';
  cashExpenseInput.value   = '';
  onlineExpenseInput.value = '';

  showToast('✅ એન્ટ્રી સેવ થઈ ગઈ: ' + formatDateDisplay(date), 'success');

  renderHistory();
  populateSummaryMonths();
  renderSummary();
});

// ── HISTORY TAB ────────────────────────────────────────────
historyFilter.addEventListener('change', renderHistory);
clearFilterBtn.addEventListener('click', () => {
  historyFilter.value = '';
  renderHistory();
});

function renderHistory() {
  const filterMonth = historyFilter.value;
  let keys = Object.keys(entries).sort((a, b) => b.localeCompare(a));

  if (filterMonth) {
    keys = keys.filter(k => k.startsWith(filterMonth));
  }

  if (keys.length === 0) {
    historyList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>કોઈ એન્ટ્રી મળી નથી.<br>${filterMonth ? 'બીજો મહિનો પસંદ કરો.' : 'નવી એન્ટ્રી ઉમેરો!'}</p>
      </div>`;
    return;
  }

  historyList.innerHTML = keys.map(key => {
    const e     = entries[key];
    const d     = new Date(key + 'T00:00:00');
    const day   = d.getDate();
    const mon   = d.toLocaleString('gu-IN', { month: 'short' });
    const cIn   = e.cashIncome || e.cash || 0;
    const oIn   = e.onlineIncome || e.online || 0;
    const cExp  = e.cashExpense || 0;
    const oExp  = e.onlineExpense || 0;
    const totIn = e.totalIncome || (cIn + oIn);
    const totExp= e.totalExpense || (cExp + oExp);
    const dayNet= e.dailyNetProfit !== undefined ? e.dailyNetProfit : (totIn - totExp);

    return `
      <div class="history-item" data-key="${key}">
        <div class="history-date-badge">
          <div class="day">${day}</div>
          <div class="month">${mon}</div>
        </div>
        <div class="history-amounts">
          <div class="history-row">
            <span class="label">📈 આવક: 💵 ${formatRupee(cIn)} | 📱 ${formatRupee(oIn)}</span>
            <span class="val" style="color:var(--cash-color)">${formatRupee(totIn)}</span>
          </div>
          <div class="history-row">
            <span class="label">📉 ખર્ચ: 💸 ${formatRupee(cExp)} | 💳 ${formatRupee(oExp)}</span>
            <span class="val" style="color:var(--expense-color)">${formatRupee(totExp)}</span>
          </div>
          <div class="history-total">
            <span>દૈનિક ચોખ્ખો હિસાબ</span>
            <span style="color:${dayNet >= 0 ? '#10B981' : '#EF4444'}">${formatRupee(dayNet)}</span>
          </div>
        </div>
        <div class="history-actions">
          <button class="icon-btn edit-btn" data-key="${key}" title="સુધારો">✏️</button>
          <button class="icon-btn del delete-btn" data-key="${key}" title="કાઢી નાખો">🗑️</button>
        </div>
      </div>`;
  }).join('');

  historyList.querySelectorAll('.edit-btn').forEach(btn =>
    btn.addEventListener('click', () => openEditModal(btn.dataset.key))
  );
  historyList.querySelectorAll('.delete-btn').forEach(btn =>
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.key))
  );
}

// ── STAFF & SALARY TAB LOGIC ───────────────────────────────
openAddStaffBtn.addEventListener('click', () => {
  newStaffName.value   = '';
  newStaffSalary.value = '';
  addStaffModal.classList.remove('hidden');
});

cancelAddStaffBtn.addEventListener('click', () => {
  addStaffModal.classList.add('hidden');
});
document.getElementById('add-staff-overlay').addEventListener('click', () => {
  addStaffModal.classList.add('hidden');
});

saveNewStaffBtn.addEventListener('click', () => {
  const name   = newStaffName.value.trim();
  const salary = parseNum(newStaffSalary.value);

  if (!name) { showToast('👤 કર્મચારીનું નામ ઉમેરો', 'error'); return; }

  const id = 'st_' + Date.now();
  staffList.push({ id, name, salary });
  saveStaff();

  addStaffModal.classList.add('hidden');
  renderStaffSection();
  renderStaffLedger();
  showToast('👤 નવો કર્મચારી ઉમેરાયો: ' + name, 'success');
});

function renderStaffSection() {
  if (staffList.length === 0) {
    staffChips.innerHTML = `<span style="font-size:12px; color:var(--text-muted)">કોઈ કર્મચારી ઉમેરાયેલ નથી. + નવો કર્મચારી પર ક્લિક કરો.</span>`;
  } else {
    staffChips.innerHTML = staffList.map(st => `
      <div class="staff-chip">
        <span>👤 ${st.name}</span>
        <span class="salary-tag">${formatRupee(st.salary)}/મહિને</span>
        <button class="remove-staff-btn" onclick="deleteStaff('${st.id}')" title="કાઢી નાખો">✕</button>
      </div>
    `).join('');
  }

  salaryStaffSelect.innerHTML = staffList.length === 0
    ? `<option value="">-- કર્મચારી ઉમેરો --</option>`
    : staffList.map(st => `<option value="${st.id}">${st.name} (${formatRupee(st.salary)}/માસિક)</option>`).join('');
}

window.deleteStaff = function(id) {
  staffList = staffList.filter(s => s.id !== id);
  saveStaff();
  renderStaffSection();
  renderStaffLedger();
  showToast('🗑️ કર્મચારી કાઢી નાખ્યો', 'error');
};

// Save Salary Entry
saveSalaryEntryBtn.addEventListener('click', async () => {
  const date    = salaryDate.value;
  const staffId = salaryStaffSelect.value;
  const amount  = parseNum(salaryAmount.value);

  if (!date) { showToast('📅 તારીખ પસંદ કરો', 'error'); return; }
  if (!staffId) { showToast('👤 કર્મચારી પસંદ કરો', 'error'); return; }
  if (amount <= 0) { showToast('💰 રકમ ઉમેરો', 'error'); return; }

  const staff = staffList.find(s => s.id === staffId);
  const staffName = staff ? staff.name : 'Unknown';

  const entry = {
    id: 'sal_' + Date.now(),
    date,
    staffId,
    staffName,
    amount,
    createdAt: new Date().toISOString()
  };

  salaryLog.push(entry);
  saveSalaryLog();

  await syncSalaryToSheet(entry);

  salaryAmount.value = '';

  showToast(`✅ ${staffName} ને ${formatRupee(amount)} સેવ થયો`, 'success');

  renderSalaryHistory();
  renderStaffLedger();
  renderSummary();
});

salaryLedgerMonth.addEventListener('change', renderStaffLedger);

function renderStaffLedger() {
  const month = salaryLedgerMonth.value; // YYYY-MM

  if (staffList.length === 0) {
    staffLedgerCards.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">👥</div>
        <p>હિસાબ જોવા માટે કર્મચારીઓ ઉમેરો.</p>
      </div>`;
    return;
  }

  staffLedgerCards.innerHTML = staffList.map(st => {
    const staffLogs = salaryLog.filter(l => l.staffId === st.id && l.date.startsWith(month));
    const totalPaidInMonth = staffLogs.reduce((acc, l) => acc + l.amount, 0);

    const fixedSalary = st.salary || 0;
    const remainingBalance = fixedSalary - totalPaidInMonth;

    return `
      <div class="staff-ledger-card">
        <div class="staff-ledger-header">
          <div>
            <div class="staff-ledger-name">👤 ${st.name}</div>
            <div class="staff-ledger-fixed">માસિક નક્કી કરેલ: <strong style="color:var(--primary)">${formatRupee(fixedSalary)}</strong></div>
          </div>
        </div>
        <div class="staff-ledger-stats" style="grid-template-columns: 1fr 1fr">
          <div>
            <div class="staff-stat-label">કુલ આપેલ રકમ</div>
            <div class="staff-stat-val" style="color:#F59E0B">${formatRupee(totalPaidInMonth)}</div>
          </div>
          <div>
            <div class="staff-stat-label">બાકી નીકળતો પગાર</div>
            <div class="staff-stat-val" style="color:${remainingBalance >= 0 ? '#10B981' : '#EF4444'}">${formatRupee(remainingBalance)}</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderSalaryHistory() {
  const logs = [...salaryLog].sort((a, b) => b.date.localeCompare(a.date));

  if (logs.length === 0) {
    salaryHistoryList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💸</div>
        <p>કોઈ એડવાન્સ/પગાર ચૂકવણી હિસ્ટ્રી નથી.</p>
      </div>`;
    return;
  }

  salaryHistoryList.innerHTML = logs.map(l => {
    const d    = new Date(l.date + 'T00:00:00');
    const day  = d.getDate();
    const mon  = d.toLocaleString('gu-IN', { month: 'short' });

    return `
      <div class="history-item">
        <div class="history-date-badge" style="background:linear-gradient(135deg, rgba(139,92,246,0.2), rgba(139,92,246,0.1)); border-color:rgba(139,92,246,0.3)">
          <div class="day" style="color:var(--salary-color)">${day}</div>
          <div class="month">${mon}</div>
        </div>
        <div class="history-amounts">
          <div class="history-row">
            <span class="label">👤 ${l.staffName}</span>
            <span class="val" style="color:#10B981">${formatRupee(l.amount)}</span>
          </div>
        </div>
        <div class="history-actions">
          <button class="icon-btn del" onclick="deleteSalaryLog('${l.id}')" title="કાઢી નાખો">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

window.deleteSalaryLog = function(id) {
  salaryLog = salaryLog.filter(l => l.id !== id);
  saveSalaryLog();
  renderSalaryHistory();
  renderStaffLedger();
  renderSummary();
  showToast('🗑️ પગાર એન્ટ્રી કાઢી નાખી', 'error');
};

// ── EDIT MODAL ─────────────────────────────────────────────
function openEditModal(key) {
  editingKey = key;
  const e = entries[key];
  editDateLabel.textContent = '📅 ' + formatDateDisplay(key);
  editCashIncome.value    = e.cashIncome || e.cash || '';
  editOnlineIncome.value  = e.onlineIncome || e.online || '';
  editCashExpense.value   = e.cashExpense || '';
  editOnlineExpense.value = e.onlineExpense || '';
  editModal.classList.remove('hidden');
}

saveEditBtn.addEventListener('click', async () => {
  if (!editingKey) return;
  const cIn  = parseNum(editCashIncome.value);
  const oIn  = parseNum(editOnlineIncome.value);
  const cExp = parseNum(editCashExpense.value);
  const oExp = parseNum(editOnlineExpense.value);
  const totIn = cIn + oIn;
  const totExp = cExp + oExp;

  entries[editingKey] = {
    ...entries[editingKey],
    cashIncome: cIn,
    onlineIncome: oIn,
    cashExpense: cExp,
    onlineExpense: oExp,
    totalIncome: totIn,
    totalExpense: totExp,
    dailyNetProfit: totIn - totExp,
    updatedAt: new Date().toISOString()
  };

  saveEntries();
  await syncToSheet(entries[editingKey]);

  editModal.classList.add('hidden');
  editingKey = null;
  renderHistory();
  renderSummary();
  showToast('✅ એન્ટ્રી સુધારાઈ ગઈ', 'success');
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
  deleteDateLabel.textContent = formatDateDisplay(key) + ' ની એન્ટ્રી કાયમ માટે કાઢી નાખવી છે?';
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
  showToast('🗑️ એન્ટ્રી કાઢી નાખી', 'error');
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
  const allMonths = [
    ...Object.keys(entries).map(k => k.slice(0, 7)),
    ...salaryLog.map(l => l.date.slice(0, 7))
  ];
  const months = [...new Set(allMonths)].sort().reverse();
  const current = sumMonthSelect.value;

  sumMonthSelect.innerHTML = months.map(m => {
    const d = new Date(m + '-01');
    const label = d.toLocaleString('gu-IN', { month: 'long', year: 'numeric' });
    return `<option value="${m}" ${m === current ? 'selected' : ''}>${label}</option>`;
  }).join('');

  if (!current && months.length) sumMonthSelect.value = months[0];
}

sumMonthSelect.addEventListener('change', renderSummary);

function renderSummary() {
  const month = sumMonthSelect.value;
  const keys  = Object.keys(entries).filter(k => !month || k.startsWith(month)).sort();

  let totSales = 0, totCashSales = 0, totOnlineSales = 0;
  let totDailyExpenses = 0;
  const dayData = [];

  keys.forEach(k => {
    const e    = entries[k];
    const cIn  = e.cashIncome || e.cash || 0;
    const oIn  = e.onlineIncome || e.online || 0;
    const cExp = e.cashExpense || 0;
    const oExp = e.onlineExpense || 0;
    const tIn  = e.totalIncome || (cIn + oIn);
    const tExp = e.totalExpense || (cExp + oExp);

    totCashSales     += cIn;
    totOnlineSales   += oIn;
    totSales         += tIn;
    totDailyExpenses += tExp;

    dayData.push({ key: k, income: tIn, expense: tExp });
  });

  const monthSalaryLogs = salaryLog.filter(l => !month || l.date.startsWith(month));
  const totSalaryExpenses = monthSalaryLogs.reduce((acc, l) => acc + l.amount, 0);

  const totExpenses = totDailyExpenses + totSalaryExpenses;

  const totGrossProfit = totSales - totExpenses;
  
  const monthlyFixedDeduction = (keys.length > 0) ? 550 : 0;
  const profitMinus550 = totGrossProfit - monthlyFixedDeduction;

  const cut5Percent = profitMinus550 > 0 ? (profitMinus550 * 0.05) : 0;
  
  const finalProfit = profitMinus550 - cut5Percent;

  sumTotalSales.textContent    = formatRupee(totSales);
  sumCashSales.textContent     = formatRupee(totCashSales);
  sumOnlineSales.textContent   = formatRupee(totOnlineSales);
  sumTotalExpenses.textContent = formatRupee(totExpenses);
  sumTotalSalaryExp.textContent= formatRupee(totSalaryExpenses);
  sumGrossProfit.textContent   = formatRupee(totGrossProfit);
  sumProfitMinus550.textContent= formatRupee(profitMinus550);
  sumCut5Percent.textContent   = formatRupee(cut5Percent);
  sumFinalProfit.textContent   = formatRupee(finalProfit);

  const totalVolume = totSales + totExpenses;
  if (totalVolume > 0) {
    const incPct = Math.round((totSales / totalVolume) * 100);
    const expPct = 100 - incPct;
    sumRatio.textContent = `આવક ${incPct}% / ખર્ચ ${expPct}%`;
  } else {
    sumRatio.textContent = `આવક 0% / ખર્ચ 0%`;
  }

  const maxVal = Math.max(...dayData.map(d => Math.max(d.income, d.expense)), 1);
  barChart.innerHTML = dayData.length === 0
    ? '<div class="empty-state" style="padding:20px"><p>આ મહિનાનો કોઈ ડેટા નથી.</p></div>'
    : dayData.map(d => {
        const incPct = Math.round((d.income / maxVal) * 100);
        const expPct = Math.round((d.expense / maxVal) * 100);
        const dateD  = new Date(d.key + 'T00:00:00');
        const label  = dateD.getDate() + '/' + (dateD.getMonth() + 1);
        return `
          <div class="bar-row">
            <span class="bar-date">${label}</span>
            <div class="bar-track">
              <div class="bar-fill-income" style="width:${incPct}%" title="આવક: ${formatRupee(d.income)}"></div>
              <div class="bar-fill-expense" style="width:${expPct}%" title="ખર્ચ: ${formatRupee(d.expense)}"></div>
            </div>
            <span class="bar-val">${formatRupeeShort(d.income)} / ${formatRupeeShort(d.expense)}</span>
          </div>`;
      }).join('');
}

// ── GOOGLE SHEET SYNC ──────────────────────────────────────
async function syncToSheet(entry) {
  if (!scriptUrl) return;

  updateSyncBadge('syncing');
  try {
    const cIn  = entry.cashIncome || entry.cash || 0;
    const oIn  = entry.onlineIncome || entry.online || 0;
    const cExp = entry.cashExpense || 0;
    const oExp = entry.onlineExpense || 0;
    const tIn  = entry.totalIncome || (cIn + oIn);
    const tExp = entry.totalExpense || (cExp + oExp);
    const dailyNet = tIn - tExp;

    const payload = JSON.stringify({
      action: 'upsert',
      date: entry.date,
      data: {
        date: entry.date,
        cashIncome: cIn,
        onlineIncome: oIn,
        cashExpense: cExp,
        onlineExpense: oExp,
        totalIncome: tIn,
        totalExpense: tExp,
        dailyNetProfit: dailyNet
      }
    });

    await fetch(scriptUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: payload,
    });

    updateSyncBadge('on');
  } catch (err) {
    console.warn('Sync failed:', err);
    updateSyncBadge('off');
    showToast('⚠️ લોકલ સેવ થયું – ક્લાઉડ સિંક નિષ્ફળ', 'error');
  }
}

async function syncSalaryToSheet(salaryEntry) {
  if (!scriptUrl) return;

  updateSyncBadge('syncing');
  try {
    const payload = JSON.stringify({
      action: 'salary_upsert',
      data: salaryEntry
    });

    await fetch(scriptUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: payload,
    });

    updateSyncBadge('on');
  } catch (err) {
    console.warn('Salary Sync failed:', err);
    updateSyncBadge('off');
  }
}

function updateSyncBadge(state) {
  if (!scriptUrl) {
    syncStatus.textContent = '☁️ Local Mode';
    syncStatus.className = 'header-sub cloud-off';
    return;
  }
  if (state === 'syncing') {
    syncStatus.innerHTML = '<span class="spinner"></span> સિંકિંગ…';
    syncStatus.className = 'header-sub cloud-off';
  } else if (state === 'on') {
    syncStatus.textContent = '✅ Cloud Synced';
    syncStatus.className = 'header-sub cloud-on';
  } else {
    syncStatus.textContent = '☁️ સિંક નિષ્ફળ';
    syncStatus.className = 'header-sub cloud-off';
  }
}

// ── TOAST ──────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className   = 'toast ' + type;
  void toast.offsetWidth;
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 2800);
}

// ── STORAGE ────────────────────────────────────────────────
function loadEntries() {
  try {
    const v3 = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (v3) return v3;
    const v2 = JSON.parse(localStorage.getItem('ramdev_dosa_entries_v2')) || {};
    return v2;
  } catch { return {}; }
}
function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function loadStaff() {
  try { return JSON.parse(localStorage.getItem(STAFF_STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveStaff() {
  localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staffList));
}

function loadSalaryLog() {
  try { return JSON.parse(localStorage.getItem(SALARY_LOG_KEY)) || []; }
  catch { return []; }
}
function saveSalaryLog() {
  localStorage.setItem(SALARY_LOG_KEY, JSON.stringify(salaryLog));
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
  const isNeg = n < 0;
  const absN = Math.abs(n);
  return (isNeg ? '-₹' : '₹') + Math.round(absN).toLocaleString('en-IN');
}

function formatRupeeShort(n) {
  const isNeg = n < 0;
  const absN = Math.abs(n);
  let str = '₹' + Math.round(absN);
  if (absN >= 100000) str = '₹' + (absN / 100000).toFixed(1) + 'L';
  else if (absN >= 1000) str = '₹' + (absN / 1000).toFixed(1) + 'k';
  return isNeg ? '-' + str : str;
}

function formatDateDisplay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('gu-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
