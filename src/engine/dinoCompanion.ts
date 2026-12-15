import { morphGrid } from './asciiMorph';
import {
  CompanionPose,
  DINO_COMPANION_SPRITES,
  DinoFacing,
} from './dinoArt';
import { sfx } from './sfx';

export interface DinoSnapshot {
  x: number;
  y: number;
  hopY: number;
  facing: DinoFacing;
  pose: CompanionPose;
  rows: string[];
  eyeRow: number;
  eyeCol: number;
  emote: string | null;
  pointerDist: number | null;
  dodges: number;
  bonks: number;
  fedCount: number;
}

export interface DinoCompanionOptions {
  onUpdate: (snap: DinoSnapshot) => void;
  onTextNudge: (ledgeEl: HTMLElement, worldX: number) => void;
}

const DEFAULT_DINO_W = 116;
const DEFAULT_DINO_H = 66;
const MORPH_DURATION_MS = 165;

const ALERT_EMOTES = ['!?', 'O_O', '?!'];
const FLEE_EMOTES = ['!!', 'NO!', 'RUN', 'AAA'];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function measureDinoSize(): { w: number; h: number } {
  if (typeof document === 'undefined') {
    return { w: DEFAULT_DINO_W, h: DEFAULT_DINO_H };
  }
  const el = document.querySelector('.dino-sprite-btn');
  if (el) {
    const rect = el.getBoundingClientRect();
    if (rect.width >= 40 && rect.height >= 40) {
      return { w: rect.width, h: rect.height };
    }
  }
  return { w: DEFAULT_DINO_W, h: DEFAULT_DINO_H };
}

function isElementVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 4 && rect.height >= 1;
}

function isInViewport(el: HTMLElement | null): el is HTMLElement {
  if (!isElementVisible(el)) return false;
  const vh = typeof window !== 'undefined' ? window.innerHeight || 900 : 900;
  const rect = el.getBoundingClientRect();
  return rect.bottom >= 54 && rect.top <= vh - 16;
}

function getAllVisibleLedges(): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  const list = Array.from(document.querySelectorAll<HTMLElement>('[data-dino-ledge]'));
  return list.filter(isElementVisible);
}

function getInViewportLedges(): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  const list = Array.from(document.querySelectorAll<HTMLElement>('[data-dino-ledge]'));
  return list.filter(isInViewport);
}

function getHomeLedge(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const home = document.querySelector<HTMLElement>('[data-dino-home]');
  if (isElementVisible(home)) return home;
  const heroLedge = document.querySelector<HTMLElement>('[data-dino-ledge="hero"]');
  if (isElementVisible(heroLedge)) return heroLedge;
  return getAllVisibleLedges()[0] ?? null;
}

interface LedgeBounds {
  minX: number;
  maxX: number;
  y: number;
  preferredX: number;
}

function getLedgeBounds(
  el: HTMLElement | null,
  dinoW: number,
  dinoH: number,
  preferredOffsetRatio = 0.72,
): LedgeBounds {
  if (typeof window === 'undefined') {
    return { minX: 24, maxX: 300, y: 120, preferredX: 180 };
  }
  const vw = window.innerWidth || 1280;
  const scrollX = window.scrollX || 0;
  const scrollY = window.scrollY || 0;
  const screenMaxX = Math.max(8, vw - dinoW - 8);

  if (!isElementVisible(el)) {
    const fallbackX = clamp(vw - dinoW - 28, 8, screenMaxX);
    return { minX: 8, maxX: screenMaxX, y: scrollY + 120, preferredX: fallbackX };
  }

  const rect = el.getBoundingClientRect();
  const docLeft = rect.left + scrollX;
  const docTop = rect.top + scrollY;

  if (el.hasAttribute('data-dino-home')) {
    const minX = clamp(docLeft, 8, screenMaxX);
    const maxX = clamp(docLeft + Math.max(0, rect.width - dinoW), minX, screenMaxX);
    const preferredX = clamp(docLeft + (rect.width - dinoW) * 0.5, minX, maxX);
    const isEmptyPerch = el.classList.contains('hero-dino-perch');
    const y =
      isEmptyPerch && rect.height >= dinoH + 4
        ? docTop + rect.height - dinoH
        : Math.max(54, docTop - dinoH - 4);
    return { minX, maxX, y, preferredX };
  }

  const minX = clamp(docLeft, 8, screenMaxX);
  const maxX = clamp(docLeft + Math.max(0, rect.width - dinoW), minX, screenMaxX);
  const preferredX = clamp(
    docLeft + rect.width * preferredOffsetRatio - dinoW * 0.5,
    minX,
    maxX,
  );
  // Thin ledges (e.g. .hero-roam-floor height <= 12) and text ledges always perch cleanly above docTop
  const y = Math.max(54, docTop - dinoH - 4);
  return { minX, maxX, y, preferredX };
}

export function createDinoCompanion(options: DinoCompanionOptions): {
  setPaused(p: boolean): void;
  triggerPet(): void;
  triggerMeteorPanic(): void;
  triggerFeed(): void;
  focusLedge(el: HTMLElement | null): void;
  destroy(): void;
} {
  let paused = false;
  let destroyed = false;

  let facing: DinoFacing = 'left';
  let currentPose: CompanionPose = 'idle';
  let morphFromRows = DINO_COMPANION_SPRITES[facing][currentPose].rows.slice();
  let morphToRows = morphFromRows.slice();
  let morphProgress = 1;

  const initialHome = getHomeLedge();
  const initSize = measureDinoSize();
  const initBounds = getLedgeBounds(initialHome, initSize.w, initSize.h);

  let x = initBounds.preferredX;
  let y = initBounds.y;
  let targetX = initBounds.preferredX;
  let targetY = initBounds.y;
  let hopY = 0;

  let activeLedge: HTMLElement | null = initialHome;
  let focusClearTimer: number | null = null;
  let isFocusedLedge = false;
  let landedSinceMove = true;

  let emote: string | null = null;
  let emoteUntil = 0;

  let hopStart = 0;
  let hopDuration = 0;
  let hopPeak = 18;

  let nibbleUntil = 0;
  let dizzyUntil = 0;
  let meteorPanicUntil = 0;
  let meteorDir: 1 | -1 = -1;
  let lastBonkAt = 0;
  let lastPanicSfxAt = 0;
  let lastDodgeCountedAt = 0;
  let lastLedgeHopAt = 0;
  let wasPanicking = false;
  let prevZone: 'none' | 'alert' | 'flee' | 'dizzy' = 'none';

  let dodges = 0;
  let bonks = 0;
  let fedCount = 0;
  let latestPointerDist: number | null = null;

  let blinkUntil = 0;
  let nextBlinkAt = 0;
  let nextExploreAt = 0;

  let lastPtrClientX = -9999;
  let lastPtrClientY = -9999;
  let lastPtrTime = 0;
  let lastPtrSpeed = 0;
  let lastPointerActiveAt = 0;

  let rafId: number | null = null;
  let lastFrameNow = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setSpriteState = (nextFacing: DinoFacing, nextPose: CompanionPose) => {
    if (nextFacing === facing && nextPose === currentPose) return;
    facing = nextFacing;
    currentPose = nextPose;
    const nextSprite = DINO_COMPANION_SPRITES[facing][currentPose];
    if (prefersReducedMotion()) {
      morphFromRows = nextSprite.rows.slice();
      morphToRows = nextSprite.rows.slice();
      morphProgress = 1;
    } else {
      morphFromRows = morphGrid(morphFromRows, morphToRows, morphProgress);
      morphToRows = nextSprite.rows.slice();
      morphProgress = 0;
    }
  };

  const setEmote = (symbol: string, durationMs: number, now: number) => {
    emote = symbol;
    emoteUntil = now + durationMs;
  };

  const startHop = (now: number, peak = 18, duration = 360) => {
    hopStart = now;
    hopDuration = duration;
    hopPeak = peak;
  };

  const triggerNudge = (ledge: HTMLElement | null, now: number, applyNibblePose = true) => {
    const target = isElementVisible(ledge) ? ledge : getHomeLedge();
    if (!target) return;
    const size = measureDinoSize();
    options.onTextNudge(target, x + size.w * 0.5);
    if (applyNibblePose) {
      nibbleUntil = now + 480;
    }
  };

  const triggerBonk = (now: number) => {
    dizzyUntil = now + 1050;
    meteorPanicUntil = 0;
    lastBonkAt = now;
    bonks += 1;
    wasPanicking = true;
    prevZone = 'dizzy';
    startHop(now, 14, 280);
    setEmote(Math.random() > 0.45 ? '*bonk*' : 'x_x', 1050, now);
    setSpriteState(facing, 'dizzy');
    sfx.dinoBonk();
    triggerNudge(activeLedge ?? getHomeLedge(), now, false);
  };

  const tryLedgeHopEscape = (
    now: number,
    size: { w: number; h: number },
  ): boolean => {
    if (now - lastLedgeHopAt < 1400) return false;
    const otherLedges = getInViewportLedges().filter((el) => el !== activeLedge);
    if (otherLedges.length === 0) return false;
    const pick = otherLedges[Math.floor(Math.random() * otherLedges.length)];
    if (!pick) return false;

    activeLedge = pick;
    const nextBounds = getLedgeBounds(
      pick,
      size.w,
      size.h,
      0.2 + Math.random() * 0.6,
    );
    targetX = nextBounds.preferredX;
    targetY = nextBounds.y;
    landedSinceMove = false;
    lastLedgeHopAt = now;
    startHop(now, 18, 320);
    return true;
  };

  const emitSnapshot = () => {
    const sprite = DINO_COMPANION_SPRITES[facing][currentPose];
    const rows =
      morphProgress >= 1
        ? sprite.rows
        : morphGrid(morphFromRows, morphToRows, morphProgress);

    options.onUpdate({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      hopY: Math.round(hopY * 10) / 10,
      facing,
      pose: currentPose,
      rows,
      eyeRow: sprite.eyeRow,
      eyeCol: sprite.eyeCol,
      emote,
      pointerDist: latestPointerDist,
      dodges,
      bonks,
      fedCount,
    });
  };

  const step = (now: number) => {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameNow) / 1000));
    lastFrameNow = now;

    if (nextBlinkAt === 0) {
      nextBlinkAt = now + 3200;
      nextExploreAt = now + 2600;
    }

    if (morphProgress < 1) {
      morphProgress = Math.min(1, morphProgress + (dt * 1000) / MORPH_DURATION_MS);
    }

    if (emote !== null && now >= emoteUntil) {
      emote = null;
    }

    if (hopDuration > 0) {
      const t = (now - hopStart) / hopDuration;
      if (t >= 1) {
        hopY = 0;
        hopDuration = 0;
      } else {
        hopY = -Math.sin(t * Math.PI) * hopPeak;
      }
    } else {
      hopY = 0;
    }

    const size = measureDinoSize();
    const scrollX = typeof window !== 'undefined' ? window.scrollX || 0 : 0;
    const scrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    const pointerKnown = lastPtrClientX > -5000;
    const pointerDocX = lastPtrClientX + scrollX;
    const pointerDocY = lastPtrClientY + scrollY;
    const centerX = x + size.w * 0.5;
    const centerY = y + size.h * 0.5;
    const rawDist = pointerKnown
      ? Math.hypot(pointerDocX - centerX, pointerDocY - centerY)
      : Infinity;
    latestPointerDist = pointerKnown ? Math.round(rawDist) : null;

    if (paused || prefersReducedMotion()) {
      const home = getHomeLedge();
      if (home) {
        const bounds = getLedgeBounds(home, size.w, size.h);
        x = bounds.preferredX;
        y = bounds.y;
      }
      if (now < dizzyUntil) {
        setSpriteState(facing, 'dizzy');
      } else if (now < meteorPanicUntil) {
        setSpriteState(facing, 'panic');
      } else if (now < nibbleUntil) {
        setSpriteState(facing, 'nibble');
      } else if (hopDuration > 0) {
        setSpriteState(facing, 'hop');
      } else {
        setSpriteState(facing, 'idle');
      }
      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    if (!isElementVisible(activeLedge)) {
      activeLedge = getHomeLedge();
    }
    const bounds = getLedgeBounds(activeLedge, size.w, size.h);
    targetY = bounds.y;
    targetX = clamp(targetX, bounds.minX, bounds.maxX);

    const pointerActive = now - lastPointerActiveAt < 3500 && pointerKnown;
    const ptrDist = pointerActive ? rawDist : Infinity;

    // 1. Dizzy / Impact state
    if (now < dizzyUntil) {
      setSpriteState(facing, 'dizzy');
      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    if (prevZone === 'dizzy') {
      prevZone = 'none';
      setEmote('^', 700, now);
    }

    // Check asteroid direct impact (<= 46px while moving)
    if (
      pointerActive &&
      ptrDist <= 46 &&
      lastPtrSpeed > 18 &&
      now - lastBonkAt > 2400 &&
      now - lastPtrTime < 220
    ) {
      triggerBonk(now);
      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    // 1b. Summoned Meteor Shower Panic Sprint
    if (now < meteorPanicUntil) {
      wasPanicking = true;
      prevZone = 'flee';
      const fleeRoom = bounds.maxX - bounds.minX;
      const hitLeftEdge = meteorDir < 0 && x <= bounds.minX + 10;
      const hitRightEdge = meteorDir > 0 && x >= bounds.maxX - 10;
      let hoppedLedge = false;
      if (hitLeftEdge || hitRightEdge || fleeRoom <= 16) {
        hoppedLedge = tryLedgeHopEscape(now, size);
        if (!hoppedLedge && fleeRoom > 16) {
          meteorDir = meteorDir > 0 ? -1 : 1;
        }
      }

      const freshBounds = getLedgeBounds(activeLedge, size.w, size.h);
      targetY = freshBounds.y;
      if (!hoppedLedge && Math.abs(targetY - y) <= 20) {
        targetX = clamp(x + meteorDir * 140, freshBounds.minX, freshBounds.maxX);
      }

      const dy = targetY - y;
      if (Math.abs(dy) > 1) {
        const ySpeed = Math.max(300, Math.abs(dy) * 5.8);
        y += Math.sign(dy) * Math.min(Math.abs(dy), ySpeed * dt);
      } else {
        y = targetY;
      }

      const dx = targetX - x;
      if (Math.abs(dx) > 3 && (freshBounds.maxX - freshBounds.minX) > 6) {
        const moveX = Math.min(Math.abs(dx), 360 * dt);
        x += Math.sign(dx) * moveX;
        const fleeFacing: DinoFacing = dx >= 0 ? 'right' : 'left';
        const fleePose: CompanionPose =
          hopDuration > 0
            ? 'hop'
            : Math.floor(now / 100) % 2 === 0
              ? 'walk1'
              : 'walk2';
        setSpriteState(fleeFacing, fleePose);
      } else {
        setSpriteState(facing, 'panic');
      }

      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    // 2. Extinction Flee Zone (46px < dist <= 125px)
    if (pointerActive && ptrDist <= 125) {
      wasPanicking = true;
      const awayDir = pointerDocX <= centerX ? 1 : -1;
      const fleeRoom = bounds.maxX - bounds.minX;
      const cornered =
        fleeRoom <= 16 ||
        (awayDir > 0 && x >= bounds.maxX - 14) ||
        (awayDir < 0 && x <= bounds.minX + 14);

      let hoppedToEscape = false;
      if (cornered) {
        hoppedToEscape = tryLedgeHopEscape(now, size);
      }

      const activeBounds = getLedgeBounds(activeLedge, size.w, size.h);
      targetY = activeBounds.y;
      if (!hoppedToEscape) {
        targetX = clamp(x + awayDir * 140, activeBounds.minX, activeBounds.maxX);
      }

      if (prevZone !== 'flee') {
        if (now - lastDodgeCountedAt > 1200) {
          dodges += 1;
          lastDodgeCountedAt = now;
        }
        const sym = FLEE_EMOTES[Math.floor(Math.random() * FLEE_EMOTES.length)] ?? '!!';
        setEmote(sym, 850, now);
      } else if (emote === null) {
        const sym = FLEE_EMOTES[Math.floor(Math.random() * FLEE_EMOTES.length)] ?? '!!';
        setEmote(sym, 850, now);
      }
      prevZone = 'flee';

      if (now - lastPanicSfxAt > 1800) {
        lastPanicSfxAt = now;
        sfx.dinoPanic();
      }

      const dy = targetY - y;
      if (Math.abs(dy) > 1) {
        const ySpeed = Math.max(320, Math.abs(dy) * 5.8);
        y += Math.sign(dy) * Math.min(Math.abs(dy), ySpeed * dt);
      } else {
        y = targetY;
      }

      const dx = targetX - x;
      if (Math.abs(dx) > 3 && (activeBounds.maxX - activeBounds.minX) > 6) {
        const moveX = Math.min(Math.abs(dx), 360 * dt);
        x += Math.sign(dx) * moveX;
        const fleeFacing: DinoFacing = dx >= 0 ? 'right' : 'left';
        const fleePose: CompanionPose =
          hopDuration > 0
            ? 'hop'
            : Math.floor(now / 105) % 2 === 0
              ? 'walk1'
              : 'walk2';
        setSpriteState(fleeFacing, fleePose);
      } else {
        if (hopDuration === 0 && fleeRoom > 4) {
          startHop(now, 14, 260);
        }
        const facePtr: DinoFacing = pointerDocX < centerX ? 'left' : 'right';
        setSpriteState(facePtr, 'panic');
      }

      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    // 3. Alert / Sky-Watch Zone (125px < dist <= 235px)
    if (pointerActive && ptrDist <= 235) {
      wasPanicking = true;
      if (prevZone !== 'alert' || emote === null) {
        const sym = ALERT_EMOTES[Math.floor(Math.random() * ALERT_EMOTES.length)] ?? '!?';
        setEmote(sym, 950, now);
      }
      prevZone = 'alert';

      const dy = targetY - y;
      if (Math.abs(dy) > 2) {
        const ySpeed = Math.max(240, Math.abs(dy) * 5.4);
        y += Math.sign(dy) * Math.min(Math.abs(dy), ySpeed * dt);
      } else {
        y = targetY;
      }

      const facePtr: DinoFacing = pointerDocX < centerX ? 'left' : 'right';
      setSpriteState(facePtr, 'panic');
      emitSnapshot();
      rafId = requestAnimationFrame(step);
      return;
    }

    // 4. Relief when asteroid retreats beyond 250px or goes idle
    if (wasPanicking && (!pointerActive || ptrDist > 250)) {
      wasPanicking = false;
      prevZone = 'none';
      setEmote(Math.random() > 0.4 ? 'phew' : '~', 900, now);
    } else if (prevZone !== 'none' && (!pointerActive || ptrDist > 250)) {
      prevZone = 'none';
    }

    // Calm viewport-scoped autonomous roaming across in-viewport ledges
    if (
      !isFocusedLedge &&
      now > nextExploreAt &&
      (now - lastPointerActiveAt > 1800 || ptrDist > 250) &&
      hopDuration === 0
    ) {
      nextExploreAt = now + 3400 + Math.random() * 2400;
      const ledges = getInViewportLedges();
      if (ledges.length > 0) {
        const pick = ledges[Math.floor(Math.random() * ledges.length)] ?? activeLedge;
        if (pick) {
          const isNewLedge = pick !== activeLedge;
          activeLedge = pick;
          const nextBounds = getLedgeBounds(
            pick,
            size.w,
            size.h,
            0.12 + Math.random() * 0.76,
          );
          let nextX = nextBounds.preferredX;
          if (!isNewLedge && nextBounds.maxX - nextBounds.minX > 180) {
            const span = nextBounds.maxX - nextBounds.minX;
            const farLeft = x - nextBounds.minX > span * 0.5;
            nextX = farLeft
              ? nextBounds.minX + Math.random() * (span * 0.42)
              : nextBounds.maxX - Math.random() * (span * 0.42);
            if (Math.abs(nextX - x) < 80) {
              nextX = farLeft ? nextBounds.minX : nextBounds.maxX;
            }
          }
          targetX = clamp(nextX, nextBounds.minX, nextBounds.maxX);
          targetY = nextBounds.y;
          landedSinceMove = false;
          if (isNewLedge) {
            startHop(now, 14, 280);
          }
        }
      }
    }

    const dx = targetX - x;
    const dy = targetY - y;
    const distToTarget = Math.hypot(dx, dy);

    let desiredPose: CompanionPose = 'idle';
    let desiredFacing: DinoFacing = facing;

    if (distToTarget > 3) {
      const vh = typeof window !== 'undefined' ? window.innerHeight || 900 : 900;
      const isOffScreen = y < scrollY + 40 || y > scrollY + vh - 20;
      const speed =
        distToTarget > 280 || isOffScreen
          ? Math.min(2800, Math.max(320, distToTarget * 5.6))
          : Math.min(300, Math.max(125, distToTarget * 3.8));
      const move = Math.min(distToTarget, speed * dt);
      x += (dx / distToTarget) * move;
      y += (dy / distToTarget) * move;
      if (Math.abs(dx) > 2) {
        desiredFacing = dx < 0 ? 'left' : 'right';
      }
      desiredPose =
        hopDuration > 0
          ? 'hop'
          : Math.floor(now / 175) % 2 === 0
            ? 'walk1'
            : 'walk2';
      landedSinceMove = false;
    } else {
      x = targetX;
      y = targetY;

      if (!landedSinceMove) {
        landedSinceMove = true;
        if (activeLedge && !activeLedge.hasAttribute('data-dino-home')) {
          triggerNudge(activeLedge, now);
          sfx.tick();
        }
      }

      if (pointerActive && ptrDist < 340) {
        desiredFacing = pointerDocX < centerX ? 'left' : 'right';
      }

      if (hopDuration > 0) {
        desiredPose = 'hop';
      } else if (now < nibbleUntil) {
        desiredPose = 'nibble';
      } else if (now - lastPointerActiveAt > 16000 && !isFocusedLedge) {
        desiredPose = 'sleep';
      } else if (now < blinkUntil) {
        desiredPose = 'blink';
      } else if (now >= nextBlinkAt) {
        blinkUntil = now + 155;
        nextBlinkAt = now + 3500 + Math.random() * 2400;
        desiredPose = 'blink';
      } else {
        desiredPose = 'idle';
      }
    }

    setSpriteState(desiredFacing, desiredPose);
    emitSnapshot();
    rafId = requestAnimationFrame(step);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (destroyed || paused) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (lastPtrTime > 0) {
      const dtSec = Math.max(0.008, (now - lastPtrTime) / 1000);
      lastPtrSpeed = Math.hypot(e.clientX - lastPtrClientX, e.clientY - lastPtrClientY) / dtSec;
    }
    lastPtrClientX = e.clientX;
    lastPtrClientY = e.clientY;
    lastPtrTime = now;
    lastPointerActiveAt = now;
  };

  const onResize = () => {
    if (destroyed) return;
    const size = measureDinoSize();
    const bounds = getLedgeBounds(activeLedge ?? getHomeLedge(), size.w, size.h);
    targetX = bounds.preferredX;
    targetY = bounds.y;
    x = bounds.preferredX;
    y = bounds.y;
    emitSnapshot();
  };

  const onScroll = () => {
    if (destroyed || paused || isFocusedLedge) return;
    if (!isInViewport(activeLedge)) {
      const home = getHomeLedge();
      const inView = getInViewportLedges();
      const next = (home && isInViewport(home) ? home : inView[0]) ?? null;
      if (next) {
        activeLedge = next;
        const size = measureDinoSize();
        const bounds = getLedgeBounds(next, size.w, size.h, 0.25 + Math.random() * 0.5);
        targetX = bounds.preferredX;
        targetY = bounds.y;
        landedSinceMove = false;
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  emitSnapshot();
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(step);
  }

  return {
    setPaused(p: boolean) {
      paused = Boolean(p);
    },

    triggerPet() {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      triggerBonk(now);
      emitSnapshot();
    },

    triggerMeteorPanic() {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      dizzyUntil = 0;
      meteorPanicUntil = now + 1350;
      meteorDir = Math.random() > 0.5 ? 1 : -1;
      wasPanicking = true;
      prevZone = 'flee';
      dodges += 1;
      lastDodgeCountedAt = now;
      startHop(now, 18, 320);
      setEmote(Math.random() > 0.35 ? 'METEOR!' : '!!', 1350, now);
      setSpriteState(meteorDir > 0 ? 'right' : 'left', 'panic');
      sfx.dinoPanic();
      emitSnapshot();
    },

    triggerFeed() {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      dizzyUntil = 0;
      meteorPanicUntil = 0;
      wasPanicking = false;
      prevZone = 'none';
      fedCount += 1;
      nibbleUntil = now + 900;
      startHop(now, 10, 220);
      setEmote('♥', 1100, now);
      setSpriteState(facing, 'nibble');
      sfx.feed();
      triggerNudge(activeLedge ?? getHomeLedge(), now, true);
      emitSnapshot();
    },

    focusLedge(el: HTMLElement | null) {
      if (focusClearTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(focusClearTimer);
        focusClearTimer = null;
      }

      if (el && isElementVisible(el)) {
        const isSameLedge = activeLedge === el;
        isFocusedLedge = true;
        activeLedge = el;
        const size = measureDinoSize();
        const bounds = getLedgeBounds(el, size.w, size.h, 0.78);
        targetY = bounds.y;
        if (!isSameLedge) {
          targetX = bounds.preferredX;
          landedSinceMove = false;
          if (!prefersReducedMotion() && Math.hypot(targetX - x, targetY - y) > 220) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (hopDuration === 0 && now >= dizzyUntil) {
              startHop(now, 14, 280);
            }
          }
        } else {
          targetX = clamp(targetX, bounds.minX, bounds.maxX);
        }
      } else {
        isFocusedLedge = false;
        if (typeof window !== 'undefined') {
          focusClearTimer = window.setTimeout(() => {
            if (destroyed || isFocusedLedge) return;
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (wasPanicking || now < dizzyUntil || now < meteorPanicUntil) return;
            const home = getHomeLedge();
            if (home) {
              activeLedge = home;
              const size = measureDinoSize();
              const bounds = getLedgeBounds(home, size.w, size.h);
              targetX = bounds.preferredX;
              targetY = bounds.y;
              landedSinceMove = false;
            }
          }, 1400);
        }
      }
    },

    destroy() {
      destroyed = true;
      if (focusClearTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(focusClearTimer);
        focusClearTimer = null;
      }
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('scroll', onScroll);
      }
    },
  };
}
