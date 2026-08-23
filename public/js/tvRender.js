'use strict';

(function (global) {
  const FACTION_ORDER = ['brigada', 'cartel', 'debusolati'];
  const FACTION_FALLBACK = {
    brigada: 'Brigada',
    cartel: 'Cartel',
    debusolati: 'Debusolați',
  };
  const WIN_PRIORITY = ['brigada', 'cartel', 'solist', 'pirotehnist', 'afon'];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    if (node) node.innerHTML = '';
  }

  function factionLabel(id, rules) {
    const labels = (rules && rules.factionLabels) || {};
    return labels[id] || FACTION_FALLBACK[id] || id;
  }

  function roleFactionMap(deck) {
    const map = {};
    for (const row of deck || []) {
      if (row.roleId) map[row.roleId] = row.faction;
    }
    return map;
  }

  function computeCounts(view) {
    const deck = (view && view.deck) || [];
    const players = (view && view.players) || [];
    const deckByFaction = { brigada: 0, cartel: 0, debusolati: 0 };
    const roleToFaction = roleFactionMap(deck);
    for (const row of deck) {
      if (deckByFaction[row.faction] != null) {
        deckByFaction[row.faction] += row.count || 0;
      }
    }
    const deadByFaction = { brigada: 0, cartel: 0, debusolati: 0 };
    let alive = 0;
    let fallen = 0;
    for (const p of players) {
      if (p.alive) {
        alive += 1;
        continue;
      }
      fallen += 1;
      const fac = roleToFaction[p.revealedRole] || roleToFaction[p.role];
      if (fac && deadByFaction[fac] != null) deadByFaction[fac] += 1;
    }
    return {
      alive,
      dead: fallen,
      remaining: {
        brigada: Math.max(0, deckByFaction.brigada - deadByFaction.brigada),
        cartel: Math.max(0, deckByFaction.cartel - deadByFaction.cartel),
        debusolati: Math.max(0, deckByFaction.debusolati - deadByFaction.debusolati),
      },
    };
  }

  function voteLeaders(voteCounts) {
    let max = 0;
    const leaders = [];
    for (const [id, count] of Object.entries(voteCounts || {})) {
      const n = count || 0;
      if (n > max) {
        max = n;
        leaders.length = 0;
        leaders.push(id);
      } else if (n === max && n > 0) {
        leaders.push(id);
      }
    }
    return { max, leaders };
  }

  function winnerSkin(winners) {
    if (!winners || !winners.length) return 'draw';
    for (const id of WIN_PRIORITY) {
      if (winners.includes(id)) return id;
    }
    return winners[0] || 'draw';
  }

  function appendConnPip(parent, p) {
    if (!parent || !p || p.isBot) return;
    const pip = el('span', 'conn-pip');
    const conn = p.afk ? 'afk' : (p.connected === false ? 'off' : 'on');
    pip.dataset.conn = conn;
    pip.title = p.afk ? 'AFK' : (p.connected === false ? 'Deconectat' : 'Conectat');
    parent.appendChild(pip);
  }

  function fillRoster(root, players, playerCount) {
    if (!root) return;
    clear(root);
    const n = playerCount || 20;
    const list = players || [];
    for (let i = 0; i < n; i += 1) {
      const p = list[i];
      const slot = el('div', 'roster-slot');
      if (!p) {
        slot.classList.add('is-ghost');
        slot.textContent = '—';
      } else {
        slot.dataset.id = p.id;
        slot.appendChild(el('span', 'roster-name', p.name));
        const kick = el('button', 'roster-kick', '×');
        kick.type = 'button';
        kick.dataset.kick = p.id;
        kick.title = `Scoate pe ${p.name}`;
        kick.setAttribute('aria-label', `Scoate pe ${p.name}`);
        slot.appendChild(kick);
        if (p.connected === false) slot.classList.add('is-off');
        appendConnPip(slot, p);
      }
      root.appendChild(slot);
    }
  }

  function announceSubjectIds(announcement, phase) {
    if (phase !== 'announce' || !announcement) return new Set();
    return new Set((announcement.subjects || []).map((s) => s.id).filter(Boolean));
  }

  function renderStage(root, view) {
    if (!root) return;
    const players = (view && view.players) || [];
    const counts = (view && view.voteCounts) || {};
    const voting = view.phase === 'day' || view.phase === 'defense';
    const { max, leaders } = voteLeaders(counts);
    const uniqueLead = voting && max > 0 && leaders.length === 1 ? leaders[0] : null;
    const accusedId = view.defenseTarget && view.defenseTarget.id;
    const subjects = announceSubjectIds(view.announcement, view.phase);
    clear(root);
    root.dataset.count = String(players.length || view.playerCount || 20);
    for (const p of players) {
      const tile = el('article', 'tile');
      tile.dataset.id = p.id;
      if (!p.alive) tile.classList.add('is-dead');
      if (p.connected === false) tile.classList.add('is-off');
      appendConnPip(tile, p);
      if (p.lastNightSaved) tile.classList.add('is-saved');
      if (accusedId && p.id === accusedId) tile.classList.add('is-accused');
      if (uniqueLead && p.id === uniqueLead) tile.classList.add('is-leader');
      if (subjects.has(p.id)) tile.classList.add('is-subject');

      if (accusedId && p.id === accusedId) {
        tile.appendChild(el('span', 'tile-tag', 'La bară'));
      }

      if (voting && p.alive) {
        const votes = counts[p.id] || 0;
        if (votes > 0) tile.appendChild(el('span', 'tile-badge', String(votes)));
      }

      tile.appendChild(el('span', 'tile-name', p.name));
      if (!p.alive && (p.revealedRoleName || p.revealedRole)) {
        tile.appendChild(el('span', 'tile-role', p.revealedRoleName || p.revealedRole));
      }
      if (!p.alive && p.killedBy && p.killedBy.length && global.RulesPanel) {
        tile.appendChild(el('span', 'tile-cause', RulesPanel.formatKilledBy(p.killedBy)));
      }
      root.appendChild(tile);
    }
  }

  function renderTally(list, statusNode, view) {
    const wrap = list && list.parentElement;
    const voting = view && (view.phase === 'day' || view.phase === 'defense');
    if (wrap) wrap.hidden = !voting;
    if (!list) return;
    if (!voting) {
      clear(list);
      if (statusNode) statusNode.textContent = '';
      return;
    }
    const players = (view.players || []).filter((p) => p.alive);
    const counts = view.voteCounts || {};
    const { max, leaders } = voteLeaders(counts);
    const accusedId = view.defenseTarget && view.defenseTarget.id;
    const uniqueLead = max > 0 && leaders.length === 1 ? leaders[0] : null;
    const rows = players
      .map((p) => ({
        id: p.id,
        name: p.name,
        count: counts[p.id] || 0,
        accused: p.id === accusedId,
        lead: p.id === uniqueLead,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ro'));

    if (statusNode) {
      statusNode.classList.remove('is-tie', 'is-lead');
      if (max <= 0) {
        statusNode.textContent = 'Niciun vot încă.';
      } else if (leaders.length > 1) {
        statusNode.textContent = 'Egalitate — nimeni nu cade.';
        statusNode.classList.add('is-tie');
      } else {
        const lead = rows.find((r) => r.lead);
        const second = rows.find((r) => !r.lead);
        const margin = lead && second ? lead.count - second.count : lead ? lead.count : 0;
        statusNode.textContent = lead
          ? `${lead.name} conduce${margin > 0 ? ` (+${margin})` : ''}`
          : '';
        statusNode.classList.add('is-lead');
      }
    }

    clear(list);
    for (const row of rows) {
      const li = el('li', 'vote-row');
      if (row.lead) li.classList.add('is-lead');
      if (row.accused) li.classList.add('is-accused');
      li.append(el('span', 'vote-name', row.name), el('span', 'vote-count', String(row.count)));
      const bar = el('div', 'vote-row-bar');
      const fill = el('div', 'vote-row-fill');
      fill.style.transform = `scaleX(${max > 0 ? row.count / max : 0})`;
      bar.appendChild(fill);
      li.appendChild(bar);
      list.appendChild(li);
    }
  }

  function renderBulletin(root, wrap, view) {
    if (!root || !wrap) return;
    const deaths = (view && view.lastNightDeaths) || [];
    const lines = (view && view.lastNightBulletin) || [];
    const saved = ((view && view.players) || []).filter((p) => p.lastNightSaved);
    const hide = !view || view.phase === 'lobby' || view.phase === 'gameover'
      || (!deaths.length && !lines.length && !saved.length);
    wrap.hidden = hide;
    if (hide) {
      clear(root);
      return;
    }
    clear(root);
    if (deaths.length) {
      for (const d of deaths) {
        const item = el('div', 'bulletin-item');
        const name = el('span', 'bulletin-name', d.name || '');
        item.appendChild(name);
        if (d.roleName || d.role) {
          item.appendChild(document.createTextNode(' · '));
          item.appendChild(el('span', 'bulletin-role', d.roleName || d.role));
        }
        if (d.killedBy && d.killedBy.length && global.RulesPanel) {
          item.appendChild(document.createTextNode(' — '));
          item.appendChild(el('span', 'bulletin-cause', RulesPanel.formatKilledBy(d.killedBy)));
        }
        if (d.lastAction && d.lastAction.text) {
          item.appendChild(el('div', 'bulletin-cause', d.lastAction.text));
        }
        root.appendChild(item);
      }
    } else if (lines.length) {
      for (const line of lines) {
        root.appendChild(el('div', 'bulletin-item', line.text || ''));
      }
    }
    for (const p of saved) {
      const how = p.savedHow || 'Atacat, dar scos';
      root.appendChild(el('div', 'bulletin-item', `${p.name} — ${how}`));
    }
  }

  function renderCounters(root, view) {
    if (!root) return;
    const stats = computeCounts(view);
    clear(root);
    const items = [
      { key: 'Vii', value: stats.alive },
      { key: 'Căzuți', value: stats.dead },
      { key: 'Cartel', value: stats.remaining.cartel, cls: 'stat-cartel' },
      { key: 'Brigada', value: stats.remaining.brigada, cls: 'stat-brigada' },
    ];
    for (const item of items) {
      const box = el('div', 'stat' + (item.cls ? ` ${item.cls}` : ''));
      box.append(el('span', 'stat-k', item.key), el('span', 'stat-v', String(item.value)));
      root.appendChild(box);
    }
  }

  function renderDeckSummary(root, view) {
    if (!root) return;
    const stats = computeCounts(view);
    const rules = view && view.rules;
    const bits = FACTION_ORDER
      .filter((id) => stats.remaining[id] > 0 || ((view.deck || []).some((r) => r.faction === id)))
      .map((id) => `${stats.remaining[id]} ${factionLabel(id, rules)}`);
    root.textContent = bits.join(' · ');
  }

  function fillLobbyChips(root, view) {
    if (!root) return;
    clear(root);
    if (!view || !global.RulesPanel) return;
    const summary = RulesPanel.factionSummary(view.deck, view.rules);
    if (!summary) return;
    for (const part of summary.split(' · ')) {
      const chip = el('span', 'chip', part);
      if (/brigada/i.test(part)) chip.classList.add('chip-brigada');
      else if (/cartel/i.test(part)) chip.classList.add('chip-cartel');
      else chip.classList.add('chip-debusolati');
      root.appendChild(chip);
    }
  }

  function fillRulesColumn(root, view) {
    if (!root || !view || !global.RulesPanel) return;
    const deck = root.querySelector('[data-rules="deck"]');
    if (deck) RulesPanel.fillDeck(deck, view.deck, view.rules);
  }

  function appendJournalLine(target, ev, animate) {
    const li = el('li', animate ? 'line-enter' : '', ev.text || '');
    target.appendChild(li);
  }

  function renderJournal(target, events) {
    if (!target) return;
    clear(target);
    for (const ev of events || []) appendJournalLine(target, ev, false);
    target.scrollTop = target.scrollHeight;
  }

  function publicChat(messages) {
    return (messages || []).filter((m) => !m.channel || m.channel === 'public');
  }

  function appendChatLine(target, msg, players, animate) {
    const div = el('div', 'chat-msg' + (animate ? ' line-enter' : ''));
    div.appendChild(el('span', 'from', `${msg.from}: `));
    if (global.ChatFormat) {
      ChatFormat.appendHighlightedText(div, msg.text || '', players || [], msg.mentions);
    } else {
      div.appendChild(document.createTextNode(msg.text || ''));
    }
    target.appendChild(div);
  }

  function groupByFaction(players) {
    const groups = { brigada: [], cartel: [], debusolati: [], other: [] };
    for (const p of players || []) {
      const fac = groups[p.faction] ? p.faction : 'other';
      groups[fac].push(p);
    }
    return groups;
  }

  function renderGameover(nodes, view) {
    const { box, grid, journal, screen } = nodes;
    const winners = (view && view.winners) || [];
    if (screen) screen.dataset.winner = winnerSkin(winners);
    if (box) {
      clear(box);
      if (!winners.length) {
        box.appendChild(el('p', 'win-title', 'Remiză. Festivalul se închide fără bis.'));
      } else {
        const title = el('p', 'win-title');
        title.appendChild(document.createTextNode('Câștigă '));
        if (global.RulesPanel) {
          winners.forEach((id, i) => {
            if (i) title.appendChild(document.createTextNode(' · '));
            RulesPanel.appendWinner(title, id, view.winLabels);
          });
        }
        box.appendChild(title);
      }
      if (view && view.winReasonText) {
        box.appendChild(el('p', 'win-reason', view.winReasonText));
      }
    }
    if (grid) {
      clear(grid);
      const groups = groupByFaction(view.players);
      const labels = (view.rules && view.rules.factionLabels) || FACTION_FALLBACK;
      for (const id of FACTION_ORDER) {
        const list = groups[id];
        if (!list.length) continue;
        const block = el('section', 'faction-block');
        block.dataset.faction = id;
        block.appendChild(el('h3', '', labels[id] || id));
        const cards = el('div', 'results-cards');
        for (const p of list) {
          const card = el('article', 'result-card' + (p.alive ? '' : ' is-dead'));
          card.appendChild(el('div', 'result-name', p.name));
          card.appendChild(el('div', 'result-state', p.alive ? 'viu' : 'eliminat'));
          card.appendChild(el('div', 'result-role', p.roleName || p.revealedRoleName || p.role || '???'));
          if (!p.alive && p.killedBy && p.killedBy.length && global.RulesPanel) {
            card.appendChild(el('div', 'result-cause', RulesPanel.formatKilledBy(p.killedBy)));
          }
          cards.appendChild(card);
        }
        block.appendChild(cards);
        grid.appendChild(block);
      }
    }
    if (journal) renderJournal(journal, view.events);
  }

  global.TvRender = {
    computeCounts,
    voteLeaders,
    winnerSkin,
    fillRoster,
    renderStage,
    renderTally,
    renderBulletin,
    renderCounters,
    renderDeckSummary,
    fillLobbyChips,
    fillRulesColumn,
    appendJournalLine,
    renderJournal,
    publicChat,
    appendChatLine,
    renderGameover,
  };
})(typeof window !== 'undefined' ? window : globalThis);
