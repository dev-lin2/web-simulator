import { Preset, SimState, Unit } from '../core/types';
import { buildGrid, getNearbyIndices } from '../core/grid';

function resolveBounce(A: Unit, B: Unit) {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const dist = Math.max(0.0001, Math.hypot(dx, dy));
  const overlap = (A.radius + B.radius) - dist;
  if (overlap > 0) {
    const nx = dx / dist;
    const ny = dy / dist;
    // separate equally
    const push = overlap / 2;
    A.x -= nx * push; A.y -= ny * push;
    B.x += nx * push; B.y += ny * push;
    // reflect normal components (elastic, equal mass)
    const vAn = A.vx * nx + A.vy * ny;
    const vBn = B.vx * nx + B.vy * ny;
    const dvnA = vBn - vAn;
    const dvnB = vAn - vBn;
    A.vx += dvnA * nx; A.vy += dvnA * ny;
    B.vx += dvnB * nx; B.vy += dvnB * ny;
  }
}

export function applyDominance(state: SimState, preset: Preset): SimState {
  if (preset.rules.type !== 'dominance') return state;
  const { beats, contactRadiusMultiplier, cooldownMs, defaultHealth } = preset.rules;
  const N = state.units.length;
  const maxR = Math.max(...state.units.map(u => u.radius), 1);
  const cellSize = Math.max(24, Math.floor(maxR * 4));
  const grid = buildGrid(state.units, cellSize);
  for (let i = 0; i < N; i++) {
    const A = state.units[i];
    const nearby = getNearbyIndices(A, grid, cellSize);
    for (const j of nearby) {
      if (j <= i) continue; // pair once
      const B = state.units[j];
      const dx = B.x - A.x, dy = B.y - A.y;
      const distSq = dx * dx + dy * dy;
      const rSum = A.radius + B.radius;
      // Only physical touch triggers conversion (no contact multiplier)
      if (distSq <= rSum * rSum) {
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
        // Bounce on physical touch
        resolveBounce(A, B);
        state.metrics = { ...(state.metrics || {}), collisionsThisTick: (state.metrics?.collisionsThisTick || 0) + 1 };
      }
    }
  }
  return state;
}
