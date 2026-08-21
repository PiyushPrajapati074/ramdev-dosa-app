/**
 * RAMDEV DOSA – Google Apps Script Backend (Sales + Expenses + Salary Log)
 * =======================================================================
 *
 * Sheet Tabs:
 *  1. Sheet1 (Daily Sales & Expenses)
 *  2. Salary_Log (Salary / Advance Payments)
 */

const SHEET_NAME        = 'Sheet1';
const SALARY_SHEET_NAME = 'Salary_Log';

function doPost(e) {
  try {
    const raw  = e.postData ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';

    if (action === 'upsert') {
      return upsertEntry(body.date, body.data);
    } else if (action === 'salary_upsert') {
      return upsertSalaryEntry(body.data);
    }

    return jsonResponse({ success: false, error: 'Unknown action: ' + action });

  } catch (err) {
    console.error('doPost error:', err.message);
    return jsonResponse({ success: false, error: err.message });
  }
}

function doGet(e) {
  const action = (e.parameter && e.parameter.action) || '';
  if (action === 'read') return readAll();
  return jsonResponse({ success: true, message: 'Ramdev Dosa Sales & Salary API is running ✅' });
}

// ─── Daily Entry Upsert ──────────────────────────────────────────────────────
function upsertEntry(date, item) {
  if (!date || !item) {
    return jsonResponse({ success: false, error: 'Missing date or data' });
  }

  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const lastRow = sheet.getLastRow();

  if (lastRow === 0) {
    sheet.appendRow([
      'Date',
      'Cash Sales',
      'Online Sales',
      'Total Sales',
      'Cash Expense',
      'Online Expense',
      'Total Expenses',
      'Daily Net Profit'
    ]);
  }

  const currentLast = sheet.getLastRow();
  if (currentLast > 1) {
    const dates = sheet.getRange(2, 1, currentLast - 1, 1).getValues();
    for (let i = dates.length - 1; i >= 0; i--) {
      if (normalizeDate(dates[i][0]) === date) {
        sheet.deleteRow(i + 2);
      }
    }
  }

  const dateVal = new Date(date + 'T00:00:00');
  const cIn  = Number(item.cashIncome || 0);
  const oIn  = Number(item.onlineIncome || 0);
  const tIn  = Number(item.totalIncome || (cIn + oIn));
  const cExp = Number(item.cashExpense || 0);
  const oExp = Number(item.onlineExpense || 0);
  const tExp = Number(item.totalExpense || (cExp + oExp));
  const dayNet = Number(item.dailyNetProfit !== undefined ? item.dailyNetProfit : (tIn - tExp));

  sheet.appendRow([
    dateVal,
    cIn,
    oIn,
    tIn,
    cExp,
    oExp,
    tExp,
    dayNet
  ]);

  try {
    const newLast = sheet.getLastRow();
    if (newLast >= 2) {
      sheet.getRange(2, 1, newLast - 1, 1).setNumberFormat('DD/MM/YYYY');
    }
  } catch(e) {}

  return jsonResponse({ success: true, message: 'Saved entry for ' + date });
}

// ─── Salary Entry Upsert ─────────────────────────────────────────────────────
function upsertSalaryEntry(item) {
  if (!item || !item.date) {
    return jsonResponse({ success: false, error: 'Missing salary entry data' });
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let salarySheet = ss.getSheetByName(SALARY_SHEET_NAME);

  if (!salarySheet) {
    salarySheet = ss.insertSheet(SALARY_SHEET_NAME);
    salarySheet.appendRow([
      'Log ID',
      'Date',
      'Staff Name',
      'Amount (₹)',
      'Note'
    ]);
  }

  const dateVal = new Date(item.date + 'T00:00:00');

  salarySheet.appendRow([
    item.id || '',
    dateVal,
    item.staffName || '',
    Number(item.amount || 0),
    item.note || ''
  ]);

  try {
    const newLast = salarySheet.getLastRow();
    if (newLast >= 2) {
      salarySheet.getRange(2, 2, newLast - 1, 1).setNumberFormat('DD/MM/YYYY');
    }
  } catch(e) {}

  return jsonResponse({ success: true, message: 'Saved salary log for ' + item.staffName });
}

function readAll() {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const lastRow = sheet.getLastRow();

  if (lastRow <= 1) return jsonResponse({ success: true, data: [] });

  const all  = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  const rows = all.map(function(row) {
    return {
      date: normalizeDate(row[0]),
      cashIncome: row[1],
      onlineIncome: row[2],
      totalIncome: row[3],
      cashExpense: row[4],
      onlineExpense: row[5],
      totalExpense: row[6],
      dailyNetProfit: row[7]
    };
  });

  return jsonResponse({ success: true, data: rows });
}

function jsonResponse(obj) {
  const output = ContentService.createTextOutput(JSON.stringify(obj));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

function normalizeDate(val) {
  if (!val) return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }
  const str = String(val).trim();
  const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    return slashMatch[3] + '-' + slashMatch[1].padStart(2, '0') + '-' + slashMatch[2].padStart(2, '0');
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return str;
}
