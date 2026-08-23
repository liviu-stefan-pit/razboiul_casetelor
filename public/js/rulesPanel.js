'use strict';

(function (global) {
  const SEEN_KEY = 'rc_rules_seen';

  const FACTION_FALLBACK = {
    brigada: 'Brigada',
    cartel: 'Cartel',
    debusolati: 'Debusolați',
  };

  function text(node, value) {
    if (!node) return;
    node.textContent = value || '';
  }

  function clear(node) {
    if (node) node.innerHTML = '';
  }

  function add(parent, tag, value, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    parent.appendChild(node);
    return node;
  }

  function factionLabel(id, rules) {
    const labels = (rules && rules.factionLabels) || {};
    return labels[id] || FACTION_FALLBACK[id] || id;
  }

  function factionCounts(deck) {
    const counts = { brigada: 0, cartel: 0, debusolati: 0 };
    for (const row of deck || []) {
      if (counts[row.faction] != null) counts[row.faction] += row.count || 0;
    }
    return counts;
  }

  function factionSummary(deck, rules) {
    const counts = factionCounts(deck);
    return ['brigada', 'cartel', 'debusolati']
      .filter((id) => counts[id] > 0)
      .map((id) => `${counts[id]} ${factionLabel(id, rules)}`)
      .join(' · ');
  }

  function appendWinner(parent, id, winLabels) {
    const label = (winLabels && winLabels[id]) || { themed: id, plain: id };
    const themed = document.createElement('span');
    themed.textContent = label.themed || id;
    parent.appendChild(themed);
    if (label.plain) {
      parent.appendChild(document.createTextNode(' ('));
      const bold = document.createElement('strong');
      bold.textContent = label.plain;
      parent.appendChild(bold);
      parent.appendChild(document.createTextNode(')'));
    }
    return parent;
  }

  function formatKilledBy(killedBy) {
    if (!killedBy || !killedBy.length) return '';
    return killedBy.map((item) => {
      if (item.plain) return `${item.how} (${item.plain})`;
      return item.how || '';
    }).filter(Boolean).join(' · ');
  }

  function formatSaved() {
    return 'A fost atacat, dar scutul a ținut (Healed)';
  }

  function formatLastAction(lastAction) {
    if (!lastAction) return '';
    if (typeof lastAction === 'string') return lastAction;
    return lastAction.text || '';
  }

  function appendKilledBy(parent, killedBy) {
    if (!killedBy || !killedBy.length) return parent;
    killedBy.forEach((item, i) => {
      if (i) parent.appendChild(document.createTextNode(' · '));
      parent.appendChild(document.createTextNode(item.how || item.themed || ''));
      if (item.plain) {
        parent.appendChild(document.createTextNode(' ('));
        const bold = document.createElement('strong');
        bold.className = 'announce-gloss';
        bold.textContent = item.plain;
        parent.appendChild(bold);
        parent.appendChild(document.createTextNode(')'));
      }
    });
    return parent;
  }

  function fillList(target, items) {
    clear(target);
    if (!target) return;
    for (const item of items || []) {
      add(target, 'li', typeof item === 'string' ? item : item.def || '');
    }
  }

  function fillGlossary(target, items) {
    clear(target);
    if (!target) return;
    for (const item of items || []) {
      const li = add(target, 'li', '', 'rules-gloss-item');
      add(li, 'strong', item.term || '');
      li.appendChild(document.createTextNode(` — ${item.def || ''}`));
    }
  }

  function fillWins(target, rules) {
    clear(target);
    if (!target) return;
    for (const line of (rules && rules.cumCastigi) || []) {
      add(target, 'li', line);
    }
  }

  function fillDeck(target, deck, rules) {
    clear(target);
    if (!target) return;
    let current = null;
    let list = null;
    for (const row of deck || []) {
      if (row.faction !== current) {
        current = row.faction;
        add(target, 'h3', factionLabel(current, rules), 'rules-faction');
        list = add(target, 'ul', '', 'rules-roles');
      }
      const li = add(list, 'li', '');
      const title = row.alias ? `${row.count}× ${row.name} (${row.alias})` : `${row.count}× ${row.name}`;
      add(li, 'strong', title);
      if (row.description) add(li, 'p', row.description, 'muted');
    }
  }

  function fillColumn(root, view) {
    if (!root || !view) return;
    const rules = view.rules || {};
    const how = root.querySelector('[data-rules="how"]');
    const wins = root.querySelector('[data-rules="wins"]');
    const gloss = root.querySelector('[data-rules="gloss"]');
    const deck = root.querySelector('[data-rules="deck"]');
    fillList(how, rules.cumSeJoaca);
    fillWins(wins, rules);
    fillGlossary(gloss, rules.glosar);
    fillDeck(deck, view.deck, rules);
  }

  function renderOverlay(root, view, open) {
    if (!root) return;
    root.hidden = !open;
    if (!open || !view) return;
    fillColumn(root, view);
  }

  function markSeen() {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ }
  }

  function shouldAutoOpen() {
    try { return !localStorage.getItem(SEEN_KEY); } catch { return false; }
  }

  global.RulesPanel = {
    SEEN_KEY,
    fillColumn,
    fillDeck,
    factionSummary,
    appendWinner,
    formatKilledBy,
    formatSaved,
    formatLastAction,
    appendKilledBy,
    renderOverlay,
    markSeen,
    shouldAutoOpen,
  };
})(typeof window !== 'undefined' ? window : globalThis);
