import { Preset, SimState } from '../core/types';

export function applyDominance(state: SimState, preset: Preset): SimState {
  if (preset.rules.type !== 'dominance') return state;
  const { beats, contactRadiusMultiplier, cooldownMs, defaultHealth } = preset.rules;
  const N = state.units.length;
  for (let i = 0; i < N; i++) {
    const A = state.units[i];
    for (let j = i + 1; j < N; j++) {
      const B = state.units[j];
      const dx = B.x - A.x, dy = B.y - A.y;
      const r = (A.radius + B.radius) * contactRadiusMultiplier;
      if (dx * dx + dy * dy <= r * r) {
        if (state.tMs < A.cooldownUntilMs || state.tMs < B.cooldownUntilMs) continue;
        const aBeatsB = (beats[A.teamKey] || []).includes(B.teamKey);
        const bBeatsA = (beats[B.teamKey] || []).includes(A.teamKey);
        if (aBeatsB && !bBeatsA) {
          // Apply health if present; convert when health depleted, else decrement
          if (B.health != null || defaultHealth != null) {
            const h = B.health ?? defaultHealth ?? 1;
            if (h > 1) {
              B.health = h - 1;
            } else {
              B.teamKey = A.teamKey;
              B.health = undefined; // reset on convert
            }
          } else {
            B.teamKey = A.teamKey;
          }
          A.cooldownUntilMs = state.tMs + cooldownMs;
          B.cooldownUntilMs = state.tMs + cooldownMs;
        } else if (bBeatsA && !aBeatsB) {
          if (A.health != null || defaultHealth != null) {
            const h = A.health ?? defaultHealth ?? 1;
            if (h > 1) {
              A.health = h - 1;
            } else {
              A.teamKey = B.teamKey;
              A.health = undefined;
            }
          } else {
            A.teamKey = B.teamKey;
          }
          A.cooldownUntilMs = state.tMs + cooldownMs;
          B.cooldownUntilMs = state.tMs + cooldownMs;
        }
      }
    }
  }
  return state;
}

