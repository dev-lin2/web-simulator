import { Preset, SimState } from '../core/types';

export function applyInfection(state: SimState, preset: Preset, rng: () => number): SimState {
  if (preset.rules.type !== 'infection') return state;
  const { infectiousTeamKey, infectionChance, contactRadiusMultiplier, cooldownMs, speedMultiplier } = preset.rules;

  // Optional global speed multiplier in infection mode
  if (speedMultiplier && speedMultiplier !== 1) {
    for (const u of state.units) {
      u.vx *= speedMultiplier;
      u.vy *= speedMultiplier;
    }
  }

  const N = state.units.length;
  for (let i = 0; i < N; i++) {
    const A = state.units[i];
    if (A.teamKey !== infectiousTeamKey) continue;
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const B = state.units[j];
      if (B.teamKey === infectiousTeamKey) continue;
      const dx = B.x - A.x, dy = B.y - A.y;
      const r = (A.radius + B.radius) * contactRadiusMultiplier;
      if (dx * dx + dy * dy <= r * r) {
        if (state.tMs < A.cooldownUntilMs || state.tMs < B.cooldownUntilMs) continue;
        if (rng() < infectionChance) {
          B.teamKey = infectiousTeamKey;
          A.cooldownUntilMs = state.tMs + cooldownMs;
          B.cooldownUntilMs = state.tMs + cooldownMs;
        }
      }
    }
  }

  const infected = state.units.filter(u => u.teamKey === infectiousTeamKey).length;
  state.metrics = { ...state.metrics, infectedPercent: infected / Math.max(1, state.units.length) };

  if (state.metrics.infectedPercent === 1) {
    state.winner = { teamKey: infectiousTeamKey, reason: 'infection-100%' };
    state.running = false;
  }
  return state;
}

