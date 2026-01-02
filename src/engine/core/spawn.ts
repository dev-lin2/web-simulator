import { Preset, Unit } from './types';

function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }

export function spawnUnits(preset: Preset, rng: () => number): Unit[] {
  const units: Unit[] = [];
  let id = 1;
  const { width, height } = preset.world;

  for (const team of preset.teams) {
    const { count, pattern } = team.spawn;
    const radius = team.unit.radius;
    const baseSpeed = team.unit.speed;
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0;
      if (pattern === 'random') {
        x = radius + rng() * (width - 2 * radius);
        y = radius + rng() * (height - 2 * radius);
      } else if (pattern === 'circle') {
        const cx = width / 2, cy = height / 2;
        const R = Math.min(width, height) * 0.35;
        const theta = rng() * Math.PI * 2;
        x = clamp(cx + Math.cos(theta) * R, radius, width - radius);
        y = clamp(cy + Math.sin(theta) * R, radius, height - radius);
      } else { // cluster
        const cx = radius + rng() * (width - 2 * radius);
        const cy = radius + rng() * (height - 2 * radius);
        const r = (Math.min(width, height) * 0.08) * Math.sqrt(rng());
        const theta = rng() * Math.PI * 2;
        x = clamp(cx + Math.cos(theta) * r, radius, width - radius);
        y = clamp(cy + Math.sin(theta) * r, radius, height - radius);
      }

      const angle = rng() * Math.PI * 2;
      const speed = baseSpeed;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;

      const health = team.unit.health;

      units.push({ id: id++, teamKey: team.key, x, y, vx, vy, radius, cooldownUntilMs: 0, health });
    }
  }
  return units;
}

