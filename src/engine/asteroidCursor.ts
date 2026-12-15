export interface AsteroidCursorController {
  syncTheme(): void;
  summonMeteorShower(): void;
  destroy(): void;
}

interface CursorPalette {
  ink: string;
  accent: string;
  ochre: string;
  muted: string;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornAt: number;
  lifeMs: number;
  seed: number;
}

interface FallingMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  startAt: number;
  endAt: number;
  lastTrailAt: number;
  headGlyph: string;
}

const DEFAULT_PALETTE: CursorPalette = {
  ink: '#e6e0d2',
  accent: '#e07a5f',
  ochre: '#d1a77c',
  muted: '#8d877a',
};

const TRAIL_GLYPHS = ['#', '*', '+', '~', ':', '·', '.'];
const MAX_PARTICLES = 180;

const ASTEROID_FRAMES: string[][] = [
  [' .o. ', '( * )', " `+' "],
  [' .+' + ' ', '/ @ \\', " `o' "],
  [' `o. ', '< * >', ' .+. '],
  [' .+. ', '\\ @ /', ' `o. '],
];

function readCursorPalette(): CursorPalette {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return { ...DEFAULT_PALETTE };
  }
  const style = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string): string => {
    const val = style.getPropertyValue(name).trim();
    return val || fallback;
  };
  return {
    ink: pick('--ink', DEFAULT_PALETTE.ink),
    accent: pick('--accent', DEFAULT_PALETTE.accent),
    ochre: pick('--ochre', DEFAULT_PALETTE.ochre),
    muted: pick('--muted', DEFAULT_PALETTE.muted),
  };
}

function detectCursorMode(target: EventTarget | null): 'flight' | 'interactive' | 'text' {
  if (!(target instanceof Element)) return 'flight';
  if (target.closest('input, textarea, [contenteditable="true"]')) {
    return 'text';
  }
  if (target.closest('a, button, [role="button"], [role="tab"], summary')) {
    return 'interactive';
  }
  return 'flight';
}

export function createAsteroidCursor(
  canvas: HTMLCanvasElement,
): AsteroidCursorController {
  const isFinePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;

  const ctx = canvas.getContext('2d');
  let palette = readCursorPalette();

  let width = 0;
  let height = 0;
  let dpr = 1;

  let visible = false;
  let clientX = -100;
  let clientY = -100;
  let lastSpawnX = -100;
  let lastSpawnY = -100;
  let isMouseDown = false;
  let hoverMode: 'flight' | 'interactive' | 'text' = 'flight';

  const particles: EmberParticle[] = [];
  const meteors: FallingMeteor[] = [];
  let rafId: number | null = null;
  let destroyed = false;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const resize = () => {
    if (typeof window === 'undefined' || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const pushParticle = (p: EmberParticle) => {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push(p);
  };

  const spawnTrail = (x: number, y: number, vx: number, vy: number, now: number) => {
    if (prefersReducedMotion()) return;
    const count = isMouseDown ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const jitterX = (Math.random() - 0.5) * (isMouseDown ? 9 : 5);
      const jitterY = (Math.random() - 0.5) * (isMouseDown ? 9 : 5);
      pushParticle({
        x: x + jitterX,
        y: y + jitterY,
        vx: -vx * 0.08 + (Math.random() - 0.5) * 18,
        vy: -vy * 0.08 + (Math.random() - 0.5) * 18,
        bornAt: now,
        lifeMs: 380 + Math.random() * 140,
        seed: Math.random(),
      });
    }
  };

  const renderFrame = (now: number) => {
    if (destroyed || !ctx) return;
    ctx.clearRect(0, 0, width, height);

    const reduced = prefersReducedMotion();

    // 0. Update falling meteor shower
    if (!reduced && meteors.length > 0) {
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        if (!m) continue;
        if (now >= m.endAt) {
          meteors.splice(i, 1);
          continue;
        }
        if (now < m.startAt) continue;

        const dtSec = Math.min(0.05, Math.max(0.001, (now - m.lastTrailAt) / 1000));
        m.x += m.vx * dtSec;
        m.y += m.vy * dtSec;

        if (now - m.lastTrailAt >= 18) {
          m.lastTrailAt = now;
          pushParticle({
            x: m.x + (Math.random() - 0.5) * 4,
            y: m.y + (Math.random() - 0.5) * 4,
            vx: -m.vx * 0.1 + (Math.random() - 0.5) * 24,
            vy: -m.vy * 0.1 + (Math.random() - 0.5) * 24,
            bornAt: now,
            lifeMs: 520 + Math.random() * 240,
            seed: Math.random(),
          });
        }
      }
    } else if (reduced && meteors.length > 0) {
      meteors.length = 0;
    }

    // 1. Update & draw decaying ASCII meteor trail
    if (!reduced && particles.length > 0) {
      ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (!p) continue;
        const age = now - p.bornAt;
        if (age >= p.lifeMs) {
          particles.splice(i, 1);
          continue;
        }
        const t = age / p.lifeMs;
        const px = p.x + p.vx * (age / 1000);
        const py = p.y + p.vy * (age / 1000);

        const glyphIdx = Math.min(
          TRAIL_GLYPHS.length - 1,
          Math.floor(t * TRAIL_GLYPHS.length),
        );
        const glyph = TRAIL_GLYPHS[glyphIdx] ?? '.';

        ctx.globalAlpha = (1 - t) * 0.85;
        ctx.fillStyle =
          t < 0.28 ? palette.accent : t < 0.62 ? palette.ochre : palette.muted;
        ctx.fillText(glyph, px, py);
      }
    } else if (reduced && particles.length > 0) {
      particles.length = 0;
    }

    // Draw falling meteor heads
    if (!reduced && meteors.length > 0) {
      ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const m of meteors) {
        if (now < m.startAt || now >= m.endAt) continue;
        const lifeT = (now - m.startAt) / (m.endAt - m.startAt);
        ctx.globalAlpha = (1 - lifeT * 0.4) * 0.95;
        ctx.fillStyle = palette.ochre;
        ctx.fillText('(', m.x - 6, m.y);
        ctx.fillText(')', m.x + 6, m.y);
        ctx.fillStyle = palette.accent;
        ctx.fillText(m.headGlyph, m.x, m.y);
      }
    }

    // 2. Draw custom ASCII asteroid cursor head centered at (clientX, clientY) on fine pointers
    if (isFinePointer && visible) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (hoverMode === 'text') {
        ctx.font = '600 13px "IBM Plex Mono", ui-monospace, monospace';
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = palette.ink;
        ctx.fillText('│', clientX, clientY);
        ctx.font = '600 9px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = palette.accent;
        ctx.fillText('·', clientX, clientY - 7);
        ctx.fillText('·', clientX, clientY + 7);
      } else if (hoverMode === 'interactive' && !isMouseDown) {
        ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace';
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = palette.ink;
        ctx.fillText('(   )', clientX, clientY);
        ctx.fillStyle = palette.accent;
        ctx.fillText('+', clientX, clientY);
      } else if (isMouseDown) {
        ctx.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(clientX, clientY, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.98;
        ctx.fillStyle = palette.ochre;
        ctx.fillText('(   )', clientX, clientY);
        ctx.fillStyle = palette.accent;
        ctx.fillText('#', clientX, clientY);
        ctx.fillStyle = palette.ochre;
        ctx.fillText('*', clientX - 8, clientY - 7);
        ctx.fillText('+', clientX + 8, clientY + 7);
      } else {
        const frameIdx = reduced
          ? 0
          : Math.floor(((now - startTime) / 220) % ASTEROID_FRAMES.length);
        const lines = ASTEROID_FRAMES[frameIdx] ?? ASTEROID_FRAMES[0];
        const charW = 5.6;
        const lineH = 8.5;

        ctx.font = '500 9px "IBM Plex Mono", ui-monospace, monospace';
        ctx.globalAlpha = 0.94;

        lines?.forEach((line, rIdx) => {
          const py = clientY + (rIdx - 1) * lineH;
          for (let cIdx = 0; cIdx < line.length; cIdx++) {
            const ch = line[cIdx] ?? ' ';
            if (ch === ' ') continue;
            const px = clientX + (cIdx - 2) * charW;
            const isCore = rIdx === 1 && cIdx === 2;
            ctx.fillStyle = isCore ? palette.accent : palette.ink;
            ctx.fillText(ch, px, py);
          }
        });
      }
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(renderFrame);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (destroyed) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dx = e.clientX - lastSpawnX;
    const dy = e.clientY - lastSpawnY;
    const dist = Math.hypot(dx, dy);

    visible = true;
    clientX = e.clientX;
    clientY = e.clientY;
    hoverMode = detectCursorMode(e.target);

    const minSpacing = isMouseDown ? 5 : 11;
    if (dist >= minSpacing || lastSpawnX < 0) {
      spawnTrail(clientX, clientY, dx * 4, dy * 4, now);
      lastSpawnX = clientX;
      lastSpawnY = clientY;
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    isMouseDown = true;
    hoverMode = detectCursorMode(e.target);
    spawnTrail(
      e.clientX,
      e.clientY,
      0,
      0,
      typeof performance !== 'undefined' ? performance.now() : Date.now(),
    );
  };

  const onMouseUp = (e: MouseEvent) => {
    isMouseDown = false;
    hoverMode = detectCursorMode(e.target);
  };

  const onMouseLeave = () => {
    visible = false;
    isMouseDown = false;
  };

  resize();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resize, { passive: true });
    if (isFinePointer) {
      window.addEventListener('mousemove', onMouseMove, { passive: true });
      window.addEventListener('mousedown', onMouseDown, { passive: true });
      window.addEventListener('mouseup', onMouseUp, { passive: true });
      window.addEventListener('blur', onMouseLeave, { passive: true });
    }
  }
  if (typeof document !== 'undefined' && isFinePointer) {
    document.addEventListener('mouseleave', onMouseLeave, { passive: true });
  }
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(renderFrame);
  }

  return {
    syncTheme() {
      palette = readCursorPalette();
    },

    summonMeteorShower() {
      if (destroyed || prefersReducedMotion()) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const vw = width || (typeof window !== 'undefined' ? window.innerWidth : 1280);
      const count = 7;
      const headGlyphs = ['@', '*', '#'];

      for (let i = 0; i < count; i++) {
        const delay = i * 85 + Math.random() * 60;
        const startX = vw * (0.48 + Math.random() * 0.56);
        const startY = -12 - Math.random() * 48;
        const vx = -(460 + Math.random() * 240);
        const vy = 320 + Math.random() * 190;
        const duration = 1200 + Math.random() * 250;

        meteors.push({
          x: startX,
          y: startY,
          vx,
          vy,
          startAt: now + delay,
          endAt: now + delay + duration,
          lastTrailAt: now + delay,
          headGlyph: headGlyphs[i % headGlyphs.length] ?? '*',
        });
      }
    },

    destroy() {
      destroyed = true;
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', resize);
        if (isFinePointer) {
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mousedown', onMouseDown);
          window.removeEventListener('mouseup', onMouseUp);
          window.removeEventListener('blur', onMouseLeave);
        }
      }
      if (typeof document !== 'undefined' && isFinePointer) {
        document.removeEventListener('mouseleave', onMouseLeave);
      }
    },
  };
}
