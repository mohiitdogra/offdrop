import offdropLogo from '../../assets/offdrop-logo.png';

export type BrandMarkSize = 'xs' | 'sm' | 'md' | 'lg' | 'nav';

interface BrandMarkProps {
  size?: BrandMarkSize;
  className?: string;
  decorative?: boolean;
}

const MARK_SIZE_CLASSES: Record<BrandMarkSize, string> = {
  xs: 'h-8 w-8',
  sm: 'h-11 w-11 sm:h-12 sm:w-12',
  md: 'h-12 w-12 sm:h-[52px] sm:w-[52px]',
  lg: 'h-14 w-14 sm:h-16 sm:w-16',
  nav: 'h-12 w-12 sm:h-14 sm:w-14',
};

/** Standalone OffDrop badge logo sized so inner lettering stays sharp on mobile and desktop. */
export function BrandMark({
  size = 'md',
  className = '',
  decorative = true,
}: BrandMarkProps) {
  return (
    <img
      src={offdropLogo}
      alt={decorative ? '' : 'OffDrop'}
      aria-hidden={decorative ? true : undefined}
      decoding="async"
      draggable={false}
      className={`${MARK_SIZE_CLASSES[size]} object-contain shrink-0 select-none ${className}`.trim()}
    />
  );
}

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  animated?: boolean;
  subtitle?: string;
  hideWordmark?: boolean;
}

/** OffDrop brand mark paired with the OffDrop wordmark and optional subtitle. */
export function BrandLogo({
  size = 'md',
  subtitle,
  hideWordmark = false,
}: BrandLogoProps) {
  const titleClass =
    size === 'lg'
      ? 'text-xl font-bold tracking-tight'
      : size === 'xs'
        ? 'text-[15px] font-bold tracking-tight'
        : 'text-base font-bold tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <BrandMark size={size} />

      {!hideWordmark && (
        <div className="min-w-0">
          <span
            className={`${titleClass} font-display text-zinc-900 dark:text-zinc-50 block leading-tight`}
          >
            offDrop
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
