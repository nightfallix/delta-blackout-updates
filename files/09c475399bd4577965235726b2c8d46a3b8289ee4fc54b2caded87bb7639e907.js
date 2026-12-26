// Doors: open them quietly, kick them in or blow them, look under them with a camera, and go in together with the squad. The leader's game decides; friends ask it.
const Doors = C => {
  const { scene, cam, T, near3 } = C, said = s => Lang.ru ? Lang.word(s) : s, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = i => document.getElementById(i), clamp = (a, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, a)), W = 1.08, H = 2.3, CELL = 1.25;
  // Which openings have a door: cells of the map, the kind, and whether it is locked
  const PLAN = {
    shop: [[37, 13, 37, 14, 'steel', 1], [18, 8, 18, 9, 'steel'], [21, 11, 22, 11, 'wood'], [33, 11, 34, 11, 'wood']],
    f47: [[12, 28, 13, 28, 'steel'], [40, 28, 41, 28, 'steel', 1], [10, 20, 11, 20, 'wood'], [43, 20, 44, 20, 'wood'], [12, 16, 13, 16, 'steel', 1], [22, 16, 23, 16, 'wood'], [33, 16, 34, 16, 'wood', 1], [41, 16, 42, 16, 'wood'], [17, 8, 17, 9, 'steel'], [29, 9, 29, 10, 'wood'], [38, 12, 38, 13, 'wood']],
  };
  const sets = {}; let list = [], at = null, plan = null, mats = null; const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1), p0 = V(), dir = V();
  const charge = (() => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(.2, .26, .05), new THREE.MeshStandardMaterial({ color: '#4c5136', roughness: .8 })), t = new THREE.Mesh(new THREE.BoxGeometry(.21, .035, .055), new THREE.MeshStandardMaterial({ color: '#17191a', roughness: .5 })), l = new THREE.Mesh(new THREE.SphereGeometry(.012, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .4, .2) })); l.position.set(.06, .09, .03); g.add(s, t, l); g.led = l; return g; })();
  function build(id) {
    if (sets[id]) return sets[id]; mats ||= { wood: Object.assign(Surf.get('wood').clone(), { color: new THREE.Color('#c39a74'), roughness: .5 }), steel: new THREE.MeshStandardMaterial({ color: '#56606a', roughness: .48, metalness: .35 }), metal: new THREE.MeshStandardMaterial({ color: '#a9b0b4', roughness: .28, metalness: .9 }), frame: new THREE.MeshStandardMaterial({ color: '#22272b', roughness: .45, metalness: .5 }) };
    const g = new THREE.Group(), all = PLAN[id].map(([a, b, c, d, kind, lock], i) => { const up = d > b && a === c; return { i, up, kind, lock0: !!lock, x: up ? (a + .5) * CELL : (a + c + 1) * CELL / 2, z: up ? (b + d + 1) * CELL / 2 : (b + .5) * CELL, half: ((up ? d - b : c - a) + 1) * CELL / 2 + .25 }; });
    // One leaf from its hinge at 0 to W, with panels pressed into it; the metal parts are drawn apart
    const box = (w, h, d, x, y, z) => World.boxGeo(w, h, d).translate(x, y, z), leaf = THREE.mergeGeometries([box(W - .015, H - .02, .042, W / 2, H / 2, 0), ...[[.62, 1.6], [.6, .52]].flatMap(([h, y]) => [-1, 1].flatMap(s => [box(W - .34, .02, .012, W / 2, y + h / 2, s * .025), box(W - .34, .02, .012, W / 2, y - h / 2, s * .025), box(.02, h, .012, .18, y, s * .025), box(.02, h, .012, W - .18, y, s * .025)]))]),
      metal = THREE.mergeGeometries([-1, 1].flatMap(s => [box(.13, .018, .018, W - .13, 1.03, s * .062), box(.02, .02, .05, W - .075, 1.03, s * .04), box(.045, .16, .008, W - .075, 1.0, s * .026), box(W - .08, .17, .004, W / 2, .12, s * .024)]).concat([.3, 1.15, 2].map(y => box(.03, .11, .06, .008, y, 0))));
    const kinds = {}; for (const k of ['wood', 'steel']) { const l = all.filter(d => d.kind === k); if (!l.length) continue; const m = kinds[k] = new THREE.InstancedMesh(leaf, mats[k], l.length * 2); l.forEach((d, i) => { d.mesh = m; d.n = i * 2; }); g.add(m); } const iron = new THREE.InstancedMesh(metal, mats.metal, all.length * 2); g.add(iron); all.forEach((d, i) => { d.iron = iron; d.m = i * 2; });
    const st = []; for (const d of all) { const put = (w, h, t, a, y, n) => { const b = World.boxGeo(d.up ? t : w, h, d.up ? w : t); b.translate(d.x + (d.up ? n : a), y, d.z + (d.up ? a : n)); st.push(b); }, pw = d.half - W; for (const s of [-1, 1]) { put(pw, 2.4, .1, s * (W + pw / 2), 1.2, 0); put(.05, 2.4, .16, s * (W + .025), 1.2, 0); } put(W * 2, .1, .16, 0, 2.35, 0); }
    const frame = new THREE.Mesh(THREE.mergeGeometries(st), mats.frame); g.add(frame); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = o === frame; } }); scene.add(g); return sets[id] = { g, all };
  }
  // Both leaves where they are now
  function lay(d) {
    for (const s of [0, 1]) { const f = 1.72 * d.k * d.dir, a = s ? 1 : -1; let y = d.up ? s ? Math.PI / 2 - f : -Math.PI / 2 + f : s ? Math.PI + f : -f;
      if (d.s === 2) { const k = Math.min(1, d.k), n = d.dir * (.5 + k * (1.5 + s * .9)), l = a * W * (1 - k * .25); e.set(-Math.PI / 2 * k, y + a * k * .5, 0, 'YXZ'); q.setFromEuler(e); p0.set(d.x + (d.up ? n : l), .03 + Math.sin(k * Math.PI) * .5, d.z + (d.up ? l : n)); }
      else { q.setFromEuler(e.set(0, y, 0, 'YXZ')); p0.set(d.x + (d.up ? 0 : a * W), .01, d.z + (d.up ? a * W : 0)); }
      mx.compose(p0, q, one); d.mesh.setMatrixAt(d.n + s, mx); d.iron.setMatrixAt(d.m + s, mx); }
    d.mesh.instanceMatrix.needsUpdate = d.iron.instanceMatrix.needsUpdate = true;
  }
  const wallOf = d => d.wall ||= { x0: d.x - (d.up ? .05 : W), x1: d.x + (d.up ? .05 : W), z0: d.z - (d.up ? W : .05), z1: d.z + (d.up ? W : .05), y0: 0, y1: 2.4, door: d }, unblock = d => { const i = World.solids.indexOf(wallOf(d)); if (i >= 0) World.solids.splice(i, 1); };
  // A new operation: every door shut again
  function start(id) { off(); for (const k in sets) sets[k].g.visible = false; at = id; plan = null; charge.removeFromParent(); C.mark('door', '', null); list = PLAN[id] ? build(id).all : []; if (!list.length) return; sets[id].g.visible = true; for (const d of list) { d.s = 0; d.k = 0; d.v = 0; d.dir = 1; d.lock = d.lock0; d.hits = 0; d.set = 0; d.how = 0; lay(d); World.solids.push(wallOf(d)); for (const s of [-1, 1]) { const a = d.up ? d.z : d.x, lo = Math.min(a + s * W, a + s * d.half), hi = Math.max(a + s * W, a + s * d.half); World.solids.push(d.up ? { x0: d.x - .05, x1: d.x + .05, z0: lo, z1: hi, y0: 0, y1: 2.4 } : { x0: lo, x1: hi, z0: d.z - .05, z1: d.z + .05, y0: 0, y1: 2.4 }); } } }
  function show(on) { if (sets[at]) sets[at].g.visible = on; if (!on) { off(); charge.removeFromParent(); C.mark('door', '', null); } }
  const across = (d, p) => d.up ? p.x - d.x : p.z - d.z, along = (d, p) => d.up ? p.z - d.z : p.x - d.x, mid = (d, y = 1.2) => V(d.x, y, d.z), side = (d, p) => across(d, p) >= 0 ? 1 : -1;
  // What everybody sees and hears. how: 1 quietly, 2 kicked in, 3 blown
  function swing(d, how, to) {
    if (d.s) return; d.s = how === 3 ? 2 : 1; d.how = how; d.dir = to; d.lock = false; d.v = how === 1 ? 1.5 : how === 2 ? 8 : 3.4; unblock(d); const p = mid(d); if (d.set) { d.set = 0; charge.removeFromParent(); } if (plan?.d === d && plan.t === null) plan.open = true;
    if (how === 3) C.breach(p, to); else C.hear(how === 1 ? 'door' : 'kick', p, how === 1 ? .7 : 1.1); if (how === 2) for (let i = 0; i < 5; i++) C.puff(p.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5)), '#b7a996', .07, .7, V(d.up ? to : 0, .3, d.up ? 0 : to), 3, .3);
  }
  // The leader: somebody does something to a door. to: the way it swings
  function act(d, what, to, who = null) {
    if (!d || d.s) return false; if (what === 'set') { if (!d.set) place(d, -to); return true; } if (what === 'kick' && d.lock && ++d.hits < 2) { C.hear('kick', mid(d), .8); C.noise(mid(d), 9); return false; } if (what === 'blow' && !d.set) return false;
    const how = what === 'blow' ? 3 : what === 'kick' || what === 'bash' ? 2 : 1; swing(d, how, to); const foe = what === 'bash' || what === 'ai'; if (foe) return true; const p = mid(d);
    for (const z of C.foes) { if (z.dead || z.yield) continue; const l = Math.hypot(z.p.x - d.x, z.p.z - d.z), far = across(d, z.p) * to > 0, sees = l < 9 && World.sees(V(z.p.x, 1.5, z.p.z), p);
      if (how === 1) { if (!z.alert && sees && l < 8 && Math.cos(z.a - Math.atan2(d.x - z.p.x, d.z - z.p.z)) > .5) { z.goal = { x: d.x, z: d.z }; z.sus = Math.max(z.sus, .55); z.pathT = 0; } }
      else if (how === 2) { if (far && l < 1.9) C.stun(z, 1.6); else if (sees && !z.alert) { C.wake(z, who ? who.p : p); z.rest = .75; } }
      else if (far && l < 2.2) C.damage(z, 150, V(d.up ? to : 0, .2, d.up ? 0 : to), who || C.me); else if (sees && far) C.stun(z, 3.6 - l * .2); }
    C.noise(p, how === 1 ? 2 : how === 2 ? 14 : 45); return true;
  }
  function place(d, s) { d.set = s; charge.position.set(d.x + (d.up ? s * .05 : .12), 1.05, d.z + (d.up ? .12 : s * .05)); charge.rotation.y = d.up ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI; scene.add(charge); C.hear('reload', mid(d), .6); for (const q of list) if (q !== d) q.set = 0; }
  const ask = (d, what) => { const to = -side(d, C.me.p); if (Net.guest) Net.send({ t: 'door', i: d.i, h: what }); else act(d, what, to, C.me); };
  // The shut door in front of you
  function front(reach = 1.55) { const me = C.me; let best = null, bd = reach; dir.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); for (const d of list) { if (d.s) continue; const a = Math.abs(across(d, me.p)), l = Math.abs(along(d, me.p)); if (a > bd || l > W + .25) continue; if ((d.up ? dir.x : dir.z) * -side(d, me.p) < .45) continue; bd = a; best = d; } return best; }
  // Standing at a door: what you can do. True: there is one
  function here(dt) {
    const me = C.me, d = front(); $('um').textContent = ''; if (!d) return false; const k = C.keyName; $('use').hidden = false; C.useText(d.lock ? 'Locked. Hold E to pick the lock' : 'Hold E to open quietly'); $('um').textContent = `${k('KeyV')} ${said('Kick in')}   ${k('KeyY')} ${said(d.set ? 'Blow up' : 'Charge')}${d.set ? '' : ' ' + me.kit.charge}   ${k('KeyU')} ${said('Camera')}   ${k('Digit5')} ${said('Go in together')}`;
    me.use = C.keys.has('KeyE') ? me.use + dt / (d.lock ? 2.8 : .55) : 0; $('use').lastElementChild.style.width = me.use * 100 + '%'; if (me.use >= 1) { me.use = 0; ask(d, 'open'); } return true;
  }
  function kick() { const d = front(1.3), me = C.me; if (!d || me.down || me.hitCool > 0 || me.swap > 0 || me.heal > 0) return false; me.hitCool = .7; me.punch = .7; me.kickX += .03; ask(d, 'kick'); return true; }
  // The charge: once to put it on the door, again to set it off
  function bomb() { const me = C.me, on = list.find(d => d.set && !d.s); if (me.down) return; if (on) return ask(on, 'blow'); const d = front(); if (!d) return C.say('Stand at a closed door', '', 1.6); if (me.kit.charge < 1) { Sfx.play('empty', {}); return C.say('No charges left', '', 1.6); } me.kit.charge--; me.next = me.gun; me.swap = .55; if (Net.guest) place(d, side(d, me.p)); ask(d, 'set'); C.say('The charge is on the door', 'Step back and press the key again.', 3); }

  // ---------- The camera under the door ----------
  function peep() { const me = C.me; if (me.peep) return off(); if (me.down || me.swap > 0 || me.heal > 0) return; const d = front(); if (!d) return C.say('Stand at a closed door', '', 1.6); me.peep = { d, s: -side(d, me.p), yaw: 0, pitch: .12, t: 0 }; me.stand = V(me.p.x, 1.1, me.p.z); me.vel.set(0, 0, 0); C.mouse.fire = C.mouse.aim = false; document.body.classList.add('peep'); C.showGun(); Sfx.play('click', { vol: .6 }); }
  function off() { const me = C.me; if (!me?.peep) return; me.peep = null; document.body.classList.remove('peep'); C.showGun(); C.mouse.fire = C.mouse.fresh = C.mouse.aim = false; }
  // True: you are looking through it
  function look(dt) {
    const me = C.me, o = me.peep; if (!o) return false; const K = C.keys; o.t += dt; if (o.d.s || me.last < .1 && o.t > .2 || o.t > .3 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyV'].some(k => K.has(k))) { off(); return false; }
    const L = C.look; o.yaw = clamp(o.yaw - L.x * .0022 * C.opt.sens, -1.15, 1.15); o.pitch = clamp(o.pitch - L.y * (C.opt.invert ? -1 : 1) * .0022 * C.opt.sens, -.1, .75); L.x = L.y = 0; const d = o.d, base = d.up ? o.s > 0 ? -Math.PI / 2 : Math.PI / 2 : o.s > 0 ? Math.PI : 0;
    cam.position.set(d.x + (d.up ? o.s * .2 : 0), .075, d.z + (d.up ? 0 : o.s * .2)); cam.rotation.set(o.pitch, base + o.yaw, 0); if (cam.fov !== 96) { cam.fov = 96; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    if ((o.see = (o.see || 0) - dt) <= 0) { o.see = .25; cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); let n = 0; for (const z of C.foes) { if (z.dead || z.yield || across(d, z.p) * o.s < 0 || z.p.distanceTo(cam.position) > 22) continue; p0.set(z.p.x, 1, z.p.z).project(cam); if (p0.z < 1 && Math.abs(p0.x) < .9 && Math.abs(p0.y) < 1 && World.sees(cam.position, V(z.p.x, 1, z.p.z))) { z.spot = 10; n++; } } $('peepn').textContent = `${said('Gunmen seen')}: ${n}`; } return true;
  }

  // ---------- In together ----------
  // First press: everybody to the door. Second press: in
  function together() {
    const me = C.me; if (me.down) return; if (plan && plan.t === null && !plan.d.s) return go(plan.d.i); dir.set(0, 0, -1).applyQuaternion(cam.quaternion); const r = World.ray(cam.position, dir, 18); let d = r.hit?.door || front(3); if (!d) { let bd = 5; for (const q of list) if (!q.s) { const l = Math.hypot(q.x - me.p.x, q.z - me.p.z); if (l < bd && World.sees(cam.position, mid(q).add(V(d?.up ? 0 : 0, 0, 0)).lerp(cam.position, .12))) { bd = l; d = q; } } } if (!d) return C.say('Look at a closed door', '', 1.6);
    const s = side(d, me.p); if (Net.guest) Net.send({ t: 'stack', i: d.i, s, g: 0 }); else { gather(d, s, me.p); if (Net.on) Net.send({ t: 'stack', i: d.i, s, g: 0 }); }
  }
  function gather(d, s) { plan = { d, s, t: null, live: 45 }; Sfx.play('radio', { vol: .5 }); C.mark('door', 'Go in together', mid(d, 1.5), '#ffcf6b'); C.say('Everyone to the door', `${C.keyName('Digit5')}: ${said('go in')}`, 2.6); if (!Net.guest) C.stack(d, s, W); }
  function go(i) { if (Net.guest) return Net.send({ t: 'stack', i, s: plan?.s || 1, g: 1 }); if (Net.on) Net.send({ t: 'stack', i, s: plan?.s || 1, g: 1 }); count(); }
  function count() { if (!plan || plan.t !== null) return; plan.t = Net.on ? 3 : .9; plan.live = 9; C.say(Net.on ? 'On three' : 'Ready', '', 1); }
  function run(dt) {
    if (!plan) return; const d = plan.d; if (plan.t === null) { if (plan.open || (plan.live -= dt) <= 0) { if (plan.open) { plan.t = 0; plan.live = 9; } else { plan = null; return C.mark('door', '', null); } } else return; }
    if (plan.t > 0) { const was = Math.ceil(plan.t); plan.t -= dt; if (Net.on && Math.ceil(plan.t) !== was || plan.t <= 0) Sfx.play('click', { vol: 1 }); if (plan.t > 0) { if (Math.ceil(plan.t) !== was) C.say(String(Math.ceil(plan.t)), '', .8); return; } }
    if (!plan.done) { plan.done = true; C.say('Go!', '', 1.2); C.mark('door', '', null); if (!Net.guest) { if (!d.s) { if (d.set) act(d, 'blow', -plan.s, C.me); else if (C.enter(d, plan.s, W, plan.open)) { d.lock = false; act(d, 'kick', -plan.s, C.me); } } else C.enter(d, plan.s, W, true); } }
    if ((plan.live -= dt) <= 0) plan = null;
  }

  // ---------- Everybody else ----------
  // Somebody walks along a path: is there a shut door in the way, and may he open it? False: he waits
  function pass(z, to, who) {
    for (const d of list) { if (d.s) continue; const a = across(d, z.p); if (Math.abs(a) > 1.35 || Math.abs(along(d, z.p)) > W + .6) continue; const b = across(d, to); if (a * b > 0 && Math.abs(b) > .05) continue; if (who === 'bot') { if (across(d, C.me.p) * a > 0 && !(z.breach > 0)) return false; act(d, 'open', a > 0 ? -1 : 1, z); return true; } act(d, who === 'foe' && z.alert ? 'bash' : 'ai', a > 0 ? -1 : 1); } return true;
  }
  function update(dt) {
    if (!list.length) return; for (const d of list) if (d.s && d.k < 1) { d.k = Math.min(1, d.k + dt * d.v * (d.how === 1 ? 1 - d.k * .6 : 1)); lay(d); } if (charge.parent) charge.led.visible = performance.now() % 700 < 350; run(dt);
  }
  // Friends: the leader hears wishes, the others see results
  function heard(m, from, mate) {
    if (m.t === 'door') { const d = list[m.i | 0]; if (Net.host && d && mate && (m.h === 'blow' || Math.hypot(mate.p.x - d.x, mate.p.z - d.z) < 4) && ['open', 'kick', 'set', 'blow'].includes(m.h)) act(d, m.h, m.h === 'blow' ? -d.set || 1 : -side(d, mate.p), mate); return true; }
    if (m.t === 'stack') { const d = list[m.i | 0]; if (!d) return true; const s = m.s > 0 ? 1 : -1; if (Net.host) Net.send({ t: 'stack', i: d.i, s, g: m.g ? 1 : 0 }); if (m.g) { if (!plan) gather(d, s); count(); } else gather(d, s); return true; } return false;
  }
  const pack = () => list.map(d => d.s | (d.dir > 0 ? 4 : 0) | (d.set ? d.set > 0 ? 8 : 24 : 0) | d.how << 5);
  function sync(a, late) { if (!Array.isArray(a)) return; list.forEach((d, i) => { const n = a[i] | 0; if (!d.s && n & 3) { const how = clamp(n >> 5 & 3, 1, 3); if (late) { d.s = n & 3; d.dir = n & 4 ? 1 : -1; d.k = 1; d.how = how; unblock(d); lay(d); } else swing(d, how, n & 4 ? 1 : -1); } else if (!d.s && n & 8 && !d.set) place(d, n & 16 ? -1 : 1); }); }
  return { start, show, here, kick, bomb, peep, off, look, together, pass, update, heard, pack, sync, act, get list() { return list; }, get plan() { return plan; }, front };
};
for (const [en, ru] of [['Hold E to open quietly', 'Держи E, чтобы открыть тихо'], ['Locked. Hold E to pick the lock', 'Заперто. Держи E, чтобы вскрыть замок'], ['Kick in', 'Выбить'], ['Blow up', 'Взорвать'], ['Charge', 'Заряд'], ['Camera', 'Камера'], ['Go in together', 'Заходим вместе'], ['Stand at a closed door', 'Встань у закрытой двери'], ['No charges left', 'Заряды кончились'], ['The charge is on the door', 'Заряд на двери'], ['Step back and press the key again.', 'Отойди и нажми клавишу ещё раз.'], ['Gunmen seen', 'Видно боевиков'], ['Look at a closed door', 'Посмотри на закрытую дверь'], ['Everyone to the door', 'Все к двери'], ['go in', 'входим'], ['On three', 'На счёт три'], ['Ready', 'Готовы'], ['Go!', 'Пошли!'], ['Camera under the door', 'Камера под дверью'], ['Door: charge', 'Дверь: заряд'], ['Door: camera', 'Дверь: камера'], ['Squad: go in together', 'Отряд: заходим вместе'], ['Move to stop looking', 'Шагни, чтобы убрать камеру']]) T(en, ru);
