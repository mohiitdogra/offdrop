import { useEffect, useRef, useState } from 'react';

/**
 * Interactive background dot mesh (no connecting lines).
 * The mesh stays hidden until hovered; a smooth cursor lamp exposes nearby dots
 * while the grid gently drifts to follow cursor movement.
 */
export function InteractiveDotMesh() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frameId = 0;
    let hasCoords = false;

    let targetLampX = -999;
    let targetLampY = -999;
    let currentLampX = -999;
    let currentLampY = -999;

    let targetMeshX = 0;
    let targetMeshY = 0;
    let currentMeshX = 0;
    let currentMeshY = 0;

    const tick = () => {
      frameId = 0;
      const el = containerRef.current;
      if (!el) return;

      if (reducedMotion || !hasCoords) {
        currentLampX = targetLampX;
        currentLampY = targetLampY;
        currentMeshX = 0;
        currentMeshY = 0;
      } else {
        currentLampX += (targetLampX - currentLampX) * 0.24;
        currentLampY += (targetLampY - currentLampY) * 0.24;
        currentMeshX += (targetMeshX - currentMeshX) * 0.1;
        currentMeshY += (targetMeshY - currentMeshY) * 0.1;
      }

      el.style.setProperty('--lamp-x', `${currentLampX.toFixed(1)}px`);
      el.style.setProperty('--lamp-y', `${currentLampY.toFixed(1)}px`);
      el.style.setProperty('--mesh-x', `${currentMeshX.toFixed(2)}px`);
      el.style.setProperty('--mesh-y', `${currentMeshY.toFixed(2)}px`);

      const settled =
        Math.abs(targetLampX - currentLampX) < 0.15 &&
        Math.abs(targetLampY - currentLampY) < 0.15 &&
        Math.abs(targetMeshX - currentMeshX) < 0.08 &&
        Math.abs(targetMeshY - currentMeshY) < 0.08;

      if (!settled && !reducedMotion) {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;

      targetLampX = e.clientX;
      targetLampY = e.clientY;
      targetMeshX = (e.clientX - window.innerWidth / 2) * 0.065;
      targetMeshY = (e.clientY - window.innerHeight / 2) * 0.065;

      if (!hasCoords) {
        hasCoords = true;
        currentLampX = targetLampX;
        currentLampY = targetLampY;
        currentMeshX = targetMeshX;
        currentMeshY = targetMeshY;
      }

      setActive((prev) => (prev ? prev : true));

      if (!frameId) {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleLeave = () => {
      setActive(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    window.addEventListener('blur', handleLeave);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('blur', handleLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Soft lamp halo around cursor */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(165px circle at var(--lamp-x, -999px) var(--lamp-y, -999px), var(--lamp-glow), transparent 78%)',
        }}
      />

      {/* Illuminated dot mesh exposed inside the lamp radius, drifting with cursor */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          backgroundImage: 'radial-gradient(circle, var(--dot-lit) 1.55px, transparent 1.55px)',
          backgroundSize: '22px 22px',
          backgroundPosition: 'var(--mesh-x, 0px) var(--mesh-y, 0px)',
          maskImage:
            'radial-gradient(160px circle at var(--lamp-x, -999px) var(--lamp-y, -999px), rgba(0,0,0,1) 0%, rgba(0,0,0,0.55) 45%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(160px circle at var(--lamp-x, -999px) var(--lamp-y, -999px), rgba(0,0,0,1) 0%, rgba(0,0,0,0.55) 45%, transparent 100%)',
        }}
      />
    </div>
  );
}
