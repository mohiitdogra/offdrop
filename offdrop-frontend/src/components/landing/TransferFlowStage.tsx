import { useEffect, useId, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { PortalState } from './BlackoutTypographyTrack';

function clamp01(val: number): number {
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpRgb(
  from: [number, number, number],
  to: [number, number, number],
  t: number
): string {
  const k = clamp01(t);
  return `rgb(${lerpChannel(from[0], to[0], k)}, ${lerpChannel(from[1], to[1], k)}, ${lerpChannel(from[2], to[2], k)})`;
}

const PHASE_COPY = [
  { num: '01', title: 'Files drop into a sealed bundle' },
  { num: '02', title: 'Bundle enters the recipient’s review box' },
  { num: '03', title: 'Recipient reviews and clicks Accept' },
  { num: '04', title: 'Bundle opens and files land in their computer' },
];

export interface TransferFlowStageProps {
  registerScrollUpdater: (fn: (progress: number) => void) => () => void;
  /** Progress at which the white 'o' portal starts opening (0..1). */
  portalStartAt?: number;
  /** Progress at which the workflow screen is 100% open and scroll animation begins (0..1). */
  flowStartAt?: number;
  /** Live center and ring radii of the white 'o' for the portal clip. */
  getPortalState: () => PortalState;
  onOpenSignUp: () => void;
}

/**
 * Controlled-scroll SVG motion storyboard revealed through the white 'o' of "drop?":
 *   1. Refined PDF, Image & Note files drop from above into an OffDrop bundle
 *   2. The sealed bundle arcs smoothly into a consent review box
 *   3. Pointer clicks Accept with color/check interpolation and unlocks the gate
 *   4. The bundle springs open and files land neatly inside the recipient's laptop
 */
export function TransferFlowStage({
  registerScrollUpdater,
  portalStartAt = 0.56,
  flowStartAt = 0.65,
  getPortalState,
  onOpenSignUp,
}: TransferFlowStageProps) {
  const uid = useId().replace(/:/g, '');
  const bundleMouthClipId = `${uid}-bundle-mouth`;
  const skyGradId = `${uid}-sky`;
  const noteGradId = `${uid}-note`;
  const screenGradId = `${uid}-screen`;
  const progressGradId = `${uid}-progress`;
  const glowGradId = `${uid}-glow`;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  // Station 1: Dropping files + Bundle
  const dropFileRefs = useRef<Array<SVGGElement | null>>([]);
  const bundleGroupRef = useRef<SVGGElement | null>(null);
  const bundleLeftFlapRef = useRef<SVGPathElement | null>(null);
  const bundleRightFlapRef = useRef<SVGPathElement | null>(null);
  const bundleSealRef = useRef<SVGGElement | null>(null);
  const bundleSpeedLinesRef = useRef<SVGGElement | null>(null);

  // Trajectories
  const arc1Ref = useRef<SVGPathElement | null>(null);
  const arc2Ref = useRef<SVGPathElement | null>(null);

  // Station 2 & 3: Review Box + Cursor + Accept button
  const reviewBoxRef = useRef<SVGGElement | null>(null);
  const reviewStatusDotRef = useRef<SVGCircleElement | null>(null);
  const reviewStatusBgRef = useRef<SVGRectElement | null>(null);
  const reviewStatusTextRef = useRef<SVGTextElement | null>(null);
  const reviewChipsRef = useRef<SVGGElement | null>(null);
  const acceptBtnBgRef = useRef<SVGRectElement | null>(null);
  const acceptBtnTextRef = useRef<SVGTextElement | null>(null);
  const acceptCheckRef = useRef<SVGPathElement | null>(null);
  const acceptRippleRef = useRef<SVGCircleElement | null>(null);
  const cursorRef = useRef<SVGGElement | null>(null);

  // Station 4: Open Bundle above Computer + Landing Files + Computer screen state
  const openBundleRef = useRef<SVGGElement | null>(null);
  const openLeftFlapRef = useRef<SVGPathElement | null>(null);
  const openRightFlapRef = useRef<SVGPathElement | null>(null);
  const burstLinesRef = useRef<SVGGElement | null>(null);
  const landFileRefs = useRef<Array<SVGGElement | null>>([]);
  const laptopGroupRef = useRef<SVGGElement | null>(null);
  const laptopGlowRef = useRef<SVGEllipseElement | null>(null);
  const laptopProgressFillRef = useRef<SVGRectElement | null>(null);
  const laptopDoneBadgeRef = useRef<SVGGElement | null>(null);

  // Caption & CTA
  const stepNumRef = useRef<HTMLSpanElement | null>(null);
  const stepTitleRef = useRef<HTMLSpanElement | null>(null);
  const dotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const ctaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const updateFrame = (p: number) => {
      const root = rootRef.current;
      const content = contentRef.current;
      if (!root || !content) return;

      // Portal aperture opening directly from the center of the white 'o'
      if (p <= portalStartAt + 0.002) {
        root.style.visibility = 'hidden';
        root.style.pointerEvents = 'none';
        root.style.opacity = '0';
        root.style.clipPath = 'circle(0px at 50% 50%)';
        content.style.transform = 'scale(0.88)';
        content.style.opacity = '0';
        return;
      }

      root.style.visibility = 'visible';
      const portalT = clamp01((p - portalStartAt) / Math.max(0.02, flowStartAt - portalStartAt));

      if (reduced) {
        root.style.clipPath = 'none';
        root.style.opacity = clamp01(portalT * 2).toFixed(3);
        root.style.pointerEvents = portalT >= 0.995 ? 'auto' : 'none';
        content.style.transform = 'none';
        content.style.opacity = '1';
      } else if (portalT < 0.995) {
        const stageW =
          root.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
        const stageH =
          root.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);
        const { x, y, rInner, rOuter, rEndOuter } = getPortalState();
        const maxR =
          Math.max(
            Math.hypot(x, y),
            Math.hypot(stageW - x, y),
            Math.hypot(x, stageH - y),
            Math.hypot(stageW - x, stageH - y)
          ) * 1.06;

        const openBloom = easeOutCubic(clamp01(portalT / 0.18));
        const ringGrow = smoothstep(0.18, 0.72, portalT);
        const baseR = openBloom * (rInner + (rOuter - rInner) * ringGrow);
        const sweepT = clamp01((portalT - 0.5) / 0.5);
        const r = baseR + Math.pow(sweepT, 2.2) * Math.max(0, maxR - rEndOuter);

        root.style.opacity = '1';
        root.style.clipPath = `circle(${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
        root.style.pointerEvents = 'none';

        const introScale = 0.88 + 0.12 * easeOutCubic(portalT);
        content.style.transform = `scale(${introScale.toFixed(3)})`;
        content.style.opacity = clamp01(portalT * 1.9).toFixed(3);
      } else {
        root.style.opacity = '1';
        root.style.clipPath = 'none';
        root.style.pointerEvents = 'auto';
        content.style.transform = 'none';
        content.style.opacity = '1';
      }

      // Controlled-scroll SVG workflow progress s in [0, 1]
      const s = clamp01((p - flowStartAt) / Math.max(0.05, 1 - flowStartAt));

      // Update caption phase indicator
      const activePhase = s < 0.25 ? 0 : s < 0.5 ? 1 : s < 0.72 ? 2 : 3;
      if (stepNumRef.current && stepTitleRef.current) {
        stepNumRef.current.textContent = PHASE_COPY[activePhase].num;
        stepTitleRef.current.textContent = PHASE_COPY[activePhase].title;
      }
      for (let i = 0; i < 4; i++) {
        const dot = dotRefs.current[i];
        if (!dot) continue;
        dot.style.width = i === activePhase ? '24px' : '6px';
        dot.style.backgroundColor = i <= activePhase ? '#0A0A0E' : '#D4D4D8';
      }

      // ── PHASE 1 (s: 0.00 -> 0.25): 3 refined files drop from above into the Bundle ──
      const dropWindows: Array<[number, number, number]> = [
        [0.0, 0.12, -20], // PDF
        [0.05, 0.17, 0], // IMG
        [0.1, 0.21, 20], // NOTE
      ];
      let bundleCatchBounce = 0;
      for (let i = 0; i < dropWindows.length; i++) {
        const fileEl = dropFileRefs.current[i];
        if (!fileEl) continue;
        const [dStart, dEnd, xOff] = dropWindows[i];
        const ft = clamp01((s - dStart) / (dEnd - dStart));
        const ease = easeOutCubic(ft);
        const y = -175 + ease * 290;
        const rot = (1 - ease) * (i === 0 ? -15 : i === 1 ? 11 : -9);
        const op = s >= 0.23 ? 0 : clamp01(ft * 5) * (ft > 0.9 ? 1 - (ft - 0.9) / 0.1 : 1);

        fileEl.setAttribute(
          'transform',
          `translate(${xOff.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`
        );
        fileEl.setAttribute('opacity', op.toFixed(3));

        if (ft > 0.72 && ft < 0.98) {
          const hit = Math.sin(((ft - 0.72) / 0.26) * Math.PI);
          bundleCatchBounce = Math.max(bundleCatchBounce, hit);
        }
      }

      // Bundle flaps fold shut smoothly once files land inside (s: 0.19 -> 0.25)
      const sealT = clamp01((s - 0.19) / 0.058);
      const flapAngle = (1 - easeInOutCubic(sealT)) * 56;
      bundleLeftFlapRef.current?.setAttribute(
        'transform',
        `rotate(${(-flapAngle).toFixed(1)} -48 -28)`
      );
      bundleRightFlapRef.current?.setAttribute(
        'transform',
        `rotate(${flapAngle.toFixed(1)} 48 -28)`
      );
      bundleSealRef.current?.setAttribute('opacity', clamp01((sealT - 0.45) * 2).toFixed(3));

      // ── PHASE 2 (s: 0.25 -> 0.50): Sealed bundle arcs into Review Box & docks ──
      const throwT = clamp01((s - 0.25) / 0.23);
      const bundleHandOff = s >= 0.7;
      if (bundleGroupRef.current) {
        if (bundleHandOff) {
          bundleGroupRef.current.setAttribute('opacity', '0');
        } else if (throwT <= 0.001) {
          const sx = 1 + bundleCatchBounce * 0.075;
          const sy = 1 - bundleCatchBounce * 0.075;
          bundleGroupRef.current.setAttribute('opacity', '1');
          bundleGroupRef.current.setAttribute(
            'transform',
            `translate(170, 336) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`
          );
        } else {
          const arcEase = easeInOutCubic(throwT);
          const bx = 170 + (465 - 170) * arcEase;
          const by = 336 + (192 - 336) * arcEase - Math.sin(throwT * Math.PI) * 142;
          const bRot = Math.sin(throwT * Math.PI) * 20;
          const bScale = 1 - 0.36 * arcEase;
          bundleGroupRef.current.setAttribute('opacity', '1');
          bundleGroupRef.current.setAttribute(
            'transform',
            `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${bRot.toFixed(1)}) scale(${bScale.toFixed(3)})`
          );
        }
      }
      if (bundleSpeedLinesRef.current) {
        const linesOp = throwT > 0.08 && throwT < 0.85 ? Math.sin(throwT * Math.PI) * 0.85 : 0;
        bundleSpeedLinesRef.current.setAttribute('opacity', linesOp.toFixed(3));
      }

      if (arc1Ref.current) {
        const arc1Len = 380;
        const arc1Draw = easeOutCubic(clamp01((s - 0.23) / 0.22));
        arc1Ref.current.style.strokeDashoffset = ((1 - arc1Draw) * arc1Len).toFixed(1);
      }

      // Review Box gentle spring catch around s = 0.46..0.54
      const boxCatch =
        s > 0.46 && s < 0.54 ? Math.sin(((s - 0.46) / 0.08) * Math.PI) * 6.5 : 0;
      reviewBoxRef.current?.setAttribute('transform', `translate(0, ${boxCatch.toFixed(1)})`);
      reviewChipsRef.current?.setAttribute('opacity', clamp01((s - 0.45) / 0.06).toFixed(3));

      // ── PHASE 3 (s: 0.49 -> 0.72): Pointer clicks Accept with smooth color/check blend ──
      const cursorMoveT = clamp01((s - 0.49) / 0.09);
      const clickT = clamp01((s - 0.58) / 0.065);
      const acceptColorT = easeInOutCubic(clamp01((s - 0.585) / 0.045));

      if (cursorRef.current) {
        if (s < 0.48 || s > 0.75) {
          cursorRef.current.setAttribute('opacity', '0');
        } else {
          const cEase = easeOutCubic(cursorMoveT);
          const cx = 594 + (515 - 594) * cEase;
          const cy = 346 + (273 - 346) * cEase;
          const pressScale = clickT > 0 && clickT < 1 ? 1 - Math.sin(clickT * Math.PI) * 0.2 : 1;
          const cFade = s > 0.7 ? clamp01(1 - (s - 0.7) / 0.05) : clamp01(cursorMoveT * 4);
          cursorRef.current.setAttribute('opacity', cFade.toFixed(3));
          cursorRef.current.setAttribute(
            'transform',
            `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${pressScale.toFixed(3)})`
          );
        }
      }

      if (acceptRippleRef.current) {
        if (clickT > 0.15 && clickT < 1) {
          const rt = easeOutCubic((clickT - 0.15) / 0.85);
          acceptRippleRef.current.setAttribute('r', (8 + rt * 36).toFixed(1));
          acceptRippleRef.current.setAttribute('opacity', ((1 - rt) * 0.72).toFixed(3));
        } else {
          acceptRippleRef.current.setAttribute('opacity', '0');
        }
      }

      if (acceptBtnBgRef.current && acceptBtnTextRef.current) {
        acceptBtnBgRef.current.setAttribute(
          'fill',
          lerpRgb([10, 10, 14], [101, 228, 94], acceptColorT)
        );
        acceptBtnTextRef.current.setAttribute(
          'fill',
          lerpRgb([255, 255, 255], [10, 10, 14], acceptColorT)
        );
        acceptBtnTextRef.current.textContent = acceptColorT >= 0.5 ? 'Accepted' : 'Accept';
      }

      if (reviewStatusBgRef.current && reviewStatusTextRef.current && reviewStatusDotRef.current) {
        reviewStatusBgRef.current.setAttribute(
          'fill',
          lerpRgb([254, 243, 199], [220, 252, 231], acceptColorT)
        );
        reviewStatusTextRef.current.setAttribute(
          'fill',
          lerpRgb([146, 64, 14], [22, 101, 52], acceptColorT)
        );
        reviewStatusDotRef.current.setAttribute(
          'fill',
          lerpRgb([217, 119, 6], [22, 163, 74], acceptColorT)
        );
        reviewStatusTextRef.current.textContent = acceptColorT >= 0.5 ? 'Unlocked' : 'Pending';
      }

      if (acceptCheckRef.current) {
        const checkT = easeOutCubic(clamp01((s - 0.595) / 0.085));
        acceptCheckRef.current.style.strokeDashoffset = ((1 - checkT) * 28).toFixed(1);
      }

      // ── PHASE 4 (s: 0.70 -> 1.00): Bundle pops open & files land in Computer ──
      if (arc2Ref.current) {
        const arc2Len = 380;
        const arc2Draw = easeOutCubic(clamp01((s - 0.68) / 0.16));
        arc2Ref.current.style.strokeDashoffset = ((1 - arc2Draw) * arc2Len).toFixed(1);
      }

      const openLaunchT = clamp01((s - 0.7) / 0.115);
      const popOpenT = clamp01((s - 0.785) / 0.085);
      if (openBundleRef.current) {
        if (s < 0.695) {
          openBundleRef.current.setAttribute('opacity', '0');
        } else {
          const ease = easeInOutCubic(openLaunchT);
          const obx = 465 + (735 - 465) * ease;
          const oby = 192 + (170 - 192) * ease - Math.sin(openLaunchT * Math.PI) * 66;
          const obScale = 0.65 + 0.29 * ease;
          openBundleRef.current.setAttribute('opacity', clamp01((s - 0.695) * 16).toFixed(3));
          openBundleRef.current.setAttribute(
            'transform',
            `translate(${obx.toFixed(1)}, ${oby.toFixed(1)}) scale(${obScale.toFixed(3)})`
          );
        }
      }

      const openFlapAngle = easeOutBack(popOpenT) * 68;
      openLeftFlapRef.current?.setAttribute(
        'transform',
        `rotate(${(-openFlapAngle).toFixed(1)} -48 -28)`
      );
      openRightFlapRef.current?.setAttribute(
        'transform',
        `rotate(${openFlapAngle.toFixed(1)} 48 -28)`
      );
      burstLinesRef.current?.setAttribute(
        'opacity',
        (popOpenT > 0.1 && popOpenT < 0.95 ? Math.sin(popOpenT * Math.PI) : 0).toFixed(3)
      );

      // 3 Refined Files fan cleanly out of open bundle and land on Computer's screen folder
      const landSpecs: Array<[number, number, number, number]> = [
        [0.82, 0.92, -34, -11], // PDF
        [0.85, 0.945, 0, 2], // IMG
        [0.88, 0.965, 34, 9], // NOTE
      ];
      let laptopHit = 0;
      for (let i = 0; i < landSpecs.length; i++) {
        const el = landFileRefs.current[i];
        if (!el) continue;
        const [lStart, lEnd, targetXOff, targetRot] = landSpecs[i];
        const lt = clamp01((s - lStart) / (lEnd - lStart));

        if (lt <= 0.001) {
          el.setAttribute('opacity', '0');
        } else {
          const ease = easeOutCubic(lt);
          const fx = 735 + targetXOff * ease;
          const fy = 170 + (342 - 170) * ease - Math.sin(lt * Math.PI) * 28;
          const fScale = 0.72 + 0.16 * ease;
          const rot = (1 - ease) * (i === 0 ? -18 : 16) + targetRot * ease;
          const fadeIn = clamp01(lt * 5);
          el.setAttribute('opacity', fadeIn.toFixed(3));
          el.setAttribute(
            'transform',
            `translate(${fx.toFixed(1)}, ${fy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${fScale.toFixed(3)})`
          );

          if (lt > 0.76 && lt < 0.98) {
            laptopHit = Math.max(laptopHit, Math.sin(((lt - 0.76) / 0.22) * Math.PI));
          }
        }
      }

      laptopGroupRef.current?.setAttribute(
        'transform',
        `translate(735, ${(384 + laptopHit * 5).toFixed(1)})`
      );
      const saveBarT = easeOutCubic(clamp01((s - 0.88) / 0.09));
      laptopProgressFillRef.current?.setAttribute('width', (saveBarT * 118).toFixed(1));
      const doneOp = clamp01((s - 0.94) / 0.055);
      laptopDoneBadgeRef.current?.setAttribute('opacity', doneOp.toFixed(3));
      laptopGlowRef.current?.setAttribute('opacity', (doneOp * 0.85).toFixed(3));

      if (ctaRef.current) {
        const ctaOp = easeOutCubic(clamp01((s - 0.925) / 0.07));
        ctaRef.current.style.opacity = ctaOp.toFixed(3);
        ctaRef.current.style.transform = `translate3d(0, ${((1 - ctaOp) * 14).toFixed(1)}px, 0)`;
        ctaRef.current.style.pointerEvents = ctaOp > 0.5 ? 'auto' : 'none';
      }
    };

    return registerScrollUpdater(updateFrame);
  }, [flowStartAt, getPortalState, portalStartAt, registerScrollUpdater]);

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 z-[38] bg-white text-[#0A0A0E] flex flex-col items-center justify-center overflow-hidden select-none"
      style={{ visibility: 'hidden', opacity: 0, clipPath: 'circle(0px at 50% 50%)' }}
    >
      {/* Subtle architectural dot backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(#D4D4D8 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div
        ref={contentRef}
        className="relative z-10 w-full max-w-5xl mx-auto px-3 sm:px-8 pt-14 pb-6 flex flex-col items-center will-change-transform"
      >
        {/* Step Indicator Header */}
        <div className="mb-3 sm:mb-5 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50/90 px-3.5 py-1 text-[11px] sm:text-xs font-medium text-zinc-800 shadow-2xs">
            <span ref={stepNumRef} className="font-mono font-bold text-[#0A0A0E]">
              01
            </span>
            <span className="text-zinc-300">·</span>
            <span ref={stepTitleRef}>Files drop into a sealed bundle</span>
          </div>

          <div className="flex items-center gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                ref={(el) => {
                  dotRefs.current[idx] = el;
                }}
                className="h-1.5 rounded-full transition-all duration-200"
                style={{
                  width: idx === 0 ? '24px' : '6px',
                  backgroundColor: idx === 0 ? '#0A0A0E' : '#D4D4D8',
                }}
              />
            ))}
          </div>
        </div>

        {/* Controlled-Scroll SVG Motion Canvas */}
        <svg
          viewBox="35 52 850 442"
          className="w-full max-w-[900px] h-auto overflow-visible"
          role="img"
          aria-label="OffDrop workflow: pack files into bundle, throw into review box, accept drop, and deliver to computer"
        >
          <defs>
            <clipPath id={bundleMouthClipId}>
              <rect x="-120" y="-270" width="240" height="250" />
            </clipPath>
            <linearGradient id={skyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EEF2FF" />
              <stop offset="100%" stopColor="#DCFCE7" />
            </linearGradient>
            <linearGradient id={noteGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D9FFC8" />
              <stop offset="100%" stopColor="#9DF67B" />
            </linearGradient>
            <linearGradient id={screenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F1F5F9" />
            </linearGradient>
            <linearGradient id={progressGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8592FF" />
              <stop offset="100%" stopColor="#65E45E" />
            </linearGradient>
            <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#65E45E" stopOpacity="0.32" />
              <stop offset="65%" stopColor="#8592FF" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Trajectory Arc 1: Bundle -> Review Box */}
          <path
            ref={arc1Ref}
            d="M 185 280 Q 305 108 425 190"
            fill="none"
            stroke="#8592FF"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Subtle Trajectory Arc 2: Review Box -> Open Bundle -> Computer */}
          <path
            ref={arc2Ref}
            d="M 520 190 Q 635 106 735 170"
            fill="none"
            stroke="#65E45E"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* ── STATION 2 & 3: REFINED CONSENT REVIEW BOX ── */}
          <g ref={reviewBoxRef}>
            {/* Offset solid ink shadow */}
            <rect x="350" y="102" width="242" height="212" rx="18" fill="#0A0A0E" />
            {/* Main card */}
            <rect
              x="344"
              y="96"
              width="242"
              height="212"
              rx="18"
              fill="#FFFFFF"
              stroke="#0A0A0E"
              strokeWidth="2.5"
            />
            {/* Header divider */}
            <line x1="344" y1="138" x2="586" y2="138" stroke="#E4E4E7" strokeWidth="1.5" />

            {/* Shield-Lock mark + Header title */}
            <g transform="translate(362, 117)">
              <path
                d="M 0 -8 L 7 -5 V 1 C 7 5 3.8 8 0 9.5 C -3.8 8 -7 5 -7 1 V -5 Z"
                fill="#0A0A0E"
              />
              <path
                d="M -2.5 0.5 L -0.5 2.5 L 3 -1.5"
                fill="none"
                stroke="#AAFA89"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <text
              x="377"
              y="121"
              fill="#0A0A0E"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.06em"
            >
              CONSENT GATE
            </text>

            {/* Status badge with indicator dot */}
            <rect
              ref={reviewStatusBgRef}
              x="496"
              y="106"
              width="76"
              height="22"
              rx="11"
              fill="#FEF3C7"
            />
            <circle ref={reviewStatusDotRef} cx="508" cy="117" r="3" fill="#D97706" />
            <text
              ref={reviewStatusTextRef}
              x="540"
              y="120.5"
              textAnchor="middle"
              fill="#92400E"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Pending
            </text>

            {/* Bundle landing slot with corner brackets */}
            <rect
              x="364"
              y="150"
              width="202"
              height="94"
              rx="12"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="1.6"
              strokeDasharray="5 4"
            />
            <path d="M 372 166 V 158 H 380 M 558 166 V 158 H 550 M 372 228 V 236 H 380 M 558 228 V 236 H 550" fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />

            {/* File count chips revealed once bundle arrives */}
            <g ref={reviewChipsRef} opacity="0">
              <rect x="376" y="216" width="38" height="16" rx="4" fill="#EEF2FF" stroke="#8592FF" strokeWidth="1" />
              <text x="395" y="227" textAnchor="middle" fill="#4338CA" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">PDF</text>
              <rect x="420" y="216" width="38" height="16" rx="4" fill="#ECFDF5" stroke="#65E45E" strokeWidth="1" />
              <text x="439" y="227" textAnchor="middle" fill="#15803D" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">IMG</text>
              <rect x="464" y="216" width="42" height="16" rx="4" fill="#F4F4F5" stroke="#A1A1AA" strokeWidth="1" />
              <text x="485" y="227" textAnchor="middle" fill="#27272A" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">NOTE</text>
            </g>

            {/* Decline button */}
            <rect
              x="364"
              y="258"
              width="86"
              height="34"
              rx="8"
              fill="#FFFFFF"
              stroke="#D4D4D8"
              strokeWidth="1.7"
            />
            <text
              x="407"
              y="279"
              textAnchor="middle"
              fill="#52525B"
              fontSize="11.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Decline
            </text>

            {/* Accept button + expanding ring + animated checkmark */}
            <circle
              ref={acceptRippleRef}
              cx="514"
              cy="275"
              r="8"
              fill="none"
              stroke="#65E45E"
              strokeWidth="2.5"
              opacity="0"
            />
            <rect
              ref={acceptBtnBgRef}
              x="460"
              y="258"
              width="106"
              height="34"
              rx="8"
              fill="#0A0A0E"
            />
            <text
              ref={acceptBtnTextRef}
              x="505"
              y="279"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Accept
            </text>
            <path
              ref={acceptCheckRef}
              d="M 541 275 L 546 280 L 555 270"
              fill="none"
              stroke="#0A0A0E"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="28"
              strokeDashoffset="28"
            />
          </g>

          {/* ── STATION 1: REFINED BUNDLE PARCEL + DROPPING FILES ── */}
          <g ref={bundleGroupRef} transform="translate(170, 336)">
            <g ref={bundleSpeedLinesRef} opacity="0">
              <line x1="-80" y1="-10" x2="-112" y2="5" stroke="#8592FF" strokeWidth="2.6" strokeLinecap="round" />
              <line x1="-74" y1="14" x2="-114" y2="30" stroke="#65E45E" strokeWidth="2.6" strokeLinecap="round" />
            </g>

            {/* Inner dark cavity of parcel */}
            <rect
              x="-48"
              y="-38"
              width="96"
              height="70"
              rx="12"
              fill="#E4E4E7"
              stroke="#0A0A0E"
              strokeWidth="2.4"
            />

            {/* 3 Refined Files dropping into bundle mouth */}
            <g clipPath={`url(#${bundleMouthClipId})`}>
              {/* Refined PDF with folded corner & structured rows */}
              <g ref={(el) => { dropFileRefs.current[0] = el; }} opacity="0">
                <path
                  d="M -24 -36 H 10 L 22 -24 V 22 A 5 5 0 0 1 17 27 H -19 A 5 5 0 0 1 -24 22 Z"
                  fill="#FFFFFF"
                  stroke="#0A0A0E"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M 10 -36 V -24 H 22 Z" fill="#E0E7FF" stroke="#0A0A0E" strokeWidth="1.8" strokeLinejoin="round" />
                <rect x="-17" y="-27" width="22" height="10" rx="3" fill="#5867F2" />
                <text x="-6" y="-19.5" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">PDF</text>
                <line x1="-17" y1="-8" x2="14" y2="-8" stroke="#0A0A0E" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="-17" y1="0" x2="12" y2="0" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                <line x1="-17" y1="8" x2="5" y2="8" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Refined Image Card with gradient sky, sun & crisp twin peaks */}
              <g ref={(el) => { dropFileRefs.current[1] = el; }} opacity="0">
                <rect x="-25" y="-34" width="50" height="54" rx="7" fill="#FFFFFF" stroke="#0A0A0E" strokeWidth="2.2" />
                <rect x="-19" y="-28" width="38" height="29" rx="4" fill={`url(#${skyGradId})`} stroke="#0A0A0E" strokeWidth="1.5" />
                <circle cx="9" cy="-19" r="4.5" fill="#65E45E" />
                <path d="M -18 0 L -7 -13 L 2 -4 L 10 -10 L 18 0 Z" fill="#0A0A0E" />
                <rect x="-19" y="6" width="20" height="6" rx="2.5" fill="#E4E4E7" />
                <circle cx="15" cy="9" r="3" fill="#8592FF" />
              </g>

              {/* Refined Note Card with top binder dots & checklist */}
              <g ref={(el) => { dropFileRefs.current[2] = el; }} opacity="0">
                <rect x="-22" y="-33" width="46" height="53" rx="7" fill={`url(#${noteGradId})`} stroke="#0A0A0E" strokeWidth="2.2" />
                <circle cx="-11" cy="-24" r="2" fill="#0A0A0E" />
                <circle cx="1" cy="-24" r="2" fill="#0A0A0E" />
                <circle cx="13" cy="-24" r="2" fill="#0A0A0E" />
                <rect x="-14" y="-14" width="6" height="6" rx="1.5" fill="#0A0A0E" />
                <line x1="-4" y1="-11" x2="15" y2="-11" stroke="#0A0A0E" strokeWidth="2" strokeLinecap="round" />
                <rect x="-14" y="-2" width="6" height="6" rx="1.5" fill="none" stroke="#0A0A0E" strokeWidth="1.5" />
                <line x1="-4" y1="1" x2="13" y2="1" stroke="#0A0A0E" strokeWidth="2" strokeLinecap="round" />
                <line x1="-14" y1="11" x2="7" y2="11" stroke="#0A0A0E" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>

            {/* Front parcel body + offset shadow */}
            <rect x="-43" y="-20" width="96" height="68" rx="12" fill="#0A0A0E" />
            <rect
              x="-48"
              y="-28"
              width="96"
              height="68"
              rx="12"
              fill="#FFFFFF"
              stroke="#0A0A0E"
              strokeWidth="2.5"
            />
            {/* Subtle architectural side seam lines */}
            <line x1="-38" y1="-16" x2="-38" y2="28" stroke="#E4E4E7" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="38" y1="-16" x2="38" y2="28" stroke="#E4E4E7" strokeWidth="1.8" strokeLinecap="round" />

            {/* Dual interlocking flaps */}
            <path
              ref={bundleLeftFlapRef}
              d="M -48 -28 L -1 -28 L -7 -10 L -48 -10 Z"
              fill="#EEF2FF"
              stroke="#0A0A0E"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              ref={bundleRightFlapRef}
              d="M 48 -28 L 1 -28 L 7 -10 L 48 -10 Z"
              fill="#DCFCE7"
              stroke="#0A0A0E"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />

            {/* Sealed OffDrop badge */}
            <g ref={bundleSealRef} opacity="0">
              <rect x="-29" y="-2" width="58" height="22" rx="6" fill="#0A0A0E" />
              <circle cx="-18" cy="9" r="3" fill="#65E45E" />
              <text
                x="5"
                y="12.5"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                BUNDLE
              </text>
            </g>
          </g>

          {/* ── STATION 4: REFINED RECIPIENT STUDIO LAPTOP ── */}
          <g ref={laptopGroupRef} transform="translate(735, 384)">
            {/* Ambient mint/blue completion aura */}
            <ellipse
              ref={laptopGlowRef}
              cx="0"
              cy="-40"
              rx="145"
              ry="96"
              fill={`url(#${glowGradId})`}
              opacity="0"
            />

            {/* Laptop display shadow & sculpted lid */}
            <rect x="-98" y="-102" width="196" height="128" rx="13" fill="#0A0A0E" />
            <rect
              x="-102"
              y="-106"
              width="196"
              height="128"
              rx="13"
              fill="#18181B"
              stroke="#0A0A0E"
              strokeWidth="2.5"
            />
            {/* Webcam lens */}
            <circle cx="-4" cy="-98" r="2.2" fill="#52525B" />
            {/* Inner bright studio display */}
            <rect x="-92" y="-92" width="176" height="106" rx="7" fill={`url(#${screenGradId})`} />

            {/* Subtle OS window bar */}
            <circle cx="-81" cy="-83" r="2.2" fill="#EF4444" opacity="0.7" />
            <circle cx="-73" cy="-83" r="2.2" fill="#F59E0B" opacity="0.7" />
            <circle cx="-65" cy="-83" r="2.2" fill="#10B981" opacity="0.7" />
            <line x1="-92" y1="-76" x2="84" y2="-76" stroke="#E2E8F0" strokeWidth="1" />

            {/* Refined 2-layer Destination Folder inside monitor */}
            <path
              d="M -56 -66 H -19 L -11 -58 H 48 A 7 7 0 0 1 55 -51 V -16 A 7 7 0 0 1 48 -9 H -56 A 7 7 0 0 1 -63 -16 V -59 A 7 7 0 0 1 -56 -66 Z"
              fill="#CBD5E1"
              stroke="#0A0A0E"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <rect
              x="-63"
              y="-54"
              width="118"
              height="45"
              rx="6"
              fill="#FFFFFF"
              stroke="#0A0A0E"
              strokeWidth="1.9"
            />

            {/* Gradient transfer bar */}
            <rect x="-63" y="-1" width="118" height="6" rx="3" fill="#E2E8F0" />
            <rect
              ref={laptopProgressFillRef}
              x="-63"
              y="-1"
              width="0"
              height="6"
              rx="3"
              fill={`url(#${progressGradId})`}
            />

            {/* Completion confirmation badge */}
            <g ref={laptopDoneBadgeRef} opacity="0">
              <rect x="-50" y="-89" width="96" height="18" rx="9" fill="#0A0A0E" />
              <circle cx="-39" cy="-80" r="3" fill="#65E45E" />
              <text
                x="4"
                y="-77"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="8.2"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                SAVED ✓
              </text>
            </g>

            {/* Laptop deck & trackpad notch */}
            <path
              d="M -118 24 H 110 L 122 39 A 6 6 0 0 1 116 45 H -124 A 6 6 0 0 1 -130 39 Z"
              fill="#0A0A0E"
            />
            <rect x="-26" y="27" width="44" height="4.5" rx="2.2" fill="#52525B" />
          </g>

          {/* ── STATION 4: OPENING BUNDLE & LANDING FILES INTO COMPUTER ── */}
          <g ref={openBundleRef} transform="translate(735, 170)" opacity="0">
            <g ref={burstLinesRef} opacity="0">
              <line x1="-58" y1="-48" x2="-74" y2="-62" stroke="#65E45E" strokeWidth="2.6" strokeLinecap="round" />
              <line x1="0" y1="-58" x2="0" y2="-78" stroke="#8592FF" strokeWidth="2.6" strokeLinecap="round" />
              <line x1="58" y1="-48" x2="74" y2="-62" stroke="#65E45E" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="-42" cy="-64" r="3" fill="#8592FF" />
              <circle cx="44" cy="-64" r="3" fill="#65E45E" />
            </g>

            <rect x="-43" y="-20" width="96" height="64" rx="12" fill="#0A0A0E" />
            <rect
              x="-48"
              y="-28"
              width="96"
              height="64"
              rx="12"
              fill="#FFFFFF"
              stroke="#0A0A0E"
              strokeWidth="2.5"
            />
            <path
              ref={openLeftFlapRef}
              d="M -48 -28 L -1 -28 L -7 -10 L -48 -10 Z"
              fill="#EEF2FF"
              stroke="#0A0A0E"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              ref={openRightFlapRef}
              d="M 48 -28 L 1 -28 L 7 -10 L 48 -10 Z"
              fill="#DCFCE7"
              stroke="#0A0A0E"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>

          {/* Refined Files fanning down into Computer monitor folder */}
          <g>
            {/* PDF arriving */}
            <g ref={(el) => { landFileRefs.current[0] = el; }} opacity="0">
              <path
                d="M -18 -24 H 8 L 18 -14 V 18 A 4 4 0 0 1 14 22 H -14 A 4 4 0 0 1 -18 18 Z"
                fill="#FFFFFF"
                stroke="#0A0A0E"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M 8 -24 V -14 H 18 Z" fill="#E0E7FF" stroke="#0A0A0E" strokeWidth="1.5" strokeLinejoin="round" />
              <rect x="-12" y="-16" width="17" height="7" rx="2" fill="#5867F2" />
              <line x1="-12" y1="-2" x2="10" y2="-2" stroke="#0A0A0E" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="-12" y1="6" x2="6" y2="6" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* IMG arriving */}
            <g ref={(el) => { landFileRefs.current[1] = el; }} opacity="0">
              <rect x="-19" y="-22" width="38" height="42" rx="5" fill="#FFFFFF" stroke="#0A0A0E" strokeWidth="2" />
              <rect x="-14" y="-17" width="28" height="22" rx="3" fill={`url(#${skyGradId})`} stroke="#0A0A0E" strokeWidth="1.4" />
              <circle cx="7" cy="-10" r="3.2" fill="#65E45E" />
              <path d="M -13 4 L -4 -6 L 3 1 L 9 -4 L 13 4 Z" fill="#0A0A0E" />
              <rect x="-14" y="9" width="16" height="4.5" rx="2" fill="#E4E4E7" />
            </g>

            {/* NOTE arriving */}
            <g ref={(el) => { landFileRefs.current[2] = el; }} opacity="0">
              <rect x="-17" y="-22" width="35" height="42" rx="5" fill={`url(#${noteGradId})`} stroke="#0A0A0E" strokeWidth="2" />
              <circle cx="-8" cy="-14" r="1.6" fill="#0A0A0E" />
              <circle cx="1" cy="-14" r="1.6" fill="#0A0A0E" />
              <circle cx="10" cy="-14" r="1.6" fill="#0A0A0E" />
              <line x1="-10" y1="-4" x2="11" y2="-4" stroke="#0A0A0E" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="-10" y1="4" x2="9" y2="4" stroke="#0A0A0E" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="-10" y1="12" x2="3" y2="12" stroke="#0A0A0E" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </g>

          {/* ── REFINED POINTER CURSOR ── */}
          <g ref={cursorRef} opacity="0" transform="translate(594, 346)">
            <path
              d="M 2 3 L 2 25 L 8 19 L 14 29 L 18 27 L 12 17 L 20 16 Z"
              fill="#0A0A0E"
              opacity="0.25"
            />
            <path
              d="M 0 0 L 0 22 L 6 16 L 12 26 L 16 24 L 10 14 L 18 13 Z"
              fill="#FFFFFF"
              stroke="#0A0A0E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {/* Final CTA after files land in the computer */}
        <div
          ref={ctaRef}
          className="mt-2 sm:mt-4 flex items-center justify-center"
          style={{ opacity: 0, pointerEvents: 'none' }}
        >
          <button
            type="button"
            onClick={onOpenSignUp}
            className="group inline-flex items-center gap-2 rounded-[3px] bg-[#0A0A0E] hover:bg-zinc-800 active:scale-[0.985] text-white text-xs sm:text-sm font-medium px-5 sm:px-6 py-2.5 sm:py-3 shadow-sm transition cursor-pointer"
          >
            <span>Start your first drop</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
