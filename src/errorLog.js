'use strict';

const fs = require('fs');
const path = require('path');

// Serverless filesystems are read-only apart from /tmp.
const DEFAULT_FILE = process.env.VERCEL
  ? path.join('/tmp', 'error.log')
  : path.join(__dirname, '..', 'logs', 'error.log');

/**
 * Append one JSON line to the error log. Never throws to the caller.
 */
function logError(err, extra = {}, filePath = DEFAULT_FILE) {
  const rec = {
    at: new Date().toISOString(),
    message: err && err.message ? err.message : String(err),
    stack: err && err.stack ? String(err.stack) : null,
    ...extra,
  };
  const line = `${JSON.stringify(rec)}\n`;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.appendFileSync(filePath, line);
  } catch (_) {
    // disk full / read-only — still print below
  }
  if (err && err.stack) console.error(err);
  else console.error(rec.message);
  return rec;
}

module.exports = { logError, DEFAULT_FILE };
