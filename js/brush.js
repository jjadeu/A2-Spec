/* brush.js - the custom watercolour / postcard brush, and the library of marks painted with it.

   PART 1 is the brush itself, taken from the "Asset kit - postcard style - watercolour brush"
   sketch (written with Claude, direction by Maxie). wash(), deform(), densify(), inkLine(),
   dryErase(), dryBrush() and printLook() keep their original behaviour. Adaptations:
     - colours and points go straight to the canvas instead of through fill(), stroke(), line()
       and vertex(): the same picture, several times faster. C() remembers colours it has made
     - dryErase() and printLook() read the paper grain by position, so any buffer size works
     - dryBrush() is the 'dry brush' asset turned into a function that follows any path
     - printLook() takes a scale, so the halftone keeps its size in a high-resolution export, and
       works down the picture in bands, so the page never freezes while it prints

   PART 2 paints a set of marks with that brush (leaves, sprays, petals, blades, bristle strokes,
   clouds) and lets the forest lay them down by the thousand. No mark comes from anywhere else. */

const Brush = (() => {

  /* ---------- PART 1: the brush ---------- */

  const GRAIN = 512;
  let grainArr = null;
  function makeGrain() {
    if (grainArr) return;
    grainArr = new Float32Array(GRAIN * GRAIN);
    noiseSeed(7);
    const GW = 171, small = new Float32Array(GW * GW);
    for (let y = 0; y < GW; y++) for (let x = 0; x < GW; x++) small[y * GW + x] = noise(x * 0.105, y * 0.105) * 0.6 + noise(x * 1.2, y * 1.2) * 0.4;
    for (let i = 0; i < GRAIN * GRAIN; i++) {
      const x = i % GRAIN, y = (i / GRAIN) | 0;
      grainArr[i] = small[((y / 3) | 0) * GW + ((x / 3) | 0)] + (Math.random() - 0.5) * 0.12;
    }
  }
  const grainAt = (x, y) => grainArr[(y & 511) * GRAIN + (x & 511)];

  const colours = new Map();
  function C(h, a = 255) {
    a = Math.max(0, Math.min(255, Math.round(a)));
    const k = h + a;
    let c = colours.get(k);
    if (!c) {
      if (colours.size > 8000) colours.clear();
      const n = parseInt(h.slice(1), 16);
      c = `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a / 255})`; colours.set(k, c);
    }
    return c;
  }
  function gauss() { return randomGaussian(); }

  function densify(pts, seg = 140) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], k = Math.max(1, Math.floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / seg));
      for (let t = 0; t < k; t++) out.push([a[0] + (b[0] - a[0]) * t / k, a[1] + (b[1] - a[1]) * t / k]);
    }
    return out;
  }
  function deform(pts, depth, v) {
    for (let d = 0; d < depth; d++) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(a[0] - b[0], a[1] - b[1]);
        out.push(a, [(a[0] + b[0]) / 2 + gauss() * v * L * 0.22, (a[1] + b[1]) / 2 + gauss() * v * L * 0.22]);
      }
      pts = out;
    }
    return pts;
  }
  function poly(c, pts) {                         // traces a closed shape; the caller fills or strokes it
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  }
  function ellPts(cx, cy, rx, ry, n = 16) {
    const o = [];
    for (let i = 0; i < n; i++) { const a = TWO_PI * i / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return o;
  }

  // watercolour / gouache wash: many translucent deformed layers + darker pooled rim
  function wash(gg, pts, col, alpha = 14, layers = 24, v = 1, rim = 0.5, depth = 3) {
    const base = deform(densify(pts), depth, v), c = gg.drawingContext;
    c.fillStyle = C(col, alpha);
    for (let k = 0; k < layers; k++) { poly(c, deform(base, depth, v * 0.8)); c.fill(); }
    if (rim > 0) { c.strokeStyle = C(col, 60 * rim); c.lineWidth = 2.5; c.lineJoin = 'round'; poly(c, deform(base, 2, v * 0.3)); c.stroke(); }
  }

  // a drawn line that is never quite steady; a third value in a point thins the line there
  function inkLine(gg, pts, w, col, a = 230, jit = 1.2) {
    const c = gg.drawingContext;
    c.lineCap = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      c.strokeStyle = C(col, a * random(0.75, 1)); c.lineWidth = w * random(0.75, 1.15) * (pts[i][2] ?? 1);
      c.beginPath();
      c.moveTo(pts[i][0] + random(-jit, jit), pts[i][1] + random(-jit, jit));
      c.lineTo(pts[i + 1][0] + random(-jit, jit), pts[i + 1][1] + random(-jit, jit));
      c.stroke();
    }
  }

  // ink skips where paper tooth is high
  function dryErase(gg, amt = 0.35) {
    gg.loadPixels();
    const p = gg.pixels, w = gg.width;
    for (let i = 0, j = 0; i < p.length; i += 4, j++) if (p[i + 3] > 0 && grainAt(j % w, (j / w) | 0) + random(-0.08, 0.08) < amt) p[i + 3] *= 0.15;
    gg.updatePixels();
  }

  // bristles side by side along a path; the stroke runs dry toward its end
  function dryBrush(gg, path, w, col, hairs = 26, weight = [3, 5]) {
    const n = path.length, g = gg.drawingContext;
    g.lineCap = 'round';
    for (let b = 0; b < hairs; b++) {
      const off = (b / (hairs - 1) - 0.5) * w, from = Math.floor(random(n * 0.08)), to = n - 1 - Math.floor(random(n * 0.22));
      g.lineWidth = random(weight[0], weight[1]);
      for (let i = from; i < to; i++) {
        const a = path[i], c = path[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        const nx = -(c[1] - a[1]) / L * off, ny = (c[0] - a[0]) / L * off, f = i / n;
        g.strokeStyle = C(col, 230 * (1 - f * f * f * 0.75));
        g.beginPath(); g.moveTo(a[0] + nx, a[1] + ny); g.lineTo(c[0] + nx, c[1] + ny); g.stroke();
      }
    }
  }

  // print look: halftone, slight misregistration, ink fading toward the card
  function* printLook(gg, reg = 1, cardHex = '#EFE6D8', scl = 1, amount = 1) {
    const ctx = gg.drawingContext, W = gg.width, H = gg.height, BAND = 80;
    const card = color(cardHex), cr = red(card), cg = green(card), cb = blue(card), cell = 5 * scl, step = Math.max(1, Math.round(scl));
    const keep = 1 - 0.06 * amount, add = 0.06 * amount;
    for (let top = Math.floor((H - 1) / BAND) * BAND; top >= 0; top -= BAND) {   // upward: each band still sees the unprinted rows above it
      const y0 = Math.max(0, top - step), img = ctx.getImageData(0, y0, W, Math.min(H, top + BAND) - y0), p = img.data, src = Uint8ClampedArray.from(p);
      for (let y = top; y < Math.min(H, top + BAND); y++) for (let x = 0; x < W; x++) {
        const i = ((y - y0) * W + x) * 4;
        if (src[i + 3] === 0) continue;
        let r = src[i];
        const gr = src[i + 1], b = src[i + 2], dark = 1 - (r + gr + b) / 765;
        const u = (x + y) * 0.7071, v = (x - y) * 0.7071;
        const fu = ((u % cell) + cell) % cell / cell - 0.5, fv = ((v % cell) + cell) % cell / cell - 0.5;
        const dot = Math.sqrt(fu * fu + fv * fv) / 0.707 < Math.sqrt(dark) * 0.9 ? 1 : 0;
        const shade = (1 - 0.12 * amount * (dot - dark)) * (1 + (grainAt((x / scl) | 0, (y / scl) | 0) - 0.5) * 0.22);
        if (reg > 0 && x >= step && y >= step) { const k = ((y - y0 - step) * W + (x - step)) * 4; if (src[k + 3] > 0) r = r * (1 - 0.5 * reg) + src[k] * 0.5 * reg; }
        p[i] = r * shade * keep + cr * add; p[i + 1] = gr * shade * keep + cg * add; p[i + 2] = b * shade * keep + cb * add;
      }
      ctx.putImageData(img, 0, y0, 0, top - y0, W, BAND);
      yield;
    }
  }

  /* ---------- PART 2: marks painted with the brush ---------- */

  const BOX = 200;                                // every mark is painted inside a 200 x 200 square
  const INK = '#000000';                          // marks are painted in black, then coloured when used
  const MARKS = {
    leaf: { n: 7, paint(gg) {
      const ry = random(26, 44), k = random(0.1, 0.4), pts = [];
      for (let i = 0; i < 12; i++) { const a = TWO_PI * i / 12; pts.push([100 + 82 * Math.cos(a), 100 + ry * Math.sin(a) * (1 - k * Math.cos(a)) + random(-5, 5)]); }
      wash(gg, pts, INK, 20, 14, 0.8, 0.9);
    } },
    spray: { n: 10, paint(gg) {                   // a handful of small leaves, the unit of every canopy
      const m = floor(random(9, 16)), turn = random(TWO_PI);
      for (let i = 0; i < m; i++) {
        const a = random(TWO_PI), d = 70 * Math.sqrt(random()), x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d;
        const r = random(10, 23), q = turn + random(-1, 1), w = random(0.4, 0.75), pts = [];
        for (let j = 0; j < 8; j++) { const t = TWO_PI * j / 8, ex = Math.cos(t) * r, ey = Math.sin(t) * r * w; pts.push([x + ex * Math.cos(q) - ey * Math.sin(q), y + ex * Math.sin(q) + ey * Math.cos(q)]); }
        wash(gg, pts, INK, random(16, 34), 9, 1.1, 0.6, 2);
      }
    } },
    petal: { n: 8, root: true, paint(gg) {
      const w = random(40, 62), belly = random(1.3, 1.9), up = [], down = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8 * 0.95, h = w * Math.pow(Math.sin(Math.PI * Math.pow(t, belly)), 0.7);
        up.push([8 + 180 * t, 100 - h + random(-4, 4)]); down.push([8 + 180 * t, 100 + h + random(-4, 4)]);
      }
      wash(gg, [...up, ...down.reverse()], INK, 15, 18, 0.7, 1.3);
      for (let i = -2; i <= 2; i++) inkLine(gg, [[26, 100 + i * 3], [80, 100 + i * w * 0.2], [random(110, 150), 100 + i * w * 0.3]], 2, INK, 70, 1);
    } },
    blade: { n: 8, root: true, paint(gg) {
      const bend = random(-34, 34), w = random(5, 10), up = [], down = [];
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, y = 100 + bend * t * t, h = w * (1 - t * 0.92) * (0.6 + 0.4 * Math.min(1, t * 5));
        up.push([5 + 188 * t, y - h]); down.push([5 + 188 * t, y + h]);
      }
      wash(gg, [...up, ...down.reverse()], INK, 24, 10, 0.35, 0.9, 2);
    } },
    bristle: { n: 8, paint(gg) {
      const path = [], k = random(TWO_PI), sag = random(-10, 10);
      for (let x = 12; x <= 188; x += 8) path.push([x, 100 + Math.sin(x / 60 + k) * 5 + sag * Math.sin(Math.PI * x / 200)]);
      dryBrush(gg, path, random(38, 70), INK, floor(random(16, 26)), [2, 4.5]);
      dryErase(gg, random(0.3, 0.42));
    } },
    cloud: { n: 6, paint(gg) {                    // the softest wash, for haze, light and underpainting
      for (let k = 0; k < 3; k++) wash(gg, ellPts(100 + random(-14, 14), 100 + random(-12, 12), random(34, 56), random(28, 48), 11), INK, 5, 22, 1.9, 0);
    } },
    dab: { n: 8, paint(gg) {                      // one loaded touch of the brush
      wash(gg, ellPts(100, 100, random(62, 80), random(34, 62), 9), INK, 20, 13, 1.5, 0.8);
    } },
  };

  const LEVELS = [40, 100, 260];                  // each mark is kept in three sizes
  let bank = null, bankScale = 1, tinted = new Map();

  // Neighbouring seeds would start p5's random() at almost the same value; this spreads them out.
  function sow(seed) {
    let h = seed >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = (h ^ (h >>> 16)) >>> 0;
    randomSeed(h); noiseSeed(h);
  }

  // Paint the marks. They vary with the seed, so even the brushwork of two forests differs.
  function prepare(seed, scale = 1) {
    makeGrain(); sow(seed);
    tinted = new Map(); bank = {}; bankScale = scale;
    const px = LEVELS[2] * scale, gg = createGraphics(px, px);
    gg.pixelDensity(1);
    for (const name in MARKS) {
      bank[name] = [];
      for (let i = 0; i < MARKS[name].n; i++) {
        gg.clear(); gg.push(); gg.scale(px / BOX); MARKS[name].paint(gg); gg.pop();
        const sizes = [];
        let from = gg.elt;
        for (let l = 2; l >= 0; l--) {
          const cv = document.createElement('canvas'); cv.width = cv.height = LEVELS[l] * scale;
          const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, cv.width, cv.width);
          sizes[l] = cv; from = cv;
        }
        bank[name].push(sizes);
      }
    }
    gg.remove();
    sow(seed);                                    // the forest starts from the same point at any resolution
  }

  function tint(name, i, level, col) {
    const k = name + i + '|' + level + col;
    let cv = tinted.get(k);
    if (cv) return cv;
    if (tinted.size > 6000) tinted.clear();
    const src = bank[name][i][level];
    cv = document.createElement('canvas'); cv.width = cv.height = src.width;
    const c = cv.getContext('2d');
    c.drawImage(src, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.width);
    tinted.set(k, cv);
    return cv;
  }

  // Lay one mark: w along its length, h across it. Petals and blades are held by their root, others by their centre.
  function mark(gg, name, col, x, y, w, h, ang = 0, alpha = 1) {
    const i = floor(random(bank[name].length)), c = gg.drawingContext;
    const px = Math.max(Math.abs(w), Math.abs(h)) * gg.unit / bankScale, level = px < 46 ? 0 : px < 130 ? 1 : 2;
    c.save(); c.globalAlpha = Math.min(1, alpha); c.translate(x, y); c.rotate(ang); c.scale(w / BOX, h / BOX);
    c.drawImage(tint(name, i, level, col), MARKS[name].root ? -8 : -100, -100, BOX, BOX);
    c.restore();
  }

  return { wash, inkLine, dryBrush, dryErase, printLook, deform, densify, ellPts, poly, C, prepare, mark };
})();
