// Guns: scanned or modelled bodies from props.js with a few parts of our own. A gun points along -z.
const Models = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), black = () => Surf.plain('#101112', .42, .6), M = {};
  const add = (g, mat, geo, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); return m; }, box = (g, mat, w, h, d, ...at) => add(g, mat, new THREE.BoxGeometry(w, h, d), ...at), tube = (g, mat, r, h, ...at) => add(g, mat, new THREE.CylinderGeometry(r, r, h, 28), ...at, Math.PI / 2);
  const parts = n => { const g = new THREE.Group(); g.add(...Props.guns[n].clone().children); return g; };
  function rifle(mine = true) {
    if (!mine) { const g = parts('ak'); g.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); g.muzzle = V(0, .057, -.6); g.sight = .115; return g; }
    const g = parts('m4'), K = M.k ||= black(), y = .139; g.mag = g.getObjectByName('mag');
    box(g, K, .03, .014, .07, 0, .1, -.05); box(g, K, .02, .014, .05, 0, .112, -.05); // red dot sight on the rail
    const ring = new THREE.Shape(); ring.absarc(0, 0, .0215, 0, Math.PI * 2); ring.holes.push(new THREE.Path().absarc(0, 0, .0185, 0, Math.PI * 2)); const tubeG = new THREE.ExtrudeGeometry(ring, { depth: .055, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2, curveSegments: 32 }); add(g, K, tubeG, 0, y, -.078); tube(g, K, .006, .012, .024, y + .002, -.05).rotation.set(0, 0, Math.PI / 2);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.0009, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .25, .2) })); dot.position.set(0, y, -.06); g.add(dot); const glass = new THREE.Mesh(new THREE.CircleGeometry(.0186, 28), new THREE.MeshBasicMaterial({ color: '#7fb0c8', transparent: true, opacity: .05, depthWrite: false })); glass.position.set(0, y, -.076); g.add(glass);
    tube(g, K, .013, .085, -.037, .07, -.27); g.muzzle = V(0, .066, -.57); g.sight = y; return g;
  }
  function pistol() {
    const g = parts('pistol'), K = M.k ||= black(); g.slide = g.getObjectByName('slide'); tube(g, K, .0145, .15, 0, .047, -.243); for (const z of [-.18, -.306]) tube(g, K, .0152, .006, 0, .047, z);
    g.mag = box(g, K, .018, .1, .03, 0, -.012, .02); g.mag.visible = true; const inner = g.mag; inner.scale.setScalar(.9); g.muzzle = V(0, .047, -.33); g.sight = .0725; return g;
  }
  return { rifle, pistol };
})();
