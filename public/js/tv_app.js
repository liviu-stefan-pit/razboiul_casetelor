'use strict';

const socket = io();

const PHASE_LABELS = {
  lobby: 'Lobby',
  night: 'Noapte',
  day: 'Zi',
  defense: 'Apărare',
  resolve: 'Bilanț',
  announce: 'Anunț',
  gameover: 'Final',
};

const WIN_PRIORITY = ['brigada', 'cartel', 'solist', 'pirotehnist', 'afon'];
const TICKER_MAX = 3;

let view = null;
let lastJournalLen = 0;
let tickerSeeded = false;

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

function winnerSkin(winners) {
  if (!winners || !winners.length) return 'draw';
  for (const id of WIN_PRIORITY) {
    if (winners.includes(id)) return id;
  }
  return winners[0] || 'draw';
}

function setPhaseChrome(phase) {
  document.body.dataset.phase = phase || 'lobby';
}

function syncTimerClass(node) {
  if (!node) return;
  const active = view && view.phase !== 'lobby' && view.phase !== 'gameover';
  const s = active ? remainSec(view.endsAt) : null;
  node.classList.toggle('timer-pulse', s != null && s > 10);
  node.classList.toggle('timer-urgent', s != null && s <= 10);
}

function renderLobbyList(target, players) {
  target.innerHTML = '';
  for (const p of players) {
    const li = document.createElement('li');
    const bits = [p.name];
    if (p.connected === false) bits.push('(deconectat)');
    li.textContent = bits.join(' ');
    if (p.connected === false) li.classList.add('disconnected');
    target.appendChild(li);
  }
}

function renderCassettes(players, accusedId) {
  const stage = document.getElementById('cassette-stage');
  if (!stage) return;
  stage.innerHTML = '';
  stage.dataset.count = String((players || []).length);
  for (const p of players || []) {
    const tile = document.createElement('article');
    tile.className = 'cassette';
    if (!p.alive) tile.classList.add('dead');
    if (p.connected === false) tile.classList.add('disconnected');
    if (accusedId && p.id === accusedId) tile.classList.add('accused');
    if (!p.alive) {
      const x = document.createElement('span');
      x.className = 'cassette-x';
      x.setAttribute('aria-hidden', 'true');
      x.textContent = '✕';
      tile.appendChild(x);
    }
    const name = document.createElement('span');
    name.className = 'cassette-name';
    name.textContent = p.name;
    tile.appendChild(name);
    if (!p.alive && (p.revealedRoleName || p.revealedRole)) {
      const role = document.createElement('span');
      role.className = 'cassette-role';
      role.textContent = p.revealedRoleName || p.revealedRole;
      tile.appendChild(role);
    }
    stage.appendChild(tile);
  }
}

function renderTally(next) {
  const wrap = document.getElementById('tv-tally-wrap');
  const list = document.getElementById('tv-tally');
  if (!wrap || !list) return;
  const voting = next.phase === 'day' || next.phase === 'defense';
  wrap.hidden = !voting;
  if (!voting) {
    list.innerHTML = '';
    return;
  }
  const counts = next.voteCounts || {};
  const accusedId = next.defenseTarget && next.defenseTarget.id;
  const rows = (next.players || [])
    .filter((p) => p.alive && (counts[p.id] || 0) > 0)
    .map((p) => ({
      id: p.id,
      name: p.name,
      count: counts[p.id] || 0,
      accused: p.id === accusedId,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ro'));
  list.innerHTML = '';
  for (const row of rows) {
    const li = document.createElement('li');
    if (row.accused) li.className = 'tv-tally-lead';
    const name = document.createElement('span');
    name.textContent = row.name;
    const count = document.createElement('span');
    count.textContent = String(row.count);
    li.append(name, count);
    list.appendChild(li);
  }
}

function tickerEl() {
  return document.getElementById('tv-ticker');
}

function appendTicker(kind, text, animate) {
  const root = tickerEl();
  if (!root || !text) return;
  const row = document.createElement('div');
  row.className = 'ticker-line' + (animate ? ' ticker-enter' : '');
  row.dataset.kind = kind;
  row.textContent = text;
  root.appendChild(row);
  while (root.childElementCount > TICKER_MAX) root.removeChild(root.firstChild);
}

function resetTicker() {
  const root = tickerEl();
  if (root) root.innerHTML = '';
  lastJournalLen = 0;
  tickerSeeded = false;
}

function seedTicker(next) {
  const events = next.events || [];
  const chats = (next.chat || []).filter((m) => m.channel === 'public');
  const lines = [];
  for (const ev of events) {
    lines.push({ kind: 'journal', text: ev.text || '' });
  }
  for (const msg of chats) {
    lines.push({ kind: 'chat', text: `${msg.from}: ${msg.text || ''}` });
  }
  for (const row of lines.slice(-TICKER_MAX)) {
    appendTicker(row.kind, row.text, false);
  }
  lastJournalLen = events.length;
  tickerSeeded = true;
}

function syncJournalTicker(next, animateNew) {
  const list = next.events || [];
  if (list.length < lastJournalLen) {
    resetTicker();
  }
  if (!tickerSeeded) {
    seedTicker(next);
    return;
  }
  for (let i = lastJournalLen; i < list.length; i += 1) {
    appendTicker('journal', list[i].text || '', animateNew);
  }
  lastJournalLen = list.length;
}

function renderJournal(target, events) {
  target.innerHTML = '';
  for (const ev of events || []) {
    const li = document.createElement('li');
    li.textContent = ev.text || '';
    target.appendChild(li);
  }
  target.scrollTop = target.scrollHeight;
}

function fillTable(tbody, players) {
  tbody.innerHTML = '';
  for (const p of players) {
    const tr = document.createElement('tr');
    const nameTd = document.createElement('td');
    nameTd.textContent = p.name;
    if (!p.alive) nameTd.className = 'dead-name';
    const stTd = document.createElement('td');
    stTd.textContent = p.alive ? 'viu' : 'eliminat';
    const roleTd = document.createElement('td');
    const role = p.roleName || p.revealedRoleName || p.role || p.revealedRole || '???';
    const how = !p.alive && window.RulesPanel ? RulesPanel.formatKilledBy(p.killedBy) : '';
    roleTd.textContent = how ? `${role} — ${how}` : role;
    tr.append(nameTd, stTd, roleTd);
    tbody.appendChild(tr);
  }
}

function tickTimer() {
  const node = document.getElementById('tv-timer');
  if (!node || !view) return;
  if (view.phase === 'lobby' || view.phase === 'gameover') {
    node.textContent = '—';
    node.classList.remove('timer-pulse', 'timer-urgent');
    return;
  }
  node.textContent = formatRemain(view.endsAt);
  syncTimerClass(node);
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

function renderGameover(next) {
  const box = document.getElementById('tv-winners');
  const screen = document.getElementById('gameover');
  const winners = next.winners || [];
  if (screen) screen.dataset.winner = winnerSkin(winners);
  box.innerHTML = '';
  if (winners.length === 0) {
    const p = document.createElement('p');
    p.textContent = 'Remiză. Festivalul se închide fără bis.';
    box.appendChild(p);
  } else {
    const lead = document.createElement('p');
    lead.textContent = 'Câștigători:';
    box.appendChild(lead);
    const ul = document.createElement('ul');
    for (const id of winners) {
      const li = document.createElement('li');
      RulesPanel.appendWinner(li, id, next.winLabels);
      ul.appendChild(li);
    }
    box.appendChild(ul);
  }
  if (next.winReasonText) {
    const why = document.createElement('p');
    why.className = 'win-reason';
    why.textContent = next.winReasonText;
    box.appendChild(why);
  }
  fillTable(document.getElementById('tv-final-table').querySelector('tbody'), next.players);
  renderJournal(document.getElementById('tv-final-journal'), next.events);
}

function render(next) {
  view = next;
  const n = view.players.length;
  const total = view.playerCount;
  if (view.qrDataUrl) document.getElementById('qr').src = view.qrDataUrl;
  if (view.joinUrl) document.getElementById('join-url').textContent = view.joinUrl;

  document.getElementById('count').textContent = `Jucători: ${n}/${total}`;
  const modeLabel = document.getElementById('mode-label');
  if (modeLabel) modeLabel.textContent = view.modeLabel || '';
  syncModeButtons(view);
  renderLobbyList(document.getElementById('player-list'), view.players);

  const inLobby = view.phase === 'lobby';
  const over = view.phase === 'gameover';
  setPhaseChrome(view.phase);
  document.getElementById('lobby').hidden = !inLobby;
  document.getElementById('ingame').hidden = inLobby || over;
  document.getElementById('gameover').hidden = !over;
  document.getElementById('tv-hud').hidden = inLobby;
  document.getElementById('start-btn').disabled = !inLobby;

  document.getElementById('tv-phase').textContent = phaseLabelFor(view);
  document.getElementById('tv-day').textContent = view.dayNumber ? `Ziua ${view.dayNumber}` : '';
  tickTimer();

  if (inLobby) {
    resetTicker();
  }

  if (!inLobby && !over) {
    const accusedId = view.defenseTarget && view.defenseTarget.id;
    renderCassettes(view.players, accusedId);
    renderTally(view);
    syncJournalTicker(view, true);
  }
  AnnounceOverlay.render(document.getElementById('announce-overlay'), view.announcement, view.phase);

  const rulesCol = document.getElementById('tv-rules-col');
  if (inLobby && rulesCol) RulesPanel.fillColumn(rulesCol, view);

  if (over) {
    renderGameover(view);
  } else {
    const screen = document.getElementById('gameover');
    if (screen) screen.removeAttribute('data-winner');
  }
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
    setPhaseChrome(view.phase);
    const phaseNode = document.getElementById('tv-phase');
    if (phaseNode) phaseNode.textContent = phaseLabelFor(view);
    AnnounceOverlay.render(document.getElementById('announce-overlay'), view.announcement, view.phase);
  }
  tickTimer();
});

socket.on('chatBroadcast', (msg) => {
  if (!view || view.phase === 'lobby' || !msg || msg.channel !== 'public') return;
  const ingame = document.getElementById('ingame');
  if (ingame && ingame.hidden) return;
  appendTicker('chat', `${msg.from}: ${msg.text || ''}`, true);
});

socket.on('error', (err) => {
  document.getElementById('status').textContent = err && err.message ? err.message : 'Eroare';
});

function syncModeButtons(next) {
  const mode = (next && next.gameMode) || 'festival';
  for (const btn of document.querySelectorAll('#mode-row [data-mode]')) {
    const on = btn.dataset.mode === mode;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('selected', on);
    btn.disabled = !next || next.phase !== 'lobby';
  }
}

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

if (window.Theme) Theme.bindToggles('[data-theme-toggle]');

setInterval(tickTimer, 250);
