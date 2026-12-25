// Settings: what can be changed, the screen that changes it, and where it is kept. Keys are translated: the rest of the game only knows the usual ones.
const Options = (() => {
  const SAVE = 'delta-blackout-settings', START = { quality: 'auto', bright: 1, fov: 72, volume: 1, sens: 1, aimSens: 1, invert: false, aimHold: true, crouchHold: false, cross: true, keys: {} }, values = structuredClone(START), pct = v => Math.round(v * 100) + '%';
  const KEYS = [['KeyW', 'Forward'], ['KeyS', 'Back'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['ShiftLeft', 'Run'], ['KeyC', 'Crouch'], ['KeyE', 'Use, free people'], ['KeyR', 'Reload'], ['Digit1', 'Pistol'], ['Digit2', 'Rifle'], ['KeyQ', 'Swap guns'], ['KeyT', 'Torch'], ['KeyN', 'Night vision'], ['KeyF', 'Full screen']];
  const TABS = {
    Picture: [['quality', 'Quality', { auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' }, 'Automatic lowers it when the game runs slowly'], ['bright', 'Brightness', [.6, 1.6, .05, pct]], ['fov', 'Field of view', [60, 100, 1, v => v + '°']]],
    Sound: [['volume', 'Volume', [0, 1, .05, pct]]],
    Mouse: [['sens', 'Mouse speed', [.2, 3, .05, v => v.toFixed(2)]], ['aimSens', 'Speed when aiming', [.2, 2, .05, v => v.toFixed(2)]], ['invert', 'Turn up and down round', { true: 'On', false: 'Off' }]],
    Game: [['aimHold', 'Aim', { true: 'Hold the button', false: 'Press once' }], ['crouchHold', 'Crouch', { true: 'Hold the button', false: 'Press once' }], ['cross', 'Crosshair', { true: 'On', false: 'Off' }]],
    Keys: []
  };
  try { const o = JSON.parse(localStorage.getItem(SAVE)) || {}; for (const k in START) if (k !== 'keys' && typeof o[k] === typeof START[k] && (typeof o[k] !== 'number' || isFinite(o[k]))) values[k] = o[k]; const used = new Set(); if (o.keys && typeof o.keys === 'object') for (const [d] of KEYS) { const c = o.keys[d]; if (typeof c === 'string' && /^\w{1,24}$/.test(c) && c !== 'KeyP' && c !== 'Escape' && !used.has(c)) { used.add(c); values.keys[d] = c; } } if (new Set(KEYS.map(([d]) => values.keys[d] || d)).size < KEYS.length) values.keys = {}; } catch {}
  for (const t in TABS) for (const [k, , how] of TABS[t]) if (Array.isArray(how)) values[k] = Math.min(how[1], Math.max(how[0], values[k])); else if (!Object.hasOwn(how, String(values[k]))) values[k] = START[k];
  let tab = 'Picture', waiting = null, api; const $ = id => document.getElementById(id), save = () => { try { localStorage.setItem(SAVE, JSON.stringify(values)); } catch {} api.onchange?.(); };
  const L = t => Lang.ru ? Lang.word(t) : t, at = d => values.keys[d] || d, name = c => ({ ShiftLeft: 'Shift', ShiftRight: 'Shift R', ControlLeft: 'Ctrl', ControlRight: 'Ctrl R', AltLeft: 'Alt', AltRight: 'Alt R', Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[c] || c.replace(/^Key|^Digit/, '');
  // The usual key that a pressed key stands for; nothing if it was moved elsewhere
  function code(c) { for (const [d] of KEYS) if (at(d) === c) return d; return KEYS.some(([d]) => d === c) ? null : c; }
  const el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
  function draw() {
    $('tabs').replaceChildren(...Object.keys(TABS).map(t => { const b = el('button', { textContent: t, onclick: () => { tab = t; waiting = null; draw(); } }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', t === tab); return b; }));
    const row = (label, hint, ...c) => { const l = el('div', {}, el('b', { textContent: label })); if (hint) l.append(el('small', { textContent: hint })); return el('div', {}, l, el('span', { className: 'v' }, ...c)); }, P = $('panel');
    if (tab === 'Keys') return P.replaceChildren(...KEYS.map(([d, label]) => { const b = el('button', { textContent: waiting === d ? 'Press a key' : name(at(d)), className: waiting === d ? 'wait' : '', onclick: () => { waiting = d; draw(); } }); b.setAttribute('aria-label', L(label)); b.dataset.k = d; return row(label, '', b); }), el('div', {}, el('small', { textContent: 'Esc and P always pause the game.' })));
    P.replaceChildren(...TABS[tab].map(([k, label, how, hint]) => {
      if (Array.isArray(how)) { const [min, max, step, show] = how, out = el('output', { textContent: show(values[k]) }), i = el('input', { type: 'range', min, max, step, value: values[k], oninput: () => { values[k] = +i.value; out.textContent = show(values[k]); save(); } }); i.setAttribute('aria-label', L(label)); return row(label, hint, i, out); }
      const s = el('select', { onchange: () => { values[k] = typeof START[k] === 'boolean' ? s.value === 'true' : s.value; save(); } }, ...Object.entries(how).map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = String(values[k]); s.setAttribute('aria-label', L(label)); return row(label, hint, s);
    }));
  }
  // The next key pressed takes the job. Two jobs that wanted the same key trade places
  addEventListener('keydown', e => {
    if (!waiting) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code !== 'Escape' && e.code !== 'KeyP' && !/^(F\d+|Meta)/.test(e.code)) { const old = at(waiting), other = KEYS.find(([d]) => d !== waiting && at(d) === e.code); if (other) values.keys[other[0]] = old; values.keys[waiting] = e.code; save(); }
    const w = waiting; waiting = null; draw(); $('panel').querySelector(`[data-k=${w}]`)?.focus();
  }, true);
  return api = { values, code, keyName: d => name(at(d)), show: draw, hide() { waiting = null; }, reset() { Object.assign(values, structuredClone(START)); waiting = null; save(); draw(); }, get waiting() { return !!waiting; } };
})();
