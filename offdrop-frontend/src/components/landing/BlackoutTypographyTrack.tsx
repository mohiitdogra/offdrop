import { useCallback, useEffect, useRef, type CSSProperties } from 'react';

interface WordSpec {
  id: string;
  index: number;
  text: string;
  accentSuffix?: string;
  orientation: 'horizontal' | 'vertical';
  overlapClass: string;
  className: string;
  innerStyle: CSSProperties;
}

interface ClusterSpec {
  id: string;
  stepDownClass: string;
  words: WordSpec[];
}

/**
 * 4 interlocking typographic clusters forming:
 * "Have you ever wondered what’s actually hiding behind the drop?"
 * Each cluster steps down cleanly from the bottom-right corner of the previous vertical word
 * while cycling: horizontal flat -> bigger horizontal (diff font) -> vertical matching big word height.
 */
const RAW_CLUSTERS: Array<Omit<ClusterSpec, 'words'> & { words: Array<Omit<WordSpec, 'index'>> }> = [
  {
    id: 'c1',
    stepDownClass: '',
    words: [
      {
        id: 'have',
        text: 'Have',
        orientation: 'horizontal',
        overlapClass: '',
        className:
          'text-[clamp(2.15rem,5.2vw,4.7rem)] leading-[0.84] font-normal italic text-zinc-200',
        innerStyle: { fontFamily: "'Instrument Serif', Georgia, serif" },
      },
      {
        id: 'you',
        text: 'you',
        orientation: 'horizontal',
        overlapClass: '-ml-[0.03em]',
        className:
          'text-[clamp(3.8rem,11.2vw,10.2rem)] leading-[0.76] font-extrabold uppercase tracking-[-0.05em] text-white',
        innerStyle: { fontFamily: "'Syne', 'Space Grotesk', sans-serif" },
      },
      {
        id: 'ever',
        text: 'ever',
        orientation: 'vertical',
        overlapClass: '-ml-[0.03em]',
        className:
          'text-[clamp(1.32rem,3.95vw,3.6rem)] leading-[0.82] uppercase tracking-[0.04em] text-[#AAFA89]',
        innerStyle: {
          fontFamily: "'Bebas Neue', Impact, sans-serif",
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
        },
      },
    ],
  },
  {
    id: 'c2',
    stepDownClass: 'mt-[clamp(1.85rem,4.3vw,3.9rem)] -ml-1 sm:-ml-1.5',
    words: [
      {
        id: 'wondered',
        text: 'wondered',
        orientation: 'horizontal',
        overlapClass: '',
        className:
          'text-[clamp(2.1rem,5.0vw,4.55rem)] leading-[0.86] font-medium italic tracking-[-0.025em] text-zinc-100',
        innerStyle: { fontFamily: "'Playfair Display', Georgia, serif" },
      },
      {
        id: 'whats',
        text: 'what’s',
        orientation: 'horizontal',
        overlapClass: '-ml-[0.04em]',
        className:
          'text-[clamp(3.8rem,11.2vw,10.2rem)] leading-[0.76] font-bold tracking-[-0.055em] text-white',
        innerStyle: { fontFamily: "'Space Grotesk', system-ui, sans-serif" },
      },
      {
        id: 'actually',
        text: 'actually',
        orientation: 'vertical',
        overlapClass: '-ml-[0.03em]',
        className:
          'text-[clamp(0.84rem,2.48vw,2.26rem)] leading-[0.82] font-bold uppercase tracking-[-0.01em] text-[#9BA6FF]',
        innerStyle: {
          fontFamily: "'Oswald', Impact, sans-serif",
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
        },
      },
    ],
  },
  {
    id: 'c3',
    stepDownClass: 'mt-[clamp(3.55rem,8.2vw,7.4rem)] -ml-1 sm:-ml-1.5',
    words: [
      {
        id: 'hiding',
        text: 'hiding',
        orientation: 'horizontal',
        overlapClass: '',
        className:
          'text-[clamp(1.9rem,4.5vw,4.05rem)] leading-[0.88] font-medium tracking-[-0.04em] text-zinc-300',
        innerStyle: { fontFamily: "'JetBrains Mono', ui-monospace, monospace" },
      },
      {
        id: 'behind',
        text: 'behind',
        orientation: 'horizontal',
        overlapClass: '-ml-[0.03em]',
        className:
          'text-[clamp(3.9rem,11.5vw,10.5rem)] leading-[0.76] font-bold tracking-[-0.035em] text-white',
        innerStyle: { fontFamily: "'Playfair Display', Georgia, serif" },
      },
      {
        id: 'the',
        text: 'the',
        orientation: 'vertical',
        overlapClass: '-ml-[0.02em]',
        className:
          'text-[clamp(1.34rem,3.95vw,3.6rem)] leading-[0.82] font-bold uppercase tracking-[0.05em] text-zinc-300',
        innerStyle: {
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
        },
      },
    ],
  },
  {
    id: 'c4',
    stepDownClass: 'mt-[clamp(5.3rem,12.2vw,11rem)] -ml-1 sm:-ml-1.5',
    words: [
      {
        id: 'drop',
        text: 'drop',
        accentSuffix: '?',
        orientation: 'horizontal',
        overlapClass: '',
        className:
          'text-[clamp(4.4rem,13vw,11.8rem)] leading-[0.76] font-normal italic tracking-[-0.03em] text-white',
        innerStyle: { fontFamily: "'Instrument Serif', Georgia, serif" },
      },
    ],
  },
];

let nextWordIndex = 0;
const CLUSTERS: ClusterSpec[] = RAW_CLUSTERS.map((cluster) => ({
  ...cluster,
  words: cluster.words.map((word) => ({ ...word, index: nextWordIndex++ })),
}));

const FLAT_WORDS = CLUSTERS.flatMap((c) => c.words);

interface WordMetric {
  left: number;
  top: number;
  width: number;
  height: number;
}

function clamp01(val: number): number {
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

function easeOutBack(t: number): number {
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export interface BlackoutTypographyTrackProps {
  registerScrollUpdater: (fn: (progress: number) => void) => () => void;
  startAt?: number;
  portalStartAt?: number;
  portalEndAt?: number;
  onPortalCenterChange?: (x: number, y: number) => void;
}

/**
 * Immersive scroll-driven typographic waterfall across the blacked-out viewport:
 * camera pans diagonally down-right through interlocking words as each word jumps
 * and stretches forward into focus, finishing by zooming directly inside the white 'o' of "drop?".
 */
export function BlackoutTypographyTrack({
  registerScrollUpdater,
  startAt = 0.34,
  portalStartAt = 0.56,
  portalEndAt = 0.65,
  onPortalCenterChange,
}: BlackoutTypographyTrackProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sculptureRef = useRef<HTMLDivElement | null>(null);
  const portalORef = useRef<HTMLSpanElement | null>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const metricsRef = useRef<WordMetric[]>([]);
  const oLocalCenterRef = useRef<{ x: number; y: number }>({ x: 2450, y: 340 });
  const sculptureSizeRef = useRef<{ width: number; height: number }>({ width: 2600, height: 420 });
  const latestProgressRef = useRef<number>(0);
  const applyFrameRef = useRef<((p: number) => void) | null>(null);

  const measureMetrics = useCallback(() => {
    const sculpture = sculptureRef.current;
    if (!sculpture) return;

    sculptureSizeRef.current = {
      width: sculpture.scrollWidth || window.innerWidth * 2.5,
      height: sculpture.offsetHeight || 420,
    };

    const measureRelative = (el: HTMLElement) => {
      let left = 0;
      let top = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== sculpture) {
        left += cur.offsetLeft;
        top += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      return { left, top, width: el.offsetWidth, height: el.offsetHeight };
    };

    metricsRef.current = FLAT_WORDS.map((_, idx) => {
      const el = wordRefs.current[idx];
      if (!el) return { left: idx * 200, top: idx * 24, width: 160, height: 90 };
      return measureRelative(el);
    });

    if (portalORef.current) {
      const oRect = measureRelative(portalORef.current);
      oLocalCenterRef.current = {
        x: oRect.left + oRect.width * 0.5,
        y: oRect.top + oRect.height * 0.5,
      };
    }

    applyFrameRef.current?.(latestProgressRef.current);
  }, []);

  useEffect(() => {
    measureMetrics();
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(measureMetrics).catch(() => {});
    }
    const observer =
      typeof ResizeObserver !== 'undefined' && sculptureRef.current
        ? new ResizeObserver(measureMetrics)
        : null;
    if (observer && sculptureRef.current) {
      observer.observe(sculptureRef.current);
    }
    window.addEventListener('resize', measureMetrics, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measureMetrics);
    };
  }, [measureMetrics]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const updateFrame = (p: number) => {
      latestProgressRef.current = p;
      const container = containerRef.current;
      const sculpture = sculptureRef.current;
      if (!container || !sculpture) return;

      const fadeStart = Math.max(0, startAt - 0.015);
      if (p <= fadeStart || p >= portalEndAt + 0.01) {
        container.style.opacity = '0';
        container.style.visibility = 'hidden';
        if (p <= fadeStart) {
          sculpture.style.transform = 'translate3d(110vw, 0, 0) scale(1)';
        }
        return;
      }

      container.style.visibility = 'visible';
      const fadeIn = clamp01((p - fadeStart) / 0.025);
      const portalT = clamp01((p - portalStartAt) / Math.max(0.02, portalEndAt - portalStartAt));
      const fadeOut = portalT > 0.78 ? clamp01(1 - (portalT - 0.78) / 0.22) : 1;
      container.style.opacity = (fadeIn * fadeOut).toFixed(3);

      const moveT = clamp01((p - startAt) / Math.max(0.05, portalStartAt - startAt));
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const { height: scH } = sculptureSizeRef.current;

      const firstBig = metricsRef.current[1] ?? { left: 100, top: 0, width: 200, height: 120 };
      const oCenter = oLocalCenterRef.current;

      // Horizontal camera pan: enters from right edge -> glides left until white 'o' centers
      const startX = vw + 40;
      const endX = vw * 0.5 - oCenter.x;
      const currentX = startX + (endX - startX) * moveT;

      // Vertical camera pan: tracks diagonally downward from Cluster 1 center to white 'o' center
      const firstCenterY = firstBig.top + firstBig.height * 0.5;
      const startY = scH * 0.5 - firstCenterY;
      const endY = scH * 0.5 - oCenter.y;
      const currentY = startY + (endY - startY) * moveT;

      // Report exact viewport screen center of 'o' for the portal circular aperture
      if (onPortalCenterChange) {
        const oScreenX = currentX + oCenter.x;
        const oScreenY = vh * 0.5 - scH * 0.5 + oCenter.y + currentY;
        onPortalCenterChange(oScreenX, oScreenY);
      }

      // Portal zoom directly inside the white 'o' of "drop?"
      const portalZoom = reduced ? 1 : 1 + Math.pow(portalT, 2.2) * 42;
      sculpture.style.transformOrigin = `${oCenter.x.toFixed(1)}px ${oCenter.y.toFixed(1)}px`;
      sculpture.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) scale(${portalZoom.toFixed(3)})`;

      for (let i = 0; i < FLAT_WORDS.length; i++) {
        const wordEl = wordRefs.current[i];
        if (!wordEl) continue;

        const spec = FLAT_WORDS[i];
        const metric = metricsRef.current[i] ?? { left: i * 180, top: 0, width: 160, height: 90 };
        const wordScreenLeft = currentX + metric.left;

        // Generous entrance runway from right frame edge into left-of-center focal zone
        const enterStart = vw + 72;
        const enterEnd = vw * 0.42;
        const entryT = clamp01((enterStart - wordScreenLeft) / Math.max(150, enterStart - enterEnd));

        if (reduced) {
          wordEl.style.opacity = entryT > 0.02 ? '1' : '0';
          wordEl.style.filter = 'none';
          wordEl.style.transform = 'none';
          continue;
        }

        const opacity = clamp01(entryT * 2.4);
        const depthScale = 0.66 + 0.34 * easeOutBack(entryT);
        const rotY = (1 - entryT) * -28;
        const blurPx = entryT >= 0.62 ? 0 : (1 - entryT / 0.62) * 7.5;

        // Elastic jump arc: rises up from deep below, arcs above resting baseline, snaps flush
        const jumpPx = Math.sin(entryT * Math.PI) * -32 + Math.pow(1 - entryT, 2.2) * 92;

        // Axis-aware squash & stretch on entrance
        const springBounce = Math.sin(entryT * Math.PI * 2.3) * (1 - entryT);
        const isVertical = spec.orientation === 'vertical';
        const scaleX = isVertical
          ? 1 - (1 - entryT) * 0.2 - springBounce * 0.1
          : 1 + (1 - entryT) * 0.46 + springBounce * 0.16;
        const scaleY = isVertical
          ? 1 + (1 - entryT) * 0.46 + springBounce * 0.16
          : 1 - (1 - entryT) * 0.2 - springBounce * 0.1;
        const skewX = isVertical ? 0 : -(1 - entryT) * 16 + springBounce * 4.5;
        const skewY = isVertical ? -(1 - entryT) * 11 + springBounce * 3.5 : 0;

        const finalScaleX = depthScale * scaleX;
        const finalScaleY = depthScale * scaleY;

        wordEl.style.opacity = opacity.toFixed(3);
        wordEl.style.filter = blurPx > 0.15 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        wordEl.style.transform = `perspective(1000px) translate3d(0, ${jumpPx.toFixed(1)}px, 0) rotateY(${rotY.toFixed(1)}deg) skew(${skewX.toFixed(1)}deg, ${skewY.toFixed(1)}deg) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`;
      }
    };

    applyFrameRef.current = updateFrame;
    const unsubscribe = registerScrollUpdater(updateFrame);
    return () => {
      applyFrameRef.current = null;
      unsubscribe();
    };
  }, [onPortalCenterChange, portalEndAt, portalStartAt, registerScrollUpdater, startAt]);

  return (
    <div
      ref={containerRef}
      aria-label="Have you ever wondered what’s actually hiding behind the drop?"
      className="pointer-events-none absolute inset-0 z-[35] flex items-center overflow-hidden select-none"
      style={{ opacity: 0, visibility: 'hidden' }}
    >
      {/* Subtle atmospheric glow deepening the dark stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(56% 52% at 50% 50%, rgba(170, 250, 137, 0.055), rgba(133, 146, 255, 0.04) 45%, transparent 76%)',
        }}
      />

      {/* Interlocking diagonal cascade sculpture */}
      <div
        ref={sculptureRef}
        className="relative inline-flex items-start whitespace-nowrap will-change-transform"
        style={{ transform: 'translate3d(110vw, 0, 0)' }}
      >
        {CLUSTERS.map((cluster) => (
          <div
            key={cluster.id}
            className={`inline-flex items-end shrink-0 ${cluster.stepDownClass}`}
          >
            {cluster.words.map((word) => (
              <span
                key={word.id}
                ref={(el) => {
                  wordRefs.current[word.index] = el;
                }}
                className={`inline-flex items-end shrink-0 will-change-transform origin-center ${word.overlapClass} ${word.className}`}
              >
                <span className="inline-block" style={word.innerStyle}>
                  {word.id === 'drop' ? (
                    <span className="inline-flex items-baseline">
                      <span className="text-zinc-400">dr</span>
                      <span
                        ref={portalORef}
                        className="inline-flex items-center justify-center mx-[0.02em] self-center"
                        aria-label="o"
                      >
                        <svg
                          viewBox="0 0 100 100"
                          className="w-[0.46em] h-[0.46em] -mb-[0.04em] overflow-visible"
                          aria-hidden="true"
                        >
                          <circle
                            cx="50"
                            cy="50"
                            r="36"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="20"
                          />
                        </svg>
                      </span>
                      <span className="text-zinc-400">p</span>
                      {word.accentSuffix && (
                        <span className="text-[#AAFA89] not-italic font-semibold ml-[0.02em]">
                          {word.accentSuffix}
                        </span>
                      )}
                    </span>
                  ) : (
                    <>
                      {word.text}
                      {word.accentSuffix && (
                        <span className="text-[#AAFA89] not-italic font-semibold ml-[0.02em]">
                          {word.accentSuffix}
                        </span>
                      )}
                    </>
                  )}
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
