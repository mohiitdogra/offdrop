import { useEffect } from 'react';
import {
  ArrowUpFromLine,
  Check,
  Copy,
  Inbox,
  LifeBuoy,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  User,
  X,
} from 'lucide-react';
import type { UserDto } from '../../types/api';
import { BrandLogo, BrandMark } from '../brandLogo/BrandLogo';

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
  totalSentCount,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const primaryNav: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof Inbox;
    count?: number;
    urgent?: boolean;
  }> = [
    {
      id: 'inbox',
      label: 'Inbox',
      icon: Inbox,
      count: !loading && pendingCount > 0 ? pendingCount : undefined,
      urgent: true,
    },
    {
      id: 'send',
      label: 'Send Drop',
      icon: ArrowUpFromLine,
    },
    {
      id: 'sent',
      label: 'Sent',
      icon: Send,
      count: !loading && totalSentCount > 0 ? totalSentCount : undefined,
    },
  ];

  const secondaryNav: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof LifeBuoy;
  }> = [
    { id: 'support', label: 'Support', icon: LifeBuoy },
    { id: 'creator', label: 'Creator', icon: User },
  ];

  const renderNavItem = (
    item: {
      id: DashboardTab;
      label: string;
      icon: typeof Inbox;
      count?: number;
      urgent?: boolean;
    },
    isSquashed: boolean,
    isMobile: boolean
  ) => {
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
        className={`relative w-full flex items-center rounded-lg text-[13px] transition cursor-pointer ${
          isSquashed ? 'justify-center h-9 px-0' : 'justify-between h-9 px-2.5'
        } ${
          active
            ? 'bg-zinc-100 text-zinc-950 font-medium dark:bg-zinc-800/80 dark:text-zinc-50'
            : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/40 dark:hover:text-zinc-100'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className="h-4 w-4 shrink-0" />
          {!isSquashed && <span className="truncate">{item.label}</span>}
        </span>

        {!isSquashed && item.count !== undefined && (
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums ${
              item.urgent
                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                : 'text-zinc-400 dark:text-zinc-500'
            }`}
          >
            {item.urgent && (
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            )}
            {item.count}
          </span>
        )}

        {isSquashed && item.count !== undefined && item.urgent && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-amber-500"
          />
        )}
      </button>
    );
  };

  const renderPanelContent = (isSquashed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Top Brand Header */}
      <div
        className={`flex items-center border-b border-zinc-200/80 dark:border-zinc-800/80 h-14 shrink-0 ${
          isSquashed ? 'justify-center px-2' : 'justify-between px-3.5'
        }`}
      >
        {isSquashed ? (
          <button
            type="button"
            onClick={() => onSelectTab('inbox')}
            title="offDrop Inbox"
            aria-label="Go to Inbox"
            className="flex items-center justify-center rounded-lg p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition cursor-pointer"
          >
            <BrandMark size="xs" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSelectTab('inbox');
              if (isMobile) onCloseMobile();
            }}
            className="text-left focus-visible:rounded-lg cursor-pointer"
          >
            <BrandLogo size="xs" />
          </button>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !isSquashed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/60 transition cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Workspace navigation" className="px-2.5 pt-3 space-y-0.5 flex-1">
        {isSquashed && !isMobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-full h-9 mb-2 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/60 transition cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {primaryNav.map((item) => renderNavItem(item, isSquashed, isMobile))}

        <div className="my-3 border-t border-zinc-200/80 dark:border-zinc-800/80" />

        {secondaryNav.map((item) => renderNavItem(item, isSquashed, isMobile))}
      </nav>

      {/* Bottom Account Footer */}
      <div className="p-2.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1">
        {user &&
          (isSquashed ? (
            <button
              type="button"
              onClick={onCopyHandle}
              title={copied ? 'Copied!' : `Copy @${user.handle}`}
              aria-label={`Copy @${user.handle}`}
              className="w-full h-9 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60 transition cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCopyHandle}
              title="Click to copy your @handle"
              className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-7 w-7 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 flex items-center justify-center text-[11px] font-mono font-semibold shrink-0">
                  {(user.displayName || user.handle).charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate leading-tight">
                    {user.displayName}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500 truncate leading-tight mt-0.5">
                    @{user.handle}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 shrink-0">
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </span>
            </button>
          ))}

        <button
          type="button"
          onClick={onLogout}
          title={isSquashed ? 'Sign out' : undefined}
          aria-label="Sign out"
          className={`w-full h-9 flex items-center rounded-lg text-[13px] text-zinc-500 hover:text-rose-600 hover:bg-rose-500/8 dark:text-zinc-400 dark:hover:text-rose-400 transition cursor-pointer ${
            isSquashed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isSquashed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 border-r border-zinc-200/90 bg-white dark:border-zinc-800/80 dark:bg-[#0D0D10] transition-[width] duration-200 ease-out ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderPanelContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-black/40"
          />
          <aside className="relative z-50 w-64 max-w-[82vw] h-full border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#0D0D10] animate-fade-in">
            {renderPanelContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
