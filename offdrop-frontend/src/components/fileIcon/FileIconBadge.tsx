import {
  File as FileIcon,
  FileArchive,
  FileCode2,
  FileImage,
  FileText,
  Film,
  Music,
} from 'lucide-react';

interface FileIconBadgeProps {
  fileName: string;
  mimeType?: string;
}

function renderFileIcon(fileName: string, mimeType: string) {
  const lower = fileName.toLowerCase();
  const iconClass = 'h-4 w-4';
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico|tiff?|heic|heif)$/.test(lower)) {
    return <FileImage className={iconClass} />;
  }
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(lower)) {
    return <Film className={iconClass} />;
  }
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/.test(lower)) {
    return <Music className={iconClass} />;
  }
  if (/\.(zip|tar|gz|tgz|7z|rar|bz2|xz|zst|cab|iso|img|apk|ipa|dmg|pkg|deb|rpm|appimage|jar|war)$/.test(lower)) {
    return <FileArchive className={iconClass} />;
  }
  if (/\.(ts|tsx|js|jsx|mjs|cjs|json|py|cs|html?|css|scss|md|markdown|yml|yaml|toml|xml|sql|java|go|rs|cpp?|h|php|rb|swift|kt|wasm)$/.test(lower)) {
    return <FileCode2 className={iconClass} />;
  }
  if (mimeType.startsWith('text/') || /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|pages|numbers|key|epub|txt|csv|tsv|log|rtf)$/.test(lower)) {
    return <FileText className={iconClass} />;
  }
  return <FileIcon className={iconClass} />;
}

/** Renders a clean monochrome category icon frame based on file extension or MIME type. */
export function FileIconBadge({ fileName, mimeType = '' }: FileIconBadgeProps) {
  return (
    <span
      aria-hidden="true"
      className="h-8 w-8 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 flex items-center justify-center shrink-0"
    >
      {renderFileIcon(fileName, mimeType)}
    </span>
  );
}
