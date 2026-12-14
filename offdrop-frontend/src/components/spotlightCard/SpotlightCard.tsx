import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
}

/** Interactive glass card with subtle cursor-tracked surface & rim spotlight. */
export function SpotlightCard({ children, className = '' }: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    if (!hovered) setHovered(true);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHovered(false)}
      className={`relative overflow-hidden rounded-2xl border border-zinc-200/90 bg-white/90 dark:border-zinc-800/90 dark:bg-zinc-900/75 shadow-xl shadow-zinc-200/50 dark:shadow-black/50 backdrop-blur-md transition-colors ${className}`}
    >
      {/* Top hairline sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/45 to-transparent"
      />

      {/* Cursor-reactive surface glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          hovered ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(280px circle at var(--spot-x, 50%) var(--spot-y, 0%), rgba(99, 102, 241, 0.11), transparent 72%)',
        }}
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
}
