import { Unit } from './types';

export function buildGrid(units: Unit[], cellSize: number): Map<string, number[]> {
  const grid = new Map<string, number[]>();
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const cx = Math.floor(u.x / cellSize);
    const cy = Math.floor(u.y / cellSize);
    const key = `${cx},${cy}`;
    let arr = grid.get(key);
    if (!arr) grid.set(key, arr = []);
    arr.push(i);
  }
  return grid;
}

export function getNearbyIndices(unit: Unit, grid: Map<string, number[]>, cellSize: number): number[] {
  const cx = Math.floor(unit.x / cellSize);
  const cy = Math.floor(unit.y / cellSize);
  const res: number[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const key = `${cx + dx},${cy + dy}`;
      const arr = grid.get(key);
      if (arr) res.push(...arr);
    }
  }
  return res;
}

