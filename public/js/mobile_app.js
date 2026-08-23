'use strict';

const roomCode = (window.RealtimeClient && RealtimeClient.roomFromUrl()) || '';
if (!roomCode) {
  location.replace('/');
}
const STORAGE_KEY = roomCode ? ('playerId:' + roomCode) : 'playerId';
const socket = RealtimeClient.connect({ role: 'player', room: roomCode });

const FACTION_LABELS = {
  brigada: 'Brigada „Cântăm pe O Ciorbă și Trei Aplauze” (Town)',
  cartel: 'Cartelul „Mișcă Buzele că Merge Banda” (Mafia)',
  debusolati: 'Debusolații de la Barul Melody (Neutral)',
};

const PHASE_LABELS = {
  lobby: 'Lobby',
  night: 'Noapte',
  day: 'Zi',
  defense: 'Apărare',
  resolve: 'Bilanț',
  announce: 'Anunț',
  gameover: 'Final',
};

const ACTION_PROMPTS = {
  investigate: 'Pe cine verifici la mixer?',
  protect: 'Pe cine protejezi noaptea?',
  roleblock: 'Pe cine distragi (roleblock)?',
  lookout: 'A cui cabină pândești?',
  detect_neutral: 'Pe cine verifici dacă e Debusolat?',
  mafia_kill: 'Cine e ținta Cartelului?',
  frame: 'Cui îi încurci casetele?',
  cancel_vote: 'Cui îi anulezi votul de mâine?',
  douse: 'Pe cine stropești?',
  sk_kill: 'Pe cine scoți din recital?',
};

const IDLE_NIGHT = {
  chitarist: 'Noaptea nu ai solo. Acordează chitara și așteaptă lumina.',
  cenzor: 'Cenzura doarme. Mâine, votul tău va cântări dublu.',
  afon: 'Tu n-ai treabă noaptea. Dacă te huiduie ziua, ți-ai făcut numărul.',
  trombonist: 'Trombonul fals tace. Lasă Cartelul să lucreze în întuneric.',
};

const els = {};
for (const node of document.querySelectorAll('[id]')) {
  els[node.id] = node;
}

/** Latest server view. Replaced wholesale on every stateUpdate — nothing else is source of truth. */
let view = null;
let pyroPick = null;
let wakeLock = null;
let timerId = null;
let rulesOpen = false;
let autoRulesTried = false;

function $(id) {
  return els[id] || document.getElementById(id);
}

function show(node, yes) {
  if (!node) return;
  node.hidden = !yes;
}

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

const WIN_PRIORITY = ['brigada', 'cartel', 'solist', 'pirotehnist', 'afon'];

function winnerSkin(winners) {
  if (!winners || !winners.length) return 'draw';
  for (const id of WIN_PRIORITY) {
    if (winners.includes(id)) return id;
  }
  return winners[0] || 'draw';
}

function buzzPhase() {
  if (!navigator.vibrate) return;
  try { navigator.vibrate(30); } catch { /* ignore */ }
}

function playerName(id) {
  if (!view || !view.players) return id;
  const p = view.players.find((x) => x.id === id);
  return p ? p.name : id;
}

function roleLabel(p) {
  if (!p) return '—';
  return p.roleName || p.revealedRoleName || p.role || p.revealedRole || '???';
}

function nightTargets() {
  const you = view.you;
  if (!you) return [];
  const selfOk = !!you.canTargetSelf && !(you.role === 'rocker' && you.selfProtectedLastNight);
  return view.players.filter((p) => p.alive && (p.id !== you.id || selfOk));
}

function pendingAction() {
  return (view.you && view.you.pendingNightAction) || null;
}

let suppressAutoJoin = false;

function emitJoin(fromUser) {
  if (!fromUser && suppressAutoJoin) return;
  const playerId = localStorage.getItem(STORAGE_KEY) || undefined;
  const name = ($('name').value || '').trim() || undefined;
  socket.emit('join', { name, playerId });
}

async function requestWakeLock() {
  if (!navigator.wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    wakeLock = null;
  }
}

function resync() {
  emitJoin();
  if (view) render(view);
  tickTimer();
}

function setStatus(text) {
  $('status').textContent = text || '';
}

function addText(parent, tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function renderRoleCard() {
  const you = view.you;
  const card = $('role-card');
  card.innerHTML = '';
  if (!you || !you.role) {
    card.className = 'card';
    return;
  }

  card.className = `card faction-${you.faction || ''}`;
  addText(card, 'h2', 'Fișa de scenă');
  const nameP = addText(card, 'p', '');
  addText(nameP, 'strong', you.name);
  const roleP = addText(card, 'p', 'Rol: ');
  addText(roleP, 'strong', you.roleName || you.role);
  addText(card, 'p', `Facțiune: ${FACTION_LABELS[you.faction] || you.faction || ''}`);
  if (you.description) addText(card, 'p', you.description);
  if (you.teammates && you.teammates.length) {
    addText(card, 'p', 'Colegii de Cartel:');
    const ul = document.createElement('ul');
    ul.className = 'teammates';
    for (const t of you.teammates) {
      const st = t.alive ? '' : ' (eliminat)';
      addText(ul, 'li', `${t.name} — ${t.roleName || t.role}${st}`);
    }
    card.appendChild(ul);
  }
  if (you.role === 'cenzor') {
    addText(card, 'p', 'Votul tău valorează 2.');
  }
}

function fillRoster(tbody, players, { showSecrets }) {
  tbody.innerHTML = '';
  for (const p of players) {
    const tr = document.createElement('tr');
    const nameTd = document.createElement('td');
    nameTd.textContent = p.name;
    if (!p.alive) nameTd.className = 'dead-name';
    const stTd = document.createElement('td');
    stTd.textContent = p.alive ? 'viu' : 'eliminat';
    const roleTd = document.createElement('td');
    if (showSecrets) {
      const how = !p.alive ? RulesPanel.formatKilledBy(p.killedBy) : '';
      const last = !p.alive && RulesPanel.formatLastAction ? RulesPanel.formatLastAction(p.lastAction) : '';
      const saved = p.alive && p.lastNightSaved && RulesPanel.formatSaved ? RulesPanel.formatSaved() : '';
      const role = p.roleName || p.role || roleLabel(p);
      const extra = [how, last, saved].filter(Boolean).join(' — ');
      roleTd.textContent = extra ? `${role} — ${extra}` : role;
    } else if (!p.alive && (p.revealedRoleName || p.revealedRole)) {
      const how = RulesPanel.formatKilledBy(p.killedBy);
      const last = RulesPanel.formatLastAction ? RulesPanel.formatLastAction(p.lastAction) : '';
      const extra = [how, last].filter(Boolean).join(' — ');
      roleTd.textContent = extra
        ? `${p.revealedRoleName || p.revealedRole} — ${extra}`
        : (p.revealedRoleName || p.revealedRole);
    } else if (p.id === view.you.id) {
      roleTd.textContent = view.you.roleName || view.you.role;
    } else if (view.you.teammates && p.role) {
      roleTd.textContent = p.roleName || p.role;
    } else if (p.alive && p.lastNightSaved && RulesPanel.formatSaved) {
      roleTd.textContent = RulesPanel.formatSaved();
    } else {
      roleTd.textContent = p.alive ? '???' : '—';
    }
    tr.append(nameTd, stTd, roleTd);
    tbody.appendChild(tr);
  }
}

function renderMorning() {
  const panel = $('morning-panel');
  const body = $('morning-body');
  const priv = view.privateResults || [];
  const bulletin = view.lastNightBulletin || [];
  const morningAnnounce = view.phase === 'announce'
    && view.announcement && view.announcement.kind === 'morning';
  const visible = (view.phase === 'day' || morningAnnounce)
    && (priv.length > 0 || bulletin.length > 0);
  show(panel, visible);
  if (!visible) return;
  body.innerHTML = '';
  for (const pr of priv) {
    const p = addText(body, 'p', '');
    addText(p, 'strong', 'Rezultat privat: ');
    p.append(document.createTextNode(pr.text || ''));
  }
  for (const ev of bulletin) {
    addText(body, 'p', ev.text || '');
  }
}

function renderNight() {
  const you = view.you;
  const panel = $('night-panel');
  const isNight = view.phase === 'night' && you.alive;
  show(panel, isNight);
  if (!isNight) {
    if (view.phase !== 'night') pyroPick = null;
    show($('night-ready'), false);
    return;
  }

  const pending = pendingAction();
  if (pending && pending.action === 'ignite') pyroPick = 'ignite';
  else if (pending && (pending.action === 'douse' || pending.targetId)) pyroPick = 'douse';

  const hasAction = !!you.nightAction;
  const isPyro = you.role === 'pirotehnist';
  show($('pyro-actions'), isPyro);
  show($('night-idle'), !hasAction);
  show($('targets'), hasAction && (!isPyro || pyroPick === 'douse'));

  $('pyro-douse').classList.toggle('active', pyroPick === 'douse');
  $('pyro-ignite').classList.toggle('active', pyroPick === 'ignite');

  if (!hasAction) {
    $('night-title').textContent = 'Noapte în cabină';
    $('night-prompt').textContent = '';
    $('night-idle').textContent = IDLE_NIGHT[you.role] || 'Noaptea n-ai acțiune. Stai în cabină și așteaptă dimineața.';
    const waiting = pending && (pending.action === 'wait' || pending.action === 'pass');
    show($('night-ready'), !waiting);
    show($('night-confirm'), waiting);
    if (waiting) {
      $('night-confirm').textContent = 'Ești gata. Noaptea se încheie când toți și-au făcut treaba, sau la finalul minutului.';
    }
    return;
  }

  show($('night-ready'), false);

  $('night-title').textContent = 'Acțiune nocturnă';
  if (isPyro) {
    $('night-prompt').textContent = pyroPick === 'douse'
      ? ACTION_PROMPTS.douse
      : 'Alege Stropește (o țintă) sau Scânteia (toți stropiții).';
  } else {
    $('night-prompt').textContent = ACTION_PROMPTS[you.nightAction] || 'Alege o țintă.';
  }

  const confirm = $('night-confirm');
  if (pending && pending.action === 'ignite') {
    show(confirm, true);
    confirm.textContent = 'Ai aprins Scânteia. Poți schimba până la finalul nopții.';
  } else if (pending && pending.targetId) {
    show(confirm, true);
    const verb = isPyro ? 'Stropit' : 'Țintă aleasă';
    confirm.textContent = `${verb}: ${playerName(pending.targetId)}. Poți schimba până la finalul fazei.`;
  } else {
    show(confirm, false);
  }

  const box = $('targets');
  box.innerHTML = '';
  if (hasAction && (!isPyro || pyroPick === 'douse')) {
    for (const p of nightTargets()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'target-btn';
      btn.dataset.id = p.id;
      btn.textContent = p.name;
      if (pending && pending.targetId === p.id) btn.classList.add('selected');
      box.appendChild(btn);
    }
  }
}

function renderDay() {
  const you = view.you;
  const panel = $('day-panel');
  const isDefense = view.phase === 'defense' && you.alive;
  const isDay = view.phase === 'day' && you.alive;
  show(panel, isDay || isDefense);
  if (!isDay && !isDefense) return;

  const accused = view.defenseTarget;
  const prompt = $('day-prompt');
  if (you.voteCancelled) {
    prompt.textContent = 'Votul tău e anulat azi. Poți apăsa, dar urna nu se numără.';
  } else if (isDefense && accused) {
    prompt.textContent = accused.id === you.id
      ? 'Ai 20–30 de secunde să te aperi. Votul încă se poate schimba.'
      : `${accused.name} se apără. Poți schimba votul dacă te convinge — sau dacă apare alt vinovat.`;
  } else {
    prompt.textContent = 'Votează un artist. Poți schimba sau retrage votul până la final.';
  }

  const myVote = you.vote;
  show($('retract-vote'), (isDay || isDefense) && !!myVote);
  const box = $('vote-list');
  box.innerHTML = '';
  const counts = view.voteCounts || {};
  const candidates = view.players.filter((p) => p.alive);
  for (const p of candidates) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vote-row';
    btn.dataset.id = p.id;
    if (myVote === p.id) btn.classList.add('selected');
    if (accused && accused.id === p.id) btn.classList.add('accused');
    const name = document.createElement('span');
    name.textContent = p.id === you.id ? `${p.name} (tu)` : p.name;
    const count = document.createElement('span');
    count.className = 'vote-count';
    count.textContent = String(counts[p.id] || 0);
    btn.append(name, count);
    box.appendChild(btn);
  }
}

function renderAnnounce() {
  AnnounceOverlay.render($('announce-overlay'), view.announcement, view.phase);
}

const CHAT_PIN_SLACK = 48;
let lastChatKey = '';
let seenMentionKeys = new Set();

function chatNearBottom(log) {
  if (!log || !log.clientHeight) return true;
  return log.scrollHeight - log.scrollTop - log.clientHeight <= CHAT_PIN_SLACK;
}

function renderChat() {
  const panel = $('chat-panel');
  const allowed = (view.allowedChat || []);
  const livingNightMafia = view.phase === 'night' && view.you.alive && allowed.includes('mafia');
  const livingDay = (view.phase === 'day' || view.phase === 'defense')
    && view.you.alive && allowed.includes('public');
  const dead = !view.you.alive && allowed.includes('dead');
  const showChat = livingNightMafia || livingDay || dead;
  show(panel, showChat);
  if (!showChat) return;

  if (dead) $('chat-title').textContent = 'Chat între morți';
  else if (livingNightMafia) $('chat-title').textContent = 'Chat de Cartel';
  else $('chat-title').textContent = 'Chat public';

  const log = $('chat-log');
  const chatKey = `${view.phase}|${allowed.join(',')}|${!!view.you.alive}`;
  const switched = chatKey !== lastChatKey;
  lastChatKey = chatKey;
  if (switched) seenMentionKeys = new Set();
  const pinned = switched || !log.childElementCount || chatNearBottom(log);
  const keepTop = log.scrollTop;
  log.innerHTML = '';
  for (const msg of view.chat || []) {
    appendChatLine(log, msg);
  }
  log.scrollTop = pinned ? log.scrollHeight : keepTop;

  const form = $('chat-form');
  show(form, allowed.length > 0);
}

function mentionKey(msg) {
  return `${msg.at || ''}|${msg.fromId || ''}|${msg.text || ''}`;
}

function isSelfMention(msg) {
  return !!(view && view.you && Array.isArray(msg.mentions) && msg.mentions.includes(view.you.id));
}

function appendChatLine(log, msg, opts) {
  const div = document.createElement('div');
  div.className = 'chat-msg';
  if (opts && opts.live) div.classList.add('line-enter');
  const ping = isSelfMention(msg);
  if (ping) {
    div.classList.add('chat-msg--ping');
    const key = mentionKey(msg);
    if (opts && opts.live && !seenMentionKeys.has(key) && navigator.vibrate) {
      navigator.vibrate(40);
    }
    seenMentionKeys.add(key);
  }
  const chan = document.createElement('span');
  chan.className = 'chat-chan';
  if (msg.channel === 'mafia') chan.textContent = '[Cartel] ';
  else if (msg.channel === 'dead') chan.textContent = '[Morți] ';
  const from = document.createElement('span');
  from.className = 'from';
  from.textContent = `${msg.from}: `;
  div.append(chan, from);
  const players = (view && view.players) || [];
  const selfId = view && view.you ? view.you.id : null;
  ChatFormat.appendHighlightedText(div, msg.text || '', players, msg.mentions, selfId);
  log.appendChild(div);
}

function canSeeChatMessage(msg) {
  if (!view || !view.you || !msg) return false;
  if (msg.channel === 'public') {
    return !view.you.alive || view.phase === 'day' || view.phase === 'defense'
      || view.phase === 'announce' || view.phase === 'resolve' || view.phase === 'gameover';
  }
  if (msg.channel === 'mafia') return view.you.alive && view.you.faction === 'cartel';
  if (msg.channel === 'dead') return !view.you.alive;
  return false;
}

function openRules() {
  rulesOpen = true;
  RulesPanel.renderOverlay($('rules-overlay'), view, true);
}

function closeRules() {
  rulesOpen = false;
  RulesPanel.markSeen();
  RulesPanel.renderOverlay($('rules-overlay'), view, false);
}

function maybeAutoRules() {
  if (autoRulesTried || !view || !view.you) return;
  autoRulesTried = true;
  if (RulesPanel.shouldAutoOpen()) openRules();
}

function fillLobbyDeck() {
  const box = $('lobby-deck');
  if (!box) return;
  const hasDeck = !!(view && view.deck && view.deck.length);
  show(box, hasDeck);
  if (!hasDeck) return;
  box.innerHTML = '';
  const title = document.createElement('h2');
  title.textContent = 'Roluri în acest joc';
  box.appendChild(title);
  const summary = document.createElement('p');
  summary.className = 'muted';
  summary.textContent = RulesPanel.factionSummary(view.deck, view.rules);
  box.appendChild(summary);
  const mount = document.createElement('div');
  box.appendChild(mount);
  RulesPanel.fillDeck(mount, view.deck, view.rules);
}

function renderHud() {
  const you = view.you;
  show($('hud'), !!(you && view.phase !== 'lobby'));
  if (!you) return;
  $('hud-name').textContent = you.name || '';
  $('hud-role').textContent = you.roleName || you.role || '';
  const deckNode = $('hud-deck');
  if (deckNode) {
    deckNode.textContent = RulesPanel.factionSummary(view.deck, view.rules) || '';
  }
  const dayBit = view.dayNumber ? ` · ziua ${view.dayNumber}` : '';
  let phaseLabel = PHASE_LABELS[view.phase] || view.phase;
  if (view.phase === 'defense' && view.defenseTarget) {
    phaseLabel = `Apărare — ${view.defenseTarget.name}`;
  } else if (view.phase === 'announce' && view.announcement && view.announcement.title) {
    phaseLabel = view.announcement.title;
  }
  $('hud-phase').textContent = `${phaseLabel}${dayBit}`;
  tickTimer();
}

function tickTimer() {
  const node = $('timer');
  if (!node) return;
  if (!view || view.phase === 'lobby' || view.phase === 'gameover') {
    node.textContent = '—';
    node.classList.remove('timer-pulse', 'timer-urgent');
    return;
  }
  node.textContent = formatRemain(view.endsAt);
  const s = remainSec(view.endsAt);
  node.classList.toggle('timer-pulse', s != null && s > 10);
  node.classList.toggle('timer-urgent', s != null && s <= 10);
}

function renderGameover() {
  const winners = view.winners || [];
  const screen = $('screen-gameover');
  if (screen) screen.dataset.winner = winnerSkin(winners);
  const box = $('winners');
  box.innerHTML = '';
  if (view.you) {
    const outcome = addText(box, 'p', view.you.won ? 'Ai câștigat.' : 'Ai pierdut.', 'win-outcome');
    if (view.you.won) outcome.classList.add('win-outcome-yes');
  }
  if (winners.length === 0) {
    addText(box, 'p', 'Remiză. Festivalul se închide fără bis.');
  } else {
    addText(box, 'p', 'Câștigători:');
    const ul = document.createElement('ul');
    for (const id of winners) {
      const li = document.createElement('li');
      RulesPanel.appendWinner(li, id, view.winLabels);
      ul.appendChild(li);
    }
    box.appendChild(ul);
  }
  if (view.winReasonText) addText(box, 'p', view.winReasonText, 'win-reason');
  fillRoster($('final-table').querySelector('tbody'), view.players, { showSecrets: true });
}

function render(next) {
  view = next;
  window.__view = next;
  if (!view) return;

  if (view.phase !== 'night') pyroPick = null;

  const inLobby = view.phase === 'lobby';
  const over = view.phase === 'gameover';
  document.body.dataset.phase = view.phase || 'lobby';
  show($('screen-lobby'), inLobby);
  show($('screen-game'), !inLobby && !over);
  show($('screen-gameover'), over);
  renderHud();

  if (inLobby) {
    if (view.you) $('you-lobby').textContent = `Nume de scenă: ${view.you.name}`;
    const cap = view.playerCount;
    const modeBit = view.modeLabel ? ` — ${view.modeLabel}` : '';
    $('lobby-count').textContent = `Jucători: ${view.players.length}/${cap}${modeBit}`;
    const list = $('lobby-list');
    list.innerHTML = '';
    for (const p of view.players) {
      const li = document.createElement('li');
      li.textContent = p.name;
      list.appendChild(li);
    }
    fillLobbyDeck();
    setStatus(view.you
      ? 'Ești în lobby. Citește regulile și rolurile, apoi așteaptă START de pe TV.'
      : 'Alege un nume și intră.');
    maybeAutoRules();
    if (rulesOpen) RulesPanel.renderOverlay($('rules-overlay'), view, true);
    return;
  }

  if (over) {
    setStatus('Festivalul s-a încheiat.');
    renderGameover();
    return;
  }

  const gameoverScreen = $('screen-gameover');
  if (gameoverScreen) gameoverScreen.removeAttribute('data-winner');

  const alive = !!(view.you && view.you.alive);
  show($('spectator-banner'), !alive);
  show($('role-card'), true);
  renderRoleCard();
  show($('roster-panel'), !alive);
  if (!alive) {
    fillRoster($('roster-table').querySelector('tbody'), view.players, { showSecrets: true });
    setStatus('Ești spectator. Vezi toate rolurile și vorbești cu ceilalți eliminați.');
  } else if (view.phase === 'night') {
    setStatus(view.dayNumber === 1
      ? 'Noaptea 1. Alege ținta dacă ai putere — încă nimeni n-a murit, nimeni n-are informații.'
      : 'Noapte. Alege ținta sau apasă Gata. Dimineața vezi cine a căzut.');
  } else if (view.phase === 'day') {
    setStatus('Zi. Vorbește în chat și votează pe cine vrei huiduit de pe scenă.');
  } else if (view.phase === 'defense') {
    const accused = view.defenseTarget;
    setStatus(accused && accused.id === view.you.id
      ? 'Te aperi. Vorbește — voturile încă se pot schimba.'
      : `Apărare: ${accused ? accused.name : 'cineva'} e la microfon. Mai poți schimba votul.`);
  } else if (view.phase === 'announce') {
    const title = view.announcement && view.announcement.title;
    setStatus(title ? `Anunț: ${title}` : 'Anunț pe scenă…');
  } else {
    setStatus('Se rezolvă runda…');
  }

  renderAnnounce();
  renderMorning();
  renderNight();
  renderDay();
  renderChat();
  if (rulesOpen) RulesPanel.renderOverlay($('rules-overlay'), view, true);
}

$('join-btn').addEventListener('click', () => {
  suppressAutoJoin = false;
  emitJoin(true);
});
if ($('lobby-rules-btn')) $('lobby-rules-btn').addEventListener('click', openRules);
if ($('hud-rules-btn')) $('hud-rules-btn').addEventListener('click', openRules);
if ($('rules-close')) $('rules-close').addEventListener('click', closeRules);
if ($('rules-overlay')) {
  $('rules-overlay').addEventListener('click', (ev) => {
    if (ev.target === $('rules-overlay')) closeRules();
  });
}

$('targets').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-id]');
  if (!btn || !view || !view.you) return;
  const targetId = btn.dataset.id;
  if (view.you.role === 'pirotehnist') {
    socket.emit('nightAction', { action: 'douse', targetId });
  } else {
    socket.emit('nightAction', { targetId });
  }
});

$('pyro-douse').addEventListener('click', () => {
  pyroPick = 'douse';
  if (view) renderNight();
});

$('pyro-ignite').addEventListener('click', () => {
  pyroPick = 'ignite';
  socket.emit('nightAction', { action: 'ignite' });
});

$('night-ready').addEventListener('click', () => {
  socket.emit('nightAction', { action: 'wait' });
});

$('vote-list').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-id]');
  if (!btn) return;
  socket.emit('vote', { targetId: btn.dataset.id });
});

$('retract-vote').addEventListener('click', () => {
  socket.emit('vote', { targetId: null });
});

$('chat-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!view) return;
  const text = ($('chat-input').value || '').trim();
  if (!text) return;
  const channel = (view.allowedChat && view.allowedChat[0]) || null;
  if (!channel) return;
  socket.emit('chatMessage', { channel, text });
  $('chat-input').value = '';
});

socket.on('connect', () => {
  show($('disconnect-banner'), false);
  setStatus('Conectat. Sincronizăm…');
  emitJoin();
  requestWakeLock();
});

socket.on('joined', (payload) => {
  suppressAutoJoin = false;
  localStorage.setItem(STORAGE_KEY, payload.playerId);
  if (payload.token && roomCode) {
    try { sessionStorage.setItem(RealtimeClient.playerTokenKey(roomCode), payload.token); } catch { /* ignore */ }
  }
  $('you-lobby').textContent = `Nume de scenă: ${payload.name}`;
  maybeAutoRules();
});

socket.on('kicked', (payload) => {
  suppressAutoJoin = true;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  view = null;
  window.__view = null;
  document.body.dataset.phase = 'lobby';
  show($('screen-lobby'), true);
  show($('screen-game'), false);
  show($('screen-gameover'), false);
  show($('hud'), false);
  $('you-lobby').textContent = '';
  $('lobby-count').textContent = '';
  $('lobby-list').innerHTML = '';
  setStatus((payload && payload.message) || 'Ai fost scos din lobby.');
});

socket.on('stateUpdate', (next) => {
  render(next);
});

socket.on('phaseChange', (payload) => {
  if (view && payload) {
    view.phase = payload.phase;
    view.endsAt = payload.endsAt;
    view.dayNumber = payload.dayNumber;
    if (payload.announcement !== undefined) view.announcement = payload.announcement;
    document.body.dataset.phase = view.phase || 'lobby';
    renderHud();
    renderAnnounce();
  }
  buzzPhase();
  tickTimer();
});

socket.on('chatBroadcast', (msg) => {
  if (!canSeeChatMessage(msg)) return;
  const log = $('chat-log');
  if (!log || $('chat-panel').hidden) return;
  const pinned = chatNearBottom(log);
  appendChatLine(log, msg, { live: true });
  if (pinned) log.scrollTop = log.scrollHeight;
});

socket.on('privateMessage', () => {
  /* Rezultatele rămân în stateUpdate.privateResults; evenimentul doar atrage atenția. */
});

socket.on('gameOver', () => {
  /* Ecranul final vine din stateUpdate (phase: gameover). */
});

socket.on('error', (err) => {
  setStatus(err && err.message ? err.message : 'Eroare');
});

socket.on('disconnect', () => {
  show($('disconnect-banner'), true);
  setStatus('Deconectat. Reîncercăm…');
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    requestWakeLock();
    resync();
  }
});

window.addEventListener('focus', () => {
  resync();
});

if (window.Theme) Theme.bindToggles('[data-theme-toggle]');

timerId = setInterval(tickTimer, 250);
