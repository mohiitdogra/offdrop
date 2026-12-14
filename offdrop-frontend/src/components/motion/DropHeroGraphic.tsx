import { useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';

type GateState = 'pending' | 'approved' | 'purged';

/**
 * Interactive OffDrop handoff stage: users can click Approve or Purge right on
 * the landing preview to see how the consent gate controls file delivery.
 */
export function DropHeroGraphic() {
  const [gateState, setGateState] = useState<GateState>('pending');
  const [paused, setPaused] = useState(false);

  // Subtle auto-demo when idle; pauses immediately when user interacts or hovers
  useEffect(() => {
    if (paused) return;
    const sequence: GateState[] = ['pending', 'approved', 'pending', 'purged'];
    let idx = sequence.indexOf(gateState);
    if (idx < 0) idx = 0;

    const delay = gateState === 'pending' ? 3200 : 2500;
    const timer = setTimeout(() => {
      const next = sequence[(idx + 1) % sequence.length];
      setGateState(next);
    }, delay);

    return () => clearTimeout(timer);
  }, [gateState, paused]);

  const choose = (next: GateState) => {
    setPaused(true);
    setGateState(next);
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="rounded-2xl border border-zinc-200/90 bg-white/85 dark:border-zinc-800/85 dark:bg-zinc-900/55 p-4 sm:p-5 shadow-sm backdrop-blur-md space-y-4 transition-colors"
    >
      {/* Mini Stage Header */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              gateState === 'pending'
                ? 'bg-amber-400 animate-pulse'
                : gateState === 'approved'
                  ? 'bg-emerald-400'
                  : 'bg-rose-400'
            }`}
          />
          <span className="font-medium">Live consent flow</span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors ${
              gateState === 'pending'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : gateState === 'approved'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {gateState === 'pending'
              ? 'Pending · 3d TTL'
              : gateState === 'approved'
                ? 'Approved · 24h DL'
                : 'Purged from storage'}
          </span>

          {gateState !== 'pending' && (
            <button
              type="button"
              onClick={() => choose('pending')}
              title="Reset preview"
              aria-label="Reset preview"
              className="p-1 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* 3-Node Interactive Handoff Stage */}
      <div className="grid grid-cols-[1fr_auto_1.15fr_auto_1fr] items-center gap-1.5 sm:gap-2">
        {/* 1. Sender Bundle Stack */}
        <button
          type="button"
          onClick={() => choose('pending')}
          title="Click to queue a new drop"
          className="group relative text-left cursor-pointer"
        >
          {/* Stacked card depth */}
          <div className="absolute -top-1.5 inset-x-2 h-3 rounded-t-xl border border-zinc-200/80 bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-900/70 transition-transform group-hover:-translate-y-0.5" />
          <div className="relative rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 p-2.5 sm:p-3 transition group-hover:border-indigo-500/40">
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 font-mono text-[10px] font-semibold">
                5
              </span>
              <span className="font-mono text-[10px] text-zinc-400">18 MB</span>
            </div>
            <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
              Design assets
            </p>
            <p className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 mt-0.5 truncate">
              @sender
            </p>
          </div>
        </button>

        {/* Track 1: Sender -> Gate */}
        <div className="relative w-7 sm:w-10 h-6 flex items-center justify-center overflow-hidden">
          <div className="w-full h-px bg-zinc-200 dark:bg-zinc-800" />
          {gateState === 'pending' && (
            <span className="absolute h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.85)] animate-packet-glide" />
          )}
        </div>

        {/* 2. Interactive Consent Gate */}
        <div
          className={`rounded-xl border p-2.5 transition-all ${
            gateState === 'pending'
              ? 'border-amber-500/45 bg-amber-500/8 dark:bg-amber-500/10 shadow-xs'
              : gateState === 'approved'
                ? 'border-emerald-500/45 bg-emerald-500/8 dark:bg-emerald-500/10'
                : 'border-rose-500/45 bg-rose-500/8 dark:bg-rose-500/10'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 mb-2">
            {/* Custom Mechanical Aperture SVG */}
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 shrink-0" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                className={
                  gateState === 'pending'
                    ? 'stroke-amber-500/40 animate-pulse-ring'
                    : gateState === 'approved'
                      ? 'stroke-emerald-500/50'
                      : 'stroke-rose-500/50'
                }
                strokeWidth="1.5"
                strokeDasharray={gateState === 'pending' ? '3 3' : undefined}
              />
              {gateState === 'pending' && (
                <path
                  d="M9 11V9.5a3 3 0 0 1 6 0V11m-7.5 0h9a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z"
                  className="stroke-amber-600 dark:stroke-amber-300"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {gateState === 'approved' && (
                <path
                  d="m8.5 12.2 2.3 2.3 4.7-4.9"
                  className="stroke-emerald-600 dark:stroke-emerald-300"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {gateState === 'purged' && (
                <path
                  d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6"
                  className="stroke-rose-600 dark:stroke-rose-300"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
            <span className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-100">
              Consent Gate
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => choose('approved')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                gateState === 'approved'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'border border-zinc-200/90 bg-white/90 text-zinc-700 hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:text-emerald-300'
              }`}
            >
              <Check className="h-2.5 w-2.5" />
              <span>Approve</span>
            </button>
            <button
              type="button"
              onClick={() => choose('purged')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                gateState === 'purged'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'border border-zinc-200/90 bg-white/90 text-zinc-700 hover:border-rose-500/40 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:text-rose-300'
              }`}
            >
              <X className="h-2.5 w-2.5" />
              <span>Purge</span>
            </button>
          </div>
        </div>

        {/* Track 2: Gate -> Recipient */}
        <div className="relative w-7 sm:w-10 h-6 flex items-center justify-center overflow-hidden">
          <div
            className={`w-full h-px transition-colors ${
              gateState === 'approved'
                ? 'bg-emerald-500/50'
                : 'bg-zinc-200 dark:bg-zinc-800'
            }`}
          />
          {gateState === 'approved' && (
            <span className="absolute h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-packet-glide" />
          )}
        </div>

        {/* 3. Recipient Vault Tray */}
        <div
          className={`rounded-xl border p-2.5 sm:p-3 transition-all ${
            gateState === 'approved'
              ? 'border-emerald-500/45 bg-emerald-500/8 dark:bg-emerald-500/10'
              : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950'
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-1.5">
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path
                d="M4 13v2a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 16 15v-2"
                className="stroke-zinc-600 dark:stroke-zinc-300"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M10 4v7.5m-2.8-2.8L10 11.5l2.8-2.8"
                className={`${
                  gateState === 'approved'
                    ? 'stroke-emerald-500 animate-drop-arrow'
                    : 'stroke-zinc-400 dark:stroke-zinc-600'
                }`}
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`font-mono text-[10px] ${
                gateState === 'approved'
                  ? 'text-emerald-600 dark:text-emerald-300 font-semibold'
                  : 'text-zinc-400'
              }`}
            >
              {gateState === 'approved' ? 'Unlocked' : gateState === 'purged' ? '0 B' : 'Locked'}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
            {gateState === 'approved'
              ? 'Ready to save'
              : gateState === 'purged'
                ? 'Nothing saved'
                : 'Awaiting'}
          </p>
          <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
            @you
          </p>
        </div>
      </div>
    </div>
  );
}
