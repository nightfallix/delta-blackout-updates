// What the squad can do beyond shooting: grenades, takedowns, first aid, arrests, a drone, soldiers who follow orders, weather and the mark at the end.
// mission.js hands over what it owns (C) and calls the parts it needs. The leader's computer decides what a grenade does to guards and hostages; everybody works out their own wounds.
const Tactics = C => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a), $ = id => document.getElementById(id), T = s => Lang.ru ? Lang.word(s) : s;
  const { scene, cam, opt, mates, puff, tracer, flash } = C, a = V(), b = V(), dir = V(), side = V(), leads = () => !Net.guest;
  const chest = z => a.set(z.p.x, z.yield || z.dead ? .8 : 1.2 - (z.body?.kneel || 0) * .42, z.p.z), eyeOf = z => b.set(z.p.x, 1.58, z.p.z);

  // ---------- Grenades ----------
  const steel = (c, r = .5, m = .5) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), part = (g, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; return o; };
  const cast = []; function shell(kind) {
    if (cast[kind]) return cast[kind].clone();
    const g = new THREE.Group(), dark = steel('#23262a', .4, .8), lever = new THREE.BoxGeometry(.011, .062, .004);
    if (kind) { const body = steel('#6b7075', .45, .7); g.add(part(new THREE.CylinderGeometry(.021, .021, .092, 18), body, 0, 0, 0)); for (const y of [-.044, .044]) g.add(part(new THREE.CylinderGeometry(.0235, .0235, .01, 6), dark, 0, y, 0)); g.add(part(new THREE.CylinderGeometry(.0213, .0213, .012, 18), steel('#d9c26a', .7, .1), 0, .018, 0)); }
    else { const body = steel('#3d4630', .62, .25); const s = part(new THREE.SphereGeometry(.031, 20, 14), body, 0, 0, 0); s.scale.y = 1.12; g.add(s, part(new THREE.CylinderGeometry(.0305, .0305, .005, 20), steel('#c9a93a', .7, .1), 0, .012, 0)); }
    const top = kind ? .056 : .04; g.add(part(new THREE.CylinderGeometry(.009, .012, .022, 12), dark, 0, top, 0), part(lever, dark, .016, top - .02, 0, 0, -.18), part(new THREE.TorusGeometry(.009, .0016, 6, 16), dark, -.014, top + .004, 0)); cast[kind] = g; return g.clone();
  }
  const FUSE = [2.7, 1.5], live = [], burns = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: Surf.soft(), color: 0, transparent: true, opacity: .82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; scene.add(m); return m; }); let burnAt = 0, blind = 0, shake = 0;
  // Smoke and fire with torn edges, lit by their own heat at first; bits of asphalt that fly and stay
  const cloud = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); for (let i = 0; i < 150; i++) { const q = Math.random() * 6.283, d = Math.random() ** .6 * 84, r = 10 + Math.random() * 30, px = 128 + Math.cos(q) * d, py = 128 + Math.sin(q) * d, g = x.createRadialGradient(px, py, 0, px, py, r), k = 120 + Math.random() * 135 | 0; g.addColorStop(0, `rgba(${k},${k},${k},.2)`); g.addColorStop(1, `rgba(${k},${k},${k},0)`); x.fillStyle = g; x.fillRect(0, 0, n, n); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clouds = Array.from({ length: 64 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 0, life: 1, v: V(), a: 1, b: 2, o: 1, spin: 0, from: new THREE.Color(), to: new THREE.Color() }; }); let cloudAt = 0;
  function billow(p, v, life, a, b, o, from, to, add) { const q = clouds[cloudAt++ % clouds.length]; q.s.position.copy(p); q.v.copy(v); q.t = 0; q.life = life; q.a = a; q.b = b; q.o = o; q.from.setRGB(...from); q.to.setRGB(...to); q.spin = rnd(-.7, .7); q.s.material.rotation = rnd(0, 6); q.s.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; q.s.visible = true; }
  const bits = (() => { const n = 70, m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.05, 0), new THREE.MeshStandardMaterial({ color: '#4c4944', roughness: .95 }), n), l = Array.from({ length: n }, () => ({ p: V(0, -9, 0), v: V(), r: V(), w: V(), k: V(1, 1, 1), t: 0 })); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, l, at: 0 }; })(), o3 = new THREE.Object3D();
  function drift(dt) {
    for (const q of clouds) if (q.s.visible) { q.t += dt; const k = q.t / q.life; if (k >= 1) { q.s.visible = false; continue; } q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-dt * 1.7)); q.v.y += dt * .25; q.s.scale.setScalar(lerp(q.a, q.b, 1 - (1 - k) ** 2.4)); q.s.material.rotation += q.spin * dt; q.s.material.color.copy(q.from).lerp(q.to, Math.min(1, k * 4)); q.s.material.opacity = q.o * Math.min(1, k * 14) * (1 - k) ** 1.2; }
    if (bits.m.visible) { let on = false; bits.l.forEach((q, i) => { if (q.t > 0) { on = true; q.t -= dt; if (q.p.y > .03 || q.v.y > 0) { q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); q.r.addScaledVector(q.w, dt); if (q.p.y <= .03) { q.p.y = .03; if (Math.abs(q.v.y) > 1.6) { q.v.y *= -.32; q.v.x *= .5; q.v.z *= .5; } else { q.v.set(0, 0, 0); } } } if (q.t <= 0) q.p.y = -9; } o3.position.copy(q.p); o3.rotation.set(q.r.x, q.r.y, q.r.z); o3.scale.copy(q.k); o3.updateMatrix(); bits.m.setMatrixAt(i, o3.matrix); }); bits.m.instanceMatrix.needsUpdate = true; bits.m.visible = on; }
  }
  function blast(p) {
    const dim = now.day ? 1 : .3, s = (k, a = 1) => [k * dim * a, k * dim * .95, k * dim * .88]; for (let i = 0; i < 9; i++) billow(p.clone().add(V(rnd(-.5, .5), rnd(0, .7), rnd(-.5, .5))), V(rnd(-3.4, 3.4), rnd(.6, 4.6), rnd(-3.4, 3.4)), rnd(.32, .62), rnd(.6, 1), rnd(1.9, 3.4), 1, [7, 3.4, .9], [2.2, .5, .08], true);
    for (let i = 0; i < 15; i++) billow(p.clone().add(V(rnd(-.8, .8), rnd(.1, 1.1), rnd(-.8, .8))), V(rnd(-2.6, 2.6), rnd(.9, 4.2), rnd(-2.6, 2.6)), rnd(2.6, 5.2), rnd(.8, 1.4), rnd(3, 5.4), .8, [1.5, .62, .22], s(rnd(.2, .5)));
    if (p.y < 1) for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283; billow(p.clone().setY(.25), V(Math.cos(q) * 7, .35, Math.sin(q) * 7), rnd(1.2, 2.2), .6, 2.6, .5, s(.62), s(.5)); }
    bits.m.visible = true; for (let i = 0; i < 34; i++) { const q = bits.l[bits.at++ % bits.l.length], u = rnd(0, 6.283), r = rnd(1.5, 7.5); q.p.copy(p); q.v.set(Math.cos(u) * r, rnd(2.5, 9), Math.sin(u) * r); q.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); q.k.set(rnd(.35, 1.5), rnd(.3, .9), rnd(.35, 1.5)); q.t = rnd(9, 16); }
  }
  function toss(kind, o, d, foe = false) { const g = shell(kind); g.position.copy(o); scene.add(g); live.push({ g, kind, p: g.position, v: d.clone(), t: FUSE[kind], spin: V(rnd(4, 11), rnd(-4, 4), rnd(3, 9)), foe, rest: false }); if (live.length > 24) scene.remove(live.shift().g); }
  // One moment of flight: bounces off walls and the floor, breaks glass on the way
  function fly(n, dt) {
    if (!n.rest) { n.v.y -= 9.8 * dt; const l = n.v.length() * dt; if (l > 1e-5) { dir.copy(n.v).normalize(); const r = World.ray(n.p, dir, l + .035); for (const [, s] of r.glass) C.smash(s, dir, true); if (r.hit) { n.p.addScaledVector(dir, Math.max(0, r.t - .035)); const k = ['x', 'y', 'z'][r.hit === 'ground' ? 1 : r.axis], hard = Math.abs(n.v[k]); for (const q of ['x', 'y', 'z']) n.v[q] *= q === k ? -.38 : .68; n.spin.multiplyScalar(.6); if (hard > .9) C.hear('empty', n.p, clamp(hard / 7, .15, .8)); if (k === 'y' && hard < .9) { n.v.y = 0; if (Math.hypot(n.v.x, n.v.z) < .35) n.rest = true; } } else n.p.addScaledVector(n.v, dt); }
      n.p.y = Math.max(.034, n.p.y); n.g.rotation.x += n.spin.x * dt; n.g.rotation.y += n.spin.y * dt; n.g.rotation.z += n.spin.z * dt; }
    return (n.t -= dt) <= 0;
  }
  function bang(n) {
    const R = n.small ? 3 : 7.5, p = n.p.clone(); p.y = Math.max(.15, p.y); C.hear('explode', p, n.kind ? .75 : 1.2); const d0 = p.distanceTo(cam.position), clear = World.sees(b.copy(p).setY(p.y + .25), cam.position), me = C.me;
    for (const q of World.panes) if (!q.broken && Math.hypot((q.x0 + q.x1) / 2 - p.x, q.z - p.z) < (n.kind ? 2.5 : 6.5)) C.smash({ x0: q.x0, z0: q.z, z1: q.z }, { z: q.z > p.z ? 1 : -1 }, true);
    if (n.kind) { for (let i = 0; i < 3; i++) puff(p, new THREE.Color(9, 9, 10), rnd(.5, 1.1), .1, V(), .5, 1, true); for (let i = 0; i < 6; i++) puff(p, '#c4cbd2', .35, 2.4, V(rnd(-1, 1), rnd(.2, .9), rnd(-1, 1)), 4, .3); }
    else {
      blast(p); for (let i = 0; i < 9; i++) puff(p, new THREE.Color(6, 3, .8), .035, rnd(.25, .6), V(rnd(-8, 8), rnd(2, 8), rnd(-8, 8)), 0, 1, true);
      if (n.p.y < .5) { const m = burns[burnAt++ % burns.length]; m.position.set(p.x, .021, p.z); m.rotation.y = rnd(0, 6); m.scale.setScalar(rnd(.8, 1.2)); m.visible = true; }
    }
    flash.position.copy(p).setY(p.y + .6); flash.intensity = n.kind ? 160 : 90; shake = Math.max(shake, clamp((n.kind ? .5 : 1.2) * (1 - d0 / 26)) * opt.bob);
    if (C.base) return;
    // You
    if (n.kind) { if (clear && d0 < 16) { dir.subVectors(p, cam.position).normalize(); b.set(0, 0, -1).applyQuaternion(cam.quaternion); const face = dir.dot(b), k = clamp(1.25 - d0 / 14) * (face > .3 ? 1 : face > -.2 ? .5 : .16); blind = Math.max(blind, k * 3.4); } }
    else if (!me.down && Math.hypot(me.p.x - p.x, me.p.z - p.z) < R && (clear || World.sees(b.copy(p).setY(p.y + .25), V(me.p.x, .7, me.p.z)))) C.hurtMe((n.small ? 90 : 150) * (1 - Math.hypot(me.p.x - p.x, me.p.z - p.z) / R) ** 1.5, p);
    if (!leads()) return;
    for (const m of bots()) if (!n.kind && !n.small && !m.down && m.p.distanceTo(p) < 7 && World.sees(p, m.eye)) hurt(m, 120 * (1 - m.p.distanceTo(p) / 7) ** 1.5); if (n.small) return;
    const by = n.foe ? null : n.by || me; if (!n.foe) C.noise(p, 45);
    for (const z of [...C.foes]) { if (z.dead) continue; const d = Math.hypot(z.p.x - p.x, z.p.z - p.z); if (d > (n.kind ? 12 : 7) || !World.sees(V(p.x, p.y + .25, p.z), chest(z))) continue; if (n.kind) stun(z, lerp(5.2, 2.2, d / 12)); else if (!n.foe) C.damage(z, 230 * (1 - d / 7.2) ** 1.4 * (z.type === 'heavy' ? .75 : 1), V(z.p.x - p.x, .2, z.p.z - p.z).normalize(), by); }
    if (!n.kind) for (const c of C.civs) if (['held', 'follow'].includes(c.state)) { const d = Math.hypot(c.p.x - p.x, c.p.z - p.z); if (d < 6.5 && World.sees(V(p.x, p.y + .25, p.z), chest(c))) C.hurtCiv(c, 170 * (1 - d / 6.5) ** 1.4); }
  }
  function stun(z, t) { if (z.dead || z.yield) return; C.loose(z); z.st = null; z.stun = Math.max(z.stun || 0, t); z.burst = z.aimT = 0; z.tried = false; }
  function use(kind) {
    const me = C.me, k = kind ? 'flash' : 'frag'; if (me.down || me.swap > 0 || me.reload > 0 || me.heal > 0 || me.drone) return; if (me.kit[k] < 1) { Sfx.play('empty', {}); return C.say(kind ? 'No flashbangs left' : 'No grenades left', '', 1.6); }
    me.kit[k]--; me.next = me.gun; me.swap = .55; Sfx.play('click', { vol: .8 }); pend = { t: .2, kind };
  }
  let pend = null;
  function letGo() { const me = C.me, k = pend.kind; pend = null; if (me.down) return; dir.set(0, 0, -1).applyQuaternion(cam.quaternion); side.set(1, 0, 0).applyQuaternion(cam.quaternion); const o = cam.position.clone().addScaledVector(side, -.12).addScaledVector(dir, .15), low = me.crouch > .5 ? .72 : 1, d = dir.clone().multiplyScalar(13.5 * low).add(V(me.vel.x * .6, 2.3 * low, me.vel.z * .6)); C.S.nades = (C.S.nades || 0) + 1; toss(k, o, d); if (Net.on) Net.send({ t: 'nade', k, o: C.near3(o), v: C.near3(d) }); }

  // ---------- Hands: takedown, first aid ----------
  function strike() {
    const me = C.me; if (me.down || me.hitCool > 0 || me.swap > 0 || me.heal > 0 || me.drone) return; me.hitCool = .75; me.punch = 1; C.stopReload(); dir.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); let z = null, best = 1.95;
    for (const q of C.foes) { if (q.dead || q.yield) continue; const x = q.p.x - me.p.x, y = q.p.z - me.p.z, d = Math.hypot(x, y); if (d < best && (x * dir.x + y * dir.z) / (d || 1) > .55 && World.sees(cam.position, chest(q))) { best = d; z = q; } }
    Sfx.play('step', { vol: .7 }); if (!z) return; const back = (Math.sin(z.a) * (z.p.x - me.p.x) + Math.cos(z.a) * (z.p.z - me.p.z)) / (best || 1) > .25, quiet = !z.alert && back; if (quiet) { C.S.quiet = (C.S.quiet || 0) + 1; C.say('Silent takedown', '', 1.4); } Sfx.play('hit', { vol: 1 }); puff(chest(z).clone(), '#4a0f0c', .08, .3, V(0, .3, 0), 2, .5); C.damage(z, quiet || z.stun > 0 ? 999 : 58, V(z.p.x - me.p.x, 0, z.p.z - me.p.z).normalize());
  }
  function aid() { const me = C.me; if (me.down || me.heal > 0 || me.swap > 0 || me.drone) return; if (me.kit.med < 1) { Sfx.play('empty', {}); return C.say('No first aid left', '', 1.6); } if (me.hp > 95) return C.say('You are not hurt', '', 1.6); me.heal = 2.4; C.stopReload(); C.say('Bandaging', 'Stand still', 2.2); Sfx.play('reload', { vol: .5 }); }
  // How far wounds close by themselves
  const heals = () => ({ easy: 100, normal: 60, hard: 40, real: 0 })[opt.level];

  // ---------- Arrests ----------
  function give(z) { C.loose(z); z.low = 0; z.yield = true; z.alert = false; z.sus = 0; z.goal = null; z.burst = z.stun = 0; z.sp = 0; z.yieldT = 0; z.body.armed = false; z.body.gun.visible = false; z.body.aim = 0; z.body.angry = 0; z.body.scared = true; z.cone.visible = false; }
  function retake(z) { z.yield = false; z.body.armed = true; z.body.gun.visible = true; z.body.scared = false; z.body.kneel = 0; z.cone.visible = true; C.wake(z, C.me.p); }
  // Runs before a guard's own thoughts; true: he has other things on his mind
  function stopped(z, dt) {
    if (z.yield) {
      z.body.kneel = Math.min(1, z.body.kneel + dt * 2.4); z.body.look = null; Models.pose(z.body, dt, 0); if (z.cuffed || Net.guest) return true;
      const near = [C.me, ...mates.values()].some(m => !m.down && m.p.distanceTo(z.p) < 15); z.yieldT = near ? 0 : z.yieldT + dt; if (z.yieldT > 9 && !C.foes.some(q => q === z && q.dead)) retake(z); return true;
    }
    if (z.stun > 0) {
      z.stun -= dt; z.sp = 0; z.body.aim = lerp(z.body.aim, 0, 1 - Math.exp(-dt * 9)); z.a += Math.sin(z.stun * 5.1 + z.p.x) * dt * 1.6; z.body.root.rotation.y = z.a; z.body.kneel = lerp(z.body.kneel, .35, 1 - Math.exp(-dt * 5)); z.body.look = null; Models.pose(z.body, dt, 0);
      if (!z.tried) { z.tried = true; if (z.type !== 'heavy' && Math.random() < .55) z.willYield = true; } if (z.willYield && [C.me, ...mates.values()].some(m => !m.down && m.p.distanceTo(z.p) < 9)) { z.willYield = false; give(z); C.sayAll('He gives up', 'Hold E next to him to arrest him.'); }
      if (z.stun <= 0) { z.body.kneel = 0; z.willYield = false; if (!z.yield) C.wake(z, C.me.p); } return true;
    }
    if (z.body.kneel > 0 && !z.alert) z.body.kneel = Math.max(0, z.body.kneel - dt * 3); return false;
  }
  // A wounded man on his own may give up
  function wounded(z) { if (z.dead || z.yield || z.type === 'heavy' || z.hp > 32 || z.asked) return; z.asked = true; if (Math.random() < .5 && !C.foes.some(q => q !== z && !q.dead && !q.yield && q.p.distanceTo(z.p) < 8)) { give(z); C.sayAll('He gives up', 'Hold E next to him to arrest him.'); } }
  function cuff(z) { if (!z || z.dead || !z.yield || z.cuffed) return; z.cuffed = true; C.S.held = (C.S.held || 0) + 1; C.hear('reload', z.p, .7); C.sayAll('Arrested', ''); }

  // ---------- The phone the story talks about ----------
  const phone = (() => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.PlaneGeometry(.062, .13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.1, 1.7) })); s.position.y = .0062; g.add(new THREE.Mesh(new THREE.BoxGeometry(.074, .011, .152), steel('#0c0e10', .3, .4)), s); g.visible = false; scene.add(g); return g; })();
  function drop(i) { const l = C.spots(); phone.position.copy(l[i % l.length]); phone.rotation.y = i * 1.3 + .4; phone.visible = true; }
  function take(tell) { if (!phone.visible) return; phone.visible = false; C.S.proof = true; Sfx.play('cash', { vol: .7 }); C.say('Evidence found', 'The phone of one of the gunmen.'); if (tell && Net.on) Net.send({ t: 'proof' }); }

  // Hold E: what is next to you. True: something is
  function hold(dt) {
    const me = C.me, z = C.foes.find(z => z.yield && !z.cuffed && !z.dead && Math.hypot(z.p.x - me.p.x, z.p.z - me.p.z) < 1.8), ph = !z && phone.visible && Math.hypot(phone.position.x - me.p.x, phone.position.z - me.p.z) < 1.7 && !C.foes.some(q => q.alert && !q.dead && q.p.distanceTo(me.p) < 4); if (!z && !ph) return false;
    $('use').hidden = false; C.useText(z ? 'Hold E to arrest him' : 'Hold E to take the phone'); me.use = C.keys.has('KeyE') ? me.use + dt / (z ? 1.3 : .8) : 0; $('use').lastElementChild.style.width = me.use * 100 + '%'; if (me.use >= 1) { me.use = 0; if (ph) take(true); else if (Net.guest) { Net.send({ t: 'cuff', i: C.foes.indexOf(z) }); z.cuffed = true; } else cuff(z); } return true;
  }

  // ---------- The drone ----------
  const craft = (() => { const g = new THREE.Group(), dark = steel('#1b1e21', .5, .3); g.add(part(new THREE.BoxGeometry(.13, .045, .17), dark, 0, 0, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) { g.add(part(new THREE.CylinderGeometry(.007, .007, .15, 8), dark, x * .085, .005, z * .085, Math.PI / 2, 0)); const r = new THREE.Mesh(new THREE.CircleGeometry(.075, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8d979d', transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); r.position.set(x * .13, .035, z * .13); g.add(r); } g.visible = false; scene.add(g); return g; })();
  function launch() {
    const me = C.me; if (me.down || me.swap > 0 || me.heal > 0) return; if (me.drone) return land(); if (me.kit.fuel < 4) return C.say(me.kit.fuel < 0 ? 'The drone is lost' : 'The drone battery is empty', '', 1.8); dir.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); const o = V(me.p.x, 1.7, me.p.z), r = World.ray(o, dir, 1); o.addScaledVector(dir, r.hit || r.glass.length ? Math.max(0, r.t - .3) : .7);
    me.drone = { low: me.sneak, p: o, v: V(), yaw: me.yaw, pitch: -.1, t: 0, look: 0, seen: 0 }; me.vel.set(0, 0, 0); me.stand = V(me.p.x, 1.1, me.p.z); C.mouse.fire = C.mouse.aim = false; document.body.classList.add('drone'); C.showGun(); C.say('Drone', 'It marks the gunmen it sees.', 2.6); Sfx.play('click', { vol: 1 });
  }
  function land(lost) { const me = C.me; if (!me?.drone) return; me.sneak = me.drone.low; me.drone = null; C.mouse.fire = C.mouse.fresh = C.mouse.aim = false; if (lost) me.kit.fuel = -1; document.body.classList.remove('drone'); C.showGun(); if (lost) { C.say('The drone was shot down', '', 2.4); Sfx.play('hit', { vol: .8 }); } }
  // Steers the drone in place of your legs. True: it is in the air
  function pilot(dt) {
    const me = C.me, d = me.drone; if (!d) return false; const s = opt.sens * .8, L = C.look; d.yaw -= L.x * .0022 * s; d.pitch = clamp(d.pitch - L.y * (opt.invert ? -1 : 1) * .0022 * s, -1.45, 1.2); L.x = L.y = 0; me.kit.fuel -= dt; d.t += dt;
    const K = C.keys, on = (...k) => k.some(k => K.has(k)) ? 1 : 0, ix = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), iz = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'), iy = on('Space') - on('KeyC'), sp = on('ShiftLeft') ? 7.5 : 4.5, c = Math.cos(d.yaw), n = Math.sin(d.yaw), k = 1 - Math.exp(-dt * 3.4); d.v.x = lerp(d.v.x, (ix * c + iz * n) * sp, k); d.v.z = lerp(d.v.z, (-ix * n + iz * c) * sp, k); d.v.y = lerp(d.v.y, iy * 2.6, k);
    for (const q of ['x', 'y', 'z']) { const m = d.v[q] * dt; if (Math.abs(m) < 1e-6) continue; dir.set(0, 0, 0)[q] = Math.sign(m); const r = World.ray(d.p, dir, Math.abs(m) + .2); if (r.hit || r.glass.some(([, s]) => !World.panes.some(p => p.broken && p.x0 === s.x0 && Math.abs(p.z - (s.z0 + s.z1) / 2) < .1))) d.v[q] *= -.2; else d.p[q] += m; } d.p.y = clamp(d.p.y, .25, 14);
    cam.position.copy(d.p); cam.rotation.set(d.pitch + d.v.z * 0 + Math.sin(d.t * 2.3) * .004, d.yaw, -ix * .05 * (1 - Math.exp(-d.t * 4))); if (cam.fov !== 84) { cam.fov = 84; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    if ((d.look -= dt) <= 0) { d.look = .2; cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); let hunted = false; for (const z of C.foes) { if (z.dead || z.yield) continue; const l = z.p.distanceTo(d.p); if (l < 34) { b.copy(chest(z)).project(cam); if (b.z < 1 && Math.abs(b.x) < 1 && Math.abs(b.y) < 1 && World.sees(d.p, chest(z).clone())) { if (!(z.spot > 0)) Sfx.play('click', { vol: .5 }); z.spot = 14; } } if (l < 5.5 && !z.stun && World.sees(eyeOf(z), d.p)) hunted = true; } d.seen = hunted ? d.seen + .2 : Math.max(0, d.seen - .1); }
    const far = d.p.distanceTo(me.p); $('dronet').textContent = `${T('Battery')} ${Math.max(0, Math.ceil(me.kit.fuel / 45 * 100))}%   ${T('Signal')} ${Math.round(clamp(1 - far / 70) * 100)}%`; if (d.seen > 1.6 && leads() || d.seen > 1.6) land(true); else if (me.kit.fuel <= 0) { land(); C.say('The drone battery is empty', ''); } else if (far > 68) { land(); C.say('Signal lost', 'The drone flies back by itself.'); } return true;
  }

  // ---------- Your own squad ----------
  const CREW = [['Cole', { face: 'jin', man: 'hawk', cloth: 'olive', legs: 'olive', gear: 'desert', helmet: 'fast', ears: 'on', cover: 'mask', back: 'none', wear: 'hard', sight: 'holo' }], ['Vega', { face: 'onyx', man: 'hawk', cloth: 'grey', legs: 'grey', gear: 'black', boots: 'black', helmet: 'fast', ears: 'on', eyes: 'clear', back: 'none', sight: 'scope' }], ['Stone', { face: 'ridge', man: 'rook', cloth: 'forest', legs: 'olive', gear: 'olive', helmet: 'on', back: 'bag', wear: 'used', sight: 'dot' }]];
  const SLOT = [[-1.1, 1.7], [1.2, 1.9], [.1, 3.1]], bots = () => [...mates.values()].filter(m => m.bot); let order = 'follow', post = null;
  function muster() {
    order = 'follow'; post = null; if (Net.on) return; const n = +opt.crew, me = C.me; for (let i = 0; i < n; i++) { const [name, l] = CREW[i], look = { ...Looks.START }; for (const k in l) if (k in look) look[k] = l[k]; const p = V(me.p.x + [-1.3, 1.3, 2.4][i], 0, me.p.z - [.1, .3, -.2][i]), kind = C.men[Looks.body(look)][1], body = People.dress(Models.person(kind), look); World.push(p, .34); body.root.position.copy(p); body.root.rotation.y = Math.PI; scene.add(body.root);
      mates.set('b' + i, { id: 'b' + i, bot: true, i, name: T(name), look, body, p, to: p, eye: V(p.x, 1.6, p.z), vel: V(), a: Math.PI, yaw: 0, pitch: 0, crouch: 0, sp: 0, hp: 100, shot: 0, heard: true, shown: true, base: false, path: [], pathT: 0, goal: { x: p.x, z: p.z }, see: i * .1, aimT: 0, burst: 0, rest: 0, cool: 0, last: 9, help: 0 }); }
  }
  function dismiss() { for (const m of bots()) C.gone(m.id); }
  function hurt(m, n) { if (m.down) return; m.hp -= n * ({ easy: .4, normal: .6, hard: .85, real: 1.1 })[opt.level]; m.last = 0; m.body.hit = 1; if (m.hp <= 0) { m.hp = 0; m.down = true; m.foe = null; m.help = 0; C.say(m.name + ' ' + T('is down'), 'Hold E next to them to help.', 3); C.S.fell = (C.S.fell || 0) + 1; if (C.me.down && !bots().some(q => !q.down)) C.finish(false); } }
  function raise(m) { m.down = false; m.hp = 55; m.last = 0; m.crouch = 0; }
  // To the door, on both sides of it; then in, one after the other
  function stack(d, s, W) { const l = bots(); if (!l.length) return; order = 'hold'; post = V(d.x, .3, d.z); l.forEach((m, i) => { const a = [W + .95, -W - .95, W + 1.75][i], n = s * [.85, .85, .95][i]; m.forced = null; m.goal.x = d.x + (d.up ? n : a); m.goal.z = d.z + (d.up ? a : n); m.pathT = 0; m.breach = 0; }); }
  function enter(d, s, W, open) {
    const l = bots().filter(m => !m.down); if (!l.length) return false; const n = k => V(d.up ? -s * k : 0, 0, d.up ? 0 : -s * k), o = V(d.x, 1.45, d.z).add(n(-.35)); setTimeout(() => { if (C.S && !C.base) toss(1, o, n(5.4).setY(1.6)); }, open ? 60 : 380); order = 'hold'; post = V(d.x, .3, d.z).add(n(6));
    l.forEach((m, i) => { const deep = [2.4, 2.4, 4][i], a = [1.5, -1.5, .2][i]; setTimeout(() => { if (m.down || C.base) return; m.goal.x = d.x + (d.up ? -s * deep : a); m.goal.z = d.z + (d.up ? a : -s * deep); m.pathT = 0; m.breach = 4; }, 1750 + i * 320); }); const mine = post; setTimeout(() => { if (post === mine && order === 'hold') { order = 'follow'; post = null; } }, 9000); return true;
  }
  function command(k) {
    const l = bots(); if (!l.length) return C.say(Net.on ? 'Your squad here is your friends' : 'You are alone', '', 1.8); if (k === 'toggle') { order = order === 'follow' ? 'hold' : 'follow'; post = null; for (const m of l) { m.forced = null; m.goal.x = m.p.x; m.goal.z = m.p.z; } Sfx.play('radio', { vol: .5 }); return C.say(order === 'follow' ? 'Squad: follow me' : 'Squad: hold here', '', 1.8); }
    dir.set(0, 0, -1).applyQuaternion(cam.quaternion); const r = World.ray(cam.position, dir, 45); let z = null, best = r.t; for (const q of C.foes) if (!q.dead && !q.yield) { const h = C.hitBody(cam.position, dir, q, best); if (h) { best = h.t; z = q; } } Sfx.play('radio', { vol: .5 });
    if (z) { for (const m of l) m.forced = z; return C.say('Squad: take him down', '', 1.8); } const p = cam.position.clone().addScaledVector(dir, Math.max(0, r.t - .6)); order = 'hold'; post = V(p.x, .3, p.z); l.forEach((m, i) => { m.forced = null; m.goal.x = p.x + [0, 1.1, -1.1][i]; m.goal.z = p.z + [0, .5, .6][i]; m.pathT = 0; }); C.say('Squad: go there', '', 1.8);
  }
  // Would this shot pass too near one of ours?
  function risky(m, z) { dir.set(z.p.x - m.eye.x, 0, z.p.z - m.eye.z); const l = dir.length(); dir.divideScalar(l || 1); for (const q of [C.me, ...mates.values(), ...C.civs.filter(c => c.state === 'held' || c.state === 'follow')]) { if (q === m) continue; const x = q.p.x - m.eye.x, y = q.p.z - m.eye.z, k = x * dir.x + y * dir.z; if (k > .2 && k < l + .6 && Math.hypot(x - dir.x * k, y - dir.z * k) < .42) return true; } return false; }
  function bot(m, dt) {
    const me = C.me, body = m.body; m.eye.set(m.p.x, m.down ? .5 : lerp(1.6, 1.08, m.crouch), m.p.z); m.last += dt; m.shot = Math.max(0, m.shot - dt); m.want = null; m.sp = 0; m.torch = me.torch; m.breach = Math.max(0, (m.breach || 0) - dt);
    if (m.down) { body.kneel = Math.min(1, body.kneel + dt * 3); body.closed = true; body.aim = lerp(body.aim, 0, .2); Models.pose(body, dt, 0); return; } body.closed = false; if (m.last > 8 && m.hp < 100) m.hp = Math.min(100, m.hp + dt * 5);
    if ((m.see -= dt) <= 0) { m.see = .22; let best = 1e9; m.foe = null; for (const z of C.foes) { if (z.dead || z.yield) continue; const d = z.p.distanceTo(m.p) - (z.alert ? 8 : 0) - (z === m.forced ? 60 : 0); if (d < best && d < 32 && World.sees(m.eye, chest(z).clone())) { best = d; m.foe = z; } } if (m.forced && (m.forced.dead || m.forced.yield)) m.forced = null; }
    const z = m.foe, war = z && (z.alert || C.S.loud || z === m.forced), x0 = m.p.x, z0 = m.p.z, others = bots(); let to = null, near = 1.1, sp = 3.4;
    // Someone is down: the nearest one goes, unless there is a fight right here
    const hurtOne = me.down ? me : others.find(q => q.down), mine = hurtOne && !others.some(q => q !== m && !q.down && q.p.distanceTo(hurtOne.p) < m.p.distanceTo(hurtOne.p) - .01);
    if (mine && !(war && z.p.distanceTo(m.p) < 9)) { to = hurtOne.p; near = 1.25; sp = 5; if (m.p.distanceTo(hurtOne.p) < 1.5) { to = null; m.help += dt / 3.2; m.want = Math.atan2(hurtOne.p.x - m.p.x, hurtOne.p.z - m.p.z); body.kneel = Math.min(1, body.kneel + dt * 3); if (m.help >= 1) { m.help = 0; Sfx.play('med', {}); if (hurtOne === me) C.getUp(); else raise(hurtOne); } } else m.help = 0; }
    else if (war) {
      m.want = Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z); m.aimT += dt; const d = z.p.distanceTo(m.p); if (m.burst > 0) { if ((m.cool -= dt) <= 0) { fire(m, z, d); m.cool = .1; if (--m.burst <= 0) m.rest = rnd(.45, 1); } } else if ((m.rest -= dt) <= 0 && m.aimT > .4 && !risky(m, z)) m.burst = 3; if (order === 'follow' && me.p.distanceTo(m.p) > 13) { to = me.p; sp = 4.6; } if (m.breach > 0) { to = m.goal; near = .5; sp = 3.8; }
    } else {
      m.aimT = 0; if (m.forced) { to = m.forced.p; near = 4; sp = 2.6; } else if (order === 'hold') { to = m.goal; near = .5; sp = post ? 4 : 3; } else { const [sx, back] = SLOT[m.i], s = Math.sin(me.yaw), c = Math.cos(me.yaw); m.goal.x = me.p.x + sx * c + back * s; m.goal.z = me.p.z - sx * s + back * c; const d = me.p.distanceTo(m.p); to = d > 4.4 ? me.p : m.goal; near = d > 4.4 ? 2 : .75; sp = d > 8 ? 5.2 : d > 4.5 ? 3.9 : me.crouch > .5 ? 1.9 : 2.9; if (!m.moving && d < 3.6 && Math.hypot(m.goal.x - m.p.x, m.goal.z - m.p.z) < 1.5) to = null; }
    }
    m.crouch = lerp(m.crouch, order === 'follow' && !war ? me.crouch : war && m.i % 2 ? .8 : 0, 1 - Math.exp(-dt * 6)); if (to && Math.hypot(to.x - m.p.x, to.z - m.p.z) > near) { m.moving = true; if (C.go(m, to, sp, dt) && Math.hypot(to.x - m.p.x, to.z - m.p.z) > near + .6 && to !== me.p && !m.forced) { m.goal.x = me.p.x; m.goal.z = me.p.z; } } else { m.moving = false; m.sp = 0; }
    for (const q of [me, ...others, ...C.foes]) if (q !== m && !q.dead && !q.yield && !q.down) { const x = m.p.x - q.p.x, y = m.p.z - q.p.z, l = Math.hypot(x, y) || 1, r = q === me ? .85 : .72; if (l < r) { m.p.x += x / l * (r - l) * .5; m.p.z += y / l * (r - l) * .5; } } World.push(m.p, .32); m.vel.set((m.p.x - x0) / Math.max(dt, .001), 0, (m.p.z - z0) / Math.max(dt, .001));
    if (m.want === null || !war && !m.sp && !hurtOne) m.want = order === 'hold' && post ? Math.atan2(post.x - m.p.x, post.z - m.p.z) : me.yaw + Math.PI + [.5, -.6, 2.6][m.i]; const w = m.want - m.a; m.a += Math.atan2(Math.sin(w), Math.cos(w)) * (1 - Math.exp(-dt * (war ? 10 : 5))); m.yaw = m.a - Math.PI;
    body.root.position.copy(m.p); body.root.rotation.y = m.a; if (!(m.help > 0)) body.kneel = m.sp > .4 ? 0 : m.crouch; body.aim = lerp(body.aim, war || m.shot > 0 ? 1 : 0, 1 - Math.exp(-dt * 10)); m.pitch = war ? Math.atan2(1.2 - m.eye.y, Math.max(1, z.p.distanceTo(m.p))) : 0; body.look = z && !m.sp ? chest(z).clone() : null; Models.pose(body, dt, m.sp, m.pitch);
    if (m.sp > .5 && (m.stepT = (m.stepT || 0) + dt * m.sp) > 1.5) { m.stepT = 0; if (m.p.distanceTo(me.p) < 13) C.hear('step', m.p, .4); }
  }
  function fire(m, z, d) {
    const g = m.body.gun; m.shot = .8; g.updateWorldMatrix(true, false); const o = V().copy(g.muzzle).applyMatrix4(g.matrixWorld), t = chest(z).clone(); if (!World.sees(m.eye, t) || z.dead || z.yield) { m.burst = 1; return; } const hit = Math.random() < clamp(.74 - d * .016, .2, .7) * (z.stun > 0 ? 1.3 : 1); if (!hit) t.add(V(rnd(-.7, .7), rnd(-.2, .8), rnd(-.7, .7))); const q = t.clone().sub(o), l = q.length(); q.divideScalar(l || 1);
    C.hear('pistol', o, .55); puff(o, new THREE.Color(5, 3, 1.2), .14, .05, V(), .3, 1, true); tracer(o, q, hit ? l : l + 6); if (hit) { puff(t, '#4a0f0c', .09, .32, q.clone().multiplyScalar(.7), 2.2, .7); C.damage(z, 24, q, m); C.hear('hit', t, .5); } C.near(m.eye, q, l); C.noise(m.p, 13);
  }
  // Guards throw too, when they have lost sight of somebody behind cover
  function lob(z) {
    if (opt.level === 'easy' || z.lobbed || z.type === 'heavy' || !z.seen || z.lost < 2.4 || z.lost > 7 || (C.S.lobs || 0) >= ({ normal: 2, hard: 4, real: 5 })[opt.level]) return; const d = Math.hypot(z.seen.x - z.p.x, z.seen.z - z.p.z); if (d < 7 || d > 19 || Math.random() > .012) return; if (C.civs.some(c => c.state !== 'dead' && Math.hypot(c.p.x - z.seen.x, c.p.z - z.seen.z) < 6)) return;
    z.lobbed = true; C.S.lobs = (C.S.lobs || 0) + 1; const o = V(z.p.x, 1.85, z.p.z), up = 4.6, t = (up + Math.sqrt(up * up + 2 * 9.8 * 1.8)) / 9.8, k = .8 / t, v = V((z.seen.x - z.p.x) * k, up, (z.seen.z - z.p.z) * k); toss(0, o, v, true); if (Net.on) Net.send({ t: 'nade', k: 0, f: 1, o: C.near3(o), v: C.near3(v) });
  }

  // ---------- Weather ----------
  const SKY = { rain: { fog: .017, rain: 1, moon: .75, see: 1 }, storm: { fog: .021, rain: 1, moon: .5, see: .85 }, fog: { fog: .062, rain: 0, moon: .6, see: .6, tint: '#232c36' }, clear: { fog: .008, rain: 0, moon: 1.25, see: 1.12 }, day: { fog: .0042, rain: 0, moon: 9.5, see: 1.45, tint: '#a9bccd', day: true } }; let now = SKY.rain, kind = 'rain', bolt = 0, next = 8, thunder = 0;
  function weather(k) { kind = Object.hasOwn(SKY, k) ? k : 'rain'; now = { ...SKY[kind], fog: SKY[kind].fog * (C.place.air || 1) }; C.wet(!!now.rain); C.tint(now.tint, now.day); C.day(!!now.day); C.moon.intensity = now.moon; bolt = 0; next = rnd(5, 12); thunder = 0; Sfx.ambience(!!now.rain); }
  function heaven(dt) { if (kind !== 'storm') return; if ((next -= dt) <= 0) { next = rnd(9, 24); bolt = 1; thunder = rnd(.7, 2.4); } bolt = Math.max(0, bolt - dt * 1.9); if (thunder > 0 && (thunder -= dt) <= 0) Sfx.play('explode', { vol: .4, pan: rnd(-.7, .7) }); C.moon.intensity = now.moon + glare() * 5; }
  const glare = () => bolt > 0 ? bolt * (.55 + .45 * Math.sin(bolt * 34)) : 0;
  // Where the gunmen stand this time
  function shuffle(list) {
    const B = C.place.inside, s = C.start, far = p => Math.hypot(p.x - s.x, p.z - s.z), spot = () => { for (let i = 0; i < 60; i++) { const p = Math.random() < .62 ? { x: rnd(B.x0 + .8, B.x1 - .8), z: rnd(B.z0 + .8, B.z1 - .8) } : { x: rnd(5, C.place.X - 5), z: rnd(4, C.place.Z - 16) }, q = V(p.x, 0, p.z); World.push(q, .5); if (Math.hypot(q.x - p.x, q.z - p.z) > .01 || far(p) < 16) continue; if (World.path(q, s).length) return p; } return null; };
    return list.map(g => { const p = spot(); if (!p) return g; let to = null; for (let i = 0; i < 12 && !to; i++) { const q = spot(); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 14) to = q; } return [g[0], p.x / C.M, p.z / C.M, rnd(0, 6.28), ...(to && Math.random() < .7 ? [[to.x / C.M, to.z / C.M]] : [])]; });
  }

  // ---------- The mark at the end ----------
  function mark(won, t) {
    const S = C.S, all = S.safe.length === C.civs.length, acc = S.shots ? S.hits / S.shots : 1, mult = { easy: .7, normal: 1, hard: 1.4, real: 2 }[opt.level], rows = []; let p = 0; const add = (n, s, v = '') => { if (n) { p += n; rows.push([s, v, n]); } };
    if (won) { add(all ? 45 : 20, 'Hostages freed', `${S.safe.length} / ${C.civs.length}`); add(t < 240 ? 15 : t < 480 ? 8 : 0, 'Time', `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`); add(acc >= .5 ? 10 : acc >= .3 ? 5 : 0, 'Accuracy', Math.round(acc * 100) + '%'); add(S.called ? 0 : 12, 'No help reached them'); } add(Math.min(12, (S.held || 0) * 6), 'Arrests', S.held || 0); add(Math.min(10, (S.quiet || 0) * 5), 'Silent takedowns', S.quiet || 0); add(S.proof ? 10 : 0, 'Evidence'); add(-(S.bad || 0) * 15, 'Shot after giving up', S.bad || 0); add(won && (S.fell || 0) ? -4 * S.fell : 0, 'Soldiers wounded', S.fell || 0); p = Math.max(0, p); return { rows, p, xp: Math.round(p * mult * 5), grade: !won ? '-' : p >= 90 ? 'S' : p >= 75 ? 'A' : p >= 58 ? 'B' : p >= 40 ? 'C' : 'D' };
  }
  function show(m) { $('grade').textContent = m.grade; $('grade').className = 'g' + m.grade.replace('-', '0'); $('stats').replaceChildren(...m.rows.map(([s, v, n]) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('b'); a.textContent = s; b.textContent = v; c.textContent = (n > 0 ? '+' : '') + n; li.append(a, b, c); return li; })); $('xp').textContent = `+${m.xp} ${T('experience')}`; }

  // ---------- Every step ----------
  function update(dt) { if (pend && (pend.t -= dt) <= 0) letGo(); const me = C.me; me.hitCool = Math.max(0, (me.hitCool || 0) - dt); me.punch = (me.punch || 0) * Math.exp(-dt * 9); if (me.heal > 0) { if (C.mouse.fire || me.sprint > .5 || me.down || me.vel.length() > 2.6) { me.heal = 0; C.say('Bandaging stopped', '', 1.4); } else if ((me.heal -= dt) <= 0) { me.heal = 0; me.kit.med--; me.hp = Math.min(100, me.hp + 60); Sfx.play('med', {}); } } }
  function world(dt) {
    for (let i = live.length - 1; i >= 0; i--) if (fly(live[i], dt)) { const n = live[i]; live.splice(i, 1); scene.remove(n.g); bang(n); } for (const z of C.foes) if (z.spot > 0) z.spot -= dt; heaven(dt); drift(dt); for (const n of live) if (!n.kind && n.p.distanceTo(C.me.p) < 8) C.mark('g0', 'Grenade', n.p.clone().setY(n.p.y + .3), '#ff6a55'); if (!live.some(n => !n.kind && n.p.distanceTo(C.me.p) < 8)) C.mark('g0', '', null);
    if (blind > 0) { blind -= dt; $('blind').style.opacity = clamp(blind / 1.3); if (blind <= 0) $('blind').style.opacity = 0; } if (shake > 0) { shake = Math.max(0, shake - dt * 2.2); C.me.kickX += (Math.random() - .5) * shake * .05; }
  }
  function squad(dt) { for (const m of bots()) bot(m, dt); }
  function hud() { const k = C.me.kit, n = c => Options.keyName(c), s = [`${n('KeyG')} ${T('Grenade')} ${k.frag}`, `${n('KeyB')} ${T('Flashbang')} ${k.flash}`, `${n('KeyH')} ${T('First aid')} ${k.med}`]; if (k.fuel > 0) s.push(`${n('KeyJ')} ${T('Drone')}`); C.set('items', s.join('\n')); C.foes.forEach((z, i) => C.mark('f' + i, z.type === 'heavy' ? 'Heavy gunner' : 'Gunman', z.spot > 0 && !z.dead && !z.yield ? V(z.p.x, 1.95, z.p.z) : null, '#ff6a55')); C.mark('post', 'Squad', post && bots().length ? post.clone() : null, '#8fdc7c'); }
  function clear() { for (const n of live) scene.remove(n.g); live.length = 0; for (const m of burns) m.visible = false; for (const q of clouds) q.s.visible = false; bits.m.visible = false; for (const q of bits.l) { q.t = 0; q.p.y = -9; } blind = shake = 0; $('blind').style.opacity = 0; phone.visible = false; pend = null; dismiss(); post = null; document.body.classList.remove('drone'); C.mark('g0', '', null); C.mark('post', '', null); for (let i = 0; i < 60; i++) C.mark('f' + i, '', null); }
  // Friends' messages
  function heard(m, from) {
    if (m.t === 'nade') { const o = C.vec(m.o), d = C.vec(m.v); if (d.length() > 30) return; toss(m.k ? 1 : 0, o, d, !!m.f && Net.guest); if (Net.host) { const n = live[live.length - 1]; n.by = mates.get(from); for (const q of Net.peers.keys()) if (q !== from) Net.send({ t: 'nade', k: m.k ? 1 : 0, o: C.near3(o), v: C.near3(d) }, q); } return true; }
    if (m.t === 'cuff') { const z = C.foes[m.i | 0], q = mates.get(from); if (Net.host && z && q && q.p.distanceTo(z.p) < 4) cuff(z); return true; }
    if (m.t === 'proof') { take(false); if (Net.host) for (const q of Net.peers.keys()) if (q !== from) Net.send({ t: 'proof' }, q); return true; } return false;
  }
  const kitNew = () => ({ charge: 2, frag: 2, flash: 2, med: 2, fuel: 45 });
  return { kitNew, use, strike, aid, launch, land, pilot, command, hold, stopped, wounded, lob, give, cuff, drop, muster, dismiss, bots, hurt, raise, squad, update, world, hud, clear, heard, weather, shuffle, mark, show, heals, glare, stun, toss, boom(p) { bang({ p, kind: 0, foe: true }); }, breach(p) { bang({ p, kind: 0, foe: true, small: true }); }, stack, enter, get sky() { return now; }, get kind() { return kind; }, get blind() { return blind; }, get live() { return live; }, get order() { return order; }, phone };
};
for (const [en, ru] of [['Grenade', 'Граната'], ['Flashbang', 'Световая'], ['Strike', 'Удар'], ['First aid', 'Аптечка'], ['Drone', 'Дрон'], ['Lean left', 'Выглянуть влево'], ['Lean right', 'Выглянуть вправо'], ['Squad: follow or hold', 'Отряд: за мной или стоять'], ['Squad: go there or attack', 'Отряд: туда или атаковать'], ['Your squad', 'Твой отряд'], ['Alone', 'Один'], ['1 soldier', '1 боец'], ['2 soldiers', '2 бойца'], ['3 soldiers', '3 бойца'], ['Weather', 'Погода'], ['Rain', 'Дождь'], ['Thunderstorm', 'Гроза'], ['Fog', 'Туман'], ['Clear night', 'Ясная ночь'], ['Sunny day', 'Солнечный день'], ['Gunmen', 'Боевики'], ['As in the briefing', 'Как на брифинге'], ['New places every time', 'Каждый раз по-новому'], ['No flashbangs left', 'Световые гранаты кончились'], ['No grenades left', 'Гранаты кончились'], ['Silent takedown', 'Тихое устранение'], ['No first aid left', 'Аптечки кончились'], ['You are not hurt', 'Ты не ранен'], ['Bandaging', 'Перевязка'], ['Stand still', 'Не двигайся'], ['Bandaging stopped', 'Перевязка прервана'], ['He gives up', 'Он сдаётся'], ['Hold E next to him to arrest him.', 'Подойди и держи E, чтобы арестовать.'], ['Hold E to arrest him', 'Держи E, чтобы арестовать'], ['Arrested', 'Арестован'], ['Evidence found', 'Улика найдена'], ['The phone of one of the gunmen.', 'Телефон одного из боевиков.'], ['Hold E to take the phone', 'Держи E, чтобы забрать телефон'], ['The drone is lost', 'Дрон потерян'], ['The drone battery is empty', 'Батарея дрона разряжена'], ['It marks the gunmen it sees.', 'Он отмечает боевиков, которых видит.'], ['The drone was shot down', 'Дрон сбили'], ['Battery', 'Батарея'], ['Signal', 'Сигнал'], ['Signal lost', 'Сигнал потерян'], ['The drone flies back by itself.', 'Дрон возвращается сам.'], ['is down', 'ранен'], ['Hold E next to them to help.', 'Подойди и держи E, чтобы помочь.'], ['Your squad here is your friends', 'В сети твой отряд: друзья'], ['You are alone', 'Ты один'], ['Squad: follow me', 'Отряд: за мной'], ['Squad: hold here', 'Отряд: стоять здесь'], ['Squad: take him down', 'Отряд: снять его'], ['Squad: go there', 'Отряд: туда'], ['Squad', 'Отряд'], ['Gunman', 'Боевик'], ['Heavy gunner', 'Пулемётчик'], ['He had given up', 'Он уже сдался'], ['That will be in the report.', 'Это попадёт в рапорт.'], ['Hostages freed', 'Освобождено заложников'], ['Time', 'Время'], ['Accuracy', 'Меткость'], ['No help reached them', 'Подмогу не вызвали'], ['Arrests', 'Аресты'], ['Silent takedowns', 'Тихие устранения'], ['Evidence', 'Улика'], ['Shot after giving up', 'Застрелен после сдачи'], ['Soldiers wounded', 'Ранено бойцов'], ['experience', 'опыта'], ['Cole', 'Коул'], ['Vega', 'Вега'], ['Stone', 'Стоун']]) Lang.words[en] ??= ru;
