import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

export interface PuddleLobe {
  freq: number;
  amp: number;
  phase: number;
}

export interface PuddleShapeConfig {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotationDeg?: number;
  lobes?: PuddleLobe[];
  shadowOffset?: { x: number; y: number };
}

interface ActiveRipple {
  x: number;
  y: number;
  age: number;
  duration: number;
  maxRadius: number;
  strength: number;
}

const VERTEX_COUNT = 22;
const MAX_RIPPLES = 4;

/** Compute static base vertices for an organic liquid puddle silhouette. */
function computeBasePoints(shape: PuddleShapeConfig): Array<{ x: number; y: number; cos: number; sin: number }> {
  const rot = ((shape.rotationDeg ?? 0) * Math.PI) / 180;
  const cosRot = Math.cos(rot);
  const sinRot = Math.sin(rot);
  const lobes = shape.lobes ?? [];

  const points: Array<{ x: number; y: number; cos: number; sin: number }> = [];
  for (let i = 0; i < VERTEX_COUNT; i++) {
    const theta = (i / VERTEX_COUNT) * Math.PI * 2;
    let mod = 1;
    for (const lobe of lobes) {
      mod += lobe.amp * Math.cos(lobe.freq * theta + lobe.phase);
    }

    const lx = shape.rx * mod * Math.cos(theta);
    const ly = shape.ry * mod * Math.sin(theta);

    const x = shape.cx + lx * cosRot - ly * sinRot;
    const y = shape.cy + lx * sinRot + ly * cosRot;

    const dx = x - shape.cx;
    const dy = y - shape.cy;
    const len = Math.hypot(dx, dy) || 1;
    points.push({ x, y, cos: dx / len, sin: dy / len });
  }
  return points;
}

/** Convert closed point ring into a C1-continuous Catmull-Rom cubic Bezier SVG path. */
function buildClosedSmoothPath(
  base: Array<{ x: number; y: number; cos: number; sin: number }>,
  displacements: Float32Array | null,
  shiftX: number,
  shiftY: number
): string {
  const n = base.length;
  const pts = new Array<{ x: number; y: number }>(n);

  for (let i = 0; i < n; i++) {
    const b = base[i];
    const u = displacements ? displacements[i] : 0;
    pts[i] = {
      x: b.x + b.cos * u + shiftX,
      y: b.y + b.sin * u + shiftY,
    };
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return `${d} Z`;
}

function normalizeAngleDelta(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function getLocalSvgCoords(
  svgEl: SVGSVGElement,
  groupEl: SVGGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const ctm = groupEl.getScreenCTM();
  if (ctm) {
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  }

  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox.baseVal;
  if (!rect.width || !rect.height || !vb.width || !vb.height) {
    return { x: 0, y: 0 };
  }
  return {
    x: vb.x + ((clientX - rect.left) / rect.width) * vb.width,
    y: vb.y + ((clientY - rect.top) / rect.height) * vb.height,
  };
}

export interface InteractivePuddleProps {
  shape: PuddleShapeConfig;
  tone: 'mint' | 'blue';
  gradId: string;
  grainFilterId?: string;
  strokeWidth?: number;
  idleClassName?: string;
  /** Optional children rendered inside the puddle's live wobble clipPath (e.g. letter intersections). */
  clippedOverlay?: ReactNode;
  /** Optional decorative notch drawn inside the clipped puddle above ripples. */
  accentOverlay?: ReactNode;
}

/**
 * Cel-shaded liquid puddle that responds to cursor hover, gliding, and taps
 * with spring-coupled perimeter surface waves, viscous slosh, and concentric ripples.
 */
export function InteractivePuddle({
  shape,
  tone,
  gradId,
  grainFilterId,
  strokeWidth = 2.1,
  idleClassName = '',
  clippedOverlay,
  accentOverlay,
}: InteractivePuddleProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `${uid}-puddle-clip`;

  const basePoints = useMemo(() => computeBasePoints(shape), [shape]);
  const initialPath = useMemo(
    () => buildClosedSmoothPath(basePoints, null, 0, 0),
    [basePoints]
  );

  const shadowOffset = shape.shadowOffset ?? { x: -4, y: 6 };
  const maxDim = Math.max(shape.rx, shape.ry);
  const rippleMaxR = maxDim * 1.45;

  const groupRef = useRef<SVGGElement | null>(null);
  const shadowRef = useRef<SVGPathElement | null>(null);
  const fillRef = useRef<SVGPathElement | null>(null);
  const clipRef = useRef<SVGPathElement | null>(null);
  const sheenRef = useRef<SVGPathElement | null>(null);
  const rippleOuterRefs = useRef<Array<SVGCircleElement | null>>([]);
  const rippleInnerRefs = useRef<Array<SVGCircleElement | null>>([]);

  // Simulation state stored in refs for zero-rerender 60fps updates
  const uRef = useRef(new Float32Array(VERTEX_COUNT));
  const vRef = useRef(new Float32Array(VERTEX_COUNT));
  const sloshRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const ripplesRef = useRef<ActiveRipple[]>([]);
  const lastPointerRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);

  const reducedMotion = useCallback(() => {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
  }, []);

  const syncDom = useCallback(() => {
    const slosh = sloshRef.current;
    const d = buildClosedSmoothPath(basePoints, uRef.current, slosh.x, slosh.y);

    shadowRef.current?.setAttribute('d', d);
    fillRef.current?.setAttribute('d', d);
    clipRef.current?.setAttribute('d', d);
    sheenRef.current?.setAttribute(
      'transform',
      `translate(${(slosh.x * 1.15).toFixed(2)}, ${(slosh.y * 1.15).toFixed(2)})`
    );

    const ripples = ripplesRef.current;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const outerEl = rippleOuterRefs.current[i];
      const innerEl = rippleInnerRefs.current[i];
      const r = ripples[i];
      if (!r) {
        outerEl?.setAttribute('opacity', '0');
        innerEl?.setAttribute('opacity', '0');
        continue;
      }

      const progress = Math.min(1, r.age / r.duration);
      const eased = 1 - Math.pow(1 - progress, 2.4);
      const radius = 3 + r.maxRadius * eased;
      const alpha = (1 - progress) * (1 - progress) * r.strength;

      if (outerEl) {
        outerEl.setAttribute('cx', r.x.toFixed(1));
        outerEl.setAttribute('cy', r.y.toFixed(1));
        outerEl.setAttribute('r', radius.toFixed(1));
        outerEl.setAttribute('opacity', (alpha * 0.85).toFixed(3));
        outerEl.setAttribute('stroke-width', (2.3 - 1.5 * progress).toFixed(2));
      }
      if (innerEl) {
        const innerR = Math.max(0.5, radius * 0.58);
        innerEl.setAttribute('cx', r.x.toFixed(1));
        innerEl.setAttribute('cy', r.y.toFixed(1));
        innerEl.setAttribute('r', innerR.toFixed(1));
        innerEl.setAttribute('opacity', (alpha * 0.52).toFixed(3));
        innerEl.setAttribute('stroke-width', (1.6 - 1.0 * progress).toFixed(2));
      }
    }
  }, [basePoints]);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null || reducedMotion()) return;
    lastTickRef.current = performance.now();

    const step = (now: number) => {
      const rawDt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      const dt = Math.min(0.032, Math.max(0.001, rawDt));

      const u = uRef.current;
      const v = vRef.current;
      const slosh = sloshRef.current;

      // Perimeter surface-wave spring chain
      const nextV = new Float32Array(VERTEX_COUNT);
      const damping = Math.exp(-4.0 * dt);
      let maxEnergy = 0;

      for (let i = 0; i < VERTEX_COUNT; i++) {
        const prev = u[(i - 1 + VERTEX_COUNT) % VERTEX_COUNT];
        const next = u[(i + 1) % VERTEX_COUNT];
        const accel = -135 * u[i] + 280 * (prev + next - 2 * u[i]);
        const vel = (v[i] + accel * dt) * damping;
        nextV[i] = vel;
      }

      for (let i = 0; i < VERTEX_COUNT; i++) {
        v[i] = nextV[i];
        u[i] += v[i] * dt;
        maxEnergy = Math.max(maxEnergy, Math.abs(u[i]), Math.abs(v[i]) * 0.08);
      }

      // Viscous global slosh spring
      const sloshDamp = Math.exp(-5.2 * dt);
      slosh.vx = (slosh.vx - 110 * slosh.x * dt) * sloshDamp;
      slosh.vy = (slosh.vy - 110 * slosh.y * dt) * sloshDamp;
      slosh.x += slosh.vx * dt;
      slosh.y += slosh.vy * dt;
      maxEnergy = Math.max(
        maxEnergy,
        Math.abs(slosh.x),
        Math.abs(slosh.y),
        Math.abs(slosh.vx) * 0.05,
        Math.abs(slosh.vy) * 0.05
      );

      // Advance active water ripples
      const active: ActiveRipple[] = [];
      for (const r of ripplesRef.current) {
        const age = r.age + dt;
        if (age < r.duration) {
          active.push({ ...r, age });
        }
      }
      ripplesRef.current = active;

      syncDom();

      if (maxEnergy > 0.025 || active.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        // Settle cleanly back to base contour
        u.fill(0);
        v.fill(0);
        slosh.x = 0;
        slosh.y = 0;
        slosh.vx = 0;
        slosh.vy = 0;
        syncDom();
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [reducedMotion, syncDom]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const spawnRipple = useCallback(
    (x: number, y: number, strength = 0.85, duration = 0.82) => {
      const next = ripplesRef.current.slice(-(MAX_RIPPLES - 1));
      next.push({
        x,
        y,
        age: 0,
        duration,
        maxRadius: rippleMaxR,
        strength,
      });
      ripplesRef.current = next;
    },
    [rippleMaxR]
  );

  const applyTouchImpulse = useCallback(
    (x: number, y: number, intensity: number, dirX = 0, dirY = 0) => {
      const angle = Math.atan2(y - shape.cy, x - shape.cx);
      const v = vRef.current;
      const scale = Math.max(0.55, maxDim / 48);

      for (let i = 0; i < VERTEX_COUNT; i++) {
        const theta = (i / VERTEX_COUNT) * Math.PI * 2;
        const dTheta = Math.abs(normalizeAngleDelta(theta, angle));
        // Localized inward dimple at finger contact + flanking meniscus crest
        const dip = -Math.exp(-(dTheta * dTheta) / 0.28);
        const crest = 0.68 * Math.exp(-Math.pow(dTheta - 0.88, 2) / 0.24);
        const oppositeEcho = 0.28 * Math.exp(-Math.pow(Math.PI - dTheta, 2) / 0.45);
        v[i] += (dip + crest + oppositeEcho) * intensity * scale;
      }

      // Gentle viscous slosh away from the cursor push
      const slosh = sloshRef.current;
      const pushX = dirX !== 0 || dirY !== 0 ? dirX : shape.cx - x;
      const pushY = dirX !== 0 || dirY !== 0 ? dirY : shape.cy - y;
      const len = Math.hypot(pushX, pushY) || 1;
      slosh.vx += (pushX / len) * intensity * 0.28;
      slosh.vy += (pushY / len) * intensity * 0.28;
    },
    [maxDim, shape.cx, shape.cy]
  );

  const handlePointerEnter = (e: ReactPointerEvent<SVGGElement>) => {
    const group = groupRef.current;
    const svg = group?.ownerSVGElement;
    if (!group || !svg || reducedMotion()) return;
    const pt = getLocalSvgCoords(svg, group, e.clientX, e.clientY);
    lastPointerRef.current = { x: pt.x, y: pt.y, time: performance.now() };
    applyTouchImpulse(pt.x, pt.y, 130);
    spawnRipple(pt.x, pt.y, 0.9, 0.85);
    startLoop();
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGGElement>) => {
    const group = groupRef.current;
    const svg = group?.ownerSVGElement;
    if (!group || !svg || reducedMotion()) return;
    const pt = getLocalSvgCoords(svg, group, e.clientX, e.clientY);
    const now = performance.now();
    const prev = lastPointerRef.current;

    if (prev) {
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.8) return;

      const impulse = Math.min(85, dist * 4.4);
      applyTouchImpulse(pt.x, pt.y, impulse, dx, dy);

      if (now - prev.time > 105 && dist > 6) {
        spawnRipple(pt.x, pt.y, 0.65, 0.72);
        lastPointerRef.current = { x: pt.x, y: pt.y, time: now };
      } else {
        lastPointerRef.current = { x: pt.x, y: pt.y, time: prev.time };
      }
      startLoop();
    } else {
      lastPointerRef.current = { x: pt.x, y: pt.y, time: now };
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    const group = groupRef.current;
    const svg = group?.ownerSVGElement;
    if (!group || !svg || reducedMotion()) return;
    const pt = getLocalSvgCoords(svg, group, e.clientX, e.clientY);
    lastPointerRef.current = { x: pt.x, y: pt.y, time: performance.now() };
    applyTouchImpulse(pt.x, pt.y, 185);
    spawnRipple(pt.x, pt.y, 1, 0.95);
    startLoop();
  };

  const handlePointerLeave = (e: ReactPointerEvent<SVGGElement>) => {
    const group = groupRef.current;
    const svg = group?.ownerSVGElement;
    if (group && svg && !reducedMotion()) {
      const pt = getLocalSvgCoords(svg, group, e.clientX, e.clientY);
      // Gentle surface-tension snapback ripple as the cursor lifts off the puddle
      applyTouchImpulse(pt.x, pt.y, 55);
      startLoop();
    }
    lastPointerRef.current = null;
  };

  // Specular arc near the upper-right highlight of the puddle
  const sheenD = useMemo(() => {
    const sx = shape.cx + shape.rx * 0.25;
    const sy = shape.cy - shape.ry * 0.56;
    const ex = shape.cx + shape.rx * 0.62;
    const ey = shape.cy - shape.ry * 0.16;
    const cx1 = shape.cx + shape.rx * 0.48;
    const cy1 = shape.cy - shape.ry * 0.52;
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx1.toFixed(1)} ${cy1.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }, [shape.cx, shape.cy, shape.rx, shape.ry]);

  const rippleStrokeOuter = tone === 'mint' ? '#FFFFFF' : '#EEF2FF';
  const rippleStrokeInner = tone === 'mint' ? '#2A7A26' : '#1E256E';

  return (
    <g
      ref={groupRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      className={`${idleClassName} pointer-events-auto cursor-pointer touch-manipulation`}
    >
      <defs>
        <clipPath id={clipId}>
          <path ref={clipRef} d={initialPath} />
        </clipPath>
      </defs>

      {/* Offset cel-ink shadow moving in exact lockstep with the puddle */}
      <path
        ref={shadowRef}
        d={initialPath}
        transform={`translate(${shadowOffset.x}, ${shadowOffset.y})`}
        fill="#0A0A0E"
      />

      {/* Main liquid gradient fill with optional stipple grain */}
      <g filter={grainFilterId ? `url(#${grainFilterId})` : undefined}>
        <path
          ref={fillRef}
          d={initialPath}
          fill={`url(#${gradId})`}
          stroke="#0A0A0E"
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </g>

      {/* Clipped interior: wordmark intersections + expanding concentric water ripples */}
      <g clipPath={`url(#${clipId})`} className="pointer-events-none">
        {clippedOverlay}
        {accentOverlay}
        {Array.from({ length: MAX_RIPPLES }, (_, i) => (
          <g key={i}>
            <circle
              ref={(el) => {
                rippleOuterRefs.current[i] = el;
              }}
              cx={shape.cx}
              cy={shape.cy}
              r={0}
              fill="none"
              stroke={rippleStrokeOuter}
              opacity={0}
            />
            <circle
              ref={(el) => {
                rippleInnerRefs.current[i] = el;
              }}
              cx={shape.cx}
              cy={shape.cy}
              r={0}
              fill="none"
              stroke={rippleStrokeInner}
              opacity={0}
            />
          </g>
        ))}
      </g>

      {/* Wet specular highlight sheen */}
      <path
        ref={sheenRef}
        d={sheenD}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={Math.max(2.2, maxDim * 0.068)}
        strokeLinecap="round"
        strokeOpacity="0.68"
        className="pointer-events-none"
      />
    </g>
  );
}
