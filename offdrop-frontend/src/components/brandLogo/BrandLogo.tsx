import { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  subtitle?: string;
  hideWordmark?: boolean;
}

/** Custom OffDrop geometric drop-tray SVG mark and wordmark. */
export function BrandLogo({
  size = 'md',
  animated = false,
  subtitle,
  hideWordmark = false,
}: BrandLogoProps) {
  const gradId = useId();
  const boxSize =
    size === 'lg' ? 'h-11 w-11 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-9 w-9 rounded-xl';
  const svgSize = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const titleClass =
    size === 'lg' ? 'text-xl font-bold tracking-tight' : 'text-base font-bold tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <div
        className={`${boxSize} border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 flex items-center justify-center shrink-0`}
      >
        <svg viewBox="0 0 32 32" fill="none" className={svgSize} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="5" x2="22" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          {/* Consent tray */}
          <path
            d="M7 20v3a2.5 2.5 0 0 0 2.5 2.5h13A2.5 2.5 0 0 0 25 23v-3"
            className="stroke-zinc-800 dark:stroke-zinc-200"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Animated drop arrow */}
          <g className={animated ? 'animate-drop-arrow' : undefined}>
            <path
              d="M16 6v12.5"
              stroke={`url(#${gradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="m11.5 14.5 4.5 4.5 4.5-4.5"
              stroke={`url(#${gradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          {/* Ephemeral active dot */}
          <circle
            cx="24.5"
            cy="7.5"
            r="2.4"
            fill="#10b981"
            className={animated ? 'animate-pulse-ring' : undefined}
          />
        </svg>
      </div>

      {!hideWordmark && (
        <div className="min-w-0">
          <span
            className={`${titleClass} font-display text-zinc-900 dark:text-zinc-50 block leading-tight`}
          >
            OffDrop
          </span>
          {subtitle && (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate leading-tight">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
