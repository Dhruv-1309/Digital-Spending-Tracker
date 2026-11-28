import React, { useState, useMemo, useEffect, useRef, useContext } from 'react';
import { AuthContext } from '../../context/authContextDef';
import { signOutUser } from '../../services/auth';
import { navigateTo } from '../../lib/routes';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { useCountUp } from '../../hooks/useCountUp';
import { WeeklyActivityChart } from './WeeklyActivityChart';
import { CategoryBudgetModal } from '../budget/CategoryBudgetModal';
import { SavingsGoalsModal } from '../savings/SavingsGoalsModal';
import {
  getCurrentMonthExpenses,
  getCurrentMonthRange,
  evaluateBudgetStatus,
  calculateSafeToSpendToday,
} from '../../lib/budget';
import { detectSpendingAnomalies } from '../../lib/anomalies';
import { formatCurrency, formatCalendarDate } from '../../lib/formatters';
import { validateBudgetGoalForm } from '../../lib/validation';
import { toUserFriendlyError } from '../../lib/errorMessages';
import {
  Card,
  Button,
  TextInput,
  Badge,
  Banner,
  ProgressBar,
  EmptyState,
  Skeleton,
} from '../ui';
import {
  ArrowUpIcon,
  ArrowDownIcon,
  ClockIcon,
  BarChartIcon,
  EditIcon,
  SaveIcon,
  TrashIcon,
  AlertCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  TagIcon,
  FlameIcon,
  InfoIcon,
} from '../icons';

/**
 * Quiet, minimal 3-column summary row rendered above the EmptyState card
 * so an empty workspace feels grounded rather than blank.
 */
function EmptySummaryRow() {
  const zeroAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(0);
  const summaryItems = [
    { label: 'Net Balance', caption: 'All-time', value: zeroAmount },
    { label: 'Income', caption: 'This month', value: zeroAmount },
    { label: 'Expenses', caption: 'This month', value: zeroAmount },
  ] as const;

  return (
    <section
      aria-label="Account summary"
      className="bg-surface border border-line rounded-card shadow-1 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line"
    >
      {summaryItems.map((item) => (
        <div key={item.label} className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="flex items-center gap-2 sm:justify-between sm:mb-1">
            <span className="text-xs font-medium text-ink-2">{item.label}</span>
            <span className="text-[11px] text-ink-3">{item.caption}</span>
          </div>
          <div className="font-display text-xl sm:text-2xl font-semibold tabular-nums text-ink">
            {item.value}
          </div>
        </div>
      ))}
    </section>
  );
}

/**
 * Loading Skeleton Layout for Dashboard
 * Skeletons that match the final layout for the hero, micro-insights, budget, chart, and rows.
 */
function DashboardSkeleton() {
  return (
    <div className="max-w-6xl mx-auto w-full flex flex-col gap-6">
      {/* Hero Card Skeleton */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Skeleton variant="text" width={120} height={16} className="mb-2" />
            <Skeleton variant="rectangular" width={220} height={48} className="rounded-card" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton variant="rectangular" width={130} height={36} className="rounded-chip" />
            <Skeleton variant="rectangular" width={130} height={36} className="rounded-chip" />
          </div>
        </div>
      </Card>

      {/* 3-Column Micro-Insights Capsules Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="p-4 flex flex-col gap-2">
            <Skeleton variant="text" width={100} height={14} />
            <Skeleton variant="rectangular" width={140} height={28} className="rounded-btn" />
            <Skeleton variant="text" width={120} height={12} />
          </Card>
        ))}
      </div>

      {/* Budget Goal Skeleton */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <Skeleton variant="text" width={160} height={20} />
          <Skeleton variant="rectangular" width={84} height={32} className="rounded-btn" />
        </div>
        <Skeleton variant="rectangular" height={8} className="w-full rounded-full mb-3" />
        <div className="flex justify-between">
          <Skeleton variant="text" width={140} height={14} />
          <Skeleton variant="text" width={100} height={14} />
        </div>
      </Card>

      {/* Grid: Chart & Rows Skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 xl:col-span-8 p-5 sm:p-6">
          <Skeleton variant="text" width={140} height={20} className="mb-4" />
          <Skeleton variant="rectangular" height={260} className="w-full rounded-btn" />
        </Card>
        <Card className="lg:col-span-5 xl:col-span-4 p-5 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <Skeleton variant="text" width={150} height={20} />
            <Skeleton variant="text" width={60} height={16} />
          </div>
          <div className="flex flex-col gap-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <Skeleton variant="circular" width={28} height={28} />
                  <div className="flex flex-col gap-1">
                    <Skeleton variant="text" width={80} height={14} />
                    <Skeleton variant="text" width={100} height={10} />
                  </div>
                </div>
                <Skeleton variant="text" width={60} height={16} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/**
 * Dashboard Screen (SPEC Section 3, 4, 5 & 6)
 * - Hero Card: Current balance as largest figure in display font, tabular nums, Indian grouping,
 *   useCountUp hook (800ms ease-out) animating from previous value, final value in DOM immediately.
 *   Beside figure, two chips for month's income and expenses.
 *   Subtle decorative Haikei fluid geometry background overlay.
 * - Micro-Insight Stat Capsules: Net savings, Top category, and Daily burn rate.
 * - Budget section: ProgressBar with threshold tick, 3-color behavior, label showing spent of limit and %,
 *   edit limit ghost button revealing form in place with CSS grid 0fr->1fr.
 * - Anomaly banner above hero when present using Banner with Approve and Dismiss actions.
 * - Weekly activity chart in a Card with title, restyled from tokens, custom HTML tooltip,
 *   600ms easeOutQuart animation on first render only, visually hidden data table for screen readers.
 * - Recent transactions: 5 compact rows, income amounts green with plus sign, expenses in ink,
 *   Badge for category, delete icon button, View all link to Transactions.
 * - Loading (skeletons), empty (illustration + Add button), error (Retry) states.
 * - Entrance: sections fade in and rise 8px, staggered 40ms once per screen mount.
 */
export function DashboardTab() {
  const {
    transactions,
    categories,
    autopays,
    budgetGoal,
    approvedAnomalies,
    setCurrentTab,
    updateBudgetGoal,
    approveAnomaly,
    dismissAnomaly,
    deleteTransaction,
    isLoading,
    loadError,
    refreshData,
  } = useTracker();
  const authContext = useContext(AuthContext);
  const { showToast } = useToast();
  const { showConfirm } = useConfirm();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [isBudgetFormOpen, setIsBudgetFormOpen] = useState(false);
  const [isCatBudgetModalOpen, setIsCatBudgetModalOpen] = useState(false);
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false);
  const [isSafeSpendPinned, setIsSafeSpendPinned] = useState(false);
  const [isSafeSpendHovered, setIsSafeSpendHovered] = useState(false);
  const [isSafeSpendFocused, setIsSafeSpendFocused] = useState(false);
  const safeSpendPointerDownRef = useRef(false);
  const showSafeSpendTooltip = isSafeSpendPinned || isSafeSpendHovered || isSafeSpendFocused;
  const [monthlyLimitInput, setMonthlyLimitInput] = useState<string>(
    budgetGoal.monthlyExpenseLimit ? String(budgetGoal.monthlyExpenseLimit) : '',
  );
  const [thresholdInput, setThresholdInput] = useState<string>(
    String(budgetGoal.thresholdPercent || 80),
  );
  const [budgetFormErrors, setBudgetFormErrors] = useState<Record<string, string>>({});
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  // Keep inline budget form inputs synchronized with external updates when closed
  useEffect(() => {
    if (!isBudgetFormOpen) {
      setMonthlyLimitInput(
        budgetGoal.monthlyExpenseLimit ? String(budgetGoal.monthlyExpenseLimit) : '',
      );
      setThresholdInput(String(budgetGoal.thresholdPercent || 80));
    }
  }, [budgetGoal.monthlyExpenseLimit, budgetGoal.thresholdPercent, isBudgetFormOpen]);

  // Lifetime Stats: Current Balance = Total Income - Total Expenses
  const currentBalance = useMemo(() => {
    let income = 0;
    let expense = 0;
    transactions.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') expense += t.amount;
    });
    return income - expense;
  }, [transactions]);

  // Current Month's Income & Expenses
  const currentMonthExpenses = useMemo(
    () => getCurrentMonthExpenses(transactions),
    [transactions],
  );

  const currentMonthIncome = useMemo(() => {
    const { start, end } = getCurrentMonthRange();
    return transactions
      .filter((t) => {
        if (t.type !== 'income') return false;
        const d = new Date(t.date);
        return d >= start && d <= end;
      })
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  // Net Savings & Rate
  const netSavingsThisMonth = currentMonthIncome - currentMonthExpenses;
  const savingsRate = currentMonthIncome > 0
    ? Math.round((netSavingsThisMonth / currentMonthIncome) * 100)
    : 0;

  // Top Spending Category This Month
  const topCategory = useMemo(() => {
    const categoryMap = new Map<string, number>();
    const { start, end } = getCurrentMonthRange();
    transactions.forEach((t) => {
      if (t.type === 'expense') {
        const d = new Date(t.date);
        if (d >= start && d <= end) {
          categoryMap.set(t.category, (categoryMap.get(t.category) || 0) + t.amount);
        }
      }
    });
    if (categoryMap.size === 0) return null;
    let highestCat = '';
    let highestAmount = 0;
    categoryMap.forEach((amt, cat) => {
      if (amt > highestAmount) {
        highestAmount = amt;
        highestCat = cat;
      }
    });
    const sharePercent = currentMonthExpenses > 0
      ? Math.round((highestAmount / currentMonthExpenses) * 100)
      : 0;
    return { category: highestCat, amount: highestAmount, sharePercent };
  }, [transactions, currentMonthExpenses]);

  // Safe to Spend Today (DIFF-1) & Daily Pace
  const safeToSpend = useMemo(() => {
    return calculateSafeToSpendToday({
      monthlyLimit: budgetGoal.monthlyExpenseLimit,
      currentExpenses: currentMonthExpenses,
      autopays,
      transactions,
    });
  }, [budgetGoal.monthlyExpenseLimit, currentMonthExpenses, autopays, transactions]);

  // Daily Burn Rate & Pace
  const dailyBurnRate = useMemo(() => {
    const today = new Date().getDate();
    const daysElapsed = Math.max(1, today);
    const avgPerDay = Math.round(currentMonthExpenses / daysElapsed);
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const daysRemaining = Math.max(0, daysInMonth - today);
    return {
      avgPerDay,
      safeDailyBudget: safeToSpend.safeDailySpend,
      daysRemaining,
      daysRemainingInclusive: safeToSpend.daysRemainingInclusive,
    };
  }, [currentMonthExpenses, safeToSpend]);

  // Budget Status & Progress
  const budgetStatus = useMemo(
    () =>
      evaluateBudgetStatus(
        currentMonthExpenses,
        budgetGoal.monthlyExpenseLimit,
        budgetGoal.thresholdPercent,
      ),
    [currentMonthExpenses, budgetGoal],
  );

  // Spending Anomalies Calculation
  const unapprovedAnomalies = useMemo(() => {
    const detection = detectSpendingAnomalies(transactions, approvedAnomalies, 2);
    return detection.anomalies;
  }, [transactions, approvedAnomalies]);

  // Top 5 Recent Transactions
  const recentTransactions = useMemo(
    () => transactions.slice(0, 5),
    [transactions],
  );

  // Hero figure count-up hook (800ms ease-out)
  const animatedBalance = useCountUp(currentBalance);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBudgetGoalForm({
      monthlyLimit: monthlyLimitInput,
      thresholdPercent: thresholdInput,
    });

    if (!validation.isValid) {
      setBudgetFormErrors(validation.errors);
      return;
    }

    try {
      setBudgetFormErrors({});
      setIsSavingBudget(true);
      await updateBudgetGoal({
        monthlyExpenseLimit: parseFloat(monthlyLimitInput) || 0,
        thresholdPercent: parseInt(thresholdInput, 10) || 80,
      });
      showToast('Budget goal saved successfully.', 'success');
      setIsBudgetFormOpen(false);
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Unable to save budget goal. Please try again.'), 'error');
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleApproveAnomaly = async (id: string) => {
    try {
      await approveAnomaly(id);
      showToast('Anomaly marked as legitimate and approved.', 'success');
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Unable to approve anomaly. Please try again.'), 'error');
    }
  };

  const handleDismissAnomaly = async (id: string) => {
    try {
      await dismissAnomaly(id);
      showToast('Transaction dismissed and removed from your records.', 'success');
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Unable to dismiss transaction. Please try again.'), 'error');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this transaction?',
      {
        title: 'Delete transaction',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        variant: 'danger',
      },
    );
    if (!confirmed) return;

    try {
      await deleteTransaction(id);
      showToast('Transaction removed.', 'info');
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Failed to delete transaction. Please try again.'), 'error');
    }
  };

  // 1. Loading State: Skeletons matching final layout
  if (isLoading) {
    return <DashboardSkeleton />;
  }

  // 2. Error State: Banner / card with Retry button
  if (loadError) {
    return (
      <div className="w-full max-w-md mx-auto my-12 p-8 text-center bg-surface border border-line rounded-card shadow-1 animate-section-entrance">
        <div className="w-12 h-12 rounded-full bg-danger-tint text-danger flex items-center justify-center mx-auto mb-4">
          <AlertCircleIcon size={24} aria-hidden="true" />
        </div>
        <h2 className="font-display font-semibold text-lg text-ink mb-2">
          Unable to load dashboard
        </h2>
        <p className="text-sm text-ink-2 mb-6">
          {loadError || 'An error occurred while loading your spending data.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          {(loadError.toLowerCase().includes("sign in") || loadError.toLowerCase().includes("session")) && (
            <Button
              variant="primary"
              loading={isSigningOut}
              onClick={async () => {
                setIsSigningOut(true);
                try {
                  if (authContext?.signOut) {
                    await authContext.signOut();
                  } else {
                    await signOutUser().catch(() => {});
                    navigateTo('/login');
                  }
                } finally {
                  setIsSigningOut(false);
                }
              }}
            >
              Sign In Again
            </Button>
          )}
          <Button
            variant={(loadError.toLowerCase().includes("sign in") || loadError.toLowerCase().includes("session")) ? "secondary" : "primary"}
            onClick={() => (refreshData ? refreshData() : window.location.reload())}
            icon={<RefreshCwIcon size={16} aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // 3. Empty State: Quiet 3-column ₹0.00 summary row + tightened EmptyState card
  if (transactions.length === 0) {
    return (
      <div id="dashboardEmpty" className="max-w-6xl mx-auto w-full flex flex-col gap-6 animate-section-entrance">
        <EmptySummaryRow />
        <EmptyState
          title="No transactions recorded yet"
          description="Add your first transaction to start tracking your income, expenses, and monthly budget."
          action={
            <Button
              variant="primary"
              onClick={() => setCurrentTab('add-transaction')}
              icon={<PlusIcon size={16} aria-hidden="true" />}
            >
              Add your first transaction
            </Button>
          }
          hint={
            <>
              <span>Press</span>
              <kbd className="px-1.5 py-0.5 text-[11px] font-sans font-semibold leading-none rounded-chip bg-surface-2 text-ink-2 border border-line">
                N
              </kbd>
              <span>to log your first entry</span>
            </>
          }
        />
      </div>
    );
  }

  // 4. Populated State: Full Redesigned Dashboard
  return (
    <div
      id="dashboard"
      className="max-w-6xl mx-auto w-full flex flex-col gap-6"
    >
      {/* Anomaly Banners (above Hero when present) */}
      {unapprovedAnomalies.length > 0 && (
        <div
          id="anomalyAlertSection"
          className="flex flex-col gap-3 animate-section-entrance"
          style={{ '--i': 0 } as React.CSSProperties}
        >
          {unapprovedAnomalies.map((anomaly) => {
            const formattedDate = formatCalendarDate(anomaly.date, {
              includeWeekday: false,
              includeYear: false,
            });
            const meanVal = anomaly.expectedAmount || 0;
            const percentAboveMean =
              meanVal > 0 ? (((anomaly.amount - meanVal) / meanVal) * 100).toFixed(0) : '0';

            return (
              <div key={anomaly.id} className="animate-banner-entrance">
                <Banner
                  variant="warning"
                  title={`Unusual Spending: ${anomaly.category}`}
                  message={
                    <div className="flex flex-col gap-1 text-sm">
                      <span>
                        <strong className="text-ink font-semibold">
                          {formatCurrency(anomaly.amount)}
                        </strong>{' '}
                        on {formattedDate} ({percentAboveMean}% above typical {anomaly.category} spending of{' '}
                        {formatCurrency(meanVal)})
                      </span>
                      {anomaly.transaction?.description && (
                        <span className="text-ink-3 text-xs italic">
                          "{anomaly.transaction.description}"
                        </span>
                      )}
                    </div>
                  }
                  actions={
                    <div className="flex items-center gap-2">
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => handleApproveAnomaly(anomaly.id)}
                      >
                        Approve
                      </Button>
                      <Button
                        size="md"
                        variant="ghost"
                        className="text-danger hover:bg-danger-tint hover:text-danger"
                        onClick={() => handleDismissAnomaly(anomaly.id)}
                      >
                        Dismiss
                      </Button>
                    </div>
                  }
                />
              </div>
            );
          })}
        </div>
      )}

      {/* 1. Hero Card: Current Balance & Month Chips */}
      <Card
        className="relative overflow-hidden p-6 sm:p-8 animate-section-entrance border border-line shadow-1 bg-surface"
        style={{ '--i': 1 } as React.CSSProperties}
      >
        {/* Subtle botanical pine wave background accent */}
        <div
          className="absolute -top-12 -right-12 w-72 sm:w-96 h-48 sm:h-56 pointer-events-none select-none opacity-[0.12] dark:opacity-[0.08] overflow-hidden"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 400 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full object-cover"
          >
            <path
              d="M0 80C100 20 200 140 300 70C350 35 380 50 400 60V200H0V80Z"
              fill="url(#hero-wave-grad)"
              opacity="0.6"
            />
            <path
              d="M0 120C80 90 180 170 280 110C340 70 370 90 400 95V200H0V120Z"
              fill="url(#hero-wave-grad-2)"
              opacity="0.8"
            />
            <circle cx="340" cy="50" r="40" fill="url(#hero-wave-grad)" opacity="0.3" />
            <defs>
              <linearGradient
                id="hero-wave-grad"
                x1="0"
                y1="0"
                x2="400"
                y2="200"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="var(--accent)" stopOpacity="0.4" />
                <stop offset="1" stopColor="var(--income)" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient
                id="hero-wave-grad-2"
                x1="0"
                y1="100"
                x2="400"
                y2="200"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="var(--accent)" stopOpacity="0.2" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0.05" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-xs font-medium bg-[var(--auth-accent-tint)] text-[var(--accent-link)] border border-[var(--auth-accent)]/20">
                Net Balance
              </span>
              <span className="text-xs text-ink-3">All-time</span>
            </div>

            <div
              id="balance"
              className="font-display font-semibold tabular-nums text-4xl sm:text-5xl lg:text-[48px] leading-tight lg:leading-[52px] tracking-tight break-words"
            >
              <span
                className={
                  currentBalance > 0
                    ? 'text-income'
                    : currentBalance < 0
                    ? 'text-danger'
                    : 'text-ink'
                }
              >
                {formatCurrency(animatedBalance)}
              </span>
            </div>
          </div>

          {/* Two flat editorial summary columns for current month's income and expenses */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 sm:ml-auto sm:pl-8 sm:border-l sm:border-line">
            <div
              className="flex items-center gap-3"
              title="Current Month Total Income"
            >
              <div className="w-8 h-8 rounded-full bg-income-tint flex items-center justify-center shrink-0">
                <ArrowUpIcon size={15} className="text-[var(--accent-link)]" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] uppercase tracking-wider text-ink-2 font-medium">
                  Income <span className="normal-case tracking-normal text-ink-3">&middot; This month</span>
                </span>
                <span id="totalIncome" className="text-base sm:text-lg tabular-nums font-display font-semibold text-[var(--accent-link)]">
                  +{formatCurrency(currentMonthIncome)}
                </span>
              </div>
            </div>

            <div
              className="flex items-center gap-3"
              title="Current Month Total Expenses"
            >
              <div className="w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                <ArrowDownIcon size={15} className="text-ink-2" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] uppercase tracking-wider text-ink-2 font-medium">
                  Expenses <span className="normal-case tracking-normal text-ink-3">&middot; This month</span>
                </span>
                <span id="totalExpenses" className="text-base sm:text-lg tabular-nums font-display font-semibold text-ink">
                  {formatCurrency(currentMonthExpenses)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Micro-Insight Stat Capsules */}
      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 animate-section-entrance"
        style={{ '--i': 2 } as React.CSSProperties}
      >
        {/* Net Monthly Savings Capsule */}
        <Card className="p-4 bg-surface border border-line shadow-1 transition-colors duration-base hover:border-line-strong">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-ink-2">Net Monthly Savings</span>
            <div className={`p-1.5 rounded-full ${netSavingsThisMonth >= 0 ? 'bg-income-tint text-[var(--accent-link)]' : 'bg-danger-tint text-danger'}`}>
              {netSavingsThisMonth >= 0 ? <TrendingUpIcon size={14} aria-hidden="true" /> : <TrendingDownIcon size={14} aria-hidden="true" />}
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-display font-semibold tabular-nums text-ink">
            {formatCurrency(netSavingsThisMonth)}
          </div>
          <div className="text-xs text-ink-3 mt-1 flex flex-wrap items-center gap-1">
            {currentMonthIncome > 0 ? (
              <span className={`font-medium tabular-nums ${savingsRate >= 20 ? 'text-[var(--accent-link)]' : 'text-warning'}`}>
                {savingsRate}% savings rate
              </span>
            ) : (
              <span>No income this month</span>
            )}
            <span aria-hidden="true">&middot;</span>
            <span>this month</span>
          </div>
        </Card>

        {/* Top Spending Category Capsule */}
        <Card className="p-4 bg-surface border border-line shadow-1 transition-colors duration-base hover:border-line-strong min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-ink-2">Top Spending Category</span>
            <div className="p-1.5 rounded-full bg-[var(--auth-accent-tint)] text-[var(--accent-link)] shrink-0">
              <TagIcon size={14} aria-hidden="true" />
            </div>
          </div>
          {topCategory ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 min-w-0">
                <Badge category={topCategory.category} className="text-xs max-w-full truncate">
                  {topCategory.category}
                </Badge>
                <span className="text-base sm:text-lg font-display font-semibold tabular-nums text-ink shrink-0">
                  {formatCurrency(topCategory.amount)}
                </span>
              </div>
              <div className="text-xs text-ink-3 mt-1.5 tabular-nums">
                {topCategory.sharePercent}% of total monthly spend
              </div>
            </>
          ) : (
            <>
              <div className="text-base sm:text-lg font-display font-semibold text-ink-2">
                No spend recorded
              </div>
              <div className="text-xs text-ink-3 mt-1">
                Zero expenses logged this month
              </div>
            </>
          )}
        </Card>

        {/* Safe to Spend Today & Daily Pace Capsule */}
        <Card
          id="safeToSpendCard"
          className="p-4 bg-surface border border-line shadow-1 transition-colors duration-base hover:border-line-strong relative"
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium text-ink-2">Safe to Spend Today</span>
              <div className="inline-block">
                <button
                  type="button"
                  id="safeSpendInfoBtn"
                  onPointerDown={() => {
                    safeSpendPointerDownRef.current = true;
                  }}
                  onClick={() => {
                    safeSpendPointerDownRef.current = false;
                    setIsSafeSpendPinned((prev) => !prev);
                  }}
                  onMouseEnter={() => setIsSafeSpendHovered(true)}
                  onMouseLeave={() => setIsSafeSpendHovered(false)}
                  onFocus={() => {
                    if (!safeSpendPointerDownRef.current) {
                      setIsSafeSpendFocused(true);
                    }
                  }}
                  onBlur={() => {
                    safeSpendPointerDownRef.current = false;
                    setIsSafeSpendFocused(false);
                    setIsSafeSpendPinned(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsSafeSpendPinned(false);
                      setIsSafeSpendHovered(false);
                      setIsSafeSpendFocused(false);
                    }
                  }}
                  className="inline-flex h-7 w-7 -my-1.5 items-center justify-center rounded-chip text-ink-3 hover:text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-fast"
                  aria-label="Show safe to spend calculation breakdown"
                  aria-expanded={showSafeSpendTooltip}
                >
                  <InfoIcon size={14} aria-hidden="true" />
                </button>
                {showSafeSpendTooltip && (
                  <div
                    id="safeSpendTooltip"
                    role="tooltip"
                    className="absolute z-30 left-3 right-3 sm:left-auto sm:right-4 top-11 sm:w-72 p-3 bg-surface border border-line-strong rounded-card shadow-2 text-xs animate-scaleIn"
                  >
                    <div className="font-semibold text-ink mb-1.5">
                      Safe Spend Calculation
                    </div>
                    <div className="bg-surface-2 p-2 rounded-btn font-mono text-[11px] text-ink-2 mb-2 leading-relaxed border border-line break-words">
                      {safeToSpend.breakdown.formula}
                    </div>
                    <div className="space-y-1 text-ink-3 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span>Monthly Budget Limit:</span>
                        <span className="font-medium text-ink tabular-nums shrink-0">
                          {formatCurrency(safeToSpend.monthlyLimit)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Current Month Spent:</span>
                        <span className="font-medium text-danger tabular-nums shrink-0">
                          -{formatCurrency(safeToSpend.currentExpenses)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Remaining Autopay Due:</span>
                        <span className="font-medium text-warning tabular-nums shrink-0">
                          -{formatCurrency(safeToSpend.remainingAutopay)}
                        </span>
                      </div>
                      <div className="border-t border-line pt-1 flex justify-between gap-2 font-medium">
                        <span className="text-ink">Safe Remaining Balance:</span>
                        <span
                          className={`tabular-nums shrink-0 ${
                            safeToSpend.remainingSafeSpend >= 0 ? 'text-[var(--accent-link)]' : 'text-danger'
                          }`}
                        >
                          {formatCurrency(safeToSpend.remainingSafeSpend)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 text-[11px] text-ink-3 pt-0.5">
                        <span>Days left (inclusive of today):</span>
                        <span className="tabular-nums shrink-0">{safeToSpend.daysRemainingInclusive} days</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div
              className={`p-1.5 rounded-full shrink-0 ${
                safeToSpend.status === 'critical'
                  ? 'bg-danger-tint text-danger'
                  : safeToSpend.status === 'warning'
                  ? 'bg-warning-tint text-warning'
                  : 'bg-income-tint text-[var(--accent-link)]'
              }`}
            >
              {safeToSpend.status === 'critical' ? (
                <AlertCircleIcon size={14} aria-hidden="true" />
              ) : (
                <FlameIcon size={14} aria-hidden="true" />
              )}
            </div>
          </div>

          <div className="text-xl sm:text-2xl font-display font-semibold tabular-nums text-ink">
            {safeToSpend.safeDailySpend !== null ? (
              <span className={safeToSpend.status === 'critical' ? 'text-danger' : 'text-ink'}>
                {formatCurrency(safeToSpend.safeDailySpend)}
                <span className="text-xs font-sans font-normal text-ink-3 ml-1">/ day</span>
              </span>
            ) : (
              <span>
                {formatCurrency(dailyBurnRate.avgPerDay)}
                <span className="text-xs font-sans font-normal text-ink-3 ml-1">/ day</span>
              </span>
            )}
          </div>
          <div className="text-xs text-ink-3 mt-1 flex flex-wrap items-center gap-1">
            {safeToSpend.status === 'critical' ? (
              <span className="text-danger font-medium tabular-nums">
                Over budget &middot; {formatCurrency(Math.abs(safeToSpend.remainingSafeSpend))} excess
              </span>
            ) : safeToSpend.safeDailySpend !== null ? (
              <span className="tabular-nums">
                Safe pace: <strong className="text-ink-2 font-medium">{formatCurrency(safeToSpend.safeDailySpend)}/day</strong> remaining ({safeToSpend.daysRemainingInclusive}d left{safeToSpend.remainingAutopay > 0 ? `, ${formatCurrency(safeToSpend.remainingAutopay)} reserved` : ''})
              </span>
            ) : (
              <span className="tabular-nums">{dailyBurnRate.daysRemaining} days remaining in month</span>
            )}
          </div>
        </Card>
      </div>

      {/* 3. Budget Goal Section: ProgressBar & In-Place Reveal Form */}
      <Card
        id="budgetGoalCard"
        className="p-5 sm:p-6 animate-section-entrance border border-line shadow-1 bg-surface"
        style={{ '--i': 3 } as React.CSSProperties}
      >
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display font-semibold text-base sm:text-lg text-ink">
              Monthly Budget Goal
            </h2>
            {budgetGoal.monthlyExpenseLimit > 0 && (
              <Badge
                variant={
                  budgetStatus.alertLevel === 'critical'
                    ? 'danger'
                    : budgetStatus.alertLevel === 'warning'
                    ? 'warning'
                    : 'income'
                }
                className="ml-1 text-xs"
              >
                {budgetStatus.statusChip}
              </Badge>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="md"
            id="toggleBudgetFormBtn"
            onClick={() => setIsBudgetFormOpen((prev) => !prev)}
            icon={<EditIcon size={16} aria-hidden="true" />}
          >
            {isBudgetFormOpen ? 'Close' : 'Edit limit'}
          </Button>
        </div>

        {/* ProgressBar when limit is set; clean unset guidance when 0 */}
        {budgetGoal.monthlyExpenseLimit > 0 ? (
          <>
            <ProgressBar
              value={currentMonthExpenses}
              max={budgetGoal.monthlyExpenseLimit}
              threshold={(budgetGoal.thresholdPercent || 80) / 100}
              showLabel={true}
              label="Monthly budget spent"
            />

            <div className="flex flex-wrap items-center justify-between text-xs text-ink-3 mt-2.5 gap-2">
              <span id="budgetGoalMeta">{budgetStatus.metaText}</span>
              <span className="text-xs text-ink-2 tabular-nums">
                {budgetGoal.monthlyExpenseLimit - currentMonthExpenses >= 0 ? (
                  <>
                    Remaining:{' '}
                    <strong className="text-[var(--accent-link)] font-medium">
                      {formatCurrency(budgetGoal.monthlyExpenseLimit - currentMonthExpenses)}
                    </strong>
                  </>
                ) : (
                  <>
                    Over budget by:{' '}
                    <strong className="text-danger font-medium">
                      {formatCurrency(currentMonthExpenses - budgetGoal.monthlyExpenseLimit)}
                    </strong>
                  </>
                )}
              </span>
            </div>
          </>
        ) : (
          <div className="rounded-btn border border-line bg-surface-2/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-2">
            <span id="budgetGoalMeta">
              No monthly limit configured yet. Set a spending cap to unlock safe daily pace tracking.
            </span>
            {!isBudgetFormOpen && (
              <button
                type="button"
                onClick={() => setIsBudgetFormOpen(true)}
                className="text-[var(--accent-link)] font-medium hover:underline self-start sm:self-auto shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-chip px-1 py-0.5"
              >
                Set monthly limit
              </button>
            )}
          </div>
        )}

        {/* Secondary Budget Tools */}
        <div className="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-line/60">
          <Button
            type="button"
            variant="ghost"
            size="md"
            id="openCatBudgetsBtn"
            onClick={() => setIsCatBudgetModalOpen(true)}
            className="text-xs text-ink-2 hover:text-ink h-9 px-3"
          >
            Category limits
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            id="openSavingsGoalsBtn"
            onClick={() => setIsSavingsModalOpen(true)}
            className="text-xs text-ink-2 hover:text-ink h-9 px-3"
          >
            Savings goals
          </Button>
        </div>

        <span id="budgetGoalChip" className="sr-only">
          {budgetStatus.statusChip}
        </span>
        <span id="budgetSpentVal" className="sr-only">
          {formatCurrency(currentMonthExpenses)}
        </span>
        <span id="budgetTotalVal" className="sr-only">
          {budgetGoal.monthlyExpenseLimit > 0
            ? formatCurrency(budgetGoal.monthlyExpenseLimit)
            : 'Not set'}
        </span>

        {/* Edit limit in-place reveal form (grid-template-rows 0fr to 1fr) */}
        <div
          className={`grid transition-[grid-template-rows] duration-slow ease-standard ${
            isBudgetFormOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="overflow-hidden min-h-0">
            <form
              id="budgetGoalForm"
              onSubmit={handleSaveBudget}
              className="pt-4 mt-4 border-t border-line flex flex-col gap-4 bg-surface-2/40 -mx-5 -mb-5 p-5 rounded-b-card"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextInput
                  id="budgetMonthlyLimit"
                  label="Monthly Expense Limit (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Set your monthly cap"
                  value={monthlyLimitInput}
                  onChange={(e) => {
                    setMonthlyLimitInput(e.target.value);
                    setBudgetFormErrors((prev) => ({ ...prev, monthlyLimit: '' }));
                  }}
                  error={budgetFormErrors.monthlyLimit}
                />
                <TextInput
                  id="budgetAlertThreshold"
                  label="Alert Threshold (%)"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  value={thresholdInput}
                  onChange={(e) => {
                    setThresholdInput(e.target.value);
                    setBudgetFormErrors((prev) => ({ ...prev, thresholdPercent: '' }));
                  }}
                  error={budgetFormErrors.thresholdPercent}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsBudgetFormOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={isSavingBudget}
                  icon={<SaveIcon size={16} />}
                >
                  {isSavingBudget ? 'Saving budget...' : 'Save Budget Goal'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Card>

      {/* Grid: 4. Weekly Activity Chart & 5. Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Weekly Activity Chart in a Card with Title */}
        <Card
          className="lg:col-span-7 xl:col-span-8 p-5 sm:p-6 animate-section-entrance border border-line shadow-1 bg-surface"
          style={{ '--i': 4 } as React.CSSProperties}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base sm:text-lg text-ink flex items-center gap-2">
              <BarChartIcon size={20} className="text-ink-2" aria-hidden="true" />
              Weekly Activity
            </h2>
            <span className="text-xs text-ink-3 hidden sm:inline-block">
              Daily income &amp; expenses
            </span>
          </div>
          <div className="h-64 sm:h-72 w-full">
            <WeeklyActivityChart transactions={transactions} />
          </div>
        </Card>

        {/* Recent Transactions: 5 compact rows */}
        <Card
          className="lg:col-span-5 xl:col-span-4 p-5 sm:p-6 flex flex-col h-full animate-section-entrance border border-line shadow-1 bg-surface"
          style={{ '--i': 5 } as React.CSSProperties}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base sm:text-lg text-ink flex items-center gap-2">
              <ClockIcon size={20} className="text-ink-2" aria-hidden="true" />
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => setCurrentTab('transactions')}
              className="text-xs sm:text-sm font-medium text-[var(--accent-link)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-chip px-2 py-1"
            >
              View all
            </button>
          </div>

          <div
            id="recentTransactions"
            className="flex flex-col divide-y divide-line"
          >
            {recentTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              const formattedDate = formatCalendarDate(tx.date, {
                includeWeekday: false,
                includeYear: false,
              });
              const displayTitle = tx.description || tx.category;

              return (
                <div
                  key={tx.id}
                  className="group flex items-center justify-between gap-2 py-2.5 px-2 transition-colors duration-fast hover:bg-surface-2 rounded-btn"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Badge category={tx.category} className="shrink-0 max-w-[110px] truncate">
                      {tx.category}
                    </Badge>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span
                        title={displayTitle}
                        className="text-sm font-medium text-ink truncate"
                      >
                        {displayTitle}
                      </span>
                      <span className="text-xs text-ink-3 truncate">
                        {formattedDate} &middot; {tx.paymentMethod?.replace('_', ' ') || 'Cash'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm tabular-nums whitespace-nowrap ${
                        isIncome ? 'text-income font-semibold' : 'text-ink font-medium'
                      }`}
                    >
                      {isIncome ? `+${formatCurrency(tx.amount)}` : formatCurrency(tx.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${displayTitle}`}
                      onClick={() => handleDeleteTransaction(tx.id)}
                      className="row-action-btn inline-flex h-8 w-8 items-center justify-center text-ink-3 hover:text-danger hover:bg-danger-tint rounded-chip transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus:opacity-100 shrink-0"
                    >
                      <TrashIcon size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Category Budgets Modal (DIFF-7) */}
      <CategoryBudgetModal
        isOpen={isCatBudgetModalOpen}
        onClose={() => setIsCatBudgetModalOpen(false)}
        categories={categories?.expense || []}
        transactions={transactions}
      />

      {/* Savings Goals Modal (DIFF-8) */}
      <SavingsGoalsModal
        isOpen={isSavingsModalOpen}
        onClose={() => setIsSavingsModalOpen(false)}
      />
    </div>
  );
}

export default DashboardTab;
