export interface AsciiCanvasController {
  syncTheme(): void;
  destroy(): void;
}

interface Palette {
  bg: string;
  ink: string;
  muted: string;
  soft: string;
  accent: string;
  ochre: string;
  link: string;
  rule: string;
}

const DEFAULT_PALETTE: Palette = {
  bg: '#15181e',
  ink: '#e6e0d2',
  muted: '#8d877a',
  soft: '#b3ac9e',
  accent: '#e07a5f',
  ochre: '#d1a77c',
  link: '#8fb5d8',
  rule: '#323740',
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function readPalette(): Palette {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return { ...DEFAULT_PALETTE };
  }
  const style = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string): string => {
    const val = style.getPropertyValue(name).trim();
    return val || fallback;
  };
  return {
    bg: pick('--bg', DEFAULT_PALETTE.bg),
    ink: pick('--ink', DEFAULT_PALETTE.ink),
    muted: pick('--muted', DEFAULT_PALETTE.muted),
    soft: pick('--soft', DEFAULT_PALETTE.soft),
    accent: pick('--accent', DEFAULT_PALETTE.accent),
    ochre: pick('--ochre', DEFAULT_PALETTE.ochre),
    link: pick('--link', DEFAULT_PALETTE.link),
    rule: pick('--rule', DEFAULT_PALETTE.rule),
  };
}

export function createAsciiCanvasEngine(
  canvas: HTMLCanvasElement,
): AsciiCanvasController {
  const ctx = canvas.getContext('2d');
  let palette = readPalette();

  let width = 0;
  let height = 0;
  let dpr = 1;
  let fontSize = 13;
  let cellW = 7.8;
  let cellH = 16;
  let cols = 0;
  let rows = 0;

  let rafId: number | null = null;
  let destroyed = false;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const measureGrid = () => {
    if (typeof window === 'undefined' || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fontSize = width < 640 ? 12 : 13;
    cellH = width < 640 ? 15 : 16;

    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `400 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'top';
    const measured = ctx.measureText('M').width;
    cellW = measured > 2 ? measured : fontSize * 0.6;
    cols = Math.ceil(width / cellW);
    rows = Math.ceil(height / cellH);
  };

  const drawChar = (
    c: number,
    r: number,
    ch: string,
    color: string,
    alpha: number,
  ) => {
    if (!ctx || ch === ' ' || c < 0 || r < 0 || c >= cols || r >= rows) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillText(ch, c * cellW, r * cellH);
  };

  const renderBlogMode = (t: number) => {
    // 1. Top slanted eave rule right below 48px masthead
    const eaveRow = Math.round(52 / cellH);
    for (let c = 0; c < cols; c++) {
      if (c % 4 === 0) {
        drawChar(c, eaveRow, '\\', palette.rule, 0.72);
      } else if (c % 4 === 2) {
        drawChar(c, eaveRow, '·', palette.muted, 0.3);
      }
    }

    // 2. Delicate right-margin prehistoric ferns & contour lines on wide viewports
    if (width >= 1100 && cols > 80) {
      const marginStartCol = Math.max(
        Math.floor((width * 0.5 + 548) / cellW),
        cols - 16,
      );
      const topR = eaveRow + 3;
      const botR = rows - 7;

      for (let r = topR; r < botR; r++) {
        const edgeCol = cols - 2;
        if (r % 3 === 0) {
          drawChar(edgeCol, r, '|', palette.rule, 0.45);
        } else if (r % 3 === 1) {
          drawChar(edgeCol, r, ':', palette.muted, 0.28);
        }

        if (width >= 1180 && marginStartCol < cols - 6 && r > topR + 2 && r < botR - 2) {
          const sway = Math.round(Math.sin(t * 0.7 + r * 0.24) * 0.85);
          const stemCol = clamp(cols - 6 + Math.round(Math.sin(r * 0.14)), marginStartCol, cols - 4);
          if (r % 2 === 0) {
            drawChar(stemCol, r, '|', palette.muted, 0.24);
          }
          if (r % 4 === 0) {
            const frondCol = stemCol - 2 + sway;
            if (frondCol >= marginStartCol) {
              drawChar(frondCol, r, '(', palette.muted, 0.28);
              drawChar(frondCol + 1, r, '~', palette.ochre, 0.24);
            }
          } else if (r % 4 === 2) {
            const frondCol = stemCol + 1 + sway;
            if (frondCol < cols - 2) {
              drawChar(frondCol, r, ')', palette.muted, 0.28);
            }
          }
        }
      }
    }

    // 3. Calm bottom shoreline horizon wave (single protagonist dino lives in DinoCompanion)
    if (rows >= 10) {
      const waveRow1 = rows - 2;
      const waveRow2 = rows - 1;
      for (let c = 0; c < cols; c++) {
        const w1 = Math.sin(c * 0.16 - t * 0.65);
        const w2 = Math.cos(c * 0.11 + t * 0.4);
        if (w1 > 0.45) {
          drawChar(c, waveRow1, '~', palette.muted, 0.24);
        } else if (w1 > -0.15) {
          drawChar(c, waveRow1, '·', palette.rule, 0.28);
        }
        if (w2 > 0.2) {
          drawChar(c, waveRow2, '_', palette.rule, 0.26);
        } else if (c % 5 === 0) {
          drawChar(c, waveRow2, '.', palette.muted, 0.18);
        }
      }
    }
  };

  const renderFrame = (now: number) => {
    if (destroyed || !ctx) return;

    const reduced = prefersReducedMotion();
    const animTime = reduced ? 0 : (now - startTime) / 1000;

    ctx.clearRect(0, 0, width, height);
    ctx.font = `400 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'top';

    renderBlogMode(animTime);

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(renderFrame);
  };

  const onResize = () => {
    measureGrid();
  };

  measureGrid();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize, { passive: true });
  }
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(renderFrame);
  }

  return {
    syncTheme() {
      palette = readPalette();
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
    },
  };
}
