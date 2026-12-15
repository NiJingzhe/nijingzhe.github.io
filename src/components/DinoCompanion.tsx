import React, { useEffect, useRef, useState } from 'react';
import type { CompanionPose } from '../engine/dinoArt';
import {
  createDinoCompanion,
  type DinoSnapshot,
} from '../engine/dinoCompanion';

export interface DinoTelemetry {
  pose: CompanionPose;
  pointerDist: number | null;
  dodges: number;
  bonks: number;
  fedCount: number;
}

export interface DinoCompanionHandle {
  setPaused: (p: boolean) => void;
  triggerPet: () => void;
  triggerMeteorPanic: () => void;
  triggerFeed: () => void;
  focusLedge: (el: HTMLElement | null) => void;
}

interface DinoCompanionProps {
  paused?: boolean;
  onTextNudge: (ledgeEl: HTMLElement, worldX: number) => void;
  onTelemetry?: (telemetry: DinoTelemetry) => void;
  handleRef?: React.MutableRefObject<DinoCompanionHandle | null>;
}

export const DinoCompanion: React.FC<DinoCompanionProps> = ({
  paused = false,
  onTextNudge,
  onTelemetry,
  handleRef,
}) => {
  const [snap, setSnap] = useState<DinoSnapshot | null>(null);
  const [controller, setController] = useState<DinoCompanionHandle | null>(null);
  const lastTelemetryRef = useRef<{
    pose: CompanionPose;
    bucketDist: number | null;
    dodges: number;
    bonks: number;
    fedCount: number;
  } | null>(null);

  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    const ctrl = createDinoCompanion({
      onUpdate: (nextSnap) => {
        setSnap(nextSnap);
        const cb = onTelemetryRef.current;
        if (!cb) return;

        const bucketDist =
          nextSnap.pointerDist === null ? null : Math.round(nextSnap.pointerDist / 8);
        const prev = lastTelemetryRef.current;
        if (
          !prev ||
          prev.pose !== nextSnap.pose ||
          prev.bucketDist !== bucketDist ||
          prev.dodges !== nextSnap.dodges ||
          prev.bonks !== nextSnap.bonks ||
          prev.fedCount !== nextSnap.fedCount
        ) {
          lastTelemetryRef.current = {
            pose: nextSnap.pose,
            bucketDist,
            dodges: nextSnap.dodges,
            bonks: nextSnap.bonks,
            fedCount: nextSnap.fedCount,
          };
          cb({
            pose: nextSnap.pose,
            pointerDist: nextSnap.pointerDist,
            dodges: nextSnap.dodges,
            bonks: nextSnap.bonks,
            fedCount: nextSnap.fedCount,
          });
        }
      },
      onTextNudge,
    });
    setController(ctrl);
    if (handleRef) {
      handleRef.current = ctrl;
    }

    return () => {
      if (handleRef) {
        handleRef.current = null;
      }
      ctrl.destroy();
      setController(null);
    };
  }, [onTextNudge, handleRef]);

  useEffect(() => {
    controller?.setPaused(paused);
  }, [controller, paused]);

  if (!snap) return null;

  return (
    <div className="dino-companion-layer" aria-hidden={false}>
      <button
        type="button"
        className="dino-sprite-btn"
        style={{
          transform: `translate3d(${Math.round(snap.x)}px, ${Math.round(snap.y + snap.hopY)}px, 0)`,
        }}
        onClick={() => controller?.triggerPet()}
        aria-label="Interactive ASCII dinosaur companion"
        title="Pet the little dinosaur"
      >
        {snap.emote && (
          <span className="dino-emote" aria-hidden="true">
            {snap.emote}
          </span>
        )}
        <pre className="ascii-block dino-sprite-pre" aria-hidden="true">
          {snap.rows.map((row, rIdx) => {
            const hasEye =
              rIdx === snap.eyeRow && snap.eyeCol >= 0 && snap.eyeCol < row.length;
            return (
              <React.Fragment key={rIdx}>
                {hasEye ? (
                  <>
                    {row.slice(0, snap.eyeCol)}
                    <span className="dino-eye">{row[snap.eyeCol]}</span>
                    {row.slice(snap.eyeCol + 1)}
                  </>
                ) : (
                  row
                )}
                {rIdx < snap.rows.length - 1 ? '\n' : null}
              </React.Fragment>
            );
          })}
        </pre>
      </button>
    </div>
  );
};
