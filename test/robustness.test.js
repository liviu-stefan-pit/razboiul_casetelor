'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const ioc = require('socket.io-client');
const { createGameState } = require('../src/gameState');
const { attachSocketHandlers } = require('../src/socketHandlers');
const { logError } = require('../src/errorLog');
const { asObject, asString, asOptionalId, asChannel } = require('../src/validate');

function waitFor(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

describe('payload validation', () => {
  it('coerces junk into empty objects and ids', () => {
    assert.deepEqual(asObject(null), {});
    assert.deepEqual(asObject('x'), {});
    assert.deepEqual(asObject([1, 2]), {});
    assert.equal(asString({ a: 1 }), '');
    assert.equal(asOptionalId({ id: 'nope' }), null);
    assert.equal(asOptionalId('p-1'), 'p-1');
    assert.equal(asChannel('public'), 'public');
    assert.equal(asChannel('root'), null);
  });

  it('writes a file error log line', () => {
    const file = path.join(os.tmpdir(), `rc-error-${Date.now()}.log`);
    const rec = logError(new Error('boom-test'), { where: 'unit' }, file);
    assert.equal(rec.message, 'boom-test');
    const text = fs.readFileSync(file, 'utf8');
    assert.match(text, /boom-test/);
    fs.unlinkSync(file);
  });

  it('bad socket payloads do not crash the server', async () => {
    const config = require('../config/game_config.json');
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server);
    const state = createGameState(config);
    const runtime = attachSocketHandlers(io, state, {
      joinUrl: 'http://127.0.0.1/',
      qrDataUrl: '',
      ip: '127.0.0.1',
      port: 0,
      config,
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const mobile = ioc(url, { transports: ['websocket'] });

    mobile.emit('join', 'not-an-object');
    mobile.emit('join', [1, 2, 3]);
    mobile.emit('nightAction', 123);
    mobile.emit('vote', { targetId: { evil: true } });
    mobile.emit('chatMessage', { channel: ['public'], text: { toString: () => 'x' } });
    mobile.emit('setGameMode', null);

    const joinedP = waitFor(mobile, 'joined');
    mobile.emit('join', { name: 'Gigel Sinteză' });
    const joined = await joinedP;
    assert.ok(joined.playerId);
    assert.equal(state.players.length, 1);
    assert.equal(state.phase, 'lobby');

    mobile.disconnect();
    runtime.destroy();
    io.close();
    server.close();
  });
});
