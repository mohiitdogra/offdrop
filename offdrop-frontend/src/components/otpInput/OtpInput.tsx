import { useState } from 'react';

interface OtpInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  tone?: 'auto' | 'light';
}

/** 6-cell segmented numeric OTP input backed by a single accessible input for native paste & autofill. */
export function OtpInput({ id, value, onChange, disabled = false, tone = 'auto' }: OtpInputProps) {
  const [focused, setFocused] = useState(false);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');
  const activeIndex = Math.min(value.length, 5);
  const forceLight = tone === 'light';

  return (
    <div className="relative">
      <div className="grid grid-cols-6 gap-2" aria-hidden="true">
        {digits.map((digit, idx) => {
          const isActive = focused && idx === activeIndex;
          const isFilled = digit !== '';
          const cellClass = forceLight
            ? isActive
              ? 'border-2 border-[#0A0A0E] bg-white ring-2 ring-[#0A0A0E]/12 text-[#0A0A0E]'
              : isFilled
                ? 'border-[1.5px] border-[#0A0A0E]/60 bg-white text-[#0A0A0E]'
                : 'border-zinc-200 bg-zinc-50 text-zinc-400'
            : isActive
              ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10 ring-2 ring-indigo-500/25 text-zinc-900 dark:text-zinc-50'
              : isFilled
                ? 'border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100'
                : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/70 text-zinc-400 dark:text-zinc-600';

          return (
            <div
              key={idx}
              className={`h-11 sm:h-12 rounded-xl border flex items-center justify-center font-mono text-lg font-semibold transition ${cellClass}`}
            >
              {digit || (isActive ? <span className={`h-5 w-0.5 animate-pulse ${forceLight ? 'bg-[#0A0A0E]' : 'bg-indigo-500'}`} /> : '·')}
            </div>
          );
        })}
      </div>

      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        disabled={disabled}
        maxLength={6}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        aria-label="6-digit verification code"
        className="absolute inset-0 h-full w-full opacity-0 cursor-text disabled:cursor-not-allowed"
      />
    </div>
  );
}
