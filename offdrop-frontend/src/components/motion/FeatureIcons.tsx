/** Bespoke animated SVG icons for the AuthScreen capability cards. */

export function ConsentGateIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7" aria-hidden="true">
      {/* Protective corner brackets */}
      <path
        d="M5.5 9.5V7a1.5 1.5 0 0 1 1.5-1.5h2.5M18.5 5.5H21A1.5 1.5 0 0 1 22.5 7v2.5M22.5 18.5V21a1.5 1.5 0 0 1-1.5 1.5h-2.5M9.5 22.5H7A1.5 1.5 0 0 1 5.5 21v-2.5"
        className="stroke-indigo-400/70 dark:stroke-indigo-400/60 group-hover:stroke-indigo-500 transition-colors"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Inner gate ring */}
      <circle
        cx="14"
        cy="14"
        r="6"
        className="fill-indigo-500/10 stroke-indigo-500/40 animate-pulse-ring"
        strokeWidth="1.4"
      />
      {/* Animated approval checkmark */}
      <path
        d="m11 14.2 2.1 2.1 4.2-4.4"
        className="stroke-indigo-600 dark:stroke-indigo-300 animate-check-draw"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EphemeralTimerIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7" aria-hidden="true">
      {/* Subtle outer dashed expiry ring */}
      <circle
        cx="14"
        cy="14"
        r="9.2"
        className="stroke-amber-500/35 dark:stroke-amber-400/35"
        strokeWidth="1.4"
        strokeDasharray="3 3"
      />
      {/* Active countdown arc */}
      <path
        d="M14 4.8A9.2 9.2 0 1 1 6.3 19"
        className="stroke-amber-500 dark:stroke-amber-400"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Center pivot + rotating hand */}
      <circle cx="14" cy="14" r="1.5" className="fill-amber-600 dark:fill-amber-300" />
      <g className="animate-clock-sweep">
        <line
          x1="14"
          y1="14"
          x2="14"
          y2="8.5"
          className="stroke-amber-600 dark:stroke-amber-300"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function CrossDeviceIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7" aria-hidden="true">
      {/* Desktop screen */}
      <rect
        x="3.5"
        y="6.5"
        width="13.5"
        height="10.5"
        rx="2"
        className="fill-emerald-500/8 stroke-zinc-600 dark:stroke-zinc-400"
        strokeWidth="1.5"
      />
      <path
        d="M8.5 19.5h3.5M10.25 17v2.5"
        className="stroke-zinc-500 dark:stroke-zinc-400"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Mobile device */}
      <rect
        x="16.5"
        y="10"
        width="8"
        height="13.5"
        rx="2"
        className="fill-white dark:fill-zinc-950 stroke-emerald-600 dark:stroke-emerald-400"
        strokeWidth="1.55"
      />
      <line
        x1="19.5"
        y1="21.2"
        x2="21.5"
        y2="21.2"
        className="stroke-emerald-500"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Hopping transfer packet */}
      <circle
        cx="9.5"
        cy="12"
        r="1.9"
        className="fill-emerald-500 dark:fill-emerald-400 animate-packet-hop"
      />
    </svg>
  );
}
