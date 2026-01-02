import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPreset } from '@engine/presets/presets';
import { FIXED_DT_MS, initSim, stepSim } from '@engine/core/sim';
import { createRng } from '@engine/utils/rng';
import { renderFrame } from '@engine/render/render2d';
import { type Preset, type SimState, type TeamConfig } from '@engine/core/types';
import { useTheme } from '@app/store/theme';
import { resumeAudio, playClick } from '@app/audio/sfx';

export default function Runner() {
  const { presetId } = useParams();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  // HUD disabled for mobile display per request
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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const downloadOnStopRef = useRef<boolean>(false);
  const [loopKey, setLoopKey] = useState(0);

  useEffect(() => {
    if (!preset) return;
    rngRef.current = createRng(preset.seed);
    stateRef.current = initSim(preset);
    stateRef.current.speed = speed;
    // Start paused by default to control recording lifecycle
    stateRef.current.running = false;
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
      let collisionsFrame = 0;
      s.speed = speed;
      while (acc >= FIXED_DT_MS && s.running) {
        stateRef.current = stepSim(s, preset, FIXED_DT_MS, rngRef.current);
        collisionsFrame += stateRef.current!.metrics?.collisionsThisTick || 0;
        acc -= FIXED_DT_MS;
      }
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext('2d')!;
      renderFrame(ctx, stateRef.current!, preset, { showHud: false });
      // Play up to 8 clicks per frame to avoid audio spam
      const clicks = Math.min(8, collisionsFrame);
      for (let i = 0; i < clicks; i++) playClick(0.05, 300 + (i % 3) * 80);
      if (stateRef.current!.running) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        // If finished with a winner, stop and download; if paused, stop without download
        if (stateRef.current!.winner) downloadOnStopRef.current = true;
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [preset, speed, loopKey]);

  if (!preset) return <div style={{ padding: 16 }}>Preset not found.</div>;

  const restart = () => {
    // Stop any ongoing recording without download
    downloadOnStopRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    rngRef.current = createRng(preset.seed);
    stateRef.current = initSim(preset);
    stateRef.current.running = false;
    setLoopKey(k => k + 1);
  };

  const startPause = () => {
    const s = stateRef.current!;
    const willStart = !s.running;
    s.running = !s.running;
    if (willStart) {
      // Resume audio context on user gesture
      resumeAudio();
      // Start recording when starting
      const canvas = canvasRef.current!;
      const stream = (canvas as any).captureStream ? (canvas as any).captureStream(60) : null;
      if (stream && 'MediaRecorder' in window) {
        try {
          const mr = new MediaRecorder(stream as MediaStream, { mimeType: 'video/webm;codecs=vp9' });
          chunksRef.current = [];
          mr.ondataavailable = (e: BlobEvent) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
          mr.onstop = () => {
            if (downloadOnStopRef.current) {
              const blob = new Blob(chunksRef.current, { type: 'video/webm' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              const ts = new Date().toISOString().replace(/[:.]/g, '-');
              a.href = url;
              a.download = `sim-${preset.id}-${ts}.webm`;
              a.click();
              URL.revokeObjectURL(url);
            }
            chunksRef.current = [];
            downloadOnStopRef.current = false;
          };
          mr.start();
          mediaRecorderRef.current = mr;
        } catch (e) {
          console.warn('MediaRecorder init failed', e);
        }
      }
      // Ensure a new loop starts when resuming from pause
      setLoopKey(k => k + 1);
    } else {
      // Pause -> stop recording without download
      downloadOnStopRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') mediaRecorderRef.current.stop();
    }
  };

  const theme = useTheme(s => s.theme);
  const toggleTheme = useTheme(s => s.toggle);

  return (
    <div className="center-page" style={{ padding: 16 }}>
      <div className="toolbar">
        <button className="btn" onClick={startPause}>Start/Pause</button>
        <button className="btn" onClick={restart}>Restart</button>
        <label>Speed:
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value) as 1 | 2 | 4)} style={{ marginLeft: 6 }}>
            <option value={1}>x1</option>
            <option value={2}>x2</option>
            <option value={4}>x4</option>
          </select>
        </label>
        <button className="btn" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>Random Seed</button>
        <button className="btn" onClick={toggleTheme}>{theme === 'dark' ? 'Light' : 'Dark'} Mode</button>
      </div>
      <SettingsEditor preset={presetLocal!} onChange={setPresetLocal} modeDefaultTotal={preset.mode === 'dominance' ? 100 : 200} />
      <div className="canvas-wrap card">
        <canvas ref={canvasRef} width={1080} height={1920} className="canvas-el" />
      </div>
    </div>
  );
}

function SettingsEditor({ preset, onChange, modeDefaultTotal }: { preset: Preset; onChange: (p: Preset) => void; modeDefaultTotal: number }) {

  useEffect(() => {
    // On switching to dominance, default larger size (radius 60)
    if (preset.mode === 'dominance') {
      const next = { ...preset, teams: preset.teams.map(t => ({ ...t, unit: { ...t.unit, radius: 60 } })) };
      onChange(next);
    }
  }, [preset.mode]);

  // Load saved settings from LocalStorage for this preset id
  useEffect(() => {
    try {
      const key = `simsh:preset:${preset.id}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw);
        onChange(saved);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset.id]);
  const setTeam = (idx: number, mutate: (t: TeamConfig) => void) => {
    const next = { ...preset, teams: preset.teams.map((t, i) => i === idx ? { ...t, unit: { ...t.unit }, visual: { ...t.visual, asset: t.visual.asset ? { ...t.visual.asset } : undefined } } : t) };
    mutate(next.teams[idx]);
    onChange(next);
    try { localStorage.setItem(`simsh:preset:${next.id}`, JSON.stringify(next)); } catch {}
  };
  const setRuleField = (key: string, value: any) => {
    const next: Preset = { ...preset, rules: { ...(preset.rules as any) } } as Preset;
    (next.rules as any)[key] = value;
    onChange(next);
    try { localStorage.setItem(`simsh:preset:${next.id}`, JSON.stringify(next)); } catch {}
  };

  return (
    <div className="card" style={{ padding: 12, marginTop: 12 }}>
      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Settings</summary>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => {
              const base = getPreset(preset.id);
              if (base) {
                // Reset preset and clear saved
                const reset = { ...base };
                onChange(reset);
                try { localStorage.removeItem(`simsh:preset:${reset.id}`); } catch {}
              }
            }}>Reset to Defaults</button>
          </div>
          
          {preset.mode === 'dominance' && (
            <div>
              <label>Default Health:
                <input type="number" min={1} step={1} defaultValue={(preset.rules.type === 'dominance' && preset.rules.defaultHealth) || 1}
                  onChange={(e) => setRuleField('defaultHealth', Math.max(1, Number(e.target.value) || 1))} />
              </label>
              {/* Beats matrix */}
              {preset.rules.type === 'dominance' && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>Who beats who</div>
                  <div className="label" style={{ marginBottom: 6 }}>Toggle checkboxes: a row team converts the checked column teams on touch.</div>
                  <div style={{ display: 'grid', gridTemplateColumns: `160px repeat(${preset.teams.length}, 120px)`, gap: 6, alignItems: 'center' }}>
                    <div></div>
                    {preset.teams.map((col) => (
                      <div key={`col-${col.key}`} className="label">{col.label}</div>
                    ))}
                    {preset.teams.map((row) => (
                      <>
                        <div key={`rowlabel-${row.key}`} style={{ fontWeight: 600 }}>{row.label}</div>
                        {preset.teams.map((col) => {
                          const disabled = row.key === col.key;
                          const beats = (preset.rules.type === 'dominance' ? (preset.rules.beats[row.key] || []) : []) as string[];
                          const checked = !disabled && beats.includes(col.key);
                          return (
                            <div key={`cell-${row.key}-${col.key}`}>
                              <input type="checkbox" disabled={disabled} checked={checked}
                                onChange={(e) => {
                                  const rules = preset.rules.type === 'dominance' ? preset.rules : undefined;
                                  if (!rules) return;
                                  const newBeats: Record<string, string[]> = { ...rules.beats };
                                  const set = new Set<string>(newBeats[row.key] || []);
                                  if (e.target.checked) set.add(col.key); else set.delete(col.key);
                                  newBeats[row.key] = Array.from(set);
                                  setRuleField('beats', newBeats);
                                }} />
                            </div>
                          );
                        })}
                      </>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Background</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label>Color:
                <input type="color" value={preset.render.background?.color || '#000000'}
                  onChange={(e) => {
                    const next = { ...preset, render: { ...preset.render, background: { ...(preset.render.background || {}), color: e.target.value } } };
                    onChange(next);
                    try { localStorage.setItem(`simsh:preset:${next.id}`, JSON.stringify(next)); } catch {}
                  }} />
              </label>
              <label>Image:
                <input type="file" accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        const url = String(reader.result);
                        const next = { ...preset, render: { ...preset.render, background: { ...(preset.render.background || {}), imageUrl: url } } };
                        onChange(next);
                        try { localStorage.setItem(`simsh:preset:${next.id}`, JSON.stringify(next)); } catch {}
                      };
                      reader.readAsDataURL(file);
                    }
                  }} />
              </label>
              <label>Fit:
                <select value={preset.render.background?.fit || 'cover'} onChange={(e) => {
                  const next = { ...preset, render: { ...preset.render, background: { ...(preset.render.background || {}), fit: e.target.value as any } } };
                  onChange(next);
                  try { localStorage.setItem(`simsh:preset:${next.id}`, JSON.stringify(next)); } catch {}
                }}>
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                </select>
              </label>
            </div>
          </div>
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
                <label>Units:
                  <input type="number" min={1} step={1} value={t.spawn.count}
                    onChange={(e) => setTeam(idx, team => { team.spawn.count = Math.max(1, Number(e.target.value) || 1); })} />
                </label>
                <label>Size:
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
                         const reader = new FileReader();
                         reader.onload = () => {
                           const url = String(reader.result);
                           setTeam(idx, team => { team.visual.asset = { imageUrl: url }; });
                         };
                         reader.readAsDataURL(file);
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
