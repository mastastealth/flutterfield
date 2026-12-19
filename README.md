# Flutterfield 🦋

**Play online:** https://mastastealth.github.io/flutterfield/

A cozy 3D critter-collecting game built with **Three.js** and vanilla JavaScript.

Glide over a sun-dappled meadow, track down **25 real-life species** (15 butterflies and 10 moths), pick up wiggly caterpillars and raise them through chrysalis/cocoon stages, feed your favourites, set one out beside you — and send your dock of five into gleeful side-by-side duels.

## Run it

```bash
npm install
npm run dev
```

Then open the printed local URL (defaults to `http://127.0.0.1:5173`).

```bash
npm run build     # production build in dist/
npm run preview   # serve the production build
```

No external assets or network calls are needed at runtime: fonts are bundled, and every butterfly, moth, caterpillar, chrysalis, flower, tree, texture and sound is generated in code.

## How to play

| Action | Control |
| --- | --- |
| Glide around the meadow | `W` `A` `S` `D` or arrow keys |
| Dash | hold `Shift` |
| Orbit / tilt the camera | click + drag (or right-drag) |
| Zoom in / out | mouse wheel |
| Jump the camera to a spot | click the **Meadow Map** |
| Approach a butterfly/moth, or pick up a caterpillar | get close, then press `E`, click it, or click the prompt |
| Open a docked critter | click its slot in the bottom dock |
| Close panels | `Esc` |
| Duel moves | click, or `1`–`4` |

### The loop

1. **Explore** — 22 wild butterflies and moths flutter, hover and perch around the meadow, and 5 wild caterpillars inch around flower drifts. Rarer species live further out; the minimap shows adults as rarity-coloured dots and caterpillars as lime inchworms.
2. **Catch** — each species/rarity has a base catch chance. A failed swing lets it flutter away, and a new wild one wanders in later.
3. **Send out & duel** — instead of catching, choose **Send Out** and pick a docked critter. Duels are a 2D side-by-side theatre with four moves, stat stages, critical hits, healing, commentary and a results card. Dueling costs 15 energy; winning earns nectar, XP and calms the wild critter, adding up to **+34%** to its catch chance. Rarer species have bigger stat multipliers (Common ×1.00 → Legendary ×2.15) and rare+ critters sparkle in both 3D and 2D.
4. **Feed your dock** — nectar (5 per feed) restores 30 energy, grants 16 XP and +5 bond; feeding can trigger a level-up. Critters under 15 energy can't duel until fed.
5. **Caterpillar nursery** — press `E` near a caterpillar to pick it up and store it in the **Nursery**. Feed it leaves (2 leaves per meal, **3 meals** to pupate). Butterflies form a jade chrysalis; moths spin a silk cocoon. About **45 seconds** later it opens on its own into an adult of that species at a **random level** for its rarity, joining your dock (or aviary if the dock is full). Leaves regrow by 1 every **8 seconds** up to 36, even while you're away. Every species has its own caterpillar recipe and host-plant note in the Field Guide.
6. **Dock of five & Aviary** — caught/raised adults fill empty dock slots, then overflow to the Aviary. Swap them freely, feed them, or **Set Out** one as a 3D companion that flutters beside you.
7. **Field Guide** — tracks seen/caught counts across all 25 species; discovering a species via its caterpillar reveals its adult card too.

Progress (collection, dock, companion, nursery, leaves, nectar, field guide, stats, sound, graphics mode) is saved automatically in `localStorage`. Reset from **? → Reset meadow progress** (click twice to confirm).

## The cast

| Rarity | Multiplier | Butterflies | Moths |
| --- | --- | --- | --- |
| Common | ×1.00 | Cabbage White, Orange Sulphur, Meadow Brown | White Ermine, Common Quaker |
| Uncommon | ×1.18 | Painted Lady, Red Admiral, Viceroy, Common Blue | Rosy Maple Moth, Garden Tiger Moth |
| Rare ✦ | ×1.42 | Monarch, Eastern Tiger Swallowtail, Blue Morpho | Luna Moth, Death's-head Hawkmoth |
| Epic ✦ | ×1.72 | Purple Emperor, Peacock Butterfly, Rajah Brooke's Birdwing | Madagascan Sunset Moth, Comet Moth |
| Legendary ✦ | ×2.15 | Kaiser-i-Hind, Queen Alexandra's Birdwing | Atlas Moth, White Witch Moth |

## Performance

Built to stay responsive on integrated graphics such as a **Beelink SER5 MAX** (Ryzen 7 5800H / Radeon Vega 8):

- **Adaptive quality tiers** — starts on Balanced and watches the frame-rate. It steps down to **Performance** (no bloom, no shadows, 0.8 pixel-ratio cap, 4.5k grass blades) if it can't hold 52 fps, and climbs to **High** (1.5 pixel-ratio cap, 2048 shadow map, 14k grass, bloom) once the machine sustains ~60. Hysteresis locks prevent rapid flapping. The goal is 60 fps with a hard 30 fps floor.
- **Manual override** — **? → Graphics quality** offers Auto / High / Balanced / Performance; the choice is saved and the live tier + fps are shown.
- **Batching & culling** — butterflies use one merged body mesh and shared geometry/materials (4–5 draw calls each instead of 11+); each tree is merged into a single vertex-coloured mesh (26 tree draw calls instead of ~230); pond stones, lily pads and lotus blossoms are merged; flower petals are low-poly (327k → 227k triangles at Performance before shadows/bloom); grass and flowers are instanced.
- **No live backdrop blur** — backdrop-filter was removed from HUD/dock/minimap layers because it forces costly compositing over an animating WebGL canvas every frame.
- **Pause when hidden** — while any modal is open, and for the entire duel screen, the 3D meadow's render loop is paused; battle mode only renders its 2D canvas. Auto-quality sampling ignores paused time and background tabs.
- **Cheaper shadows & bloom** — Balanced updates dynamic shadows every other frame at 1024²; Performance renders directly without composer/bloom/shadows; High runs the bloom pass at half resolution. Composer tiers skip double tone mapping so the sky stays vivid instead of hazing white.
- **Debug info** — in dev, `window.__ff.world.getPerfInfo()` reports tier, fps, pixel ratio, draw calls, triangles and grass count.

Measured on the dev machine at 1200×877 (fps capped near 75 Hz by the display):

| Tier | Draw calls | Triangles/frame | Grass | Shadows | Bloom | Observed FPS |
| --- | --- | --- | --- | --- | --- | --- |
| High | ~156 | ~320k | 14,000 | 2048 | yes | ~75 |
| Balanced | ~150 | ~275k | 8,500 | 1024, every 2nd frame | yes | ~75 |
| Performance | ~73 | ~227k | 4,500 | off | off | ~74 |

## Project map

```
index.html            page shell + start screen
src/main.js           game flow, HUD, dock/popover, encounters, nursery, aviary, guide, minimap, help
src/scene.js          Three.js meadow, adaptive quality, batching, wild critters, companion, camera
src/art.js            procedural wing painter + caterpillar/chrysalis art (3D textures & 2D portraits)
src/battle.js         2D duel theatre: canvas stage, animations, particles, turn logic, overlays
src/data.js           species, rarities, moves, caterpillar recipes, stat/damage formulas, quips
src/state.js          save/load, collection, dock, nursery, leaves, emergence, feeding, rewards
src/audio.js          tiny Web Audio synthesised sound effects
src/style.css         UI styling, rarity themes, animations, responsive layout
.github/workflows/    GitHub Pages deployment
```
