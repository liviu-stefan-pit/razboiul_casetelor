'use strict';

(function (global) {
  const KIND_LABELS = {
    accused: 'La bară',
    retarget: 'Schimb de bară',
    lynch: 'Bilanț',
    no_lynch: 'Bilanț',
    morning: 'Dimineața',
    nightfall: 'Se stinge curentul',
    final: 'Final de festival',
  };

  let lastSig = '';

  function text(node, value) {
    if (!node) return;
    node.textContent = value || '';
    node.hidden = !value;
  }

  function signature(announcement, phase) {
    if (phase !== 'announce' || !announcement) return '';
    const names = (announcement.subjects || []).map((s) => s.name || '').join('|');
    const winners = (announcement.winners || []).join(',');
    return [
      announcement.kind,
      announcement.title,
      announcement.line,
      announcement.prevName,
      announcement.reasonText,
      names,
      winners,
    ].join('~');
  }

  function replay(root) {
    root.classList.remove('is-playing');
    void root.offsetWidth;
    root.classList.add('is-playing');
  }

  function render(root, announcement, phase) {
    if (!root) return;
    const show = phase === 'announce' && announcement;
    root.hidden = !show;
    if (!show) {
      root.removeAttribute('data-kind');
      root.classList.remove('is-playing');
      lastSig = '';
      return;
    }
    const kind = announcement.kind || '';
    root.dataset.kind = kind;

    const kicker = root.querySelector('[data-announce="kicker"]');
    const names = root.querySelector('[data-announce="names"]');
    const line = root.querySelector('[data-announce="line"]');
    const reveal = root.querySelector('[data-announce="reveal"]');
    const tally = root.querySelector('[data-announce="tally"]');

    text(kicker, announcement.title || KIND_LABELS[kind] || 'Anunț');
    text(line, announcement.line || '');

    if (names) {
      names.innerHTML = '';
      if (kind === 'final') {
        let i = 0;
        for (const id of announcement.winners || []) {
          const wrap = document.createElement('div');
          wrap.className = 'announce-winner';
          wrap.style.setProperty('--i', String(i));
          i += 1;
          const themed = document.createElement('span');
          themed.className = 'announce-name';
          const label = (announcement.winLabels && announcement.winLabels[id]) || {};
          themed.textContent = label.themed || id;
          wrap.appendChild(themed);
          if (label.plain) {
            wrap.appendChild(document.createTextNode(' ('));
            const bold = document.createElement('strong');
            bold.className = 'announce-gloss';
            bold.textContent = label.plain;
            wrap.appendChild(bold);
            wrap.appendChild(document.createTextNode(')'));
          }
          names.appendChild(wrap);
        }
      } else if (kind === 'retarget' && announcement.prevName) {
        const prev = document.createElement('span');
        prev.className = 'announce-prev';
        prev.textContent = announcement.prevName;
        const next = document.createElement('span');
        next.className = 'announce-name';
        next.textContent = (announcement.subjects && announcement.subjects[0] && announcement.subjects[0].name)
          || '';
        names.append(prev, next);
      } else {
        const showCause = kind === 'morning' || kind === 'lynch';
        let i = 0;
        for (const subject of announcement.subjects || []) {
          const wrap = document.createElement('div');
          wrap.className = 'announce-subject';
          wrap.style.setProperty('--i', String(i));
          i += 1;
          const span = document.createElement('span');
          span.className = 'announce-name';
          span.textContent = subject.name || '';
          wrap.appendChild(span);
          if (subject.saved) {
            const saved = document.createElement('div');
            saved.className = 'announce-saved';
            saved.textContent = global.RulesPanel && global.RulesPanel.formatSaved
              ? global.RulesPanel.formatSaved()
              : 'Atacat, dar scos';
            wrap.appendChild(saved);
          } else if (showCause && subject.killedBy && subject.killedBy.length && global.RulesPanel) {
            const cause = document.createElement('div');
            cause.className = 'announce-killed';
            global.RulesPanel.appendKilledBy(cause, subject.killedBy);
            wrap.appendChild(cause);
          }
          if (showCause && !subject.saved && (subject.roleName || subject.role)) {
            const role = document.createElement('div');
            role.className = 'announce-role';
            role.textContent = subject.roleName || subject.role;
            wrap.appendChild(role);
          }
          if (showCause && subject.lastAction && subject.lastAction.text) {
            const last = document.createElement('div');
            last.className = 'announce-last-action';
            last.textContent = subject.lastAction.text;
            wrap.appendChild(last);
          }
          names.appendChild(wrap);
        }
      }
      names.hidden = !names.childElementCount;
    }

    if (reveal) {
      if (kind === 'final') {
        text(reveal, announcement.reasonText || '');
      } else if (kind === 'morning' || kind === 'lynch') {
        text(reveal, '');
      } else {
        const bits = (announcement.subjects || [])
          .filter((s) => s.roleName || s.role)
          .map((s) => `${s.name}: ${s.roleName || s.role}`);
        text(reveal, bits.join(' · '));
      }
    }

    if (tally) {
      tally.innerHTML = '';
      const rows = announcement.tally || [];
      for (const row of rows) {
        const li = document.createElement('li');
        if (row.accused) li.className = 'announce-tally-lead';
        const name = document.createElement('span');
        name.textContent = row.name || '';
        const count = document.createElement('span');
        count.textContent = String(row.count || 0);
        li.append(name, count);
        tally.appendChild(li);
      }
      tally.hidden = !rows.length;
    }

    const sig = signature(announcement, phase);
    if (sig !== lastSig) {
      lastSig = sig;
      replay(root);
    }
  }

  global.AnnounceOverlay = { render, KIND_LABELS };
})(typeof window !== 'undefined' ? window : globalThis);
