/* main.js - canvas, painting schedule, looking around, and the few controls. */

let forest = null, painting = null, saving = false, seedNow = 0, lookX = 0, lookY = 0, aimX = 0, aimY = 0;
const ui = id => document.getElementById(id);
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const formatNow = () => windowWidth >= windowHeight * .95 ? 'wide' : 'tall';

function setup() {
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  createCanvas(windowWidth, windowHeight).elt.setAttribute('role', 'img');
  ui('new').addEventListener('click', () => begin(freshSeed()));
  ui('save').addEventListener('click', saveForest);
  ui('seed').addEventListener('change', e => begin(readSeed(e.target.value)));
  window.addEventListener('hashchange', () => { const v = readSeed(decodeHash()); if (v !== seedNow) begin(v); });
  window.addEventListener('pointermove', e => {
    if (still || e.pointerType === 'touch') return;
    aimX = e.clientX / windowWidth * 2 - 1; aimY = e.clientY / windowHeight * 2 - 1; loop();
  });
  begin(location.hash.length > 1 ? readSeed(decodeHash()) : freshSeed());
}

const decodeHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash; } };
const freshSeed = () => 1 + Math.floor(Math.random() * 999998);
function readSeed(text) {                          // a number is used as it is; words become a number
  if (/^\s*\d+\s*$/.test(text)) return Number(text) % 1000000 || 1;
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) % 999983;
  return h || 1;
}

function begin(seed) {
  if (saving) return;
  seedNow = seed; ui('seed').value = seed; history.replaceState(null, '', '#' + seed);
  const format = formatNow(), [w, h] = Forest.FORMATS[format], need = Math.max(width / w, height / h) * pixelDensity();
  if (forest) forest.planes.forEach(g => g.remove());
  forest = null; painting = { steps: Forest.paint(seed, format, constrain(need, .8, 1.5)) };
  loop();
}

// Advance a painting for a few milliseconds. Returns true when it is finished.
function work(job, budget) {
  const t = performance.now();
  let r;
  do { r = job.steps.next(); if (r.value) job.result = r.value; } while (!r.done && performance.now() - t < budget);
  return r.done;
}

function draw() {
  if (painting) {
    const done = work(painting, 26);
    if (painting.result) forest = painting.result;
    if (done) {
      painting = null;
      drawingContext.canvas.setAttribute('aria-label', `A painted forest, ${forest.scene.name}, in ${forest.scene.family} colours. Seed ${seedNow}.`);
    }
  }
  lookX += (aimX - lookX) * .06; lookY += (aimY - lookY) * .06;
  if (forest) show();
  if (!painting && Math.abs(aimX - lookX) + Math.abs(aimY - lookY) < .002) noLoop();   // nothing moves: rest
}

function show() {
  const { W, H } = forest.scene, k = Math.max(width / W, height / H) * 1.035, c = drawingContext;
  forest.planes.forEach((g, i) => {
    const d = [1, 4, 9, 17][i] * k * .8;
    c.drawImage(g.elt, (width - W * k) / 2 - lookX * d, (height - H * k) / 2 - lookY * d * .5, W * k, H * k);
  });
}

let settle;
function windowResized() {
  resizeCanvas(windowWidth, windowHeight); loop(); clearTimeout(settle);
  settle = setTimeout(() => { if (forest && Forest.FORMATS[formatNow()][0] !== forest.scene.W) begin(seedNow); }, 350);
}

// The saved picture is painted again from the same seed at 4000 pixels wide, not enlarged.
function saveForest() {
  if (saving || painting || !forest) return;
  saving = true;
  const button = ui('save'), label = 'Save PNG', seed = seedNow, format = forest.scene.W > forest.scene.H ? 'wide' : 'tall';
  const job = { steps: Forest.paint(seed, format, 2.5) };
  const finish = text => { button.textContent = text; saving = false; setTimeout(() => { if (!saving) button.textContent = label; }, 2500); };
  const tick = () => {
    try {
      const done = work(job, 60);
      button.textContent = 'Painting ' + Math.round((job.result ? job.result.progress : 0) * 100) + '%';
      if (!done) return setTimeout(tick, 0);
      const [first, ...rest] = job.result.planes, c = first.drawingContext;
      c.setTransform(1, 0, 0, 1, 0, 0); rest.forEach(g => c.drawImage(g.elt, 0, 0));
      first.elt.toBlob(blob => {
        job.result.planes.forEach(g => g.remove());
        if (!blob) return finish('Could not save');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `forest-${seed}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 20000); finish('Saved');
      }, 'image/png');
    } catch (e) { console.error(e); finish('Could not save'); }
  };
  tick();
}

function keyPressed(e) {
  const on = document.activeElement.tagName;
  if (on === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (key === 'n' || key === 'N' || (key === ' ' && on !== 'BUTTON')) { begin(freshSeed()); return false; }
  if (key === 's' || key === 'S') saveForest();
  if (key === 'h' || key === 'H') document.body.classList.toggle('bare');
}
