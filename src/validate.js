'use strict';

function asObject(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  return payload;
}

function asString(value, max = 200) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim().slice(0, max);
  }
  return '';
}

function asOptionalId(value) {
  const s = asString(value, 80);
  return s || null;
}

function asBool(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

const CHAT_CHANNELS = new Set(['public', 'mafia', 'dead']);

function asChannel(value) {
  const s = asString(value, 16);
  return CHAT_CHANNELS.has(s) ? s : null;
}

module.exports = {
  asObject,
  asString,
  asOptionalId,
  asBool,
  asChannel,
};
