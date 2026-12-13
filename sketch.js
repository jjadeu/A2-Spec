/* Blooming Words
   ------------------------------------------------------------------
   Every letter has a genotype: a species, a colour, a leaf. All the e's
   are kin. Every flower is an individual: its petals, stem, tilt and
   timing are drawn from its own random seed, so no two are the same.

   Unread ink slowly fades. A letter that has flowered keeps its ink.
   Erase a letter that has flowered and its flower stays on the page.

   1 Palette and genotypes   4 Plants (growth, caching, regrowth)
   2 Drawing helpers         5 Text (layout, editing, hit testing)
   3 Flower species          6 Paper, loop, input
   ------------------------------------------------------------------ */

const FONT = '"Old Standard TT", "Times New Roman", serif';
const INK = '38,32,28';
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

/* ---------- 1. Palette and genotypes ---------- */

// [tip, middle, base] of a petal, muted like old hand-colouring
const TONES = {
  bone: ['#f5eee0', '#e8deca', '#b7a88f'],
  grey: ['#d3cbbe', '#aea597', '#6d655c'],
  char: ['#746c64', '#4b4540', '#231f1c'],
  pink: ['#e0c2b8', '#cb9f97', '#935a58'],
  red:  ['#b87568', '#97504a', '#5c2829'],
  burg: ['#8d4950', '#692b36', '#35121a'],
};
const GREENS = [['#8d937d', '#5d6452'], ['#a3a48d', '#6f725d'], ['#7c8374', '#4a5147'], ['#a39c88', '#6b6557']];

// The vowels, the voiced breath of a word, carry the reds and pinks.
// Consonants stay close to paper and ink.
const GENES = {
  a: ['poppy', 'red', 'ovate'],      e: ['anemone', 'pink', 'pinnate'],  i: ['spray', 'red', 'lance'],
  o: ['rose', 'pink', 'ovate'],      u: ['lily', 'burg', 'lance'],       y: ['tulip', 'pink', 'lance'],
  t: ['daisy', 'bone', 'pinnate'],   n: ['umbel', 'bone', 'pinnate'],    s: ['bells', 'bone', 'lance'],
  r: ['mum', 'grey', 'ovate'],       h: ['briar', 'bone', 'ovate'],      l: ['lily', 'bone', 'lance'],
  d: ['thistle', 'grey', 'pinnate'], c: ['poppy', 'char', 'pinnate'],    m: ['mum', 'burg', 'ovate'],
  w: ['anemone', 'grey', 'pinnate'], f: ['tulip', 'bone', 'lance'],      g: ['daisy', 'grey', 'lance'],
  p: ['rose', 'bone', 'ovate'],      b: ['spray', 'grey', 'ovate'],      v: ['bells', 'pink', 'lance'],
  k: ['thistle', 'burg', 'pinnate'], j: ['briar', 'pink', 'ovate'],      x: ['umbel', 'grey', 'pinnate'],
  q: ['anemone', 'burg', 'pinnate'], z: ['mum', 'bone', 'ovate'],
};
const ALL_GENES = Object.values(GENES);

function geneOf(ch) {
  const base = ch.toLowerCase().replace('đ', 'd').normalize('NFD')[0];
  return GENES[base] || ALL_GENES[ch.codePointAt(0) * 7 % ALL_GENES.length];
}

function makeRng(seed) {                       // one private, repeatable stream per plant
  const next = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = (a = 1, b) => b === undefined ? next() * a : a + next() * (b - a);
  r.int = (a, b) => Math.floor(r(a, b + 1));
  r.pick = list => list[Math.floor(next() * list.length)];
  return r;
}

/* ---------- 2. Drawing helpers ---------- */

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
const easeOut = v => 1 - (1 - clamp01(v)) ** 3;
const mixHex = (a, b, t) => lerpColor(color(a), color(b), t).toString('#rrggbb');

function softLine(c, pts, closed) {              // a soft line through a list of points
  const n = pts.length;
  c.beginPath();
  if (closed) {
    c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    c.closePath();
  } else {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++)
      c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    c.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

// The outline of one petal or leaf, as fractions of its length and half-width.
//   belly: where it is widest   round: fullness   blunt: how squared the tip is
function petalShape(r, { belly = 1.4, round = .7, blunt = .5, notch = 0, ruffle = .04, veins = 7 } = {}) {
  const n = 9, end = 1 - blunt * .13, up = [], down = [];
  const half = t => Math.sin(Math.PI * t ** belly) ** round;
  const wob = [r(TAU), r(TAU), r(TAU), r(TAU)];
  for (let i = 0; i <= n; i++) {
    const t = .02 + (end - .02) * i / n, w = half(t), k = ruffle * t;
    up.push([t + r(-k, k) * .6, w * (1 + Math.sin(t * 9 + wob[0]) * k * 1.6) + r(-k, k)]);
    down.push([t + r(-k, k) * .6, -w * (1 + Math.sin(t * 8 + wob[1]) * k * 1.6) + r(-k, k)]);
  }
  const lines = [];
  for (let i = 0; i < veins; i++) {
    const f = veins < 2 ? 0 : map(i, 0, veins - 1, -.78, .78) + r(-.05, .05);
    const a = r(.04, .14), b = r(.42, .82) * (1 - Math.abs(f) * .25);
    lines.push([a, b, f]);
    if (r() < .6) lines.push([r(.8, .86), r(.9, .95), f + r(-.06, .06)]);   // short engraved strokes at the tip
  }
  return { edge: [...up, [1.02 - notch, r(-.06, .06)], ...down.reverse()], half, lines };
}

function drawPetal(c, s, L, W, bend, tones, lineCol, weight) {
  const at = (t, h) => [t * L, h * W + bend * t * t * L];
  const pts = s.edge.map(p => at(p[0], p[1]));
  const g = c.createLinearGradient(0, 0, L, 0);
  g.addColorStop(0, tones[2]); g.addColorStop(.42, tones[1]); g.addColorStop(1, tones[0]);
  softLine(c, pts, true);
  c.fillStyle = g; c.fill();
  c.strokeStyle = `rgba(${INK},.78)`; c.lineWidth = weight; c.stroke();
  c.beginPath();                               // engraved veins
  for (const [a, b, f] of s.lines) {
    const m = (a + b) / 2, A = at(a, f * s.half(a)), M = at(m, f * s.half(m)), B = at(b, f * s.half(b));
    c.moveTo(A[0], A[1]); c.quadraticCurveTo(M[0], M[1], B[0], B[1]);
  }
  c.strokeStyle = lineCol; c.lineWidth = weight * .62; c.stroke();
}

function dot(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); }

/* ---------- 3. Flower species ----------
   A head is a list of petals {a: open angle, a0: closed angle, L, W, at: when it opens}
   plus a centre. Angle 0 points along the stem; units are the head radius. */

function ringOf(r, list, n, o, shape) {
  const spin = o.spin ?? r(TAU);
  for (let i = 0; i < n; i++) {
    list.push({
      a: spin + TAU * i / n + r(-1, 1) * (o.loose ?? .08), twist: r(.2, .6) * (r() < .5 ? -1 : 1),
      L: o.L * r(.9, 1.08), W: o.W * r(.88, 1.1), bend: r(-1, 1) * (o.bend ?? .05),
      s: petalShape(r, shape), at: o.at + (o.span ?? .5) * i / n, deep: o.deep ?? 0, ph: r(TAU),
    });
  }
}
function fanOf(r, list, angles, o, shape) {     // a flower seen from the side
  angles.forEach((a, i) => list.push({
    a: a + r(-.05, .05), a0: a * .25, L: o.L * r(.94, 1.06), W: o.W * r(.9, 1.1), bend: -a * (o.curl ?? .1) + r(-.04, .04),
    s: petalShape(r, shape), at: o.at + i * .12, deep: o.deep ?? 0, ph: r(TAU),
  }));
}

const SPECIES = {
  poppy(r, h) {
    const shape = { belly: 2, round: .55, blunt: 1, ruffle: .11, veins: 11 };
    const n = r.int(2, 3), spin = r(TAU);
    ringOf(r, h.petals, n, { spin, L: 1.04, W: .92, at: 0, span: .35, deep: .22, loose: .05 }, shape);
    ringOf(r, h.petals, n, { L: .86, W: .84, at: .35, span: .4, spin: spin + Math.PI / n, loose: .1 }, shape);
    h.centre = 'poppy'; h.size = 1.08; h.blot = true;
  },
  anemone(r, h) {
    const shape = { belly: 1.5, round: .75, blunt: .6, ruffle: .05, veins: 7 }, n = r.int(5, 7);
    ringOf(r, h.petals, n, { L: 1, W: .33, at: 0, deep: .25 }, shape);
    ringOf(r, h.petals, n, { L: .84, W: .31, at: .4 }, shape);
    h.centre = 'stamens';
  },
  briar(r, h) {
    ringOf(r, h.petals, 5, { L: 1, W: .5, at: 0, span: .8, loose: .05 }, { belly: 1.9, round: .62, blunt: .95, notch: r(.06, .15), ruffle: .05, veins: 9 });
    h.centre = 'stamens';
  },
  daisy(r, h) {
    const n = r.int(13, 19), shape = { belly: 1.35, round: .55, blunt: .7, notch: .03, ruffle: .03, veins: 3 };
    ringOf(r, h.petals, n, { L: 1, W: .115, at: 0, span: .6, deep: .2, bend: .09 }, shape);
    ringOf(r, h.petals, n - 2, { L: .92, W: .11, at: .25, span: .65, bend: .09 }, shape);
    h.centre = 'disc';
  },
  mum(r, h) {
    [[1, 17, .1], [.86, 16, .1], [.7, 14, .095], [.53, 12, .09], [.36, 9, .085], [.21, 6, .075]].forEach(([L, n, W], i) =>
      ringOf(r, h.petals, n, { L, W, at: i * .13, span: .3, bend: .17, loose: .12, deep: i * .07 }, { belly: 1.5, round: .7, blunt: .4, ruffle: .03, veins: 2 }));
    h.centre = 'none'; h.size = 1.04;
  },
  rose(r, h) {
    [[1, 6, .47], [.85, 6, .42], [.69, 5, .39], [.52, 5, .31], [.36, 4, .25], [.21, 3, .17]].forEach(([L, n, W], i) =>
      ringOf(r, h.petals, n, { L, W, at: i * .13, span: .28, loose: .14, deep: i * .06 }, { belly: 2.1, round: .6, blunt: .9, notch: r(0, .05), ruffle: .055, veins: 6 }));
    h.centre = 'none'; h.size = .95;
  },
  lily(r, h) {
    const spin = r(TAU), shape = { belly: .95, round: .95, blunt: .05, ruffle: .05, veins: 5 };
    ringOf(r, h.petals, 3, { L: 1.12, W: .2, at: 0, spin, bend: .2, deep: .15 }, shape);
    ringOf(r, h.petals, 3, { L: 1.12, W: .26, at: .4, spin: spin + Math.PI / 3, bend: .2 }, shape);
    h.centre = 'lily'; h.size = 1.12;
  },
  tulip(r, h) {
    const open = r(.8, 1.15), shape = { belly: 1.15, round: .75, blunt: .12, ruffle: .04, veins: 7 };
    fanOf(r, h.petals, [-.62 * open, .62 * open, 0], { L: 1.3, W: .36, at: 0, deep: .3 }, shape);
    fanOf(r, h.petals, [-.36 * open, .36 * open], { L: 1.2, W: .38, at: .4 }, shape);
    if (r() < .6) fanOf(r, h.petals, [r(-.1, .1)], { L: 1.04, W: .4, at: .7 }, shape);
    h.side = true; h.centre = 'cup';
  },
  thistle(r, h) {
    const shape = { belly: 1.2, round: .6, blunt: .3, notch: .08, ruffle: .02, veins: 1 };
    const order = Array.from({ length: 27 }, (_, i) => map(i, 0, 26, -1.05, 1.05)).sort((a, b) => Math.abs(b) - Math.abs(a));
    order.forEach((a, i) => h.petals.push({
      a: a + r(-.08, .08), a0: a * .2, L: r(.82, 1.12) * (1.12 - Math.abs(a) * .22), W: .05, bend: r(-.12, .12) + a * .1,
      s: petalShape(r, shape), at: i / 27 * .8, deep: r(.35), ph: r(TAU), from: .22 }));
    h.side = true; h.centre = 'calyx';
  },
  umbel(r, h) {
    const n = r.int(11, 15);
    for (let i = 0; i < n; i++) {
      const a = map(i, 0, n - 1, -1.15, 1.15) + r(-.06, .06);
      h.rays.push({ a, L: r(.9, 1.15) * (1.15 - Math.abs(a) * .2), bend: a * .16, at: r(.5), k: r.int(8, 11), q: .032, spread: .15, r });
    }
    h.rays.forEach(y => y.florets = Array.from({ length: y.k }, (_, j) => {
      const t = Math.sqrt(j / y.k) * y.spread, f = j * 2.4 + r(.5); return [Math.cos(f) * t * .7, Math.sin(f) * t, r(.75, 1.25), r(TAU)]; }));
    h.side = true; h.size = 1.15;
  },
  spray(r, h) {                                // small five-petalled flowers on fine branches
    const n = r.int(5, 8);
    for (let i = 0; i < n; i++) {
      const a = map(i, 0, n - 1, -1.2, 1.2) + r(-.12, .12);
      h.rays.push({ a, L: r(.5, 1.2) * (1.1 - Math.abs(a) * .12), bend: r(-.22, .22), at: r(.6), florets: [[0, 0, r(.85, 1.2), r(TAU)]], q: .135 });
    }
    h.side = true; h.size = 1.1;
  },
};

function makeHead(species, tone, r, R) {
  const h = { species, R, petals: [], rays: [], centre: '', size: 1, squash: r(.66, .98), face: r(-.35, .35), breath: r(TAU) };
  SPECIES[species](r, h);
  h.R = R * h.size;
  const other = r.pick(['bone', 'grey', tone]), k = r(.2);
  h.tones = TONES[tone].map((c, i) => mixHex(c, TONES[other][i], k));
  const dark = tone === 'char' || tone === 'burg';
  h.line = dark ? 'rgba(238,220,206,.3)' : `rgba(${INK},.34)`;
  if (h.blot) h.tones[2] = mixHex(h.tones[2], '#1d1715', .65);
  h.deep = [0, 1, 2, 3, 4].map(i => h.tones.map((c, j) => mixHex(c, h.tones[2], i * .13 * (j === 2 ? 0 : 1))));
  h.green = r.pick(GREENS);
  h.seeds = Array.from({ length: 64 }, () => r());
  return h;
}

function drawFloret(c, x, y, q, spin, u, h) {
  const e = easeOut(u), n = 5;
  if (e <= 0) return;
  for (let i = 0; i < n; i++) {
    const a = spin + TAU * i / n;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * q * .62 * e, y + Math.sin(a) * q * .62 * e, q * .56 * e, q * .42 * e, a, 0, TAU);
    c.fillStyle = h.tones[i % 2]; c.fill();
    c.strokeStyle = `rgba(${INK},.6)`; c.lineWidth = Math.min(.7, q * .12); c.stroke();
  }
  dot(c, x, y, q * .2 * e); c.fillStyle = h.tones[2]; c.fill();
}

// t: seconds since the bud began to open. live: how strongly single petals still breathe.
const OPEN = 2.5, UNFOLD = 1.9;                // the window in which petals start, and the time each takes
function drawHead(c, h, t, live, now) {
  const R = h.R, weight = constrain(R * .016, .5, .95), bud = easeOut(t / .9 + .35);

  if (h.rays.length) {
    c.strokeStyle = h.green[1];
    for (const y of h.rays) {
      const g = ease((t + .3 - y.at) / 1.4); if (g <= 0) continue;
      const L = y.L * R * g * (1 + .01 * live * Math.sin(now + y.a * 3));
      const ex = Math.cos(y.a) * L, ey = Math.sin(y.a) * L, b = y.bend * L;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(ex * .45 + b * .5, ey * .28, ex, ey);
      c.lineWidth = weight * 1.1; c.stroke();
      y.ex = ex; y.ey = ey;
    }
    for (const y of h.rays) y.florets.forEach((f, j) => {
      if (y.ex === undefined) return;
      const u = (t - .9 - y.at * 1.6 - j * .09) / 1.5;
      drawFloret(c, y.ex + f[0] * R, y.ey + f[1] * R, y.q * R * f[2], f[3], u, h);
    });
    return;
  }

  if (h.side || t < 1.6) {                     // the bud, later hidden beneath its petals
    const q = R * (h.centre === 'calyx' ? .3 : h.side ? .15 : .17) * bud;
    c.beginPath(); c.ellipse(h.side ? q * .5 : 0, 0, q * 1.15, q * .86, 0, 0, TAU);
    c.fillStyle = h.green[0]; c.fill(); c.strokeStyle = `rgba(${INK},.75)`; c.lineWidth = weight; c.stroke();
  }
  for (const p of h.petals) {
    const u = (t - p.at * OPEN) / UNFOLD; if (u <= 0) continue;
    const e = easeOut(u), wide = ease(u * .85 + .15 * u * u);
    const L = p.L * R * lerp(.14, 1, e) * (1 + .022 * live * Math.sin(now * 1.15 + p.ph));
    const W = p.W * R * lerp(.16, 1, wide);
    c.save();
    c.rotate(p.a0 !== undefined ? lerp(p.a0, p.a, ease(u)) : p.a + p.twist * (1 - e));
    if (p.from) c.translate(p.from * R, 0);
    drawPetal(c, p.s, L, W, p.bend * e, h.deep[Math.min(4, Math.floor(p.deep / .13))], h.line, weight);
    c.restore();
  }
  drawCentre(c, h, t, weight);
}

function drawCentre(c, h, t, weight) {
  const R = h.R, S = h.seeds, u = ease((t - 1.3) / 2.4);
  const ink = `rgba(${INK},.85)`;
  if (h.centre === 'calyx') {                  // thistle: a scaled cup in front of the filaments
    const q = R * .3 * easeOut(t / .9 + .35);
    c.save(); c.beginPath(); c.ellipse(q * .55, 0, q * 1.2, q * .92, 0, 0, TAU);
    c.fillStyle = h.green[0]; c.fill(); c.strokeStyle = ink; c.lineWidth = weight; c.stroke(); c.clip();
    c.beginPath();
    for (let i = -5; i < 8; i++) {
      c.moveTo(i * q * .36, -q); c.lineTo(i * q * .36 + q * 1.1, q);
      c.moveTo(i * q * .36, q); c.lineTo(i * q * .36 + q * 1.1, -q);
    }
    c.lineWidth = weight * .6; c.stroke(); c.restore();
    return;
  }
  if (h.centre === 'cup') {                    // tulip: two small sepals
    c.strokeStyle = ink; c.lineWidth = weight; c.fillStyle = h.green[0];
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(-R * .06, 0); c.quadraticCurveTo(R * .06, s * R * .22, R * .34 * bloomed(t), s * R * .17);
      c.quadraticCurveTo(R * .14, s * R * .04, -R * .06, 0); c.fill(); c.stroke();
    }
    return;
  }
  if (u <= 0 || h.centre === 'none') return;
  if (h.centre === 'disc') {
    const q = R * .24 * u;
    dot(c, 0, 0, q); c.fillStyle = '#a08a66'; c.fill(); c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
    c.fillStyle = ink;
    for (let i = 0; i < 64; i++) {             // seeds laid out by the golden angle
      const d = Math.sqrt(i / 64) * q * .95, a = i * 2.39996;
      dot(c, Math.cos(a) * d, Math.sin(a) * d, R * lerp(.016, .009, S[i]) * (1 + i / 64)); c.fill();
    }
    return;
  }
  const n = { poppy: 40, stamens: 30, lily: 6 }[h.centre], poppy = h.centre === 'poppy', lily = h.centre === 'lily';
  const pale = poppy ? 'rgba(236,222,204,.55)' : ink;
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n + (S[i] - .5) * (lily ? .5 : .3), d = R * u * (lily ? .52 + S[i] * .12 : .2 + S[i + 8] * .2);
    const x = Math.cos(a) * d, y = Math.sin(a) * d, b = (S[i + 4] - .5) * d * .4;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * .5 - y * b / d, y * .5 + x * b / d, x, y);
    c.strokeStyle = poppy ? pale : ink; c.lineWidth = weight * .65; c.stroke();
    c.beginPath(); c.ellipse(x, y, R * (lily ? .075 : .026), R * (lily ? .024 : .02), a + 1.4, 0, TAU);
    c.fillStyle = lily ? '#5d3524' : '#2b2320'; c.fill();
  }
  const q = R * (poppy ? .16 : lily ? .045 : .12) * u;
  dot(c, 0, 0, q); c.fillStyle = h.green[poppy ? 0 : 1]; c.fill(); c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
  c.beginPath();
  for (let i = 0; i < 9 && !lily; i++) { const a = TAU * i / 9; c.moveTo(0, 0); c.lineTo(Math.cos(a) * q * .85, Math.sin(a) * q * .85); }
  c.lineWidth = weight * .8; c.stroke();
}
const bloomed = t => ease(t / 2);

/* ---------- 4. Plants ---------- */

const bez = (a, b, c, d, t) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; };

// One stem with its leaves and its flower. A plant has a main shoot and may grow more.
class Shoot {
  constructor(r, gene, x, y, tx, ty, U, R, small) {
    const [species, tone, leaf] = gene;
    this.age = 0; this.x = x; this.y = y; this.small = small;
    this.stemTime = small ? 2 : 2.7;
    this.green = r.pick(GREENS);
    const dx = tx - x, dy = ty - y, len = Math.hypot(dx, dy), lean = Math.sign(dx || 1);
    const bells = species === 'bells';
    const up = -Math.PI / 2 + (small ? lean * .9 : r(-.3, .3)), end = bells ? (lean > 0 ? .5 : Math.PI - .5) : Math.atan2(dy, dx) + r(-.35, .35);
    const p = [x, y, x + Math.cos(up) * len * .5, y + Math.sin(up) * len * .5, tx - Math.cos(end) * len * .32, ty - Math.sin(end) * len * .32, tx, ty];
    this.N = 26; this.pts = [];
    for (let i = 0; i <= this.N; i++) {
      const t = i / this.N;
      this.pts.push([bez(p[0], p[2], p[4], p[6], t), bez(p[1], p[3], p[5], p[7], t)]);
    }
    this.width = U * (small ? .016 : .025) * r(.85, 1.2);
    this.end = end; this.len = len;
    this.leaves = [];
    const leafShape = { ovate: { belly: .85, round: .8, blunt: .05, ruffle: .04, veins: 6 }, lance: { belly: .9, round: .95, blunt: 0, ruffle: .02, veins: 3 }, pinnate: { belly: 1, round: .8, blunt: .1, ruffle: .03, veins: 1 } }[leaf];
    const count = small ? r.int(1, 2) : r.int(2, 4);
    let side = r() < .5 ? -1 : 1;
    for (let i = 0; i < count; i++, side = -side) {
      const t = map(i + r(.2, .8), 0, count, .14, bells ? .42 : .74);
      const L = U * (leaf === 'lance' ? r(.3, .52) : leaf === 'pinnate' ? r(.3, .46) : r(.22, .36)) * (small ? .62 : 1) * (1.1 - t * .45);
      this.leaves.push({ t, side, kind: leaf, L, W: L * { ovate: .26, lance: .1, pinnate: .1 }[leaf], turn: r(.5, 1), bend: r(.05, .3) * side, s: petalShape(r, leafShape),
        sub: leaf === 'pinnate' ? Array.from({ length: r.int(7, 9) }, () => petalShape(r, leafShape)) : null });
    }
    this.headAt = this.stemTime * .78;
    if (bells) {
      this.bells = Array.from({ length: small ? 3 : r.int(5, 7) }, (_, i) => {
        return { t: .46 + i * (small ? .2 : .088), drop: r(.07, .12) * U, q: U * r(.12, .15) * (small ? .75 : 1) * (1.12 - i * .07), tilt: r(-.2, .2), at: i * .34, tones: TONES[tone], s: [0, 1, 2].map(() => petalShape(r, { belly: 1.2, round: .6, blunt: .35, ruffle: .03, veins: 3 })) };
      }).filter(b => b.t <= 1);
      this.line = `rgba(${INK},.34)`;
    } else this.head = makeHead(species, tone, r, R);
    this.total = this.headAt + OPEN + UNFOLD + .4;
  }

  at(t) {                                      // position and direction along the stem
    const f = clamp01(t) * this.N, i = Math.min(this.N - 1, Math.floor(f)), a = this.pts[i], b = this.pts[i + 1], k = f - i;
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
  }

  drawBody(c) {
    if (this.base) this.base.drawBase(c, this.age, this.green);
    const g = ease(this.age / this.stemTime); if (g <= .01) return;
    const left = [], right = [], n = Math.max(3, Math.ceil(g * this.N));
    for (let i = 0; i <= n; i++) {
      const t = g * i / n, [x, y, a] = this.at(t), w = this.width * (1 - .5 * t) * Math.min(1, (g - t) / .12 * .8 + .25);
      left.push([x - Math.sin(a) * w, y + Math.cos(a) * w]); right.push([x + Math.sin(a) * w, y - Math.cos(a) * w]);
    }
    for (const l of this.leaves) this.drawLeaf(c, l, (this.age - l.t * this.stemTime * .9 - .25) / 2.1);
    c.beginPath(); left.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    right.reverse().forEach(p => c.lineTo(p[0], p[1])); c.closePath();
    c.fillStyle = this.green[0]; c.fill();
    c.strokeStyle = `rgba(${INK},.72)`; c.lineWidth = .7; c.stroke();
    if (this.bells) for (const b of this.bells) this.drawBell(c, b, (this.age - this.headAt - b.at) / 2.2);
  }

  drawLeaf(c, l, u) {
    if (u <= 0) return;
    const [x, y, a] = this.at(l.t), e = easeOut(u), w = ease(u);
    c.save(); c.translate(x, y); c.rotate(a + l.side * lerp(.15, l.turn, e));
    const tones = [this.green[0], this.green[0], this.green[1]], line = `rgba(${INK},.4)`, L = l.L * lerp(.1, 1, e);
    if (l.sub) {
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * .5, l.bend * L * .25, L, l.bend * L);
      c.strokeStyle = this.green[1]; c.lineWidth = .9; c.stroke();
      l.sub.forEach((s, i) => {
        const last = i === l.sub.length - 1, pair = Math.floor(i / 2) + 1, t = last ? 1 : pair / (l.sub.length / 2 + .6), uu = clamp01(u * 1.6 - t * .6);
        if (uu <= 0) return;
        c.save(); c.translate(L * t, l.bend * L * t * t); c.rotate(last ? l.bend : (i % 2 ? 1 : -1) * .85);
        const q = l.L * .34 * (1.15 - t * .45) * easeOut(uu); drawPetal(c, s, q, q * .26, 0, tones, line, .55); c.restore();
      });
    } else {
      drawPetal(c, l.s, L, l.W * lerp(.2, 1, w), l.bend * e, tones, line, .65);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * .5, l.bend * e * L * .25, L * .94, l.bend * e * L * .88);
      c.strokeStyle = `rgba(${INK},.6)`; c.lineWidth = .6; c.stroke();
    }
    c.restore();
  }

  drawBell(c, b, u) {
    if (u <= 0) return;
    const [x, y] = this.at(b.t), e = easeOut(u), o = ease(u), d = b.drop * e;
    c.save(); c.translate(x, y); c.rotate(b.tilt);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(d * .5, d * .1, d * .4, d); c.strokeStyle = this.green[1]; c.lineWidth = .9; c.stroke();
    c.translate(d * .4, d); c.rotate(Math.PI / 2);
    const q = b.q * lerp(.2, 1, e) * 1.25;
    [[-.36, .3], [.36, .3], [0, .36]].forEach(([a, w], i) => {
      c.save(); c.rotate(a * o); drawPetal(c, b.s[i], q * (i === 2 ? .93 : 1), q * w * lerp(.5, 1, o), -a * .5 * o, b.tones, this.line, .65); c.restore();
    });
    dot(c, 0, 0, q * .1); c.fillStyle = this.green[1]; c.fill();
    c.restore();
  }

  drawBloom(c, live, now) {                    // drawn around the head's own centre
    const h = this.head, t = this.age - this.headAt; if (!h || t <= 0) return;
    const a = this.at(1)[2];
    c.save(); c.rotate(a + (h.side ? 0 : h.face));
    if (!h.side) c.scale(h.squash, 1);
    drawHead(c, h, t, live, now); c.restore();
  }

  bounds() {                                   // the patch of paper this shoot can reach
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    const add = (x, y, q) => { b[0] = Math.min(b[0], x - q); b[1] = Math.min(b[1], y - q); b[2] = Math.max(b[2], x + q); b[3] = Math.max(b[3], y + q); };
    for (const p of this.pts) add(p[0], p[1], this.width + 3);
    for (const l of this.leaves) {
      const [x, y, a] = this.at(l.t);
      for (const f of [.15, l.turn, l.turn + l.bend * l.side]) add(x + Math.cos(a + l.side * f) * l.L, y + Math.sin(a + l.side * f) * l.L, l.L * .34);
    }
    for (const q of this.bells || []) { const [x, y] = this.at(q.t); add(x, y + q.drop, q.q * 1.7); }
    if (this.base) {
      for (const o of this.base.sprouts) add(o.x, o.y, o.L * 1.15);
      for (const o of this.base.roots) for (const p of o.pts) add(o.x + p[0], o.y + p[1], 2);
    }
    return b;
  }

  // A shoot is drawn into two small pictures, stem and flower, so that swaying and
  // breathing cost almost nothing. While it grows the pictures are repainted in turn.
  paint(now) {
    const live = CALM ? 0 : clamp01((this.total + 2.5 - this.age) / 2);
    if (!this.body) {
      this.body = picture(this.bounds());
      if (this.head) { const q = this.head.R * 1.65; this.bloom = picture([-q, -q, q, q]); }
    }
    if (!this.bodyDone) { repaint(this.body, c => this.drawBody(c)); this.bodyDone = this.age > (this.bells ? this.total : this.stemTime + 2.5); }
    if (this.head && this.age > this.headAt) repaint(this.bloom, c => this.drawBloom(c, live, now));
    this.painted = now; this.done = this.age > this.total + 2.5;
  }

  draw(c, now) {
    if (!this.body) return;
    stamp(c, this.body);
    if (!this.head || this.age < this.headAt) return;
    const [x, y] = this.at(1), h = this.head;
    c.save(); c.translate(x, y);
    if (!CALM) { const s = 1 + .016 * Math.sin(now * .9 + h.breath); c.rotate(.022 * Math.sin(now * .55 + h.breath * 2)); c.scale(s, s); }
    stamp(c, this.bloom);
    c.restore();
  }
}

function picture([x0, y0, x1, y1]) {
  const d = pixelDensity() * 1.1, cv = document.createElement('canvas');
  cv.width = Math.ceil((x1 - x0) * d); cv.height = Math.ceil((y1 - y0) * d);
  return { cv, c: cv.getContext('2d'), d, x: x0, y: y0, w: cv.width / d, h: cv.height / d };
}
function repaint({ cv, c, d, x, y }, draw) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(d, 0, 0, d, -x * d, -y * d); draw(c);
}
const stamp = (c, b) => c.drawImage(b.cv, b.x, b.y, b.w, b.h);

// Each frame repaints only the growing shoots that have waited longest.
function paintGrowing(now) {
  const list = [], start = performance.now();
  for (const o of [...letters, ...ghosts]) if (o.plant) for (const s of o.plant.shoots) if (!s.done) list.push(s);
  list.sort((a, b) => (a.painted || 0) - (b.painted || 0));
  for (let i = 0; i < list.length && i < 8 && (i === 0 || performance.now() - start < 6); i++) list[i].paint(now);
}

const MAX_SHOOTS = 5;
class Plant {
  constructor(letter) {
    const r = this.r = makeRng(Math.floor(random(1e9)));
    this.letter = letter; this.gene = geneOf(letter.ch);
    this.U = letter.unit = plantUnit(letter.size);
    this.turn = 0; this.spin = 0; this.ph = r(TAU); this.alpha = 1; this.fall = 0;
    const s = letter.size, shape = glyphOf(letter.ch), tops = shape.tops.filter(p => p[1] < shape.top * .6);
    const root = r.pick(tops.length ? tops : shape.tops);
    this.ax = root[0]; this.ay = root[1] + .02;    // anchor, in ems, on the ink of the letter itself
    const mark = /[\p{P}\p{S}]/u.test(letter.ch), big = letter.ch !== letter.ch.toLowerCase();
    this.R = this.U * r(.3, .42) * (mark ? .6 : big ? 1.2 : 1);
    const [tx, ty] = this.findSpace(r, mark ? .6 : 1);
    this.shoots = [new Shoot(r, this.gene, 0, 0, tx, ty, this.U, this.R, false)];
    this.shoots[0].base = this;

    const k = s / this.U, small = { belly: .9, round: .85, blunt: .05, ruffle: .03, veins: 3 };
    this.sprouts = Array.from({ length: r.int(2, 4) }, () => {   // leaves that push out of the letter's edge
      const p = r.pick(shape.sides);
      return { x: (p[0] - this.ax) * k * this.U, y: (p[1] - this.ay) * k * this.U, a: p[2] + r(-.5, .5) - .3 * Math.sign(Math.cos(p[2])), L: this.U * r(.13, .24), at: r(.1, 1.6), s: petalShape(r, small), b: r(-.2, .2) };
    });
    this.roots = Array.from({ length: r.int(4, 6) }, () => {
      const p = r.pick(shape.feet), L = this.U * r(.16, .42), pts = [[0, 0]];
      let a = Math.PI / 2 + r(-.5, .5), x = 0, y = 0;
      for (let i = 0; i < 9; i++) { a += r(-.42, .42) + (Math.PI / 2 - a) * .12; x += Math.cos(a) * L / 9; y += Math.sin(a) * L / 9; pts.push([x, y]); }
      return { x: (p[0] - this.ax) * s, y: (p[1] - this.ay) * s, pts, at: r(.8) };
    });
  }

  // Look for a clear patch of paper, away from other flowers and from the words.
  findSpace(r, reach) {
    const L = this.letter, ox = L.tx + this.ax * L.size, oy = L.ty + this.ay * L.size, U = this.U;
    let best, least = Infinity;
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + r(-1.05, 1.05), d = U * r(.62, 1.5) * reach, x = Math.cos(a) * d, y = Math.sin(a) * d, X = ox + x, Y = oy + y, R = this.R;
      let cost = r(.25) + Math.abs(a + Math.PI / 2) * .12;
      cost += 4 * Math.max(0, R * 1.1 - X, X + R * 1.1 - width, R * 1.1 - Y) / R;
      for (const o of letters.concat(ghosts)) {
        if (o.plant) for (const b of o.plant.blooms()) cost += 1.5 * Math.max(0, 1 - Math.hypot(b[0] - X, b[1] - Y) / (R + b[2])) * (o.ghost ? .4 : 1);
        if (o.ghost || o.blank) continue;
        const cx = constrain(X, o.tx, o.tx + o.w), cy = constrain(Y, o.ty - o.size * .5, o.ty);
        cost += Math.max(0, 1 - Math.hypot(cx - X, cy - Y) / R) * (o === L ? 1.6 : .8);
      }
      if (cost < least) { least = cost; best = [x, y]; }
    }
    return best;
  }

  blooms() {
    const L = this.letter, k = plantUnit(L.size) / this.U, ox = L.tx + this.ax * L.size, oy = L.ty + this.ay * L.size;
    return this.shoots.map(s => { const p = s.pts[s.N]; return [ox + p[0] * k, oy + p[1] * k, s.head ? s.head.R * k : this.U * .3]; });
  }

  grow() {                                     // returning to a letter lets it branch
    const last = this.shoots[this.shoots.length - 1];
    if (this.shoots.length >= MAX_SHOOTS || last.age < last.total * .75) { this.spin += this.r(-.25, .25); return; }
    const r = this.r, main = this.shoots[0], [x, y, a] = main.at(r(.22, .66));
    const side = this.shoots.length % 2 ? 1 : -1, b = a + side * r(.55, 1.15), d = this.U * r(.42, .8);
    this.shoots.push(new Shoot(r, this.gene, x, y, x + Math.cos(b) * d, y + Math.sin(b) * d, this.U, this.R * r(.42, .62), true));
  }

  step(dt, now) {
    for (const s of this.shoots) s.age += dt * (CALM ? 4 : 1);
    this.spin += (-this.turn * 5 - this.spin * 1.7) * dt; this.turn += this.spin * dt;   // a slow spring
  }

  drawBase(c, age, green) {                    // roots below the letter, sprouts along its edge
    c.strokeStyle = `rgba(${INK},.5)`; c.lineCap = 'round';
    for (const o of this.roots) {
      const g = ease((age - o.at) / 3.4), n = Math.floor(g * 9); if (g <= 0) continue;
      const pts = o.pts.slice(0, n + 1), q = o.pts[Math.min(9, n + 1)], p = o.pts[n], f = g * 9 - n;
      pts.push([lerp(p[0], q[0], f), lerp(p[1], q[1], f)]);
      c.save(); c.translate(o.x, o.y); softLine(c, pts); c.lineWidth = .75; c.stroke(); c.restore();
    }
    for (const o of this.sprouts) {
      const u = (age - o.at) / 2.2; if (u <= 0) continue;
      c.save(); c.translate(o.x, o.y); c.rotate(o.a);
      drawPetal(c, o.s, o.L * lerp(.1, 1, easeOut(u)), o.L * .24 * ease(u), o.b, [green[0], green[0], green[1]], `rgba(${INK},.4)`, .6); c.restore();
    }
  }

  draw(c, now) {
    const L = this.letter, k = plantUnit(L.size) / this.U, sway = CALM ? 0 : .016 * Math.sin(now * .62 + this.ph) + this.turn;
    c.save(); c.globalAlpha = this.alpha;
    c.translate(L.x + this.ax * L.size, L.y + this.ay * L.size + this.fall); c.scale(k, k);
    c.rotate(sway);
    for (let i = this.shoots.length - 1; i >= 0; i--) this.shoots[i].draw(c, now);
    c.restore();
  }
}
const plantUnit = size => constrain(size, 44, 118);

/* ---------- 5. Text ---------- */

let letters = [], ghosts = [], falling = [];   // the sentence, flowers of erased letters, flowers being cleared
let typeSize = 80, hovered = null, bloomsMade = 0;

// Where the ink of a glyph lies, in ems: its upper edge, its feet and its flanks.
const glyphs = new Map();
function glyphOf(ch) {
  if (glyphs.has(ch)) return glyphs.get(ch);
  const E = 100, W = 220, H = 200, ox = 50, oy = 135, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.font = `${E}px ${FONT}`; c.fillText(ch, ox, oy);
  const d = c.getImageData(0, 0, W, H).data, on = (x, y) => d[(y * W + x) * 4 + 3] > 120;
  const tops = [], feet = [], sides = []; let top = 0;
  for (let x = 0; x < W; x += 2) {
    let a = -1, b = -1;
    for (let y = 0; y < H; y++) if (on(x, y)) { if (a < 0) a = y; b = y; }
    if (a >= 0) { tops.push([(x - ox) / E, (a - oy) / E]); feet.push([(x - ox) / E, (b - oy) / E]); top = Math.min(top, (a - oy) / E); }
  }
  for (let y = 0; y < H; y += 3) {
    let a = -1, b = -1;
    for (let x = 0; x < W; x++) if (on(x, y)) { if (a < 0) a = x; b = x; }
    if (a >= 0) sides.push([(a - ox) / E, (y - oy) / E, Math.PI], [(b - ox) / E, (y - oy) / E, 0]);
  }
  const low = Math.max(...feet.map(f => f[1]));
  const g = tops.length ? { tops, feet: feet.filter(f => f[1] > low - .12), sides, top } : { tops: [[.2, -.3]], feet: [[.2, 0]], sides: [[.2, -.2, 0]], top: -.3 };
  glyphs.set(ch, g);
  return g;
}

const splitter = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const split = s => splitter ? Array.from(splitter.segment(s), x => x.segment) : Array.from(s);
const baseOf = ch => ch.toLowerCase().normalize('NFD')[0];

function newLetter(ch) { return { ch, blank: /^\s+$/.test(ch), x: null, y: 0, tx: 0, ty: 0, w: 0, size: typeSize, ink: 1, born: millis() / 1000, wear: random(.6, 1.4), plant: null }; }

// Match the new sentence against the old one so that surviving letters keep their flowers.
function setText(str) {
  const next = split(str.normalize('NFC').replace(/\r/g, '')), old = letters;
  let a = 0, b = 0;
  while (a < next.length && a < old.length && next[a] === old[a].ch) a++;
  while (b < next.length - a && b < old.length - a && next[next.length - 1 - b] === old[old.length - 1 - b].ch) b++;
  const gone = old.slice(a, old.length - b), came = next.slice(a, next.length - b);
  const middle = came.map((ch, i) => {
    const o = gone[i];
    if (o && baseOf(o.ch) === baseOf(ch) && o.ch !== ' ') { gone[i] = null; o.ch = ch; return o; }   // an accent was added
    return newLetter(ch);
  });
  for (const o of gone) if (o && o.plant) { o.ghost = true; ghosts.push(o); }
  while (ghosts.length > 90) falling.push(ghosts.shift().plant);
  letters = [...old.slice(0, a), ...middle, ...old.slice(old.length - b)];
  document.querySelector('canvas')?.setAttribute('aria-label', 'The words: ' + str);
  layout();
}

function layout() {
  const c = drawingContext, wide = width > 700, mx = Math.max(22, width * (wide ? .09 : .06));
  const top = Math.max(wide ? 96 : 84, height * .13), bottom = Math.max(128, height * .17);
  const W = width - mx * 2, H = height - top - bottom;
  // Lines step inward like verse when there is room for it
  const indents = wide ? [0, .95, .35, 1.4, .6, 1.1] : [0, .3, .1, .4, .2, .35];
  let lines, s, lead;
  for (s = Math.min(width * .17, height * .24, 168); s > 18; s *= .95) {
    c.font = `${s}px ${FONT}`; lead = s * (s > 60 ? 1.62 : 1.75);
    lines = wrapLines(c, W, s, indents);
    if (lines && s * 1.35 + (lines.length - 1) * lead <= H) break;
  }
  typeSize = s; if (!lines) lines = wrapLines(c, W, s, [0], true);
  const widths = lines.map((l, i) => c.measureText(l.map(o => o.ch).join('')).width + indents[i % indents.length] * s);
  const x0 = (width - Math.max(0, ...widths)) / 2, tall = s * 1.35 + (lines.length - 1) * lead;
  const y0 = top + (H - tall) * .5 + s * 1.06;
  lines.forEach((line, i) => {
    let str = '', x = x0 + indents[i % indents.length] * s;
    for (const o of line) {
      const from = c.measureText(str).width; str += o.ch;
      o.tx = x + from; o.ty = y0 + i * lead; o.w = c.measureText(str).width - from;
      if (o.x === null) { o.x = o.tx; o.y = o.ty; o.size = s; }
    }
  });
}

function wrapLines(c, W, s, indents, force) {
  const lines = [[]]; let word = [];
  const room = () => W - indents[(lines.length - 1) % indents.length] * s, size = a => c.measureText(a.map(o => o.ch).join('')).width;
  let ok = true;
  const place = () => {
    if (!word.length) return;
    const line = lines[lines.length - 1];
    if (line.length && size([...line, ...word]) > room()) lines.push([]);
    if (size(word) > room()) {
      if (!force && s > 34) ok = false;        // a very long word shrinks first, then breaks
      else for (const o of word) { if (size([...lines[lines.length - 1], o]) > room()) lines.push([]); lines[lines.length - 1].push(o); }
      if (!ok) return; word = []; return;
    }
    lines[lines.length - 1].push(...word); word = [];
  };
  for (const o of letters) {
    if (o.ch === '\n') { place(); lines.push([]); }
    else if (o.blank) { place(); lines[lines.length - 1].push(o); }
    else word.push(o);
    if (!ok) return null;
  }
  place();
  return ok ? lines : null;
}

function letterAt(x, y) {
  let best = null, near = Infinity;
  for (const o of letters) {
    if (o.blank) continue;
    const s = o.size, pad = Math.max(2, (s * .34 - o.w) / 2), g = glyphOf(o.ch);
    if (x < o.x - pad || x > o.x + o.w + pad || y < o.y + Math.min(g.top, -.45) * s - s * .06 || y > o.y + s * .24) continue;
    const d = Math.abs(x - (o.x + o.w / 2));
    if (d < near) { near = d; best = o; }
  }
  return best;
}

function bloom(o) {
  if (o.plant) return o.plant.grow();
  o.plant = new Plant(o);
  if (++bloomsMade === 9) document.getElementById('hint').classList.add('gone');
}

/* ---------- 6. Paper, loop, input ---------- */

let paper;
function makePaper() {
  paper && paper.remove();
  paper = createGraphics(width, height); paper.pixelDensity(1);
  const c = paper.drawingContext, W = paper.width, H = paper.height, img = c.createImageData(W, H), d = img.data;
  const q = 14, gw = Math.ceil(W / q) + 2, gh = Math.ceil(H / q) + 2, cloud = new Float32Array(gw * gh);
  noiseDetail(4, .55);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) cloud[j * gw + i] = noise(i * .07, j * .07) - .5;
  for (let y = 0, k = 0; y < H; y++) {
    const j = Math.floor(y / q), v = y / q - j, laid = y % 5 === 0 ? -1.2 : 0;   // faint laid lines of handmade paper
    for (let x = 0; x < W; x++, k += 4) {
      const i = Math.floor(x / q), u = x / q - i, n = j * gw + i;
      const m = (cloud[n] * (1 - u) + cloud[n + 1] * u) * (1 - v) + (cloud[n + gw] * (1 - u) + cloud[n + gw + 1] * u) * v;
      const g = (Math.random() + Math.random() - 1) * 7 + m * 26 + laid;
      d[k] = 237 + g; d[k + 1] = 229 + g * 1.04; d[k + 2] = 213 + g * 1.25; d[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  for (let i = 0; i < W * H / 9000; i++) {      // fibres
    const x = random(W), y = random(H), a = random(TAU), l = random(5, 22);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5 + random(-4, 4), y + Math.sin(a) * l * .5 + random(-4, 4), x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.strokeStyle = random() < .5 ? 'rgba(96,78,56,.10)' : 'rgba(255,252,242,.35)'; c.lineWidth = random(.4, .9); c.stroke();
  }
  for (let i = 0; i < 16; i++) {                // foxing
    const x = random(W), y = random(H), r = random(2, 13), g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(146,104,62,.15)'); g.addColorStop(1, 'rgba(146,104,62,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const e = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .56);
  e.addColorStop(0, 'rgba(120,92,58,0)'); e.addColorStop(1, 'rgba(120,92,58,.2)'); c.fillStyle = e; c.fillRect(0, 0, W, H);
}

function setup() {
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  const cv = createCanvas(windowWidth, windowHeight);
  cv.elt.setAttribute('role', 'img');
  makePaper();
  const box = document.getElementById('words');
  const fit = () => { box.style.height = '44px'; box.style.height = Math.min(92, box.scrollHeight + 1) + 'px'; };
  const load = async () => {                   // accented and non-Latin letters arrive in their own font files
    try { await document.fonts.load(`80px ${FONT}`, box.value || 'a'); } catch (e) { /* the fallback serif is used */ }
  };
  const read = () => { fit(); setText(box.value); const was = drawingWidths(); load().then(() => { if (drawingWidths() !== was) { glyphs.clear(); layout(); } }); };
  const drawingWidths = () => { drawingContext.font = `80px ${FONT}`; return drawingContext.measureText(box.value).width; };
  box.addEventListener('input', read);
  let mine = false;                            // the first touch selects the opening line, ready to be replaced
  box.addEventListener('pointerup', () => { if (!mine) { mine = true; box.select(); } });
  document.getElementById('desk').addEventListener('submit', e => e.preventDefault());
  document.getElementById('reset').addEventListener('click', () => {
    for (const o of [...letters, ...ghosts]) { if (o.plant) falling.push(o.plant); o.plant = null; o.born = millis() / 1000; }
    ghosts = []; bloomsMade = 0; document.getElementById('hint').classList.remove('gone');
  });
  document.addEventListener('keydown', e => {  // typing anywhere writes on the page
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !['TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName)) {
      box.focus();
      if (mine) box.setSelectionRange(box.value.length, box.value.length); else { mine = true; box.select(); }
    }
  });

  let px = null, py = null;
  const pass = e => {
    const x = e.clientX, y = e.clientY, o = letterAt(x, y);
    if (o !== hovered) { hovered = o; if (o) bloom(o); }
    if (px !== null && !CALM) {                // the hand stirs the air
      const push = constrain(x - px, -30, 30);
      for (const l of letters) if (l.plant) for (const b of l.plant.blooms()) {
        const d = Math.hypot(b[0] - x, b[1] - y); if (d < 90) l.plant.spin += push * .0009 * (1 - d / 90);
      }
    }
    px = x; py = y;
  };
  cv.elt.addEventListener('pointermove', pass);
  cv.elt.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { hovered = null; px = null; } pass(e); });
  const leave = () => { hovered = null; px = null; };
  cv.elt.addEventListener('pointerleave', leave); cv.elt.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });

  load().then(() => {
    glyphs.clear(); fit(); setText(box.value);
    // Three letters flower by themselves, so the page is never mute
    const first = letters.filter(o => !o.blank);
    [.16, .56, .9].forEach((f, i) => setTimeout(() => { const o = first[Math.floor(f * first.length)]; if (letters.includes(o) && !o.plant) bloom(o); }, 500 + i * 1100));
  });
}

let resizing;
function windowResized() {
  const kx = windowWidth / width, ky = windowHeight / height;
  resizeCanvas(windowWidth, windowHeight);
  for (const o of ghosts) { o.x *= kx; o.tx *= kx; o.y *= ky; o.ty *= ky; }
  layout(); clearTimeout(resizing); resizing = setTimeout(makePaper, 200);
}

function drawLetters(c, print) {
  for (const o of letters) {
    if (o.blank) continue;
    c.globalAlpha = print ? o.ink * .42 : o.ink;
    c.font = `${o.size}px ${FONT}`; c.fillText(o.ch, o.x, o.y);
  }
  c.globalAlpha = 1;
}

function draw() {
  const dt = Math.min(.05, deltaTime / 1000), now = millis() / 1000, c = drawingContext, glide = 1 - Math.exp(-dt * 6);
  paintGrowing(now);
  image(paper, 0, 0, width, height);
  c.fillStyle = `rgb(${INK})`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';

  for (const o of letters) {
    o.x += (o.tx - o.x) * glide; o.y += (o.ty - o.y) * glide; o.size += (typeSize - o.size) * glide;
    // Time wears the ink away, unless the letter has flowered
    const want = o.plant || o === hovered ? 1 : 1 - .56 * ease((now - o.born - 6) / (55 * o.wear));
    o.ink += (want - o.ink) * (1 - Math.exp(-dt * 1.4));
  }

  falling = falling.filter(p => p.alpha > .01);
  for (const p of falling) { p.alpha = Math.max(0, p.alpha - dt / 1.9); p.fall += dt * 9; }
  for (const o of ghosts) {                    // an erased letter leaves its impression, and its flower
    o.ink += (.13 - o.ink) * (1 - Math.exp(-dt * 1.2)); c.globalAlpha = o.ink; c.fillStyle = `rgb(${INK})`;
    c.font = `${o.size}px ${FONT}`; c.fillText(o.ch, o.x, o.y); c.globalAlpha = 1;
    o.plant.alpha += (.42 - o.plant.alpha) * (1 - Math.exp(-dt * .9)); o.plant.step(dt, now); o.plant.draw(c, now);
  }

  c.fillStyle = `rgb(${INK})`;
  drawLetters(c, false);
  for (const p of falling) p.draw(c, now);
  for (const o of letters) if (o.plant) { o.plant.step(dt, now); o.plant.draw(c, now); }
  c.fillStyle = `rgb(${INK})`;
  drawLetters(c, true);                        // the words are printed once more, faintly, over the flowers
}
