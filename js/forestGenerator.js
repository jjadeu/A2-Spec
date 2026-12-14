/* forestGenerator.js - decides what kind of place this is, plants it, and paints it from far to near.

   Depth z runs from 0 (horizon) to 1 (at the viewer's feet). It sets scale, colour, detail,
   softness and order. The picture is painted into four planes, so the viewer can look slightly
   around the nearer ones. Each step yields, so the page can show the painting as it grows. */

const Forest = (() => {
  const FORMATS = { wide: [1600, 1000], tall: [1000, 1500] };
  const PLANES = [.3, .58, .84, 9];                // upper depth of each plane
  const hump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));

  // Each layout says how likely trees and flowers are at a spot (u: 0 left .. 1 right, z: depth),
  // how many of each thing it wants, and how much light and gloom it holds.
  const LAYOUTS = {
    'dense woodland': () => ({
      horizon: [.36, .46], far: 70, mid: 30, near: [3, 5], tree: () => 1, flower: () => 1,
      drifts: 11, bushes: 30, ferns: 10, over: 2, roof: 30, poles: 1, gloom: 1.1, mist: [.6, 1], light: .55,
    }),
    'open clearing': () => {
      const c = random(.36, .64);
      return {
        horizon: [.42, .52], far: 62, mid: 24, near: [2, 4], focus: c, tree: (u, z) => 1 - 1.05 * hump(u, c, .2 + z * .12), flower: u => .35 + hump(u, c, .3),
        drifts: 18, bushes: 24, ferns: 8, over: 2, roof: 17, poles: .6, gloom: .8, mist: [.7, 1.1], light: 1.1,
      };
    },
    'flower meadow': () => ({
      horizon: [.34, .44], far: 74, mid: 9, near: [0, 2], tree: (u, z) => z < .4 ? 1 : .15 + 1.2 * Math.abs(u - .5), flower: () => 1,
      drifts: 38, bushes: 14, ferns: 3, over: 1, roof: 5, poles: .3, gloom: .45, mist: [.6, 1.1], light: .9,
    }),
    'deep forest': () => {
      const c = random(.4, .6);
      return {
        horizon: [.44, .56], far: 54, mid: 26, near: [4, 6], focus: c, tree: (u, z) => z < .25 ? .9 : 1.2 - 1.25 * hump(u, c, .13 + z * .22), flower: () => .5,
        drifts: 9, bushes: 26, ferns: 14, over: 3, roof: 32, poles: 1, gloom: 1.6, mist: [.9, 1.3], light: 1.35,
      };
    },
    'botanical layers': () => ({
      horizon: [.3, .4], far: 48, mid: 18, near: [1, 3], tree: () => 1, flower: () => 1,
      drifts: 24, bushes: 40, ferns: 17, over: 4, roof: 24, poles: .5, gloom: .8, mist: [.5, .9], light: .7,
    }),
    'one-sided forest': () => {
      const right = random() < .5;
      return {
        horizon: [.4, .52], far: 44, mid: 22, near: [2, 4], side: right ? 1 : 0, focus: right ? random(.16, .32) : random(.68, .84),
        tree: u => Math.pow(right ? u : 1 - u, 1.7) * 1.3, flower: u => .3 + (right ? 1 - u : u) * .8,
        drifts: 18, bushes: 24, ferns: 8, over: 2, roof: 20, poles: .6, gloom: .8, mist: [.7, 1.2], light: 1.1,
      };
    },
  };

  function layout() {
    const names = Object.keys(LAYOUTS), first = random(names), A = LAYOUTS[first]();
    A.name = first;
    if (random() < .35) {                          // some places are between two kinds
      const other = random(names.filter(n => n !== first)), B = LAYOUTS[other](), { tree, flower } = A;
      A.name += ' / ' + other;
      A.tree = (u, z) => tree(u, z) * .65 + B.tree(u, z) * .35;
      A.flower = (u, z) => (flower(u, z) + B.flower(u, z)) / 2;
      for (const k of ['far', 'mid', 'drifts', 'bushes', 'ferns', 'roof', 'poles', 'gloom', 'light']) A[k] = lerp(A[k], B[k], .35);
    }
    return A;
  }

  function scene(format) {
    const [W, H] = FORMATS[format], A = layout(), family = Palette.choose().name;
    const horizon = H * random(A.horizon[0], A.horizon[1]), rough = random(24, 74), fall = random(-.05, .05), off = random(999);
    const lx = W * (A.focus !== undefined ? A.focus + random(-.06, .06) : random(.15, .85)), ly = horizon - H * random(.02, .26), r = Math.min(W, H) * random(.2, .4);
    const power = A.light * random(.75, 1.2);
    const s = {
      W, H, A, horizon, family, name: A.name,
      mist: random(A.mist[0], A.mist[1]) * (family === 'mist' ? 1.3 : 1), gloom: A.gloom * (family === 'night' ? 1.3 : 1),
      wind: randomGaussian() * .12, leafy: random(.75, 1.25),
      light: { x: lx, y: ly, r, power, angle: HALF_PI + (W / 2 - lx) / W * random(.5, 1.3) },
      habits: [...shuffle(Object.keys(Trees.HABITS)).slice(0, floor(random(1, 4))), ...(random() < A.poles ? ['pole', 'pole'] : [])], kinds: shuffle(Flowers.KINDS).slice(0, floor(random(2, 5))),
      scale: z => .085 + 1.12 * Math.pow(Math.max(0, z), 1.5),
      ground: (z, x) => horizon + (H * 1.03 - horizon) * Math.pow(Math.max(0, z), 1.5) + (noise(x * .0021 + off, z * 2.4) - .5) * rough * (.5 + z * 1.8) + (x - W / 2) * fall * (.3 + z),
      lit: (x, y) => power * Math.exp(-((x - lx) ** 2 + ((y - ly) * .85) ** 2) / (2 * (r * 1.15) ** 2)),
    };
    s.slope = (z, x) => Math.atan2(s.ground(z, x + 20) - s.ground(z, x - 20), 40);
    return s;
  }

  // Everything that grows, and every breath of air between, sorted by depth.
  function plant(s) {
    const { W, A } = s, things = [], wide = Math.sqrt(W / 1600), add = (type, z, o) => things.push({ type, z, ...o });
    const place = (likely, z0, z1, bias = 1) => {  // keep trying until the layout accepts the spot
      for (let i = 0; i < 24; i++) { const u = random(-.05, 1.05), z = lerp(z0, z1, Math.pow(random(), bias)); if (random() < likely(u, z)) return [u * W, z]; }
      return null;
    };
    for (let i = 0; i < A.far * wide; i++) { const p = place(A.tree, .02, .25); if (p) add('tree', p[1], { x: p[0], size: random(1.1, 2.3) }); }
    for (let i = 0; i < A.roof * wide; i++) {        // leaves overhead, thinning out where the light comes in
      const p = place((u, z) => A.tree(u, z), .1, .6), y = random(-.06, .62) * s.horizon;
      if (p && random() > s.lit(p[0], y) * .9) add('canopy', p[1], { x: p[0], y: y * (1.1 - p[1]) });
    }
    for (let i = 0; i < A.roof * .22 * wide; i++) { const p = place(A.tree, .66, .9); if (p) add('canopy', p[1], { x: p[0], y: random(-60, 50) }); }
    const taken = [];
    for (let i = 0; i < A.mid * wide; i++) {
      const p = place(A.tree, .26, .62, 1.3);
      if (!p || taken.some(q => Math.abs(q[0] - p[0]) < 34 && Math.abs(q[1] - p[1]) < .08)) continue;
      taken.push(p); add('tree', p[1], { x: p[0] });
    }
    const near = Math.round(random(A.near[0], A.near[1]) * (W < 1200 ? .75 : 1));
    for (let i = 0, side = random() < .5; i < near; i++, side = !side) {   // close trees stand at the sides, never in front of the light
      const right = A.side !== undefined ? (random() < .85 ? A.side : 1 - A.side) : side, u = random(-.03, .25);
      add('tree', random(.68, .93), { x: (right ? 1 - u : u) * W, lean: (right ? 1 : -1) * random(-.03, .1) });
    }
    for (let i = 0; i < A.bushes * wide; i++) { const p = place((u, z) => .35 + A.tree(u, z) * .65, .1, .95); if (p) add('bush', p[1], { x: p[0], r: random(65, 170), role: random() < .14 ? random(['bloom', 'bloom2']) : null }); }
    for (let i = 0; i < (A.bushes + A.far) * .75 * wide; i++) {   // a far thicket, so the forest closes behind itself
      const p = place((u, z) => .25 + A.tree(u, z) * .75, .05, .42, 1.2);
      if (p) add('bush', p[1], { x: p[0], r: random(110, 250), role: null });
    }
    for (let i = 0; i < A.ferns * wide; i++) { const p = place(() => 1, .45, 1); add('fern', p[1], { x: p[0], size: random(.7, 1.25) }); }
    for (let i = 0; i < 420 * wide; i++) add('grass', Math.pow(random(), .9) * .98 + .04, { x: random(-30, W + 30), n: floor(random(4, 10)), tall: random(.6, 1.3) * (noise(i * .1, 5) + .55) });
    for (let i = 0; i < A.drifts; i++) {
      const p = place(A.flower, .16, .97, .8);
      if (p) things.push(...Flowers.drift(s, p[0], p[1], floor(random(9, 34) * (1.35 - p[1] * .62) * wide), random(70, 230)));
    }
    for (let i = 0; i < 3; i++) {                  // a few close enough to touch
      const x = W * (random() < .5 ? random(-.02, .34) : random(.66, 1.02));
      things.push(...Flowers.drift(s, x, random(.9, 1), floor(random(4, 11)), random(70, 150)));
    }
    for (let k = 0; k <= 17; k++) { add('ground', k / 17 - .004); add('litter', k / 17 + .012); }
    for (const [z, amount] of [[.07, .9], [.14, .8], [.22, .7], [.33, .5], [.46, .3], [.6, .15]]) add('veil', z, { amount });
    for (const z of [.31, .56]) add('shafts', z);
    for (const z of [.4, .52]) add('dapple', z);
    for (const [z, amount] of [[.05, .9], [.1, .75], [.16, .6], [.23, .5], [.295, .4], [.44, .3], [.575, .2]]) add('soften', z, { amount });
    return things.sort((a, b) => a.z - b.z);
  }

  const PAINTERS = {
    tree: (s, gg, t) => Trees.paint(s, gg, t),
    canopy: (s, gg, t) => Trees.canopy(s, gg, t),
    flower: (s, gg, t) => Flowers.paint(s, gg, t),
    grass: (s, gg, t) => Vegetation.grass(s, gg, t),
    bush: (s, gg, t) => Vegetation.bush(s, gg, t),
    fern: (s, gg, t) => Vegetation.fern(s, gg, t),
    litter: (s, gg, t) => Vegetation.litter(s, gg, Math.min(1, t.z)),
    ground: (s, gg, t) => Atmosphere.ground(s, gg, Math.max(0, t.z)),
    veil: (s, gg, t) => Atmosphere.veil(s, gg, t.z, t.amount),
    shafts: (s, gg) => Atmosphere.shafts(s, gg),
    dapple: (s, gg, t) => Atmosphere.dapple(s, gg, t.z),
    soften: (s, gg, t) => Atmosphere.soften(gg, t.amount, t.z < .3 ? 3.5 : 2.5),
  };

  // unit: pixels per unit of the picture. The same seed gives the same forest at any unit.
  function* paint(seed, format, unit) {
    Brush.prepare(seed, unit > 1.8 ? 2 : 1);
    const s = scene(format);
    const planes = PLANES.map(() => {
      const g = createGraphics(Math.round(s.W * unit), Math.round(s.H * unit));
      g.pixelDensity(1); g.scale(unit); g.unit = unit;
      return g;
    });
    const job = { scene: s, planes, progress: 0, done: false };
    yield job;
    const things = plant(s);
    yield* Atmosphere.sky(s, planes[0]);
    yield* Atmosphere.hills(s, planes[0]);
    Atmosphere.soften(planes[0], .7);
    for (let i = 0; i < things.length; i++) {
      const t = things[i], steps = PAINTERS[t.type](s, planes[PLANES.findIndex(v => t.z < v)], t);
      if (steps) yield* steps;
      job.progress = i / things.length;
      yield;
    }
    yield* foreground(s, planes[3]);
    for (const g of planes) yield* Brush.printLook(g, .6, '#EFE6D8', unit, .45);
    job.progress = 1; job.done = true;
  }

  // Boughs and vines that reach in over the viewer's shoulder, and grass at the viewer's feet.
  function* foreground(s, gg) {
    const { W, H, A } = s, small = Math.min(W, H);
    Atmosphere.corners(s, gg);
    yield;
    let right = A.side !== undefined ? !!A.side : random() < .5;
    for (let i = 0; i < A.over; i++, right = !right) {
      const top = random() < .6, x = top ? (right ? W * random(.72, 1) : W * random(0, .28)) : (right ? W + 20 : -20), y = top ? -20 : H * random(.02, .3), dip = random(.1, .75);
      yield* Trees.overhang(s, gg, { x, y, a: right ? PI - dip : dip, dir: right ? -1 : 1, len: small * random(.3, .58), w: random(7, 14), leaf: random(34, 60), flower: random() < .4 });
    }
    if (random() < .55) {
      const n = floor(random(2, 7)), left = random() < .5;
      for (let i = 0; i < n; i++) {
        const x = random(W * .28);
        Vegetation.vine(s, gg, { x: left ? x : W - x, y: -10, len: H * random(.14, .42), leaf: random(20, 38), flower: random() < .3 });
        yield;
      }
    }
    for (let i = 0; i < 18; i++) {
      Vegetation.grass(s, gg, { x: random() < .5 ? random(-20, W * .36) : random(W * .64, W + 20), z: 1.04, n: 7, tall: random(.8, 1.7) });
      yield;
    }
  }

  return { paint, FORMATS, LAYOUTS };
})();
