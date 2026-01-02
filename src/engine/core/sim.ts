import { Preset, SimState, Unit } from './types';
import { spawnUnits } from './spawn';
import { applyDominance } from '../modes/dominance';
import { applyInfection } from '../modes/infection';

export const FIXED_DT_MS = 16.6667;

export function initSim(preset: Preset): SimState {
  return {
    tMs: 0,
    tick: 0,
    running: true,
    speed: 1,
    units: [],
    stats: Object.fromEntries(preset.teams.map(t => [t.key, 0])),
  };
}

function recomputeStats(state: SimState, preset: Preset) {
  const stats: Record<string, number> = Object.fromEntries(preset.teams.map(t => [t.key, 0]));
  for (const u of state.units) stats[u.teamKey] = (stats[u.teamKey] ?? 0) + 1;
  state.stats = stats;
}

function doMovement(state: SimState, preset: Preset, dtMs: number) {
  const dt = dtMs / 1000;
  const movementMultiplier = (preset.mode === 'infection' && preset.rules.type === 'infection' && preset.rules.speedMultiplier) ? preset.rules.speedMultiplier : 1;
  const { width, height } = preset.world;
  for (const u of state.units) {
    u.x += u.vx * dt * movementMultiplier;
    u.y += u.vy * dt * movementMultiplier;
    if (u.x < u.radius) { u.x = u.radius; u.vx = Math.abs(u.vx); }
    if (u.x > width - u.radius) { u.x = width - u.radius; u.vx = -Math.abs(u.vx); }
    if (u.y < u.radius) { u.y = u.radius; u.vy = Math.abs(u.vy); }
    if (u.y > height - u.radius) { u.y = height - u.radius; u.vy = -Math.abs(u.vy); }
  }
}

export function stepSim(prev: SimState, preset: Preset, dtMs: number, rng: () => number): SimState {
  const state: SimState = prev;
  if (state.tick === 0 && state.units.length === 0) {
    state.units = spawnUnits(preset, rng);
  }

  // Movement
  doMovement(state, preset, dtMs * state.speed);

  // Reset transient metrics
  state.metrics = { ...(state.metrics || {}), collisionsThisTick: 0 };

  // Mode interactions
  if (preset.mode === 'dominance') {
    applyDominance(state, preset);
  } else {
    applyInfection(state, preset, rng);
  }

  // Stats + win checks
  recomputeStats(state, preset);
  state.tMs += dtMs * state.speed;
  state.tick++;

  const counts = Object.entries(state.stats);
  const aliveTeams = counts.filter(([, n]) => n > 0);
  if (aliveTeams.length === 1) {
    state.winner = { teamKey: aliveTeams[0][0], reason: 'last-standing' };
    state.running = false;
  }
  return state;
}
