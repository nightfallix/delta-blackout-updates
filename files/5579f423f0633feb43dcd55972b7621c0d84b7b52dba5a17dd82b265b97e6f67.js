// The spoken lines: recorded files, one per line and language, listed in assets/voice/voice.json. Without them the game stays with text.
const Voice = (() => {
  const DIR = 'assets/voice/', sounds = {}; let list = null, ctx = null, out = null, now = null, turn = 0; const ready = fetch(DIR + 'voice.json').then(r => r.ok ? r.json() : null).then(j => { list = j; }).catch(() => {});
  const entry = k => { const l = list?.[Lang.ru ? 'ru' : 'en']; return l && Object.hasOwn(l, k) ? l[k] : null; }, level = () => Options.values.volume * Options.values.voice;
  const get = f => sounds[f] ||= fetch(DIR + f).then(r => { if (!r.ok) throw Error(f); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => { delete sounds[f]; return null; });
  function stop() { turn++; if (now) { try { now.stop(); } catch {} now.disconnect(); now = null; } }
  // Says a line and tells how many seconds it takes; 0 when there is nothing to hear
  function say(k, wait = .25) {
    stop(); const e = entry(k); if (!e || Options.values.radio !== 'full' || level() <= 0) return 0; try { ctx ||= new AudioContext(); } catch { return 0; } if (!out) { out = ctx.createGain(); out.connect(ctx.destination); } out.gain.value = level(); const mine = turn;
    get(e.f).then(b => { if (!b || mine !== turn) return; const s = now = ctx.createBufferSource(); s.buffer = b; s.connect(out); s.onended = () => { if (now === s) { s.disconnect(); now = null; } }; s.start(ctx.currentTime + wait); }); return e.s + wait;
  }
  function hold(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
  return { say, stop, hold, ready, level() { if (out) out.gain.value = level(); }, get on() { return !!now; }, has: k => !!entry(k) };
})();
