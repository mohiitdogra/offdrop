import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PanelLeftOpen,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import type { TransferDto } from '../../types/api';
import { BulkSelectionBar } from '../bulkSelectionBar/BulkSelectionBar';
import { CreatorPanel } from '../creatorPanel/CreatorPanel';
import { EmptyStateArt } from '../motion/EmptyStateArt';
import { SendDropPanel } from '../sendDropPanel/SendDropPanel';
import { Sidebar, type DashboardTab } from '../sidebar/Sidebar';
import { SupportPanel } from '../supportPanel/SupportPanel';
import { TransferCard } from '../transferCard/TransferCard';

const SIDEBAR_KEY = 'offdrop_sidebar_collapsed';

function readInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

type SentFilter = 'all' | 'Pending' | 'Approved' | 'history';

export function Dashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<DashboardTab>('inbox');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sentFilter, setSentFilter] = useState<SentFilter>('all');
  const [inbox, setInbox] = useState<TransferDto[]>([]);
  const [sent, setSent] = useState<TransferDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>([]);
  const [selectedSentIds, setSelectedSentIds] = useState<string[]>([]);
  const [confirmRejectAll, setConfirmRejectAll] = useState(false);
  const [rejectingAll, setRejectingAll] = useState(false);
  const [confirmDeleteBundles, setConfirmDeleteBundles] = useState(false);
  const [deletingBundles, setDeletingBundles] = useState(false);
  const [confirmDeleteSent, setConfirmDeleteSent] = useState(false);
  const [deletingSent, setDeletingSent] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback((type: 'ok' | 'err', text: string) => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setBanner({ type, text });
    bannerTimerRef.current = setTimeout(() => {
      setBanner(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const fetchAll = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const [inboxData, sentData] = await Promise.all([
          api.transfers.inbox(),
          api.transfers.sent(),
        ]);
        setInbox(inboxData);
        setSent(sentData);
      } catch (err) {
        showBanner('err', err instanceof Error ? err.message : 'Failed to load transfers');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showBanner]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const copyHandle = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(`@${user.handle}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showBanner('err', 'Could not copy handle to clipboard.');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const updated = await api.transfers.approve(id);
      setInbox((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setSent((prev) => prev.map((t) => (t.id === id ? updated : t)));
      showBanner('ok', 'Transfer approved — files unlocked for 24 hours.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to approve transfer');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await api.transfers.reject(id);
      setInbox((prev) => prev.filter((t) => t.id !== id));
      setSent((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: 'Rejected' } : t))
      );
      showBanner('ok', 'Transfer rejected and files deleted from storage.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to reject transfer');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.transfers.cancel(id);
      setInbox((prev) => prev.filter((t) => t.id !== id));
      setSent((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: 'Cancelled' } : t))
      );
      showBanner('ok', 'Drop cancelled and files purged from storage.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to cancel transfer');
    }
  };

  const handleDownload = async (transferId: string, fileId: string, fileName: string) => {
    try {
      await api.transfers.downloadFile(transferId, fileId, fileName);
      setInbox((prev) =>
        prev.map((t) =>
          t.id !== transferId
            ? t
            : {
                ...t,
                files: t.files.map((f) =>
                  f.id === fileId ? { ...f, downloadCount: f.downloadCount + 1 } : f
                ),
              }
        )
      );
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleDropCreated = async (created: TransferDto) => {
    await fetchAll();
    setTab(created.recipientHandle === user?.handle ? 'inbox' : 'sent');
    showBanner(
      'ok',
      `Dropped ${created.files.length} ${created.files.length === 1 ? 'file' : 'files'} to @${created.recipientHandle}.`
    );
  };

  const pendingInbox = inbox.filter((t) => t.status === 'Pending');
  const approvedInbox = inbox.filter((t) => t.status === 'Approved');
  const pendingCount = pendingInbox.length;
  const activeSentCount = sent.filter(
    (t) => t.status === 'Pending' || t.status === 'Approved'
  ).length;

  const validSelectedBundleIds = selectedBundleIds.filter((id) =>
    approvedInbox.some((t) => t.id === id)
  );
  const allApprovedSelected =
    approvedInbox.length > 0 && validSelectedBundleIds.length === approvedInbox.length;
  const someApprovedSelected =
    validSelectedBundleIds.length > 0 && validSelectedBundleIds.length < approvedInbox.length;

  const isSentHistoryItem = (t: TransferDto) =>
    t.status === 'Rejected' || t.status === 'Cancelled' || t.status === 'Expired';

  const filteredSent = sent.filter((t) => {
    if (sentFilter === 'all') return true;
    if (sentFilter === 'history') return isSentHistoryItem(t);
    return t.status === sentFilter;
  });

  const selectableSent = filteredSent.filter(isSentHistoryItem);
  const validSelectedSentIds = selectedSentIds.filter((id) =>
    selectableSent.some((t) => t.id === id)
  );
  const allSentSelected =
    selectableSent.length > 0 && validSelectedSentIds.length === selectableSent.length;
  const someSentSelected =
    validSelectedSentIds.length > 0 && validSelectedSentIds.length < selectableSent.length;

  const toggleSelectBundle = (id: string) => {
    setConfirmDeleteBundles(false);
    setSelectedBundleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllApproved = () => {
    setConfirmDeleteBundles(false);
    setSelectedBundleIds(allApprovedSelected ? [] : approvedInbox.map((t) => t.id));
  };

  const toggleSelectSent = (id: string) => {
    setConfirmDeleteSent(false);
    setSelectedSentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllSent = () => {
    setConfirmDeleteSent(false);
    setSelectedSentIds(allSentSelected ? [] : selectableSent.map((t) => t.id));
  };

  const handleRejectAll = async () => {
    if (pendingInbox.length === 0 || rejectingAll) return;
    setRejectingAll(true);
    try {
      const targetIds = pendingInbox.map((t) => t.id);
      await Promise.all(targetIds.map((id) => api.transfers.reject(id)));
      const targetSet = new Set(targetIds);
      setInbox((prev) => prev.filter((t) => !targetSet.has(t.id)));
      setSent((prev) =>
        prev.map((t) => (targetSet.has(t.id) ? { ...t, status: 'Rejected' } : t))
      );
      showBanner('ok', `Rejected ${targetIds.length} pending drop(s) and deleted files.`);
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to reject all pending drops');
      await fetchAll();
    } finally {
      setRejectingAll(false);
      setConfirmRejectAll(false);
    }
  };

  const handleDeleteBundles = async () => {
    if (validSelectedBundleIds.length === 0 || deletingBundles) return;
    setDeletingBundles(true);
    try {
      const targetIds = [...validSelectedBundleIds];
      const res = await api.transfers.deleteBundles(targetIds);
      const targetSet = new Set(targetIds);
      setInbox((prev) => prev.filter((t) => !targetSet.has(t.id)));
      setSent((prev) =>
        prev.map((t) => (targetSet.has(t.id) ? { ...t, status: 'Expired' } : t))
      );
      setSelectedBundleIds([]);
      showBanner(
        'ok',
        `Deleted ${res.deletedCount} ${res.deletedCount === 1 ? 'bundle' : 'bundles'} and purged files.`
      );
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to delete selected bundles');
    } finally {
      setDeletingBundles(false);
      setConfirmDeleteBundles(false);
    }
  };

  const handleDeleteSentHistory = async () => {
    if (validSelectedSentIds.length === 0 || deletingSent) return;
    setDeletingSent(true);
    try {
      const targetIds = [...validSelectedSentIds];
      const res = await api.transfers.deleteSentHistory(targetIds);
      const targetSet = new Set(targetIds);
      setSent((prev) => prev.filter((t) => !targetSet.has(t.id)));
      setSelectedSentIds([]);
      showBanner(
        'ok',
        `Deleted ${res.deletedCount} sent ${res.deletedCount === 1 ? 'record' : 'records'} from database.`
      );
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to delete sent history');
    } finally {
      setDeletingSent(false);
      setConfirmDeleteSent(false);
    }
  };

  const handleDeleteFiles = async (transferId: string, fileIds: string[]) => {
    try {
      const updated = await api.transfers.deleteFiles(transferId, fileIds);
      if (updated.status === 'Expired' || updated.files.length === 0) {
        setInbox((prev) => prev.filter((t) => t.id !== transferId));
        setSent((prev) => prev.map((t) => (t.id === transferId ? updated : t)));
        setSelectedBundleIds((prev) => prev.filter((id) => id !== transferId));
        showBanner('ok', 'All files deleted — bundle closed.');
      } else {
        setInbox((prev) => prev.map((t) => (t.id === transferId ? updated : t)));
        setSent((prev) => prev.map((t) => (t.id === transferId ? updated : t)));
        showBanner(
          'ok',
          `Deleted ${fileIds.length} ${fileIds.length === 1 ? 'file' : 'files'} from bundle.`
        );
      }
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to delete selected files');
    }
  };

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const sectionMeta: Record<DashboardTab, { title: string; subtitle: string }> = {
    inbox: {
      title: 'Inbox',
      subtitle:
        pendingCount > 0
          ? `${pendingCount} ${pendingCount === 1 ? 'bundle awaits' : 'bundles await'} your consent`
          : approvedInbox.length > 0
            ? `${approvedInbox.length} ${approvedInbox.length === 1 ? 'bundle' : 'bundles'} ready to download`
            : 'Review incoming drops before unlocking',
    },
    send: {
      title: 'Send Drop',
      subtitle: 'Bundle up to 5 files (50 MB max) to any @handle',
    },
    sent: {
      title: 'Sent',
      subtitle:
        activeSentCount > 0
          ? `${activeSentCount} active outgoing ${activeSentCount === 1 ? 'drop' : 'drops'}`
          : 'Track statuses or clean up finished history',
    },
    support: {
      title: 'Support',
      subtitle: 'Get help or reach us at offdropdev@gmail.com',
    },
    creator: {
      title: 'Creator',
      subtitle: 'About Mohit · mohsplace.vercel.app',
    },
  };

  return (
    <div className="min-h-screen flex">
      {/* Expandable / Squashable Left Side Panel */}
      <Sidebar
        tab={tab}
        onSelectTab={setTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        user={user}
        copied={copied}
        onCopyHandle={copyHandle}
        onLogout={logout}
        loading={loading}
        pendingCount={pendingCount}
        approvedCount={approvedInbox.length}
        activeSentCount={activeSentCount}
        totalSentCount={sent.length}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Context Header */}
        <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/80 dark:border-zinc-800/80 dark:bg-[#07070b]/85 backdrop-blur-md transition-colors">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation panel"
                className="md:hidden p-2 rounded-xl border border-zinc-200 bg-white hover:border-zinc-300 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 transition cursor-pointer shrink-0"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate leading-tight">
                  {sectionMeta[tab].title}
                </h1>
                <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate leading-tight">
                  {sectionMeta[tab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {tab !== 'send' && tab !== 'support' && tab !== 'creator' && (
                <button
                  type="button"
                  onClick={() => setTab('send')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 px-3 py-1.5 text-xs font-medium text-white shadow-xs shadow-indigo-500/20 transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Send Drop</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fetchAll(true)}
                disabled={refreshing}
                title="Refresh transfers"
                aria-label="Refresh transfers"
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-zinc-200 bg-white/90 hover:border-zinc-300 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100 disabled:opacity-50 transition cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline text-xs font-medium">Refresh</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">

        {/* Dismissible Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`animate-fade-in flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              banner.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {banner.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="text-xs sm:text-sm">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="p-1 rounded-lg opacity-70 hover:opacity-100 transition cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Tab Panels */}
        {tab === 'send' && user && (
          <SendDropPanel currentHandle={user.handle} onSuccess={handleDropCreated} />
        )}

        {tab === 'support' && <SupportPanel userHandle={user?.handle} />}

        {tab === 'creator' && <CreatorPanel userHandle={user?.handle} />}

        {tab === 'inbox' && (
          <div className="space-y-6">
            {loading ? (
              <div className="flex items-center justify-center py-20 text-zinc-500 text-sm">
                <Loader2 className="h-5 w-5 animate-spin mr-2 text-indigo-500 dark:text-indigo-400" />
                Loading inbox...
              </div>
            ) : inbox.length === 0 ? (
              <div className="animate-fade-in rounded-2xl border border-zinc-200/80 bg-white/80 dark:border-zinc-800/80 dark:bg-zinc-900/35 px-4 py-12 text-center space-y-3 shadow-xs">
                <EmptyStateArt variant="inbox" />
                <div>
                  <p className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Your inbox is clear
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 max-w-xs mx-auto leading-relaxed">
                    Share{' '}
                    <span className="font-mono text-zinc-800 dark:text-zinc-200 font-medium">
                      @{user?.handle}
                    </span>{' '}
                    to receive drops, or send files to yourself across devices.
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setTab('send')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/15 px-4 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-300 transition cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Send a drop</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {pendingInbox.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300/90">
                        Needs Decision ({pendingInbox.length})
                      </h2>

                      {pendingInbox.length > 1 ? (
                        confirmRejectAll ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={rejectingAll}
                              onClick={() => setConfirmRejectAll(false)}
                              className="rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={rejectingAll}
                              onClick={handleRejectAll}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3 py-1 text-xs font-medium text-white transition cursor-pointer"
                            >
                              {rejectingAll ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              <span>Confirm reject all ({pendingInbox.length})</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRejectAll(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700 dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:text-rose-300 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject all</span>
                          </button>
                        )
                      ) : (
                        <span className="text-[11px] text-zinc-500">
                          Approve or reject before expiry
                        </span>
                      )}
                    </div>
                    <div className="space-y-3">
                      {pendingInbox.map((transfer) => (
                        <TransferCard
                          key={transfer.id}
                          transfer={transfer}
                          perspective="inbox"
                          onApprove={handleApprove}
                          onReject={handleReject}
                          onDownload={handleDownload}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {approvedInbox.length > 0 && (
                  <section className="space-y-3">
                    <BulkSelectionBar
                      totalCount={approvedInbox.length}
                      selectedCount={validSelectedBundleIds.length}
                      allSelected={allApprovedSelected}
                      someSelected={someApprovedSelected}
                      onToggleSelectAll={toggleSelectAllApproved}
                      confirmingDelete={confirmDeleteBundles}
                      deleting={deletingBundles}
                      onRequestDelete={() => setConfirmDeleteBundles(true)}
                      onCancelDelete={() => setConfirmDeleteBundles(false)}
                      onConfirmDelete={handleDeleteBundles}
                      selectAllLabel="Select all bundles"
                      titleBadge={
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-300/90">
                          Ready to Download ({approvedInbox.length})
                        </h2>
                      }
                      idleHint="Available for 24h after approval"
                    />

                    <div className="space-y-3">
                      {approvedInbox.map((transfer) => (
                        <TransferCard
                          key={transfer.id}
                          transfer={transfer}
                          perspective="inbox"
                          selectable
                          selected={validSelectedBundleIds.includes(transfer.id)}
                          onToggleSelect={toggleSelectBundle}
                          onApprove={handleApprove}
                          onReject={handleReject}
                          onDeleteFiles={handleDeleteFiles}
                          onDownload={handleDownload}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'sent' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex items-center justify-center py-20 text-zinc-500 text-sm">
                <Loader2 className="h-5 w-5 animate-spin mr-2 text-indigo-500 dark:text-indigo-400" />
                Loading sent drops...
              </div>
            ) : sent.length === 0 ? (
              <div className="animate-fade-in rounded-2xl border border-zinc-200/80 bg-white/80 dark:border-zinc-800/80 dark:bg-zinc-900/35 px-4 py-12 text-center space-y-3 shadow-xs">
                <EmptyStateArt variant="sent" />
                <div>
                  <p className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    No sent drops yet
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Send files to any @handle or drop to yourself across devices.
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setTab('send')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/15 px-4 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-300 transition cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Send Drop</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${sent.length})` },
                      {
                        id: 'Pending',
                        label: `Pending (${sent.filter((t) => t.status === 'Pending').length})`,
                      },
                      {
                        id: 'Approved',
                        label: `Approved (${sent.filter((t) => t.status === 'Approved').length})`,
                      },
                      {
                        id: 'history',
                        label: `History (${sent.filter(isSentHistoryItem).length})`,
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setConfirmDeleteSent(false);
                        setSentFilter(item.id);
                      }}
                      className={`rounded-lg border px-3 py-1 text-xs font-medium transition cursor-pointer ${
                        sentFilter === item.id
                          ? 'border-indigo-500/40 bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
                          : 'border-zinc-200 bg-white/80 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {selectableSent.length > 0 && (
                  <BulkSelectionBar
                    totalCount={selectableSent.length}
                    selectedCount={validSelectedSentIds.length}
                    allSelected={allSentSelected}
                    someSelected={someSentSelected}
                    onToggleSelectAll={toggleSelectAllSent}
                    confirmingDelete={confirmDeleteSent}
                    deleting={deletingSent}
                    onRequestDelete={() => setConfirmDeleteSent(true)}
                    onCancelDelete={() => setConfirmDeleteSent(false)}
                    onConfirmDelete={handleDeleteSentHistory}
                    selectAllLabel="Select all history"
                    titleBadge={
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        History ({selectableSent.length})
                      </h2>
                    }
                    idleHint="Delete finished drops to free database space"
                  />
                )}

                {filteredSent.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200/80 bg-white/60 dark:border-zinc-800/70 dark:bg-zinc-900/30 py-10 text-center text-xs text-zinc-500">
                    No sent drops match this filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredSent.map((transfer) => (
                      <TransferCard
                        key={transfer.id}
                        transfer={transfer}
                        perspective="sent"
                        selectable={isSentHistoryItem(transfer)}
                        selected={validSelectedSentIds.includes(transfer.id)}
                        onToggleSelect={toggleSelectSent}
                        onCancel={handleCancel}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
