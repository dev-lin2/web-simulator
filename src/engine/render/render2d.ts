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
  // Background
  const bg = preset.render.background;
  if (bg?.imageUrl) {
    const img = getImage(bg.imageUrl);
    if (img.complete && img.naturalWidth > 0) {
      // draw image with fit
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const targetRatio = width / height;
      const imgRatio = iw / ih;
      let dw = width, dh = height, dx = 0, dy = 0;
      const fit = bg.fit || 'cover';
      if (fit === 'cover') {
        if (imgRatio > targetRatio) {
          // wider image -> height fits, crop width
          dh = height; dw = dh * imgRatio; dx = (width - dw) / 2; dy = 0;
        } else {
          // taller image -> width fits, crop height
          dw = width; dh = dw / imgRatio; dx = 0; dy = (height - dh) / 2;
        }
      } else {
        // contain
        if (imgRatio > targetRatio) {
          dw = width; dh = dw / imgRatio; dx = 0; dy = (height - dh) / 2;
        } else {
          dh = height; dw = dh * imgRatio; dx = (width - dw) / 2; dy = 0;
        }
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = bg?.color || '#000000';
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    ctx.fillStyle = bg?.color || '#000000';
    ctx.fillRect(0, 0, width, height);
  }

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

  // No HUD overlay on mobile canvas per request
}
