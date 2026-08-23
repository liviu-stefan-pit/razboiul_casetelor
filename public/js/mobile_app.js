'use strict';

const STORAGE_KEY = 'playerId';
const socket = io();
const nameInput = document.getElementById('name');
const joinBtn = document.getElementById('join-btn');
const statusEl = document.getElementById('status');
const youEl = document.getElementById('you');
const phaseEl = document.getElementById('phase');
const countEl = document.getElementById('count');
const listEl = document.getElementById('player-list');

function emitJoin() {
  const playerId = localStorage.getItem(STORAGE_KEY) || undefined;
  const name = nameInput.value.trim() || undefined;
  socket.emit('join', { name, playerId });
}

joinBtn.addEventListener('click', emitJoin);

socket.on('connect', () => {
  statusEl.textContent = 'Conectat. Intrăm în lobby…';
  emitJoin();
});

socket.on('joined', (payload) => {
  localStorage.setItem(STORAGE_KEY, payload.playerId);
  youEl.textContent = `Nume de scenă: ${payload.name}`;
  statusEl.textContent = 'Ești în lobby. Așteaptă START de pe TV.';
});

socket.on('stateUpdate', (view) => {
  if (view.you) {
    youEl.textContent = `Nume de scenă: ${view.you.name}`;
  }
  phaseEl.textContent = `Fază: ${view.phase}`;
  countEl.textContent = `Jucători: ${view.players.length}/${view.playerCount}`;
  listEl.innerHTML = '';
  for (const p of view.players) {
    const li = document.createElement('li');
    li.textContent = p.isBot ? `${p.name} (bot)` : p.name;
    listEl.appendChild(li);
  }
  if (view.phase !== 'lobby') {
    statusEl.textContent = 'Jocul a început. (Logica de roluri vine în fazele următoare.)';
  }
});

socket.on('error', (err) => {
  statusEl.textContent = err && err.message ? err.message : 'Eroare';
});

socket.on('disconnect', () => {
  statusEl.textContent = 'Deconectat. Reîncercăm…';
});
