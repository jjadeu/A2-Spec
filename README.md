# Generative Forest

A painterly forest, different with every seed. Made with [p5.js](https://p5js.org) and a custom watercolour brush.

Each picture is painted in front of you, from the far haze to the flowers at your feet, out of tens of thousands of overlapping brush marks. Move the mouse to look slightly around the nearer trees.

## Run it

Open `index.html` in a browser. Nothing needs to be installed or built, and p5.js is included in `lib/`.

For GitHub Pages: Settings > Pages > Deploy from a branch, then choose this branch and the root folder.

## Controls

| | |
|---|---|
| **New forest** or `N` / `Space` | Paint a new composition |
| **Seed** | Type a number (or a word) to paint that forest. The seed is also in the address, so a link shares the picture |
| **Save PNG** or `S` | Paint the same forest again at high resolution (4000 x 2500, or 2500 x 3750 on a tall screen) and save it |
| `H` | Hide or show the controls |

A seed always gives the same forest. Wide and tall screens have their own format, so the same seed is composed differently on a phone.

## How it works

- **The brush paints everything.** `wash()`, `inkLine()` and the dry brush paint a small library of marks (leaves, petals, blades, bristle strokes, clouds) afresh for each seed. The forest is built by laying those marks down. Trunks and hills are painted with `wash()` directly, stems and branches with `inkLine()`, and `printLook()` finishes the picture.
- **Depth orders everything.** Each tree, flower and breath of haze has a depth from 0 (horizon) to 1 (viewer). Depth sets its scale, colour, detail and order. Paint already on the page is softened before nearer things are painted over it.
- **Six layouts, sometimes blended:** dense woodland, open clearing, flower meadow, deep forest, botanical layers, one-sided forest.
- **Eight colour families,** all mixed from the same eleven colours.

## Files

| File | What it does |
|---|---|
| `js/brush.js` | The custom brush, and the marks painted with it |
| `js/palette.js` | Colours, colour families, and how distance and light change them |
| `js/atmosphere.js` | Sky, hills, ground, haze, light, softening |
| `js/treeGenerator.js` | Branching, bark, crowns, overhead foliage |
| `js/flowerGenerator.js` | Six kinds of flower, growing in drifts |
| `js/vegetationGenerator.js` | Grass, bushes, ferns, vines, ground litter |
| `js/forestGenerator.js` | Layouts, planting, and painting order |
| `js/main.js` | Canvas, painting schedule, controls, export |

## Credits

Brush: adapted from the "Asset kit, postcard style, watercolour brush" sketch, written with Claude (Anthropic), direction by Maxie.

Inspiration: 植 (Botanical) by Zaron Chen, [openprocessing.org/sketch/2586863](https://openprocessing.org/sketch/2586863). The idea of softening earlier layers as new plants are added comes from that work. None of its code is used here.
