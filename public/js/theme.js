'use strict';

(function (global) {
  const KEY = 'theme';
  const DEFAULT = 'dark';
  const LABELS = {
    dark: 'Temă: Întunecat',
    normal: 'Temă: Luminos',
  };

  function normalize(value) {
    return value === 'normal' ? 'normal' : DEFAULT;
  }

  function store(storage) {
    if (storage) return storage;
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      return null;
    }
  }

  function load(storage) {
    try {
      const mem = store(storage);
      return normalize(mem && mem.getItem(KEY));
    } catch {
      return DEFAULT;
    }
  }

  function save(value, storage) {
    const theme = normalize(value);
    try {
      const mem = store(storage);
      if (mem) mem.setItem(KEY, theme);
    } catch {
      /* ignore quota / private mode */
    }
    return theme;
  }

  function apply(theme, root) {
    const next = normalize(theme);
    const el = root || (typeof document !== 'undefined' ? document.documentElement : null);
    if (el && el.setAttribute) el.setAttribute('data-theme', next);
    return next;
  }

  function toggle(storage, root) {
    const next = load(storage) === 'dark' ? 'normal' : 'dark';
    save(next, storage);
    apply(next, root);
    return next;
  }

  function label(theme) {
    return LABELS[normalize(theme)];
  }

  function refreshButtons(buttons) {
    const theme = apply(load());
    for (const btn of buttons) {
      btn.textContent = label(theme);
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    return theme;
  }

  function bindToggles(selector) {
    const buttons = typeof document === 'undefined'
      ? []
      : Array.from(document.querySelectorAll(selector));
    const refresh = () => refreshButtons(buttons);
    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        toggle();
        refresh();
      });
    }
    refresh();
    return refresh;
  }

  const Theme = {
    KEY,
    DEFAULT,
    LABELS,
    normalize,
    load,
    save,
    apply,
    toggle,
    label,
    bindToggles,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Theme;
  } else {
    global.Theme = Theme;
  }
})(typeof window !== 'undefined' ? window : globalThis);
