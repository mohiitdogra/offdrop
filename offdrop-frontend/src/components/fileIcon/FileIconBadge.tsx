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
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif)$/.test(lower)) {
    return <FileImage className={iconClass} />;
  }
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/.test(lower)) {
    return <Film className={iconClass} />;
  }
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/.test(lower)) {
    return <Music className={iconClass} />;
  }
  if (/\.(zip|tar|gz|7z|rar)$/.test(lower)) {
    return <FileArchive className={iconClass} />;
  }
  if (/\.(ts|tsx|js|jsx|json|py|cs|html|css|md|yml|yaml|xml|sql)$/.test(lower)) {
    return <FileCode2 className={iconClass} />;
  }
  if (mimeType.startsWith('text/') || /\.(pdf|docx?|txt|csv|rtf)$/.test(lower)) {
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
