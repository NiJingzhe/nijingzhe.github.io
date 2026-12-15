import React, { useEffect, useRef, useState } from 'react';
import { createAsteroidCursor, type AsteroidCursorController } from '../engine/asteroidCursor';
import type { PhosphorTheme } from '../types/blog';

interface AsteroidCursorProps {
  theme: PhosphorTheme;
  meteorSignal?: number;
}

export const AsteroidCursor: React.FC<AsteroidCursorProps> = ({ theme, meteorSignal = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<AsteroidCursorController | null>(null);
  const [isFinePointer, setIsFinePointer] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(pointer: fine)');
    const update = () => setIsFinePointer(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isFinePointer) {
      document.documentElement.removeAttribute('data-custom-cursor');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    document.documentElement.setAttribute('data-custom-cursor', 'on');
    const ctrl = createAsteroidCursor(canvas);
    controllerRef.current = ctrl;

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
      document.documentElement.removeAttribute('data-custom-cursor');
    };
  }, [isFinePointer]);

  useEffect(() => {
    if (!isFinePointer) return;
    const id = window.requestAnimationFrame(() => {
      controllerRef.current?.syncTheme();
    });
    return () => window.cancelAnimationFrame(id);
  }, [theme, isFinePointer]);

  useEffect(() => {
    if (meteorSignal > 0) {
      controllerRef.current?.summonMeteorShower();
    }
  }, [meteorSignal]);

  if (!isFinePointer) return null;

  return <canvas ref={canvasRef} className="asteroid-cursor-canvas" aria-hidden="true" />;
};
