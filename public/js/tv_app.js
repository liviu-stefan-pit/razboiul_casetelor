'use strict';

const socket = io();
const qrEl = document.getElementById('qr');
const joinUrlEl = document.getElementById('join-url');
const countEl = document.getElementById('count');
const listEl = document.getElementById('player-list');
const startBtn = document.getElementById('start-btn');
const statusEl = document.getElementById('status');
const lobbyEl = document.getElementById('lobby');
const ingameEl = document.getElementById('ingame');
const phaseLabel = document.getElementById('phase-label');
const ingameCount = document.getElementById('ingame-count');
const ingameList = document.getElementById('ingame-list');

function renderList(target, players) {
  target.innerHTML = '';
  for (const p of players) {
    const li = document.createElement('li');
    const bits = [p.name];
    if (p.isBot) bits.push('(bot)');
    if (!p.connected && !p.isBot) bits.push('(deconectat)');
    li.textContent = bits.join(' ');
    if (!p.connected && !p.isBot) li.className = 'disconnected';
    if (p.isBot) li.className = (li.className + ' bot').trim();
    target.appendChild(li);
  }
}

function render(view) {
  const n = view.players.length;
  const total = view.playerCount;
  if (view.qrDataUrl) qrEl.src = view.qrDataUrl;
  if (view.joinUrl) joinUrlEl.textContent = view.joinUrl;

  countEl.textContent = `Jucători: ${n}/${total}`;
  renderList(listEl, view.players);

  const inLobby = view.phase === 'lobby';
  lobbyEl.hidden = !inLobby;
  ingameEl.hidden = inLobby;
  startBtn.disabled = !inLobby;

  if (!inLobby) {
    phaseLabel.textContent = view.phase;
    ingameCount.textContent = `${n}/${total}`;
    renderList(ingameList, view.players);
  }
}

socket.on('connect', () => {
  socket.emit('tvRegister');
});

socket.on('stateUpdate', render);

socket.on('phaseChange', (payload) => {
  statusEl.textContent = `Faza: ${payload.phase}`;
});

socket.on('error', (err) => {
  statusEl.textContent = err && err.message ? err.message : 'Eroare';
});

startBtn.addEventListener('click', () => {
  socket.emit('startGame');
});
