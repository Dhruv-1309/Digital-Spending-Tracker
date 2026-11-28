import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { NavTab } from '../../types';
import { useAuth } from '../../hooks/useAuth';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { toUserFriendlyError } from '../../lib/errorMessages';
import { logger } from '../../lib/logger';
import { navigateTo } from '../../lib/routes';
import { Button } from '../ui/Button';
import { NavigationTabs } from './NavigationTabs';
import { BrandLogo } from '../common/BrandLogo';
import { FeedbackModal } from '../common/FeedbackModal';
import { ShortcutsModal } from './ShortcutsModal';
import { useTheme } from '../../hooks/useTheme';
import { MAIN_NAV_ITEMS } from './navItems';
import { prefetchTab } from '../../lib/prefetch';
import {
  PlusIcon,
  WifiOffIcon,
  LogOutIcon,
  MenuIcon,
  XIcon,
  PanelLeftIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
  AlertCircleIcon,
  SparklesIcon,
  SunIcon,
  MoonIcon,
} from '../icons';

export interface AppShellProps {
  children: React.ReactNode;
  onOpenProfile: () => void;
  defaultSidebarCollapsed?: boolean;
}

function getPageTitle(tab: NavTab): string {
  switch (tab) {
    case 'dashboard':
      return 'Dashboard';
    case 'transactions':
      return 'Transactions';
    case 'autopay':
      return 'Autopay';
    case 'analytics':
      return 'Analytics';
    case 'add-transaction':
      return 'Add Transaction';
    default:
      return 'Dashboard';
  }
}

/**
 * AppShell Component — Google Gemini Web-Browser Style Layout
 *
 * 1. Desktop (>= 1025px):
 *    - Expanded State (256px): Brand & hamburger toggle at top, prominent "+ New Transaction"
 *      capsule pill, smooth rounded-full navigation items with active accent styling,
 *      and full profile footer.
 *    - Collapsed State (68px Slim Rail): Centered hamburger button, centered circular "+" button,
 *      centered icon navigation with floating hover tooltips, and compact avatar button.
 * 2. Tablet & Phone (< 1025px):
 *    - Top bar has hamburger menu icon that slides out a Gemini-style drawer overlay with backdrop blur.
 *    - Also preserves one-thumb bottom tab navigation for quick mobile ergonomics.
 * 3. Keyboard Shortcuts:
 *    - Pressing 'N' when no input has focus triggers "+ New Transaction".
 *    - Pressing 'Ctrl+B' or 'Cmd+B' smoothly toggles the sidebar between expanded and collapsed rail.
 */
export function AppShell({ children, onOpenProfile, defaultSidebarCollapsed }: AppShellProps) {
  const { user, signOut, resendVerificationEmail, reloadUser, isDemoMode } = useAuth();
  const { currentTab, setCurrentTab, isOnline, transactions, isLoading, loadError } = useTracker();
  const { showToast } = useToast();

  const isDashboardEmpty =
    currentTab === 'dashboard' &&
    !isLoading &&
    !loadError &&
    (transactions?.length ?? 0) === 0;

  const useSecondaryTopbarAdd = isDashboardEmpty || currentTab === 'autopay';

  const [isResending, setIsResending] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();

  const handleResendVerification = async () => {
    try {
      setIsResending(true);
      await resendVerificationEmail();
      showToast(
        `Verification email sent to ${user?.email || 'your address'}. Please check your inbox.`,
        'success',
        5000,
      );
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Unable to send verification email. Please try again later.'), 'error');
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckVerification = async () => {
    try {
      setIsCheckingVerification(true);
      const refreshed = await reloadUser();
      if (refreshed?.emailVerified) {
        showToast('Email verified successfully! Thank you.', 'success', 4000);
      } else {
        showToast(
          'Your email is not verified yet. Please check your inbox or click Resend.',
          'info',
          4000,
        );
      }
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Unable to refresh verification status.'), 'error');
    } finally {
      setIsCheckingVerification(false);
    }
  };

  // Desktop sidebar collapsed state (persisted in localStorage or driven by URL param)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (defaultSidebarCollapsed !== undefined) return defaultSidebarCollapsed;
    try {
      if (typeof window !== 'undefined') {
        const hash = window.location.hash || '';
        const search = window.location.search || '';
        if (hash.includes('sidebar=collapsed') || search.includes('sidebar=collapsed')) {
          return true;
        }
        if (hash.includes('sidebar=expanded') || search.includes('sidebar=expanded')) {
          return false;
        }
        return localStorage.getItem('moneytracker_sidebar_collapsed') === 'true';
      }
    } catch (err: unknown) {
      logger.warn('Failed to access localStorage for initial sidebar collapsed state', err, { action: 'initSidebarCollapsed' });
      return false;
    }
    return false;
  });

  // Mobile drawer state (< 1025px) & focus management refs
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mobileDrawerCloseBtnRef = useRef<HTMLButtonElement>(null);
  const wasMobileDrawerOpenRef = useRef(false);

  useEffect(() => {
    if (isMobileDrawerOpen) {
      wasMobileDrawerOpenRef.current = true;
      const frame = requestAnimationFrame(() => {
        mobileDrawerCloseBtnRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
    if (wasMobileDrawerOpenRef.current) {
      wasMobileDrawerOpenRef.current = false;
      mobileMenuBtnRef.current?.focus();
    }
  }, [isMobileDrawerOpen]);

  useEffect(() => {
    if (!isMobileDrawerOpen) return;

    const handleDrawerTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !mobileDrawerRef.current) return;
      const focusable = mobileDrawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleDrawerTab);
    return () => window.removeEventListener('keydown', handleDrawerTab);
  }, [isMobileDrawerOpen]);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('moneytracker_sidebar_collapsed', String(next));
      } catch (err: unknown) {
        logger.warn('Failed to persist sidebar collapsed state to localStorage', err, { action: 'toggleSidebar' });
      }
      return next;
    });
  }, []);

  // Sync with URL query/hash changes if present
  useEffect(() => {
    const handleUrlChange = () => {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      if (hash.includes('sidebar=collapsed') || search.includes('sidebar=collapsed')) {
        setIsSidebarCollapsed(true);
      } else if (hash.includes('sidebar=expanded') || search.includes('sidebar=expanded')) {
        setIsSidebarCollapsed(false);
      }
    };
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('popstate', handleUrlChange);
    return () => {
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  // Keyboard shortcuts:
  // - Pressing 'N' when no input is focused opens add-transaction form
  // - Pressing 'Ctrl+B' or 'Cmd+B' toggles the sidebar
  // - Pressing 'Escape' closes the mobile drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileDrawerOpen) {
        setIsMobileDrawerOpen(false);
        return;
      }

      // Shortcuts modal: '?' or Shift+'/' (UX-22)
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      // Quick tab switching: 1 (Dashboard), 2 (Transactions), 3 (Autopay), 4 (Analytics)
      if (['1', '2', '3', '4'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        if (document.querySelector('dialog[open], [role="dialog"]')) return;

        e.preventDefault();
        const tabMap: Record<string, NavTab> = {
          '1': 'dashboard',
          '2': 'transactions',
          '3': 'autopay',
          '4': 'analytics',
        };
        setCurrentTab(tabMap[e.key]);
        return;
      }

      // Toggle sidebar shortcut: Ctrl+B or Cmd+B
      if ((e.key === 'b' || e.key === 'B') && (e.ctrlKey || e.metaKey)) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        toggleSidebar();
        return;
      }

      // Add transaction shortcut: 'N' or '+'
      if (e.key !== 'n' && e.key !== 'N' && e.key !== '+') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      // Do not trigger if any modal dialog is currently open
      if (document.querySelector('dialog[open], [role="dialog"]')) {
        return;
      }

      e.preventDefault();
      setCurrentTab('add-transaction');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setCurrentTab, toggleSidebar, isMobileDrawerOpen]);

  const userInitial = useMemo(() => {
    const raw = (user?.displayName || user?.email || 'U').trim();
    if (!raw) return 'U';
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      const first = seg.segment(raw)[Symbol.iterator]().next().value?.segment;
      if (first) return first.toLocaleUpperCase();
    }
    const chars = Array.from(raw);
    return (chars[0] || 'U').toLocaleUpperCase();
  }, [user]);

  const displayName = useMemo(() => {
    if (user?.displayName) return user.displayName;
    if (user?.email) return user.email.split('@')[0];
    return 'User';
  }, [user]);

  const pageTitle = getPageTitle(currentTab);
  const pageHeadingRef = useRef<HTMLHeadingElement>(null);
  const isFirstMountRef = useRef(true);

  useEffect(() => {
    // Dynamic document.title (UX-13)
    document.title = `${pageTitle} — PocketLog`;

    // Accessible route-change focus management (UX-13):
    // Focus the primary page heading on tab navigation so screen readers announce it
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    pageHeadingRef.current?.focus();
  }, [currentTab, pageTitle]);

  const handleNavigateLegal = useCallback(
    (path: string) => (e: React.MouseEvent) => {
      e.preventDefault();
      navigateTo(path);
    },
    [],
  );

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col font-sans selection:bg-accent-tint selection:text-ink">
      {/* ====================================================================
          Desktop Left Rail (1025px and wider) — Deep Forest-Charcoal Ledger Shell
          - Expanded: 256px wide with forest-charcoal surface, clean off-white nav links,
            refined active state, and profile/sign-out footer
          - Collapsed: 68px slim icon rail with keyboard & hover tooltips
          ==================================================================== */}
      <aside
        aria-label="Desktop Sidebar"
        style={{ top: 'var(--shell-top-offset, 0px)' }}
        className={`sidebar-forest hidden min-[1025px]:flex fixed inset-y-0 left-0 z-30 flex-col justify-between border-r border-[var(--auth-brand-border)] bg-[var(--auth-brand-bg)] text-[var(--auth-brand-ink)] transition-[width,padding] duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
          isSidebarCollapsed ? 'w-[68px] p-2 items-center' : 'w-[256px] p-3.5'
        }`}
      >
        <div className="flex flex-col gap-3 w-full">
          {/* Top Brand Lockup & Sidebar Toggle */}
          {isSidebarCollapsed ? (
            <div className="flex flex-col items-center pt-0.5 pb-2 border-b border-[var(--auth-brand-border)]/70 w-full">
              <div className="relative group flex items-center justify-center">
                <button
                  type="button"
                  data-testid="sidebar-collapse-btn"
                  onClick={toggleSidebar}
                  aria-label="Open sidebar"
                  title="Open sidebar (Ctrl+B)"
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-btn text-[var(--auth-brand-ink)] hover:bg-[var(--auth-brand-card-bg)] transition-[background-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="flex items-center justify-center transition-[opacity,transform] duration-150 group-hover:opacity-0 group-hover:scale-75 group-focus-within:opacity-0 group-focus-within:scale-75">
                    <BrandLogo variant="icon" surface="dark" size="md" alt="" className="shadow-1" />
                  </span>

                  <span className="absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-150 opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 text-[var(--auth-brand-ink)]">
                    <PanelLeftOpenIcon size={18} aria-hidden="true" />
                  </span>
                </button>

                <span className="absolute left-full ml-3 px-2.5 py-1.5 text-xs font-medium text-[var(--auth-brand-ink)] bg-[var(--auth-brand-card-bg)] border border-[var(--auth-brand-border)] rounded-btn shadow-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50">
                  Open sidebar
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1 pt-0.5 pb-3 border-b border-[var(--auth-brand-border)]/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo variant="icon" surface="dark" size="md" alt="" className="shadow-1" />
                <div className="min-w-0">
                  <span className="font-display text-sm font-semibold tracking-tight text-[var(--auth-brand-ink)] block leading-tight truncate">
                    PocketLog
                  </span>
                  <span className="text-[11px] text-[var(--auth-brand-ink-muted)] block leading-tight truncate">
                    Track daily. Spend clearly.
                  </span>
                </div>
              </div>

              <div className="relative group shrink-0">
                <button
                  type="button"
                  data-testid="sidebar-collapse-btn"
                  onClick={toggleSidebar}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar (Ctrl+B)"
                  className="flex h-9 w-9 items-center justify-center rounded-btn text-[var(--auth-brand-ink-muted)] hover:text-[var(--auth-brand-ink)] hover:bg-[var(--auth-brand-card-bg)] transition-[color,background-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <PanelLeftIcon size={18} aria-hidden="true" />
                </button>

                <span className="absolute left-full ml-3 px-2.5 py-1.5 text-xs font-medium text-[var(--auth-brand-ink)] bg-[var(--auth-brand-card-bg)] border border-[var(--auth-brand-border)] rounded-btn shadow-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50">
                  Collapse sidebar
                </span>
              </div>
            </div>
          )}

          {/* Navigation Items (Dashboard, Transactions, Autopay, Analytics) */}
          {isSidebarCollapsed ? (
            <nav aria-label="Desktop Navigation" className="flex flex-col gap-1.5 items-center w-full mt-1">
              {MAIN_NAV_ITEMS.map((item) => {
                const isActive = currentTab === item.id;
                const IconComponent = item.icon;

                return (
                  <div key={item.id} className="relative group flex justify-center w-full">
                    <button
                      type="button"
                      data-tab={item.id}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setCurrentTab(item.id)}
                      onMouseEnter={() => prefetchTab(item.id)}
                      onFocus={() => prefetchTab(item.id)}
                      aria-label={item.label}
                      className={`flex h-10 w-10 items-center justify-center rounded-btn transition-[background-color,color,border-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isActive
                          ? 'bg-accent-tint text-[var(--auth-brand-icon)] border border-[var(--auth-brand-border)] shadow-1 font-semibold'
                          : 'text-[var(--auth-brand-ink-muted)] border border-transparent hover:bg-[var(--auth-brand-card-bg)]/60 hover:text-[var(--auth-brand-ink)]'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          data-testid="active-accent-bar"
                          className="sr-only"
                        />
                      )}
                      <IconComponent
                        size={19}
                        className={
                          isActive
                            ? 'text-[var(--auth-brand-icon)]'
                            : 'text-[var(--auth-brand-ink-muted)] group-hover:text-[var(--auth-brand-ink)]'
                        }
                      />
                    </button>
                    <span className="absolute left-full ml-3 px-2.5 py-1.5 text-xs font-medium text-[var(--auth-brand-ink)] bg-[var(--auth-brand-card-bg)] border border-[var(--auth-brand-border)] rounded-btn shadow-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </nav>
          ) : (
            <nav aria-label="Desktop Navigation" className="flex flex-col gap-1 w-full">
              {MAIN_NAV_ITEMS.map((item) => {
                const isActive = currentTab === item.id;
                const IconComponent = item.icon;

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-tab={item.id}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setCurrentTab(item.id)}
                    onMouseEnter={() => prefetchTab(item.id)}
                    onFocus={() => prefetchTab(item.id)}
                    className={`group relative flex h-10 w-full items-center gap-3 rounded-btn px-3 text-sm font-medium transition-[background-color,color,border-color,transform] duration-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isActive
                        ? 'bg-accent-tint text-[var(--auth-brand-ink)] border border-[var(--auth-brand-border)] shadow-1 font-semibold'
                        : 'text-[var(--auth-brand-ink-muted)] border border-transparent hover:bg-[var(--auth-brand-card-bg)]/60 hover:text-[var(--auth-brand-ink)]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        data-testid="active-accent-bar"
                        className="absolute left-1 top-2 bottom-2 w-[3px] rounded-full bg-accent"
                      />
                    )}
                    <IconComponent
                      size={18}
                      className={
                        isActive
                          ? 'text-[var(--auth-brand-icon)] shrink-0'
                          : 'text-[var(--auth-brand-ink-muted)] group-hover:text-[var(--auth-brand-ink)] shrink-0 transition-colors duration-fast'
                      }
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Clean User Profile & Sign-Out Footer */}
        {isSidebarCollapsed ? (
          <div className="border-t border-[var(--auth-brand-border)] pt-3 mt-auto flex flex-col gap-2 items-center w-full">
            <div className="relative group flex justify-center">
              <button
                id="profileBtn"
                type="button"
                onClick={onOpenProfile}
                aria-label="Open profile settings"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--auth-brand-mark-bg)] border border-[var(--auth-brand-border)] font-display text-sm font-semibold text-[var(--auth-brand-ink)] hover:border-[var(--auth-brand-icon)] transition-[border-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {userInitial}
              </button>
              <span
                role="tooltip"
                className="absolute left-full ml-3 px-2.5 py-1.5 text-xs font-medium text-[var(--auth-brand-ink)] bg-[var(--auth-brand-card-bg)] border border-[var(--auth-brand-border)] rounded-btn shadow-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50"
              >
                Settings
              </span>
            </div>

            <div className="relative group flex justify-center">
              <button
                id="signOutBtn"
                type="button"
                onClick={() => signOut()}
                aria-label="Sign out"
                className="flex h-10 w-10 items-center justify-center rounded-btn text-[var(--auth-brand-ink-muted)] hover:text-[#FCA5A5] hover:bg-[#3B1B19] transition-[color,background-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <LogOutIcon size={18} aria-hidden="true" />
              </button>
              <span
                role="tooltip"
                className="absolute left-full ml-3 px-2.5 py-1.5 text-xs font-medium text-[var(--auth-brand-ink)] bg-[var(--auth-brand-card-bg)] border border-[var(--auth-brand-border)] rounded-btn shadow-2 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50"
              >
                Sign out
              </span>
            </div>
          </div>
        ) : (
          <div className="border-t border-[var(--auth-brand-border)] pt-3 mt-auto flex flex-col gap-1.5 w-full">
            <button
              id="profileBtn"
              type="button"
              onClick={onOpenProfile}
              aria-label="Open profile settings"
              className="group flex w-full items-center gap-3 rounded-btn p-2 hover:bg-[var(--auth-brand-card-bg)]/80 transition-[background-color,transform] duration-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent text-left"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--auth-brand-mark-bg)] border border-[var(--auth-brand-border)] font-display text-sm font-semibold text-[var(--auth-brand-ink)]">
                {userInitial}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium text-[var(--auth-brand-ink)] leading-snug">
                  {displayName}
                </p>
                <p id="userEmail" className="truncate text-xs text-[var(--auth-brand-ink-muted)] leading-snug">
                  {user?.email || ''}
                </p>
              </div>
              <SettingsIcon size={16} className="text-[var(--auth-brand-ink-muted)] group-hover:text-[var(--auth-brand-ink)] shrink-0 transition-colors duration-fast" aria-hidden="true" />
            </button>

            <button
              id="signOutBtn"
              type="button"
              onClick={() => signOut()}
              aria-label="Sign out"
              className="flex min-h-[40px] w-full items-center gap-3 rounded-btn px-3 py-2 text-xs font-medium text-[var(--auth-brand-ink-muted)] hover:text-[#FCA5A5] hover:bg-[#3B1B19] transition-[color,background-color,transform] duration-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <LogOutIcon size={16} className="shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </aside>

      {/* ====================================================================
          Top Bar (Title, Offline chip, Sparkles, Theme Toggle, Add transaction)
          ==================================================================== */}
      <header
        aria-label="App Header"
        style={{ top: 'var(--shell-top-offset, 0px)' }}
        className={`fixed top-0 right-0 left-0 h-16 z-20 bg-surface/95 backdrop-blur-sm border-b border-line flex items-center justify-between px-3 sm:px-6 lg:px-8 transition-[left] duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
          isSidebarCollapsed ? 'min-[1025px]:left-[68px]' : 'min-[1025px]:left-[256px]'
        }`}
      >
        {/* Left: Mobile Hamburger (< 1025px) and Page Title */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            ref={mobileMenuBtnRef}
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={isMobileDrawerOpen}
            onClick={() => setIsMobileDrawerOpen(true)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-btn text-ink-2 hover:text-ink hover:bg-surface-2 transition-[color,background-color,transform] duration-fast active:scale-[0.97] min-[1025px]:hidden shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <MenuIcon size={20} aria-hidden="true" />
          </button>

          <h1
            id="pageHeading"
            ref={pageHeadingRef}
            tabIndex={-1}
            className="font-display text-lg sm:text-2xl font-semibold text-ink tracking-tight truncate focus:outline-none"
          >
            {pageTitle}
          </h1>
        </div>

        {/* Right: Offline Chip, Dark-Mode Toggle, Add Transaction, Mobile Profile */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {!isOnline && (
            <div
              id="offlineChip"
              role="status"
              data-testid="sync-status-indicator"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-chip text-xs font-medium bg-warning-tint text-warning border border-warning/30"
            >
              <WifiOffIcon size={14} className="shrink-0" aria-hidden="true" />
              <span>Offline</span>
            </div>
          )}

          {/* Dark / Light Theme Toggle */}
          <button
            id="themeToggleBtn"
            data-testid="theme-toggle-btn"
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-btn text-ink-2 hover:text-ink hover:bg-surface-2 transition-[color,background-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
          >
            {resolvedTheme === 'dark' ? (
              <SunIcon size={18} className="text-warning" aria-hidden="true" />
            ) : (
              <MoonIcon size={18} aria-hidden="true" />
            )}
          </button>

          {/* Add Transaction Button (hidden when already on add-transaction; yields to secondary when page CTA owns primary) */}
          {currentTab !== 'add-transaction' && (
            <Button
              variant={useSecondaryTopbarAdd ? 'secondary' : 'primary'}
              size="md"
              onClick={() => setCurrentTab('add-transaction')}
              className="flex items-center gap-1.5 sm:gap-2 max-sm:px-3"
              aria-label="Add transaction (Press N)"
            >
              <PlusIcon size={17} aria-hidden="true" />
              <span className="hidden sm:inline">Add transaction</span>
              <span className="sm:hidden">Add</span>
              <kbd
                className={`hidden lg:inline-flex items-center justify-center ml-0.5 px-1.5 py-0.5 text-[11px] font-sans font-semibold leading-none rounded-chip ${
                  useSecondaryTopbarAdd
                    ? 'bg-surface-2 text-ink-2 border border-line'
                    : 'bg-[var(--accent-ink)]/15 text-[var(--accent-ink)] border border-[var(--accent-ink)]/25'
                }`}
              >
                N
              </kbd>
            </Button>
          )}

          {/* Mobile Profile Entry */}
          <button
            id="mobileProfileBtn"
            type="button"
            onClick={onOpenProfile}
            aria-label="Open mobile profile settings"
            className="min-[1025px]:hidden flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--auth-accent-tint)] border border-[var(--auth-accent)]/25 text-[var(--accent-link)] font-display text-sm font-semibold hover:border-accent transition-[border-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {userInitial}
          </button>
        </div>
      </header>

      {/* ====================================================================
          Mobile Slide-in Drawer (< 1025px) — Deep Forest-Charcoal Shell
          ==================================================================== */}
      {isMobileDrawerOpen && (
        <div className="min-[1025px]:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-xs animate-fadeIn"
            onClick={() => setIsMobileDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Sheet */}
          <div
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Menu"
            className="sidebar-forest relative w-[280px] max-w-[85vw] bg-[var(--auth-brand-bg)] text-[var(--auth-brand-ink)] h-full shadow-3 border-r border-[var(--auth-brand-border)] p-4 flex flex-col justify-between animate-drawerIn z-10"
          >
            <div className="flex flex-col gap-3">
              {/* Drawer Header with Brand & Close Button */}
              <div className="flex items-center justify-between pb-3 border-b border-[var(--auth-brand-border)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandLogo variant="icon" surface="dark" size="md" alt="" className="shadow-1" />
                  <div className="min-w-0">
                    <span className="font-display text-base font-semibold text-[var(--auth-brand-ink)] block leading-tight truncate">
                      PocketLog
                    </span>
                    <span className="text-xs text-[var(--auth-brand-ink-muted)] block leading-tight truncate">
                      Track daily. Spend clearly.
                    </span>
                  </div>
                </div>
                <button
                  ref={mobileDrawerCloseBtnRef}
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-btn text-[var(--auth-brand-ink-muted)] hover:text-[var(--auth-brand-ink)] hover:bg-[var(--auth-brand-card-bg)] transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <XIcon size={18} aria-hidden="true" />
                </button>
              </div>

              {/* Mobile Drawer Navigation Items */}
              <nav aria-label="Mobile Drawer Navigation" className="flex flex-col gap-1 mt-1">
                {MAIN_NAV_ITEMS.map((item) => {
                  const isActive = currentTab === item.id;
                  const IconComponent = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        setCurrentTab(item.id);
                        setIsMobileDrawerOpen(false);
                      }}
                      className={`relative flex min-h-[44px] w-full items-center gap-3 rounded-btn px-3 text-sm font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isActive
                          ? 'bg-accent-tint text-[var(--auth-brand-ink)] border border-[var(--auth-brand-border)] font-semibold'
                          : 'text-[var(--auth-brand-ink-muted)] border border-transparent hover:bg-[var(--auth-brand-card-bg)]/60 hover:text-[var(--auth-brand-ink)]'
                      }`}
                    >
                      <IconComponent
                        size={19}
                        className={isActive ? 'text-[var(--auth-brand-icon)] shrink-0' : 'text-[var(--auth-brand-ink-muted)] shrink-0'}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Clean Mobile Drawer Profile & Sign-Out Footer */}
            <div className="border-t border-[var(--auth-brand-border)] pt-3 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenProfile();
                  setIsMobileDrawerOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-btn p-2 hover:bg-[var(--auth-brand-card-bg)]/80 transition-colors duration-fast text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--auth-brand-mark-bg)] border border-[var(--auth-brand-border)] font-display text-sm font-semibold text-[var(--auth-brand-ink)]">
                  {userInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--auth-brand-ink)]">{displayName}</p>
                  <p className="truncate text-xs text-[var(--auth-brand-ink-muted)]">{user?.email || ''}</p>
                </div>
                <SettingsIcon size={16} className="text-[var(--auth-brand-ink-muted)] shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  signOut();
                  setIsMobileDrawerOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-btn px-3 py-2 text-xs font-medium text-[var(--auth-brand-ink-muted)] hover:text-[#FCA5A5] hover:bg-[#3B1B19] transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <LogOutIcon size={16} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          Main Content Area (160ms CSS Cross-Fade on Route Change)
          ==================================================================== */}
      <main
        style={{ paddingTop: 'calc(4rem + var(--shell-top-offset, 0px))' }}
        className={`flex-1 w-full pt-16 pb-20 min-[1025px]:pb-10 transition-[padding-left] duration-200 ease-[cubic-bezier(0.2,0,0,1)] flex flex-col ${
          isSidebarCollapsed ? 'min-[1025px]:pl-[68px]' : 'min-[1025px]:pl-[256px]'
        }`}
      >
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex-1 flex flex-col justify-between">
          {/* Demo Mode Notice Banner (WEB-14) */}
          {isDemoMode && (
            <div
              id="demoModeBanner"
              role="alert"
              className="mb-6 p-3.5 sm:p-4 rounded-card bg-[var(--auth-accent-tint)] border border-[var(--auth-accent)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-ink"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SparklesIcon size={18} className="text-[var(--accent-link)] shrink-0" aria-hidden="true" />
                <span>
                  <strong>Interactive Demo Mode:</strong> Exploring with sample personal finance records. Changes exist in session memory only.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  id="demoExitOrSignUpBtn"
                  onClick={signOut}
                >
                  Create Account / Exit
                </Button>
              </div>
            </div>
          )}

          {/* Email Verification Banner (AUTH-4) */}
          {user && user.email && user.emailVerified === false && (
            <div
              id="emailVerificationBanner"
              role="alert"
              className="mb-6 p-3.5 sm:p-4 rounded-card bg-warning-tint border border-warning/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-ink"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <AlertCircleIcon size={18} className="text-warning shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="break-words">
                  Please verify your email address (<strong>{user.email}</strong>) to secure your account.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  id="resendVerificationBtn"
                  disabled={isResending}
                  onClick={handleResendVerification}
                >
                  {isResending ? 'Sending...' : 'Resend email'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  id="checkVerificationBtn"
                  disabled={isCheckingVerification}
                  onClick={handleCheckVerification}
                >
                  {isCheckingVerification ? 'Checking...' : "I've verified"}
                </Button>
              </div>
            </div>
          )}

          <div key={currentTab} className="route-fade-content w-full flex-1">
            {children}
          </div>

          {/* ====================================================================
              Footer with Terms, Privacy, Help, Feedback & Shortcuts (Single source of truth)
              ==================================================================== */}
          <footer
            id="websiteFooter"
            aria-label="Website Footer"
            className="mt-12 pt-6 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-3"
          >
            <div>
              <span>PocketLog &middot; Track daily. Spend clearly.</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
              <a
                href="/terms"
                onClick={handleNavigateLegal('/terms')}
                className="hover:text-ink transition-colors hover:underline font-medium"
              >
                Terms
              </a>
              <span aria-hidden="true">&middot;</span>
              <a
                href="/privacy"
                onClick={handleNavigateLegal('/privacy')}
                className="hover:text-ink transition-colors hover:underline font-medium"
              >
                Privacy
              </a>
              <span aria-hidden="true">&middot;</span>
              <a
                href="/help"
                onClick={handleNavigateLegal('/help')}
                className="hover:text-ink transition-colors hover:underline font-medium"
              >
                Help
              </a>
              <span aria-hidden="true">&middot;</span>
              <button
                id="feedbackBtn"
                type="button"
                onClick={() => setIsFeedbackOpen(true)}
                className="hover:text-ink transition-colors hover:underline font-medium"
              >
                Feedback
              </button>
              <span aria-hidden="true">&middot;</span>
              <button
                id="shortcutsBtn"
                type="button"
                onClick={() => setIsShortcutsOpen(true)}
                className="hover:text-ink transition-colors hover:underline font-medium"
              >
                Shortcuts
              </button>
            </div>
          </footer>
        </div>
      </main>

      {/* ====================================================================
          Tablet & Phone Bottom Tab Bar (< 1025px)
          ==================================================================== */}
      <NavigationTabs />

      {/* In-App Feedback Dialog (WEB-5) */}
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      {/* Keyboard Shortcuts Dialog (UX-22) */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}

export default AppShell;
