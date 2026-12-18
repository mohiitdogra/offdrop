import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  Download,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { assessBundleSafety, assessFileSafety } from '../../lib/fileSafety';
import { formatBytes, formatRelativeDate, formatTimeLeft } from '../../lib/format';
import type { TransferDto, TransferStatus } from '../../types/api';
import { FileIconBadge } from '../fileIcon/FileIconBadge';

interface TransferCardProps {
  transfer: TransferDto;
  perspective: 'inbox' | 'sent';
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  onApprove?: (id: string) => Promise<void>;
  onReject?: (id: string) => Promise<void>;
  onCancel?: (id: string) => Promise<void>;
  onDeleteFiles?: (transferId: string, fileIds: string[]) => Promise<void>;
  onDownload?: (transferId: string, fileId: string, fileName: string) => Promise<void>;
}

const STATUS_META: Record<
  TransferStatus,
  { badge: string; dot: string; label: string }
> = {
  Pending: {
    badge:
      'border-amber-500/25 bg-amber-500/8 text-amber-700 dark:text-amber-300 dark:border-amber-500/25',
    dot: 'bg-amber-500',
    label: 'Pending',
  },
  Approved: {
    badge:
      'border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 dark:border-emerald-500/25',
    dot: 'bg-emerald-500',
    label: 'Approved',
  },
  Rejected: {
    badge:
      'border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300 dark:border-rose-500/25',
    dot: 'bg-rose-500',
    label: 'Rejected',
  },
  Cancelled: {
    badge:
      'border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400',
    dot: 'bg-zinc-400 dark:bg-zinc-500',
    label: 'Cancelled',
  },
  Expired: {
    badge:
      'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500',
    dot: 'bg-zinc-400 dark:bg-zinc-600',
    label: 'Expired',
  },
};

export function TransferCard({
  transfer,
  perspective,
  selectable = false,
  selected = false,
  onToggleSelect,
  onApprove,
  onReject,
  onCancel,
  onDeleteFiles,
  onDownload,
}: TransferCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [busyAction, setBusyAction] = useState<'approve' | 'reject' | 'cancel' | 'deleteFiles' | null>(null);
  const [confirmingAction, setConfirmingAction] = useState<
    'reject' | 'cancel' | 'deleteFiles' | 'approveCaution' | null
  >(null);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingBatch, setDownloadingBatch] = useState<'all' | 'selected' | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isActive = transfer.status === 'Pending' || transfer.status === 'Approved';
  const isSelfDrop = transfer.senderHandle === transfer.recipientHandle;
  const canManageFiles = perspective === 'inbox' && transfer.status === 'Approved';
  const safety = assessBundleSafety(
    transfer.files,
    transfer.hasCautionFiles,
    transfer.cautionMessage
  );

  const bundleTitle =
    transfer.title?.trim() ||
    `${transfer.files.length} ${transfer.files.length === 1 ? 'file' : 'files'} bundle`;
  const bundleDescription = transfer.description?.trim() || transfer.note?.trim() || null;

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, [isActive]);

  const validSelectedFileIds = selectedFileIds.filter((id) =>
    transfer.files.some((f) => f.id === id)
  );
  const allFilesSelected =
    transfer.files.length > 0 && validSelectedFileIds.length === transfer.files.length;

  const counterpartyName =
    perspective === 'inbox' ? transfer.senderDisplayName : transfer.recipientDisplayName;
  const counterpartyHandle =
    perspective === 'inbox' ? transfer.senderHandle : transfer.recipientHandle;

  const msLeft = new Date(transfer.expiresAt).getTime() - nowMs;
  const isUrgent = isActive && msLeft > 0 && msLeft < 2 * 60 * 60 * 1000;
  const statusMeta = STATUS_META[transfer.status];

  const runAction = async (
    action: 'approve' | 'reject' | 'cancel',
    fn?: (id: string) => Promise<void>
  ) => {
    if (!fn) return;
    setBusyAction(action);
    try {
      await fn(transfer.id);
    } finally {
      setBusyAction(null);
      setConfirmingAction(null);
    }
  };

  const toggleFileSelect = (fileId: string) => {
    setConfirmingAction(null);
    setSelectedFileIds((prev) =>
      prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
    );
  };

  const toggleAllFiles = () => {
    setConfirmingAction(null);
    setSelectedFileIds(allFilesSelected ? [] : transfer.files.map((f) => f.id));
  };

  const handleConfirmDeleteFiles = async () => {
    if (!onDeleteFiles || validSelectedFileIds.length === 0) return;
    setBusyAction('deleteFiles');
    try {
      await onDeleteFiles(transfer.id, validSelectedFileIds);
      setSelectedFileIds([]);
    } finally {
      setBusyAction(null);
      setConfirmingAction(null);
    }
  };

  const handleDownload = async (fileId: string, fileName: string) => {
    if (!onDownload) return;
    setDownloadingId(fileId);
    try {
      await onDownload(transfer.id, fileId, fileName);
    } finally {
      setDownloadingId(null);
    }
  };

  const downloadFileBatch = async (
    targetFiles: typeof transfer.files,
    mode: 'all' | 'selected'
  ) => {
    if (!onDownload || downloadingBatch !== null || targetFiles.length === 0) return;
    setDownloadingBatch(mode);
    try {
      for (const file of targetFiles) {
        setDownloadingId(file.id);
        await onDownload(transfer.id, file.id, file.originalFileName);
      }
    } finally {
      setDownloadingId(null);
      setDownloadingBatch(null);
    }
  };

  const handleDownloadSelected = () => {
    const selectedFiles = transfer.files.filter((f) => validSelectedFileIds.includes(f.id));
    return downloadFileBatch(selectedFiles, 'selected');
  };

  const handleDownloadAll = () => downloadFileBatch(transfer.files, 'all');

  return (
    <article
      className={`p-4 sm:px-5 transition-colors ${
        selected
          ? 'bg-zinc-50 dark:bg-zinc-900/75'
          : !isActive
            ? 'opacity-75 hover:opacity-100 hover:bg-zinc-50/60 dark:hover:bg-zinc-900/35'
            : 'hover:bg-zinc-50/60 dark:hover:bg-zinc-900/35'
      }`}
    >
      {/* Collapsed Header Row */}
      <div className="flex items-start gap-3">
        {selectable && (
          <div className="pt-0.5 shrink-0">
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect?.(transfer.id)}
              aria-label={`Select bundle ${bundleTitle}`}
              className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="flex-1 min-w-0 text-left group cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-medium text-zinc-950 group-hover:text-zinc-700 dark:text-zinc-50 dark:group-hover:text-white truncate transition-colors">
                  {bundleTitle}
                </h3>
                {isSelfDrop && (
                  <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-100/80 px-1.5 py-0.5 text-[10px] font-mono text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 shrink-0">
                    Self
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>{perspective === 'inbox' ? 'From' : 'To'}</span>
                <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                  {counterpartyName}
                </span>
                <span className="font-mono text-zinc-500">@{counterpartyHandle}</span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="font-mono tabular-nums">
                  {transfer.files.length} {transfer.files.length === 1 ? 'file' : 'files'} (
                  {formatBytes(transfer.totalSizeBytes)})
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span>{formatRelativeDate(transfer.createdAt)}</span>
              </p>
            </button>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isActive && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums ${
                    isUrgent
                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  <span>{formatTimeLeft(transfer.expiresAt)}</span>
                </span>
              )}

              {perspective === 'inbox' && isActive && safety.hasCaution && (
                <span
                  title={safety.message ?? undefined}
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3 w-3" />
                  <span>Caution</span>
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md border ${statusMeta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                <span>{statusMeta.label}</span>
              </span>

              <button
                type="button"
                aria-expanded={expanded}
                aria-label={expanded ? 'Collapse bundle files' : 'Expand bundle files'}
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white px-2 py-1 text-xs font-medium transition cursor-pointer"
              >
                <span>{expanded ? 'Hide' : 'Files'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    expanded ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className={`mt-3.5 space-y-3 animate-fade-in ${selectable ? 'pl-6' : ''}`}>
          {bundleDescription && (
            <p className="border-l-2 border-zinc-300 dark:border-zinc-700 pl-3 py-0.5 text-xs sm:text-[13px] text-zinc-600 dark:text-zinc-300 leading-relaxed break-words">
              {bundleDescription}
            </p>
          )}

          {canManageFiles && safety.hasCaution && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                {safety.message ??
                  'This bundle might contain harmful files. Accept only if you trust the sender.'}{' '}
                Verify or scan downloaded files before opening.
              </span>
            </div>
          )}

          {/* File Batch Bar (Approved Inbox Drops) */}
          {canManageFiles && transfer.files.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allFilesSelected}
                  onChange={toggleAllFiles}
                  className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                />
                <span>
                  {validSelectedFileIds.length > 0
                    ? `${validSelectedFileIds.length} of ${transfer.files.length} selected`
                    : 'Select files'}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                {validSelectedFileIds.length > 0 &&
                  (confirmingAction === 'deleteFiles' ? (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] text-rose-600 dark:text-rose-400 mr-1">
                        {validSelectedFileIds.length === transfer.files.length
                          ? 'Deletes all files & closes bundle'
                          : `Delete ${validSelectedFileIds.length} file(s)?`}
                      </span>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => setConfirmingAction(null)}
                        className="rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleConfirmDeleteFiles}
                        className="inline-flex items-center gap-1 rounded-md bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-2.5 py-1 text-xs font-medium text-white transition cursor-pointer"
                      >
                        {busyAction === 'deleteFiles' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                        <span>Confirm</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={
                          busyAction !== null ||
                          downloadingBatch !== null ||
                          downloadingId !== null
                        }
                        onClick={handleDownloadSelected}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-50 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
                      >
                        {downloadingBatch === 'selected' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>
                          {downloadingBatch === 'selected'
                            ? 'Downloading...'
                            : `Download (${validSelectedFileIds.length})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null || downloadingBatch !== null}
                        onClick={() => setConfirmingAction('deleteFiles')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/8 hover:bg-rose-500/15 disabled:opacity-50 px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete ({validSelectedFileIds.length})</span>
                      </button>
                    </>
                  ))}

                {transfer.files.length > 1 && validSelectedFileIds.length === 0 && (
                  <button
                    type="button"
                    disabled={downloadingBatch !== null || downloadingId !== null}
                    onClick={handleDownloadAll}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-50 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
                  >
                    {downloadingBatch === 'all' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Download className="h-3 w-3" />
                    )}
                    <span>{downloadingBatch === 'all' ? 'Downloading...' : 'Download all'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Individual File Rows */}
          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 rounded-lg border border-zinc-200/90 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/60 overflow-hidden">
            {transfer.files.map((file) => {
              const fileChecked = validSelectedFileIds.includes(file.id);
              const fileSafety = assessFileSafety(
                file.originalFileName,
                file.contentType,
                file.requiresCaution,
                file.cautionReason
              );
              return (
                <li
                  key={file.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2 transition-colors ${
                    fileChecked ? 'bg-zinc-100/80 dark:bg-zinc-900' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {canManageFiles && (
                      <input
                        type="checkbox"
                        checked={fileChecked}
                        onChange={() => toggleFileSelect(file.id)}
                        aria-label={`Select file ${file.originalFileName}`}
                        className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 accent-zinc-900 dark:accent-zinc-100 cursor-pointer shrink-0"
                      />
                    )}
                    <FileIconBadge
                      fileName={file.originalFileName}
                      mimeType={file.contentType}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {file.originalFileName}
                        </p>
                        {fileSafety.status === 'caution' && fileSafety.reason && (
                          <span className="inline-flex items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 shrink-0">
                            {fileSafety.reason}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                        {formatBytes(file.fileSizeBytes)}
                        {file.downloadCount > 0 && (
                          <span className="text-zinc-600 dark:text-zinc-400">
                            {' '}
                            · Downloaded {file.downloadCount}×
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {canManageFiles && (
                    <button
                      type="button"
                      disabled={downloadingId === file.id || downloadingBatch !== null}
                      onClick={() => handleDownload(file.id, file.originalFileName)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition shrink-0 cursor-pointer"
                    >
                      {downloadingId === file.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">Download</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Consent Gate Bar (Inbox Pending) */}
      {perspective === 'inbox' && transfer.status === 'Pending' && (
        <div
          className={`mt-3.5 pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70 space-y-3 ${
            selectable ? 'pl-6' : ''
          }`}
        >
          {safety.hasCaution && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0 space-y-1.5">
                  <p className="font-semibold text-amber-950 dark:text-amber-50">
                    {safety.message ??
                      'This bundle might contain harmful files. Accept only if you trust the sender.'}
                  </p>
                  <p className="text-amber-800/90 dark:text-amber-200/90 leading-relaxed">
                    Archives and unverified file formats can hide malicious programs. Only accept
                    if you trust{' '}
                    <span className="font-mono font-medium">@{transfer.senderHandle}</span>.
                  </p>
                  {safety.cautionFiles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {safety.cautionFiles.map((cf, i) => (
                        <span
                          key={`${cf.name}-${i}`}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-white/75 dark:bg-zinc-950/60 px-1.5 py-0.5 font-mono text-[10px] text-amber-900 dark:text-amber-200 max-w-full"
                        >
                          <span className="truncate max-w-[160px]">{cf.name}</span>
                          <span className="text-amber-600 dark:text-amber-400 shrink-0">
                            · {cf.reason}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {confirmingAction === 'reject'
                ? 'Rejecting permanently purges these files from storage.'
                : confirmingAction === 'approveCaution'
                  ? `Confirm you trust @${transfer.senderHandle} before unlocking these files.`
                  : 'Approve to unlock downloads for 24h, or reject to purge.'}
            </p>

            <div className="flex items-center justify-end gap-2 shrink-0">
              {confirmingAction === 'reject' ? (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setConfirmingAction(null)}
                    className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runAction('reject', onReject)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-white transition cursor-pointer"
                  >
                    {busyAction === 'reject' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Confirm reject</span>
                  </button>
                </>
              ) : confirmingAction === 'approveCaution' ? (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setConfirmingAction(null)}
                    className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runAction('approve', onApprove)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-3.5 py-1.5 text-xs font-medium text-white transition cursor-pointer"
                  >
                    {busyAction === 'approve' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    <span>Trust &amp; approve</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setConfirmingAction('reject')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:border-rose-500/40 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-500/40 dark:hover:text-rose-400 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      safety.hasCaution
                        ? setConfirmingAction('approveCaution')
                        : runAction('approve', onApprove)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0E] hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-[#09090B] disabled:opacity-50 px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
                  >
                    {busyAction === 'approve' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Approve</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sender Control Bar (Sent Pending) */}
      {perspective === 'sent' && transfer.status === 'Pending' && (
        <div
          className={`mt-3.5 pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            selectable ? 'pl-6' : ''
          }`}
        >
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {confirmingAction === 'cancel'
              ? 'Cancelling permanently deletes these files before the recipient sees them.'
              : 'Waiting for recipient approval. You can cancel anytime.'}
          </p>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {confirmingAction === 'cancel' ? (
              <>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmingAction(null)}
                  className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                >
                  Keep
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('cancel', onCancel)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-white transition cursor-pointer"
                >
                  {busyAction === 'cancel' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Confirm cancel</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setConfirmingAction('cancel')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:border-rose-500/40 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-500/40 dark:hover:text-rose-400 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Cancel drop</span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
