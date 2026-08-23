'use strict';

const http = require('http');
const path = require('path');
const os = require('os');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const config = require('./config/game_config.json');
const { createGameState } = require('./src/gameState');
const { attachSocketHandlers } = require('./src/socketHandlers');

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const family = net.family === 'IPv4' || net.family === 4;
      if (!family || net.internal) continue;
      candidates.push({ name, address: net.address });
    }
  }

  function score(c) {
    if (/^docker|^br-|virbr|veth|tun|tap/i.test(c.name)) return -1;
    if (c.address.startsWith('192.168.')) return 3;
    if (c.address.startsWith('10.')) return 2;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(c.address)) return 1;
    return 0;
  }

  candidates.sort((a, b) => score(b) - score(a));
  return (candidates[0] && candidates[0].address) || '127.0.0.1';
}

async function boot() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);

  app.use(express.static(path.join(__dirname, 'public')));

  const port = config.port;
  const ip = getLanIp();
  const joinUrl = `http://${ip}:${port}/`;
  const qrDataUrl = await QRCode.toDataURL(joinUrl);

  const state = createGameState(config);
  attachSocketHandlers(io, state, { joinUrl, qrDataUrl, ip, port, config });

  server.listen(port, '0.0.0.0', () => {
    console.log(`Războiul Casetelor — http://${ip}:${port}/`);
    console.log(`TV:        http://localhost:${port}/tv.html`);
    console.log(`Join URL:  ${joinUrl}`);
  });
}

boot().catch((err) => {
  console.error(err);
  process.exit(1);
});
