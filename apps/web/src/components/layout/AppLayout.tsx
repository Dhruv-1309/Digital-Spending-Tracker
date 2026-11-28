import { useState, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useTracker } from '../../hooks/useTracker';
import { getTabFromRoute, isLoginRoute, isSafeRelativeRedirect, isValidNavTab, navigateTo } from '../../lib/routes';
import { ToastContainer } from '../common/ToastContainer';
import { ConfirmModal } from '../common/ConfirmModal';
import { AuthModal } from '../auth/AuthModal';
import { AppShell } from './AppShell';
import { BrandLogo } from '../common/BrandLogo';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { DashboardTab } from '../dashboard/DashboardTab';
import { ProfileModal } from '../profile/ProfileModal';
import { OnboardingModal } from '../onboarding/OnboardingModal';

// Route-level lazy loading for secondary tabs (PERF-2)
const AddTransactionTab = lazy(() =>
  import('../transactions/AddTransactionTab').then((m) => ({ default: m.AddTransactionTab }))
);
const TransactionsTab = lazy(() =>
  import('../transactions/TransactionsTab').then((m) => ({ default: m.TransactionsTab }))
);
const AutopayTab = lazy(() =>
  import('../autopay/AutopayTab').then((m) => ({ default: m.AutopayTab }))
);
const AnalyticsTab = lazy(() =>
  import('../analytics/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab }))
);

function TabLoadingFallback() {
  return (
    <div
      className="w-full py-16 flex flex-col items-center justify-center gap-3 animate-pulse"
      role="status"
      aria-label="Loading view"
    >
      <BrandLogo variant="icon" size="md" alt="" className="opacity-90" />
      <div className="flex items-center gap-2">
        <div className="w-4 h-4 rounded-full border-2 border-line-strong border-t-accent animate-spin" />
        <span className="text-xs text-ink-3">Loading PocketLog view...</span>
      </div>
    </div>
  );
}

/**
 * AppLayout (Phase 3 App Shell)
 * Wraps all existing screens inside the AppShell component without modifying
 * individual screen content yet. Swapped ToastContainer and ConfirmModal to
 * the new Toast and ConfirmDialog primitives while preserving context APIs.
 */
export function AppLayout() {
  const { user } = useAuth();
  const { currentTab, setCurrentTab, transactions, autopays, isLoading } = useTracker();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  // Immediately redirect authenticated users off /login or ?redirect= URLs using replaceState
  // so Dashboard never renders under /login (post-login or active 15-day session).
  useLayoutEffect(() => {
    if (!user || typeof window === 'undefined') return;

    const { pathname, hash, search } = window.location;
    const onLoginUrl = isLoginRoute(pathname, hash);
    const searchParams = new URLSearchParams(search);
    const rawRedirect = searchParams.get('redirect');
    const hasRedirectParam = searchParams.has('redirect');

    let storedTab: ReturnType<typeof getTabFromRoute> = null;
    try {
      const stored = sessionStorage.getItem('post_login_redirect');
      if (stored && isValidNavTab(stored)) {
        storedTab = stored;
      }
      if (stored !== null) {
        sessionStorage.removeItem('post_login_redirect');
      }
    } catch {
      // ignore sessionStorage error
    }

    const tabFromUrl = getTabFromRoute(pathname, hash, search);
    const targetTab = storedTab || tabFromUrl;

    if (targetTab && targetTab !== 'dashboard') {
      if (currentTab !== targetTab) {
        setCurrentTab(targetTab);
      }
      const targetPath = `/${targetTab}`;
      if (onLoginUrl || hasRedirectParam || pathname !== targetPath) {
        navigateTo(targetPath, { replace: true });
      }
      return;
    }

    if (rawRedirect && isSafeRelativeRedirect(rawRedirect)) {
      const normalized = rawRedirect.startsWith('/') ? rawRedirect : `/${rawRedirect}`;
      const cleanNormalized = normalized.replace(/\/+$/, '') || '/';
      const dest =
        cleanNormalized === '/dashboard' ||
        cleanNormalized === '/login' ||
        cleanNormalized === '/signin'
          ? '/'
          : normalized;
      if (pathname + search + hash !== dest) {
        navigateTo(dest, { replace: true });
      }
      return;
    }

    if (onLoginUrl || hasRedirectParam) {
      navigateTo('/', { replace: true });
    }
  }, [user, currentTab, setCurrentTab]);

  // First-run onboarding check (UX-16):
  // Prompt 3-step setup or sample data walkthrough for accounts with zero transactions/autopays
  useEffect(() => {
    if (user && !isLoading) {
      try {
        const isDismissed = localStorage.getItem(`moneytracker_onboarding_dismissed_${user.uid}`) === 'true';
        if (!isDismissed && transactions.length === 0 && autopays.length === 0) {
          setIsOnboardingOpen(true);
        }
      } catch {
        // ignore localStorage access error
      }
    }
  }, [user, isLoading, transactions.length, autopays.length]);

  // Dynamic document.title when unauthenticated (UX-13)
  useEffect(() => {
    if (!user && typeof document !== 'undefined') {
      document.title = 'Sign In — PocketLog';
    }
  }, [user]);

  // Protected route deep-linking: preserve intended route on sign-out and reflect redirect param (AUTH-12)
  useEffect(() => {
    if (!user && typeof window !== 'undefined') {
      const targetTab = getTabFromRoute(window.location.pathname, window.location.hash, window.location.search);
      if (targetTab && targetTab !== 'dashboard') {
        try {
          sessionStorage.setItem('post_login_redirect', targetTab);
        } catch {
          // ignore session quota error
        }
        const searchParams = new URLSearchParams(window.location.search);
        if (!searchParams.get('redirect')) {
          try {
            window.history.replaceState({}, '', `/?redirect=/${targetTab}`);
          } catch {
            // ignore pushState error
          }
        }
      }
    }
  }, [user]);

  return (
    <>
      <ToastContainer />
      <ConfirmModal />

      {!user ? (
        <AuthModal />
      ) : (
        <>
          <AppShell onOpenProfile={() => setIsProfileOpen(true)}>
            <div id="appContainer" className="w-full">
              <ErrorBoundary>
                {currentTab === 'dashboard' && <DashboardTab />}
                <Suspense fallback={<TabLoadingFallback />}>
                  {currentTab === 'add-transaction' && <AddTransactionTab />}
                  {currentTab === 'transactions' && <TransactionsTab />}
                  {currentTab === 'autopay' && <AutopayTab />}
                  {currentTab === 'analytics' && <AnalyticsTab />}
                </Suspense>
              </ErrorBoundary>
            </div>
          </AppShell>

          <ProfileModal
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
          />

          <OnboardingModal
            isOpen={isOnboardingOpen}
            onClose={() => setIsOnboardingOpen(false)}
          />
        </>
      )}
    </>
  );
}

export default AppLayout;
