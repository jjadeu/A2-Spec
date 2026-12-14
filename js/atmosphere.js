/* atmosphere.js - sky, distant hills, ground, haze, light, and the softening that makes distance. */

const Atmosphere = (() => {
  const { mark, wash } = Brush, { tone } = Palette;

  // Broad, loaded strokes, laid loosely around the light.
  function* sky(s, gg) {
    const { W, H, light } = s;
    gg.background(tone('haze', 1, 0, 0));
    for (let i = 0; i < 260; i++) {
      const x = random(-60, W + 60), y = random(-60, s.horizon + 160), l = s.lit(x, y), around = Math.atan2(y - light.y, x - light.x) + HALF_PI;
      const kind = random() < .55 ? 'cloud' : 'bristle', role = random() < l ? 'glow' : 'sky', angle = random() < .5 ? around : random(-.3, .3);
      mark(gg, kind, tone(role, 1, l), x, y, random(220, 520), random(110, 300), angle, random(.12, .42));
      if (i % 20 === 0) yield;
    }
    for (let i = 0; i < 26; i++) {
      const r = light.r * random(.5, 1.7);
      mark(gg, 'cloud', tone('glow', 1, 1, .3), light.x + randomGaussian() * r * .3, light.y + randomGaussian() * r * .2, r * 2, r * 1.5, random(TWO_PI), .42 * light.power);
    }
  }

  function* hills(s, gg) {
    const n = floor(random(1, 4));
    for (let k = 0; k < n; k++) {
      const top = s.horizon - (n - k) * random(38, 85), amp = random(40, 130), off = random(1000), z = .03 + k * .05, pts = [];
      for (let x = -80; x <= s.W + 80; x += 60) pts.push([x, top - (noise(x * .0022 + off, k) - .4) * amp * 2]);
      wash(gg, [...pts, [s.W + 80, s.horizon + 90], [-80, s.horizon + 90]], tone('earth', z, 0, .4), 9, 14, .35, .25);
      yield;
      for (let i = 0; i < 50; i++) {
        const p = random(pts), role = random(['earth', 'light']);
        mark(gg, 'bristle', tone(role, z + .05, s.lit(p[0], p[1])), p[0] + random(-40, 40), p[1] + random(20, 90), random(80, 220), random(30, 70), random(-.5, .5), .22);
      }
      veil(s, gg, z, .5);
      yield;
    }
  }

  // Ground at one depth: long strokes along the land, lighter where the light falls.
  function ground(s, gg, z) {
    const k = s.scale(z), n = Math.round(46 * Math.max(1, s.W / 1600));
    for (let i = 0; i < n; i++) {
      const x = random(-60, s.W + 60), y = s.ground(z, x) + random(-12, 46) * (k + .25), l = s.lit(x, y) * 1.1;
      const role = random() < .1 ? 'dark' : random() < .3 + l * .5 ? 'light' : random() < .5 ? 'mid' : 'earth';
      mark(gg, random() < .4 ? 'bristle' : 'dab', tone(role, z, l, .7), x, y, random(90, 230) * (.45 + k * .7), random(30, 84) * (.35 + k), s.slope(z, x) + random(-.22, .22), random(.3, .65));
    }
  }

  // A translucent breath of air lying on the ground at depth z.
  function veil(s, gg, z, amount = 1) {
    const n = Math.round(18 * s.W / 1600) + 6;
    for (let i = 0; i < n; i++) {
      const x = random(-100, s.W + 100), y = s.ground(z, x) - random(-30, 130) * (.5 + s.scale(z)), l = s.lit(x, y);
      mark(gg, 'cloud', tone(random() < l ? 'glow' : 'haze', 1, l, .3), x, y, random(300, 620), random(90, 210), random(-.08, .08), random(.12, .34) * amount * s.mist);
    }
  }

  // Light coming through the leaves: long, very thin washes, never a hard beam.
  function shafts(s, gg) {
    const n = floor(random(5, 11)), far = Math.hypot(s.W, s.H) * .75;
    for (let i = 0; i < n; i++) {
      const a = s.light.angle + random(-.34, .34), d = far * random(.3, .6), w = random(40, 130);
      const x = s.light.x + Math.cos(a) * d, y = s.light.y + Math.sin(a) * d;
      for (let j = 0; j < 3; j++) mark(gg, 'cloud', tone('glow', 1, 1, .2), x + random(-12, 12), y + random(-12, 12), d * random(1.7, 2.3), w, a + random(-.02, .02), random(.07, .15) * s.light.power);
    }
  }

  // Spots of sun on the forest floor.
  function dapple(s, gg, z) {
    const k = s.scale(z);
    for (let i = 0; i < 70 * s.light.power; i++) {
      const x = s.light.x + randomGaussian() * s.W * .2, y = s.ground(z, x) + random(-20, 30);
      mark(gg, 'dab', tone('glow', 1, .6), x, y, random(16, 70) * (.4 + k), random(5, 15) * (.4 + k), random(-.1, .1), random(.2, .5));
    }
  }

  // Paint already on the page loses its edges before anything nearer is painted over it.
  function soften(gg, amount, factor = 4) {
    const src = gg.elt, w = Math.max(1, Math.round(src.width / factor / gg.unit)), h = Math.max(1, Math.round(src.height / factor / gg.unit));
    const small = document.createElement('canvas'); small.width = w; small.height = h;
    const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, w, h);
    const g = gg.drawingContext;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = amount; g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, src.width, src.height); g.restore();
  }

  // The eye is led in by darker, closer edges.
  function corners(s, gg) {
    for (let i = 0; i < 34; i++) {
      const side = random() < .5 ? 0 : s.W, x = side + randomGaussian() * 110, y = random() < .55 ? s.H + random(-40, 70) : random(-60, s.H);
      mark(gg, 'cloud', tone('dark', 1, 0), x, y, random(260, 480), random(200, 420), random(TWO_PI), random(.08, .2) * s.gloom);
    }
  }

  return { sky, hills, ground, veil, shafts, dapple, soften, corners };
})();
