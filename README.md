# Flutterfield 🦋

**Play online:** https://mastastealth.github.io/flutterfield/

A cozy 3D butterfly-collecting game built with **Three.js** and vanilla JavaScript.

Glide over a sun-dappled meadow, track down 15 real-life butterfly species, catch them, feed them, set a favourite out beside you — and send your dock of five into gleeful side-by-side duels.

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

No external assets or network calls are needed at runtime: fonts are bundled, and every butterfly, flower, tree, texture and sound is generated in code.

## How to play

| Action | Control |
| --- | --- |
| Glide around the meadow | `W` `A` `S` `D` or arrow keys |
| Dash | hold `Shift` |
| Orbit / tilt the camera | click + drag (or right-drag) |
| Zoom in / out | mouse wheel |
| Jump the camera to a spot | click the **Meadow Map** |
| Approach a butterfly | get close, then press `E`, click it, or click the prompt |
| Open a docked butterfly | click its slot in the bottom dock |

### The loop

1. **Explore** — wild butterflies flutter, hover and perch on flowers around the meadow. Rarer species live further out (the two Legends are near the pond side of the map).
2. **Catch** — each species/rarity has a base catch chance. A failed swing lets the butterfly flutter away and a new wild one wanders in later.
3. **Send out & duel** — instead of catching, choose **Send Out** and pick a docked butterfly. Duels are a 2D side-by-side theatre with four moves, stat stages, critical hits, healing, a very opinionated commentator and a turn-by-turn log.
   - Dueling costs 15 energy.
   - Winning earns nectar, XP and calms the wild butterfly, adding up to **+34%** to its catch chance.
   - Rarer butterflies have bigger stat multipliers (Common ×1.00 → Legendary ×2.15), so they hit harder, last longer and sparkle. Rare, Epic and Legendary butterflies have live sparkle effects both in the 3D meadow and in the UI.
4. **Feed** — nectar (5 per feed) restores 30 energy, grants 16 XP and +5 bond. Feeding can trigger level-ups, which raise stats. Butterflies below 15 energy can't duel.
5. **Dock of five** — caught butterflies fill empty dock slots, then overflow to the **Aviary**. Swap them freely from the Aviary panel. Any docked butterfly can be **Set Out** as a companion: it flutters beside you in the 3D meadow and is first in line for duels.
6. **Field Guide** — tracks seen/caught counts and reveals each species' artwork, lore and base stats as you encounter them.

Progress (collection, dock, companion, nectar, field guide, stats, sound setting) is saved automatically in `localStorage`. You can reset it from **? → Reset meadow progress** (click twice to confirm).

## The cast

| Rarity | Multiplier | Species |
| --- | --- | --- |
| Common | ×1.00 | Cabbage White, Orange Sulphur, Meadow Brown |
| Uncommon | ×1.18 | Painted Lady, Red Admiral, Viceroy, Common Blue |
| Rare ✦ | ×1.42 | Monarch, Eastern Tiger Swallowtail, Blue Morpho |
| Epic ✦ | ×1.72 | Purple Emperor, Peacock Butterfly, Rajah Brooke's Birdwing |
| Legendary ✦ | ×2.15 | Kaiser-i-Hind, Queen Alexandra's Birdwing |

## Project map

```
index.html            page shell + start screen
src/main.js           game flow, HUD, dock/popover, encounter, aviary, field guide, minimap, help
src/scene.js          Three.js meadow: terrain, shader grass, instanced flowers, pond, trees,
                      wild butterfly agents, companion, camera controls, bloom, labels
src/art.js            procedural wing painter (shared by 3D textures and 2D portraits)
src/battle.js         2D duel theatre: canvas stage, animations, particles, turn logic, overlays
src/data.js           species, rarities, moves, stat/damage formulas, commentary quips
src/state.js          save/load, collection, dock, companion, feeding, battle rewards
src/audio.js          tiny Web Audio synthesised sound effects
src/style.css         UI styling, rarity themes, animations, responsive layout
```

### Design notes

- **One wing painter, two renderers.** `art.js` paints species-specific wing recipes (Monarch veins and dotted borders, Viceroy's hindwing stripe, Tiger Swallowtail stripes and tails, Morpho iridescence, Peacock eyespots, Rajah emerald bands and more) to a canvas. `scene.js` maps it onto flapping 3D wing meshes; UI portraits and battle sprites draw the same cached canvas. A per-butterfly seed jitters wing tints and sparkles, so no two individuals are identical.
- **Battle maths** live in `src/data.js`. Stats are derived from species base stats × rarity multiplier × level growth, and damage factors in move power, stat stages, a level-scaled term, accuracy, crits and a small roll. Same-tier duels typically last 4–7 turns; higher rarities reliably overpower lower ones.
- **Performance.** Grass (~14k blades) and ~1,000 flowers are instanced; the 38 flower drifts drive both visuals and butterfly perches. The post stack is just RenderPass + UnrealBloom + Output, capped at 1.75× device pixel ratio.
- **Accessibility & responsiveness.** Dialog semantics on modals, keyboard controls for exploring and duels (`1`–`4` for moves, `Esc` to close panels), focus/move/flee/hover states, reduced-motion support, and layouts down to small screens.
