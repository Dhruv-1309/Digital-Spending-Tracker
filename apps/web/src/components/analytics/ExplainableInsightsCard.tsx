import { useState, useMemo } from 'react';
import { Card, Button, Badge } from '../ui';
import {
  CalculatorIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  HourglassIcon,
  InfoIcon,
} from '../icons';
import {
  generateExplainableInsights,
  type CalculationBreakdown,
  type MonthEndProjectionResult,
} from '@moneytracker/shared';
import { CalculationBreakdownModal } from './CalculationBreakdownModal';

function formatInrPaise(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0.00';
  const isNegative = amount < 0;
  const formatted = Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export interface ExplainableInsightsCardProps {
  transactions: Array<{
    date: string;
    amount: number;
    amountPaise?: number | bigint;
    type: string;
    category: string;
    description?: string | null;
  }>;
  monthlyBudgetLimit?: number;
  className?: string;
}

export function ExplainableInsightsCard({
  transactions,
  monthlyBudgetLimit = 0,
  className = '',
}: ExplainableInsightsCardProps) {
  const [activeBreakdown, setActiveBreakdown] = useState<CalculationBreakdown | null>(null);

  const insights = useMemo(() => {
    return generateExplainableInsights({
      transactions,
      monthlyBudgetLimit,
    });
  }, [transactions, monthlyBudgetLimit]);

  const { projection, categoryVariances } = insights;

  // Render badge variant for month-end projection
  const getProjectionStatusBadge = (status: MonthEndProjectionResult['status']) => {
    switch (status) {
      case 'on-track':
        return <Badge variant="income">On Track</Badge>;
      case 'warning':
        return <Badge variant="warning">Pacing High</Badge>;
      case 'over-budget':
        return <Badge variant="danger">Over Budget</Badge>;
      default:
        return <Badge variant="neutral">Estimated</Badge>;
    }
  };

  return (
    <>
      <Card
        data-testid="explainable-insights-card"
        className={`p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 space-y-5 ${className}`}
        role="region"
        aria-labelledby="explainableInsightsTitle"
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 pb-3 border-b border-line">
          <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
            <CalculatorIcon size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="explainableInsightsTitle"
              className="font-display font-semibold text-base sm:text-lg text-ink text-balance"
            >
              Explainable Insights & Month-End Projection
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Calculated from your transactions. Click &ldquo;Show calculation&rdquo; to inspect the formula and steps.
            </p>
          </div>
        </div>

        {/* 1. Month-End Spending Projection Block */}
        <div
          className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            categoryVariances.length > 0 ? 'pb-5 border-b border-line' : ''
          }`}
        >
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink-2 uppercase tracking-wider">
                Month-End Projected Spend
              </span>
              {getProjectionStatusBadge(projection.status)}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span
                data-testid="projected-total-amount"
                className="font-display font-semibold text-2xl sm:text-3xl text-ink tabular-nums"
              >
                {formatInrPaise(projection.projectedTotal)}
              </span>
              <span className="text-xs text-ink-2 tabular-nums">
                at {formatInrPaise(projection.dailyPace)}/day pace
                {projection.monthlyLimit > 0
                  ? ` · Budget ${formatInrPaise(projection.monthlyLimit)}`
                  : ''}
              </span>
            </div>
          </div>

          <div className="shrink-0 self-start md:self-auto">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setActiveBreakdown(projection.breakdown)}
              icon={<InfoIcon size={14} aria-hidden="true" />}
              aria-label="Show calculation for month-end projection"
            >
              Show calculation
            </Button>
          </div>
        </div>

        {/* 2. Category 3-Month Rolling Average Variances */}
        {categoryVariances.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-2 uppercase tracking-wider">
              <HourglassIcon size={14} aria-hidden="true" />
              <span>Category Trends vs 3-Month Average</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              {categoryVariances.slice(0, 4).map((cat) => (
                <div
                  key={cat.category}
                  data-testid={`category-insight-${cat.category}`}
                  className="pt-3 border-t border-line flex flex-col justify-between gap-2 min-w-0"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <Badge category={cat.category} className="max-w-full truncate">
                        {cat.category}
                      </Badge>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums shrink-0 ${
                          cat.direction === 'above'
                            ? 'text-danger'
                            : cat.direction === 'below'
                            ? 'text-income'
                            : 'text-ink-2'
                        }`}
                      >
                        {cat.direction === 'above' ? (
                          <TrendingUpIcon size={13} aria-hidden="true" />
                        ) : cat.direction === 'below' ? (
                          <TrendingDownIcon size={13} aria-hidden="true" />
                        ) : null}
                        <span>
                          {cat.percentChange > 0 ? '+' : ''}
                          {cat.percentChange}%
                        </span>
                      </span>
                    </div>

                    <p className="text-xs text-ink-2 leading-relaxed text-pretty">
                      {cat.insightText}
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid={`show-calc-${cat.category}`}
                      onClick={() => setActiveBreakdown(cat.breakdown)}
                      className="text-xs text-[var(--accent-link)] hover:underline font-medium inline-flex items-center gap-1 py-1 px-1.5 -mr-1.5 rounded-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      title={`Show calculation for ${cat.category}`}
                    >
                      <InfoIcon size={12} aria-hidden="true" />
                      <span>Show calculation</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Accessible Calculation Breakdown Modal */}
      <CalculationBreakdownModal
        isOpen={Boolean(activeBreakdown)}
        onClose={() => setActiveBreakdown(null)}
        breakdown={activeBreakdown}
      />
    </>
  );
}
