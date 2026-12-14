/* flowerGenerator.js - flowers growing in drifts. Close by, petal by petal; far away, a touch of colour. */

const Flowers = (() => {
  const { mark, inkLine } = Brush, { tone } = Palette;
  const KINDS = ['daisy', 'poppy', 'wild', 'spire', 'umbel', 'bell'];
  const TALL = { spire: 1.45, umbel: 1.3, bell: 1.1 };

  // One drift: a loose ribbon of one kind of flower, following the ground toward the light.
  function drift(s, x, z, n, spread) {
    const kind = random(s.kinds), role = random() < .56 ? 'bloom' : random() < .65 ? 'bloom2' : 'bloom3', out = [];
    const pull = (s.light.x - x) * random(.1, .5), size = random(.75, 1.3), side = randomGaussian() * .12;
    for (let i = 0; i < n; i++) {
      const t = randomGaussian() * .5, zz = constrain(z - Math.abs(t) * random(.02, .16) + randomGaussian() * .025, .12, 1);
      out.push({
        type: 'flower', z: zz, x: x + randomGaussian() * spread * s.scale(zz) * 1.2 + pull * (z - zz) * 3, kind,
        role: random() < .88 ? role : 'bloom3', size: size * random(.55, 1.35), lean: side + randomGaussian() * .16, tall: random(.6, 1.35),
      });
    }
    return out;
  }

  function paint(s, gg, f) {
    const { z, x } = f, k = s.scale(z), y = s.ground(z, x), l = s.lit(x, y), r = 23 * k * f.size, h = k * 118 * f.tall * (TALL[f.kind] || 1);
    const hx = x + Math.sin(f.lean) * h, hy = y - Math.cos(f.lean) * h;
    if (z < .34) {                                 // far: the flower is a single touch
      mark(gg, 'dab', tone(f.role, z + .18, l), hx, y - h * .55, r * random(1.1, 2), r * random(.8, 1.5), random(-.4, .4), random(.6, .95));
      return;
    }
    const bend = random(-.2, .2) * h, stem = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; stem.push([lerp(x, hx, t) + Math.sin(t * PI) * bend * .4, lerp(y, hy, t), 1.15 - t * .5]); }
    inkLine(gg, stem, Math.max(.8, 3.3 * k), tone(random(['mid', 'dark']), z, l * .5), 215, .4);
    if (z > .45) for (let i = 1; i < 4; i++) if (random() < .8) {
      const a = -HALF_PI + (random() < .5 ? 1 : -1) * random(.5, 1.15), w = r * random(1.2, 2.4);
      mark(gg, 'petal', tone(random(['mid', 'mid', 'dark', 'light']), z, l * .6), stem[i][0], stem[i][1], w, w * random(.26, .5), a, random(.75, 1));
    }
    if (f.kind === 'spire') spire(gg, f, stem, r, z, l);
    else if (f.kind === 'umbel') umbel(gg, f, hx, hy, r * 1.25, z, l);
    else if (f.kind === 'bell') bells(gg, f, stem, r, z, l);
    else head(gg, f.kind, f.role, hx, hy, r * 1.35, z, l, f.lean);
  }

  function head(gg, kind, role, x, y, r, z, l, lean = 0) {
    const tilt = random(.5, .95), turn = lean + random(-.4, .4), c = gg.drawingContext, close = z > .55, spin = random(TWO_PI);
    const n = kind === 'daisy' ? (close ? floor(random(10, 16)) : 7) : kind === 'poppy' ? floor(random(4, 6)) : floor(random(5, 7));
    const wide = { daisy: .42, poppy: 1.25, wild: .85 }[kind];
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(1, tilt);
    if (close) mark(gg, 'cloud', tone('dark', z), 0, r * .3, r * 2.6, r * 2.2, 0, .3);
    for (let ring = 0; ring < (close ? 2 : 1); ring++) for (let i = 0; i < n; i++) {
      const a = spin + ring * PI / n + TWO_PI * i / n + random(-.16, .16), L = r * random(.82, 1.12) * (ring ? .8 : 1);
      const lit = l + (ring ? .16 : 0) + (Math.sin(a) < -.2 ? .14 : 0);
      mark(gg, 'petal', tone(role, z, lit), 0, 0, L, L * wide * random(.85, 1.15), a, random(.82, 1));
    }
    mark(gg, 'dab', tone(role === 'bloom3' ? 'dark' : 'bloom3', z), 0, 0, r * .5, r * .5, random(TWO_PI), .95);
    if (close) for (let i = 0; i < 9; i++) {
      const a = random(TWO_PI), d = r * random(.08, .34);
      mark(gg, 'dab', tone(random(['dark', 'dark', 'light']), z), Math.cos(a) * d, Math.sin(a) * d, r * .1, r * .1, 0, .95);
    }
    c.restore();
  }

  const along = (p, t) => {
    const f = Math.min(1, t) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)), k = f - i;
    return [lerp(p[i][0], p[i + 1][0], k), lerp(p[i][1], p[i + 1][1], k)];
  };

  function spire(gg, f, stem, r, z, l) {
    const n = z > .55 ? 26 : 12;
    for (let i = 0; i < n; i++) {
      const t = .36 + .68 * i / n, p = along(stem, t), w = r * .95 * (1.25 - t) + r * .16, side = i % 2 ? 1 : -1;
      mark(gg, 'petal', tone(random() < .75 ? f.role : 'bloom2', z, l + random(.2)), p[0], p[1] - Math.max(0, t - 1) * r * 4, w * 1.2, w * .95, -HALF_PI + side * random(.7, 1.9), random(.75, 1));
    }
  }

  function umbel(gg, f, x, y, r, z, l) {
    const n = z > .55 ? 15 : 8;
    for (let i = 0; i < n; i++) {
      const a = -HALF_PI + map(i, 0, n - 1, -1.25, 1.25), L = r * random(.9, 1.25), ex = x + Math.cos(a) * L * 1.15, ey = y + Math.sin(a) * L * .62;
      inkLine(gg, [[x, y + r * .42], [ex, ey]], Math.max(.6, r * .035), tone('mid', z, l), 190, .2);
      for (let j = 0; j < 4; j++) mark(gg, 'dab', tone(f.role, z, l + random(.25)), ex + randomGaussian() * r * .12, ey + randomGaussian() * r * .08, r * random(.14, .3), r * random(.12, .24), random(TWO_PI), random(.8, 1));
    }
  }

  function bells(gg, f, stem, r, z, l) {
    const side = f.lean > 0 ? 1 : -1;
    for (let i = 0; i < 7; i++) {
      const t = .48 + i * .085, p = along(stem, t), w = r * (1.25 - t * .6);
      mark(gg, 'petal', tone(f.role, z, l + random(.2)), p[0], p[1], w * 1.1, w * .95, HALF_PI - side * random(.2, .75), random(.85, 1));
    }
  }

  const blossom = (s, gg, x, y, r, z) => head(gg, 'wild', random() < .75 ? 'bloom' : 'bloom2', x, y, r, z, s.lit(x, y) * .5);

  return { KINDS, drift, paint, blossom };
})();
