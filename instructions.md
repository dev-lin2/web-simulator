# MVP Build Instructions (React + Vite + TypeScript + Canvas)
Goal: Build a **game-like web simulator** that can generate Shorts-ready 9:16 simulations with **two modes**:
1) **Dominance Battles** (A beats B beats C beats A, e.g., Rock/Paper/Scissors or Red/Green/Yellow)
2) **Infection Spread** (one type converts others with probability, e.g., Virus vs Cells)

This document is written as **precise, step-by-step implementation instructions** suitable for an agentic coding workflow.

---

## 0) Scope and Non-Goals
### In scope (MVP)
- Vite + React + TS app
- One **9:16 fixed canvas runner**
- Two simulation modes (Dominance, Infection)
- Presets as JSON (hardcoded first, then LocalStorage save/load)
- Controls: Start/Pause/Restart, Speed (x1/x2/x4), Toggle HUD, Random Seed
- Win condition:
  - Dominance: last team remaining OR time limit winner by remaining count
  - Infection: infection reaches 100% OR time limit + percent infected
- Basic obstacles/zones **not required** for MVP (optional later)

### Non-goals (MVP)
- Server backend, auth, public sharing, MP4 export, WebGL, WASM, complex UI editor.
- Recording: user will screen-record and edit in CapCut externally.

---

## 1) Project Setup
### 1.1 Create app
- Use Vite React TS template:
  - `npm create vite@latest sim-shorts -- --template react-ts`
  - `cd sim-shorts`
  - `npm install`

### 1.2 Add lightweight state + routing (optional but recommended)
- Install:
  - `npm i zustand`
  - `npm i react-router-dom`
- Add types:
  - `npm i -D @types/node`

### 1.3 Folder structure
Create the following directories:
```
src/
  app/
    routes/
    store/
  engine/
    core/
    modes/
    render/
    presets/
    utils/
  ui/
    components/
    pages/
```

---

## 2) Define Core Types (Single Source of Truth)
Create `src/engine/core/types.ts` with the following interfaces and enums.

### 2.1 Enums
- `SimulationMode = "dominance" | "infection"`

### 2.2 Preset schema
Create interfaces:

**Preset**
- `id: string`
- `name: string`
- `mode: SimulationMode`
- `seed: number`
- `world: { width: number; height: number }`
- `time: { maxSeconds: number }`
- `render: { showHudDefault: boolean }`
- `teams: TeamConfig[]`
- `rules: DominanceRules | InfectionRules`

**TeamConfig**
- `key: string` (e.g., "rock" or "red")
- `label: string` (display)
- `spawn: { count: number; pattern: "random" | "circle" | "cluster" }`
- `unit: { radius: number; speed: number }`
- `visual: { color: string }`

**DominanceRules**
- `type: "dominance"`
- `outcome: "convert" | "kill"` (MVP: use "convert")
- `beats: Record<string, string[]>`
  - Example: `{ rock: ["scissors"], paper: ["rock"], scissors: ["paper"] }`
- `contactRadiusMultiplier: number` (e.g., 1.0–2.0)
- `cooldownMs: number` (conversion cooldown per unit, e.g., 200)

**InfectionRules**
- `type: "infection"`
- `infectiousTeamKey: string`
- `infectionChance: number` (0.0–1.0)
- `contactRadiusMultiplier: number`
- `cooldownMs: number`

### 2.3 Runtime state types
Define:

**Unit**
- `id: number`
- `teamKey: string`
- `x: number; y: number`
- `vx: number; vy: number`
- `radius: number`
- `cooldownUntilMs: number`

**SimState**
- `tMs: number`
- `tick: number`
- `running: boolean`
- `speed: 1 | 2 | 4`
- `units: Unit[]`
- `stats: Record<string, number>` (counts per team)
- `winner?: { teamKey: string; reason: string }`
- `metrics?: { infectedPercent?: number }`

---

## 3) Engine Core: Deterministic RNG + Loop
### 3.1 Deterministic RNG
Create `src/engine/utils/rng.ts`:
- Implement a seeded PRNG (Mulberry32 is fine).
- Export:
  - `createRng(seed: number): () => number` returning values in [0, 1).

### 3.2 Simulation contract
Create `src/engine/core/sim.ts`:
- Expose pure functions:
  - `initSim(preset: Preset): SimState`
  - `stepSim(state: SimState, preset: Preset, dtMs: number, rng: () => number): SimState`

Requirements:
- Engine code must be deterministic given preset.seed and the same control inputs.

### 3.3 Fixed dt stepping (recommended)
- Use fixed timestep for stable results:
  - `FIXED_DT_MS = 16.6667` (~60 ticks/sec)
- Runner keeps an accumulator and calls `stepSim` repeatedly.

---

## 4) Unit Initialization (Spawn Patterns)
Create `src/engine/core/spawn.ts`:
- `spawnUnits(preset: Preset, rng: () => number): Unit[]`

Implement patterns:
- `random`: uniform random positions within bounds.
- `circle`: units placed around a ring.
- `cluster`: units spawned within a smaller radius area.

Velocity:
- Random direction angle = rng()*2π.
- Speed = team.unit.speed.
- `vx = cos(angle)*speed`, `vy = sin(angle)*speed`.

Bounds:
- Spawn positions must respect radius:
  - `x in [radius, width - radius]`, same for y.

---

## 5) Movement + World Bounds
In `stepSim`:
1) Convert dt to seconds: `dtSec = dtMs / 1000`.
2) Update:
   - `x += vx * dtSec`
   - `y += vy * dtSec`
3) Bounce:
   - If `x < radius` or `x > width-radius`, clamp and invert `vx`.
   - If `y < radius` or `y > height-radius`, clamp and invert `vy`.

---

## 6) Collision Acceleration: Grid Spatial Hash (Required for 1000+ units)
### 6.1 Build a uniform grid
Create `src/engine/core/grid.ts`:
- Choose `cellSize = maxRadius * 4` (or a constant like 24–40 px).
- Build `Map<string, number[]>` where key is `"cx,cy"` and value is unit indices.

Export:
- `buildGrid(units: Unit[], cellSize: number): Map<string, number[]>`
- `getNearbyIndices(unit: Unit, grid: Map<string, number[]>, cellSize: number): number[]`
  - Return indices from the 3x3 neighbor cells around unit’s cell.

### 6.2 Pair processing rule
To avoid duplicate conversions per tick:
- Only process pairs where `j > i`.

---

## 7) Mode 1: Dominance Battles (Convert on Contact)
Create `src/engine/modes/dominance.ts`:
- `applyDominance(state: SimState, preset: Preset): SimState`

Logic:
1) Read `rules.beats`.
2) For each unit i:
   - Query nearby candidates via grid.
   - For each candidate j > i:
     - Compute distance.
     - Contact if `dist <= (rA + rB) * contactRadiusMultiplier`
     - If `A beats B` and both off cooldown:
       - Convert B to A.teamKey.
       - Set cooldowns:
         - `unitA.cooldownUntilMs = tMs + cooldownMs`
         - `unitB.cooldownUntilMs = tMs + cooldownMs`

Cooldown check:
- Skip any interaction if `tMs < unit.cooldownUntilMs`.

Win condition:
- Recompute stats.
- If only one team has count > 0 -> winner.
- If time limit reached -> winner = max count team (ties: pick stable order).

---

## 8) Mode 2: Infection Spread (Probabilistic Convert)
Create `src/engine/modes/infection.ts`:
- `applyInfection(state: SimState, preset: Preset, rng: () => number): SimState`

Logic:
1) `infectedKey = rules.infectiousTeamKey`
2) For each infected unit i:
   - Query nearby candidates.
   - For each candidate j:
     - If candidate is not infected and contact occurs:
       - If both off cooldown and `rng() < infectionChance`:
         - Convert candidate.teamKey = infectedKey
         - Apply cooldowns to both.

Metrics:
- After interactions, compute:
  - `infectedPercent = infectedCount / totalCount`
  - store in `state.metrics.infectedPercent`

Win condition:
- If infectedPercent == 1 -> infected wins.
- Else if time limit reached:
  - winner = infected if infectedPercent >= 0.5 else non-infected.

---

## 9) Stats Recompute (Always)
After applying the mode interactions:
- Recompute counts:
  - `stats = Object.fromEntries(teams.map(t => [t.key, 0]))`
  - Iterate units and increment.
- Do not rely on incremental deltas in MVP.

---

## 10) Renderer: Shorts Canvas (9:16)
Create `src/engine/render/render2d.ts`:
- `renderFrame(ctx: CanvasRenderingContext2D, state: SimState, preset: Preset, ui: { showHud: boolean }): void`

Render order:
1) Clear background.
2) Draw units:
   - Circle at (x,y) with radius and team color.
3) Draw HUD (if enabled):
   - Time left
   - Counts per team (big, readable)
   - Speed
   - Winner banner when ended
   - Infection mode: infected %

Canvas sizing:
- Internal pixel size: `1080 x 1920` (recommended for Shorts).
- CSS scales it to fit screen.

---

## 11) React UI Pages
### 11.1 Routing
Using `react-router-dom`:
- `/` -> Home (Preset List)
- `/run/:presetId` -> Runner

### 11.2 Home: preset list
Create `src/ui/pages/Home.tsx`:
- Show 10 preset cards/buttons.
- Navigate to runner route.

### 11.3 Runner: simulation view
Create `src/ui/pages/Runner.tsx`:
UI controls:
- Start/Pause
- Restart
- Speed: x1/x2/x4
- Toggle HUD
- Random Seed (generates new seed and re-inits)

Runner loop requirements:
- Use `requestAnimationFrame`.
- Maintain:
  - `lastTimeMs`
  - `accumulatorMs`
- On each frame:
  - `accumulator += now - lastTime`
  - While `accumulator >= FIXED_DT_MS` and state.running:
    - Call `stepSim` once per tick (or multiple times per frame when speed=2/4)
    - `accumulator -= FIXED_DT_MS`
  - Render once per frame.

Stop conditions:
- If `state.winner` set OR time limit reached -> `running=false`.

---

## 12) Presets: Implement 10 Starter Presets
Create `src/engine/presets/presets.ts`:
- Export `PRESETS: Preset[]`
- Export `getPreset(id: string): Preset | undefined`

Recommended set:
### Dominance (7)
1) Classic RPS equal counts (333/333/333)
2) RPS uneven counts (600/300/300)
3) RPS speed differences (scissors fast)
4) RPS size differences (rock bigger radius)
5) 4-team cycle (A>B>C>D>A)
6) High contact multiplier (more frequent conversions)
7) Long cooldown (slower conversions, more “front lines”)

### Infection (3)
8) 1 infected vs 999 normal (chance 0.15)
9) 50 infected vs 950 normal (chance 0.08)
10) High chance + long cooldown (chance 0.4, cooldown 600ms)

All:
- `world: { width: 1080, height: 1920 }`
- `time.maxSeconds: 15–25`

---

## 13) MVP Acceptance Checklist
MVP is done when:
- `npm run dev` shows Home + 10 presets.
- Runner shows 9:16 canvas and runs smoothly.
- Controls work (start/pause/restart/speed/hud/seed).
- Dominance mode converts correctly and ends with winner.
- Infection spreads probabilistically, shows infected %, ends reliably.
- Runs ~1000–3000 units at acceptable FPS on desktop.

---

## 14) Recommended Build Order (Strict)
1) Types + preset schema
2) Seeded RNG
3) Spawn patterns + movement + bounce
4) Naive collisions (for correctness on small N)
5) Dominance mode logic
6) Infection mode logic
7) Stats + win conditions
8) Canvas renderer
9) Runner page (RAF + fixed dt)
10) Home page (preset list)
11) Replace naive collisions with grid hashing
12) Polish HUD and controls

---

## 15) Post-MVP Upgrades (Do not block MVP)
- Terrain modifiers (lava zones, walls, shrink circle)
- Replay recording (store per-tick events)
- Shareable preset links (serialize preset to URL)
- WebGL renderer (PixiJS) for 10k+ units
