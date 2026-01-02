import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPreset } from '@engine/presets/presets';
import { FIXED_DT_MS, initSim, stepSim } from '@engine/core/sim';
import { createRng } from '@engine/utils/rng';
import { renderFrame } from '@engine/render/render2d';
import { type Preset, type SimState, type TeamConfig } from '@engine/core/types';

export default function Runner() {
  const { presetId } = useParams();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [showHud, setShowHud] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);

  const [presetLocal, setPresetLocal] = useState<Preset | undefined>(() => {
    const p = getPreset(presetId || '');
    return p ? { ...p } : undefined;
  });

  useEffect(() => {
    const p = getPreset(presetId || '');
    setPresetLocal(p ? { ...p } : undefined);
  }, [presetId]);

  const preset = useMemo(() => {
    if (!presetLocal) return undefined;
    return { ...presetLocal, seed };
  }, [presetLocal, seed]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SimState | null>(null);
  const rafRef = useRef<number | null>(null);
  const rngRef = useRef<() => number>(() => Math.random);

  useEffect(() => {
    if (!preset) return;
    rngRef.current = createRng(preset.seed);
    stateRef.current = initSim(preset);
    stateRef.current.speed = speed;
  }, [preset]);

  useEffect(() => {
    if (!preset) return;
    let last = performance.now();
    let acc = 0;
    const loop = () => {
      const now = performance.now();
      let dt = now - last;
      last = now;
      acc += dt;
      const s = stateRef.current!;
      s.speed = speed;
      while (acc >= FIXED_DT_MS && s.running) {
        stateRef.current = stepSim(s, preset, FIXED_DT_MS, rngRef.current);
        acc -= FIXED_DT_MS;
      }
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext('2d')!;
      renderFrame(ctx, stateRef.current!, preset, { showHud });
      if (stateRef.current!.running) rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [preset, showHud, speed]);

  if (!preset) return <div style={{ padding: 16 }}>Preset not found.</div>;

  const restart = () => {
    rngRef.current = createRng(preset.seed);
    stateRef.current = initSim(preset);
  };

  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <button onClick={() => { stateRef.current!.running = !stateRef.current!.running; }}>Start/Pause</button>
        <button onClick={restart}>Restart</button>
        <label>Speed:
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value) as 1 | 2 | 4)}>
            <option value={1}>x1</option>
            <option value={2}>x2</option>
            <option value={4}>x4</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={showHud} onChange={(e) => setShowHud(e.target.checked)} /> HUD
        </label>
        <button onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>Random Seed</button>
      </div>
      <SettingsEditor preset={presetLocal!} onChange={setPresetLocal} />
      <div style={{ width: 360, height: 640, border: '1px solid #ccc', position: 'relative' }}>
        <canvas ref={canvasRef} width={1080} height={1920} style={{ width: '100%', height: '100%', display: 'block' }} />
      </div>
    </div>
  );
}

function SettingsEditor({ preset, onChange }: { preset: Preset; onChange: (p: Preset) => void }) {
  const setTeam = (idx: number, mutate: (t: TeamConfig) => void) => {
    const next = { ...preset, teams: preset.teams.map((t, i) => i === idx ? { ...t, unit: { ...t.unit }, visual: { ...t.visual, asset: t.visual.asset ? { ...t.visual.asset } : undefined } } : t) };
    mutate(next.teams[idx]);
    onChange(next);
  };
  const setRuleField = (key: string, value: any) => {
    const next: Preset = { ...preset, rules: { ...(preset.rules as any) } } as Preset;
    (next.rules as any)[key] = value;
    onChange(next);
  };

  return (
    <div style={{ border: '1px solid #eee', padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Settings</summary>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, marginTop: 8 }}>
          {preset.mode === 'dominance' && (
            <div>
              <label>Default Health:
                <input type="number" min={1} step={1} defaultValue={(preset.rules.type === 'dominance' && preset.rules.defaultHealth) || 1}
                  onChange={(e) => setRuleField('defaultHealth', Math.max(1, Number(e.target.value) || 1))} />
              </label>
            </div>
          )}
          {preset.mode === 'infection' && (
            <div>
              <label>Infection Chance:
                <input type="number" min={0} max={1} step={0.01} defaultValue={(preset.rules.type === 'infection' && preset.rules.infectionChance) || 0.1}
                  onChange={(e) => setRuleField('infectionChance', Math.max(0, Math.min(1, Number(e.target.value))))} />
              </label>
            </div>
          )}
          {preset.teams.map((t, idx) => (
            <div key={t.key} style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8 }}>
              <div style={{ fontWeight: 600 }}>{t.label}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <label>Count:
                  <input type="number" min={1} step={1} value={t.spawn.count}
                    onChange={(e) => setTeam(idx, team => { team.spawn.count = Math.max(1, Number(e.target.value) || 1); })} />
                </label>
                <label>Radius:
                  <input type="number" min={1} step={1} value={t.unit.radius}
                    onChange={(e) => setTeam(idx, team => { team.unit.radius = Math.max(1, Number(e.target.value) || 1); })} />
                </label>
                <label>Speed:
                  <input type="number" min={0} step={1} value={t.unit.speed}
                    onChange={(e) => setTeam(idx, team => { team.unit.speed = Math.max(0, Number(e.target.value) || 0); })} />
                </label>
                {preset.mode === 'dominance' && (
                  <label>Health:
                    <input type="number" min={1} step={1} value={t.unit.health ?? (preset.rules.type === 'dominance' ? (preset.rules.defaultHealth ?? 1) : 1)}
                      onChange={(e) => setTeam(idx, team => { team.unit.health = Math.max(1, Number(e.target.value) || 1); })} />
                  </label>
                )}
                <label>Color:
                  <input type="color" value={t.visual.color}
                    onChange={(e) => setTeam(idx, team => { team.visual.color = e.target.value; })} />
                </label>
                <label>Asset:
                  <input type="file" accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const url = URL.createObjectURL(file);
                        setTeam(idx, team => { team.visual.asset = { imageUrl: url }; });
                      }
                    }} />
                </label>
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
