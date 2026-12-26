// How gunmen fight once they know about you: they run to cover, rise to shoot, creep round your side, spread their fire over the squad, and now and then take a hostage as a shield. Only the leader's game thinks.
const Brain = C => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), CELL = 1.25, GW = 55, GH = 40, e0 = V(), e1 = V();
  // aim: seconds before the first shot, w: how wide they shoot, flank and grab: how often they try it
  const HARD = { easy: { aim: .85, w: 1.15, flank: .12, grab: .12, wait: 1.35 }, normal: { aim: .6, w: .9, flank: .28, grab: .3, wait: 1 }, hard: { aim: .44, w: .72, flank: .36, grab: .4, wait: .8 }, real: { aim: .42, w: .68, flank: .42, grab: .5, wait: .7 } }, FEW = { ...HARD.real, aim: .28, w: .5, flank: .5 }, level = () => C.opt.level === 'real' && World.at !== 'f47' ? FEW : HARD[C.opt.level] || HARD.normal; // where there are few of them, each one is better
  const all = () => [C.me, ...C.mates.values()].filter(m => m.eye && !m.down && !C.riding(m)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), team = z => C.foes.filter(q => q !== z && !q.dead && !q.yield);
  // Where they last saw each of the squad; they shout it to each other
  let known = new Map(), grabs = 0; const reset = () => { known = new Map(); grabs = 0; };
  const spotted = T => known.set(T, { x: T.p.x, z: T.p.z, t: C.time() }), fresh = () => { let best = null; const now = C.time(); for (const [T, k] of known) if (!T.down && !T.gone && now - k.t < 9 && (!best || k.t > best.t)) best = k; return best; };
  // A place that hides a crouching man from k, with a spot right beside it or above it to shoot from
  const mid = n => ({ x: (n % GW + .5) * CELL, z: ((n / GW | 0) + .5) * CELL }), hid = (k, p, y) => !World.sees(e0.set(k.x, 1.5, k.z), e1.set(p.x, y, p.z));
  function cover(z, k, near = null) {
    const ci = z.p.x / CELL | 0, cj = z.p.z / CELL | 0, l = [], others = team(z); for (let j = Math.max(1, cj - 7); j <= Math.min(GH - 2, cj + 7); j++) for (let i = Math.max(1, ci - 7); i <= Math.min(GW - 2, ci + 7); i++) { const n = j * GW + i; if (World.gridSolid[n]) continue; const p = mid(n), a = far(p, z.p), b = far(p, k); if (b < 4.5 || b > 24 || near && far(p, near) > 6.5) continue; let s = a + Math.abs(b - 11) * .35 + Math.random() * 1.6; if (others.some(q => q.spot2 && far(q.spot2, p) < 1.5 || far(q.p, p) < 1)) s += 60; l.push([s, p]); }
    l.sort((a, b) => a[0] - b[0]); let tests = 0; for (const [s, p] of l) { if (s > 40 || ++tests > 34) break; if (!hid(k, p, .95)) continue; let peek = hid(k, p, 1.55) ? null : { x: p.x, z: p.z }; if (!peek) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = { x: p.x + x * CELL * .85, z: p.z + y * CELL * .85 }, n = (q.z / CELL | 0) * GW + (q.x / CELL | 0); if (World.gridSolid[n] || hid(k, q, 1.5)) continue; peek = q; break; } if (!peek) continue; const way = World.path(z.p, p); if (far(z.p, p) > 1.2 && (!way.length || way.length * CELL > far(z.p, p) * 1.9 + 4)) continue; return { x: p.x, z: p.z, peek }; } return null;
  }
  // A way round: a place that sees k from another side, reached as unseen as possible
  function round(z, k) {
    const a0 = Math.atan2(z.p.x - k.x, z.p.z - k.z); let best = null, bs = 1e9; for (let i = 0; i < 26 && (!best || i < 14); i++) { const a = a0 + (Math.random() < .5 ? -1 : 1) * rnd(1, 2.7), r = rnd(4.5, 11), p = { x: k.x + Math.sin(a) * r, z: k.z + Math.cos(a) * r }, n = (p.z / CELL | 0) * GW + (p.x / CELL | 0); if (n < 0 || n >= GW * GH || World.gridSolid[n] || hid(k, p, 1.5)) continue; const way = World.path(z.p, p); if (way.length < 3 || way.length > 38) continue; let open = 0; for (let j = 0; j < way.length - 2; j += 3) if (!hid(k, way[j], 1.4)) open++; const s = way.length * .4 + open * 6; if (s < bs) { bs = s; best = { x: p.x, z: p.z, peek: { x: p.x, z: p.z }, open: true }; } } return best;
  }
  function set(z, st, t) { z.st = st; z.stT = t; }
  // Somebody new to the fight picks his part
  function plan(z, k) {
    const L = level(), held = C.civs.find(c => c.state === 'held' && !c.by && far(c.p, z.p) < 6), mates = team(z).filter(q => q.alert), flankers = mates.filter(q => q.role === 'flank').length; z.role ||= held && Math.random() < .55 ? 'guard' : 'line'; z.tries = 0;
    if (z.role !== 'guard' && mates.length && flankers < 1 + mates.length / 4 && Math.random() < L.flank) { const p = round(z, k); if (p) { z.role = 'flank'; z.spot2 = p; return set(z, 'run', 9); } } if (z.role === 'flank') z.role = 'line';
    z.spot2 = cover(z, k, z.role === 'guard' && held ? held.p : null); z.spot2 ? set(z, 'run', 6) : set(z, 'stand', rnd(1.2, 2));
  }
  const loose = z => { if (z.grab) { z.grab.by = null; z.grab = null; } };
  // Takes the nearest hostage and stands behind him
  function shield(z, T, sees, at, off, from, d, dt) {
    const c = z.grab; if (c.state !== 'held' || c.by && c.by !== z) { z.grab = null; return false; }
    if (!c.by) { if (C.go(z, c.p, 3.9, dt) || far(z.p, c.p) < .95) { c.by = z; z.aimT = -.5; C.S.shield = true; C.sayAll('He took a hostage as a shield', 'Go round him, or use a flashbang.'); C.hear('deny', z.p, 1); } else { z.low = 0; if ((z.grabT -= dt) < 0) { z.grab = null; } return true; } }
    z.low = 0; z.want = at; if (d < 6 && sees) { const s = 1.1 * dt; z.p.x -= Math.sin(z.a) * s; z.p.z -= Math.cos(z.a) * s; z.sp = .9; } const fx = Math.sin(z.a), fz = Math.cos(z.a); c.p.x += (z.p.x + fx * .44 - fz * .17 - c.p.x) * Math.min(1, dt * 9); c.p.z += (z.p.z + fz * .44 + fx * .17 - c.p.z) * Math.min(1, dt * 9); c.a = z.a; c.body.root.rotation.y = z.a;
    if (z.burst > 0) { if (z.cool <= 0) { C.fireAt(z, from, d, T, 1.35); z.cool = .15; z.burst--; } } else if (sees && off < .3) { z.aimT += dt; if (z.aimT > 1.15) { z.burst = 2; z.aimT = 0; } } return true;
  }
  // Every step of a gunman who is in the fight. sees: he sees his target T now
  function fight(z, T, sees, d, at, off, from, dt) {
    const L = level(); if (sees) { z.seen = { x: T.p.x, z: T.p.z }; z.lost = 0; spotted(T); } else { z.lost += dt; C.lob(z); } const k = sees ? z.seen : fresh() || z.seen; z.fear = Math.max(0, (z.fear || 0) - dt); z.low ??= 0; z.hop = (z.hop || 0) - dt;
    if (z.grab && shield(z, T, sees, at, off, from, d, dt)) return;
    if (!z.asked2 && sees && d < 15 && z.stT !== undefined) { z.asked2 = true; const c = C.civs.find(c => c.state === 'held' && !c.by && far(c.p, z.p) < 5); if (c && grabs < 2 && Math.random() < L.grab && !C.foes.some(q => q.grab)) { grabs++; z.grab = c; z.grabT = 4; return; } }
    if (z.lost > 15 && !fresh()) { z.alert = false; z.sus = .5; z.goal = { ...z.seen }; z.wait = 0; z.st = null; z.spot2 = null; z.low = 0; return; }
    if (z.rest > 0) { z.rest -= dt; if (sees) z.want = at; return; } // the first moment: he has only just understood
    if (!z.st) plan(z, k); z.stT -= dt; const face = Math.atan2(k.x - z.p.x, k.z - z.p.z), shoot = wide => { z.want = at; if (z.burst > 0) { if (z.cool <= 0) { C.fireAt(z, from, d, T, L.w * wide); z.cool = .1; if (--z.burst <= 0) { z.aimT = -rnd(.25, .5); z.shots = (z.shots || 0) + 1; return true; } } } else if (sees && off < .28) { z.aimT += dt; if (z.aimT > L.aim * (d < 6 ? .6 : 1)) { z.burst = z.body.side ? 3 : 3 + (Math.random() * 3 | 0); z.aimT = 0; } } return false; };
    // Run to the place; from close by he shoots on the way
    if (z.st === 'run') { z.low = z.spot2.open && !sees && far(z.p, k) < 14 ? .25 : 0; const there = C.go(z, z.spot2, z.role === 'flank' ? 3.3 : 4.1, dt); if (sees && d < (z.role === 'flank' ? 16 : 9)) shoot(1.7); if (there) { z.spot2.open ? set(z, 'stand', rnd(2, 3.4)) : set(z, 'hide', rnd(.25, .7) * L.wait); } else if (z.stT < 0 || z.spot2.open && sees && d < 8) set(z, 'stand', 1.4); return; }
    // Behind cover, down low
    if (z.st === 'hide') { z.low = 1; z.want = face; z.aimT = 0; step(z, z.spot2, dt); if (sees && z.hop <= 0) { z.hop = 1.6; z.low = 0; shoot(1); z.spot2 = cover(z, k); return z.spot2 ? set(z, 'run', 5) : set(z, 'stand', 1.6); } if (z.stT < 0) set(z, 'peek', rnd(2.2, 3.4)); return; }
    // Up, or a step to the side, and shoot
    if (z.st === 'peek') { step(z, z.spot2.peek, dt); z.low = 0; z.want = face; const done = sees ? shoot(1) : false; if (sees) z.tries = 0; if (z.fear > .5 && z.burst <= 0 || done && Math.random() < .7) return back(z); if (z.stT < 0) { if (!sees && ++z.tries > 1) { z.tries = 0; return hunt(z, k); } back(z); } return; }
    // In the open: fight on, sideways
    if (z.st === 'stand') { z.low = z.role === 'flank' ? 1 : 0; const done = sees && shoot(1); if (!sees) z.want = face; if (sees && z.burst <= 0 && !z.low) { z.side ||= 1; const s = z.side * 1.5 * dt; z.p.x += Math.cos(at) * s; z.p.z -= Math.sin(at) * s; z.sp = 1.4; } if (done) z.side = Math.random() < .5 ? 1 : -1; if (z.stT < 0) { z.spot2 = z.role === 'flank' && Math.random() < .5 ? null : cover(z, k); z.spot2 ? set(z, 'run', 6) : sees ? set(z, 'stand', 1.5) : hunt(z, k); } return; }
    // Slowly to where you were last seen, gun up
    if (z.st === 'hunt') { z.low = 0; if (sees) { set(z, 'stand', rnd(.7, 1.5)); z.aimT = L.aim * .4; return; } if (C.go(z, z.seen, 2.4, dt)) { z.want = z.a + Math.sin(z.lost * 2) * .6; if (z.stT < 0) { z.st = null; } } else if (z.stT < -8) z.st = null; }
  }
  const step = (z, p, dt) => { const x = p.x - z.p.x, y = p.z - z.p.z, l = Math.hypot(x, y); if (l < .2 || l > 3) return; const s = Math.min(l, 2.3 * dt); z.p.x += x / l * s; z.p.z += y / l * s; z.sp = 1.8; };
  function back(z) { z.burst = 0; set(z, 'hide', rnd(.5, 1.5) * level().wait * (z.hp < 40 ? 1.7 : 1)); }
  // Two at most go looking, the others keep watch from where they are
  function hunt(z, k) { z.seen = { x: k.x, z: k.z }; if (z.role !== 'guard' && team(z).filter(q => q.alert && q.st === 'hunt').length < 2) return set(z, 'hunt', 5); z.spot2 && !z.spot2.open ? set(z, 'peek', rnd(3, 5)) : set(z, 'stand', 3); }
  // A shot went past: heads down
  function near(o, dir, len) { for (const z of C.foes) { if (z.dead || !z.alert) continue; const x = z.p.x - o.x, y = z.p.z - o.z, h = Math.hypot(dir.x, dir.z) || 1, k = (x * dir.x + y * dir.z) / h; if (k > 0 && k < len + 1.5 && Math.abs(x * dir.z - y * dir.x) / h < .9) z.fear = Math.min(1.2, (z.fear || 0) + .45); } }
  // How much a gunman minds this one of the squad: spreads their fire
  const crowd = (z, m) => { let n = 0; for (const q of C.foes) if (q !== z && !q.dead && q.alert && q.T === m) n++; return n * 3.2; };
  return { fight, reset, near, crowd, loose, level, cover, round };
};
for (const [en, ru] of [['He took a hostage as a shield', 'Он прикрылся заложником'], ['Go round him, or use a flashbang.', 'Обойди его или брось световую.']]) T(en, ru);
