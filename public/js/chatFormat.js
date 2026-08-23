'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChatFormat = api;
}(typeof self !== 'undefined' ? self : this, function () {
  function aliasesFor(player) {
    if (player && player.mentionAliases && player.mentionAliases.length) {
      return player.mentionAliases.filter(Boolean);
    }
    const name = player && player.name ? String(player.name).trim() : '';
    if (!name) return [];
    const words = name.split(/\s+/).filter(Boolean);
    const aliases = [name];
    if (words[0] && words[0] !== name) aliases.push(words[0]);
    if (words.length > 1) aliases.push(words.slice(1).join(' '));
    return aliases;
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function findMentionRanges(text, players, mentionIds) {
    const src = String(text || '');
    if (!src) return [];
    const want = mentionIds && mentionIds.length ? new Set(mentionIds) : null;
    const aliases = [];
    for (const player of players || []) {
      if (!player) continue;
      if (want && !want.has(player.id)) continue;
      for (const alias of aliasesFor(player)) {
        if (alias) aliases.push({ alias, playerId: player.id });
      }
    }
    aliases.sort((a, b) => b.alias.length - a.alias.length || a.alias.localeCompare(b.alias));
    const taken = new Array(src.length).fill(false);
    const ranges = [];
    for (const item of aliases) {
      const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRegExp(item.alias)})(?=[^\\p{L}\\p{N}]|$)`, 'giu');
      let match;
      while ((match = re.exec(src))) {
        const start = match[1] ? match.index + match[1].length : match.index;
        const end = start + match[2].length;
        let overlap = false;
        for (let i = start; i < end; i++) {
          if (taken[i]) {
            overlap = true;
            break;
          }
        }
        if (overlap) continue;
        for (let i = start; i < end; i++) taken[i] = true;
        ranges.push({ start, end, playerId: item.playerId });
      }
    }
    ranges.sort((a, b) => a.start - b.start);
    return ranges;
  }

  function mentionClass(playerId, selfId) {
    return selfId && playerId === selfId ? 'mention mention-me' : 'mention';
  }

  function appendHighlightedText(parent, text, players, mentionIds, selfId) {
    const src = String(text || '');
    const ranges = findMentionRanges(src, players, mentionIds);
    if (!ranges.length) {
      parent.appendChild(document.createTextNode(src));
      return;
    }
    let cursor = 0;
    for (const range of ranges) {
      if (range.start > cursor) {
        parent.appendChild(document.createTextNode(src.slice(cursor, range.start)));
      }
      const strong = document.createElement('strong');
      strong.className = mentionClass(range.playerId, selfId);
      strong.textContent = src.slice(range.start, range.end);
      parent.appendChild(strong);
      cursor = range.end;
    }
    if (cursor < src.length) {
      parent.appendChild(document.createTextNode(src.slice(cursor)));
    }
  }

  return {
    findMentionRanges,
    mentionClass,
    appendHighlightedText,
  };
}));
