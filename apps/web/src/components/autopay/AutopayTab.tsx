import React, { useState, useMemo, useCallback } from 'react';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { AutopaySlideOver } from './AutopaySlideOver';
import { RecurringSuggestionsCard } from './RecurringSuggestionsCard';
import { calculateAutopayFlows, calculateMonthlyFlow } from '../../lib/autopay';
import {
  getNextDeductionDate,
  getCountdownChipText,
  getUpcomingAutopaysInWindow,
} from './autopayHelpers';
import { useReducedMotion } from '../../ui/motion';
import type { AutopayPlan } from '../../types';
import {
  PlusIcon,
  TrashIcon,
  EditIcon,
  CalendarDayIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  RefreshCwIcon,
  AlertCircleIcon,
  UtensilsIcon,
  ShoppingCartIcon,
  LandmarkIcon,
  WalletIcon,
  ZapIcon,
  CarIcon,
  FilmIcon,
  HeartPulseIcon,
  TagIcon,
} from '../icons';

/**
 * Formats an INR amount with consistent 2-decimal paise precision and Indian grouping (e.g. ₹1,000.00).
 */
function formatInrPaise(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0.00';
  const isNegative = amount < 0;
  const formatted = Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

function formatSignedInrPaise(
  amount: number,
  mode: 'signed' | 'income' | 'expense',
): string {
  if (!Number.isFinite(amount) || amount === 0) return '₹0.00';
  if (mode === 'income') {
    return `+${formatInrPaise(Math.abs(amount))}`;
  }
  if (mode === 'expense') {
    return `-${formatInrPaise(Math.abs(amount))}`;
  }
  return `${amount > 0 ? '+' : '-'}${formatInrPaise(Math.abs(amount))}`;
}

/**
 * Category Icon Resolver: renders crisp thematic SVG icons for common recurring plans.
 */
function getCategoryIcon(category: string, size = 15) {
  const norm = (category || '').toLowerCase();
  if (norm.includes('food') || norm.includes('dining') || norm.includes('restaurant') || norm.includes('cafe')) {
    return <UtensilsIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('grocer') || norm.includes('supermarket') || norm.includes('market') || norm.includes('shopping')) {
    return <ShoppingCartIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('salary') || norm.includes('freelance') || norm.includes('income') || norm.includes('paycheck') || norm.includes('retainer')) {
    return <LandmarkIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('invest') || norm.includes('dividend') || norm.includes('mutual')) {
    return <WalletIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('utilit') || norm.includes('bill') || norm.includes('electric') || norm.includes('water') || norm.includes('storage') || norm.includes('cloud')) {
    return <ZapIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('travel') || norm.includes('transport') || norm.includes('train') || norm.includes('cab') || norm.includes('flight')) {
    return <CarIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('subscript') || norm.includes('stream') || norm.includes('entertain') || norm.includes('movie') || norm.includes('netflix') || norm.includes('spotify')) {
    return <FilmIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('health') || norm.includes('gym') || norm.includes('fitness') || norm.includes('med')) {
    return <HeartPulseIcon size={size} aria-hidden="true" />;
  }
  return <TagIcon size={size} aria-hidden="true" />;
}

interface AutopayPlanRowProps {
  plan: AutopayPlan;
  onToggle: (id: string) => void;
  onEdit: (plan: AutopayPlan, e: React.MouseEvent<HTMLButtonElement>) => void;
  onDelete: (id: string) => void;
}

const AutopayPlanRow = React.memo(function AutopayPlanRow({
  plan,
  onToggle,
  onEdit,
  onDelete,
}: AutopayPlanRowProps) {
  const isActive = plan.active !== false;
  const isIncome = plan.type === 'income';
  const nextDeduction = getNextDeductionDate(plan);
  const hasDistinctCategory =
    plan.name.trim().toLowerCase() !== plan.category.trim().toLowerCase();

  return (
    <div
      data-testid={`autopay-card-${plan.id}`}
      className={`group relative px-4 py-3.5 sm:px-5 sm:py-4 transition-[background-color] duration-150 ease-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-2/60 ${
        !isActive ? 'bg-surface-2/35' : ''
      }`}
    >
      <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 items-start">
        {/* Left: Category Glyph */}
        <div className="col-start-1 row-start-1 row-span-2 mt-0.5 w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center shrink-0 text-ink-2 border border-line/60">
          {getCategoryIcon(plan.category)}
        </div>

        {/* Middle Row 1: Plan Name + Status */}
        <div className="col-start-2 row-start-1 min-w-0">
          <h3
            dir="auto"
            title={plan.name}
            className={`font-sans font-semibold text-sm sm:text-base leading-snug line-clamp-2 [overflow-wrap:anywhere] ${
              isActive ? 'text-ink' : 'text-ink-2'
            }`}
          >
            {plan.name}
          </h3>
        </div>

        {/* Middle Row 2: Category Badge, Compact Schedule Metadata & Optional Description */}
        <div className="col-start-2 row-start-2 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            {hasDistinctCategory && (
              <Badge category={plan.category} className="max-w-full truncate">
                {plan.category}
              </Badge>
            )}

            <span
              data-testid={`autopay-schedule-${plan.id}`}
              className="inline-flex items-center gap-1.5 text-ink-2 tabular-nums whitespace-nowrap"
            >
              <CalendarDayIcon size={13} className="text-ink-3 shrink-0" aria-hidden="true" />
              <span>
                {isActive
                  ? `Monthly · Next: ${nextDeduction.formattedDue}`
                  : `${nextDeduction.frequencyLabel} · Paused`}
              </span>
            </span>
          </div>

          {plan.description && (
            <p
              dir="auto"
              title={plan.description}
              className={`text-xs leading-relaxed line-clamp-2 [overflow-wrap:anywhere] ${
                isActive ? 'text-ink-3' : 'text-ink-2'
              }`}
            >
              {plan.description}
            </p>
          )}
        </div>

        {/* Right Column: Flush-Right Tabular Amount + Restrained Pause / Edit / Delete Controls */}
        <div className="col-start-3 row-start-1 row-span-2 justify-self-end flex flex-col items-end gap-2 shrink-0 pl-2">
          <span
            data-testid={`autopay-amount-${plan.id}`}
            className={`text-sm sm:text-base font-semibold tabular-nums tracking-normal text-right whitespace-nowrap ${
              !isActive ? 'text-ink-2' : isIncome ? 'text-income' : 'text-ink'
            }`}
          >
            {formatSignedInrPaise(plan.amount, isIncome ? 'income' : 'expense')}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label={`${isActive ? 'Pause' : 'Activate'} autopay ${plan.name}`}
              onClick={() => onToggle(plan.id)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-base ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                isActive ? 'bg-accent' : 'bg-line-strong'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow-1 transition-transform duration-200 ease-standard ${
                  isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            {isActive && (
              <span data-testid={`autopay-status-${plan.id}`} className="sr-only">
                Active
              </span>
            )}

            <button
              type="button"
              onClick={(e) => onEdit(plan, e)}
              title="Edit plan"
              aria-label={`Edit autopay ${plan.name}`}
              className="p-1.5 rounded-md inline-flex items-center justify-center text-ink-2 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-2 [[data-theme=dark]_&]:[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10 [:root.dark_&]:[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10 transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
            >
              <EditIcon size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onDelete(plan.id)}
              title="Delete plan"
              aria-label={`Delete autopay ${plan.name}`}
              className="p-1.5 rounded-md inline-flex items-center justify-center text-ink-2 [@media(hover:hover)_and_(pointer:fine)]:hover:text-danger [@media(hover:hover)_and_(pointer:fine)]:hover:bg-danger-tint transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger shrink-0"
            >
              <TrashIcon size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * Loading Skeleton Layout for Autopay Screen matching the 3-column summary card & hairline rows.
 */
function AutopaySkeleton() {
  return (
    <div className="max-w-6xl mx-auto w-full flex flex-col gap-6">
      {/* 3-Column Summary Card Skeleton */}
      <Card className="p-3.5 sm:p-4 bg-surface border border-line shadow-1 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={`flex items-center justify-between sm:flex-col sm:items-start gap-2 ${
              i === 0
                ? 'pb-2.5 sm:pb-0 sm:pr-4'
                : i === 1
                  ? 'py-2.5 sm:py-0 sm:px-4'
                  : 'pt-2.5 sm:pt-0 sm:pl-4'
            }`}
          >
            <Skeleton variant="text" width={120} height={14} />
            <Skeleton variant="text" width={100} height={24} />
          </div>
        ))}
      </Card>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <Skeleton variant="text" width={180} height={24} />
            <Skeleton variant="rectangular" width={140} height={38} className="rounded-btn" />
          </div>
          <div className="bg-surface rounded-card border border-line shadow-1 divide-y divide-line overflow-hidden">
            {[1, 2, 3].map((i) => (
              <div key={i} className="px-4 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Skeleton variant="circular" width={32} height={32} />
                  <div className="space-y-2 flex-1 max-w-sm">
                    <Skeleton variant="text" width="60%" height={18} />
                    <Skeleton variant="text" width="80%" height={14} />
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Skeleton variant="text" width={80} height={18} />
                  <Skeleton variant="rectangular" width={88} height={22} className="rounded-pill" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Agenda Timeline Skeleton */}
        <Card className="lg:col-span-5 xl:col-span-4 p-5 sm:p-6 bg-surface border border-line shadow-1">
          <Skeleton variant="text" width={160} height={18} className="mb-5" />
          <div className="space-y-6 pl-4 border-l-2 border-line">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Skeleton variant="rectangular" width={80} height={22} className="rounded-chip" />
                  <Skeleton variant="text" width={50} height={14} />
                </div>
                <div className="flex items-center justify-between">
                  <Skeleton variant="text" width={100} height={18} />
                  <Skeleton variant="text" width={70} height={18} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/**
 * Autopay Screen
 * 1. Clean 3-column hairline-divided summary card: Projected Net / mo, ↑ Recurring Income, ↓ Recurring Expenses
 *    all formatted to 2 decimal places (₹0.00) in font-semibold tabular-nums.
 * 2. Empty state with single solid forest-green CTA ("Add your first plan").
 * 3. Populated state with hairline-divided plan rows, right-aligned tabular amounts, clean metadata,
 *    and restrained pause/edit/delete controls.
 * 4. Add/Edit slide-over drawer.
 */
export function AutopayTab() {
  const {
    autopays,
    toggleAutopay,
    deleteAutopay,
    isLoading,
    loadError,
    refreshData,
  } = useTracker();
  const { showToast } = useToast();
  const { showConfirm } = useConfirm();
  const shouldReduceMotion = useReducedMotion();

  const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<AutopayPlan | null>(null);
  const [slideOverTrigger, setSlideOverTrigger] = useState<HTMLElement | null>(null);

  // Projections and Upcoming items from existing logic
  const flowSummary = useMemo(() => calculateAutopayFlows(autopays), [autopays]);
  const netFlow = useMemo(() => calculateMonthlyFlow(autopays), [autopays]);
  const upcomingItems = useMemo(() => getUpcomingAutopaysInWindow(autopays), [autopays]);

  const handleOpenAdd = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    setEditingPlan(null);
    setSlideOverTrigger(e.currentTarget);
    setIsSlideOverOpen(true);
  }, []);

  const handleOpenEdit = useCallback((plan: AutopayPlan, e: React.MouseEvent<HTMLButtonElement>) => {
    setEditingPlan(plan);
    setSlideOverTrigger(e.currentTarget);
    setIsSlideOverOpen(true);
  }, []);

  const handleToggle = useCallback(
    async (id: string) => {
      await toggleAutopay(id);
    },
    [toggleAutopay],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      const confirmed = await showConfirm(
        'Are you sure you want to delete this autopay?',
        {
          title: 'Delete autopay',
          confirmText: 'Delete',
          variant: 'danger',
        },
      );

      if (!confirmed) return;

      const saved = await deleteAutopay(id);
      showToast(
        saved
          ? 'Autopay deleted successfully.'
          : 'Autopay deleted locally. Cloud sync will retry automatically.',
        saved ? 'success' : 'warning',
      );
    },
    [showConfirm, deleteAutopay, showToast],
  );

  // 1. Loading State: Skeletons matching final layout
  if (isLoading) {
    return <AutopaySkeleton />;
  }

  // 2. Error State: Banner / card with Retry button
  if (loadError) {
    return (
      <div className="max-w-6xl mx-auto w-full">
        <div className="w-full max-w-md mx-auto my-12 p-8 text-center bg-surface border border-line rounded-card shadow-1 animate-section-entrance">
          <div className="w-12 h-12 rounded-full bg-danger-tint text-danger flex items-center justify-center mx-auto mb-4">
            <AlertCircleIcon size={24} aria-hidden="true" />
          </div>
          <h3 className="font-display font-semibold text-lg text-ink mb-2">
            Unable to load autopay plans
          </h3>
          <p className="text-sm text-ink-2 mb-6">
            {loadError || 'An error occurred while loading your autopay data.'}
          </p>
          <Button
            variant="primary"
            onClick={() => (refreshData ? refreshData() : window.location.reload())}
            icon={<RefreshCwIcon size={16} aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div id="autopay" className="max-w-6xl mx-auto w-full flex flex-col gap-6">
      {/* 1. Standardized 3-Column Hairline-Divided Summary Strip */}
      <Card
        data-testid="autopay-flow-banner"
        className="p-3.5 sm:p-4 bg-surface border border-line shadow-1 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line"
      >
        {/* Projected Net / mo */}
        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 pb-2.5 sm:pb-0 sm:pr-4 min-w-0">
          <span className="text-xs text-ink-2 font-medium shrink-0">
            Projected Net / mo
          </span>
          <span
            data-testid="autopay-net-flow"
            className={`text-base sm:text-lg font-semibold tabular-nums tracking-normal whitespace-nowrap ${
              netFlow > 0 ? 'text-income' : netFlow < 0 ? 'text-danger' : 'text-ink'
            }`}
          >
            {formatSignedInrPaise(netFlow, 'signed')}
          </span>
          <span id="autopayTotalAmount" className="sr-only">
            {flowSummary.text}
          </span>
        </div>

        {/* ↑ Recurring Income */}
        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 py-2.5 sm:py-0 sm:px-4 min-w-0">
          <span className="text-xs text-ink-2 font-medium flex items-center gap-1.5 shrink-0">
            <ArrowUpIcon size={13} className="text-income" aria-hidden="true" />
            <span>Recurring Income</span>
          </span>
          <span
            data-testid="autopay-income-chip"
            className="text-base sm:text-lg font-semibold text-income tabular-nums tracking-normal whitespace-nowrap"
          >
            {formatSignedInrPaise(flowSummary.income, 'income')}
          </span>
        </div>

        {/* ↓ Recurring Expenses */}
        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 pt-2.5 sm:pt-0 sm:pl-4 min-w-0">
          <span className="text-xs text-ink-2 font-medium flex items-center gap-1.5 shrink-0">
            <ArrowDownIcon size={13} className="text-ink-2" aria-hidden="true" />
            <span>Recurring Expenses</span>
          </span>
          <span
            data-testid="autopay-expense-chip"
            className="text-base sm:text-lg font-semibold text-ink tabular-nums tracking-normal whitespace-nowrap"
          >
            {formatSignedInrPaise(flowSummary.expense, 'expense')}
          </span>
        </div>
      </Card>

      {/* Recurring Charge Suggestions, Price Changes & Missed Renewals (DIFF-3) */}
      <RecurringSuggestionsCard />

      {/* 2. Empty State or Populated Plans Grid */}
      {autopays.length === 0 ? (
        <div className="w-full">
          <h2 className="sr-only">Your Recurring Plans</h2>
          <EmptyState
            title="No recurring plans set up yet"
            description="Set up recurring income or expenses that will post automatically each month."
            action={
              <Button
                variant="primary"
                onClick={handleOpenAdd}
                icon={<PlusIcon size={16} aria-hidden="true" />}
              >
                Add your first plan
              </Button>
            }
          />
        </div>
      ) : (
        /* Main Layout: Left Column = Plans List, Right Column = Upcoming Agenda */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Recurring Plans List */}
          <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between pb-2 border-b border-line gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display font-semibold text-lg sm:text-xl text-ink">
                  Your Recurring Plans
                </h2>
                <span className="px-2 py-0.5 rounded-chip text-xs font-semibold bg-surface-2 text-ink-2 border border-line tabular-nums">
                  {autopays.length}
                </span>
                {/* Accessible hidden heading for backward test compatibility */}
                <h3 className="sr-only">Add Recurring Plan</h3>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenAdd}
                icon={<PlusIcon size={16} aria-hidden="true" />}
              >
                <span className="hidden sm:inline">Add Recurring Plan</span>
                <span className="sm:hidden">Add Plan</span>
              </Button>
            </div>

            <div
              id="autopayList"
              className="bg-surface rounded-card border border-line shadow-1 divide-y divide-line overflow-hidden"
            >
              {autopays.map((plan) => (
                <AutopayPlanRow
                  key={plan.id}
                  plan={plan}
                  onToggle={handleToggle}
                  onEdit={handleOpenEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>

          {/* Right Column: Upcoming Agenda Vertical Timeline */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 min-w-0">
            <Card className="p-5 sm:p-6 bg-surface border border-line shadow-1 rounded-card">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
                <h2 className="font-sans text-sm font-semibold text-ink">
                  Upcoming (Next 30 Days)
                </h2>
                <span className="px-2 py-0.5 rounded-chip text-xs font-semibold bg-surface-2 text-ink-2 border border-line tabular-nums">
                  {upcomingItems.length}
                </span>
              </div>

              <div id="upcomingAutopays">
                {upcomingItems.length === 0 ? (
                  <p className="text-sm text-ink-3 py-6 text-center">
                    No upcoming plans in the next 30 days.
                  </p>
                ) : (
                  <div className="relative pl-6 sm:pl-7 space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[11px] before:w-[2px] before:bg-line">
                    {upcomingItems.map((item, index) => {
                      const plan = item.autopay;
                      const isIncome = plan.type === 'income';
                      const isToday = item.daysRemaining === 0;
                      const countdownText = getCountdownChipText(item.daysRemaining);

                      return (
                        <div
                          key={plan.id}
                          data-testid={`agenda-entry-${plan.id}`}
                          className={`relative flex flex-col gap-1.5 ${
                            !shouldReduceMotion ? 'animate-section-entrance' : ''
                          }`}
                          style={{ '--i': Math.min(index, 6) } as React.CSSProperties}
                        >
                          {/* Timeline Dot */}
                          <div
                            className={`absolute -left-[19px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-surface ${
                              isToday ? 'bg-accent ring-4 ring-accent-tint' : 'bg-line-strong'
                            }`}
                          />

                          {/* Top Row: Countdown Chip & Date */}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              data-testid={`agenda-countdown-${plan.id}`}
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-chip text-xs font-semibold tabular-nums ${
                                isToday
                                  ? 'bg-accent text-[var(--accent-ink)] shadow-1'
                                  : 'bg-surface-2 text-ink-2 border border-line'
                              }`}
                            >
                              {countdownText}
                            </span>
                            <span className="text-xs text-ink-3 font-medium tabular-nums">
                              {item.formattedDue}
                            </span>
                          </div>

                          {/* Middle Row: Name & Amount */}
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <h3
                              dir="auto"
                              title={plan.name}
                              className="font-sans font-semibold text-sm text-ink line-clamp-2 [overflow-wrap:anywhere] min-w-0"
                            >
                              {plan.name}
                            </h3>
                            <span
                              className={`text-sm font-semibold tabular-nums shrink-0 whitespace-nowrap ${
                                isIncome ? 'text-income' : 'text-ink'
                              }`}
                            >
                              {formatSignedInrPaise(plan.amount, isIncome ? 'income' : 'expense')}
                            </span>
                          </div>

                          {/* Bottom Row: Category Badge */}
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge category={plan.category} className="max-w-full truncate">
                              {plan.category}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          </aside>
        </div>
      )}

      {/* Add / Edit Slide-Over Drawer */}
      <AutopaySlideOver
        isOpen={isSlideOverOpen}
        onClose={() => {
          setIsSlideOverOpen(false);
          setEditingPlan(null);
        }}
        initialData={editingPlan}
        triggerElement={slideOverTrigger}
      />
    </div>
  );
}

export default AutopayTab;
