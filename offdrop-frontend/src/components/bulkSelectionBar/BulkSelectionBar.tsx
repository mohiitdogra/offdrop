import { useEffect, useRef, type ReactNode } from 'react';
import { Loader2, Trash2 } from 'lucide-react';

interface BulkSelectionBarProps {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  someSelected: boolean;
  onToggleSelectAll: () => void;
  confirmingDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  selectAllLabel: string;
  titleBadge: ReactNode;
  idleHint: string;
}

/** Shared selection and bulk-delete toolbar for Inbox approved bundles and Sent history. */
export function BulkSelectionBar({
  totalCount,
  selectedCount,
  allSelected,
  someSelected,
  onToggleSelectAll,
  confirmingDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  selectAllLabel,
  titleBadge,
  idleHint,
}: BulkSelectionBarProps) {
  const checkboxRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/85 dark:border-zinc-800/80 dark:bg-zinc-900/55 px-3.5 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer select-none">
          <input
            ref={checkboxRef}
            type="checkbox"
            checked={allSelected}
            onChange={onToggleSelectAll}
            className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-500 accent-indigo-600 dark:accent-indigo-500 cursor-pointer"
          />
          <span>
            {selectedCount > 0 ? `${selectedCount} of ${totalCount} selected` : selectAllLabel}
          </span>
        </label>
        <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">·</span>
        {titleBadge}
      </div>

      {selectedCount > 0 ? (
        confirmingDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={onCancelDelete}
              className="rounded-lg border border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={onConfirmDelete}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3 py-1 text-xs font-medium text-white transition cursor-pointer"
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Confirm delete ({selectedCount})</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRequestDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 transition cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete selected ({selectedCount})</span>
          </button>
        )
      ) : (
        <span className="text-[11px] text-zinc-500">{idleHint}</span>
      )}
    </div>
  );
}
