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
  const { width, height } = preset.world;
  for (const u of state.units) {
    u.x += u.vx * dt;
    u.y += u.vy * dt;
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

  const maxMs = preset.time.maxSeconds * 1000;
  const counts = Object.entries(state.stats);
  const aliveTeams = counts.filter(([, n]) => n > 0);
  if (aliveTeams.length === 1) {
    state.winner = { teamKey: aliveTeams[0][0], reason: 'last-standing' };
    state.running = false;
  }
  if (state.tMs >= maxMs) {
    if (preset.mode === 'infection') {
      const rules = preset.rules.type === 'infection' ? preset.rules : undefined;
      const infectedKey = rules?.infectiousTeamKey;
      const infectedPercent = state.metrics?.infectedPercent ?? 0;
      let winnerKey = infectedPercent >= 0.5 && infectedKey ? infectedKey : undefined;
      if (!winnerKey) {
        // choose a non-infected winner by max count
        const sorted = counts.sort((a, b) => b[1] - a[1]);
        const first = sorted.find(([k]) => k !== infectedKey) ?? sorted[0];
        winnerKey = first?.[0];
      }
      if (winnerKey) state.winner = { teamKey: winnerKey, reason: 'time' };
    } else {
      const winnerKey = counts.sort((a, b) => b[1] - a[1])[0]?.[0];
      if (winnerKey) state.winner = { teamKey: winnerKey, reason: 'time' };
    }
    state.running = false;
  }
  return state;
}
