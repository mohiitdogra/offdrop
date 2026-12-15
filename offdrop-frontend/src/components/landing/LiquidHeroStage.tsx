import { useEffect, useId, useRef } from 'react';
import { InteractivePuddle, type PuddleShapeConfig } from './InteractivePuddle';

function clamp01(val: number): number {
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export interface ScrollStageProps {
  registerScrollUpdater: (fn: (progress: number) => void) => () => void;
}

const OFFDROP_WORDMARK_PATH = [
  // First 'o' — high-contrast geometric oval
  'M 102 148 A 50 56 0 1 0 202 148 A 50 56 0 1 0 102 148 Z M 124 148 A 28 51 0 1 1 180 148 A 28 51 0 1 1 124 148 Z',
  // First 'f' — sculpted stem, arch & hairline crossbar
  'M 238 202 V 92 C 238 54 258 42 284 42 C 295 42 303 45 307 49 L 300 62 C 295 57 289 54 282 54 C 266 54 257 63 257 92 V 202 Z',
  'M 218 90 H 286 V 95 H 218 Z',
  'M 229 198 H 266 V 202 H 229 Z',
  // Second 'f'
  'M 314 202 V 92 C 314 54 334 42 360 42 C 371 42 379 45 383 49 L 376 62 C 371 57 365 54 358 54 C 342 54 333 63 333 92 V 202 Z',
  'M 294 90 H 362 V 95 H 294 Z',
  'M 305 198 H 342 V 202 H 305 Z',
  // Capital 'D' — hairline left stem & bars with bold sculpted bowl
  'M 408 44 H 466 C 524 44 554 78 554 123 C 554 168 524 202 466 202 H 408 Z M 413 49 V 197 H 464 C 504 197 528 167 528 123 C 528 79 504 49 464 49 Z',
  // Lowercase 'r'
  'M 576 92 H 595 V 202 H 576 Z',
  'M 567 198 H 604 V 202 H 567 Z',
  'M 593 115 C 602 94 619 88 637 88 C 646 88 652 91 656 95 L 647 108 C 643 103 637 100 630 100 C 613 100 599 112 595 134 Z',
  // Second 'o'
  'M 670 148 A 50 56 0 1 0 770 148 A 50 56 0 1 0 670 148 Z M 692 148 A 28 51 0 1 1 748 148 A 28 51 0 1 1 692 148 Z',
  // Lowercase 'p' — descender stem + sculpted bowl
  'M 794 92 H 813 V 250 H 794 Z',
  'M 784 246 H 823 V 250 H 784 Z',
  'M 810 92 H 842 C 884 92 908 116 908 148 C 908 180 884 204 842 204 H 810 Z M 813 97 V 199 H 840 C 868 199 883 177 883 148 C 883 119 868 97 840 97 Z',
].join(' ');

const HERO_PUDDLE_LEFT_BLUE: PuddleShapeConfig = {
  cx: 102,
  cy: 192,
  rx: 48,
  ry: 43,
  rotationDeg: -14,
  lobes: [
    { freq: 2, amp: 0.08, phase: 0.4 },
    { freq: 3, amp: 0.06, phase: 1.2 },
  ],
  shadowOffset: { x: -5, y: 7 },
};

const HERO_PUDDLE_TOP_MINT: PuddleShapeConfig = {
  cx: 400,
  cy: 56,
  rx: 35,
  ry: 28,
  rotationDeg: -22,
  lobes: [
    { freq: 2, amp: 0.1, phase: 0.2 },
    { freq: 3, amp: 0.07, phase: 2.0 },
  ],
  shadowOffset: { x: -3.5, y: 5.5 },
};

const HERO_PUDDLE_TOP_RIGHT_BLUE: PuddleShapeConfig = {
  cx: 906,
  cy: 84,
  rx: 27,
  ry: 25,
  rotationDeg: 14,
  lobes: [{ freq: 2, amp: 0.06, phase: 0.7 }],
  shadowOffset: { x: -3, y: 5 },
};

const HERO_PUDDLE_BOTTOM_MINT: PuddleShapeConfig = {
  cx: 794,
  cy: 215,
  rx: 72,
  ry: 51,
  rotationDeg: -16,
  lobes: [
    { freq: 2, amp: 0.14, phase: 0.6 },
    { freq: 3, amp: 0.11, phase: 1.9 },
    { freq: 4, amp: 0.04, phase: 0.3 },
  ],
  shadowOffset: { x: -5.5, y: 8 },
};

interface HeroLiftSpec {
  startAt: number;
  endAt: number;
  driftX: number;
}

const HERO_LIFT_SPECS: HeroLiftSpec[] = [
  { startAt: 0.08, endAt: 0.285, driftX: -36 }, // Left blue on 'o'
  { startAt: 0.035, endAt: 0.235, driftX: 28 }, // Top mint on 'D'
  { startAt: 0.175, endAt: 0.355, driftX: 26 }, // Top-right blue on 'p'
  { startAt: 0.125, endAt: 0.33, driftX: 34 }, // Bottom mint on 'o'/'p'
];

/** Shared radial gradient & risograph grain defs for liquid puddles. */
export function LiquidDefs({
  mintGradId,
  blueGradId,
  grainFilterId,
}: {
  mintGradId: string;
  blueGradId: string;
  grainFilterId?: string;
}) {
  return (
    <>
      <radialGradient id={mintGradId} cx="62%" cy="32%" r="72%">
        <stop offset="0%" stopColor="#ECFFD6" />
        <stop offset="52%" stopColor="#AAFA89" />
        <stop offset="100%" stopColor="#65E45E" />
      </radialGradient>

      <radialGradient id={blueGradId} cx="64%" cy="34%" r="74%">
        <stop offset="0%" stopColor="#DCE0FF" />
        <stop offset="48%" stopColor="#8592FF" />
        <stop offset="100%" stopColor="#5867F2" />
      </radialGradient>

      {grainFilterId && (
        <filter id={grainFilterId} x="-22%" y="-22%" width="144%" height="144%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.04  0 0 0 0 0.04  0 0 0 0 0.06  0 0 0 0.14 0"
            in="noise"
            result="stipple"
          />
          <feComposite in="stipple" in2="SourceAlpha" operator="in" result="clippedNoise" />
          <feBlend in="SourceGraphic" in2="clippedNoise" mode="multiply" />
        </filter>
      )}
    </>
  );
}

/**
 * Giant geometric 'offDrop' wordmark + subtitle paired with 4 interactive
 * water puddles that lift upward randomly before the title follows them out.
 */
export function LiquidHeroStage({ registerScrollUpdater }: ScrollStageProps) {
  const uid = useId().replace(/:/g, '');
  const mintGradId = `${uid}-mint`;
  const blueGradId = `${uid}-blue`;
  const grainFilterId = `${uid}-grain`;
  const wordmarkDefId = `${uid}-wordmark`;

  const titleLiftRef = useRef<HTMLDivElement | null>(null);
  const puddlesSvgRef = useRef<SVGSVGElement | null>(null);
  const puddleLiftRefs = useRef<Array<SVGGElement | null>>([]);
  const leftClipFadeRef = useRef<SVGGElement | null>(null);
  const bottomClipFadeRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const updateFrame = (p: number) => {
      // Phase 1: hero water puddles lift upward one-by-one in staggered order
      const svgEl = puddlesSvgRef.current;
      const svgRectHeight = svgEl ? Math.max(60, svgEl.getBoundingClientRect().height) : 240;
      const unitsPerPx = 282 / svgRectHeight;
      const maxLiftUnits = -(typeof window !== 'undefined' ? window.innerHeight : 900) * 1.18 * unitsPerPx;

      for (let i = 0; i < HERO_LIFT_SPECS.length; i++) {
        const g = puddleLiftRefs.current[i];
        const spec = HERO_LIFT_SPECS[i];
        if (!g) continue;

        const t = clamp01((p - spec.startAt) / (spec.endAt - spec.startAt));
        if (t <= 0.001) {
          g.removeAttribute('transform');
          g.style.opacity = '1';
        } else {
          const ease = easeInCubic(t);
          const dy = ease * maxLiftUnits;
          const dx = Math.sin(t * Math.PI) * spec.driftX;
          g.setAttribute('transform', `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`);
          g.style.opacity = clamp01(1 - Math.max(0, (t - 0.72) / 0.28)).toFixed(3);
        }

        // Fade wordmark intersection cleanly as soon as the puddle peels off the letter
        if (i === 0 && leftClipFadeRef.current) {
          leftClipFadeRef.current.style.opacity = clamp01(1 - t * 6).toFixed(3);
        }
        if (i === 3 && bottomClipFadeRef.current) {
          bottomClipFadeRef.current.style.opacity = clamp01(1 - t * 6).toFixed(3);
        }
      }

      // Phase 2: offDrop title & subtitle trail upward right behind the rising blobs
      if (titleLiftRef.current) {
        const titleT = clamp01((p - 0.17) / (0.43 - 0.17));
        if (titleT <= 0.001) {
          titleLiftRef.current.style.transform = 'translate3d(0, 0, 0)';
          titleLiftRef.current.style.opacity = '1';
        } else {
          const ease = easeInOutQuad(titleT);
          titleLiftRef.current.style.transform = `translate3d(0, ${(-115 * ease).toFixed(2)}vh, 0)`;
          titleLiftRef.current.style.opacity = clamp01(1 - Math.max(0, (titleT - 0.65) / 0.35)).toFixed(3);
        }
      }
    };

    return registerScrollUpdater(updateFrame);
  }, [registerScrollUpdater]);

  return (
    <div className="relative w-full max-w-[940px] mx-auto select-none">
      <h1 className="sr-only">offDrop — Ephemeral, consent-gated file drops</h1>

      {/* Rising wordmark + subtitle group */}
      <div ref={titleLiftRef} className="w-full will-change-transform flex flex-col items-center">
        <svg
          viewBox="20 6 955 282"
          className="w-full h-auto overflow-visible pointer-events-none"
          role="img"
          aria-label="offDrop"
        >
          <defs>
            <path id={wordmarkDefId} d={OFFDROP_WORDMARK_PATH} fillRule="evenodd" />
          </defs>
          <use href={`#${wordmarkDefId}`} fill="#0A0A0E" />
        </svg>

        <p className="mt-4 sm:mt-6 text-center text-sm sm:text-base font-medium tracking-tight text-zinc-700 max-w-xs sm:max-w-md px-2">
          Ephemeral, consent-gated file drops.
        </p>
      </div>

      {/* Exact-aligned overlay SVG for the 4 hero puddles lifting independently */}
      <svg
        ref={puddlesSvgRef}
        viewBox="20 6 955 282"
        className="pointer-events-none absolute top-0 left-0 w-full h-auto overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <path id={`${wordmarkDefId}-overlay`} d={OFFDROP_WORDMARK_PATH} fillRule="evenodd" />
          <LiquidDefs
            mintGradId={mintGradId}
            blueGradId={blueGradId}
            grainFilterId={grainFilterId}
          />
        </defs>

        {/* Puddle 1: Periwinkle orb overlapping lower-left of first 'o' */}
        <g
          ref={(el) => {
            puddleLiftRefs.current[0] = el;
          }}
        >
          <InteractivePuddle
            shape={HERO_PUDDLE_LEFT_BLUE}
            tone="blue"
            gradId={blueGradId}
            grainFilterId={grainFilterId}
            strokeWidth={2.2}
            clippedOverlay={
              <g ref={leftClipFadeRef}>
                <use href={`#${wordmarkDefId}-overlay`} fill="#0A0A0E" />
              </g>
            }
          />
        </g>

        {/* Puddle 2: Mint-lime droplet perched on top shoulder of 'D' */}
        <g
          ref={(el) => {
            puddleLiftRefs.current[1] = el;
          }}
        >
          <InteractivePuddle
            shape={HERO_PUDDLE_TOP_MINT}
            tone="mint"
            gradId={mintGradId}
            grainFilterId={grainFilterId}
            strokeWidth={2}
            accentOverlay={
              <path
                d="M 384 44 C 390 37 401 36 409 41 C 401 46 392 49 384 44 Z"
                fill="#0A0A0E"
                fillOpacity="0.88"
              />
            }
          />
        </g>

        {/* Puddle 3: Periwinkle droplet perched at upper-right of 'p' */}
        <g
          ref={(el) => {
            puddleLiftRefs.current[2] = el;
          }}
        >
          <InteractivePuddle
            shape={HERO_PUDDLE_TOP_RIGHT_BLUE}
            tone="blue"
            gradId={blueGradId}
            grainFilterId={grainFilterId}
            strokeWidth={2}
          />
        </g>

        {/* Puddle 4: Large mint-lime amoeba puddle overlapping 'o' & 'p' */}
        <g
          ref={(el) => {
            puddleLiftRefs.current[3] = el;
          }}
        >
          <InteractivePuddle
            shape={HERO_PUDDLE_BOTTOM_MINT}
            tone="mint"
            gradId={mintGradId}
            grainFilterId={grainFilterId}
            strokeWidth={2.2}
            clippedOverlay={
              <g ref={bottomClipFadeRef}>
                <use href={`#${wordmarkDefId}-overlay`} fill="#0A0A0E" />
              </g>
            }
          />
        </g>
      </svg>
    </div>
  );
}

interface ViewportPuddleProps {
  tone: 'mint' | 'blue';
  className: string;
  idleClassName?: string;
  shape: PuddleShapeConfig;
  liftRef: (el: HTMLDivElement | null) => void;
}

function ViewportPuddle({
  tone,
  className,
  idleClassName = '',
  shape,
  liftRef,
}: ViewportPuddleProps) {
  const uid = useId().replace(/:/g, '');
  const mintGradId = `${uid}-mint`;
  const blueGradId = `${uid}-blue`;

  return (
    <div ref={liftRef} className={`${className} will-change-transform pointer-events-none`}>
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <LiquidDefs mintGradId={mintGradId} blueGradId={blueGradId} />
        </defs>
        <InteractivePuddle
          shape={shape}
          tone={tone}
          gradId={tone === 'mint' ? mintGradId : blueGradId}
          strokeWidth={2.2}
          idleClassName={idleClassName}
        />
      </svg>
    </div>
  );
}

const EDGE_LEFT_MINT: PuddleShapeConfig = {
  cx: 48,
  cy: 60,
  rx: 38,
  ry: 42,
  rotationDeg: -10,
  lobes: [
    { freq: 2, amp: 0.09, phase: 0.3 },
    { freq: 3, amp: 0.08, phase: 1.5 },
  ],
  shadowOffset: { x: -3.5, y: 6 },
};

const EDGE_RIGHT_BLUE: PuddleShapeConfig = {
  cx: 68,
  cy: 60,
  rx: 36,
  ry: 38,
  rotationDeg: 14,
  lobes: [
    { freq: 2, amp: 0.08, phase: 0.8 },
    { freq: 3, amp: 0.07, phase: 2.1 },
  ],
  shadowOffset: { x: -3.5, y: 6 },
};

const FLOAT_UPPER_RIGHT_MINT: PuddleShapeConfig = {
  cx: 60,
  cy: 60,
  rx: 34,
  ry: 30,
  rotationDeg: -18,
  lobes: [
    { freq: 2, amp: 0.1, phase: 0.4 },
    { freq: 3, amp: 0.06, phase: 1.2 },
  ],
  shadowOffset: { x: -3, y: 5 },
};

const FLOAT_BOTTOM_LEFT_BLUE: PuddleShapeConfig = {
  cx: 60,
  cy: 60,
  rx: 36,
  ry: 33,
  rotationDeg: 16,
  lobes: [
    { freq: 2, amp: 0.11, phase: 1.0 },
    { freq: 3, amp: 0.08, phase: 0.2 },
  ],
  shadowOffset: { x: -3.5, y: 5.5 },
};

const FLOAT_BOTTOM_RIGHT_MINT: PuddleShapeConfig = {
  cx: 60,
  cy: 60,
  rx: 32,
  ry: 28,
  rotationDeg: -24,
  lobes: [
    { freq: 2, amp: 0.12, phase: 0.5 },
    { freq: 3, amp: 0.07, phase: 2.3 },
  ],
  shadowOffset: { x: -3, y: 5 },
};

const VIEWPORT_LIFT_SPECS = [
  { startAt: 0.135, endAt: 0.315, driftX: 22, tiltDeg: 10 }, // Far-left mint
  { startAt: 0.055, endAt: 0.255, driftX: -20, tiltDeg: -10 }, // Far-right blue
  { startAt: 0.095, endAt: 0.275, driftX: -16, tiltDeg: 8 }, // Upper-right mint
  { startAt: 0.015, endAt: 0.215, driftX: 24, tiltDeg: -12 }, // Lower-left blue (rises first!)
  { startAt: 0.165, endAt: 0.345, driftX: -22, tiltDeg: 14 }, // Lower-right mint
];

/**
 * Interactive liquid puddles scattered organically across the open viewport,
 * rising one by one on scroll before the title lifts upward.
 */
export function ScatteredViewportBlobs({ registerScrollUpdater }: ScrollStageProps) {
  const liftRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const updateFrame = (p: number) => {
      for (let i = 0; i < VIEWPORT_LIFT_SPECS.length; i++) {
        const el = liftRefs.current[i];
        const spec = VIEWPORT_LIFT_SPECS[i];
        if (!el) continue;

        const t = clamp01((p - spec.startAt) / (spec.endAt - spec.startAt));
        if (t <= 0.001) {
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
        } else {
          const ease = easeInCubic(t);
          const x = Math.sin(t * Math.PI) * spec.driftX;
          const rot = ease * spec.tiltDeg;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${(-120 * ease).toFixed(2)}vh, 0) rotate(${rot.toFixed(1)}deg)`;
          el.style.opacity = clamp01(1 - Math.max(0, (t - 0.72) / 0.28)).toFixed(3);
        }
      }
    };

    return registerScrollUpdater(updateFrame);
  }, [registerScrollUpdater]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Far-left edge mint puddle */}
      <ViewportPuddle
        tone="mint"
        shape={EDGE_LEFT_MINT}
        idleClassName="animate-blob-a"
        liftRef={(el) => {
          liftRefs.current[0] = el;
        }}
        className="absolute top-[25%] sm:top-[30%] -left-6 sm:-left-4 w-16 h-16 sm:w-22 sm:h-22"
      />

      {/* Far-right edge periwinkle puddle */}
      <ViewportPuddle
        tone="blue"
        shape={EDGE_RIGHT_BLUE}
        idleClassName="animate-blob-c"
        liftRef={(el) => {
          liftRefs.current[1] = el;
        }}
        className="absolute bottom-[28%] sm:bottom-[30%] -right-6 sm:-right-4 w-16 h-16 sm:w-20 sm:h-20"
      />

      {/* Upper-right floating mint puddle (positioned well below the navbar) */}
      <ViewportPuddle
        tone="mint"
        shape={FLOAT_UPPER_RIGHT_MINT}
        idleClassName="animate-blob-b"
        liftRef={(el) => {
          liftRefs.current[2] = el;
        }}
        className="absolute top-[16%] right-[10%] sm:top-[18%] sm:right-[14%] w-11 h-11 sm:w-14 sm:h-14"
      />

      {/* Lower-left periwinkle puddle */}
      <ViewportPuddle
        tone="blue"
        shape={FLOAT_BOTTOM_LEFT_BLUE}
        idleClassName="animate-blob-a"
        liftRef={(el) => {
          liftRefs.current[3] = el;
        }}
        className="absolute bottom-[13%] left-[9%] sm:bottom-[15%] sm:left-[13%] w-12 h-12 sm:w-16 sm:h-16"
      />

      {/* Lower-right floating mint puddle */}
      <ViewportPuddle
        tone="mint"
        shape={FLOAT_BOTTOM_RIGHT_MINT}
        idleClassName="animate-blob-b"
        liftRef={(el) => {
          liftRefs.current[4] = el;
        }}
        className="absolute bottom-[10%] right-[14%] sm:bottom-[12%] sm:right-[18%] w-10 h-10 sm:w-13 sm:h-13"
      />
    </div>
  );
}
