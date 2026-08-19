/**
 * RAMDEV DOSA – Google Apps Script Backend (FIXED)
 * =================================================
 * IMPORTANT: After pasting this, you MUST create a NEW deployment.
 * Old deployments won't pick up code changes!
 *
 * Steps to redeploy:
 *  1. Paste this code in Apps Script editor
 *  2. Click Save (Ctrl+S)
 *  3. Click Deploy → NEW Deployment (not Manage Deployments)
 *  4. Type: Web App
 *  5. Execute as: Me
 *  6. Who has access: Anyone
 *  7. Click Deploy → Copy the NEW /exec URL
 *  8. Paste the NEW URL in the app's ⚙️ Settings
 */

const SHEET_NAME = 'Sheet1';  // Change if your tab has a different name

// ─── Handle POST requests from the mobile app ────────────────────────────────
// NOTE: The app sends Content-Type: text/plain to avoid CORS preflight.
// So we read from e.postData.contents directly (same as JSON).
function doPost(e) {
  try {
    // Read body — works for both text/plain and application/json
    const raw  = e.postData ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const action = data.action || '';

    if (action === 'upsert') {
      return upsertEntry(data.date, data.rows);
    }

    return jsonResponse({ success: false, error: 'Unknown action: ' + action });

  } catch (err) {
    // Log the error for debugging in Apps Script logs
    console.error('doPost error:', err.message, e.postData);
    return jsonResponse({ success: false, error: err.message });
  }
}

// ─── Handle GET requests ─────────────────────────────────────────────────────
function doGet(e) {
  const action = (e.parameter && e.parameter.action) || '';

  if (action === 'read') {
    return readAll();
  }

  // Health check
  return jsonResponse({ success: true, message: 'Ramdev Dosa API is running ✅' });
}

// ─── Upsert: Remove existing rows for the date, then append new rows ─────────
function upsertEntry(date, rows) {
  if (!date || !rows || rows.length === 0) {
    return jsonResponse({ success: false, error: 'Missing date or rows' });
  }

  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const lastRow = sheet.getLastRow();

  // Delete existing rows for this date (go bottom-to-top)
  if (lastRow > 1) {
    const allData = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    for (let i = allData.length - 1; i >= 0; i--) {
      const cellDate = normalizeDate(allData[i][0]);
      if (cellDate === date) {
        sheet.deleteRow(i + 2); // +2 because row 1 is header, array is 0-indexed
      }
    }
  }

  // Ensure header row exists
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Date', 'Amount', 'Cash']);
  }

  // Append new rows
  rows.forEach(function(row) {
    // row = [dateString, amount, "Cash"/"Online"]
    const dateVal = new Date(row[0] + 'T00:00:00');
    sheet.appendRow([dateVal, Number(row[1]), row[2]]);
  });

  // Format the Date column nicely
  try {
    const newLastRow = sheet.getLastRow();
    if (newLastRow >= 2) {
      sheet.getRange(2, 1, newLastRow - 1, 1)
           .setNumberFormat('DD/MM/YYYY');
    }
  } catch(e) { /* ignore formatting errors */ }

  return jsonResponse({ success: true, message: 'Saved ' + rows.length + ' row(s) for ' + date });
}

// ─── Read all entries ────────────────────────────────────────────────────────
function readAll() {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const lastRow = sheet.getLastRow();

  if (lastRow <= 1) {
    return jsonResponse({ success: true, data: [] });
  }

  const all  = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  const rows = all.map(function(row) {
    return {
      date:   normalizeDate(row[0]),
      amount: row[1],
      type:   row[2]
    };
  });

  return jsonResponse({ success: true, data: rows });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function jsonResponse(obj) {
  const output = ContentService.createTextOutput(JSON.stringify(obj));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// Normalize any date value to "YYYY-MM-DD" string
function normalizeDate(val) {
  if (!val) return '';

  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  const str = String(val).trim();

  // Handle "8/1/2026" → "2026-08-01"
  const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    return slashMatch[3] + '-' +
           slashMatch[1].padStart(2, '0') + '-' +
           slashMatch[2].padStart(2, '0');
  }

  // Already "YYYY-MM-DD"
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  return str;
}
