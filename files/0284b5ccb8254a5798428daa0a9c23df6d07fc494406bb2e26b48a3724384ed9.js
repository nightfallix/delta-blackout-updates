// People: scanned, rigged figures from the Microsoft Rocketbox library (MIT licence, see assets/LICENSE.txt) moved by recorded clips.
// On top of the clips: arms that reach for the gun, a chest that turns to the target, and a body that falls by its own weight.
// A person stands at 0,0,0 and faces +z. Lengths are metres.
const People = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, BASE = 'assets/';
  const KIT = { heavy: { file: 'ops', size: 1.08, armed: true }, ops: { file: 'ops', armed: true }, hood: { file: 'hood', armed: true }, jumper: { file: 'jumper', armed: true }, nadia: { file: 'nadia', female: true }, owen: { file: 'owen' }, arms: { file: 'arms' }, captain: { file: 'captain', calm: 0 }, trooper: { file: 'trooper', calm: 1 }, trooper2: { file: 'trooper', calm: 0 }, scout: { file: 'scout', calm: 1 }, scout2: { file: 'scout', calm: 0 }, mateA: { file: 'trooper', armed: true, ours: true }, mateB: { file: 'scout', armed: true, ours: true } };
  const rigs = {}, moves = {}, mats = {}; let texl;
  // Close up detail: the weave of cloth in red and green, pores of skin in blue and alpha. Both are slopes, so they bend the light
  let grainTex; function grain() {
    if (grainTex) return grainTex; const n = 256, h = new Float32Array(n * n), w = new Float32Array(n * n), px = new Uint8Array(n * n * 4), R = Math.random;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (x >> 3) + (y >> 3) & 1; w[y * n + x] = (a ? Math.sin((x % 8 + .5) / 8 * Math.PI) : Math.sin((y % 8 + .5) / 8 * Math.PI)) * 1.1 + R() * .35; }
    for (let i = 0; i < 1500; i++) { const cx = R() * n | 0, cy = R() * n | 0, q = 2 + R() * 3.5, d = .5 + R() * .9; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const l = Math.hypot(x, y) / q; if (l < 1) h[((cy + y + n) % n) * n + (cx + x + n) % n] -= d * (1 - l * l); } }
    const at = (f, x, y) => f[((y + n) % n) * n + (x + n) % n], b = v => Math.max(0, Math.min(255, 128 + v * 60)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px.set([b(at(w, x - 1, y) - at(w, x + 1, y)), b(at(w, x, y - 1) - at(w, x, y + 1)), b(at(h, x - 1, y) - at(h, x + 1, y)), b(at(h, x, y - 1) - at(h, x, y + 1))], (y * n + x) * 4);
    const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return grainTex = t;
  }
  // Light goes a little way into skin and comes out red; cloth has a soft edge; eyes are wet
  function alive(m, name) {
    const head = name.endsWith('_head'), eye = head ? name === 'm158_head' ? 'vec3(.5,.94,.045)' : 'vec3(.262,.07,.05)' : 'vec3(9.,9.,.01)', many = head ? '26.' : /body/.test(name) ? '70.' : '44.';
    m.onBeforeCompile = q => {
      q.uniforms.grainT = { value: grain() }; let f = q.fragmentShader; const put = (a, b) => { if (!f.includes(a)) throw Error('shader: ' + a); f = f.replace(a, b); };
      put('#include <common>', '#include <common>\nuniform sampler2D grainT;float skinK=0.,eyeK=0.;');
      put('#include <map_fragment>', `#include <map_fragment>
        { vec3 k=diffuseColor.rgb; skinK=smoothstep(.56,.72,(k.r-k.b)/max(k.r,.004))*smoothstep(.02,.07,k.r); vec3 e=${eye}; eyeK=1.-smoothstep(e.z,e.z*1.25,distance(vMapUv,e.xy)); skinK*=1.-eyeK; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.72,eyeK); vec3 sk=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.74)*.62; diffuseColor.rgb=mix(diffuseColor.rgb,sk,skinK); }`);
      put('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(roughnessFactor*.78,.4,.62),skinK);roughnessFactor=mix(roughnessFactor,.07,eyeK);');
      put('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec4 g=texture2D(grainT,vNormalMapUv*${many})*2.-1.; normal=normalize(normal+tbn*vec3(mix(g.rg*.34,g.ba*.2,skinK)*(1.-eyeK),0.)); }`);
      put('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
        { float d=dot(geometryNormal,directLight.direction); vec3 w=vec3(.3,.1,.05); reflectedLight.directDiffuse+=skinK*max(clamp((d+w)/(1.+w),0.,1.)-dotNL,0.)*directLight.color*BRDF_Lambert(material.diffuseColor);
          float rim=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),3.); reflectedLight.directDiffuse+=(1.-skinK)*(1.-eyeK)*rim*.45*irradiance*BRDF_Lambert(material.diffuseColor); }`));
      q.fragmentShader = f;
    }; m.customProgramCacheKey = () => 'alive' + eye + many;
  }
  const wants = { m158_equipment: { roughness: .9 } };
  function material(name) {
    if (mats[name]) return mats[name]; const see = name.endsWith('_opacity'), get = (k, x = 'jpg') => { const t = texl.load(`${BASE}${name}_${k}.${x}`); t.anisotropy = 8; return t; }, m = new THREE.MeshStandardMaterial({ name, map: get('color', see ? 'png' : 'jpg'), roughness: 1, envMapIntensity: .8, ...(see ? { transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .8 } : { normalMap: get('normal'), roughnessMap: get('rough') }), ...wants[name] });
    m.map.colorSpace = THREE.SRGBColorSpace; if (!see && !/pistol|helmet/.test(name)) alive(m, name); return mats[name] = m;
  }
  async function load(manager) {
    texl = new THREE.TextureLoader(manager); const gl = new THREE.GLTFLoader(manager);
    const all = Object.keys(KIT).map(k => KIT[k].file).filter((f, i, a) => a.indexOf(f) === i).map(async f => { const g = (await gl.loadAsync(`${BASE}${f}.glb`)).scene; g.traverse(o => { if (o.isMesh) { o.material = material(o.material.name); o.castShadow = o.receiveShadow = true; o.geometry.computeBoundingSphere(); o.geometry.boundingSphere.radius *= 1.7; } }); rigs[f] = g; });
    const raw = await (await fetch(BASE + 'moves.json')).json(); for (const k in raw) { const m = raw[k], s = atob(m.q), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); moves[k] = { ...m, q: new Int16Array(u.buffer), at: Object.fromEntries(m.bones.map((b, i) => [b, i])), dur: m.n / m.fps }; } await Promise.all(all);
  }
  // Reads one bone from a clip at a time between two frames
  const qa = Q(), qb = Q(), qc = Q(), qd = Q(), a = V(), b = V(), c = V(), n = V(), m4 = new THREE.Matrix4();
  function read(m, i, t, out) { const f = ((t % m.dur) + m.dur) % m.dur * m.fps, k = Math.min(m.n - 1, f | 0), o = (i * (m.n + 1) + k) * 4, q = m.q; out.set(q[o], q[o + 1], q[o + 2], q[o + 3]); qd.set(q[o + 4], q[o + 5], q[o + 6], q[o + 7]); return out.normalize().slerp(qd.normalize(), f - k); }
  const height = (m, t) => { const f = ((t % m.dur) + m.dur) % m.dur * m.fps, k = Math.min(m.n - 1, f | 0); return lerp(m.y[k], m.y[k + 1], f - k); };

  const LIMBS = ['L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand'], basis = (x, y) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(), Y = Z.clone().cross(X); return Q().setFromRotationMatrix(m4.makeBasis(X, Y, Z)); };
  function rig(kind) {
    const k = KIT[kind], root = new THREE.Group(), g = THREE.cloneRig(rigs[k.file]), B = {}, rest = {}; g.scale.setScalar(.01 * (k.size || 1)); root.add(g); g.traverse(o => { if (/^Bip01/.test(o.name)) { B[o.name.replace(/^Bip01_?/, '') || 'Root'] = o; rest[o.name.replace(/^Bip01_?/, '') || 'Root'] = o.quaternion.clone(); } if (o.isSkinnedMesh) { o.boundingSphere = o.geometry.boundingSphere.clone(); } });
    root.updateMatrixWorld(true); const face = { down: V(0, -1, .12), at: {} }; { const i = B.Head.getWorldQuaternion(Q()).invert(); face.down.applyQuaternion(i); for (const n of ['LEyeBlinkTop', 'REyeBlinkTop', 'LEyeBlinkBottom', 'REyeBlinkBottom', 'LInnerEyebrow', 'RInnerEyebrow', 'LMouthCorner', 'RMouthCorner']) if (B[n]) face.at[n] = B[n].position.clone(); }
    const p = o => V().setFromMatrixPosition(o.matrixWorld), hand = {};
    for (const s of ['L', 'R']) { // which way the fingers and the palm point, seen from the hand bone; and how each finger folds
      const h = B[s + '_Hand'], f = p(B[s + '_Finger2']).sub(p(h)).normalize(), across = p(B[s + '_Finger4']).sub(p(B[s + '_Finger1'])).normalize(), palm = f.clone().cross(across).multiplyScalar(s === 'L' ? 1 : -1).normalize(), inv = h.getWorldQuaternion(Q()).invert(); if (palm.y > 0) palm.negate();
      hand[s] = { q: basis(f.clone().applyQuaternion(inv), palm.clone().applyQuaternion(inv)).invert(), fold: {} }; const axis = f.clone().cross(palm).normalize();
      for (let i = 0; i < 5; i++) for (const j of ['', '1', '2']) { const x = `${s}_Finger${i}${j}`, w = B[x].getWorldQuaternion(Q()).invert(); hand[s].fold[x] = i ? axis.clone().applyQuaternion(w) : palm.clone().cross(f).add(across.clone().multiplyScalar(-.9)).normalize().applyQuaternion(w); }
    }
    return { root, g, B, rest, hand, face, size: k.size || 1 };
  }
  const pos = (o, v) => v.setFromMatrixPosition(o.matrixWorld);
  // Turns a bone in the world so that it keeps its own twist
  const turn = (o, q) => { o.parent.getWorldQuaternion(qa).invert(); o.getWorldQuaternion(qb).premultiply(q); o.quaternion.copy(qa.multiply(qb)); o.updateWorldMatrix(false, true); };
  const A = V(), E = V(), H = V(), T = V(), P = V(), qt = Q(), qw = Q();
  // Shoulder and elbow bend until the wrist is at T; the elbow goes towards the pole
  function reach(r, s, target, pole, quat, k = 1) {
    const up = r.B[s + '_UpperArm'], lo = r.B[s + '_Forearm'], h = r.B[s + '_Hand']; const u0 = up.quaternion.clone(), l0 = lo.quaternion.clone(), h0 = h.quaternion.clone(); pos(up, A); pos(lo, E); pos(h, H); const L1 = A.distanceTo(E), L2 = E.distanceTo(H);
    n.copy(target).sub(A); const d = clamp(n.length(), .12, L1 + L2 - .003); n.normalize(); T.copy(A).addScaledVector(n, d); const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); P.copy(pole).addScaledVector(n, -pole.dot(n)).normalize(); c.copy(A).addScaledVector(n, x).addScaledVector(P, y);
    turn(up, qt.setFromUnitVectors(a.copy(E).sub(A).normalize(), b.copy(c).sub(A).normalize())); pos(lo, E); pos(h, H); turn(lo, qt.setFromUnitVectors(a.copy(H).sub(E).normalize(), b.copy(T).sub(E).normalize()));
    if (quat) { h.parent.getWorldQuaternion(qa).invert(); h.quaternion.copy(qa.multiply(quat)); h.updateWorldMatrix(false, true); } if (k < 1) { up.quaternion.slerp(u0, 1 - k); lo.quaternion.slerp(l0, 1 - k); h.quaternion.slerp(h0, 1 - k); up.updateWorldMatrix(false, true); }
  }
  const curl = (r, s, amounts, thumb = .5, spread = 0) => { for (let i = 0; i < 5; i++) ['', '1', '2'].forEach((j, n) => { const x = `${s}_Finger${i}${j}`, f = i ? amounts[i - 1] * [.95, 1.25, .8][n] : thumb * [.35, .7, .8][n]; r.B[x].quaternion.copy(r.rest[x]).multiply(qa.setFromAxisAngle(r.hand[s].fold[x], f)); }); };
  // How the hands lie on a gun, in the gun's own space: wrist place, finger direction, palm direction
  const HOLD = { R: { at: V(.028, -.052, .105), f: V(-.12, -.28, -1), p: V(-1, .05, .1), curl: [.35, 1.15, 1.2, 1.2], thumb: .7 }, L: { at: V(-.052, -.028, -.2), f: V(.42, .1, -1), p: V(.55, .85, .1), curl: [.95, 1, 1.05, 1.1], thumb: .3 }, pR: { at: V(.024, -.055, .1), f: V(-.1, -.22, -1), p: V(-1, .02, .08), curl: [.3, 1.1, 1.2, 1.2], thumb: .55 }, pL: { at: V(-.058, -.085, .062), f: V(.42, .06, -1), p: V(1, .12, .3), curl: [.95, 1, 1, 1.05], thumb: .3 } };
  for (const k in HOLD) HOLD[k].q = basis(HOLD[k].f, HOLD[k].p);
  const gq = Q(); function grip(r, s, gun, h, pole, k = 1, off) { a.copy(h.at); if (off) a.add(off); const t = gun.localToWorld(a).clone(); gun.getWorldQuaternion(gq); reach(r, s, t, pole, qw.copy(gq).multiply(h.q).multiply(r.hand[s].q), k); curl(r, s, h.curl, h.thumb); }

  function person(kind) {
    const r = rig(kind), k = KIT[kind], x = k.female ? 'f_' : 'm_', me = { ...r, kind, armed: !!k.armed, fall: 0, kneel: 0, aim: 0, hit: 0, run: 0, t: Math.random() * 20, walk: Math.random(), turn: Math.random() < .5 ? 1 : -1, back: 1, body: null, clips: { idle: moves[k.calm !== undefined ? ['m_idle_neutral_01', 'm_idle_look_around_01'][k.calm] : k.armed ? ['m_idle_neutral_01', 'm_idle_neutral_03'][Math.random() * 2 | 0] : x + 'idle_nervous_01'], walk: moves[x + 'walk_neutral_01'], run: moves[k.female ? 'f_run_neutral_01' : k.armed ? 'm_run_slow_01' : 'm_run_neutral_01'], low: moves[x + 'crouch_idle'] }, dispose() { r.g.traverse(o => o.isSkinnedMesh && o.skeleton.dispose()); } };
    const blob = new THREE.Mesh(blobGeo ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat ||= new THREE.MeshBasicMaterial({ map: Surf.soft(), color: 0, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); blob.position.y = .03; blob.renderOrder = 2; me.root.add(blob); me.blob = blob;
    if (me.armed) { me.gun = Models.rifle(!!k.ours); me.root.add(me.gun); } pose(me, 0, 0); return me;
  }
  let blobGeo, blobMat; const SPINE = ['Spine', 'Spine1', 'Spine2'], up = V(0, 1, 0), sideV = V(), pole = V(), rootQ = Q();
  // speed: m/s forward. dt moves the clips along. aim 0..1 raises the gun; pitch tips it at the target
  // Blinks, eyes that move, a mouth that talks, a head that follows what it looks at
  const lk = V(), sideW = V(), hq = Q();
  function faceUp(p, dt) {
    const B = p.B, f = p.face; if (!B.LEye || !f) return; p.root.getWorldQuaternion(hq); sideW.set(1, 0, 0).applyQuaternion(hq);
    let ya = 0, pi = 0; if (p.look) { pos(B.Head, lk); lk.subVectors(p.look, lk).applyQuaternion(hq.invert()); ya = Math.atan2(lk.x, lk.z); pi = -Math.atan2(lk.y - .08, Math.hypot(lk.x, lk.z)); if (Math.abs(ya) > 1.7) ya = pi = 0; }
    const k = 1 - Math.exp(-dt * 5); f.y = lerp(f.y || 0, clamp(ya, -.95, .95), k); f.x = lerp(f.x || 0, clamp(pi, -.4, .4), k); if (!p.armed || p.aim < .1) { turn(B.Neck, qt.setFromAxisAngle(up, f.y * .35)); turn(B.Head, qt.setFromAxisAngle(up, f.y * .45)); turn(B.Head, qt.setFromAxisAngle(sideW, f.x * .8)); }
    if ((f.dart = (f.dart || 0) - dt) < 0) { f.dart = .5 + Math.random() * 2.2; f.ex = (Math.random() - .5) * (p.look ? .08 : .4); f.ey = (Math.random() - .5) * .12; } for (const s of ['L', 'R']) { const e = B[s + 'Eye']; e.quaternion.copy(p.rest[s + 'Eye']); turn(e, qt.setFromAxisAngle(up, (f.ex || 0) + f.y * .15)); turn(e, qt.setFromAxisAngle(sideW, f.ey || 0)); }
    if ((f.next = (f.next ?? Math.random() * 4) - dt) < 0) { f.next = 1.8 + Math.random() * 4; f.shut = .17; } f.shut = Math.max(0, (f.shut || 0) - dt); const c = p.closed ? 1 : Math.sin(f.shut / .17 * Math.PI); for (const n in f.at) { const o = B[n]; o.position.copy(f.at[n]); if (n.endsWith('Top')) o.position.addScaledVector(f.down, c * .8); else if (n.endsWith('Bottom')) o.position.addScaledVector(f.down, -c * .32); else if (n.endsWith('brow')) o.position.addScaledVector(f.down, (p.angry || 0) * .4 - (p.scared ? .35 : 0)); }
    if (B.MJaw) { const talk = p.talk ? Math.max(0, Math.sin(p.t * 17) * .5 + Math.sin(p.t * 11.3) * .5 + .15) * .13 : 0; f.jaw = lerp(f.jaw || 0, talk, 1 - Math.exp(-dt * 22)); B.MJaw.quaternion.copy(p.rest.MJaw); if (f.jaw > .001) turn(B.MJaw, qt.setFromAxisAngle(sideW, f.jaw)); }
  }
  function pose(p, dt, speed, pitch = 0) { body(p, dt, speed, pitch); if (!p.fall) faceUp(p, dt); }
  function body(p, dt, speed, pitch = 0) {
    if (p.fall) return drop(p, dt); p.t += dt; p.hit *= Math.exp(-dt * 6); const { B, clips: C } = p, k = 1 - Math.exp(-dt * 9), size = p.size; p.run = lerp(p.run, speed > .05 ? 1 : 0, dt ? k : 1); p.fast = lerp(p.fast ?? 0, clamp((speed - C.walk.speed) / (C.run.speed - C.walk.speed)), dt ? k : 1);
    p.walk += dt * speed / size * lerp(1 / (C.walk.speed * C.walk.dur), 1 / (C.run.speed * C.run.dur), p.fast); const tw = p.walk * C.walk.dur, tr = p.walk * C.run.dur;
    for (const name of C.idle.bones) { const o = B[name.replace(/^Bip01_?/, '') || 'Root']; if (!o) continue; read(C.idle, C.idle.at[name], p.t, o.quaternion); if (p.kneel > 0) o.quaternion.slerp(read(C.low, C.low.at[name], p.t, qb), p.kneel); if (p.run > .01) { read(C.walk, C.walk.at[name], tw, qb); if (p.fast > .01) qb.slerp(read(C.run, C.run.at[name], tr, qc), p.fast); o.quaternion.slerp(qb, p.run); } }
    let y = lerp(height(C.idle, p.t), height(C.low, p.t), p.kneel); y = lerp(y, lerp(height(C.walk, tw), height(C.run, tr), p.fast), p.run); B.Root.position.set(0, y - p.aim * 2.5 * (1 - p.run), 0); p.root.updateMatrixWorld(true); p.root.getWorldQuaternion(rootQ); sideV.set(1, 0, 0).applyQuaternion(rootQ);
    if (p.armed) {
      const s = p.aim, q = p.hit; for (const n of SPINE) { turn(B[n], qt.setFromAxisAngle(sideV, (.05 + s * .05 - pitch * s * .8) / 3 - q * .09)); turn(B[n], qt.setFromAxisAngle(up, (-s * .5 + q * .35 * p.turn) / 3)); }
      const w = Math.sin(p.walk * 6.283), g = p.gun; pos(B.Spine2, a); p.root.worldToLocal(a); // the gun hangs on the chest, so it sways with it
      const X = lerp(-.02, -.085, s), Y = lerp(-.08, .185, s) + Math.sin(p.t * 1.7) * .003, Z = lerp(.27, .27, s); g.position.set(a.x * .8 + X, a.y + Y + w * .006 * p.run, a.z + Z - q * .04); g.rotation.set(0, Math.PI + (1 - s) * .85 + w * .04 * p.run, 0); g.rotateX((1 - s) * -.62 - s * -pitch * 1 + q * .25); g.rotateZ((1 - s) * -.2 + s * .04);
      g.updateWorldMatrix(true, false); grip(p, 'R', g, HOLD.R, pole.set(-.75, -1, -.25).applyQuaternion(rootQ)); grip(p, 'L', g, HOLD.L, pole.set(.7, -1, .1).applyQuaternion(rootQ));
      if (s > .1) turn(B.Head, qt.setFromAxisAngle(up, s * .32)); // eyes stay on the target while the chest is side on
    } else if (p.kneel > .3 || p.scared) { // hands behind the head
      const kk = clamp((p.kneel - .3) / .5); for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1; pos(B.Head, c); T.copy(c).add(b.set(d * .055, .05, -.12).applyQuaternion(rootQ)); reach(p, s, T.clone(), pole.set(d, .15, .1).applyQuaternion(rootQ), qw.copy(rootQ).multiply(basis(V(-d, .5, .1), V(0, .1, 1))).multiply(p.hand[s].q), kk); }
    }
    p.blob.scale.set(.95, 1, .8);
  }

  // ---------- Falling: joints with weight, held together by rods ----------
  const JOINTS = ['Pelvis', 'Neck', 'Head', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'], ID = Object.fromEntries(JOINTS.map((j, i) => [j, i])), RODS = [[0, 1], [0, 9], [0, 12], [9, 12], [1, 3], [1, 6], [3, 6], [3, 9], [6, 12], [3, 12], [6, 9], [0, 3], [0, 6], [1, 9], [1, 12], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]];
  const FAT = [.13, .1, .1, .09, .05, .04, .09, .05, .04, .1, .07, .06, .1, .07, .06], KEEP = [[2, 3, .2], [2, 6, .2], [2, 0, .5], [5, 3, .2], [8, 6, .2], [11, 9, .42], [14, 12, .42], [10, 13, .15], [11, 14, .14], [10, 1, .42], [13, 1, .42]];
  function triad(P, o) { const h = o === 0; a.copy(P[h ? 9 : 3]).sub(P[h ? 12 : 6]); b.copy(P[1]).sub(P[0]); return basis(a, b); }
  function start(p) {
    p.root.updateMatrixWorld(true); const d = { P: [], O: [], q0: {}, d0: {}, len: [], t: 0 }, f = p.push || V(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y)).multiplyScalar(-p.back); for (const j of JOINTS) { const v = pos(p.B[j], V()); d.P.push(v); } const legs = (Math.random() - .5) * .5;
    d.P.forEach((v, i) => { const h = clamp(v.y / 1.6), lim = i === 10 || i === 13; d.O.push(v.clone().addScaledVector(f, -(h * h * 1.15 + .25) / 60).add(V((Math.random() - .5) * .008, 0, (Math.random() - .5) * .008))); if (lim) d.O[i].addScaledVector(V(Math.sin(p.root.rotation.y), 0, Math.cos(p.root.rotation.y)), -(1 + legs) / 60); }); for (const [i, j] of RODS) d.len.push(d.P[i].distanceTo(d.P[j]));
    for (const j of ['Root', 'Spine2', ...JOINTS]) d.q0[j] = p.B[j].getWorldQuaternion(Q()); d.b0 = triad(d.P, 0); d.b1 = triad(d.P, 1); const dir = (i, j) => d.P[j].clone().sub(d.P[i]).normalize(); d.dirs = [['Head', 1, 2, 'Spine2'], ['L_UpperArm', 3, 4, 'Spine2'], ['L_Forearm', 4, 5, 'L_UpperArm'], ['R_UpperArm', 6, 7, 'Spine2'], ['R_Forearm', 7, 8, 'R_UpperArm'], ['L_Thigh', 9, 10, 'Root'], ['L_Calf', 10, 11, 'L_Thigh'], ['R_Thigh', 12, 13, 'Root'], ['R_Calf', 13, 14, 'R_Thigh']].map(([n, i, j, par]) => ({ n, i, j, par, d0: dir(i, j) }));
    d.off = pos(p.B.Root, V()).sub(d.P[0]); if (p.gun) { p.gun.updateWorldMatrix(true, false); d.gv = V(f.x * .7, 1.1, f.z * .7); } return d;
  }
  const local = (o, w) => { o.parent.getWorldQuaternion(qa).invert(); o.quaternion.copy(qa.multiply(w)); o.updateWorldMatrix(false, true); };
  function drop(p, dt) {
    const d = p.ragdoll ||= start(p); if (d.t > 3.2) return; dt = Math.min(dt || 1 / 60, 1 / 30); d.t += dt; const steps = Math.max(1, Math.round(dt * 120)), h = dt / steps, { P, O } = d;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < P.length; i++) { const v = P[i]; a.copy(v).sub(O[i]).multiplyScalar(.994); O[i].copy(v); v.add(a); v.y -= 9.8 * h * h; }
      for (let it = 0; it < 8; it++) { RODS.forEach(([i, j], n) => { a.copy(P[j]).sub(P[i]); const l = a.length() || 1; a.multiplyScalar((l - d.len[n]) / l * .5); P[i].add(a); P[j].sub(a); }); for (const [i, j, m] of KEEP) { a.copy(P[j]).sub(P[i]); const l = a.length() || 1; if (l < m) { a.multiplyScalar((l - m) / l * .5); P[i].add(a); P[j].sub(a); } }
        P.forEach((v, i) => { if (v.y < FAT[i]) { v.y = FAT[i]; O[i].x = lerp(O[i].x, v.x, .12); O[i].z = lerp(O[i].z, v.z, .12); } }); }
      if (!(s & 1)) for (const i of [0, 1, 2, 5, 8, 10, 11, 13, 14]) if (P[i].y < 1.1) { const x = P[i].x, z = P[i].z; World.push(P[i], FAT[i]); }
    }
    const { B } = p, w = {}; w.Root = triad(P, 0).multiply(qc.copy(d.b0).invert()); w.Spine2 = triad(P, 1).multiply(qc.copy(d.b1).invert()); local(B.Root, w.Root.clone().multiply(d.q0.Root)); B.Root.parent.worldToLocal(a.copy(d.off).applyQuaternion(w.Root).add(P[0])); B.Root.position.copy(a); B.Root.updateWorldMatrix(false, true); local(B.Spine2, w.Spine2.clone().multiply(d.q0.Spine2));
    for (const e of d.dirs) { a.copy(e.d0).applyQuaternion(w[e.par]); b.copy(P[e.j]).sub(P[e.i]).normalize(); w[e.n] = Q().setFromUnitVectors(a, b).multiply(w[e.par]); local(B[e.n], w[e.n].clone().multiply(d.q0[e.n])); }
    if (p.gun) { const g = p.gun, o = g.position; if (!d.down) { d.gv.y -= 9.8 * dt; p.root.getWorldQuaternion(qa).invert(); o.add(a.copy(d.gv).multiplyScalar(dt).applyQuaternion(qa)); g.updateWorldMatrix(true, false); a.setFromMatrixPosition(g.matrixWorld); b.copy(a); World.push(a, .3); if (a.distanceToSquared(b) > 1e-8) { d.gv.x = d.gv.z = 0; p.root.worldToLocal(a); o.x = a.x; o.z = a.z; } g.rotation.z += dt * 4; g.rotation.x *= Math.exp(-dt * 6); if (o.y < .035) { o.y = .035; d.down = true; g.rotation.set(0, g.rotation.y, Math.PI / 2); } } }
    p.root.worldToLocal(a.copy(P[0])); p.blob.position.x = a.x; p.blob.position.z = a.z; p.blob.scale.set(1.3, 1, 1.3);
  }

  // Your own arms. They hang from the camera; hold() puts the hands on the gun in use
  function hands() { const r = rig('arms'); r.root.rotation.y = Math.PI; r.root.position.set(0, -1.6, -.09); return r; }
  const L0 = V(), poleL = V(), poleR = V(), cq = Q();
  function hold(r, gun, rifle, off) { r.root.updateWorldMatrix(true, true); r.root.parent.getWorldQuaternion(cq); gun.updateWorldMatrix(true, false); grip(r, 'R', gun, rifle ? HOLD.R : HOLD.pR, poleR.set(.7, -1, .2).applyQuaternion(cq)); grip(r, 'L', gun, rifle ? HOLD.L : HOLD.pL, poleL.set(-.7, -1, .2).applyQuaternion(cq), 1, off); }
  return { load, person, pose, hands, hold, KIT, HOLD, moves, rigs };
})();
Object.assign(Models, { person: People.person, pose: People.pose, hands: People.hands });
