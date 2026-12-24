/**
 * ============================================================================
 * TECHNOVIZA 2K27 — Google Apps Script Backend (Code.gs)
 * Bound to your Google Sheet (open via Extensions -> Apps Script)
 * Shree Venkateshwara Hi-Tech Engineering College — Department of AIML
 *
 * Features:
 * - Bound to the active Google Sheet (SpreadsheetApp.getActiveSpreadsheet())
 * - Creates column headings automatically on first run / submission
 * - Saves each submission as one row with:
 *     Date and Time, Name, College, Department, Year, Email, Phone,
 *     Events, Team Members, Total Amount, Screenshot Link, Payment Status
 * - Saves payment screenshots to a PRIVATE Google Drive folder (never public!)
 * - Marks every payment as "Pending verification" server-side
 * - Strictly validates all inputs, event names, year, image MIME type,
 *   magic bytes, and max screenshot size (3 MB)
 * - Closes registration automatically after 27/01/2027 11:59 PM IST on server
 * - Does NOT ask for or store a Transaction ID / UTR
 * ============================================================================
 */

const CONFIG = {
  // This script is bound to your Google Sheet (Extensions -> Apps Script).
  // It uses SpreadsheetApp.getActiveSpreadsheet() automatically.
  SHEET_NAME: 'Registrations',

  // REQUIRED: Paste the ID of a PRIVATE Google Drive folder created in your Drive:
  //   https://drive.google.com/drive/folders/<THIS_PART>
  // Keep folder sharing set to "Restricted" (only you / authorized organizers).
  DRIVE_FOLDER_ID: 'PASTE_YOUR_PRIVATE_DRIVE_FOLDER_ID_HERE',

  EVENT_TITLE: 'TECHNOVIZA 2K27',
  FEE_PER_PERSON: 300,

  // Hard server-side registration deadline (IST = UTC+05:30)
  DEADLINE_ISO: '2027-01-27T23:59:59+05:30',
  TIMEZONE: 'Asia/Kolkata',

  // Additional team members besides leader (4 => max 5 people total)
  MAX_TEAM_MEMBERS: 4,

  // Must match script.js (3 MB)
  MAX_SCREENSHOT_BYTES: 3 * 1024 * 1024,

  // Whitelisted values
  ALLOWED_EVENTS: [
    'Paper Presentation',
    'Project Presentation',
    'Web Design',
    'Technical Quiz',
  ],
  ALLOWED_YEARS: [
    '1st Year',
    '2nd Year',
    '3rd Year',
    '4th Year',
    'PG / Other',
  ],
  ALLOWED_MIME_TYPES: [
    'image/png',
    'image/jpeg',
    'image/webp',
  ],

  // Optional: set true to block duplicate registrations using the same email
  PREVENT_DUPLICATE_EMAIL: false,
};

const SHEET_HEADERS = [
  'Date and Time',
  'Name',
  'College',
  'Department',
  'Year',
  'Email',
  'Phone',
  'Events',
  'Team Members',
  'Total Amount',
  'Screenshot Link',
  'Payment Status',
];

/**
 * Optional one-time setup helper. Run from the Apps Script editor after pasting
 * DRIVE_FOLDER_ID to create headers and verify Drive/Sheet permissions immediately.
 */
function setup() {
  const sheet = getOrCreateSheet_();
  const folder = getPrivateFolder_();
  Logger.log('Setup complete!');
  Logger.log('Sheet ready: ' + sheet.getParent().getName() + ' -> ' + sheet.getName());
  Logger.log('Private Drive folder verified: ' + folder.getName());
  Logger.log('Deadline (IST): ' + formatIST_(new Date(CONFIG.DEADLINE_ISO)));
}

/**
 * Health check & live status endpoint (used by frontend to sync deadline state).
 */
function doGet() {
  const now = new Date();
  const deadline = new Date(CONFIG.DEADLINE_ISO);
  const open = now.getTime() <= deadline.getTime();

  return jsonResponse_({
    ok: true,
    event: CONFIG.EVENT_TITLE,
    registrationOpen: open,
    deadlineIST: '27/01/2027 11:59 PM IST',
    serverTimeMs: now.getTime(),
    serverTimeIST: formatIST_(now),
    feePerPerson: CONFIG.FEE_PER_PERSON,
  });
}

/**
 * Main registration submission endpoint.
 * Frontend sends JSON with Content-Type: text/plain;charset=utf-8 to avoid CORS preflight.
 */
function doPost(e) {
  let lock = null;
  let uploadedFile = null;

  try {
    // 1. Enforce server-side deadline FIRST
    const now = new Date();
    const deadline = new Date(CONFIG.DEADLINE_ISO);
    if (now.getTime() > deadline.getTime()) {
      return jsonResponse_({
        ok: false,
        closed: true,
        message: 'Registration closed on 27/01/2027 at 11:59 PM IST.',
      });
    }

    // 2. Parse request body safely
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, message: 'Empty registration request.' });
    }

    let data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse_({ ok: false, message: 'Invalid JSON request payload.' });
    }

    // 3. Validate all fields strictly on the server
    const validated = validatePayload_(data);
    if (!validated.ok) {
      return jsonResponse_({ ok: false, message: validated.message });
    }

    const entry = validated.entry;

    // 4. Acquire script lock to avoid race conditions when appending rows
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonResponse_({
        ok: false,
        message: 'Server is busy right now. Please wait a few seconds and try again.',
      });
    }

    // Creates tab & column headings automatically if missing
    const sheet = getOrCreateSheet_();

    // 5. Optional duplicate email check
    if (CONFIG.PREVENT_DUPLICATE_EMAIL && emailAlreadyExists_(sheet, entry.email)) {
      return jsonResponse_({
        ok: false,
        message: 'This email address is already registered. Please contact the coordinators if you need changes.',
      });
    }

    // 6. Generate Registration ID & recompute total strictly server-side
    const registrationId = generateRegistrationId_(now);
    const participantCount = 1 + entry.teamMembers.length;
    const totalAmount = participantCount * CONFIG.FEE_PER_PERSON;
    const paymentStatus = 'Pending verification';

    // 7. Save screenshot to PRIVATE Google Drive folder (do NOT change sharing!)
    const folder = getPrivateFolder_();
    const safeFileName = buildSafeFileName_(registrationId, entry.leaderName, entry.screenshot.mimeType);
    const blob = Utilities.newBlob(
      entry.screenshot.bytes,
      entry.screenshot.mimeType,
      safeFileName
    );
    uploadedFile = folder.createFile(blob);
    uploadedFile.setDescription(
      CONFIG.EVENT_TITLE +
      ' | RegID: ' + registrationId +
      ' | Leader: ' + entry.leaderName +
      ' | Total: INR ' + totalAmount +
      ' | Status: ' + paymentStatus
    );
    const driveUrl = uploadedFile.getUrl();

    // 8. Append sanitized row to bound Google Sheet (exact 12 columns)
    const row = [
      formatIST_(now),
      sanitizeCell_(entry.leaderName),
      sanitizeCell_(entry.college),
      sanitizeCell_(entry.department),
      sanitizeCell_(entry.year),
      sanitizeCell_(entry.email),
      "'" + entry.phone, // force text format in Sheets
      sanitizeCell_(entry.events.join(', ')),
      sanitizeCell_(entry.teamMembers.length ? entry.teamMembers.join(', ') : 'None (Solo)'),
      totalAmount,
      driveUrl,
      paymentStatus,
    ];

    sheet.appendRow(row);

    return jsonResponse_({
      ok: true,
      registrationId: registrationId,
      leaderName: entry.leaderName,
      events: entry.events,
      participantCount: participantCount,
      totalAmount: totalAmount,
      paymentStatus: paymentStatus,
      submittedAtIST: formatIST_(now),
      message: 'Registration submitted successfully.',
    });
  } catch (err) {
    // Clean up orphaned Drive file if sheet append failed
    if (uploadedFile) {
      try {
        uploadedFile.setTrashed(true);
      } catch (trashErr) {
        Logger.log('Could not clean up orphaned file: ' + trashErr);
      }
    }
    Logger.log('Registration error: ' + err);
    return jsonResponse_({
      ok: false,
      message: 'Server error while saving your registration. Please try again or contact the coordinators.',
    });
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        Logger.log('Lock release warning: ' + releaseErr);
      }
    }
  }
}

/* ============================================================================
   Validation Helpers
   ============================================================================ */

function validatePayload_(data) {
  if (!data || typeof data !== 'object') {
    return { ok: false, message: 'Invalid submission data.' };
  }

  const leaderName = cleanText_(data.leaderName, 80);
  const email = cleanText_(data.email, 120).toLowerCase();
  const phone = normalizePhone_(data.phone);
  const college = cleanText_(data.college, 140);
  const department = cleanText_(data.department, 80);
  const year = cleanText_(data.year, 30);

  if (leaderName.length < 2) {
    return { ok: false, message: 'Please enter a valid full name (at least 2 characters).' };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }

  if (!/^[6-9]\d{9}$/.test(phone)) {
    return { ok: false, message: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  if (college.length < 2) {
    return { ok: false, message: 'Please enter your college name.' };
  }

  if (department.length < 2) {
    return { ok: false, message: 'Please enter your department.' };
  }

  if (CONFIG.ALLOWED_YEARS.indexOf(year) === -1) {
    return { ok: false, message: 'Please select a valid year of study.' };
  }

  // Validate selected events against whitelist
  if (!Array.isArray(data.events) || data.events.length === 0) {
    return { ok: false, message: 'Please select at least one technical event.' };
  }

  const validEvents = [];
  const seenEvents = {};
  for (let i = 0; i < data.events.length; i += 1) {
    const ev = cleanText_(data.events[i], 60);
    if (CONFIG.ALLOWED_EVENTS.indexOf(ev) === -1) {
      return { ok: false, message: 'Invalid event selection: ' + ev };
    }
    if (!seenEvents[ev]) {
      seenEvents[ev] = true;
      validEvents.push(ev);
    }
  }

  // Validate team members
  const rawMembers = Array.isArray(data.teamMembers) ? data.teamMembers : [];
  const teamMembers = [];
  for (let j = 0; j < rawMembers.length; j += 1) {
    const memberName = cleanText_(rawMembers[j], 80);
    if (memberName.length > 0) {
      teamMembers.push(memberName);
    }
  }

  if (teamMembers.length > CONFIG.MAX_TEAM_MEMBERS) {
    return {
      ok: false,
      message: 'Maximum ' + CONFIG.MAX_TEAM_MEMBERS + ' additional team members allowed.',
    };
  }

  // Validate payment screenshot (required, NO transaction ID accepted/required)
  const screenshot = data.screenshot;
  if (!screenshot || typeof screenshot !== 'object') {
    return { ok: false, message: 'Payment screenshot is required.' };
  }

  const mimeType = cleanText_(screenshot.mimeType, 40).toLowerCase();
  if (CONFIG.ALLOWED_MIME_TYPES.indexOf(mimeType) === -1) {
    return { ok: false, message: 'Screenshot must be a PNG, JPG, or WebP image.' };
  }

  let base64 = typeof screenshot.base64 === 'string' ? screenshot.base64.trim() : '';
  if (!base64) {
    return { ok: false, message: 'Payment screenshot data is missing.' };
  }

  // Strip data URL prefix if accidentally included
  const commaIdx = base64.indexOf(',');
  if (commaIdx !== -1) {
    base64 = base64.slice(commaIdx + 1);
  }

  // Fast pre-check before decoding huge payloads
  const maxBase64Chars = Math.ceil(CONFIG.MAX_SCREENSHOT_BYTES * 1.38) + 128;
  if (base64.length > maxBase64Chars) {
    return { ok: false, message: 'Screenshot exceeds the maximum size limit of 3 MB.' };
  }

  let bytes;
  try {
    bytes = Utilities.base64Decode(base64);
  } catch (decodeErr) {
    return { ok: false, message: 'Invalid image encoding. Please re-upload your screenshot.' };
  }

  if (!bytes || bytes.length === 0) {
    return { ok: false, message: 'Uploaded screenshot file is empty.' };
  }

  if (bytes.length > CONFIG.MAX_SCREENSHOT_BYTES) {
    return { ok: false, message: 'Screenshot exceeds the maximum size limit of 3 MB.' };
  }

  if (!isValidImageSignature_(bytes, mimeType)) {
    return { ok: false, message: 'Uploaded file does not match a valid PNG, JPG, or WebP image.' };
  }

  return {
    ok: true,
    entry: {
      leaderName: leaderName,
      email: email,
      phone: phone,
      college: college,
      department: department,
      year: year,
      events: validEvents,
      teamMembers: teamMembers,
      screenshot: {
        mimeType: mimeType,
        bytes: bytes,
      },
    },
  };
}

/**
 * Checks magic bytes of decoded image so renamed non-image files are rejected.
 * Note: Apps Script byte arrays are signed (-128..127), so mask with & 0xFF.
 */
function isValidImageSignature_(bytes, mimeType) {
  if (bytes.length < 12) return false;
  const b = (i) => bytes[i] & 0xFF;

  if (mimeType === 'image/png') {
    return b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF;
  }
  if (mimeType === 'image/webp') {
    return (
      b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && // RIFF
      b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50  // WEBP
    );
  }
  return false;
}

/* ============================================================================
   Bound Google Sheet & Private Drive Helpers
   ============================================================================ */

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('This script must be bound to a Google Sheet (open it via Extensions -> Apps Script).');
  }

  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, SHEET_HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0d1530');
    headerRange.setFontColor('#00e5ff');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, SHEET_HEADERS.length);
  }

  return sheet;
}

function getPrivateFolder_() {
  const folderId = (CONFIG.DRIVE_FOLDER_ID || '').trim();
  if (!folderId || folderId === 'PASTE_YOUR_PRIVATE_DRIVE_FOLDER_ID_HERE') {
    throw new Error('Set CONFIG.DRIVE_FOLDER_ID in Code.gs to your private Google Drive folder ID.');
  }
  return DriveApp.getFolderById(folderId);
}

function emailAlreadyExists_(sheet, email) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  // Column 6 is 'Email'
  const emailCol = sheet.getRange(2, 6, lastRow - 1, 1).getValues();
  const target = email.toLowerCase();
  for (let i = 0; i < emailCol.length; i += 1) {
    if (String(emailCol[i][0] || '').trim().toLowerCase() === target) {
      return true;
    }
  }
  return false;
}

/* ============================================================================
   Utility Helpers
   ============================================================================ */

function cleanText_(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizePhone_(val) {
  let digits = String(val || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
  if (digits.length === 11 && digits.indexOf('0') === 0) digits = digits.slice(1);
  return digits;
}

/**
 * Prevents spreadsheet formula injection (e.g. names starting with =, +, -, @).
 */
function sanitizeCell_(val) {
  const str = String(val || '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function generateRegistrationId_(now) {
  const stamp = Utilities.formatDate(now, CONFIG.TIMEZONE, 'MMddHHmm');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i += 1) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return 'TV27-' + stamp + '-' + rand;
}

function buildSafeFileName_(regId, leaderName, mimeType) {
  const extMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  const ext = extMap[mimeType] || 'png';
  const slug = leaderName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'participant';
  return regId + '_' + slug + '.' + ext;
}

function formatIST_(date) {
  return Utilities.formatDate(date, CONFIG.TIMEZONE, 'dd/MM/yyyy hh:mm:ss a') + ' IST';
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
