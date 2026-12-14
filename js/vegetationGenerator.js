/* vegetationGenerator.js - everything between the trees and the flowers: grass, bushes, ferns, vines. */

const Vegetation = (() => {
  const { mark, inkLine } = Brush, { tone } = Palette;

  function grass(s, gg, g) {
    const { x, z } = g, k = s.scale(z), y = s.ground(z, x), l = s.lit(x, y);
    for (let i = 0; i < g.n; i++) {
      const bx = x + randomGaussian() * 42 * k, h = k * random(45, 125) * g.tall, a = -HALF_PI + s.wind + randomGaussian() * .3;
      const role = random() < .26 ? 'dark' : random() < .35 + l * .6 ? 'light' : random() < .75 ? 'mid' : 'earth';
      mark(gg, 'blade', tone(role, z, l), bx, y + random(14) * k, h, h * random(.5, 1) * (random() < .5 ? 1 : -1), a, random(.6, 1));
    }
  }

  // Three passes, dark to light, the last one shifted toward the light.
  function bush(s, gg, b) {
    const { x, z } = b, k = s.scale(z), y = s.ground(z, x), R = k * b.r, l = s.lit(x, y), side = Math.sign(s.light.x - x) || 1, m = Math.round(b.r / 22);
    mark(gg, 'cloud', tone('dark', z, l * .4), x, y - R * .25, R * 3, R * 1.5, 0, .5);
    for (let pass = 0; pass < 3; pass++) {
      const top = pass === 2, role = ['dark', 'mid', b.role || 'light'][pass];
      for (let i = 0; i < m * (top ? 1.6 : 2.4); i++) {
        const a = random(-PI, 0), d = R * Math.sqrt(random()) * (top ? .85 : 1), w = k * random(42, 92);
        const px = x + Math.cos(a) * d * 1.3 + (top ? side * R * .22 : 0), py = y + Math.sin(a) * d * .85 - (top ? R * .1 : 0) + k * 8;
        mark(gg, 'spray', tone(role, z, l), px, py, w, w * random(.7, 1), random(TWO_PI), random(.65, .95));
      }
    }
  }

  function fern(s, gg, f) {
    const { x, z } = f, k = s.scale(z), y = s.ground(z, x), l = s.lit(x, y), n = floor(random(5, 9));
    for (let i = 0; i < n; i++) {
      const L = k * random(120, 200) * f.size, role = random(['mid', 'mid', 'dark', 'light']), path = [[x, y, 1]];
      let a = map(i, 0, n - 1, -2.5, -.64) + random(-.15, .15), px = x, py = y;
      const turn = (a < -HALF_PI ? -1 : 1) * random(.07, .14);
      for (let j = 1; j <= 11; j++) {
        a += turn; px += Math.cos(a) * L / 11; py += Math.sin(a) * L / 11; path.push([px, py, 1 - j / 13]);
        const w = L * .27 * Math.sin(PI * (j + 1.5) / 14);
        for (const side of [-1, 1]) mark(gg, 'petal', tone(role, z, l + random(.12)), px, py, w, w * .38, a + side * random(.85, 1.15), random(.75, .98));
      }
      inkLine(gg, path, Math.max(.7, 2.4 * k), tone('dark', z), 200, .3);
    }
  }

  function vine(s, gg, v) {
    const n = 16, path = [];
    let a = HALF_PI + random(-.2, .2), x = v.x, y = v.y;
    for (let i = 0; i <= n; i++) {
      path.push([x, y, 1 - i / n * .6]);
      a += randomGaussian() * .16 + (HALF_PI - a) * .15; x += Math.cos(a) * v.len / n; y += Math.sin(a) * v.len / n;
    }
    inkLine(gg, path, 2.6, tone('dark', .95), 220, .5);
    path.forEach((p, i) => {
      if (!i || random() > .85) return;
      const w = v.leaf * random(.6, 1.2), b = HALF_PI + (i % 2 ? 1 : -1) * random(.3, 1.2);
      mark(gg, 'petal', tone(random(['mid', 'dark', 'light']), .95, s.lit(p[0], p[1]) * .5), p[0], p[1], w, w * .6, b, .92);
    });
    if (v.flower) for (let i = 4; i < n; i += 3) Flowers.blossom(s, gg, path[i][0], path[i][1], v.leaf * .55, .95);
  }

  // Fallen leaves and small growth that tie the ground together.
  function litter(s, gg, z) {
    const k = s.scale(z);
    for (let i = 0; i < (z > .2 ? 84 : 46); i++) {
      const x = random(-30, s.W + 30), y = s.ground(z, x) + random(-8, 34) * (k + .2), l = s.lit(x, y), w = k * random(18, 62) + 4;
      mark(gg, random() < .6 ? 'spray' : 'leaf', tone(random(['mid', 'dark', 'light', 'earth', 'mid', 'light']), z, l), x, y, w, w * random(.4, .85), random(-.9, .9), random(.5, .9));
    }
  }

  return { grass, bush, fern, vine, litter };
})();
