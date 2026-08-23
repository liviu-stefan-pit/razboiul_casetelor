'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const configJson = require('../config/game_config.json');
const { getRole } = require('../src/roles');
const {
  createGameState,
  joinPlayer,
  kickPlayer,
  fillBots,
  startGame,
  setGameMode,
} = require('../src/gameState');
const { runHeadlessGame } = require('../src/phaseMachine');
const { buildPlayerView, buildTvView } = require('../src/socketHandlers');

function joinHumans(state, n, prefix = 'H') {
  const joined = [];
  for (let i = 0; i < n; i++) {
    const result = joinPlayer(state, {
      name: `${prefix}${i}`,
      socketId: `${prefix}-sock-${i}`,
    });
    assert.equal(result.ok, true, result.message);
    joined.push(result.player);
  }
  return joined;
}

describe('game modes festival / concert_mic', () => {
  it('createGameState defaults to festival 20', () => {
    const state = createGameState(configJson);
    assert.equal(state.gameMode, 'festival');
    assert.equal(state.playerCount, 20);
    assert.equal(state.modeLabel, 'Festival (20)');
  });

  it('createGameState concert_mic stores mode + cap together', () => {
    const state = createGameState({ ...configJson, defaultMode: 'concert_mic' });
    assert.equal(state.gameMode, 'concert_mic');
    assert.equal(state.playerCount, 10);
    assert.equal(state.modeLabel, 'Concert mic (10)');
  });

  it('fillBots pads to 10 in concert_mic', () => {
    const state = createGameState({ ...configJson, defaultMode: 'concert_mic' });
    joinHumans(state, 1);
    const added = fillBots(state);
    assert.equal(added, 9);
    assert.equal(state.players.length, 10);
    assert.equal(state.players.filter((p) => p.isBot).length, 9);
  });

  it('START concert_mic deals the 10-deck', () => {
    const state = createGameState({ ...configJson, defaultMode: 'concert_mic' });
    joinHumans(state, 2, 'S');
    const started = startGame(state, { seed: 19800823 });
    assert.equal(started.ok, true);
    assert.equal(state.players.length, 10);
    assert.equal(state.players.filter((p) => p.faction === 'brigada').length, 6);
    assert.equal(state.players.filter((p) => p.faction === 'cartel').length, 3);
    assert.equal(state.players.filter((p) => p.role === 'afon').length, 1);
    for (const dropped of ['detector', 'samsar', 'trombonist', 'pirotehnist', 'solist']) {
      assert.equal(state.players.some((p) => p.role === dropped), false, dropped);
    }
    assert.ok(state.players.every((p) => getRole(p.role)));
  });

  it('11th join is rejected at the live cap', () => {
    const state = createGameState({ ...configJson, defaultMode: 'concert_mic' });
    joinHumans(state, 10, 'J');
    const eleventh = joinPlayer(state, { name: 'Extra', socketId: 'extra' });
    assert.equal(eleventh.ok, false);
    assert.equal(eleventh.message, 'Lobby-ul e plin (10/10).');
    assert.equal(state.players.length, 10);
  });

  it('cannot shrink below current humans', () => {
    const state = createGameState(configJson);
    joinHumans(state, 11, 'K');
    const result = setGameMode(state, 'concert_mic', configJson);
    assert.equal(result.ok, false);
    assert.match(result.message, /11 jucători/);
    assert.match(result.message, /maximum 10/);
    assert.equal(state.gameMode, 'festival');
    assert.equal(state.playerCount, 20);
  });

  it('setGameMode concert_mic is allowed at exactly 10 humans', () => {
    const state = createGameState(configJson);
    joinHumans(state, 10, 'L');
    const result = setGameMode(state, 'concert_mic', configJson);
    assert.equal(result.ok, true);
    assert.equal(state.gameMode, 'concert_mic');
    assert.equal(state.playerCount, 10);
    const eleventh = joinPlayer(state, { name: 'TooMany', socketId: 'too' });
    assert.equal(eleventh.ok, false);
    assert.equal(eleventh.message, 'Lobby-ul e plin (10/10).');
  });

  it('mode is frozen after START', () => {
    const state = createGameState(configJson);
    joinHumans(state, 1, 'F');
    assert.equal(startGame(state, { seed: 1 }).ok, true);
    const result = setGameMode(state, 'concert_mic', configJson);
    assert.equal(result.ok, false);
    assert.equal(result.message, 'Modul se alege doar în lobby.');
    assert.equal(state.gameMode, 'festival');
    assert.equal(state.playerCount, 20);
    assert.equal(state.players.length, 20);
  });

  it('unknown mode is rejected', () => {
    const state = createGameState(configJson);
    const result = setGameMode(state, 'mega_concert', configJson);
    assert.equal(result.ok, false);
    assert.equal(result.message, 'Mod necunoscut.');
  });

  it('views send gameMode, modeLabel, playerCount; spectator table is the room list', () => {
    const state = createGameState({ ...configJson, defaultMode: 'concert_mic' });
    const [joined] = joinHumans(state, 1, 'V');
    assert.equal(startGame(state, { seed: 9 }).ok, true);
    const human = state.players.find((p) => p.id === joined.id);
    human.alive = false;
    human.revealedRole = human.role;
    const playerView = buildPlayerView(state, human.id);
    const tv = buildTvView(state, { joinUrl: '', qrDataUrl: '', ip: 'x', port: 3000 });
    assert.equal(playerView.gameMode, 'concert_mic');
    assert.equal(playerView.modeLabel, 'Concert mic (10)');
    assert.equal(playerView.playerCount, 10);
    assert.equal(playerView.players.length, 10);
    assert.ok(playerView.players.every((p) => p.role));
    assert.equal(tv.gameMode, 'concert_mic');
    assert.equal(tv.modeLabel, 'Concert mic (10)');
    assert.equal(tv.playerCount, 10);
    assert.equal(tv.players.length, 10);
  });

  it('existing 20-player START still pads and deals festival', () => {
    const state = createGameState(configJson);
    joinHumans(state, 1, 'W');
    assert.equal(startGame(state, { seed: 42 }).ok, true);
    assert.equal(state.gameMode, 'festival');
    assert.equal(state.players.length, 20);
    assert.equal(state.players.filter((p) => p.faction === 'brigada').length, 12);
    assert.equal(state.players.filter((p) => p.faction === 'cartel').length, 5);
  });

  it('TV can kick a lobby player and free the slot', () => {
    const state = createGameState(configJson);
    const [kept, dropped] = joinHumans(state, 2);
    const result = kickPlayer(state, dropped.id);
    assert.equal(result.ok, true);
    assert.equal(state.players.length, 1);
    assert.equal(state.players[0].id, kept.id);
    assert.equal(kickPlayer(state, dropped.id).ok, false);
  });

  it('refuses kick after START', () => {
    const state = createGameState(configJson);
    const [human] = joinHumans(state, 1);
    assert.equal(startGame(state, { seed: 1 }).ok, true);
    const result = kickPlayer(state, human.id);
    assert.equal(result.ok, false);
    assert.match(result.message, /lobby/i);
    assert.equal(state.players.some((p) => p.id === human.id), true);
  });

  it('headless concert_mic finishes with 10 players', () => {
    const result = runHeadlessGame({ ...configJson, defaultMode: 'concert_mic' }, 19800823);
    assert.equal(result.state.phase, 'gameover');
    assert.equal(result.state.players.length, 10);
    assert.equal(result.state.gameMode, 'concert_mic');
    assert.ok(result.winners.length > 0);
  });
});
