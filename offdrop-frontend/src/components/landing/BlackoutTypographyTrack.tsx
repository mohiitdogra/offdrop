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
          'text-[clamp(4.6rem,13.5vw,11.8rem)] leading-[0.76] font-normal italic tracking-[-0.03em] text-white',
        innerStyle: { fontFamily: "'Instrument Serif', Georgia, serif" },
      },
    ],
  },
];

const DISPLAY_FONT_PRELOADS = [
  "italic 400 48px 'Instrument Serif'",
  "800 64px 'Syne'",
  "400 48px 'Bebas Neue'",
  "italic 500 48px 'Playfair Display'",
  "700 64px 'Playfair Display'",
  "700 64px 'Space Grotesk'",
  "700 48px 'Oswald'",
  "500 48px 'JetBrains Mono'",
  "700 48px 'JetBrains Mono'",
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

export interface PortalState {
  x: number;
  y: number;
  rInner: number;
  rOuter: number;
  rEndOuter: number;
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
  onPortalStateChange?: (state: PortalState) => void;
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
  onPortalStateChange,
}: BlackoutTypographyTrackProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sculptureRef = useRef<HTMLDivElement | null>(null);
  const portalORef = useRef<HTMLSpanElement | null>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const metricsRef = useRef<WordMetric[]>([]);
  const oLocalCenterRef = useRef<{ x: number; y: number }>({ x: 2450, y: 340 });
  const oBaseWidthRef = useRef<number>(64);
  const sculptureSizeRef = useRef<{ width: number; height: number }>({ width: 2600, height: 420 });
  const latestProgressRef = useRef<number>(0);
  const applyFrameRef = useRef<((p: number) => void) | null>(null);

  const measureMetrics = useCallback(() => {
    const sculpture = sculptureRef.current;
    if (!sculpture) return;

    sculptureSizeRef.current = {
      width: sculpture.offsetWidth || sculpture.scrollWidth || window.innerWidth * 2.5,
      height: sculpture.offsetHeight || 420,
    };

    const measureRelative = (el: HTMLElement) => {
      let left = 0;
      let top = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== sculpture && sculpture.contains(cur)) {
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
      const center = {
        x: oRect.left + oRect.width * 0.5,
        y: oRect.top + oRect.height * 0.5,
      };
      oLocalCenterRef.current = center;
      oBaseWidthRef.current = Math.max(20, oRect.width);
      sculpture.style.transformOrigin = `${center.x.toFixed(1)}px ${center.y.toFixed(1)}px`;
    }

    applyFrameRef.current?.(latestProgressRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    measureMetrics();

    const safeMeasure = () => {
      if (!cancelled) measureMetrics();
    };

    const fontSet = typeof document !== 'undefined' ? document.fonts : undefined;
    if (fontSet) {
      // Eagerly trigger download of display fonts even while offscreen so glyphs stay warm
      Promise.allSettled(DISPLAY_FONT_PRELOADS.map((spec) => fontSet.load(spec)))
        .then(safeMeasure)
        .catch(() => {});
      fontSet.ready.then(safeMeasure).catch(() => {});
      fontSet.addEventListener?.('loadingdone', safeMeasure);
    }

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(safeMeasure)
        : null;
    if (observer) {
      if (sculptureRef.current) observer.observe(sculptureRef.current);
      if (containerRef.current) observer.observe(containerRef.current);
    }
    window.addEventListener('resize', safeMeasure, { passive: true });
    return () => {
      cancelled = true;
      fontSet?.removeEventListener?.('loadingdone', safeMeasure);
      observer?.disconnect();
      window.removeEventListener('resize', safeMeasure);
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

      const stageW = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
      const stageH = container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);
      const { height: scH } = sculptureSizeRef.current;

      const firstBig = metricsRef.current[1] ?? { left: 100, top: 0, width: 200, height: 120 };
      const oCenter = oLocalCenterRef.current;
      const oWidth = oBaseWidthRef.current;
      const rInner0 = oWidth * 0.26;
      const rOuter0 = oWidth * 0.46;
      const desiredOuterR = Math.max(stageW, stageH) * 0.42;
      const targetMaxZoom = reduced
        ? 1
        : Math.min(16, Math.max(10, desiredOuterR / Math.max(12, rOuter0)));
      const rEndOuter = rOuter0 * targetMaxZoom;

      const startX = stageW + 40;
      const endX = stageW * 0.5 - oCenter.x;
      const firstCenterY = firstBig.top + firstBig.height * 0.5;
      const startY = scH * 0.5 - firstCenterY;
      const endY = scH * 0.5 - oCenter.y;

      const fadeStart = Math.max(0, startAt - 0.015);
      if (p <= fadeStart || p >= portalEndAt + 0.01) {
        container.style.opacity = '0';
        container.setAttribute('aria-hidden', 'true');
        if (p <= fadeStart) {
          sculpture.style.transform = `translate3d(${startX.toFixed(1)}px, ${startY.toFixed(1)}px, 0) scale(1)`;
          for (let i = 0; i < FLAT_WORDS.length; i++) {
            const wordEl = wordRefs.current[i];
            if (wordEl) {
              wordEl.style.opacity = '0';
              wordEl.style.transform = 'none';
            }
          }
          onPortalStateChange?.({
            x: stageW * 0.5,
            y: stageH * 0.5,
            rInner: rInner0,
            rOuter: rOuter0,
            rEndOuter,
          });
        } else {
          // Reset scale back to 1 while hidden at opacity 0 so no oversized GPU layer persists
          sculpture.style.transform = `translate3d(${endX.toFixed(1)}px, ${endY.toFixed(1)}px, 0) scale(1)`;
          onPortalStateChange?.({
            x: stageW * 0.5,
            y: stageH * 0.5,
            rInner: rInner0 * targetMaxZoom,
            rOuter: rEndOuter,
            rEndOuter,
          });
        }
        return;
      }

      container.removeAttribute('aria-hidden');
      const fadeIn = clamp01((p - fadeStart) / 0.025);
      const portalT = clamp01((p - portalStartAt) / Math.max(0.02, portalEndAt - portalStartAt));
      const fadeOut = portalT > 0.62 ? clamp01(1 - (portalT - 0.62) / 0.22) : 1;
      container.style.opacity = (fadeIn * fadeOut).toFixed(3);

      const moveT = clamp01((p - startAt) / Math.max(0.05, portalStartAt - startAt));
      const currentX = startX + (endX - startX) * moveT;
      const currentY = startY + (endY - startY) * moveT;

      // Zoom finishes smoothly as the 'o' expands past the viewport frame (capped <= 16x for GPU safety)
      const zoomCurve = Math.pow(Math.min(portalT, 0.84) / 0.84, 2.0);
      const portalZoom = reduced ? 1 : 1 + zoomCurve * (targetMaxZoom - 1);

      if (onPortalStateChange) {
        const oScreenX = currentX + oCenter.x;
        const oScreenY = stageH * 0.5 - scH * 0.5 + oCenter.y + currentY;
        onPortalStateChange({
          x: oScreenX,
          y: oScreenY,
          rInner: rInner0 * portalZoom,
          rOuter: rOuter0 * portalZoom,
          rEndOuter,
        });
      }

      sculpture.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) scale(${portalZoom.toFixed(3)})`;

      const enterStart = stageW + 64;
      const enterEnd = stageW * 0.54;
      const runwayPx = Math.max(150, enterStart - enterEnd);
      const jumpScale = Math.min(1, Math.max(0.58, stageW / 680));

      for (let i = 0; i < FLAT_WORDS.length; i++) {
        const wordEl = wordRefs.current[i];
        if (!wordEl) continue;

        const spec = FLAT_WORDS[i];
        const metric = metricsRef.current[i] ?? { left: i * 180, top: 0, width: 160, height: 90 };
        const wordScreenLeft = currentX + metric.left;
        const entryT = clamp01((enterStart - wordScreenLeft) / runwayPx);

        if (entryT <= 0.001) {
          wordEl.style.opacity = '0';
          wordEl.style.transform = 'none';
          continue;
        }

        if (reduced || entryT >= 0.999) {
          wordEl.style.opacity = entryT > 0.02 ? '1' : '0';
          wordEl.style.transform = 'none';
          continue;
        }

        const opacity = clamp01(entryT * 2.4);
        const depthScale = 0.68 + 0.32 * easeOutBack(entryT);
        const jumpPx = (Math.sin(entryT * Math.PI) * -28 + Math.pow(1 - entryT, 2.2) * 84) * jumpScale;

        const springBounce = Math.sin(entryT * Math.PI * 2.3) * (1 - entryT);
        const isVertical = spec.orientation === 'vertical';
        const scaleX = isVertical
          ? 1 - (1 - entryT) * 0.2 - springBounce * 0.1
          : 1 + (1 - entryT) * 0.42 + springBounce * 0.14;
        const scaleY = isVertical
          ? 1 + (1 - entryT) * 0.42 + springBounce * 0.14
          : 1 - (1 - entryT) * 0.2 - springBounce * 0.1;
        const skewX = isVertical ? 0 : -(1 - entryT) * 14 + springBounce * 4;
        const skewY = isVertical ? -(1 - entryT) * 10 + springBounce * 3 : 0;

        const finalScaleX = depthScale * scaleX;
        const finalScaleY = depthScale * scaleY;

        wordEl.style.opacity = opacity.toFixed(3);
        wordEl.style.transform = `translate3d(0, ${jumpPx.toFixed(1)}px, 0) skew(${skewX.toFixed(1)}deg, ${skewY.toFixed(1)}deg) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`;
      }
    };

    applyFrameRef.current = updateFrame;
    const unsubscribe = registerScrollUpdater(updateFrame);
    return () => {
      applyFrameRef.current = null;
      unsubscribe();
    };
  }, [onPortalStateChange, portalEndAt, portalStartAt, registerScrollUpdater, startAt]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      aria-label="Have you ever wondered what’s actually hiding behind the drop?"
      className="pointer-events-none absolute inset-0 z-[35] flex items-center overflow-hidden select-none"
      style={{ opacity: 0 }}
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
                className={`inline-flex items-end shrink-0 origin-center ${word.overlapClass} ${word.className}`}
              >
                <span className="inline-block" style={word.innerStyle}>
                  {word.id === 'drop' ? (
                    <span className="inline-flex items-baseline">
                      <span className="text-zinc-400">dr</span>
                      <span
                        ref={portalORef}
                        className="inline-flex items-center justify-center mx-[0.02em] -mb-[0.04em] self-center w-[0.46em] h-[0.46em]"
                        aria-label="o"
                      >
                        <svg
                          viewBox="0 0 100 100"
                          className="w-full h-full overflow-visible"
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
