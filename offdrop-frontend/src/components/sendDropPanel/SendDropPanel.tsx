import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Loader2,
  Send,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatBytes, UPLOAD_LIMITS } from '../../lib/format';
import type { TransferDto } from '../../types/api';
import { FileIconBadge } from '../fileIcon/FileIconBadge';

interface SendDropPanelProps {
  currentHandle: string;
  onSuccess: (transfer: TransferDto) => void;
}

const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;

export function SendDropPanel({ currentHandle, onSuccess }: SendDropPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [recipientHandle, setRecipientHandle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUrls = useMemo(
    () => files.map((file) => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null)),
    [files]
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previewUrls]);

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const usagePercent = Math.min(100, (totalBytes / UPLOAD_LIMITS.maxSubmissionBytes) * 100);
  const normalizedRecipient = recipientHandle.trim().replace(/^@+/, '').toLowerCase();
  const isSelfDrop = normalizedRecipient === currentHandle.toLowerCase();

  const addFiles = (incoming: FileList | File[]) => {
    setError(null);
    const next = [...files];
    const issues: string[] = [];

    for (const file of Array.from(incoming)) {
      if (next.length >= UPLOAD_LIMITS.maxFiles) {
        issues.push(`Maximum ${UPLOAD_LIMITS.maxFiles} files per drop.`);
        break;
      }

      const duplicate = next.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );
      if (duplicate) continue;

      if (file.size === 0) {
        issues.push(`'${file.name}' is empty and was skipped.`);
        continue;
      }

      if (file.size > UPLOAD_LIMITS.maxFileBytes) {
        issues.push(`'${file.name}' exceeds the 25 MB per-file limit.`);
        continue;
      }

      const dotIndex = file.name.lastIndexOf('.');
      const ext = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
      if ((UPLOAD_LIMITS.blockedExtensions as readonly string[]).includes(ext)) {
        issues.push(`File type '${ext}' is blocked for security.`);
        continue;
      }

      const newTotal = next.reduce((sum, f) => sum + f.size, 0) + file.size;
      if (newTotal > UPLOAD_LIMITS.maxSubmissionBytes) {
        issues.push(`Adding '${file.name}' exceeds the 50 MB total drop limit.`);
        continue;
      }

      next.push(file);
    }

    if (issues.length > 0) setError(issues[0]);
    setFiles(next);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleDropzoneKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!normalizedRecipient) {
      setError('Enter a recipient handle.');
      return;
    }
    if (!HANDLE_PATTERN.test(normalizedRecipient)) {
      setError('Handle must be 3–20 lowercase letters, numbers, or underscores.');
      return;
    }
    if (files.length === 0) {
      setError('Attach at least one file.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const created = await api.transfers.create(
        normalizedRecipient,
        '',
        files,
        title,
        description
      );
      setRecipientHandle('');
      setTitle('');
      setDescription('');
      setFiles([]);
      onSuccess(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-fade-in rounded-2xl border border-zinc-200/90 bg-white/90 dark:border-zinc-800/90 dark:bg-zinc-900/65 p-5 sm:p-6 space-y-5 shadow-lg shadow-zinc-200/40 dark:shadow-black/25 backdrop-blur-sm"
    >
      {/* Recipient & Bundle Title */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="drop-recipient"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Recipient handle
            </label>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRecipientHandle(isSelfDrop ? '' : currentHandle);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition cursor-pointer ${
                isSelfDrop
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/20'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              <span>{isSelfDrop ? 'Self-drop active' : 'Drop to myself'}</span>
            </button>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 font-mono text-sm font-medium">
              @
            </span>
            <input
              id="drop-recipient"
              type="text"
              required
              autoCapitalize="none"
              spellCheck={false}
              value={recipientHandle}
              onChange={(e) => {
                setError(null);
                setRecipientHandle(e.target.value.replace(/^@+/, '').toLowerCase());
              }}
              placeholder="recipient offdrop username"
              className={`${inputClass} pl-8 font-mono`}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            {isSelfDrop
              ? 'Drops to your own inbox so you can grab them on another device.'
              : 'Recipient must approve before downloading.'}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="drop-title"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Bundle Title <span className="text-zinc-400 dark:text-zinc-500 font-normal">(optional)</span>
            </label>
            <span
              className={`text-[11px] font-mono tabular-nums ${
                title.length >= 90 ? 'text-amber-500 dark:text-amber-400' : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {title.length}/100
            </span>
          </div>
          <input
            id="drop-title"
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Design assets"
            className={inputClass}
          />
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Shown as the collapsed bundle heading in inbox.
          </p>
        </div>
      </div>

      {/* Bundle Description */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="drop-description"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Description <span className="text-zinc-400 dark:text-zinc-500 font-normal">(optional)</span>
          </label>
          <span
            className={`text-[11px] font-mono tabular-nums ${
              description.length >= 450 ? 'text-amber-500 dark:text-amber-400' : 'text-zinc-400 dark:text-zinc-500'
            }`}
          >
            {description.length}/500
          </span>
        </div>
        <textarea
          id="drop-description"
          rows={2}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Context for the recipient (e.g. final Figma exports, invoice PDF)..."
          className={`${inputClass} resize-none py-2 leading-relaxed`}
        />
      </div>

      {/* Animated Dropzone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Select or drop files to upload"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onKeyDown={handleDropzoneKeyDown}
        onClick={() => fileInputRef.current?.click()}
        className={`group rounded-2xl border-2 border-dashed px-4 py-8 sm:p-9 text-center transition cursor-pointer ${
          dragging
            ? 'border-indigo-500 bg-indigo-500/8 dark:border-indigo-400 dark:bg-indigo-500/12 scale-[0.995]'
            : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 hover:bg-zinc-100/60 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-600 dark:hover:bg-zinc-950/80'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Custom Animated Drop Tray SVG */}
        <div
          className={`mx-auto mb-3 h-12 w-12 rounded-2xl border flex items-center justify-center transition ${
            dragging
              ? 'border-indigo-500/50 bg-indigo-500/15'
              : 'border-zinc-200 bg-white group-hover:border-indigo-500/30 dark:border-zinc-800 dark:bg-zinc-900'
          }`}
        >
          <svg viewBox="0 0 28 28" fill="none" className="h-6 w-6" aria-hidden="true">
            <path
              d="M6 17.5v2.2A2.3 2.3 0 0 0 8.3 22h11.4a2.3 2.3 0 0 0 2.3-2.3v-2.2"
              className="stroke-zinc-500 dark:stroke-zinc-400"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <g className={dragging ? 'animate-drop-arrow' : 'group-hover:translate-y-0.5 transition-transform'}>
              <path
                d="M14 5v11m-4.2-4.2L14 16l4.2-4.2"
                stroke="#6366f1"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </div>

        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          Drop files here or{' '}
          <span className="text-indigo-600 dark:text-indigo-400 group-hover:underline">
            browse device
          </span>
        </p>
        <p className="text-xs text-zinc-500 mt-1.5">
          Up to {UPLOAD_LIMITS.maxFiles} files · 25 MB/file · 50 MB total · Expires in 3 days if
          unapproved
        </p>
        <p className="inline-flex items-center gap-1 text-[11px] text-zinc-500 mt-2">
          <ShieldAlert className="h-3 w-3 text-zinc-400 dark:text-zinc-500" />
          <span>Executables &amp; scripts (.exe, .bat, .ps1, .sh, etc.) are blocked</span>
        </p>
      </div>

      {/* Selected file list + 5-slot indicator + capacity bar */}
      {files.length > 0 && (
        <div className="space-y-3 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                {files.length} / {UPLOAD_LIMITS.maxFiles}{' '}
                {files.length === 1 ? 'file' : 'files'} attached
              </span>
              <div className="flex items-center gap-1" aria-hidden="true">
                {Array.from({ length: UPLOAD_LIMITS.maxFiles }, (_, slot) => (
                  <span
                    key={slot}
                    className={`h-1.5 w-3 rounded-full transition ${
                      slot < files.length
                        ? 'bg-indigo-500'
                        : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatBytes(totalBytes)} / 50 MB
              </span>
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  setError(null);
                }}
                className="text-zinc-500 hover:text-rose-600 dark:hover:text-rose-300 transition cursor-pointer"
              >
                Clear all
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800/90 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                usagePercent >= 85 ? 'bg-amber-500 dark:bg-amber-400' : 'bg-indigo-500'
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>

          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/70 rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/70">
            {files.map((file, idx) => {
              const previewUrl = previewUrls[idx];
              return (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt=""
                        className="h-8 w-8 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                      />
                    ) : (
                      <FileIconBadge fileName={file.name} mimeType={file.type} />
                    )}
                    <span className="text-sm text-zinc-800 dark:text-zinc-200 truncate">
                      {file.name}
                    </span>
                    <span className="text-xs font-mono text-zinc-500 shrink-0 tabular-nums">
                      {formatBytes(file.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="text-zinc-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <p className="text-xs text-zinc-500">
          You can cancel any pending drop before approval to purge its files.
        </p>
        <button
          type="submit"
          disabled={submitting || files.length === 0}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-500/20 transition cursor-pointer shrink-0"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                Uploading {files.length} {files.length === 1 ? 'file' : 'files'} (
                {formatBytes(totalBytes)})...
              </span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Send Drop</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
