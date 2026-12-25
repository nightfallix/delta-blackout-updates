// Turns a flat mission layout from maps.js into a 3D place. 32 map pixels are one metre; map y becomes z.
const M = 1 / 32, CELL3 = 40 * M, GW3 = 55, GH3 = 40, WALL = 3.4;
const World = (() => {
  let group = new THREE.Group(), at = 'op';
  const batches = new Map(), solids = [], panes = [], places = {}, mtx = new THREE.Matrix4();
  // Boxes keep their texture the same size whatever their own size is
  function boxGeo(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const [a, b] = size[i / 4 | 0]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
    return g;
  }
  const paint = (g, color) => { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  // Everything that never moves is collected by material and drawn in one go
  function put(mat, geo, x = 0, y = 0, z = 0, ry = 0, color) {
    if (geo.index) geo = geo.toNonIndexed(); if (mat.vertexColors) paint(geo, color ?? '#ffffff');
    geo.applyMatrix4(mtx.makeRotationY(ry).setPosition(x, y, z)); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', ...(mat.vertexColors ? ['color'] : [])].includes(k)) geo.deleteAttribute(k);
    if (!batches.has(mat)) batches.set(mat, []); batches.get(mat).push(geo);
  }
  const box = (mat, x0, y0, z0, x1, y1, z1, color) => put(mat, boxGeo(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, color);
  const cyl = (mat, x, y, z, r, h, color, r2 = r, seg = 12) => put(mat, new THREE.CylinderGeometry(r2, r, h, seg), x, y + h / 2, z, 0, color);
  const block = (x0, z0, x1, z1, h, base = 0, soft = false) => solids.push({ x0, z0, x1, z1, y0: base, y1: h, soft });

  function car(cx, cz, long, seed, van, turned) {
    const ry = turned ? Math.PI / 2 : seed % 2 ? 0 : Math.PI, kinds = ['coupe', 'pickup', 'sport'], n = van ? 'van' : kinds[seed % 3], colors = ['#1b2430', '#4a1518', '#8b8f92', '#1d2b27', '#b4b6b2', '#0f1114', '#2f3a4a'], L = van ? 4.77 : [4.27, 5.05, 4.08][seed % 3], W = van ? 1.9 : [1.83, 1.97, 1.75][seed % 3], a = turned ? L : W, b = turned ? W : L;
    if (!van && seed % 7 === 3) { for (const k of ['covered_car']) Props.add(k, cx, 0, cz, ry); block(cx - (turned ? 2.19 : .9), cz - (turned ? .9 : 2.19), cx + (turned ? 2.19 : .9), cz + (turned ? .9 : 2.19), 1.3); shade(cx, cz, turned ? 5.2 : 2.7, turned ? 2.7 : 5.2, .8); return; }
    carAt(cx, cz, n, colors[(seed >> 2) % colors.length], ry);
  }
  function carAt(cx, cz, n, c, ry = 0) {
    const turned = Math.abs(Math.sin(ry)) > .5, [L, W, low, top, c0, c1] = { coupe: [4.27, 1.83, .84, 1.27, -1.5, .5], pickup: [5.05, 1.97, 1.05, 1.59, -.8, .9], van: [4.77, 1.9, 1.05, 1.66, -2.27, 1.1], sport: [4.08, 1.75, .92, 1.37, -1.6, .7] }[n], a = turned ? L : W, b = turned ? W : L;
    const paintMat = paints[c] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: .42, metalness: .45, clearcoat: 1, clearcoatRoughness: .06 }), mats = { paint: paintMat, glass: Mat.carGlass, trim: Mat.rubber, rim: Mat.rim, lamp: Mat.lampOff, tail: Mat.tail };
    for (const t in Props.cars[n]) put(mats[t], Props.cars[n][t].clone(), cx, 0, cz, ry);
    const f = ry === Math.PI ? -1 : 1, e0 = Math.min(c0 * f, c1 * f), e1 = Math.max(c0 * f, c1 * f); block(cx - a / 2, cz - b / 2, cx + a / 2, cz + b / 2, low); if (turned) block(cx + e0, cz - W / 2 + .12, cx + e1, cz + W / 2 - .12, top, low); else block(cx - W / 2 + .12, cz + e0, cx + W / 2 - .12, cz + e1, top, low); shade(cx, cz, a + 1, b + 1, .8);
  }
  const paints = {};
  // A soft dark patch where something meets the ground
  const shades = []; const shade = (x, z, w, d, k = .6, y = .012) => shades.push([x, z, w, d, k, y]);
  let Mat;
  function shelf(x0, z0, x1, z1, seed) {
    const w = x1 - x0, d = z1 - z0, H = 1.75, cx = (x0 + x1) / 2; box(Mat.steel, cx - .03, 0, z0, cx + .03, H, z1, '#8e9294'); for (const z of [z0, z1 - .04]) box(Mat.steel, x0, 0, z, x1, .12, z + .04, '#6d7274');
    let s = seed * 97 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, goods = [['long_life_food_milk', 'long_life_food_beans', 'long_life_food_tomatoes'], ['long_life_food_beans', 'long_life_food_tomatoes', 'russian_food_cans_01_can_fish', 'russian_food_cans_01_can_cond', 'russian_food_cans_01_salt_box'], ['bleach_bottle', 'cleaner', 'plastic_bottle_gallon'], ['russian_food_cans_01_salt_box', 'long_life_food_milk', 'cleaner', 'wine_bottles_01_alsace', 'wine_bottles_01_bordeaux']];
    for (let k = 0; k < 4; k++) {
      const y = .12 + k * .42; box(Mat.steel, x0, y, z0, x1, y + .025, z1, '#a9adad'); for (const x of [x0, x1 - .012]) box(Mat.steel, x, y - .03, z0, x + .012, y + .03, z1, '#c9c4b4');
      for (const side of [-1, 1]) for (let z = z0 + .05, i = 0; z < z1 - .1; i++) {
        const row = goods[(k + seed + (i / 3 | 0)) % 4], n = row[r() * row.length | 0], t = Props.items[n === 'cleaner' ? 'multi_cleaner_bottle' : n], turn = side > 0 ? Math.PI / 2 : -Math.PI / 2, step = t.w + .012, many = 2 + (r() * 4 | 0), up = t.h < .13 ? 2 : 1;
        for (let j = 0; j < many && z + step < z1 - .03; j++, z += step) for (let u = 0; u < up; u++) { if (r() < (u ? .25 : .07)) break; const at = [cx + side * (w / 2 - t.d / 2 - .035 - r() * .02), y + .025 + u * t.h, z + step / 2, turn + (r() - .5) * .16]; Props.add(n === 'cleaner' ? 'multi_cleaner_bottle' : n, ...at); if (n === 'cleaner') Props.add('multi_cleaner_bottle_sticker', ...at); }
        if (z + .2 > z1 - .03) break;
      }
    }
    block(x0, z0, x1, z1, H); shade(cx, (z0 + z1) / 2, w + .5, d + .5, .55, .022);
  }
  // Two places share this code: the operation and the headquarters. Only one is shown, and only its walls count.
  function merge() {
    // Build one mesh for each material
    for (const [mat, list] of batches) { const m = new THREE.Mesh(THREE.mergeGeometries(list), mat); m.castShadow = ![Mat.panel, Mat.cold, Mat.bulb, Mat.asphalt, Mat.line].includes(mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
    { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const mat = new THREE.MeshBasicMaterial({ map: Surf.soft(), color: 0, transparent: true, depthWrite: false, opacity: .75, polygonOffset: true, polygonOffsetFactor: -1 }), m = new THREE.InstancedMesh(g, mat, shades.length), q = new THREE.Object3D(); shades.forEach(([x, z, w, d, k, y], i) => { q.position.set(x, y, z); q.scale.set(w * 1.35, 1, d * 1.35); q.updateMatrix(); m.setMatrixAt(i, q.matrix); }); m.renderOrder = 1; group.add(m); }
    batches.clear(); shades.length = 0;
  }
  function start() { group = new THREE.Group(); solids.length = 0; return group; }
  function end() { merge(); Props.flush(group); places.hq = { group, solids: [...solids] }; }
  function use(k) { at = k; solids.length = 0; solids.push(...places[k].solids); for (const n in places) places[n].group.visible = n === k; }
  function build(map, scene) {
    Mat = { asphalt: Surf.puddles(Surf.get('asphalt')), brick: Surf.get('brick'), concrete: Surf.get('concrete'), tile: Surf.get('tile'), floor: Surf.get('floor'), ceiling: Surf.get('ceiling'), plaster: Surf.get('plaster'), wood: Surf.get('wood'), card: Surf.get('card'), leaf: Surf.get('leaf'), steel: Surf.get('steel'), fabric: Surf.get('fabric'),
      goods: Surf.plain('#ffffff', .45, 0, { vertexColors: true }), rubber: Surf.plain('#0c0d0e', .85), carGlass: Surf.plain('#05080a', .06, .3), lampOff: Surf.plain('#cfd6d8', .12, .4), tail: Surf.plain('#6a0d0d', .2, 0, { emissive: '#3a0404' }), rim: Surf.plain('#8d9296', .35, .8), ply: Surf.get('ply'), frame: Surf.plain('#1a1d1f', .45, .6), line: Surf.plain('#a7a69a', .75, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      panel: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.85) }), cold: new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, 1.05, 1.2) }), bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2.2) }) };
    const X = 2200 * M, Z = 1600 * M;
    // Ground and parking lines
    const ground = new THREE.PlaneGeometry(X + 90, Z + 90, 1, 1); ground.rotateX(-Math.PI / 2); const uv = ground.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (X + 90), uv.getY(i) * (Z + 90)); put(Mat.asphalt, ground, X / 2, 0, Z / 2);
    for (const [y, xs] of [[930, [300, 420, 540, 760, 890, 1270, 1400, 1640, 1770, 1900]], [1210, [500, 630, 760, 1460, 1590, 1720]]]) for (const x of xs) box(Mat.line, x * M - .06, .003, y * M, x * M + .06, .006, y * M + 5);
    // Building: outer walls, doors, shop windows
    const bx0 = 18 * 40 * M + .25, bz0 = 6 * 40 * M + .25, bx1 = 38 * 40 * M - .25, bz1 = 18 * 40 * M - .25, inside = { x0: bx0, z0: bz0, x1: bx1, z1: bz1 };
    const wallAt = (x0, z0, x1, z1, y0 = 0, y1 = WALL) => { const w = x1 - x0, d = z1 - z0, front = w > d && z0 > bz1 - 1 || w < 1.4 && z0 > bz1 - 1 && d < 1, back = w > d && z0 < bz0 + .5, side = x0 < bx0 + .5 || x1 > bx1 - .5; const inner = !front && !back && !side; box(inner ? Mat.plaster : Mat.brick, x0, y0, z0, x1, y1, z1); block(x0, z0, x1, z1, y1, y0);
      if (!inner && y0 === 0) { const t = .02; if (front) box(Mat.plaster, x0, 0, z0 - t, x1, y1, z0); else if (back) box(Mat.plaster, x0, 0, z1, x1, y1, z1 + t); else if (x0 < bx0 + .5) box(Mat.plaster, x1, 0, z0, x1 + t, y1, z1); else box(Mat.plaster, x0 - t, 0, z0, x0, y1, z1); } if (!y0) { if (inner) for (const e of [-1, 1]) box(Mat.frame, x0, 0, (e < 0 ? z0 - .02 : z1), x1, .12, (e < 0 ? z0 : z1 + .02)); shade((x0 + x1) / 2, (z0 + z1) / 2, w + .9, d + .9, .6, .021); } };
    const front = (17 * 40 + 8) * M, thick = 24 * M;
    for (const [type, x, y, w, h] of map.obs) {
      const x0 = x * M, z0 = y * M, x1 = (x + w) * M, z1 = (y + h) * M, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, seed = (x * 7 + y * 3) % 97;
      if (type === 'brickWall') {
        if (Math.abs(z0 - front) < .05 && w > 40) { // the front has windows between brick piers
          const n = Math.max(1, Math.round((x1 - x0 - .8) / 2.6)), pier = .4, s = (x1 - x0 - pier) / n; for (let i = 0; i <= n; i++) wallAt(x0 + i * s, z0, x0 + i * s + pier, z1);
          for (let i = 0; i < n; i++) { const a = x0 + i * s + pier, b = x0 + (i + 1) * s; wallAt(a, z0, b, z1, 0, .55); box(Mat.brick, a, 2.65, z0, b, WALL, z1); box(Mat.plaster, a, 2.65, z0 - .02, b, WALL, z0); solids.push({ x0: a, z0, x1: b, z1, y0: 2.65, y1: WALL }); solids.push({ x0: a, z0, x1: b, z1, y0: .55, y1: 2.65, soft: true, glass: true }); box(Mat.concrete, a, .55, z0 - .05, b, .6, z1 + .06);
            for (const [p, q, u, v] of [[a, a + .05, .6, 2.65], [b - .05, b, .6, 2.65], [a, b, .6, .65], [a, b, 2.6, 2.65], [(a + b) / 2 - .025, (a + b) / 2 + .025, .6, 2.65]]) box(Mat.frame, p, u, cz - .04, q, v, cz + .04); panes.push({ x0: a, x1: b, y0: .6, y1: 2.65, z: cz }); }
        } else wallAt(x0, z0, x1, z1);
      } else if (type === 'shelf') shelf(x0, z0, x1, z1, seed);
      else if (type === 'counter') { box(Mat.ply, x0, .1, z0, x1, .95, z1); box(Mat.frame, x0 + .04, 0, z0 + .04, x1 - .04, .1, z1 - .04); for (let x = x0 + .9; x < x1 - .3; x += .9) box(Mat.frame, x, .1, z0 - .004, x + .008, .95, z1 + .004); box(Mat.frame, x0 - .05, .95, z0 - .05, x1 + .05, 1, z1 + .05); box(Mat.rubber, x0 + .6, 1, cz - .22, x0 + 1.05, 1.12, cz + .2); box(Mat.cold, x0 + .64, 1.16, cz - .03, x0 + 1.01, 1.42, cz - .02); box(Mat.rubber, x0 + .62, 1.13, cz - .02, x0 + 1.03, 1.45, cz + .02); for (let i = 0; i < 9; i++) Props.add(['long_life_food_sardines', 'russian_food_cans_01_can_fish', 'russian_food_cans_01_salt_box'][i / 3 | 0], x0 + 1.95 + i * .17, 1, cz + (i % 2) * .05, .1 * (i % 3)); block(x0, z0, x1, z1, 1); shade(cx, cz, x1 - x0 + .6, z1 - z0 + .6, .6, .022); }
      else if (type === 'crate') { // a pallet of cardboard boxes
        const h = 1.05 + seed % 4 * .16, w = x1 - x0, d = z1 - z0, nx = Math.max(1, Math.round(w / .5)), nz = Math.max(1, Math.round(d / .62)), sx = w / nx, sz = d / nz, k = Math.min(sx / .4, sz / .53, 1.35), up = .345 * k, top = .13 + Math.ceil((h - .1) / up) * up;
        for (let i = 0; i < 4; i++) box(Mat.ply, x0 + .02, .09, z0 + .02 + i * (d - .16) / 3, x1 - .02, .12, z0 + .14 + i * (d - .16) / 3); for (const e of [0, .5, 1]) box(Mat.ply, x0 + .02 + e * (w - .14), 0, z0 + .03, x0 + .12 + e * (w - .14), .09, z1 - .03);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let u = 0, y = .12; y < h - .1; u++, y += up) { if (y > .6 && (i * 5 + j * 3 + seed) % 4 === 0) break; Props.add('cardboard_box_01', x0 + sx * (i + .5), y, z0 + sz * (j + .5), ((seed + i + j + u) % 2 ? Math.PI : 0) + ((seed * (i + 2) + j * 7 + u * 3) % 9 - 4) * .012, k * .99); }
        block(x0, z0, x1, z1, top); shade(cx, cz, w + .6, d + .6, .6, .022); }
      else if (type === 'dumpster') { box(Mat.steel, x0, .15, z0, x1, 1.25, z1, '#25402f'); box(Mat.steel, x0 - .05, 1.25, z0 - .05, x1 + .05, 1.33, z1 + .05, '#1a2a20'); for (let i = 0; i < 5; i++) box(Mat.steel, x0 + .25 + i * .55, .2, z1, x0 + .32 + i * .55, 1.2, z1 + .05, '#1e3527'); block(x0, z0, x1, z1, 1.33); shade(cx, cz, x1 - x0 + .8, z1 - z0 + .8, .8); for (const i of [0, 3]) Props.add('trashbag', x0 + .5 + i * .55, 1.33, cz + (i % 2 - .5) * .3, i * 2.1, 1.05); for (const [x, z, k] of [[x1 + .32, cz - .2, 1], [x1 + .75, cz + .25, .85], [x0 - .35, cz + .1, 1.1]]) Props.add('trashbag', x, 0, z, x * 3, k); }
      else if (type === 'trolleys') { for (let i = 0; i < 8; i++) { const z = z0 + .5 + i * .36, wire = (a, b, c, d, e, f) => box(Mat.steel, cx + a, b, z + c, cx + d, e, z + f, '#a8adb0'); for (let k = 0; k < 5; k++) { wire(-.28, .5 + k * .12, -.4, -.265, .515 + k * .12, .4); wire(.265, .5 + k * .12, -.4, .28, .515 + k * .12, .4); wire(-.28, .5 + k * .12, .39, .28, .515 + k * .12, .405); } for (const a of [-.27, -.09, .09, .27]) wire(a - .007, .48, -.4, a + .007, .5, .4); wire(-.28, .14, -.38, -.26, 1, -.36); wire(.26, .14, -.38, .28, 1, -.36); wire(-.3, 1, -.42, .3, 1.04, -.38); } block(cx - .35, z0, cx + .35, z1, 1); shade(cx, cz, 1.4, z1 - z0 + .5, .5); }
      else if (type === 'planter') { box(Mat.concrete, x0, 0, z0, x1, .5, z1); for (let i = 0; i < 7; i++) { const g = new THREE.IcosahedronGeometry(.46 + (seed + i * 37) % 10 * .018, 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = 1 + (Surf.noise(p.getX(k) + i * .3 + .5, p.getY(k) + p.getZ(k) + 2, 9, 5) - .5) * .5; p.setXYZ(k, p.getX(k) * n, p.getY(k) * n * .85, p.getZ(k) * n); } g.computeVertexNormals(); put(Mat.leaf, g, x0 + .45 + i * (x1 - x0 - .9) / 6, .72, cz, i); } block(x0, z0, x1, z1, 1.15); shade(cx, cz, x1 - x0 + .9, z1 - z0 + .9, .7); }
      else if (type === 'carV') car(cx, cz, h * M, seed); else if (type === 'carH') car(cx, cz, w * M, seed, false, true); else if (type === 'van') car(cx, cz, h * M, seed, true);
    }
    // What is over the doors, then the ceiling and the roof
    const over = (c0, r0, c1, r1, inner) => { const vertical = c0 === c1 && inner !== true && r1 > r0; const x0 = vertical ? (c0 * 40 + 8) * M : c0 * 40 * M - .25, x1 = vertical ? x0 + thick : (c1 + 1) * 40 * M + .25, z0 = vertical ? r0 * 40 * M - .25 : (r0 * 40 + 8) * M, z1 = vertical ? (r1 + 1) * 40 * M + .25 : z0 + thick; box(inner ? Mat.plaster : Mat.brick, x0, 2.4, z0, x1, WALL, z1); solids.push({ x0, z0, x1, z1, y0: 2.4, y1: WALL }); };
    over(26, 17, 28, 17); over(37, 13, 37, 14); over(18, 8, 18, 9); over(21, 11, 22, 11, true); over(33, 11, 34, 11, true);
    const mid = (11 * 40 + 20) * M; box(Mat.tile, bx0, 0, bz0, bx1, .02, mid); box(Mat.floor, bx0, 0, mid, bx1, .02, bz1);
    box(Mat.ceiling, bx0, WALL - .1, bz0, bx1, WALL - .05, bz1); box(Mat.concrete, bx0 - .05, WALL, bz0 - .05, bx1 + .05, WALL + .25, bz1 + .05); for (const [a, b, c, d] of [[bx0 - .1, bz0 - .1, bx1 + .1, bz0 + .2], [bx0 - .1, bz1 - .2, bx1 + .1, bz1 + .1], [bx0 - .1, bz0, bx0 + .2, bz1], [bx1 - .2, bz0, bx1 + .1, bz1]]) box(Mat.concrete, a, WALL + .2, b, c, WALL + .8, d);
    solids.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, y0: WALL - .1, y1: WALL + .3 });
    for (const [x, z] of [[bx0 + 5, bz0 + 5], [bx1 - 6, bz0 + 7]]) { box(Mat.steel, x, WALL + .25, z, x + 1.6, WALL + 1.3, z + 1.2, '#9aa0a0'); }
    for (let x = bx0 + 2; x < bx1 - 1; x += 4) for (const z of [bz0 + 3, mid + 2.6, mid + 6.2]) { box(Mat.panel, x, WALL - .115, z - .15, x + 1.2, WALL - .1, z + .15); }
    // Drinks fridge on the back wall of the shop
    { const x0 = 1190 * M, x1 = 1330 * M, z0 = (11 * 40 + 32) * M, z1 = z0 + .44; box(Mat.frame, x0, 0, z0, x1, 2.15, z0 + .06); box(Mat.frame, x0, 0, z0, x1, .18, z1); box(Mat.frame, x0, 2, z0, x1, 2.2, z1); for (let i = 0; i <= 3; i++) { const x = x0 + (x1 - x0 - .06) * i / 3; box(Mat.frame, x, 0, z0, x + .06, 2.2, z1); } box(Mat.cold, x0 + .1, .2, z0 + .07, x1 - .1, 1.98, z0 + .08); for (let k = 0; k < 4; k++) { box(Mat.steel, x0, .2 + k * .45, z0 + .08, x1, .22 + k * .45, z1 - .05, '#ccd2d2'); for (let x = x0 + .16, i = 0; x < x1 - .1; x += .13, i++) if ((i * 7 + k) % 9) Props.add(k === 3 ? 'long_life_food_milk' : ['wine_bottles_01_bordeaux', 'wine_bottles_01_alsace', 'wine_bottles_01_burgundy', 'wine_bottles_01_champagne'][(i / 3 | 0) + k & 3], x, .22 + k * .45, z1 - .17, i * .13 % .3 - .1); } block(x0, z0, x1, z1, 2.2); }
    // Things along the walls
    for (const [x, z, ry] of [[bx1 + .5, bz0 + 4, Math.PI / 2], [bx1 + .5, bz0 + 5.6, Math.PI / 2]]) Props.add('exterior_aircon_unit', x - .25, 2.05, z, ry); Props.add('exterior_aircon_unit_rusted', bx0 - .25, 2.05, bz1 - 4, -Math.PI / 2);
    Props.add('korean_fire_extinguisher_01', bx1 - .4, .02, bz1 - .45, -2.4); Props.add('utility_box_01_box', bx1 + .28, 0, bz1 - 2, Math.PI / 2); block(bx1, bz1 - 2.3, bx1 + .5, bz1 - 1.7, 1.1);
    for (const [x, z, k] of [[bx1 + .4, bz0 + 1.6, 'metal_trash_can'], [bx1 + .4, bz0 + 2.4, 'metal_trash_can_rust']]) { Props.add(k, x, 0, z, 1); Props.add(k + '_lid', x, Props.items[k].h - .06, z, 1); block(x - .3, z - .3, x + .3, z + .3, .7); }
    for (const [x, z, ry] of [[.55, 18.6, Math.PI / 2], [.55, 31.4, Math.PI / 2], [X - .55, 18.6, Math.PI / 2], [X - .55, 31.4, Math.PI / 2], [.55, 17, Math.PI / 2 + .1], [X - .55, 33, Math.PI / 2 - .1]]) { Props.add('concrete_road_barrier', x, 0, z, ry); block(x - .32, z - .78, x + .32, z + .78, .83); }
    // Canopy with the sign
    box(Mat.frame, bx0 + 1, 2.72, bz1, bx1 - 1, 2.86, bz1 + 1.5); box(Mat.frame, bx0 + 1, 2.86, bz1 + 1.36, bx1 - 1, 3.05, bz1 + 1.5); solids.push({ x0: bx0 + 1, z0: bz1, x1: bx1 - 1, z1: bz1 + 1.5, y0: 2.72, y1: 2.9 });
    const sc = document.createElement('canvas'); sc.width = 2048; sc.height = 256; const g = sc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 256); g.font = '600 190px Oswald, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = '26px'; } catch {} g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.strokeText('CORNER STORE', 1024, 138);
    const st = new THREE.CanvasTexture(sc); st.anisotropy = 8; const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.3), new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(5, .75, 1.05), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sign.position.set((bx0 + bx1) / 2, 3.72, bz1 + .16); group.add(sign); box(Mat.frame, (bx0 + bx1) / 2 - 5.4, 3.02, bz1 + .02, (bx0 + bx1) / 2 + 5.4, 4.4, bz1 + .12);
    // Street lamps
    const poles = map.lamps.filter(([x, y]) => !(x * M > bx0 && x * M < bx1 && y * M > bz0 && y * M < bz1)).map(([x, y]) => [x * M, y * M]);
    for (const p of poles) for (let k = 0; k < 6 && (Math.abs(p[0] - 1100 * M) < 2.5 || solids.some(s => s.y0 < 1 && p[0] > s.x0 - .8 && p[0] < s.x1 + .8 && p[1] > s.z0 - .8 && p[1] < s.z1 + .8)); k++) p[0] += 1.7; // not in the middle of the way in
    for (const [x, z] of poles) { cyl(Mat.steel, x, 0, z, .09, 5.4, '#50565a', .055); cyl(Mat.concrete, x, 0, z, .22, .35, '', .2); box(Mat.steel, x - .05, 5.3, z - .05, x + .05, 5.4, z + .95, '#50565a'); box(Mat.steel, x - .14, 5.26, z + .6, x + .14, 5.42, z + 1.25, '#3a4044'); box(Mat.bulb, x - .1, 5.24, z + .68, x + .1, 5.26, z + 1.18); block(x - .15, z - .15, x + .15, z + .15, 5.4); }
    // Edge of the lot: a low wall and fence, then the city
    for (const [x0, z0, x1, z1] of [[-.4, -.4, X + .4, 0], [-.4, Z, X + .4, Z + .4], [-.4, 0, 0, 20], [-.4, 30, 0, Z], [X, 0, X + .4, 20], [X, 30, X + .4, Z]]) { box(Mat.concrete, x0, 0, z0, x1, .8, z1); const h = x1 - x0 > z1 - z0, n = Math.round((h ? x1 - x0 : z1 - z0) / 2.4); for (let i = 0; i <= n; i++) { const x = h ? x0 + (x1 - x0) * i / n : (x0 + x1) / 2, z = h ? (z0 + z1) / 2 : z0 + (z1 - z0) * i / n; cyl(Mat.steel, x, .8, z, .035, 1.5, '#5b6265', .035, 6); } for (const y of [1.3, 1.8, 2.25]) h ? box(Mat.steel, x0, y, (z0 + z1) / 2 - .015, x1, y + .03, (z0 + z1) / 2 + .015, '#5b6265') : box(Mat.steel, (x0 + x1) / 2 - .015, y, z0, (x0 + x1) / 2 + .015, y + .03, z1, '#5b6265'); solids.push({ x0, z0, x1, z1, y0: 0, y1: .8 }); }
    city(X, Z);
    merge();
    // Window glass, one pane each, so that they can break
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#9fb4b8', roughness: .04, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide });
    for (const p of panes) { p.mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.y1 - p.y0), glassMat); p.mesh.position.set((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, p.z); p.broken = false; group.add(p.mesh); }
    Props.flush(group); scene.add(group); fillGrid(); places.op = { group, solids: [...solids] }; return { X, Z, inside, mid, poles, sign };
  }
  function city(X, Z) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let y = 8; y < 512; y += 16) for (let x = 6; x < 256; x += 16) if (r() < .2) { g.fillStyle = ['#ffd9a0', '#ffe9c4', '#bcd4ff', '#ffb870'][r() * 4 | 0]; g.globalAlpha = .25 + r() * .75; g.fillRect(x, y, 8, 9); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; const mat = new THREE.MeshStandardMaterial({ color: '#0d1016', roughness: .95, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .55 }), list = [];
    const tower = (x, z, w, d, h) => { const b = boxGeo(w, h, d), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 24 + .001, i >= 8 && i < 16 ? .001 : uv.getY(i) / 48); b.translate(x, h / 2, z); list.push(b); };
    for (let x = -30; x < X + 30; x += 11 + r() * 6) { tower(x, -14 - r() * 8, 9 + r() * 5, 9, 9 + r() * 24); tower(x, Z + 18 + r() * 8, 9 + r() * 5, 9, 8 + r() * 18); } for (let z = -5; z < Z + 8; z += 12 + r() * 5) if (z < 14 || z > 34) { tower(-18 - r() * 6, z, 9, 9 + r() * 4, 8 + r() * 22); tower(X + 18 + r() * 6, z, 9, 9 + r() * 4, 8 + r() * 22); }
    group.add(new THREE.Mesh(THREE.mergeGeometries(list), mat));
  }

  // ---------- Walking and seeing ----------
  const gridSolid = new Uint8Array(GW3 * GH3), shutX = new Uint8Array(GW3 * GH3), shutZ = new Uint8Array(GW3 * GH3), from = new Int32Array(GW3 * GH3), queue = new Int32Array(GW3 * GH3);
  const low = s => s.y0 < 1.2 && s.y1 > .3; // in the way of somebody walking
  const inWay = (x, z, r) => solids.some(s => low(s) && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) ? 1 : 0;
  // Besides full cells, shutX and shutZ remember thin things (a lamp post) between one cell and the next
  function fillGrid() { for (let j = 0; j < GH3; j++) for (let i = 0; i < GW3; i++) { const x = (i + .5) * CELL3, z = (j + .5) * CELL3, n = j * GW3 + i; gridSolid[n] = inWay(x, z, .42); shutX[n] = inWay(x + CELL3 / 2, z, .36); shutZ[n] = inWay(x, z + CELL3 / 2, .36); } }
  // Pushes a round body out of everything it touches
  function push(p, r) {
    for (let k = 0; k < 2; k++) for (const s of solids) { if (!low(s)) continue; const nx = Math.max(s.x0, Math.min(s.x1, p.x)), nz = Math.max(s.z0, Math.min(s.z1, p.z)), dx = p.x - nx, dz = p.z - nz, d = dx * dx + dz * dz; if (d >= r * r) continue; if (d > 1e-9) { const l = Math.sqrt(d); p.x = nx + dx / l * r; p.z = nz + dz / l * r; } else { const e = [[p.x - s.x0 + r, -1, 0], [s.x1 - p.x + r, 1, 0], [p.z - s.z0 + r, 0, -1], [s.z1 - p.z + r, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += e[1] * e[0]; p.z += e[2] * e[0]; } }
    p.x = Math.max(.5, Math.min(2200 * M - .5, p.x)); p.z = Math.max(.5, Math.min(1600 * M - .5, p.z));
  }
  // The first thing a straight line meets. Glass does not stop it, but is reported.
  function ray(o, d, max) {
    let best = max, hit = null, axis = 0, glass = [];
    for (const s of solids) {
      let t0 = 0, t1 = best, ax = 0; const lo = [s.x0, s.y0, s.z0], hi = [s.x1, s.y1, s.z1], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z]; let ok = true;
      for (let i = 0; i < 3 && ok; i++) { if (Math.abs(D[i]) < 1e-7) { if (O[i] < lo[i] || O[i] > hi[i]) ok = false; continue; } let a = (lo[i] - O[i]) / D[i], b = (hi[i] - O[i]) / D[i]; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; if (t0 > t1) ok = false; }
      if (!ok || t0 <= 0) continue; if (s.glass) { glass.push([t0, s]); continue; } best = t0; hit = s; axis = ax;
    }
    if (d.y < 0 && o.y > 0) { const t = -o.y / d.y; if (t < best) { best = t; hit = 'ground'; axis = 1; } }
    return { t: best, hit, axis, glass: glass.filter(([t]) => t < best) };
  }
  const tmp = new THREE.Vector3(), sees = (a, b) => { tmp.subVectors(b, a); const l = tmp.length(); tmp.divideScalar(l || 1); return ray(a, tmp, l).hit === null; };
  // Shortest way over the grid, as a list of points
  function path(a, b) {
    const free = p => { const i = Math.max(0, Math.min(GW3 - 1, p.x / CELL3 | 0)), j = Math.max(0, Math.min(GH3 - 1, p.z / CELL3 | 0)); if (!gridSolid[j * GW3 + i]) return j * GW3 + i; let best = -1, bd = 1e9; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const n = (j + v) * GW3 + i + u; if (i + u < 0 || i + u >= GW3 || j + v < 0 || j + v >= GH3 || gridSolid[n]) continue; const d = Math.hypot((i + u + .5) * CELL3 - p.x, (j + v + .5) * CELL3 - p.z); if (d < bd) { bd = d; best = n; } } return best; };
    const s = free(b), e = free(a); if (s < 0 || e < 0) return []; from.fill(-1); from[s] = s; let h = 0, t = 0; queue[t++] = s;
    while (h < t && from[e] < 0) { const c = queue[h++], i = c % GW3; for (const n of [c + 1, c - 1, c + GW3, c - GW3]) { if (n < 0 || n >= from.length || from[n] >= 0 || gridSolid[n] || Math.abs(n % GW3 - i) > 1 || (n === c + 1 && shutX[c]) || (n === c - 1 && shutX[n]) || (n === c + GW3 && shutZ[c]) || (n === c - GW3 && shutZ[n])) continue; from[n] = c; queue[t++] = n; } }
    if (from[e] < 0) return []; const out = []; for (let c = e; c !== s; c = from[c]) out.push({ x: (from[c] % GW3 + .5) * CELL3, z: ((from[c] / GW3 | 0) + .5) * CELL3 }); out.push({ x: b.x, z: b.z }); return out;
  }
  return { build, start, end, use, tools: { box, cyl, put, block, shade, car: (x, z, n, c, ry) => carAt(x, z, n, c, ry) }, get at() { return at; }, push, ray, sees, path, panes, solids, boxGeo, paint, get mats() { return Mat; }, gridSolid };
})();
