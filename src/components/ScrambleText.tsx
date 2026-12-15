import React, { useEffect, useRef, useState } from 'react';

export interface ScrambleChar {
  ch: string;
  scrambled: boolean;
  cjkWidth?: boolean;
}

const SCRAMBLE_GLYPHS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*+/:;=?@~^';
const CJK_SCRAMBLE_GLYPHS = '░▒▓◈◇※✦';

function isCjkChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0xf900 && code <= 0xfaff)
  );
}

function isEligibleAscii(ch: string): boolean {
  if (ch === ' ' || ch === '[' || ch === ']') return false;
  const code = ch.charCodeAt(0);
  return code >= 0x21 && code <= 0x7e;
}

function toStaticChars(text: string): ScrambleChar[] {
  return Array.from(text, (ch) => ({ ch, scrambled: false }));
}

export function runScrambleWave(
  text: string,
  onFrame: (chars: ScrambleChar[]) => void,
  onDone?: () => void,
): () => void {
  const source = Array.from(text);
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced || source.length === 0) {
    onFrame(toStaticChars(text));
    onDone?.();
    return () => {};
  }

  const durationMs = 420;
  const startTime = performance.now();
  const denom = Math.max(1, source.length - 1);
  let rafId = 0;
  let cancelled = false;

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startTime;
    const progress = Math.min(1, Math.max(0, elapsed / durationMs));
    const step = Math.floor(elapsed / 32);

    const frame: ScrambleChar[] = source.map((ch, i) => {
      const cjk = isCjkChar(ch);
      const ascii = !cjk && isEligibleAscii(ch);
      if (!cjk && !ascii) {
        return { ch, scrambled: false };
      }

      const ratio = i / denom;
      const enterAt = 0.35 * ratio;
      const resolveAt = 0.45 + 0.55 * ratio;

      if (progress >= enterAt && progress < resolveAt) {
        const seed = Math.abs(step * 17 + i * 31 + (ch.codePointAt(0) ?? 0) * 7);
        if (cjk) {
          return {
            ch: CJK_SCRAMBLE_GLYPHS[seed % CJK_SCRAMBLE_GLYPHS.length],
            scrambled: true,
            cjkWidth: true,
          };
        }
        return {
          ch: SCRAMBLE_GLYPHS[seed % SCRAMBLE_GLYPHS.length],
          scrambled: true,
        };
      }

      return { ch, scrambled: false };
    });

    onFrame(frame);

    if (progress < 1) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      onFrame(toStaticChars(text));
      onDone?.();
    }
  };

  rafId = window.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
  };
}

interface ScrambleTextProps {
  text: string;
  className?: string;
}

export const ScrambleText: React.FC<ScrambleTextProps> = ({ text, className }) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const [chars, setChars] = useState<ScrambleChar[]>(() => toStaticChars(text));

  useEffect(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    setChars(toStaticChars(text));
  }, [text]);

  useEffect(() => {
    const node = spanRef.current;
    if (!node) return;
    const host = node.closest('button, a') ?? node;

    const trigger = () => {
      cancelRef.current?.();
      cancelRef.current = runScrambleWave(text, setChars, () => {
        cancelRef.current = null;
      });
    };

    host.addEventListener('mouseenter', trigger);
    host.addEventListener('focusin', trigger);

    return () => {
      host.removeEventListener('mouseenter', trigger);
      host.removeEventListener('focusin', trigger);
      cancelRef.current?.();
      cancelRef.current = null;
    };
  }, [text]);

  return (
    <span ref={spanRef} className={className} aria-label={text}>
      {chars.map((item, idx) =>
        item.scrambled ? (
          <span
            key={idx}
            className={`scramble-glyph ${item.cjkWidth ? 'scramble-glyph--cjk' : ''}`.trim()}
            aria-hidden="true"
          >
            {item.ch}
          </span>
        ) : (
          <React.Fragment key={idx}>{item.ch}</React.Fragment>
        ),
      )}
    </span>
  );
};
