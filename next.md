# Next Steps Plan

This document outlines prioritized, concrete next steps to evolve the MVP.

## Immediate (Polish & UX)
- Sound toggle: toolbar toggle with volume slider; persist in LocalStorage.
- Fullscreen + size control: fullscreen button and a width slider (e.g., 240–420px) for the 9:16 canvas.
- Reset tools: “Reset Preset” (existing) plus “Clear All Saved Settings” to wipe LocalStorage keys.
- Screenshot: add a button to export current canvas as PNG.
- Background UX: quick “clear image” button and live preview of fit (cover/contain).

## Simulation & Rules
- Dominance options: enable outcome = "kill" (remove unit) in addition to "convert"; expose switch.
- Health tuning: optional per-team health UI when dominance is active; quick-set health for all.
- Infection variants: multiple infectious teams, incubation delay (contact → pending → convert), re-infection resistance.
- Behavior knobs: friction/drag slider and mild random steering jitter to reduce perpetual pairing.

## Performance & Stability
- Collision tuning: dynamic grid cell size per preset; cap max interactions per tick for stability on 3k+ units.
- Object pooling: reuse Unit objects over time to reduce GC pressure.
- Bench mode: simple FPS + tick cost overlay (developer-only) to profile large simulations.
- Deterministic tests: optional dev tool to run two seeds and compare state hashes every N ticks.

## Renderer & Assets
- Sprite polish: circular mask for images, per-team sprite scale control, optional outline for visibility.
- Asset cache: LRU clear and manual “flush cache” when swapping many images.
- Backgrounds: support data URL and file URL; add brightness/blur filters for better foreground contrast.

## Persistence & Sharing
- Import/Export presets: JSON file round‑trip for sharing.
- Shareable URLs: serialize preset to the URL with compression (e.g., LZ-based) for easy links.
- Versioning: store a `schemaVersion` with migrations so older saved presets stay compatible.

## Recording Improvements
- Toggle “Record on Start” and manual Start/Stop Recording buttons.
- Codec fallback: try `video/webm;codecs=vp9`, then vp8, then bare webm; show hint if unsupported.
- Optional audio mix: play clicks into a WebAudio destination mixed into the MediaStream (browser‑dependent).
- Pre/post roll: auto 0.5s of recording before and after winner for clean cuts.

## Codebase & Structure
- State store: move Runner controls and settings into a `zustand` store to simplify props.
- Components: split SettingsEditor into sections (Teams, Dominance Rules, Infection Rules, Backgrounds).
- Types: tighten type guards on rules; add safe number parsing helpers.
- Lint/format: add ESLint + Prettier configs (optional) to keep consistency.

## Post‑MVP (Optional Gameplay)
- Obstacles/zones: walls, slow areas, shrinking ring.
- Powerups: temporary speed/size/health buffs on pickup.
- Behaviors: flocking/separation or simple target chasing for richer motion.

## Proposed Short‑Term Order
1) Sound toggle + volume slider
2) Fullscreen + canvas size slider
3) Screenshot button
4) Clear‑all saved settings
5) Dominance outcome = kill (optional toggle)
6) Circular sprite mask + outline
7) Import/Export JSON for presets
8) Recording codec fallback + manual controls

Notes
- “Only physical touch” remains the default for conversions.
- All new toggles should persist to LocalStorage and load per‑preset.
