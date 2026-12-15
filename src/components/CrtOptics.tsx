import React, { useEffect, useMemo, useRef } from 'react';
import {
  createCrtOpticsOverlay,
  generateBarrelDisplacementMap,
  type CrtOpticsController,
} from '../engine/crtOptics';
import type { PhosphorTheme } from '../types/blog';

interface CrtOpticsProps {
  crtEnabled: boolean;
  theme: PhosphorTheme;
  degaussing?: boolean;
}

export const CrtOptics: React.FC<CrtOpticsProps> = ({
  crtEnabled,
  theme,
  degaussing = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<CrtOpticsController | null>(null);

  const displacementUrl = useMemo(() => generateBarrelDisplacementMap(256, 0.22), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = createCrtOpticsOverlay(canvas);
    controllerRef.current = ctrl;
    ctrl.setEnabled(crtEnabled);

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setEnabled(crtEnabled);
  }, [crtEnabled]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      controllerRef.current?.syncTheme();
    });
    return () => window.cancelAnimationFrame(id);
  }, [theme]);

  return (
    <>
      <svg className="crt-svg-defs" width="0" height="0" aria-hidden="true">
        <defs>
          <filter
            id="crt-canvas-barrel"
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={displacementUrl}
              x="0"
              y="0"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="dispMap"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              scale="22"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          <filter
            id="crt-cover-barrel"
            x="-4%"
            y="-4%"
            width="108%"
            height="108%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={displacementUrl}
              x="0"
              y="0"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="dispMap"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              scale="16"
              xChannelSelector="R"
              yChannelSelector="G"
              result="curved"
            />
            <feColorMatrix
              in="curved"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="redOnly"
            />
            <feOffset in="redOnly" dx="-1" dy="0" result="redShift" />
            <feColorMatrix
              in="curved"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="greenOnly"
            />
            <feColorMatrix
              in="curved"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blueOnly"
            />
            <feOffset in="blueOnly" dx="1" dy="0" result="blueShift" />
            <feBlend mode="screen" in="redShift" in2="greenOnly" result="rg" />
            <feBlend mode="screen" in="rg" in2="blueShift" />
          </filter>
        </defs>
      </svg>

      <div className={`crt-bezel-frame ${degaussing ? 'crt-degaussing' : ''}`} aria-hidden="true" />
      <canvas ref={canvasRef} className="crt-optics-canvas" aria-hidden="true" />
    </>
  );
};
