// How a gun and a body feel: recoil that climbs in a pattern and settles, spread, reloading in stages, fire at the muzzle, cases, hit marks, and walking.
// Everything moves on springs that run in fixed small steps, so it is the same at 30 and at 144 pictures a second.
const Feel = C => {
  const { rig, scene, cam, opt, Sfx, hear, puff, flash } = C, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), $ = i => document.getElementById(i), tmp = V(), tmp2 = V();
  // ---------- Springs ----------
  const spring = (k, d) => ({ x: 0, v: 0, k, d }), list = { back: spring(620, 34), rise: spring(420, 25), roll: spring(330, 19), side: spring(330, 21), drop: spring(260, 21), nod: spring(300, 24), tilt: spring(150, 17), lagX: spring(120, 15), lagZ: spring(120, 15) };
  const run = dt => { const n = Math.ceil(dt / .004), h = dt / n; for (let i = 0; i < n; i++) for (const s of Object.values(list)) { s.v += (-s.k * s.x - s.d * s.v) * h; s.x += s.v * h; } };
  // ---------- Recoil: up and sideways for each shot of a burst, in thousandths of a radian. Climbs first, then wanders right, then left ----------
  const GUNS = {
    rifle: { up: [9, 11, 12.5, 12, 11, 10, 9, 8, 7.5, 7, 6.5, 6.5, 6], side: [0, 1, -1.2, -2, -1, 2, 3.6, 4.4, 3.8, 2, -.8, -3, -4.6, -5, -4.2, -2, 1, 3.4, 4.4, 3], back: 1.35, rise: 1.5, hip: .024, aim: .0007, heat: .0022, cap: .016, cool: .05, keep: .42, stroke: .02 },
    pistol: { up: [17, 18, 17, 16], side: [1, -2, 2.4, -1.6, 2], back: 1.9, rise: 3.6, hip: .015, aim: .0009, heat: .0052, cap: .02, cool: .045, keep: .25, stroke: .036 }
  };
  const r = { n: 0, still: 9, up: 0, side: 0, back: 0, heat: 0, slide: 0, smoke: 0, wisp: 0 };
  function fired(gun, g, me) {
    const G = GUNS[gun], n = r.n++, calm = (g.kick / (gun === 'rifle' ? .011 : .016)) * lerp(1, .74, me.ads) * lerp(1, .82, me.crouch) * (g.quiet ? .86 : 1), up = G.up[Math.min(n, G.up.length - 1)] * rnd(.88, 1.12) * calm / 1000, side = (G.side[n % G.side.length] + rnd(-1.3, 1.3)) * calm / 1000;
    r.up += up; r.side -= side; r.back += up * (1 - G.keep); r.still = 0; r.heat = Math.min(G.cap, r.heat + G.heat * lerp(1, .42, me.ads)); r.slide = 1; r.smoke = Math.min(1, r.smoke + (g.quiet ? .14 : .085));
    const k = lerp(1, .55, me.ads); list.back.v += G.back * calm; list.rise.v += G.rise * calm * lerp(1, .3, me.ads); list.roll.v += rnd(-1, 1) * 1.5 * k; list.side.v += (rnd(-.5, .5) - side * 40) * .12 * k; list.nod.v += rnd(-.12, .12) * opt.bob;
  }
  // The cone a shot can go into. The first aimed shot of someone standing still goes where the sight points
  function spread(gun, g, me) { const G = GUNS[gun], v = Math.hypot(me.vel.x, me.vel.z), a = me.ads ** 2; return (lerp(G.hip * (g.spread < .0065 && gun === 'pistol' ? .85 : 1), G.aim, a) + v * lerp(.0042, .0011, a)) * lerp(1, .72, me.crouch) + r.heat; }
  // ---------- Reloading. The old magazine comes out, the new one goes in, and an empty gun is made ready. Stopped half-way, it goes on from there ----------
  const STAGE = { rifle: { out: .3, in: .74, end: 1, empty: .62 }, pistol: { out: .24, in: .7, end: 1, empty: .34 } }, bare = { rifle: false, pistol: false };
  let load = null;
  function start(gun, g, a, me) {
    if (load || a[0] > g.mag || a[0] === g.mag + (C.chamber ? 1 : 0) || a[0] === g.mag && !bare[gun] || !a[1] && !bare[gun]) return false;
    const T = STAGE[gun], empty = !a[0]; load = { gun, t: bare[gun] ? T.out * g.reload : 0, len: g.reload + (empty ? T.empty : 0), base: g.reload, empty, done: bare[gun] ? 1 : 0 }; me.reload = load.len - load.t; Sfx.play('cloth', { vol: .35 }); return true;
  }
  function stop(me) { load = null; me.reload = 0; }
  function reloading(dt, g, a, me) {
    if (!load) { me.reload = 0; return; } const T = STAGE[load.gun], q = load; q.t += dt; me.reload = Math.max(.0001, q.len - q.t); const f = q.t / q.base;
    if (q.done === 0 && f >= T.out) { q.done = 1; Sfx.play('magout', { vol: .8 }); const one = Math.min(1, a[0]); a[1] += a[0] - one; a[0] = one; bare[q.gun] = true; }
    if (q.done === 1 && f >= T.in) { q.done = 2; Sfx.play('magin', { vol: .9 }); const n = Math.min(g.mag, a[1]); a[0] += n; a[1] -= n; bare[q.gun] = false; list.rise.v += .9; list.drop.v += .12; }
    if (q.done === 2 && q.empty && q.t >= q.base + T.empty * .35) { q.done = 3; Sfx.play(q.gun === 'rifle' ? 'bolt' : 'rack', { vol: .9 }); r.slide = Math.max(r.slide, .3); list.back.v -= .5; list.roll.v += .9; }
    if (q.t >= q.len) stop(me);
  }
  // Where the hand, the magazine and the gun are: pull = how far the magazine is out, reach = the hand on the slide or the bolt catch, tip = how far the gun is turned to see it
  const S = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, pose = { pull: 0, reach: 0, tip: 0, locked: false };
  function posed(gun, a) {
    const p = pose; p.locked = !a[0] && !(load && load.done === 3) || !!load && load.empty && load.done < 3; if (!load) { p.pull = bare[gun] ? 1 : 0; p.reach = p.tip = 0; return p; }
    const T = STAGE[load.gun], f = load.t / load.base, e = load.t - load.base; p.pull = S(f, T.out - .06, T.out + .14) * (1 - S(f, T.in - .2, T.in)); p.tip = S(f, 0, .16) * (1 - (load.empty ? S(e, T_(load) * .55, T_(load)) : S(f, .82, 1))); p.reach = load.empty ? S(f, T.in + .06, 1) * (1 - S(e, T_(load) * .5, T_(load) * .95)) : 0; return p;
  }
  const T_ = q => q.len - q.base;
  // ---------- Fire at the muzzle: a star seen from behind, tongues to the sides, a glow and thin smoke ----------
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tongue = (x, a, l, w, k) => { x.save(); x.rotate(a); const g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, `rgba(255,244,214,${k})`); g.addColorStop(.28, `rgba(255,190,96,${k * .85})`); g.addColorStop(.7, `rgba(255,112,32,${k * .32})`); g.addColorStop(1, 'rgba(160,40,8,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -w * .35); x.bezierCurveTo(l * .25, -w, l * .6, -w * .55, l, 0); x.bezierCurveTo(l * .6, w * .55, l * .25, w, 0, w * .35); x.fill(); x.restore(); };
  const stars = [0, 1, 2, 3].map(() => pic(192, 192, (x, n) => { x.translate(n / 2, n / 2); x.globalCompositeOperation = 'lighter'; x.filter = 'blur(1.6px)'; const k = 5 + Math.random() * 3 | 0, a0 = Math.random() * 6; for (let i = 0; i < k; i++) tongue(x, a0 + i / k * 6.283 + rnd(-.3, .3), rnd(44, 88), rnd(7, 15), .8); for (let i = 0; i < 14; i++) tongue(x, rnd(0, 6.283), rnd(20, 62), rnd(1.5, 4), .55); x.filter = 'none'; const g = x.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, 'rgba(255,250,232,1)'); g.addColorStop(.35, 'rgba(255,206,120,.7)'); g.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = g; x.fillRect(-n / 2, -n / 2, n, n); }));
  const jets = [0, 1, 2].map(() => pic(256, 96, (x, w, h) => { x.translate(14, h / 2); x.globalCompositeOperation = 'lighter'; x.filter = 'blur(1.8px)'; tongue(x, 0, rnd(170, 226), rnd(17, 25), .95); for (let i = 0; i < 7; i++) tongue(x, rnd(-.24, .24), rnd(70, 190), rnd(3, 9), .5); }));
  const lit = (map, k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k * .82, k * .62), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: true });
  function fire() { // one flash; there are a few, for you and for others
    const g = new THREE.Group(), star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lit(stars[0], 3.6)), long = new THREE.PlaneGeometry(1, .38).translate(.47, 0, 0).rotateY(Math.PI / 2), a = new THREE.Mesh(long, lit(jets[0], 3)), b = new THREE.Mesh(long, a.material), side = new THREE.Mesh(new THREE.PlaneGeometry(1, .3).translate(.47, 0, 0), lit(jets[1], 2.6)), other = new THREE.Mesh(side.geometry, side.material); b.rotation.z = Math.PI / 2; other.rotation.z = Math.PI; g.add(star, a, b, side, other); g.visible = false; g.traverse(o => { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 4; }); return { g, star, a, b, side, other, t: 0 };
  }
  const mine = fire(), theirs = [fire(), fire(), fire()]; rig.add(mine.g); for (const f of theirs) scene.add(f.g); let turn = 0;
  function burst(f, size, brake, quiet) { f.g.visible = true; f.t = .034; f.star.material.map = stars[Math.random() * 4 | 0]; f.a.material.map = jets[Math.random() * 3 | 0]; f.star.rotation.z = Math.random() * 6.283; const s = size * rnd(.8, 1.2); f.star.scale.setScalar(s); f.a.scale.set(s, s, s * rnd(.9, 1.5)); f.b.scale.copy(f.a.scale); f.side.visible = f.other.visible = !!brake; const w = s * rnd(.8, 1.1); f.side.scale.setScalar(w); f.other.scale.setScalar(w); f.a.visible = f.b.visible = !quiet; }
  function atMuzzle(g, ads, brake) { // smaller while aiming, so that it does not hide the target
    const m = g.model; mine.g.position.copy(m.muzzle).applyQuaternion(m.quaternion).add(m.position); mine.g.quaternion.copy(m.quaternion); burst(mine, (g.quiet ? .05 : m === C.GUN.pistol.model ? .2 : .27) * lerp(1, .6, ads), brake, g.quiet); return tmp.copy(mine.g.position).applyMatrix4(rig.matrixWorld); }
  function other(p, dir) { const f = theirs[turn = (turn + 1) % theirs.length]; f.g.position.copy(p); f.g.lookAt(tmp2.copy(p).sub(dir)); burst(f, .34, false, false); }
  // ---------- Empty cases: they fly out to the right, bounce and lie there ----------
  const N = 40, brass = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042, .0046, .034, 8), new THREE.MeshStandardMaterial({ color: '#b98a3c', roughness: .32, metalness: .95 }), N), cases = Array.from({ length: N }, () => ({ p: V(0, -9, 0), v: V(), r: new THREE.Euler(), w: V(), t: 0, on: false })), mx = new THREE.Matrix4(), q0 = new THREE.Quaternion(), one = V(1, 1, 1); let next = 0; brass.frustumCulled = false; brass.castShadow = false; for (let i = 0; i < N; i++) brass.setMatrixAt(i, mx.makeTranslation(0, -9, 0)); scene.add(brass);
  function eject(g, gun, vel) { const c = cases[next = (next + 1) % N], m = g.model; m.updateWorldMatrix(true, false); c.p.set(.018, gun === 'rifle' ? .075 : .062, gun === 'rifle' ? -.1 : -.06).applyMatrix4(m.matrixWorld); c.v.set(rnd(1.5, 2.3), rnd(1, 1.7), rnd(-.1, .5)).applyQuaternion(cam.quaternion).add(vel); c.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); c.w.set(rnd(-24, 24), rnd(-24, 24), rnd(-24, 24)); c.on = true; c.t = 0; c.k = gun === 'rifle' ? 1 : .62; }
  function casesFly(dt) { let any = false; cases.forEach((c, i) => { if (!c.on) return; any = true; c.t += dt; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt; if (c.p.y < .006) { c.p.y = .006; if (Math.abs(c.v.y) > .5) { if (c.t < 1.6) hear('case', c.p, .28); c.v.y *= -.36; c.v.x *= .55; c.v.z *= .55; c.w.multiplyScalar(.5); } else { c.on = false; c.r.set(Math.PI / 2, c.r.y, 0); } } if (c.t > 4) c.on = false; brass.setMatrixAt(i, mx.compose(c.p, q0.setFromEuler(c.r), one.set(1, c.k, 1))); }); if (any) brass.instanceMatrix.needsUpdate = true; }
  // ---------- Hit marks: white for a hit, sand for the head, red for the last one ----------
  let markT = 0; function hit(kind) { const e = $('hit'); if (opt.hits === 'off' || opt.hits === false) return; e.className = kind; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; markT = kind === 'kill' ? .34 : .2; e.style.opacity = 1; if (kind === 'kill') Sfx.play('hitkill', { vol: .5 }); else Sfx.play(kind === 'head' ? 'hithead' : 'hitmark', { vol: .45 }); }
  // ---------- Walking. Two steps make one swing: the head sinks when a foot lands, moves over the standing leg, and the gun follows late ----------
  const w = { a: 0, k: 0, foot: 1, x: 0, y: 0, roll: 0, nod: 0, yaw: 0, vx: 0, vz: 0, breath: 0 };
  function walk(dt, me, running, ix, iz, step) {
    const v = Math.hypot(me.vel.x, me.vel.z), pace = lerp(lerp(.98, 1.32, me.sprint), .7, me.crouch); w.k = lerp(w.k, clamp(v / 2.6), 1 - Math.exp(-dt * 9)); const was = Math.floor(w.a / Math.PI); w.a += v / pace * Math.PI * dt;
    if (Math.floor(w.a / Math.PI) !== was && v > .5) { w.foot = -w.foot; const hard = lerp(lerp(.55, 1, clamp(v / 3.4)), 1.75, me.sprint) * lerp(1, .4, me.crouch); step(); list.drop.v -= .2 * hard; list.nod.v -= .1 * hard; list.roll.v += w.foot * .16 * hard; list.rise.v -= .22 * hard; list.tilt.v += w.foot * .035 * hard; }
    const calm = lerp(1, .3, me.ads), b = opt.bob, amp = w.k * lerp(1, 1.7, me.sprint) * lerp(1, .6, me.crouch); w.breath += dt * lerp(1.45, 2.6, me.sprint);
    // weight goes against a change of speed
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), ax = (me.vel.x - w.vx) / Math.max(dt, .004), az = (me.vel.z - w.vz) / Math.max(dt, .004); w.vx = me.vel.x; w.vz = me.vel.z; list.lagX.v -= clamp(ax * c - az * s, -26, 26) * dt * .05; list.lagZ.v -= clamp(ax * s + az * c, -26, 26) * dt * .05;
    w.x = Math.sin(w.a) * .013 * amp * b * calm; w.y = (-Math.abs(Math.cos(w.a)) * .02 + .012) * amp * b * calm + list.drop.x * b * calm + Math.sin(w.breath) * .0016 * b; w.roll = (Math.sin(w.a) * .0036 * amp + list.tilt.x) * b * calm - ix * .013 * w.k * b * calm; w.nod = (Math.sin(w.a * 2) * .0017 * amp + list.nod.x * .32) * b * calm; w.yaw = Math.sin(w.a) * .0016 * amp * b * calm; return w;
  }
  // The gun in the hands while walking and shooting: added to its place and turn
  const hand = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  function hands(me) {
    const A = me.ads, h = lerp(1, .12, A), a = w.a - .35, amp = w.k * lerp(1, 2, me.sprint); hand.x = Math.sin(a) * .0085 * amp * h + list.lagX.x * lerp(1, .2, A) + list.side.x * lerp(1, .3, A); hand.y = -Math.abs(Math.cos(a)) * .008 * amp * h + list.drop.x * .35 * h + Math.sin(w.breath) * .0016 * lerp(1, .3, A); hand.z = list.back.x * lerp(1, .8, A) + list.lagZ.x * lerp(1, .2, A);
    hand.rx = list.rise.x * lerp(1, .24, A) + Math.sin(a * 2) * .006 * amp * h; hand.ry = Math.sin(a) * .012 * amp * h + list.lagX.x * .8 * h; hand.rz = list.roll.x * lerp(1, .35, A) + Math.sin(a) * .01 * amp * h; return hand;
  }
  // Runs even when you are not walking about: drone, camera under a door, the end
  function fx(dt) { for (const f of [mine, ...theirs]) if (f.g.visible && (f.t -= dt) <= 0) f.g.visible = false; casesFly(dt); }
  // ---------- Every picture ----------
  function update(dt, me, g) {
    run(dt); r.still += dt; const G = GUNS[me.gun]; if (r.still > (me.gun === 'rifle' ? .2 : .34)) r.n = 0; r.slide *= Math.exp(-dt * 24); r.heat = Math.max(0, r.heat - dt * G.cool * (r.still > .09 ? 1 : .25));
    // the kick arrives over a few hundredths of a second, part of it goes back by itself when the firing stops
    const k = 1 - Math.exp(-dt * 34), u = r.up * k, s = r.side * k; r.up -= u; r.side -= s; { const was = me.pitch; me.pitch = clamp(was + u, -1.45, 1.45); r.back = Math.max(0, r.back - Math.max(0, was + u - me.pitch)); } me.yaw += s; if (r.still > .17 && r.back > 0) { const b = r.back * (1 - Math.exp(-dt * 7.5)); r.back -= b; me.pitch -= b; }
    r.smoke = Math.max(0, r.smoke - dt * .32); if (r.smoke > .42 && r.still > .12 && (r.wisp -= dt) <= 0) { r.wisp = .07; tmp.copy(g.model.muzzle).applyQuaternion(g.model.quaternion).add(g.model.position).applyMatrix4(rig.matrixWorld); puff(tmp, '#a9b0b8', .018, .9, tmp2.set(rnd(-.03, .03), .32, rnd(-.03, .03)), 4, .13 * r.smoke); }
    if (markT > 0 && (markT -= dt) <= 0) { $('hit').style.opacity = 0; $('hit').className = ''; }
  }
  // Pulling the mouse down against the climb counts: that part does not come back a second time
  const held = d => { if (d < 0 && r.back > 0) r.back = Math.max(0, r.back + d); };
  function reset(me) { load = null; bare.rifle = bare.pistol = false; Object.assign(r, { n: 0, still: 9, up: 0, side: 0, back: 0, heat: 0, slide: 0, smoke: 0 }); for (const s of Object.values(list)) s.x = s.v = 0; for (const f of [mine, ...theirs]) f.g.visible = false; markT = 0; $('hit').className = ''; $('hit').style.opacity = 0;
    for (const k in C.GUN) { const m = C.GUN[k].model; m.mag.visible = true; m.mag.position.set(0, 0, 0); if (m.slide) m.slide.position.z = 0; if (m.bolt) m.bolt.position.z = 0; } cases.forEach((c, i) => { c.on = false; brass.setMatrixAt(i, mx.makeTranslation(0, -9, 0)); }); brass.instanceMatrix.needsUpdate = true; w.vx = w.vz = 0; if (me) me.reload = 0; }
  return { fx, fired, spread, start, stop, reloading, posed, atMuzzle, other, eject, hit, walk, hands, update, held, reset, get slide() { return r.slide; }, stroke: gun => GUNS[gun].stroke, get heat() { return r.heat; }, get shots() { return r.n; }, bare, get load() { return load; }, list };
};
