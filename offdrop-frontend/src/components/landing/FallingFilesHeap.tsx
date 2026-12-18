import { useEffect, useMemo, useRef } from 'react';

type FileKind = 'image' | 'pdf' | 'note' | 'zip';
type CardTone = 'light' | 'mid' | 'dark';

interface FallingFileSpec {
  id: number;
  kind: FileKind;
  name: string;
  tone: CardTone;
  leftPct: number;
  topPct: number;
  widthClass: string;
  driftX: number;
  startRot: number;
  endRot: number;
  scale: number;
  fallStart: number;
  fallEnd: number;
  accent: 'mint' | 'blue';
  zIndex: number;
}

const IMAGE_NAMES = [
  'shot_042.png',
  'capture_19.jpg',
  'studio_raw.webp',
  'scan_08.png',
  'frame_03.jpg',
  'photo_21.heic',
];

const PDF_NAMES = [
  'brief_v2.pdf',
  'invoice_09.pdf',
  'deck_final.pdf',
  'contract.pdf',
  'specs_q4.pdf',
  'notes_doc.pdf',
];

const NOTE_NAMES = [
  'handoff.md',
  'draft_04.txt',
  'checklist.md',
  'readme.txt',
  'ideas_v3.md',
  'quick_note.txt',
];

const ZIP_NAMES = [
  'assets_v2.zip',
  'project.zip',
  'exports.zip',
  'bundle_04.zip',
  'archive.zip',
  'release_pkg.zip',
];

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp01(val: number): number {
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function generateFileHeap(): FallingFileSpec[] {
  const rand = createSeededRandom(4099);
  const kinds: FileKind[] = ['image', 'pdf', 'note', 'zip'];
  const items: FallingFileSpec[] = [];

  const cols = 8;
  const rows = 10;

  // Build stratified grid cells from bottom row (row = 9) up to top row (row = 0)
  // so files land at the bottom first and visibly pile upward to fill the screen.
  let order = 0;
  for (let r = rows - 1; r >= 0; r--) {
    const colOrder = Array.from({ length: cols }, (_, c) => c);
    for (let i = colOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [colOrder[i], colOrder[j]] = [colOrder[j], colOrder[i]];
    }

    for (const c of colOrder) {
      const idx = order++;
      const depthRatio = (rows - 1 - r) / (rows - 1); // 0 at bottom, 1 at top

      const leftPct = -7 + (c / (cols - 1)) * 96 + (rand() - 0.5) * 9;
      const topPct = -8 + (r / (rows - 1)) * 94 + (rand() - 0.5) * 7;

      const kind = kinds[(idx + Math.floor(rand() * 4)) % 4];
      const names =
        kind === 'image'
          ? IMAGE_NAMES
          : kind === 'pdf'
            ? PDF_NAMES
            : kind === 'zip'
              ? ZIP_NAMES
              : NOTE_NAMES;
      const name = names[Math.floor(rand() * names.length)];

      // Early bottom cards include crisp light paper cards; later cards pile dark/black on top
      let tone: CardTone = 'dark';
      if (idx < 22) {
        tone = rand() < 0.62 ? 'light' : 'mid';
      } else if (idx < 52) {
        tone = rand() < 0.2 ? 'light' : rand() < 0.55 ? 'mid' : 'dark';
      } else {
        tone = rand() < 0.25 ? 'mid' : 'dark';
      }

      const fallStart = 0.34 + depthRatio * 0.38 + (rand() - 0.5) * 0.06;
      const fallDuration = 0.14 + rand() * 0.07;

      items.push({
        id: idx,
        kind,
        name,
        tone,
        leftPct,
        topPct,
        widthClass:
          idx >= 58
            ? 'w-[155px] sm:w-[220px] lg:w-[260px]'
            : 'w-[138px] sm:w-[190px] lg:w-[220px]',
        driftX: (rand() - 0.5) * 68,
        startRot: (rand() - 0.5) * 46,
        endRot: (rand() - 0.5) * 26,
        scale: 0.94 + rand() * 0.24,
        fallStart: clamp01(fallStart),
        fallEnd: clamp01(fallStart + fallDuration),
        accent: rand() < 0.5 ? 'mint' : 'blue',
        zIndex: idx + 1,
      });
    }
  }

  // Final oversized dark avalanche slabs to guarantee zero gaps before full blackout
  for (let k = 0; k < 14; k++) {
    const idx = order++;
    const kind = kinds[k % 4];
    const names =
      kind === 'image'
        ? IMAGE_NAMES
        : kind === 'pdf'
          ? PDF_NAMES
          : kind === 'zip'
            ? ZIP_NAMES
            : NOTE_NAMES;
    const fallStart = 0.68 + (k / 14) * 0.16;

    items.push({
      id: idx,
      kind,
      name: names[k % names.length],
      tone: 'dark',
      leftPct: -10 + ((k * 19) % 98) + (rand() - 0.5) * 8,
      topPct: -10 + ((k * 23) % 95) + (rand() - 0.5) * 8,
      widthClass: 'w-[200px] sm:w-[285px] lg:w-[340px]',
      driftX: (rand() - 0.5) * 50,
      startRot: (rand() - 0.5) * 34,
      endRot: (rand() - 0.5) * 18,
      scale: 1.05 + rand() * 0.25,
      fallStart,
      fallEnd: Math.min(0.95, fallStart + 0.14),
      accent: k % 2 === 0 ? 'mint' : 'blue',
      zIndex: idx + 1,
    });
  }

  return items;
}

function FileCardFace({ spec }: { spec: FallingFileSpec }) {
  const isLight = spec.tone === 'light';
  const isMid = spec.tone === 'mid';

  const cardShell = isLight
    ? 'bg-white border-2 border-[#0A0A0E] text-[#0A0A0E] shadow-[4px_6px_0_#0A0A0E]'
    : isMid
      ? 'bg-[#121219] border border-[#2B2B38] text-zinc-200 shadow-[4px_6px_14px_rgba(0,0,0,0.65)]'
      : 'bg-[#07070B] border border-[#191922] text-zinc-500 shadow-[0_8px_22px_rgba(0,0,0,0.85)]';

  const badgeClass = isLight
    ? spec.accent === 'mint'
      ? 'bg-[#AAFA89] text-[#0A0A0E] border border-[#0A0A0E]'
      : 'bg-[#8592FF] text-white border border-[#0A0A0E]'
    : isMid
      ? spec.accent === 'mint'
        ? 'bg-[#1E2E1C] text-[#94E878] border border-[#2E482B]'
        : 'bg-[#1B1E38] text-[#99A4FF] border border-[#2E3460]'
      : 'bg-[#111118] text-zinc-600 border border-[#1E1E28]';

  const lineMuted = isLight ? 'bg-zinc-200' : isMid ? 'bg-zinc-800' : 'bg-[#121219]';
  const lineDark = isLight ? 'bg-zinc-800' : isMid ? 'bg-zinc-700' : 'bg-[#16161F]';

  if (spec.kind === 'image') {
    const frameBg = isLight
      ? spec.accent === 'mint'
        ? 'bg-[#E9FFD9] border border-[#0A0A0E]'
        : 'bg-[#E3E7FF] border border-[#0A0A0E]'
      : isMid
        ? 'bg-[#191923] border border-[#2A2A37]'
        : 'bg-[#0B0B10] border border-[#16161F]';

    const mountainFill = isLight ? '#0A0A0E' : isMid ? '#2C2C3A' : '#13131B';
    const sunFill = isLight
      ? spec.accent === 'mint'
        ? '#65E45E'
        : '#5867F2'
      : isMid
        ? '#3E3E52'
        : '#181822';

    return (
      <div className={`rounded-lg p-2.5 sm:p-3 ${cardShell}`}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-mono text-[9px] sm:text-[10px] font-semibold truncate">
            {spec.name}
          </span>
          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold ${badgeClass}`}>
            IMG
          </span>
        </div>
        <div className={`rounded-md overflow-hidden aspect-[4/3] relative ${frameBg}`}>
          <svg viewBox="0 0 120 90" className="w-full h-full" aria-hidden="true">
            <circle cx="88" cy="26" r="10" fill={sunFill} />
            <path d="M 0 90 L 36 44 L 66 72 L 88 52 L 120 90 Z" fill={mountainFill} />
          </svg>
        </div>
      </div>
    );
  }

  if (spec.kind === 'pdf') {
    const cornerBg = isLight ? 'bg-zinc-200 border-l border-b border-[#0A0A0E]' : isMid ? 'bg-[#1F1F2B]' : 'bg-[#101016]';
    return (
      <div className={`relative rounded-lg p-3 sm:p-3.5 overflow-hidden ${cardShell}`}>
        <div
          aria-hidden="true"
          className={`absolute top-0 right-0 h-4 w-4 rounded-bl-md ${cornerBg}`}
        />
        <div className="flex items-center gap-1.5 mb-2.5 pr-3">
          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold ${badgeClass}`}>
            PDF
          </span>
          <span className="font-mono text-[9px] sm:text-[10px] font-semibold truncate">
            {spec.name}
          </span>
        </div>
        <div className="space-y-1.5">
          <div className={`h-2 w-4/5 rounded-xs ${lineDark}`} />
          <div className={`h-1.5 w-full rounded-xs ${lineMuted}`} />
          <div className={`h-1.5 w-11/12 rounded-xs ${lineMuted}`} />
          <div className={`h-1.5 w-3/4 rounded-xs ${lineMuted}`} />
          <div className="pt-1 flex gap-1.5">
            <div className={`h-6 w-1/2 rounded-xs ${lineMuted}`} />
            <div className={`h-6 w-1/2 rounded-xs ${lineMuted}`} />
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'zip') {
    const zipBand = isLight
      ? spec.accent === 'mint'
        ? 'bg-[#E9FFD9] border border-[#0A0A0E]'
        : 'bg-[#E3E7FF] border border-[#0A0A0E]'
      : isMid
        ? 'bg-[#191923] border border-[#2A2A37]'
        : 'bg-[#0B0B10] border border-[#16161F]';
    const zipTeeth = isLight ? 'bg-[#0A0A0E]' : isMid ? 'bg-zinc-600' : 'bg-[#181822]';
    return (
      <div className={`rounded-lg p-3 sm:p-3.5 ${cardShell}`}>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="font-mono text-[9px] sm:text-[10px] font-semibold truncate">
            {spec.name}
          </span>
          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold ${badgeClass}`}>
            ZIP
          </span>
        </div>
        <div className={`rounded-md p-2 flex items-center justify-between gap-2 ${zipBand}`}>
          <div className="flex flex-col gap-1">
            <span className={`h-1 w-3 rounded-xs ${zipTeeth}`} />
            <span className={`h-1 w-3 rounded-xs ml-1.5 ${zipTeeth}`} />
            <span className={`h-1 w-3 rounded-xs ${zipTeeth}`} />
            <span className={`h-1 w-3 rounded-xs ml-1.5 ${zipTeeth}`} />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className={`h-1.5 w-full rounded-xs ${lineDark}`} />
            <div className={`h-1.5 w-3/4 rounded-xs ${lineMuted}`} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-lg p-3 sm:p-3.5 ${cardShell}`}>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="font-mono text-[9px] sm:text-[10px] font-semibold truncate">
          {spec.name}
        </span>
        <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold ${badgeClass}`}>
          NOTE
        </span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-xs shrink-0 ${lineDark}`} />
          <div className={`h-1.5 w-4/5 rounded-xs ${lineDark}`} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-xs shrink-0 ${lineMuted}`} />
          <div className={`h-1.5 w-full rounded-xs ${lineMuted}`} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-xs shrink-0 ${lineMuted}`} />
          <div className={`h-1.5 w-2/3 rounded-xs ${lineMuted}`} />
        </div>
        <div className={`h-1.5 w-5/6 rounded-xs ${lineMuted}`} />
      </div>
    </div>
  );
}

export interface FallingFilesHeapProps {
  registerScrollUpdater: (fn: (progress: number) => void) => () => void;
}

/**
 * Scroll-scrubbed avalanche of image, PDF, and note cards falling from above
 * and piling atop one another until they block out the viewport into solid black.
 */
export function FallingFilesHeap({ registerScrollUpdater }: FallingFilesHeapProps) {
  const specs = useMemo(() => generateFileHeap(), []);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const blackoutRef = useRef<HTMLDivElement | null>(null);
  const finalBlackoutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateFrame = (p: number) => {
      // Mid-depth blackout closes light gaps behind the heavy dark avalanche
      const blackout = smoothstep(0.68, 0.9, p);
      if (blackoutRef.current) {
        blackoutRef.current.style.opacity = blackout.toFixed(3);
      }

      // Final occlusion settles the topmost stacked files into complete blackness
      const finalBlack = smoothstep(0.88, 0.985, p);
      if (finalBlackoutRef.current) {
        finalBlackoutRef.current.style.opacity = finalBlack.toFixed(3);
      }

      const fullyOccluded = finalBlack >= 0.999;

      for (let i = 0; i < specs.length; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const spec = specs[i];
        const rawT = clamp01((p - spec.fallStart) / Math.max(0.01, spec.fallEnd - spec.fallStart));

        if (rawT <= 0.001 || fullyOccluded || (blackout >= 0.999 && spec.zIndex < 62)) {
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          if (rawT <= 0.001) {
            el.style.transform = `translate3d(${spec.driftX.toFixed(1)}px, -140vh, 0) rotate(${spec.startRot.toFixed(1)}deg) scale(${spec.scale.toFixed(2)})`;
          }
          continue;
        }

        // Gravity fall with crisp deceleration upon landing in the pile
        el.style.visibility = 'visible';
        const ease = 1 - Math.pow(1 - rawT, 2.5);
        const startShiftVh = Math.max(46, spec.topPct + 38);
        const currentYVh = -(1 - ease) * startShiftVh;
        const currentX = (1 - ease) * spec.driftX;
        const currentRot = spec.startRot + (spec.endRot - spec.startRot) * ease;
        const opacity = Math.min(1, rawT * 6);

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentYVh.toFixed(2)}vh, 0) rotate(${currentRot.toFixed(1)}deg) scale(${spec.scale.toFixed(2)})`;
      }
    };

    return registerScrollUpdater(updateFrame);
  }, [registerScrollUpdater, specs]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient dark depth gradient rising beneath the upper pile */}
      <div
        ref={blackoutRef}
        className="absolute inset-0 bg-[#0A0A0E]"
        style={{ opacity: 0, zIndex: 62 }}
      />

      {specs.map((spec, idx) => (
        <div
          key={spec.id}
          ref={(el) => {
            cardRefs.current[idx] = el;
          }}
          className={`absolute ${spec.widthClass}`}
          style={{
            left: `${spec.leftPct.toFixed(2)}%`,
            top: `${spec.topPct.toFixed(2)}%`,
            zIndex: spec.zIndex,
            visibility: 'hidden',
            opacity: 0,
            transform: `translate3d(${spec.driftX.toFixed(1)}px, -140vh, 0)`,
          }}
        >
          <FileCardFace spec={spec} />
        </div>
      ))}

      {/* Final full-screen blackout sealing the top of the file heap */}
      <div
        ref={finalBlackoutRef}
        className="absolute inset-0 bg-[#0A0A0E]"
        style={{ opacity: 0, zIndex: 100 }}
      />
    </div>
  );
}
