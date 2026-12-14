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

/** Renders a category icon based on file extension or MIME type. */
export function FileIconBadge({ fileName, mimeType = '' }: FileIconBadgeProps) {
  const lower = fileName.toLowerCase();
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif)$/.test(lower)) {
    return <FileImage className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />;
  }
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/.test(lower)) {
    return <Film className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />;
  }
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/.test(lower)) {
    return <Music className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
  }
  if (/\.(zip|tar|gz|7z|rar)$/.test(lower)) {
    return <FileArchive className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />;
  }
  if (/\.(ts|tsx|js|jsx|json|py|cs|html|css|md|yml|yaml|xml|sql)$/.test(lower)) {
    return <FileCode2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />;
  }
  if (mimeType.startsWith('text/') || /\.(pdf|docx?|txt|csv|rtf)$/.test(lower)) {
    return <FileText className="h-4 w-4 text-zinc-600 dark:text-zinc-300 shrink-0" />;
  }
  return <FileIcon className="h-4 w-4 text-zinc-500 dark:text-zinc-400 shrink-0" />;
}
