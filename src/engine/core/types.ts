export type SimulationMode = 'dominance' | 'infection';

export interface TeamAsset {
  // Optional local image chosen by user (object URL or path)
  imageUrl?: string; // if provided, renderer draws this instead of circle
}

export interface TeamConfig {
  key: string;
  label: string;
  spawn: { count: number; pattern: 'random' | 'circle' | 'cluster' };
  unit: { radius: number; speed: number; health?: number };
  visual: { color: string; asset?: TeamAsset };
}

export interface DominanceRules {
  type: 'dominance';
  outcome: 'convert' | 'kill';
  beats: Record<string, string[]>;
  contactRadiusMultiplier: number;
  cooldownMs: number;
  // Mode-level settings
  defaultHealth?: number; // base health per unit for teams lacking explicit health
}

export interface InfectionRules {
  type: 'infection';
  infectiousTeamKey: string;
  infectionChance: number; // 0..1
  contactRadiusMultiplier: number;
  cooldownMs: number;
  // Mode-level settings
  speedMultiplier?: number; // multiplier applied to units in infection mode
}

export type PresetRules = DominanceRules | InfectionRules;

export interface Preset {
  id: string;
  name: string;
  mode: SimulationMode;
  seed: number;
  world: { width: number; height: number };
  time: { maxSeconds: number };
  render: { showHudDefault: boolean; background?: { color?: string; imageUrl?: string; fit?: 'cover' | 'contain' } };
  teams: TeamConfig[];
  rules: PresetRules;
}

export interface Unit {
  id: number;
  teamKey: string;
  x: number; y: number;
  vx: number; vy: number;
  radius: number;
  cooldownUntilMs: number;
  health?: number;
}

export interface SimState {
  tMs: number;
  tick: number;
  running: boolean;
  speed: 1 | 2 | 4;
  units: Unit[];
  stats: Record<string, number>;
  winner?: { teamKey: string; reason: string };
  metrics?: { infectedPercent?: number; collisionsThisTick?: number };
}
