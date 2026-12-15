import React, { useEffect, useRef } from 'react';
import { createAsciiCanvasEngine, type AsciiCanvasController } from '../engine/asciiCanvas';
import type { PhosphorTheme } from '../types/blog';

interface AsciiBackdropProps {
  theme: PhosphorTheme;
}

export const AsciiBackdrop: React.FC<AsciiBackdropProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<AsciiCanvasController | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = createAsciiCanvasEngine(canvas);
    controllerRef.current = ctrl;

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      controllerRef.current?.syncTheme();
    });
    return () => window.cancelAnimationFrame(id);
  }, [theme]);

  return <canvas ref={canvasRef} className="ascii-backdrop" aria-hidden="true" />;
};
