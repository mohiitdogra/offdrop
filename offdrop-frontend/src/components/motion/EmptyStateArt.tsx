interface EmptyStateArtProps {
  variant: 'inbox' | 'sent';
}

/** Minimalist animated SVG line-art illustration for empty Inbox and Sent views. */
export function EmptyStateArt({ variant }: EmptyStateArtProps) {
  if (variant === 'inbox') {
    return (
      <svg
        viewBox="0 0 96 76"
        fill="none"
        className="w-24 h-20 mx-auto"
        aria-hidden="true"
      >
        <circle
          cx="48"
          cy="38"
          r="28"
          className="fill-indigo-500/8 stroke-indigo-500/20 animate-pulse-ring"
          strokeWidth="1.2"
        />
        <path
          d="M24 44v10a6 6 0 0 0 6 6h36a6 6 0 0 0 6-6V44"
          className="stroke-zinc-400 dark:stroke-zinc-500"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="animate-drop-arrow">
          <path
            d="M48 18v22m-7-7 7 7 7-7"
            stroke="#6366f1"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <circle cx="69" cy="21" r="3" fill="#10b981" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 96 76"
      fill="none"
      className="w-24 h-20 mx-auto"
      aria-hidden="true"
    >
      <path
        d="M16 56 C28 52, 34 40, 44 36"
        stroke="#6366f1"
        strokeWidth="1.8"
        strokeDasharray="4 5"
        strokeLinecap="round"
        className="animate-dash-flow"
      />
      <g className="animate-float-slow">
        <path
          d="M74 20 28 36l17 7 7 17 22-40Z"
          className="fill-indigo-500/12 stroke-indigo-500 dark:stroke-indigo-400"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M74 20 45 43"
          className="stroke-indigo-500 dark:stroke-indigo-400"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
