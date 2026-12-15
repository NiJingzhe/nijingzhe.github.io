const DENSITY_RAMP = ' .·:-=+*#%@';
const CODEC_GLYPHS = '0123456789ABCDEF#%&:?';

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function hashIndex(index: number, seed: number): number {
  let x = (index + 1) * 374761393 + seed * 668265263;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967295;
}

function isWideOrNonAscii(ch: string): boolean {
  if (!ch) return false;
  const code = ch.codePointAt(0) ?? 0;
  return code > 0x024f;
}

function charDensity(ch: string): number {
  if (!ch || ch === ' ' || ch === '\u00a0') return 0;

  const rampIdx = DENSITY_RAMP.indexOf(ch);
  if (rampIdx !== -1) {
    return rampIdx / (DENSITY_RAMP.length - 1);
  }

  if (".,'`^".includes(ch)) return 0.2;
  if ('-_~:'.includes(ch)) return 0.32;
  if ('/\\|()[]{}<>'.includes(ch)) return 0.5;
  if ('+=*!?'.includes(ch)) return 0.62;
  if (isWideOrNonAscii(ch)) return 0.72;

  const code = ch.charCodeAt(0);
  if (code >= 65 && code <= 90) return 0.72;
  if (code >= 48 && code <= 57) return 0.68;
  if (code >= 97 && code <= 122) return 0.58;
  return 0.75;
}

function densityToChar(density: number): string {
  const clamped = clamp(density, 0, 1);
  const idx = Math.round(clamped * (DENSITY_RAMP.length - 1));
  return DENSITY_RAMP[idx] ?? ' ';
}

export interface MorphOptions {
  seed?: number;
  stagger?: number;
}

export function morphText(
  from: string,
  to: string,
  progress: number,
  options?: MorphOptions,
): string {
  const p = clamp(progress, 0, 1);
  if (p <= 0) return from;
  if (p >= 1) return to;

  const fromChars = Array.from(from);
  const toChars = Array.from(to);
  const len = Math.max(fromChars.length, toChars.length);
  if (len === 0) return '';

  const seed = options?.seed ?? 1;
  const stagger = clamp(options?.stagger ?? 0.32, 0, 0.7);

  const out: string[] = [];
  for (let i = 0; i < len; i++) {
    const src = fromChars[i] ?? ' ';
    const dst = i < toChars.length ? toChars[i] : '';

    if (src === dst) {
      out.push(src);
      continue;
    }

    const baseOffset = len > 1 ? (i / (len - 1)) * stagger : 0;
    const jitter = (hashIndex(i, seed) - 0.5) * 0.05;
    const offset = clamp(baseOffset + jitter, 0, stagger);
    const localRaw = clamp((p - offset) / (1 - stagger), 0, 1);
    const eased = easeOutCubic(localRaw);

    if (eased <= 0.04) {
      out.push(src);
      continue;
    }

    if (eased >= 0.88) {
      if (dst) out.push(dst);
      continue;
    }

    const u = (eased - 0.04) / 0.84;

    if (isWideOrNonAscii(dst)) {
      if (u < 0.3) {
        const d = charDensity(src) * (1 - u / 0.3) + 0.15 * (u / 0.3);
        out.push(densityToChar(d));
      } else if (u < 0.68) {
        out.push(u < 0.5 ? '·' : ':');
      } else {
        out.push(dst);
      }
      continue;
    }

    if (isWideOrNonAscii(src) && !dst) {
      out.push(u < 0.45 ? ':' : u < 0.75 ? '·' : ' ');
      continue;
    }

    const dSrc = charDensity(src);
    const dDst = charDensity(dst || ' ');
    const d = dSrc + (dDst - dSrc) * u;
    out.push(densityToChar(d));
  }

  return out.join('');
}

export function morphGrid(
  fromLines: string[],
  toLines: string[],
  progress: number,
): string[] {
  const p = clamp(progress, 0, 1);
  if (p <= 0) return fromLines.slice();
  if (p >= 1) return toLines.slice();

  const rows = Math.max(fromLines.length, toLines.length);
  if (rows === 0) return [];

  const rowStagger = 0.22;
  const result: string[] = [];

  for (let r = 0; r < rows; r++) {
    const fromLine = fromLines[r] ?? '';
    const toLine = toLines[r] ?? '';
    const delay = rows > 1 ? (r / (rows - 1)) * rowStagger : 0;
    const rowProgress = clamp((p - delay) / (1 - rowStagger), 0, 1);
    result.push(morphText(fromLine, toLine, rowProgress, { seed: r + 11, stagger: 0.24 }));
  }

  return result;
}

export interface CodecSegment {
  char: string;
  state: 'settled' | 'decoding' | 'hidden';
}

export function codecMorphSegments(
  target: string,
  progress: number,
  seed = 1,
): CodecSegment[] {
  const chars = Array.from(target);
  if (chars.length === 0) return [];

  const p = clamp(progress, 0, 1);
  if (p >= 1) {
    return chars.map((ch) => ({ char: ch, state: 'settled' }));
  }

  const easedGlobal = easeOutCubic(p);
  const spread = 0.68;
  const windowWidth = 1 - spread;
  const len = chars.length;

  return chars.map((ch, i) => {
    const isSpace = ch === ' ' || ch === '\t' || ch === '\n';
    const slotStart = len > 1 ? (i / (len - 1)) * spread : 0;
    const slotEnd = slotStart + windowWidth;

    if (easedGlobal <= slotStart) {
      return { char: isSpace ? ch : ' ', state: 'hidden' };
    }

    if (easedGlobal >= slotEnd) {
      return { char: ch, state: 'settled' };
    }

    if (isSpace) {
      return { char: ch, state: 'settled' };
    }

    const local = (easedGlobal - slotStart) / windowWidth;
    const step = Math.floor(local * 7) + i * 5 + seed * 13;
    const glyphIdx =
      Math.floor(hashIndex(step, seed) * CODEC_GLYPHS.length) % CODEC_GLYPHS.length;
    return {
      char: CODEC_GLYPHS[glyphIdx] ?? ':',
      state: 'decoding',
    };
  });
}

export function animateMorph(
  durationMs: number,
  onFrame: (progress: number) => void,
  onDone?: () => void,
): () => void {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (
    prefersReducedMotion ||
    durationMs <= 0 ||
    typeof requestAnimationFrame !== 'function'
  ) {
    onFrame(1);
    onDone?.();
    return () => {};
  }

  let cancelled = false;
  let rafId: number | null = null;
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = now - start;
    const progress = clamp(elapsed / durationMs, 0, 1);
    onFrame(progress);

    if (progress < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      onDone?.();
    }
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
  };
}
