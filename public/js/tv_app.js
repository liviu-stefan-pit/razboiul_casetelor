'use strict';

const roomCode = (window.RealtimeClient && RealtimeClient.roomFromUrl()) || '';
if (!roomCode) {
  location.replace('/');
}
const socket = RealtimeClient.connect({ role: 'tv', room: roomCode });

const PHASE_LABELS = {
  lobby: 'Lobby',
  night: 'Noapte',
  day: 'Dezbatere',
  defense: 'Apărare',
  resolve: 'Bilanț',
  announce: 'Anunț',
  gameover: 'Final',
};

let view = null;
let lastJournalLen = 0;
let lastChatLen = 0;
let phaseClock = { key: '', duration: 0 };

function formatRemain(endsAt) {
  if (!endsAt) return '—';
  const s = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function remainSec(endsAt) {
  if (!endsAt) return null;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

function setPhaseChrome(phase, announcement) {
  document.body.dataset.phase = phase || 'lobby';
  if (phase === 'announce' && announcement && announcement.kind) {
    document.body.dataset.announce = announcement.kind;
  } else {
    document.body.removeAttribute('data-announce');
  }
}

function phaseKey(next) {
  return [next.phase, next.dayNumber || 0, next.endsAt || 0].join(':');
}

function capturePhaseClock(next) {
  const key = phaseKey(next);
  if (key !== phaseClock.key) {
    phaseClock.key = key;
    phaseClock.duration = next.endsAt ? Math.max(1, next.endsAt - Date.now()) : 0;
  }
}

function syncTimerClass(node) {
  if (!node) return;
  const active = view && view.phase !== 'lobby' && view.phase !== 'gameover';
  const s = active ? remainSec(view.endsAt) : null;
  node.classList.toggle('timer-pulse', s != null && s > 10);
  node.classList.toggle('timer-urgent', s != null && s <= 10);
}

function tickProgress() {
  const bar = document.getElementById('tv-progress-bar');
  if (!bar || !view) return;
  const active = view.phase !== 'lobby' && view.phase !== 'gameover' && view.endsAt && phaseClock.duration;
  if (!active) {
    bar.style.transform = 'scaleX(0)';
    bar.classList.remove('is-urgent');
    return;
  }
  const remain = Math.max(0, view.endsAt - Date.now());
  const ratio = Math.max(0, Math.min(1, remain / phaseClock.duration));
  bar.style.transform = `scaleX(${ratio})`;
  bar.classList.toggle('is-urgent', remainSec(view.endsAt) != null && remainSec(view.endsAt) <= 10);
}

function tickTimer() {
  const node = document.getElementById('tv-timer');
  if (!node || !view) return;
  if (view.phase === 'lobby' || view.phase === 'gameover') {
    node.textContent = '—';
    node.classList.remove('timer-pulse', 'timer-urgent');
    tickProgress();
    return;
  }
  node.textContent = formatRemain(view.endsAt);
  syncTimerClass(node);
  tickProgress();
}

function phaseLabelFor(next) {
  let phaseLabel = PHASE_LABELS[next.phase] || next.phase;
  if (next.phase === 'defense' && next.defenseTarget) {
    phaseLabel = `Apărare — ${next.defenseTarget.name}`;
  } else if (next.phase === 'announce' && next.announcement && next.announcement.title) {
    phaseLabel = next.announcement.title;
  }
  return phaseLabel;
}

function resetFeed() {
  const journal = document.getElementById('tv-journal');
  const chat = document.getElementById('tv-chat');
  if (journal) journal.innerHTML = '';
  if (chat) chat.innerHTML = '';
  lastJournalLen = 0;
  lastChatLen = 0;
}

function syncJournal(events, animateNew) {
  const target = document.getElementById('tv-journal');
  if (!target) return;
  const list = events || [];
  if (list.length < lastJournalLen) {
    target.innerHTML = '';
    lastJournalLen = 0;
  }
  for (let i = lastJournalLen; i < list.length; i += 1) {
    TvRender.appendJournalLine(target, list[i], animateNew && lastJournalLen > 0);
  }
  lastJournalLen = list.length;
  target.scrollTop = target.scrollHeight;
}

function syncChat(messages, animateNew) {
  const log = document.getElementById('tv-chat');
  if (!log) return;
  const list = TvRender.publicChat(messages);
  if (list.length < lastChatLen) {
    log.innerHTML = '';
    lastChatLen = 0;
  }
  const players = (view && view.players) || [];
  for (let i = lastChatLen; i < list.length; i += 1) {
    TvRender.appendChatLine(log, list[i], players, animateNew && lastChatLen > 0);
  }
  lastChatLen = list.length;
  log.scrollTop = log.scrollHeight;
}

function syncModeButtons(next) {
  const mode = (next && next.gameMode) || 'festival';
  for (const btn of document.querySelectorAll('#mode-row [data-mode]')) {
    const on = btn.dataset.mode === mode;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('selected', on);
    btn.disabled = !next || next.phase !== 'lobby';
  }
}

function setDeckOpen(open) {
  const overlay = document.getElementById('tv-deck-overlay');
  if (!overlay) return;
  overlay.hidden = !open;
  if (open && view) RulesPanel.fillColumn(document.getElementById('tv-deck-body'), view);
}

function render(next) {
  view = next;
  const players = view.players || [];
  const n = players.length;
  const total = view.playerCount || 0;
  if (view.qrDataUrl) document.getElementById('qr').src = view.qrDataUrl;
  if (view.joinUrl) document.getElementById('join-url').textContent = view.joinUrl;
  const codeNode = document.getElementById('room-code');
  if (codeNode) codeNode.textContent = view.roomCode || roomCode || '—';

  document.getElementById('count').textContent = `${n}/${total}`;
  const modeLabel = document.getElementById('mode-label');
  if (modeLabel) modeLabel.textContent = view.modeLabel || '';
  syncModeButtons(view);
  TvRender.fillRoster(document.getElementById('player-list'), players, view.playerCount);
  TvRender.fillLobbyChips(document.getElementById('lobby-chips'), view);

  const inLobby = view.phase === 'lobby';
  const over = view.phase === 'gameover';
  capturePhaseClock(view);
  setPhaseChrome(view.phase, view.announcement);
  document.getElementById('lobby').hidden = !inLobby;
  document.getElementById('ingame').hidden = inLobby || over;
  document.getElementById('gameover').hidden = !over;
  document.getElementById('tv-hud').hidden = inLobby || over;
  document.getElementById('tv-day').hidden = inLobby || over;
  document.getElementById('start-btn').disabled = !inLobby;

  document.getElementById('tv-phase').textContent = phaseLabelFor(view);
  document.getElementById('tv-day').textContent = view.dayNumber ? `Ziua ${view.dayNumber}` : '';
  tickTimer();

  if (inLobby) resetFeed();

  if (!inLobby && !over) {
    TvRender.renderStage(document.getElementById('cassette-stage'), view);
    TvRender.renderTally(
      document.getElementById('tv-tally'),
      document.getElementById('tv-tally-status'),
      view,
    );
    TvRender.renderBulletin(
      document.getElementById('tv-bulletin'),
      document.getElementById('tv-bulletin-wrap'),
      view,
    );
    TvRender.renderCounters(document.getElementById('tv-counters'), view);
    TvRender.renderDeckSummary(document.getElementById('tv-deck-summary'), view);
    syncJournal(view.events, true);
    syncChat(view.chat, true);
  }
  AnnounceOverlay.render(document.getElementById('announce-overlay'), view.announcement, view.phase);

  if (over) {
    TvRender.renderGameover({
      box: document.getElementById('tv-winners'),
      grid: document.getElementById('tv-final-grid'),
      journal: document.getElementById('tv-final-journal'),
      screen: document.getElementById('gameover'),
    }, view);
  } else {
    const screen = document.getElementById('gameover');
    if (screen) screen.removeAttribute('data-winner');
  }

  const overlay = document.getElementById('tv-deck-overlay');
  if (overlay && !overlay.hidden) RulesPanel.fillColumn(document.getElementById('tv-deck-body'), view);
  syncDebug(view);
}

function fillSelect(sel, items, valueKey, labelKey, keep) {
  if (!sel) return;
  const prev = keep || sel.value;
  sel.innerHTML = '';
  for (const item of items || []) {
    const opt = document.createElement('option');
    opt.value = item[valueKey];
    opt.textContent = item[labelKey];
    sel.appendChild(opt);
  }
  if (prev && [...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

function syncDebug(next) {
  const panel = document.getElementById('debug-panel');
  if (!panel) return;
  const on = !!(next && next.devMode);
  panel.hidden = !on;
  if (!on) return;
  const fast = document.getElementById('dbg-fast');
  if (fast) {
    fast.setAttribute('aria-pressed', next.fastMode ? 'true' : 'false');
    fast.textContent = next.fastMode ? 'Mod rapid: ON' : 'Mod rapid';
  }
  fillSelect(
    document.getElementById('dbg-player'),
    (next.players || []).map((p) => ({ id: p.id, name: p.name })),
    'id',
    'name',
  );
  fillSelect(
    document.getElementById('dbg-role'),
    next.debugRoles || [],
    'id',
    'name',
  );
}

socket.on('connect', () => {
  socket.emit('tvRegister');
});

socket.on('stateUpdate', render);

socket.on('phaseChange', (payload) => {
  if (view && payload) {
    view.phase = payload.phase;
    view.endsAt = payload.endsAt;
    view.dayNumber = payload.dayNumber;
    if (payload.announcement !== undefined) view.announcement = payload.announcement;
    capturePhaseClock(view);
    setPhaseChrome(view.phase, view.announcement);
    const phaseNode = document.getElementById('tv-phase');
    if (phaseNode) phaseNode.textContent = phaseLabelFor(view);
    AnnounceOverlay.render(document.getElementById('announce-overlay'), view.announcement, view.phase);
  }
  tickTimer();
});

socket.on('chatBroadcast', (msg) => {
  if (!view || view.phase === 'lobby' || !msg || msg.channel !== 'public') return;
  const ingame = document.getElementById('ingame');
  const log = document.getElementById('tv-chat');
  if (!log || (ingame && ingame.hidden)) return;
  const known = TvRender.publicChat(view.chat);
  if (lastChatLen < known.length) syncChat(view.chat, true);
  const last = known[known.length - 1];
  if (last && last.from === msg.from && last.text === msg.text && last.at === msg.at) return;
  TvRender.appendChatLine(log, msg, view.players || [], true);
  lastChatLen += 1;
  log.scrollTop = log.scrollHeight;
});

socket.on('error', (err) => {
  document.getElementById('status').textContent = err && err.message ? err.message : 'Eroare';
});

document.getElementById('player-list').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-kick]');
  if (!btn) return;
  ev.preventDefault();
  socket.emit('kickPlayer', { playerId: btn.dataset.kick });
});

document.getElementById('start-btn').addEventListener('click', () => {
  socket.emit('startGame');
});

document.getElementById('mode-row').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-mode]');
  if (!btn) return;
  socket.emit('setGameMode', { mode: btn.dataset.mode });
});

document.getElementById('rematch-btn').addEventListener('click', () => {
  socket.emit('rematch');
});

function emitDebug(cmd, extra) {
  socket.emit('debug', Object.assign({ cmd }, extra || {}));
}

const dbgSkip = document.getElementById('dbg-skip');
if (dbgSkip) dbgSkip.addEventListener('click', () => emitDebug('skipPhase'));
const dbgFast = document.getElementById('dbg-fast');
if (dbgFast) {
  dbgFast.addEventListener('click', () => {
    const on = dbgFast.getAttribute('aria-pressed') !== 'true';
    emitDebug('fastMode', { on });
  });
}
const dbgAdd = document.getElementById('dbg-add-bot');
if (dbgAdd) dbgAdd.addEventListener('click', () => emitDebug('addBot'));
const dbgRemove = document.getElementById('dbg-remove-bot');
if (dbgRemove) dbgRemove.addEventListener('click', () => emitDebug('removeBot'));
const dbgForce = document.getElementById('dbg-force');
if (dbgForce) {
  dbgForce.addEventListener('click', () => {
    const playerId = document.getElementById('dbg-player').value;
    const role = document.getElementById('dbg-role').value;
    if (!playerId || !role) return;
    emitDebug('forceRole', { playerId, role });
  });
}

function bindDeckToggle(id) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('click', () => {
    const overlay = document.getElementById('tv-deck-overlay');
    setDeckOpen(overlay.hidden);
  });
}
bindDeckToggle('tv-deck-toggle');
bindDeckToggle('lobby-rules-btn');

document.getElementById('tv-deck-close').addEventListener('click', () => {
  setDeckOpen(false);
});

document.getElementById('tv-deck-overlay').addEventListener('click', (ev) => {
  if (ev.target.id === 'tv-deck-overlay') setDeckOpen(false);
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') setDeckOpen(false);
  if ((ev.key === 'r' || ev.key === 'R') && ev.target.tagName !== 'INPUT') {
    const overlay = document.getElementById('tv-deck-overlay');
    setDeckOpen(overlay.hidden);
  }
});

if (window.Theme) Theme.bindToggles('[data-theme-toggle]');

setInterval(tickTimer, 250);
