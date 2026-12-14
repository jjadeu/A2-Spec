/* palette.js - the colours, the families built from them, and how distance and light change them. */

const PAL = {
  cream: '#DFD2C2', straw: '#CAB277', clay: '#946C52', wood: '#74503D', brick: '#472C23', soot: '#1A0D0B',   // base, about 80%
  red: '#823730', plum: '#734358', moss: '#505B3F', brass: '#C3AD5D', rose: '#BE847F',                       // accents, about 20%
};

const Palette = (() => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const P = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, rgb(v)]));
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const m = (a, b, t) => mixc(P[a] || a, P[b] || b, t);
  const step = v => Math.max(0, Math.min(255, Math.round(v / 10) * 10));       // few distinct colours, so tinted marks can be reused
  const hex = c => '#' + c.map(v => step(v).toString(16).padStart(2, '0')).join('');

  // One dominant family each. Lists are picked from at random, so repeats are weights.
  const FAMILIES = {
    amber: {
      sky: [m('straw', 'cream', .55), P.cream], haze: m('straw', 'cream', .45), glow: m('cream', 'straw', .25),
      dark: [P.wood, P.brick, m('wood', 'moss', .5)], mid: [P.clay, P.clay, m('clay', 'straw', .4), m('moss', 'straw', .25)], light: [P.straw, P.straw, m('straw', 'cream', .4), P.brass],
      trunk: [P.wood, P.brick], earth: [P.clay, m('clay', 'straw', .5), P.wood], blooms: [P.red, P.cream, P.brass],
    },
    night: {
      sky: [m('clay', 'brick', .55), m('wood', 'clay', .3)], haze: m('clay', 'brick', .62), glow: m('straw', 'clay', .12),
      dark: [P.soot, P.soot, m('soot', 'brick', .5)], mid: [P.brick, m('brick', 'moss', .55), m('brick', 'wood', .5)], light: [P.moss, m('moss', 'straw', .35), P.wood, P.clay],
      trunk: [P.soot, m('soot', 'brick', .4)], earth: [P.brick, m('brick', 'soot', .5), m('brick', 'moss', .4)], blooms: [P.brass, P.rose, P.cream],
    },
    blush: {
      sky: [P.cream, m('cream', 'rose', .3)], haze: m('cream', 'rose', .34), glow: m('cream', 'rose', .08),
      dark: [P.wood, m('wood', 'plum', .35), m('wood', 'moss', .5)], mid: [P.clay, m('clay', 'rose', .55), P.rose, m('moss', 'clay', .3)], light: [m('rose', 'cream', .45), P.rose, P.cream],
      trunk: [P.wood, m('brick', 'plum', .3)], earth: [m('clay', 'rose', .4), P.clay, m('moss', 'clay', .45)], blooms: [P.rose, P.red, P.cream],
    },
    fern: {
      sky: [P.cream, m('cream', 'moss', .16)], haze: m('cream', 'moss', .28), glow: m('cream', 'straw', .2),
      dark: [m('moss', 'soot', .5), m('moss', 'brick', .55), P.brick], mid: [P.moss, P.moss, m('moss', 'wood', .45), m('moss', 'straw', .25)], light: [m('moss', 'straw', .55), m('moss', 'cream', .4), P.straw],
      trunk: [P.wood, P.brick], earth: [m('moss', 'clay', .5), P.wood, m('moss', 'straw', .35)], blooms: [P.plum, P.cream, P.rose],
    },
    ember: {
      sky: [m('cream', 'clay', .25), m('cream', 'straw', .4)], haze: m('cream', 'clay', .42), glow: m('cream', 'straw', .45),
      dark: [P.brick, P.brick, m('brick', 'red', .5)], mid: [P.red, m('clay', 'red', .5), P.clay, P.wood], light: [m('clay', 'straw', .5), P.clay, P.straw],
      trunk: [P.brick, P.soot], earth: [P.wood, P.clay, m('wood', 'red', .35)], blooms: [P.brass, P.cream, P.plum],
    },
    dusk: {
      sky: [m('cream', 'plum', .35), m('cream', 'rose', .45)], haze: m('cream', 'plum', .44), glow: m('cream', 'rose', .3),
      dark: [m('soot', 'plum', .35), P.brick, P.soot], mid: [m('plum', 'brick', .4), P.plum, P.wood], light: [m('plum', 'rose', .6), P.rose, P.clay],
      trunk: [P.soot, P.brick], earth: [m('plum', 'wood', .6), P.brick, P.wood], blooms: [P.rose, P.cream, P.brass],
    },
    mist: {
      sky: [P.cream, m('cream', 'straw', .15)], haze: m('cream', 'clay', .14), glow: [236, 227, 212],
      dark: [P.wood, P.brick, m('wood', 'moss', .4)], mid: [m('clay', 'cream', .25), P.clay, m('moss', 'cream', .3)], light: [m('straw', 'cream', .5), P.cream, P.straw],
      trunk: [P.wood, P.brick], earth: [m('clay', 'cream', .35), m('straw', 'clay', .5)], blooms: [P.red, P.red, P.rose],
    },
    gold: {
      sky: [m('straw', 'cream', .35), m('brass', 'cream', .5)], haze: m('straw', 'cream', .3), glow: m('cream', 'brass', .25),
      dark: [m('moss', 'brick', .6), P.brick, P.wood], mid: [m('moss', 'brass', .35), P.moss, m('wood', 'brass', .4)], light: [P.brass, P.straw, m('brass', 'cream', .35)],
      trunk: [P.brick, P.wood], earth: [m('straw', 'clay', .4), m('moss', 'straw', .4), P.clay], blooms: [P.plum, P.red, P.cream],
    },
  };

  let family = null, hazeDepth = .82;
  function choose() {
    const name = random(Object.keys(FAMILIES)), f = FAMILIES[name];
    family = { ...f, name, bloom: f.blooms[0], bloom2: f.blooms[1], bloom3: f.blooms[2] };
    if (random() < .35) [family.bloom, family.bloom2] = [family.bloom2, family.bloom];
    hazeDepth = random(.66, .84);
    return family;
  }

  // A colour as it looks at depth z (0 far, 1 near) with an amount of light on it.
  function tone(role, z = 1, lit = 0, vary = 1) {
    let c = family[role];
    if (Array.isArray(c[0])) c = random(c);
    const b = 1 + random(-.1, .1) * vary;
    c = [c[0] * b + random(-3, 5) * vary, c[1] * b, c[2] * b + random(-4, 4) * vary];
    c = mixc(c, family.haze, Math.pow(1 - constrain(z, 0, 1), 2.3) * hazeDepth);
    if (z > .62 && role === 'dark') c = mixc(c, P.soot, (z - .62) * .9);      // the closest shadows are the deepest
    if (lit > 0) c = mixc(c, family.glow, Math.min(.62, Math.max(0, lit * (.62 - z * .3))));
    return hex(c);
  }

  return { choose, tone };
})();
