// Materials for the 3D mission. Photo surfaces come from props.js; the others are drawn here in code.
const Surf = (() => {
  const N = 512, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  // Noise that repeats at the edge, so a surface can be tiled
  const tables = {};
  function noise(x, y, cells, seed) {
    const key = cells + ':' + seed; let t = tables[key];
    if (!t) { t = tables[key] = new Float32Array(cells * cells); let s = seed * 7919 + cells * 104729; for (let i = 0; i < t.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; t[i] = s / 4294967296; } }
    x *= cells; y *= cells; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = ((i % cells) + cells) % cells, b = (a + 1) % cells, c = ((j % cells) + cells) % cells, d = (c + 1) % cells;
    return mix(mix(t[c * cells + a], t[c * cells + b], u), mix(t[d * cells + a], t[d * cells + b], u), v);
  }
  const fbm = (x, y, cells, seed, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { s += noise(x, y, cells, seed + i) * a; t += a; a *= .5; cells *= 2; } return s / t; };
  // f(x, y) returns [r, g, b, height, roughness], all 0..1
  function surface(f, { bump = 2, repeat = 1, size = N, ...more } = {}) {
    const c = [0, 1, 2].map(() => { const k = document.createElement('canvas'); k.width = k.height = size; return k; }), d = c.map(k => k.getContext('2d').createImageData(size, size)), H = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const [r, g, b, h, q] = f(x / size, y / size), i = y * size + x, o = i * 4; H[i] = h;
      d[0].data[o] = r * 255; d[0].data[o + 1] = g * 255; d[0].data[o + 2] = b * 255; d[2].data[o] = d[2].data[o + 1] = d[2].data[o + 2] = q * 255; d[0].data[o + 3] = d[1].data[o + 3] = d[2].data[o + 3] = 255;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const at = (a, b) => H[((b + size) % size) * size + (a + size) % size], dx = (at(x - 1, y) - at(x + 1, y)) * bump * 4, dy = (at(x, y + 1) - at(x, y - 1)) * bump * 4, l = Math.hypot(dx, dy, 1), o = (y * size + x) * 4;
      d[1].data[o] = (dx / l * .5 + .5) * 255; d[1].data[o + 1] = (-dy / l * .5 + .5) * 255; d[1].data[o + 2] = (1 / l * .5 + .5) * 255;
    }
    const tex = c.map((k, i) => { k.getContext('2d').putImageData(d[i], 0, 0); const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(repeat); t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
    return new THREE.MeshStandardMaterial({ map: tex[0], normalMap: tex[1], roughnessMap: tex[2], roughness: 1, metalness: 0, ...more });
  }
  const grey = (v, h, q, tint = [1, 1, 1]) => [v * tint[0], v * tint[1], v * tint[2], h, q];
  function brickAt(x, y) { // 8 rows of 4 bricks
    const row = Math.floor(y * 16), sx = x * 8 + (row % 2) * .5, bx = Math.floor(sx) % 8, fx = sx % 1, fy = y * 16 % 1, edge = Math.min(fx * 2.6, (1 - fx) * 2.6, fy, 1 - fy), m = clamp((edge - .05) / .07), id = noise((bx + .5) / 8, (row + .5) / 16, 16, 3), n = fbm(x, y, 32, 5);
    return m < .5 ? grey(.3 + n * .16, .1 + n * .1, .95) : [.33 + id * .16 + n * .1, .16 + id * .07 + n * .07, .13 + id * .04 + n * .05, .6 + n * .3, .78 + n * .2];
  }
  const make = {
    asphalt: () => surface((x, y) => { const n = fbm(x, y, 64, 1, 3), big = fbm(x, y, 5, 9, 3), stone = noise(x, y, 170, 4), crack = Math.abs(fbm(x, y, 6, 21, 5) - .5); const c = crack < .006 ? .4 : 1; return grey((.13 + n * .1 + (stone > .8 ? .09 : 0) + (big - .5) * .1) * c, n * .5 + stone * .4 - (c < 1 ? .5 : 0), .62 + n * .25, [1, 1.01, 1.04]); }, { bump: 1.6, repeat: .28 }),
    brick: () => surface(brickAt, { bump: 2.4, repeat: .5 }),
    concrete: () => surface((x, y) => { const n = fbm(x, y, 9, 11, 6), p = noise(x, y, 90, 2); return grey(.34 + n * .22, n * .5 + (p > .93 ? -.3 : 0), .8 + n * .15, [1, .99, .96]); }, { bump: 1.4, repeat: .4 }),
    tile: () => surface((x, y) => { const fx = x * 4 % 1, fy = y * 4 % 1, e = Math.min(fx, fy, 1 - fx, 1 - fy), i = Math.floor(x * 4) + Math.floor(y * 4), n = fbm(x, y, 7, 31, 5); if (e < .016) return grey(.22, 0, .9); return i % 2 ? grey(.66 + n * .16, .5, .28 + n * .3, [1, .98, .93]) : grey(.36 + n * .16, .5, .3 + n * .3, [.98, 1, 1]); }, { bump: .7, repeat: .42 }),
    floor: () => surface((x, y) => { const fx = x * 2 % 1, fy = y * 2 % 1, e = Math.min(fx, fy, 1 - fx, 1 - fy), n = fbm(x, y, 6, 41, 6), s = noise(x, y, 128, 5); if (e < .006) return grey(.24, 0, .9); return grey(.56 + n * .2 + (s > .82 ? -.12 : 0), .5, .22 + n * .35, [1, .97, .9]); }, { bump: .5, repeat: .4 }),
    // Headquarters: white panels with fine joints, a dark polished floor, a quiet ceiling
    clean: () => surface((x, y) => { const e = Math.min(x, 1 - x), f = Math.min(y, 1 - y), n = fbm(x, y, 5, 71), d = noise(x, y, 170, 9); if (e < .005 || f < .005) return grey(.2, .1, .7); return grey(.70 + n * .05 + d * .012, .55 + n * .05, .42 + n * .16); }, { bump: 1.2, repeat: .8 }),
    slick: () => surface((x, y) => { const e = Math.min(x, 1 - x, y, 1 - y), n = fbm(x, y, 6, 23, 5), s = fbm(x, y, 40, 31, 2); if (e < .004) return [.03, .032, .035, .2, .6]; const k = .135 + n * .05 + (s > .72 ? .05 : 0); return [k * .95, k, k * 1.06, .5, .2 + n * .24]; }, { bump: .8, repeat: .83 }),
    quiet: () => surface((x, y) => { const e = Math.min(x, 1 - x, y, 1 - y), n = noise(x, y, 160, 6); return e < .006 ? grey(.36, .3, .8) : grey(.74 + n * .04, .5 + n * .08, .85); }, { bump: .7, repeat: 1.25 }),
    ceiling: () => surface((x, y) => { const fx = x * 2 % 1, fy = y * 2 % 1, e = Math.min(fx, fy, 1 - fx, 1 - fy), n = noise(x, y, 120, 6); if (e < .03) return grey(.7, .8, .6); return grey(.62 + n * .08 - (n > .85 ? .2 : 0), .4 - (n > .85 ? .3 : 0), .95); }, { bump: 1, repeat: .42 }),
    plaster: () => surface((x, y) => { const n = fbm(x, y, 12, 51, 5); return grey(.58 + n * .12, n * .4, .9, [1, .985, .94]); }, { bump: .8, repeat: .4 }),
    wood: () => surface((x, y) => { const p = Math.floor(y * 6), fy = y * 6 % 1, g = fbm(x * 1 + p * .37, y * 9, 4, 61 + p, 5), k = noise(x, (p + .5) / 6, 6, 8); if (Math.min(fy, 1 - fy) < .03) return grey(.1, 0, 1); return [.42 + g * .24 + k * .05, .29 + g * .18 + k * .03, .17 + g * .12, .4 + g * .5, .78 + g * .15]; }, { bump: 1.5, repeat: .9, size: 256 }),
    card: () => surface((x, y) => { const n = fbm(x, y, 8, 71, 5), t = Math.abs(x - .5) < .06; return t ? [.66, .56, .38, .6, .35] : [.52 + n * .1, .4 + n * .08, .25 + n * .06, n * .3, .92]; }, { bump: .6, repeat: 1, size: 256 }),
    fabric: () => surface((x, y) => { const w = (Math.sin(x * 6.2832 * 40) * Math.sin(y * 6.2832 * 40)) * .5 + .5, n = fbm(x, y, 7, 81, 5); return grey(.78 + n * .3 - .1, w * .12 + n * 1.3, .92); }, { bump: 1.1, repeat: 2, size: 256, vertexColors: true }),
    leaf: () => surface((x, y) => { const n = fbm(x, y, 22, 91, 4), v = noise(x, y, 40, 4); return [.1 + v * .1, .19 + v * .2 + n * .06, .07 + v * .06, n * 1.4, .7]; }, { bump: 5, repeat: 2, size: 256 }),
    steel: () => surface((x, y) => { const n = fbm(x, y, 10, 101, 5), s = noise(x, y * 3, 128, 3); return grey(.6 + n * .25, s * .1 + n * .2, .38 + n * .4); }, { bump: .5, repeat: 1, size: 256, metalness: .75, vertexColors: true })
  };
  const cache = {};
  // Water lies in the dips: a second, much wider picture says how rough the ground is
  function puddles(m) {
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), d = g.createImageData(s, s);
    for (let i = 0; i < s * s; i++) { const x = i % s / s, y = (i / s | 0) / s, n = fbm(x, y, 5, 121, 5), v = mix(.06, .8, clamp((n - .43) / .12)) + noise(x, y, 100, 3) * .08; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v * 255; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(.055); t.anisotropy = 4; m.roughnessMap = t; return m;
  }
  const plain = (color, roughness = .7, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const soft = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return t = new THREE.CanvasTexture(c); }; })();
  return { get: k => cache[k] ||= make[k](), use: (k, m) => cache[k] = m, puddles, plain, soft, noise, fbm, names: Object.keys(make) };
})();
