'use strict';

(function (global) {
  const KIND_LABELS = {
    accused: 'La bară',
    retarget: 'Schimb de bară',
    lynch: 'Bilanț',
    no_lynch: 'Bilanț',
    morning: 'Dimineața',
    nightfall: 'Se stinge curentul',
  };

  function text(node, value) {
    if (!node) return;
    node.textContent = value || '';
    node.hidden = !value;
  }

  function render(root, announcement, phase) {
    if (!root) return;
    const show = phase === 'announce' && announcement;
    root.hidden = !show;
    if (!show) {
      root.removeAttribute('data-kind');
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
      if (kind === 'retarget' && announcement.prevName) {
        const prev = document.createElement('span');
        prev.className = 'announce-prev';
        prev.textContent = announcement.prevName;
        const next = document.createElement('span');
        next.className = 'announce-name';
        next.textContent = (announcement.subjects && announcement.subjects[0] && announcement.subjects[0].name)
          || '';
        names.append(prev, next);
      } else {
        for (const subject of announcement.subjects || []) {
          const span = document.createElement('span');
          span.className = 'announce-name';
          span.textContent = subject.name || '';
          names.appendChild(span);
        }
      }
      names.hidden = !names.childElementCount;
    }

    if (reveal) {
      const bits = (announcement.subjects || [])
        .filter((s) => s.roleName || s.role)
        .map((s) => `${s.name}: ${s.roleName || s.role}`);
      text(reveal, bits.join(' · '));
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
  }

  global.AnnounceOverlay = { render, KIND_LABELS };
})(typeof window !== 'undefined' ? window : globalThis);
