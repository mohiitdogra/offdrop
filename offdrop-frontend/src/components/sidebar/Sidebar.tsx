import {
  Check,
  Copy,
  Inbox,
  LifeBuoy,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { UserDto } from '../../types/api';
import { BrandLogo } from '../brandLogo/BrandLogo';
import { ThemeToggle } from '../themeToggle/ThemeToggle';

export type DashboardTab = 'inbox' | 'send' | 'sent' | 'support' | 'creator';

interface SidebarProps {
  tab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: UserDto | null;
  copied: boolean;
  onCopyHandle: () => void;
  onLogout: () => void;
  loading: boolean;
  pendingCount: number;
  approvedCount: number;
  activeSentCount: number;
  totalSentCount: number;
}

export function Sidebar({
  tab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  user,
  copied,
  onCopyHandle,
  onLogout,
  loading,
  pendingCount,
  approvedCount,
  activeSentCount,
  totalSentCount,
}: SidebarProps) {
  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof Inbox;
    badge?: number;
    badgeTone?: 'amber' | 'neutral';
  }> = [
    {
      id: 'inbox',
      label: 'Inbox',
      icon: Inbox,
      badge: pendingCount > 0 ? pendingCount : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'send',
      label: 'Send Drop',
      icon: Upload,
    },
    {
      id: 'sent',
      label: 'Sent',
      icon: Send,
      badge: totalSentCount > 0 ? totalSentCount : undefined,
      badgeTone: 'neutral',
    },
    {
      id: 'support',
      label: 'Support',
      icon: LifeBuoy,
    },
    {
      id: 'creator',
      label: 'Creator',
      icon: Sparkles,
    },
  ];

  const renderPanelContent = (isSquashed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      {/* Top Brand + Collapse/Close Toggle */}
      <div>
        <div
          className={`flex items-center border-b border-zinc-200/80 dark:border-zinc-800/80 h-16 ${
            isSquashed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {isSquashed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="group relative flex items-center justify-center rounded-xl p-0.5 transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70 cursor-pointer"
            >
              <BrandLogo size="sm" animated hideWordmark />
            </button>
          ) : (
            <BrandLogo size="sm" animated />
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="p-2 rounded-xl border border-zinc-200 bg-zinc-50 hover:border-zinc-300 text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isSquashed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Squash sidebar"
                aria-label="Squash sidebar"
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/70 transition cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Dedicated Expand button when squashed on desktop */}
        {isSquashed && !isMobile && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center rounded-xl border border-zinc-200/90 bg-zinc-50/80 hover:border-zinc-300 text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100 py-2 transition cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Section Navigation */}
        <nav aria-label="Workspace sections" className="p-3 space-y-1.5">
          {!isSquashed && (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Transfers
            </p>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                title={isSquashed ? item.label : undefined}
                onClick={() => {
                  onSelectTab(item.id);
                  if (isMobile) onCloseMobile();
                }}
                className={`relative w-full flex items-center rounded-xl border text-sm font-medium transition cursor-pointer ${
                  isSquashed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                } ${
                  active
                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200 shadow-xs'
                    : 'border-transparent text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-indigo-600 dark:text-indigo-300' : ''
                    }`}
                  />
                  {!isSquashed && <span className="truncate">{item.label}</span>}
                </div>

                {!isSquashed && item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-mono font-semibold leading-none tabular-nums ${
                      item.badgeTone === 'amber'
                        ? 'bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300'
                        : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {isSquashed && item.badge !== undefined && item.badgeTone === 'amber' && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-[#09090f]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Live Overview Snapshot (expanded only) */}
        {!isSquashed && !loading && (
          <div className="px-3 pt-2">
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/75 dark:border-zinc-800/80 dark:bg-zinc-950/60 p-3 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Overview
              </p>

              <button
                type="button"
                onClick={() => {
                  onSelectTab('inbox');
                  if (isMobile) onCloseMobile();
                }}
                className="w-full flex items-center justify-between text-xs py-1 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  <span>Needs decision</span>
                </span>
                <span className="font-mono font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                  {pendingCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectTab('inbox');
                  if (isMobile) onCloseMobile();
                }}
                className="w-full flex items-center justify-between text-xs py-1 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>Ready to download</span>
                </span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums">
                  {approvedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectTab('sent');
                  if (isMobile) onCloseMobile();
                }}
                className="w-full flex items-center justify-between text-xs py-1 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  <span>Active sent</span>
                </span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums">
                  {activeSentCount}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom User & Theme Footer */}
      <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
        {user &&
          (isSquashed ? (
            <button
              type="button"
              onClick={onCopyHandle}
              title={`Copy @${user.handle}`}
              aria-label={`Copy @${user.handle}`}
              className="w-full flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 py-2 text-zinc-600 dark:text-zinc-300 transition cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          ) : (
            <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-950/70 p-2.5 space-y-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg border border-indigo-500/30 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                  {(user.displayName || user.handle).charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {user.displayName}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500 truncate">@{user.handle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onCopyHandle}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Copied handle</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-zinc-400" />
                    <span>Copy @handle</span>
                  </>
                )}
              </button>
            </div>
          ))}

        <div className={`flex items-center gap-2 ${isSquashed ? 'flex-col' : 'justify-between'}`}>
          <ThemeToggle compact={isSquashed} />

          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white/90 hover:border-rose-500/40 hover:bg-rose-500/10 text-zinc-500 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400 dark:hover:text-rose-300 transition cursor-pointer ${
              isSquashed ? 'w-full py-2' : 'flex-1 px-3 py-2 text-xs font-medium'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isSquashed && <span>Sign out</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Expandable / Squashable Left Panel */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 border-r border-zinc-200/80 bg-white/85 dark:border-zinc-800/80 dark:bg-[#09090f]/90 backdrop-blur-md transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderPanelContent(collapsed)}
      </aside>

      {/* Mobile Slide-over Left Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <aside className="relative z-50 w-68 max-w-[82vw] h-full border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#09090f] shadow-2xl animate-fade-in">
            {renderPanelContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
