import { Preset, SimState } from '../core/types';

const imageCache = new Map<string, HTMLImageElement>();
function getImage(url: string): HTMLImageElement {
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    imageCache.set(url, img);
  }
  return img;
}

export function renderFrame(ctx: CanvasRenderingContext2D, state: SimState, preset: Preset, ui: { showHud: boolean }) {
  const { width, height } = preset.world;
  ctx.clearRect(0, 0, width, height);

  // Units
  for (const u of state.units) {
    const team = preset.teams.find(t => t.key === u.teamKey)!;
    const asset = team.visual.asset?.imageUrl;
    if (asset) {
      const img = getImage(asset);
      if (img.complete && img.naturalWidth > 0) {
        const r = u.radius;
        ctx.drawImage(img, u.x - r, u.y - r, r * 2, r * 2);
      } else {
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.radius, 0, Math.PI * 2);
        ctx.fillStyle = team.visual.color;
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.radius, 0, Math.PI * 2);
      ctx.fillStyle = team.visual.color;
      ctx.fill();
    }
  }

  if (ui.showHud) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 6;
    ctx.font = '48px system-ui, sans-serif';
    const secsLeft = Math.max(0, Math.ceil(preset.time.maxSeconds - state.tMs / 1000));
    const hud = `Time: ${secsLeft}s  Speed: x${state.speed}`;
    ctx.strokeText(hud, 24, 60);
    ctx.fillText(hud, 24, 60);

    let y = 120;
    for (const t of preset.teams) {
      const line = `${t.label}: ${state.stats[t.key] ?? 0}`;
      ctx.strokeText(line, 24, y);
      ctx.fillText(line, 24, y);
      y += 48;
    }

    if (preset.mode === 'infection' && state.metrics?.infectedPercent != null) {
      const p = Math.round(state.metrics.infectedPercent * 100);
      const line = `Infected: ${p}%`;
      ctx.strokeText(line, 24, y);
      ctx.fillText(line, 24, y);
      y += 48;
    }

    if (state.winner) {
      ctx.font = '72px system-ui, sans-serif';
      const wText = `Winner: ${state.winner.teamKey} (${state.winner.reason})`;
      ctx.strokeText(wText, 24, height - 60);
      ctx.fillText(wText, 24, height - 60);
    }
  }
}
