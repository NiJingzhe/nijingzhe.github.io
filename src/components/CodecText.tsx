import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animateMorph, codecMorphSegments, type CodecSegment } from '../engine/asciiMorph';
import { sfx } from '../engine/sfx';

interface CodecTextProps {
  text: string;
  durationMs?: number;
  seed?: number;
  className?: string;
  as?: 'span' | 'h1' | 'h2' | 'p' | 'div';
  playBlip?: boolean;
}

export const CodecText: React.FC<CodecTextProps> = ({
  text,
  durationMs = 460,
  seed = 17,
  className = '',
  as: Tag = 'span',
  playBlip = false,
}) => {
  const [progress, setProgress] = useState(0);
  const cancelRef = useRef<(() => void) | null>(null);
  const lastBlipRef = useRef(0);

  useEffect(() => {
    cancelRef.current?.();
    setProgress(0);
    lastBlipRef.current = 0;

    cancelRef.current = animateMorph(
      durationMs,
      (p) => {
        setProgress(p);
        if (playBlip && p > 0.05 && p < 0.92) {
          const now = performance.now();
          if (now - lastBlipRef.current > 75) {
            lastBlipRef.current = now;
            sfx.decodeBlip();
          }
        }
      },
      () => {
        setProgress(1);
      },
    );

    return () => {
      cancelRef.current?.();
    };
  }, [text, durationMs, playBlip]);

  const textChars = useMemo(() => Array.from(text), [text]);

  const segments: CodecSegment[] = useMemo(
    () => codecMorphSegments(text, progress, seed),
    [text, progress, seed],
  );

  if (progress >= 1) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag className={className} aria-label={text}>
      {segments.map((seg, idx) => {
        if (seg.state === 'settled') {
          return <React.Fragment key={idx}>{seg.char}</React.Fragment>;
        }
        if (seg.state === 'decoding') {
          return (
            <span key={idx} className="codec-decoding" aria-hidden="true">
              {seg.char}
            </span>
          );
        }
        return (
          <span key={idx} className="codec-hidden" aria-hidden="true">
            {textChars[idx] ?? seg.char}
          </span>
        );
      })}
    </Tag>
  );
};
