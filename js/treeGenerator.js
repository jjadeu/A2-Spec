/* treeGenerator.js - trees grown by branching, then painted: wood first, then masses of leaves. */

const Trees = (() => {
  const { mark, wash, inkLine } = Brush, { tone } = Palette;

  // Habits of growth. Every tree bends its habit a little, so silhouettes never repeat.
  //   split: where the trunk starts to branch   spread: how far boughs turn away   clump: size of the leaf masses
  const HABITS = {
    broad:   { split: [.34, .5],  spread: .62, shrink: .74, levels: 4, droop: 0,   clump: 1.15, slim: 1,   tall: .85 },
    slender: { split: [.46, .62], spread: .34, shrink: .68, levels: 4, droop: 0,   clump: .72,  slim: .55, tall: 1.12 },
    leaning: { split: [.38, .55], spread: .55, shrink: .76, levels: 4, droop: .05, clump: .95,  slim: .9,  tall: .95 },
    weeping: { split: [.36, .48], spread: .7,  shrink: .74, levels: 4, droop: .3,  clump: .8,   slim: .95, tall: .82 },
    sparse:  { split: [.3, .48],  spread: .52, shrink: .76, levels: 5, droop: 0,   clump: .45,  slim: .75, tall: 1 },
  };
  HABITS.pole = { split: [.62, .8], spread: .46, shrink: .5, levels: 3, droop: 0, clump: .8, slim: .62, tall: 1.75 };   // rises straight out of the picture
  const FAR = .24;                                 // beyond this a tree is a silhouette

  function plan(s, t) {
    const name = t.habit || random(s.habits), h = HABITS[name], k = s.scale(t.z);
    return {
      x: t.x, z: t.z, y: s.ground(t.z, t.x), h, k,
      height: k * 1180 * h.tall * random(.72, 1.25) * (t.size || 1), width: k * 44 * h.slim * random(.7, 1.45),
      lean: randomGaussian() * (name === 'leaning' ? .2 : .07) + (t.lean || 0), full: random(.65, 1.25) * s.leafy,
    };
  }

  // Returns boughs (paths with widths) and the places where leaves gather.
  function grow(t) {
    const { h } = t, boughs = [], tips = [], levels = t.z < FAR ? 2 : t.z < .5 ? Math.min(3, h.levels) : h.levels;
    const limb = (x, y, a, len, w, lvl) => {
      const n = lvl === 0 ? 9 : 5, path = [[x, y, w]], curl = random(-.5, .5) / n, kids = [], from = lvl === 0 ? random(h.split[0], h.split[1]) : .35;
      for (let i = 1; i <= n; i++) {
        a += curl + randomGaussian() * .055;
        if (lvl > 0) a += h.droop ? h.droop * Math.cos(a) * .55 : -Math.cos(a) * .03;      // weeping boughs fall, others reach up
        x += Math.cos(a) * len / n; y += Math.sin(a) * len / n;
        const ww = w * (1 - .42 * i / n);
        path.push([x, y, ww]);
        if (lvl < levels && i / n > from && random() < (lvl === 0 ? .8 : .55)) kids.push([x, y, a, ww, i / n]);
      }
      boughs.push({ path, lvl });
      if (lvl < levels) {
        let side = random() < .5 ? 1 : -1;
        for (const [kx, ky, ka, kw, f] of kids) {
          side = -side;
          limb(kx, ky, ka + side * h.spread * random(.6, 1.5), len * h.shrink * random(.55, .95) * (1.15 - f * .35), kw * random(.4, .62), lvl + 1);
        }
        limb(x, y, a + randomGaussian() * h.spread * .4, len * h.shrink * random(.6, .9), w * .56, lvl + 1);
      }
      if (lvl >= levels - 1) tips.push([x, y]);
      if (lvl >= levels - 1 && lvl > 0 && random() < .6) tips.push([path[2][0], path[2][1]]);
    };
    limb(t.x, t.y + t.k * 12, -HALF_PI + t.lean, t.height * .5, t.width, 0);
    return { boughs, tips };
  }

  function* paint(s, gg, thing) {
    const t = plan(s, thing), { boughs, tips } = grow(t);
    boughs.sort((a, b) => b.lvl - a.lvl);
    yield* leaves(s, gg, t, tips, true);           // shadowed leaves behind the wood
    for (const b of boughs) { wood(s, gg, t, b); if (b.lvl < 2) yield; }
    if (t.z > .3) foot(s, gg, t);
    yield* leaves(s, gg, t, tips, false);
  }

  function wood(s, gg, t, b) {
    const p = b.path, w = p[0][2], z = t.z, mid = p[p.length >> 1], l = s.lit(mid[0], mid[1]);
    if (w < 5 || z < FAR) {
      inkLine(gg, p.map(q => [q[0], q[1], q[2] / w]), Math.max(.7, w), tone('trunk', z, l), 150 + 90 * z, Math.min(1.2, w * .12));
      return;
    }
    const left = [], right = [], gap = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const h = p[i][2] / 2 * (b.lvl === 0 && i === 0 ? 1.5 : 1), nx = -(c[1] - a[1]) / L * h, ny = (c[0] - a[0]) / L * h;
      left.push([p[i][0] + nx, p[i][1] + ny]); right.push([p[i][0] - nx, p[i][1] - ny]);
    }
    wash(gg, [...left, ...right.reverse()], tone('trunk', z, l * .6, .6), 34, w > 20 ? 11 : 7, Math.min(.3, w / gap * .55), .5, 2);   // a thin trunk is drawn with a steadier hand

    // Bark: dry strokes along the wood, lit on the side that faces the light.
    const toLight = Math.sign(s.light.x - t.x) || 1;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], c = p[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), ang = Math.atan2(c[1] - a[1], c[0] - a[0]), n = Math.ceil(1 + w / 14);
      for (let j = 0; j < n; j++) {
        const o = random(-.46, .46), f = random(), ox = -Math.sin(ang) * o * a[2], oy = Math.cos(ang) * o * a[2], bright = ox * toLight > a[2] * .08;
        const role = bright ? (random() < .5 ? 'light' : 'earth') : 'dark';
        mark(gg, 'bristle', tone(role, z, bright ? l : 0), lerp(a[0], c[0], f) + ox, lerp(a[1], c[1], f) + oy, L * random(1, 2), a[2] * random(.35, .8), ang + random(-.06, .06), bright ? random(.25, .6) : random(.35, .75));
      }
    }
  }

  // The foot of the tree disappears into the undergrowth.
  function foot(s, gg, t) {
    for (let i = 0; i < 9; i++) {
      const x = t.x + randomGaussian() * t.width * 1.1;
      mark(gg, 'spray', tone(random(['dark', 'mid', 'earth']), t.z), x, t.y + random(-6, 16) * t.k, random(60, 130) * t.k, random(40, 80) * t.k, random(TWO_PI), random(.6, .95));
    }
  }

  // Leaves gather in clumps: shadow first, then middle tones, then light on the side that faces it.
  function* leaves(s, gg, t, tips, behind) {
    const { z, k, h } = t, R = k * 105 * h.clump, size = k * (z < FAR ? 62 : 54) * random(.85, 1.15), dense = t.full * (z < FAR ? .5 : 1);
    const touch = (role, cx, cy, r, alpha, m = 1) => {
      const a = random(TWO_PI), q = r * Math.sqrt(random()), w = size * random(.7, 1.6) * m, x = cx + Math.cos(a) * q * 1.12, y = cy + Math.sin(a) * q * .82;
      mark(gg, 'spray', tone(role, z, s.lit(x, y)), x, y, w, w * random(.65, 1), random(TWO_PI), alpha * random(.6, 1));
    };
    // The crown is one mass: its upper, light-facing side is bright and its underside is in shadow.
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, step = 0;
    for (const [x, y] of tips) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + R, ry = (y1 - y0) / 2 + R, facing = constrain((s.light.x - cx) / 400, -1, 1), floorY = s.ground(z, t.x) - k * 170;
    for (const [x, y] of tips) {
      if (x < -R * 2 || x > s.W + R * 2 || y < -R * 2 || y > floorY) continue;
      const sun = constrain(.5 - (y - cy) / ry * .5 + (x - cx) / rx * facing * .4 + random(-.16, .16), 0, 1);   // 0 shadow .. 1 sunlit
      const r = R * random(.6, 1.3), d = Math.hypot(s.light.x - x, s.light.y - y) || 1, ux = (s.light.x - x) / d, uy = (s.light.y - y) / d - .5, l = s.lit(x, y);
      if (behind) {
        mark(gg, 'cloud', tone('dark', z, l * .6), x - ux * r * .2, y + r * .15, r * 2.5, r * 2, random(TWO_PI), .34 * dense);
        for (let i = 0; i < 7 * dense; i++) touch('dark', x - ux * r * .25, y + r * .22, r * 1.05, .85);
      } else {
        for (let i = 0; i < 6 * dense; i++) touch(random() < .72 - sun * .66 + z * .12 ? 'dark' : 'mid', x, y, r, .85);
        for (let i = 0; i < (2 + 4 * sun) * dense; i++) touch(random() < .85 - sun * .7 ? 'mid' : 'light', x + ux * r * .3, y + uy * r * .3, r * .8, .8);
        for (let i = 0; i < 4.6 * dense * sun * sun * (.7 + l); i++) touch('light', x + ux * r * .5, y + uy * r * .5, r * .55, .8, .7);
        if (z > .6) for (let i = 0; i < 4 * dense; i++) {   // close enough to see single leaves
          const a = random(TWO_PI), q = r * random(.7, 1.35);
          mark(gg, 'leaf', tone(random(['mid', 'light', 'dark']), z, l), x + Math.cos(a) * q, y + Math.sin(a) * q, size * random(.3, .55), size * random(.2, .4), a + random(-.7, .7), random(.6, .95));
        }
      }
      if (++step % 3 === 0) yield;
    }
  }

  // Foliage overhead whose trunk stands somewhere out of sight: the roof of the forest.
  function* canopy(s, gg, c) {
    const k = s.scale(c.z), t = { x: c.x, z: c.z, k, h: HABITS.broad, full: random(.75, 1.2) * s.leafy }, reach = k * random(200, 420), tips = [];
    for (let i = 0, n = floor(random(6, 12)); i < n; i++) tips.push([c.x + randomGaussian() * reach, c.y + randomGaussian() * reach * .34]);
    yield* leaves(s, gg, t, tips, true);
    for (let i = 0; i < 3; i++) {                  // a few boughs glimpsed between the leaves
      const [x, y] = random(tips), path = []; let a = random(-PI, 0), px = x, py = y;
      for (let j = 0; j <= 7; j++) { path.push([px, py, 1 - j * .11]); a += randomGaussian() * .28; px += Math.cos(a) * reach * .05; py += Math.sin(a) * reach * .05; }
      inkLine(gg, path, Math.max(.8, k * 4), tone('trunk', c.z), 150, .6);
    }
    yield* leaves(s, gg, t, tips, false);
  }

  // A bough reaching in from outside the picture, close to the viewer.
  function* overhang(s, gg, o) {
    const n = 14, fall = random(.02, .07) * o.dir, pts = [[o.x, o.y, 1]];
    let a = o.a, x = o.x, y = o.y;
    for (let i = 1; i <= n; i++) { a += fall + randomGaussian() * .07; x += Math.cos(a) * o.len / n; y += Math.sin(a) * o.len / n; pts.push([x, y, 1 - i / n * .85]); }
    inkLine(gg, pts, o.w, tone('trunk', 1), 245, 1);
    for (let i = 2; i <= n; i++) {
      for (let j = 0; j < 2; j++) {
        const L = o.len * random(.08, .24) * (1.2 - i / n * .5), twig = [[pts[i][0], pts[i][1], 1]];
        let bx = pts[i][0], by = pts[i][1], ba = o.a + random(-1.5, 1.5);
        for (let q = 1; q <= 5; q++) { ba += random(-.15, .22) * o.dir; bx += Math.cos(ba) * L / 5; by += Math.sin(ba) * L / 5 + 1.5; twig.push([bx, by, 1 - q * .14]); }
        inkLine(gg, twig, o.w * .26, tone('trunk', 1), 235, .6);
        for (let q = 1; q <= 5; q++) for (const side of [-1, 1]) if (random() < .86) {
          const z = random(.88, 1), size = o.leaf * random(.65, 1.25), la = ba + side * random(.4, 1.2), [tx, ty] = twig[q];
          mark(gg, 'leaf', tone(random(['dark', 'dark', 'mid', 'mid', 'light']), z, s.lit(tx, ty) * .6), tx + Math.cos(la) * size * .45, ty + Math.sin(la) * size * .45, size, size * random(.45, .8), la, random(.8, 1));
        }
        if (o.flower && random() < .75) Flowers.blossom(s, gg, bx, by, o.leaf * random(.5, .85), 1);
      }
      yield;
    }
  }

  return { paint, canopy, overhang, HABITS };
})();
