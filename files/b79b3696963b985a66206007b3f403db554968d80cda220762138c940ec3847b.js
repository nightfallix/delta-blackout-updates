// Night vision: two tubes swing down over the eyes, the picture goes dark and glows up in grainy green. A laser on the gun, and on those of the squad, shows only through them.
const Goggles = C => {
  const ON = .75, OFF = .45, U = C.grade.uniforms, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), V = () => new THREE.Vector3(), ease = k => k * k * (3 - 2 * k), beams = [], a = V(), d = V(), q = V(); let k = 0, was = false, bright = 1;
  // The laser: a thin beam and a dot where it lands
  function beam(i) {
    if (beams[i]) return beams[i]; const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Surf.soft(), color: new THREE.Color(3, 3, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.frustumCulled = false; m.visible = s.visible = false; C.scene.add(m, s); return beams[i] = { m, s };
  }
  function lay(i, from, to, near) { const b = beam(i), l = q.subVectors(to, from).length(); b.m.visible = b.s.visible = l > .2; b.m.position.copy(from); b.m.lookAt(to); b.m.scale.set(near ? .0016 : .004, near ? .0016 : .004, l); b.m.material.opacity = (near ? .2 : .3) + Math.random() * .06; b.s.position.copy(to).addScaledVector(q, -.03 / l); b.s.scale.setScalar(.05 + Math.min(.12, C.cam.position.distanceTo(to) * .006)); }
  function lasers() {
    const me = C.me; let n = 0;
    if (!me.drone && !me.peep && !me.down && me.reload <= 0 && me.swap <= 0 && me.sprint < .3) { C.cam.getWorldDirection(d); const w = World.ray(C.cam.position, d, 60); let t = w.t; for (const z of C.foes) if (!z.dead) { const h = C.hitBody(C.cam.position, d, z, t); if (h) t = h.t; } C.barrel(a); lay(n++, a, q.copy(C.cam.position).addScaledVector(d, t).clone(), true); }
    for (const m of C.mates.values()) { const g = m.body?.gun; if (n > 3 || !g?.muzzle || m.down || m.hp <= 0 || !m.body.root.visible) continue; g.updateWorldMatrix(true, false); a.copy(g.muzzle).applyMatrix4(g.matrixWorld); d.set(0, 0, -1).transformDirection(g.matrixWorld); lay(n++, a, q.copy(a).addScaledVector(d, World.ray(a, d, 40).t).clone()); }
    for (let i = n; i < beams.length; i++) beams[i].m.visible = beams[i].s.visible = false;
  }
  function flip() { C.me.nv = !C.me.nv; Sfx.play(C.me.nv ? 'nvon' : 'nvoff', { vol: .8 }); }
  // Runs before every picture and tells whether the tubes are what we look through
  function update(dt, play) {
    const want = !!C.me?.nv && play; if (!play) k = want ? 1 : 0; else k = clamp(k + (want ? dt / ON : -dt / OFF), 0, 1); const on = k > .45;
    U.nv.value = on ? 1 : 0; U.lid.value = on ? 0 : ease(clamp(k / .45)); U.white.value = C.opt.nvColor === 'white' ? 1 : 0;
    if (on) { if (!was) bright = 0; const up = ease(clamp((k - .45) / .3)); bright = want ? up * (1 + 1.5 * Math.exp(-(((k - .72) / .11) ** 2))) : up; U.gain.value = bright; lasers(); } else if (was) for (const b of beams) b.m.visible = b.s.visible = false;
    was = on; return on;
  }
  return { flip, update, get on() { return was; }, get k() { return k; } };
};
