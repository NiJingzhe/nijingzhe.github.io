function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function generateBarrelDisplacementMap(size = 256, strength = 0.22): string {
  const safeSize = Math.max(32, Math.min(1024, Math.round(size)));
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = safeSize;
  canvas.height = safeSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(safeSize, safeSize);
  const data = img.data;
  const norm = safeSize > 1 ? safeSize - 1 : 1;
  const gain = clamp(strength, 0, 1) * 2.25;

  for (let y = 0; y < safeSize; y++) {
    const ny = (y / norm) * 2 - 1;
    for (let x = 0; x < safeSize; x++) {
      const nx = (x / norm) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const r = Math.sqrt(r2);
      // Smooth r^3 radial curve keeps center sharp while bowing edges/corners inward
      const curve = r * r * r * gain;
      const dx = clamp(nx * curve, -1, 1);
      const dy = clamp(ny * curve, -1, 1);

      const idx = (y * safeSize + x) * 4;
      data[idx] = Math.round(128 + dx * 127);
      data[idx + 1] = Math.round(128 + dy * 127);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export interface CrtOpticsController {
  setEnabled(on: boolean): void;
  syncTheme(): void;
  destroy(): void;
}

type ThemeKind = 'night' | 'silk' | 'dusk';

function readThemeKind(): ThemeKind {
  if (typeof document === 'undefined') return 'night';
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'silk' || attr === 'dusk' || attr === 'night') return attr;
  return 'night';
}

export function createCrtOpticsOverlay(
  canvas: HTMLCanvasElement,
): CrtOpticsController {
  const ctx = canvas.getContext('2d');
  let enabled = true;
  let theme: ThemeKind = readThemeKind();

  let width = 0;
  let height = 0;
  let dpr = 1;
  let staticLayer: HTMLCanvasElement | null = null;
  let rafId: number | null = null;
  let destroyed = false;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const rebuildStaticLayer = () => {
    if (typeof document === 'undefined' || width <= 0 || height <= 0) return;

    if (!staticLayer) {
      staticLayer = document.createElement('canvas');
    }
    staticLayer.width = Math.max(1, Math.floor(width * dpr));
    staticLayer.height = Math.max(1, Math.floor(height * dpr));

    const sctx = staticLayer.getContext('2d');
    if (!sctx) return;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, width, height);

    const isSilk = theme === 'silk';
    const halfW = width / 2;
    const halfH = height / 2;

    // 1. Curved barrel-distorted horizontal scanlines every 3px
    const scanAlpha = isSilk ? 0.095 : theme === 'dusk' ? 0.25 : 0.27;
    const bowK = 0.038;
    const segments = Math.max(18, Math.ceil(width / 48));

    sctx.strokeStyle = isSilk
      ? `rgba(43, 42, 40, ${scanAlpha})`
      : `rgba(4, 6, 9, ${scanAlpha})`;
    sctx.lineWidth = 1.15;

    for (let y = 1.5; y < height; y += 3) {
      const dyNorm = y - halfH;
      sctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const x = (i / segments) * width;
        const nx = halfW > 0 ? (x - halfW) / halfW : 0;
        const curvedY = y + bowK * dyNorm * (nx * nx);
        if (i === 0) {
          sctx.moveTo(x, curvedY);
        } else {
          sctx.lineTo(x, curvedY);
        }
      }
      sctx.stroke();
    }

    // 2. Subtle RGB aperture grille micro-triads near outer screen edges
    const grilleAlpha = isSilk ? 0.018 : 0.036;
    const edgeBand = Math.min(120, width * 0.16);
    const colors = [
      `rgba(224, 110, 95, ${grilleAlpha})`,
      `rgba(120, 210, 145, ${grilleAlpha})`,
      `rgba(110, 175, 235, ${grilleAlpha})`,
    ];
    for (let x = 0; x < width; x += 3) {
      const distEdge = Math.min(x, width - x);
      if (distEdge > edgeBand) continue;
      const falloff = 1 - distEdge / edgeBand;
      sctx.fillStyle = colors[(x / 3) % 3] ?? colors[0];
      sctx.globalAlpha = falloff;
      sctx.fillRect(x, 0, 1, height);
    }
    sctx.globalAlpha = 1;

    // 3. Curved CRT tube corner vignette & perimeter shadow
    const maxR = Math.sqrt(halfW * halfW + halfH * halfH);
    const vignette = sctx.createRadialGradient(
      halfW,
      halfH,
      maxR * 0.48,
      halfW,
      halfH,
      maxR * 1.04,
    );
    if (isSilk) {
      vignette.addColorStop(0, 'rgba(43, 42, 40, 0)');
      vignette.addColorStop(0.75, 'rgba(43, 42, 40, 0.04)');
      vignette.addColorStop(1, 'rgba(43, 42, 40, 0.2)');
    } else {
      vignette.addColorStop(0, 'rgba(6, 8, 11, 0)');
      vignette.addColorStop(0.68, 'rgba(6, 8, 11, 0.14)');
      vignette.addColorStop(0.88, 'rgba(5, 7, 10, 0.42)');
      vignette.addColorStop(1, 'rgba(4, 5, 8, 0.78)');
    }
    sctx.fillStyle = vignette;
    sctx.fillRect(0, 0, width, height);

    // 4. Delicate top-left convex glass specular sheen arc
    const sheen = sctx.createLinearGradient(0, 0, width * 0.42, height * 0.34);
    sheen.addColorStop(0, isSilk ? 'rgba(255, 255, 255, 0.14)' : 'rgba(235, 240, 248, 0.055)');
    sheen.addColorStop(0.55, isSilk ? 'rgba(255, 255, 255, 0.03)' : 'rgba(235, 240, 248, 0.015)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');

    sctx.save();
    sctx.beginPath();
    sctx.moveTo(16, height * 0.32);
    sctx.quadraticCurveTo(width * 0.06, 20, width * 0.38, 14);
    sctx.lineWidth = Math.max(14, Math.min(34, width * 0.025));
    sctx.lineCap = 'round';
    sctx.strokeStyle = sheen;
    sctx.stroke();
    sctx.restore();
  };

  const measureAndRebuild = () => {
    if (typeof window === 'undefined' || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    rebuildStaticLayer();
  };

  const drawOverlay = (now: number) => {
    if (destroyed || !ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (!enabled) return;

    if (staticLayer) {
      ctx.drawImage(staticLayer, 0, 0, width, height);
    }

    // Calm vertical refresh sweep bar every ~6.5s
    if (!prefersReducedMotion() && height > 0) {
      const cycleMs = 6500;
      const t = ((now - startTime) % cycleMs) / cycleMs;
      const beamH = 84;
      const beamY = -beamH + t * (height + beamH * 2);
      const isSilk = theme === 'silk';

      const beam = ctx.createLinearGradient(0, beamY, 0, beamY + beamH);
      const peak = isSilk ? 0.032 : 0.048;
      beam.addColorStop(0, 'rgba(230, 224, 210, 0)');
      beam.addColorStop(0.5, isSilk ? `rgba(255, 252, 244, ${peak})` : `rgba(218, 226, 232, ${peak})`);
      beam.addColorStop(1, 'rgba(230, 224, 210, 0)');

      ctx.fillStyle = beam;
      ctx.fillRect(0, beamY, width, beamH);
    }
  };

  const loop = (now: number) => {
    if (destroyed || !enabled) {
      rafId = null;
      return;
    }
    drawOverlay(now);
    if (!prefersReducedMotion()) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  };

  const scheduleDraw = () => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (!enabled) {
      ctx?.clearRect(0, 0, width, height);
      return;
    }
    drawOverlay(typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (!prefersReducedMotion() && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(loop);
    }
  };

  const onResize = () => {
    measureAndRebuild();
    scheduleDraw();
  };

  measureAndRebuild();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize, { passive: true });
  }
  scheduleDraw();

  return {
    setEnabled(on: boolean) {
      enabled = Boolean(on);
      scheduleDraw();
    },

    syncTheme() {
      theme = readThemeKind();
      rebuildStaticLayer();
      scheduleDraw();
    },

    destroy() {
      destroyed = true;
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onResize);
      }
      staticLayer = null;
    },
  };
}
