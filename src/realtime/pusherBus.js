'use strict';

const crypto = require('crypto');

function pusherConfig(env = process.env) {
  return {
    appId: env.PUSHER_APP_ID || '',
    key: env.PUSHER_KEY || '',
    secret: env.PUSHER_SECRET || '',
    cluster: env.PUSHER_CLUSTER || 'eu',
  };
}

function md5(text) {
  return crypto.createHash('md5').update(text).digest('hex');
}

function sign(secret, stringToSign) {
  return crypto.createHmac('sha256', secret).update(stringToSign).digest('hex');
}

function buildQuery(params) {
  return Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
}

function authorizeChannel(cfg, socketId, channel) {
  const signature = sign(cfg.secret, `${socketId}:${channel}`);
  return { auth: `${cfg.key}:${signature}` };
}

function createPusherBus(opts = {}) {
  const cfg = {
    ...pusherConfig(),
    ...opts,
  };
  const fetchFn = opts.fetch || globalThis.fetch;
  const host = opts.host || `https://api-${cfg.cluster}.pusher.com`;

  async function publish(channel, event, payload) {
    if (!cfg.appId || !cfg.key || !cfg.secret) {
      throw new Error('Pusher is not configured.');
    }
    const bodyObj = {
      name: event,
      channel,
      data: JSON.stringify(payload == null ? {} : payload),
    };
    const body = JSON.stringify(bodyObj);
    const path = `/apps/${cfg.appId}/events`;
    const params = {
      auth_key: cfg.key,
      auth_timestamp: String(Math.floor(Date.now() / 1000)),
      auth_version: '1.0',
      body_md5: md5(body),
    };
    params.auth_signature = sign(cfg.secret, `POST\n${path}\n${buildQuery(params)}`);
    const url = `${host}${path}?${buildQuery(params)}`;
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Pusher error ${res.status}: ${text}`);
    }
  }

  return {
    kind: 'pusher',
    publish,
    authorize: (socketId, channel) => authorizeChannel(cfg, socketId, channel),
    config: cfg,
  };
}

module.exports = {
  createPusherBus,
  pusherConfig,
  authorizeChannel,
  sign,
};
