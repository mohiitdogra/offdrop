import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpFromLine,
  Check,
  Loader2,
  Send,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import { api, type UploadProgressInfo } from '../../lib/api';
import { assessBundleSafety, assessFileSafety, isBlockedFile } from '../../lib/fileSafety';
import { formatBytes, formatUploadEta, UPLOAD_LIMITS } from '../../lib/format';
import type { TransferDto } from '../../types/api';
import { FileIconBadge } from '../fileIcon/FileIconBadge';

interface SendDropPanelProps {
  currentHandle: string;
  onSuccess: (transfer: TransferDto) => void;
}

const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;

export function SendDropPanel({ currentHandle, onSuccess }: SendDropPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [recipientHandle, setRecipientHandle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressInfo | null>(null);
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

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const usagePercent = Math.min(100, (totalBytes / UPLOAD_LIMITS.maxSubmissionBytes) * 100);
  const normalizedRecipient = recipientHandle.trim().replace(/^@+/, '').toLowerCase();
  const isSelfDrop = normalizedRecipient === currentHandle.toLowerCase();
  const bundleSafety = useMemo(
    () =>
      assessBundleSafety(
        files.map((file) => ({ originalFileName: file.name, contentType: file.type }))
      ),
    [files]
  );

  const addFiles = (incoming: FileList | File[]) => {
    if (submitting) return;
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

      const { blocked, ext } = isBlockedFile(file.name);
      if (blocked) {
        issues.push(
          `File type '${ext}' is blocked for security because it can execute harmful commands.`
        );
        continue;
      }

      const newTotal = next.reduce((sum, f) => sum + f.size, 0) + file.size;
      if (newTotal > UPLOAD_LIMITS.maxSubmissionBytes) {
        issues.push(
          next.length === 0
            ? `'${file.name}' exceeds the ${UPLOAD_LIMITS.maxSubmissionMb} MB total drop limit.`
            : `Adding '${file.name}' exceeds the ${UPLOAD_LIMITS.maxSubmissionMb} MB total drop limit.`
        );
        continue;
      }

      next.push(file);
    }

    if (issues.length > 0) setError(issues[0]);
    setFiles(next);
  };

  const removeFile = (index: number) => {
    if (submitting) return;
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (submitting) return;
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleDropzoneKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (submitting) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setError(null);
    setSubmitting(true);
    setUploadProgress({
      phase: 'preparing',
      loadedBytes: 0,
      totalBytes,
      percent: 0,
      bytesPerSecond: null,
      estimatedSecondsRemaining: null,
    });

    try {
      const created = await api.transfers.create(
        normalizedRecipient,
        '',
        files,
        title,
        description,
        {
          signal: controller.signal,
          onProgress: setUploadProgress,
        }
      );
      setRecipientHandle('');
      setTitle('');
      setDescription('');
      setFiles([]);
      onSuccess(created);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Upload cancelled.');
      } else {
        setError(err instanceof Error ? err.message : 'Upload failed');
      }
    } finally {
      abortControllerRef.current = null;
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-300 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-fade-in rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-[#111114] divide-y divide-zinc-200/80 dark:divide-zinc-800/80"
    >
      {/* Recipient & Metadata */}
      <div className="p-5 sm:p-6 space-y-4">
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
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setRecipientHandle(isSelfDrop ? '' : currentHandle);
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSelfDrop
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {isSelfDrop ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Smartphone className="h-3 w-3" />
                )}
                <span>{isSelfDrop ? 'Self-drop' : 'Drop to myself'}</span>
              </button>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 font-mono text-sm">
                @
              </span>
              <input
                id="drop-recipient"
                type="text"
                required
                disabled={submitting}
                autoCapitalize="none"
                spellCheck={false}
                value={recipientHandle}
                onChange={(e) => {
                  setError(null);
                  setRecipientHandle(e.target.value.replace(/^@+/, '').toLowerCase());
                }}
                placeholder="username"
                className={`${inputClass} pl-7 font-mono`}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              {isSelfDrop
                ? 'Drops straight into your own inbox for cross-device access.'
                : 'Recipient must approve before unlocking downloads.'}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="drop-title"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Title <span className="text-zinc-400 dark:text-zinc-500 font-normal">(optional)</span>
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  title.length >= 90 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {title.length}/100
              </span>
            </div>
            <input
              id="drop-title"
              type="text"
              maxLength={100}
              disabled={submitting}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Design exports"
              className={inputClass}
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Shown as the bundle heading in the inbox list.
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="drop-description"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Note <span className="text-zinc-400 dark:text-zinc-500 font-normal">(optional)</span>
            </label>
            <span
              className={`text-[11px] font-mono tabular-nums ${
                description.length >= 450
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {description.length}/500
            </span>
          </div>
          <textarea
            id="drop-description"
            rows={2}
            maxLength={500}
            disabled={submitting}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional context for the recipient..."
            className={`${inputClass} resize-none leading-relaxed`}
          />
        </div>
      </div>

      {/* File Dropzone & Queue */}
      <div className="p-5 sm:p-6 space-y-4">
        <div
          role="button"
          tabIndex={submitting ? -1 : 0}
          aria-disabled={submitting}
          aria-label="Select or drop files to upload"
          onDragOver={(e) => {
            e.preventDefault();
            if (!submitting) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onKeyDown={handleDropzoneKeyDown}
          onClick={() => {
            if (!submitting) fileInputRef.current?.click();
          }}
          className={`group rounded-xl border border-dashed px-4 py-7 sm:py-8 text-center transition ${
            submitting
              ? 'border-zinc-200 bg-zinc-50/40 dark:border-zinc-800 dark:bg-zinc-950/30 opacity-60 cursor-not-allowed'
              : dragging
                ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-300 dark:bg-zinc-900 cursor-pointer'
                : 'border-zinc-300 bg-zinc-50/50 hover:border-zinc-400 hover:bg-zinc-100/50 dark:border-zinc-700 dark:bg-zinc-950/60 dark:hover:border-zinc-600 dark:hover:bg-zinc-900/40 cursor-pointer'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            disabled={submitting}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="mx-auto mb-3 h-9 w-9 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 flex items-center justify-center text-zinc-600 dark:text-zinc-300">
            <ArrowUpFromLine className="h-4 w-4" />
          </div>

          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Drop files here or <span className="underline underline-offset-2">browse</span>
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Images, PDFs, notes, .zip archives &amp; more · Up to {UPLOAD_LIMITS.maxFiles} files · {UPLOAD_LIMITS.maxSubmissionMb} MB total · Expires in 3 days
          </p>
          <p className="inline-flex items-center gap-1 text-[11px] text-zinc-400 dark:text-zinc-500 mt-2">
            <ShieldAlert className="h-3 w-3 shrink-0" />
            <span>
              Harmful executables &amp; scripts (.exe, .bat, .cmd, .ps1, .sh, etc.) are blocked, including inside .zip files
            </span>
          </p>
        </div>

        {files.length > 0 && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                  {files.length} / {UPLOAD_LIMITS.maxFiles}{' '}
                  {files.length === 1 ? 'file' : 'files'}
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {Array.from({ length: UPLOAD_LIMITS.maxFiles }, (_, slot) => (
                    <span
                      key={slot}
                      className={`h-1 w-3 rounded-full transition ${
                        slot < files.length
                          ? 'bg-zinc-900 dark:bg-zinc-100'
                          : 'bg-zinc-200 dark:bg-zinc-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatBytes(totalBytes)} / {UPLOAD_LIMITS.maxSubmissionMb} MB
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setFiles([]);
                    setError(null);
                  }}
                  className="text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="h-1 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  usagePercent >= 85
                    ? 'bg-amber-500'
                    : 'bg-zinc-900 dark:bg-zinc-100'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>

            <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 rounded-lg border border-zinc-200/90 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/60 overflow-hidden">
              {files.map((file, idx) => {
                const previewUrl = previewUrls[idx];
                const fileSafety = assessFileSafety(file.name, file.type);
                return (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt=""
                          className="h-8 w-8 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                        />
                      ) : (
                        <FileIconBadge fileName={file.name} mimeType={file.type} />
                      )}
                      <span className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {file.name}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">
                        {formatBytes(file.size)}
                      </span>
                      {fileSafety.status === 'caution' && fileSafety.reason && (
                        <span className="hidden sm:inline-flex items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 shrink-0">
                          {fileSafety.reason}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => removeFile(idx)}
                      className="text-zinc-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400 disabled:opacity-35 disabled:cursor-not-allowed p-1 rounded-md hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>

            {bundleSafety.hasCaution && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/8 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>
                  This bundle contains archives or unverified file formats. The recipient will see a
                  safety notice reminding them to accept only if they trust you.
                </span>
              </div>
            )}
          </div>
        )}

        {submitting && uploadProgress && (
          <div
            role="status"
            aria-live="polite"
            className="animate-fade-in rounded-xl border border-zinc-200/90 bg-zinc-50/90 dark:border-zinc-800 dark:bg-zinc-950/75 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-700 dark:text-zinc-300 shrink-0" />
                <span>
                  {uploadProgress.phase === 'preparing'
                    ? 'Preparing upload...'
                    : uploadProgress.phase === 'finalizing'
                      ? 'Verifying files & saving drop...'
                      : `Uploading ${files.length} ${files.length === 1 ? 'file' : 'files'}...`}
                </span>
              </div>

              <div className="flex items-center gap-2.5 font-mono tabular-nums">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {uploadProgress.phase === 'finalizing'
                    ? 'Almost done'
                    : uploadProgress.estimatedSecondsRemaining !== null
                      ? formatUploadEta(uploadProgress.estimatedSecondsRemaining)
                      : 'Calculating time left...'}
                </span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {uploadProgress.percent}%
                </span>
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress.percent}
              aria-label="File upload progress"
              className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-200 ease-out ${
                  uploadProgress.phase === 'finalizing'
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-[#0A0A0E] dark:bg-zinc-100'
                }`}
                style={{ width: `${uploadProgress.percent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatBytes(uploadProgress.loadedBytes)} / {formatBytes(uploadProgress.totalBytes)}
                {uploadProgress.bytesPerSecond && uploadProgress.bytesPerSecond > 0
                  ? ` · ${formatBytes(uploadProgress.bytesPerSecond)}/s`
                  : ''}
              </span>

              {uploadProgress.phase !== 'finalizing' && (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition cursor-pointer"
                >
                  Cancel upload
                </button>
              )}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/8 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Footer Submit Bar */}
      <div className="px-5 py-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 bg-zinc-50/60 dark:bg-zinc-950/40 rounded-b-xl">
        <p className="text-xs text-zinc-500">
          Pending drops can be cancelled anytime before recipient approval.
        </p>
        <button
          type="submit"
          disabled={submitting || files.length === 0}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#0A0A0E] hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-[#09090B] disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-[13px] font-medium transition cursor-pointer shrink-0"
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {uploadProgress?.phase === 'finalizing'
                  ? 'Finalizing drop...'
                  : uploadProgress
                    ? `Uploading (${uploadProgress.percent}%)...`
                    : `Uploading ${files.length} ${files.length === 1 ? 'file' : 'files'} (${formatBytes(totalBytes)})...`}
              </span>
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" />
              <span>Send Drop</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
