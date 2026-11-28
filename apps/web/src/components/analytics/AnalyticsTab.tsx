import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import type { Chart, ChartOptions, ChartType, Plugin, TooltipItem, TooltipModel, Chart as ChartJS } from 'chart.js';
import '../../lib/chartConfig';
import type { AnalyticsPreset, AnalyticsPeriod } from '../../types';
import { useTracker } from '../../hooks/useTracker';
import {
  extractUniqueYears,
  getAnalyticsDateRange,
  filterAnalyticsTransactions,
  calculateAnalyticsSummary,
  calculateDailyExpenses,
  calculateExpensesByCategory,
  performTimeSeriesAnalysis,
  calculateSMAForecast,
  calculateMoneyRunway,
  getExpensesByDayOfWeek,
} from '../../lib/analytics';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SegmentedControl, type SegmentedOption } from '../ui/SegmentedControl';
import { Dropdown, type DropdownOption } from '../ui/Dropdown';
import { EmptyState } from '../ui/EmptyState';
import { formatIndianGrouping } from '../ui/formatIndianGrouping';
import { getCategoryBadgeColor, type CategoryPalette } from '../ui/categoryColors';
import { useChartTheme, getThemeTokens, cleanupChartTooltips } from '../../ui/chartTheme';
import {
  getDailyExpensesInsight,
  getCategoryExpensesInsight,
  getForecastInsight,
  getRunwayInsight,
  getWeekdayExpensesInsight,
} from './analyticsInsights';
import { ExplainableInsightsCard } from './ExplainableInsightsCard';
import { AnalyticsSkeleton } from './AnalyticsSkeleton';
import {
  AlertCircleIcon,
  RefreshCwIcon,
  BarChartIcon,
  PieChartIcon,
  AreaChartIcon,
  HourglassIcon,
  FlameIcon,
} from '../icons';

function formatInrPaise(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0.00';
  const isNegative = amount < 0;
  const formatted = Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

function parseColorToRgb(color: string, fallback: [number, number, number]): [number, number, number] {
  const trimmed = (color || '').trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    const fullHex =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex;
    if (fullHex.length === 6) {
      const r = parseInt(fullHex.slice(0, 2), 16);
      const g = parseInt(fullHex.slice(2, 4), 16);
      const b = parseInt(fullHex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b];
      }
    }
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return fallback;
}

function interpolateThemeColor(lowColor: string, highColor: string, intensity: number): string {
  const [r1, g1, b1] = parseColorToRgb(lowColor, [225, 242, 231]);
  const [r2, g2, b2] = parseColorToRgb(highColor, [11, 89, 57]);
  const t = Math.max(0, Math.min(1, intensity));
  const r = Math.round(r1 + t * (r2 - r1));
  const g = Math.round(g1 + t * (g2 - g1));
  const b = Math.round(b1 + t * (b2 - b1));
  return `rgb(${r}, ${g}, ${b})`;
}

function toRgba(color: string, alpha: number): string {
  const [r, g, b] = parseColorToRgb(color, [11, 89, 57]);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resolveCategoryTokenColor(palette: CategoryPalette, isDarkMode: boolean): string {
  if (!isDarkMode || typeof document === 'undefined') {
    return palette.ink;
  }
  const varMatch = palette.tokenInk.match(/^var\((--[^)]+)\)$/);
  if (varMatch) {
    const resolved = getComputedStyle(document.documentElement).getPropertyValue(varMatch[1]).trim();
    if (resolved) return resolved;
  }
  return palette.ink;
}

function truncateCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

function analyticsHtmlTooltip<TType extends ChartType = ChartType>(
  this: unknown,
  context: { chart: Chart; tooltip: TooltipModel<TType> },
) {
  const { chart, tooltip } = context;
  const parent = chart.canvas.parentNode as HTMLElement | null;
  if (!parent) return;

  let tooltipEl = parent.querySelector('.chartjs-custom-tooltip') as HTMLDivElement | null;
  if (!tooltipEl) {
    tooltipEl = document.createElement('div');
    tooltipEl.className = 'chartjs-custom-tooltip';
    tooltipEl.style.position = 'absolute';
    tooltipEl.style.pointerEvents = 'none';
    tooltipEl.style.zIndex = '50';
    tooltipEl.style.backgroundColor = 'var(--surface)';
    tooltipEl.style.color = 'var(--ink)';
    tooltipEl.style.border = '1px solid var(--line)';
    tooltipEl.style.borderRadius = 'var(--radius-btn, 10px)';
    tooltipEl.style.boxShadow = 'var(--shadow-2)';
    tooltipEl.style.padding = '8px 12px';
    tooltipEl.style.fontFamily = 'var(--font-body, "Instrument Sans", sans-serif)';
    tooltipEl.style.fontSize = '12px';
    tooltipEl.style.transition = 'opacity 120ms ease, transform 120ms ease';
    parent.style.position = 'relative';
    parent.appendChild(tooltipEl);
  }

  if (tooltip.opacity === 0) {
    tooltipEl.style.opacity = '0';
    return;
  }

  if (tooltip.body) {
    const titleLines = tooltip.title || [];
    const titleText = titleLines.join(' ');
    const fragment = document.createDocumentFragment();

    if (titleText) {
      const titleDiv = document.createElement('div');
      titleDiv.style.fontWeight = '600';
      titleDiv.style.color = 'var(--ink-2)';
      titleDiv.style.marginBottom = '6px';
      titleDiv.style.paddingBottom = '4px';
      titleDiv.style.borderBottom = '1px solid var(--line)';
      titleDiv.textContent = titleText;
      fragment.appendChild(titleDiv);
    }

    const listDiv = document.createElement('div');
    listDiv.style.display = 'flex';
    listDiv.style.flexDirection = 'column';
    listDiv.style.gap = '4px';

    tooltip.dataPoints.forEach((point) => {
      const raw = point.raw as number | null;
      if (raw === null || raw === undefined) return;
      const formattedVal = typeof raw === 'number' ? formatInrPaise(raw) : String(raw);
      const ds = point.dataset as Record<string, unknown>;
      const label = (ds.label as string) || point.label || '';
      const rawDotColor =
        (ds.borderColor as string) ||
        (Array.isArray(ds.backgroundColor)
          ? (ds.backgroundColor[point.dataIndex] as string)
          : (ds.backgroundColor as string)) ||
        'var(--accent)';
      const dotColor = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|var\(--[a-zA-Z0-9-]+\))$/.test(
        String(rawDotColor).trim(),
      )
        ? String(rawDotColor).trim()
        : 'var(--accent)';

      const rowDiv = document.createElement('div');
      rowDiv.style.display = 'flex';
      rowDiv.style.alignItems = 'center';
      rowDiv.style.justifyContent = 'space-between';
      rowDiv.style.gap = '14px';

      const leftSpan = document.createElement('span');
      leftSpan.style.display = 'flex';
      leftSpan.style.alignItems = 'center';
      leftSpan.style.gap = '6px';
      leftSpan.style.color = 'var(--ink-2)';

      const dotSpan = document.createElement('span');
      dotSpan.style.display = 'inline-block';
      dotSpan.style.width = '8px';
      dotSpan.style.height = '8px';
      dotSpan.style.borderRadius = '50%';
      dotSpan.style.backgroundColor = dotColor;

      const labelSpan = document.createElement('span');
      labelSpan.textContent = label;

      leftSpan.appendChild(dotSpan);
      leftSpan.appendChild(labelSpan);

      const valSpan = document.createElement('span');
      valSpan.style.fontWeight = '600';
      valSpan.style.fontVariantNumeric = 'tabular-nums';
      valSpan.style.color = 'var(--ink)';
      valSpan.textContent = formattedVal;

      rowDiv.appendChild(leftSpan);
      rowDiv.appendChild(valSpan);
      listDiv.appendChild(rowDiv);
    });
    fragment.appendChild(listDiv);

    if (tooltip.footer && tooltip.footer.length > 0) {
      const footerDiv = document.createElement('div');
      footerDiv.style.marginTop = '6px';
      footerDiv.style.paddingTop = '4px';
      footerDiv.style.borderTop = '1px solid var(--line)';
      footerDiv.style.fontSize = '11px';
      footerDiv.style.color = 'var(--ink-2)';
      footerDiv.textContent = tooltip.footer.join(' ');
      fragment.appendChild(footerDiv);
    }

    tooltipEl.replaceChildren(fragment);
  }

  const { offsetLeft: positionX, offsetTop: positionY } = chart.canvas;
  tooltipEl.style.opacity = '1';

  const tooltipWidth = tooltipEl.offsetWidth || 140;
  const tooltipHeight = tooltipEl.offsetHeight || 60;
  let left = positionX + tooltip.caretX - tooltipWidth / 2;
  let top = positionY + tooltip.caretY - tooltipHeight - 10;

  if (top < 0) {
    top = positionY + tooltip.caretY + 12;
  }
  const containerWidth = parent.clientWidth;
  if (left + tooltipWidth > containerWidth - 8) {
    left = containerWidth - tooltipWidth - 8;
  }
  if (left < 8) {
    left = 8;
  }

  tooltipEl.style.left = `${left}px`;
  tooltipEl.style.top = `${top}px`;
}

const PRESET_OPTIONS: SegmentedOption[] = [
  { value: 'this-week', label: 'This Week' },
  { value: 'this-month', label: 'This Month' },
  { value: 'last-30-days', label: 'Last 30 Days' },
];

const PERIOD_OPTIONS: DropdownOption[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'overall', label: 'Overall' },
];

const MONTH_OPTIONS: DropdownOption[] = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export function AnalyticsTab() {
  const { transactions, budgetGoal, isLoading, loadError, refreshData } = useTracker();
  const { themeTokens, animation } = useChartTheme();

  const now = useMemo(() => new Date(), []);
  const currentYearStr = String(now.getFullYear());
  const currentMonthStr = String(now.getMonth() + 1).padStart(2, '0');

  // Default month & year: current month/year if transactions exist in it or if empty;
  // otherwise latest month with transactions
  const defaultMonthYear = useMemo(() => {
    if (transactions.length === 0) {
      return { month: currentMonthStr, year: currentYearStr };
    }
    const currentMonthKey = `${currentYearStr}-${currentMonthStr}`;
    const hasCurrentMonthTx = transactions.some(
      (t) => t.date && t.date.startsWith(currentMonthKey),
    );
    if (hasCurrentMonthTx) {
      return { month: currentMonthStr, year: currentYearStr };
    }
    const validDates = transactions
      .map((t) => t.date)
      .filter((d) => d && d.length >= 7)
      .sort()
      .reverse();
    if (validDates.length > 0) {
      const [y, m] = validDates[0].split('-');
      return { month: m, year: y };
    }
    return { month: currentMonthStr, year: currentYearStr };
  }, [transactions, currentMonthStr, currentYearStr]);

  const [preset, setPreset] = useState<AnalyticsPreset>(null);
  const [period, setPeriod] = useState<AnalyticsPeriod>('monthly');
  const [userSelectedMonth, setUserSelectedMonth] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('month') || null;
  });
  const [userSelectedYear, setUserSelectedYear] = useState<string | null>(null);

  const selectedMonth = userSelectedMonth ?? defaultMonthYear.month;
  const selectedYear = userSelectedYear ?? defaultMonthYear.year;

  // Sync month with browser Back / Forward (popstate, UX-12)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const m = params.get('month');
      setUserSelectedMonth(m || null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Category Doughnut <-> Legend bidirectional hover state
  const [hoveredCategoryIndex, setHoveredCategoryIndex] = useState<number | null>(null);
  const [openDropdown, setOpenDropdown] = useState<'period' | 'month' | 'year' | null>(null);
  const doughnutRef = useRef<ChartJS<'doughnut'> | null>(null);

  // Cleanup tooltips on unmount
  useEffect(() => {
    return () => cleanupChartTooltips();
  }, []);

  const availableYears = useMemo(() => {
    return extractUniqueYears(transactions, now.getFullYear());
  }, [transactions, now]);

  const yearOptions: DropdownOption[] = useMemo(() => {
    return availableYears.map((y) => ({ value: y, label: y }));
  }, [availableYears]);

  const handlePreset = useCallback((clickedPreset: string) => {
    setOpenDropdown(null);
    setPreset((prev) => (prev === clickedPreset ? null : (clickedPreset as AnalyticsPreset)));
  }, []);

  const handlePeriodChange = useCallback((val: string) => {
    setOpenDropdown(null);
    setPreset(null);
    setPeriod(val as AnalyticsPeriod);
  }, []);

  const handleMonthChange = useCallback((val: string) => {
    setOpenDropdown(null);
    setPreset(null);
    setUserSelectedMonth(val);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (val) {
          url.searchParams.set('month', val);
        } else {
          url.searchParams.delete('month');
        }
        if (url.pathname === '/' && !url.searchParams.has('tab')) {
          url.searchParams.set('tab', 'analytics');
        }
        const newSearch = url.searchParams.toString();
        const target = `${url.pathname}${newSearch ? `?${newSearch}` : ''}${url.hash}`;
        window.history.pushState({}, '', target);
      } catch {
        // ignore history state error
      }
    }
  }, []);

  const handleYearChange = useCallback((val: string) => {
    setOpenDropdown(null);
    setPreset(null);
    setUserSelectedYear(val);
  }, []);

  const makeDropdownOpenHandler = useCallback(
    (key: 'period' | 'month' | 'year') => (open: boolean) => {
      setOpenDropdown((prev) => (open ? key : prev === key ? null : prev));
    },
    [],
  );

  // Filter transactions
  const dateRange = useMemo(() => {
    return getAnalyticsDateRange(preset, period, selectedYear, selectedMonth, now);
  }, [preset, period, selectedYear, selectedMonth, now]);

  const filteredTransactions = useMemo(() => {
    return filterAnalyticsTransactions(transactions, dateRange);
  }, [transactions, dateRange]);

  // Summaries
  const summary = useMemo(() => {
    return calculateAnalyticsSummary(filteredTransactions);
  }, [filteredTransactions]);

  // 1. Daily Expenses Data
  const dailyData = useMemo(() => {
    return calculateDailyExpenses(filteredTransactions);
  }, [filteredTransactions]);

  const dailyBarData = useMemo(() => {
    return {
      labels: dailyData.labels,
      datasets: [
        {
          label: 'Daily Expenses',
          data: dailyData.amounts,
          backgroundColor: themeTokens.accent,
          hoverBackgroundColor: themeTokens.accent,
          maxBarThickness: 48,
          borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 0, bottomRight: 0 },
          borderSkipped: 'bottom' as const,
        },
      ],
    };
  }, [dailyData, themeTokens.accent]);

  const dailyBarOptions: ChartOptions<'bar'> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation,
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: false,
          external: analyticsHtmlTooltip,
        },
      },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: themeTokens.line, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
            callback: (value: string | number) => `₹${formatIndianGrouping(Number(value))}`,
          },
        },
      },
    };
  }, [animation, themeTokens]);

  // 2. Expense by Category Data
  const categoryData = useMemo(() => {
    return calculateExpensesByCategory(filteredTransactions);
  }, [filteredTransactions]);

  const categoryTotal = useMemo(() => {
    return categoryData.amounts.reduce((sum, val) => sum + val, 0);
  }, [categoryData]);

  // Use Badge color assignment for category colors (SPEC Section 3 & Task 5)
  const categoryPalettes = useMemo(() => {
    return categoryData.labels.map((label) => getCategoryBadgeColor(label));
  }, [categoryData.labels]);

  const isDarkTheme = themeTokens.surface !== '#FFFFFF';
  const categoryChartColors = useMemo(() => {
    return categoryPalettes.map((p) => resolveCategoryTokenColor(p, isDarkTheme));
  }, [categoryPalettes, isDarkTheme]);

  const pieData = useMemo(() => {
    return {
      labels: categoryData.labels,
      datasets: [
        {
          data: categoryData.amounts,
          backgroundColor: categoryChartColors,
          hoverBackgroundColor: categoryChartColors,
          borderWidth: 2,
          borderColor: themeTokens.surface,
          hoverOffset: 6,
        },
      ],
    };
  }, [categoryData, categoryChartColors, themeTokens.surface]);

  // Keep live category state in a ref updated in an effect so the Chart.js plugin
  // never reads stale closures and satisfies React Compiler ref rules.
  const doughnutPluginStateRef = useRef({ categoryData, categoryTotal });
  useEffect(() => {
    doughnutPluginStateRef.current = { categoryData, categoryTotal };
    doughnutRef.current?.update('none');
  }, [categoryData, categoryTotal, themeTokens]);

  // Small Chart.js plugin to draw category name and amount in the centre
  const doughnutCentreTextPlugin: Plugin<'doughnut'> = useMemo(() => {
    return {
      id: 'categoryDoughnutCentreText',
      afterDraw(chart) {
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const { categoryData: latestCatData, categoryTotal: latestTotal } = doughnutPluginStateRef.current;
        const liveTokens = getThemeTokens();
        const activeElements = chart.getActiveElements();

        let title = 'Total Expenses';
        let amount = formatInrPaise(latestTotal);
        let share = '';

        if (activeElements.length > 0) {
          const idx = activeElements[0].index;
          if (latestCatData.labels[idx]) {
            title = latestCatData.labels[idx];
            const val = latestCatData.amounts[idx] || 0;
            amount = formatInrPaise(val);
            share = latestTotal > 0 ? `${((val / latestTotal) * 100).toFixed(1)}%` : '0%';
          }
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cx = (chartArea.left + chartArea.right) / 2;
        const cy = (chartArea.top + chartArea.bottom) / 2;
        const innerMaxWidth = Math.max(80, Math.min(chartArea.width, chartArea.height) * 0.56);

        ctx.font = `500 12px ${liveTokens.fontBody}`;
        ctx.fillStyle = liveTokens.ink2;
        ctx.fillText(truncateCanvasText(ctx, title, innerMaxWidth), cx, share ? cy - 14 : cy - 8);

        ctx.font = `600 17px ${liveTokens.fontBody}`;
        ctx.fillStyle = liveTokens.ink;
        ctx.fillText(amount, cx, share ? cy + 6 : cy + 12, innerMaxWidth);

        if (share) {
          ctx.font = `500 11px ${liveTokens.fontBody}`;
          ctx.fillStyle = liveTokens.ink2;
          ctx.fillText(share, cx, cy + 24);
        }

        ctx.restore();
      },
    };
  }, []);

  const pieOptions: ChartOptions<'doughnut'> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: false,
          external: analyticsHtmlTooltip,
        },
      },
      onHover: (_event, elements) => {
        const nextIdx = elements.length > 0 ? elements[0].index : null;
        setHoveredCategoryIndex((prev) => (prev === nextIdx ? prev : nextIdx));
      },
    };
  }, [animation]);

  // Legend hover row -> chart segment highlight
  const highlightChartSegment = useCallback((index: number | null) => {
    if (!doughnutRef.current) return;
    if (index !== null) {
      doughnutRef.current.setActiveElements([{ datasetIndex: 0, index }]);
    } else {
      doughnutRef.current.setActiveElements([]);
    }
    doughnutRef.current.update();
  }, []);

  // 3. Time Series Data & Forecast & Runway
  const timeSeriesAnalysis = useMemo(() => {
    return performTimeSeriesAnalysis(filteredTransactions);
  }, [filteredTransactions]);

  const forecast = useMemo(() => {
    return calculateSMAForecast(
      timeSeriesAnalysis.rawDates,
      timeSeriesAnalysis.amounts,
      7,
      7,
    );
  }, [timeSeriesAnalysis]);

  const runway = useMemo(() => {
    return calculateMoneyRunway(
      transactions,
      timeSeriesAnalysis.stats.averageDailySpending,
      now,
    );
  }, [transactions, timeSeriesAnalysis.stats.averageDailySpending, now]);

  const timeSeriesLineData = useMemo(() => {
    const allLabels = [...timeSeriesAnalysis.dates, ...forecast.forecastDates];
    const roundedActualAmounts = timeSeriesAnalysis.amounts.map((v) => Number(v.toFixed(2)));
    const roundedForecastAmounts = forecast.forecastAmounts.map((v) => Number(v.toFixed(2)));
    const datasets = [
      {
        label: 'Daily Expenses',
        data: [
          ...roundedActualAmounts,
          ...Array(forecast.forecastDates.length).fill(null),
        ],
        borderColor: themeTokens.ink,
        backgroundColor: toRgba(themeTokens.ink, 0.06),
        borderWidth: 2,
        fill: true,
        tension: 0.2,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: themeTokens.surface,
        pointBorderColor: themeTokens.ink,
        pointBorderWidth: 2,
      },
    ];

    if (forecast.forecastDates.length > 0) {
      datasets.push({
        label: '7-Day Forecast (SMA)',
        data: [
          ...Array(Math.max(0, roundedActualAmounts.length - 1)).fill(null),
          roundedActualAmounts[roundedActualAmounts.length - 1],
          ...roundedForecastAmounts,
        ],
        borderColor: themeTokens.accent,
        backgroundColor: toRgba(themeTokens.accent, 0.08),
        borderWidth: 2,
        // @ts-expect-error borderDash is valid on Line dataset
        borderDash: [6, 4],
        fill: false,
        tension: 0,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: themeTokens.surface,
        pointBorderColor: themeTokens.accent,
        pointBorderWidth: 2,
        pointStyle: 'rectRot',
      });
    }

    return {
      labels: allLabels,
      datasets,
    };
  }, [timeSeriesAnalysis, forecast, themeTokens]);

  const timeSeriesLineOptions: ChartOptions<'line'> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            color: themeTokens.ink2,
            font: { family: themeTokens.fontBody, size: 12, weight: 500 },
          },
        },
        tooltip: {
          enabled: false,
          external: analyticsHtmlTooltip,
        },
      },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
            maxRotation: 45,
            minRotation: 0,
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: themeTokens.line, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
            callback: (value: string | number) => `₹${formatIndianGrouping(Number(value))}`,
          },
        },
      },
    };
  }, [animation, themeTokens]);

  // 4. Day of Week Analysis
  const dayOfWeekData = useMemo(() => {
    return getExpensesByDayOfWeek(filteredTransactions);
  }, [filteredTransactions]);

  const dayOfWeekBarData = useMemo(() => {
    const days = Object.keys(dayOfWeekData.dayTotals);
    const totals = Object.values(dayOfWeekData.dayTotals);
    const maxTotal = Math.max(...totals, 1);

    // Intensity scale using design tokens: forest-green in light mode, mint in dark mode
    const colors = totals.map((total) => {
      const intensity = total > 0 ? 0.2 + 0.8 * (total / maxTotal) : 0;
      return interpolateThemeColor(themeTokens.accentTint, themeTokens.accent, intensity);
    });

    return {
      labels: days,
      datasets: [
        {
          label: 'Total Spending',
          data: totals,
          backgroundColor: colors,
          hoverBackgroundColor: themeTokens.accent,
          maxBarThickness: 48,
          borderWidth: 0,
          borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 0, bottomRight: 0 },
          borderSkipped: 'bottom' as const,
        },
      ],
    };
  }, [dayOfWeekData, themeTokens.accentTint, themeTokens.accent]);

  const dayOfWeekBarOptions: ChartOptions<'bar'> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (context: TooltipItem<'bar'>[]) => {
              const day = context[0].label;
              const count = dayOfWeekData.dayCounts[day] || 0;
              return `${day} (${count} transaction${count !== 1 ? 's' : ''})`;
            },
            label: (context: TooltipItem<'bar'>) => {
              const day = context.label;
              const total = context.parsed.y;
              const avg = dayOfWeekData.dayAverages[day] || 0;
              return [
                `Total: ${formatInrPaise(Number(total))}`,
                `Average: ${formatInrPaise(avg)} per transaction`,
              ];
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: themeTokens.line, drawBorder: false },
          ticks: {
            color: themeTokens.ink3,
            font: { family: themeTokens.fontBody, size: 11, weight: 500 },
            callback: (value: string | number) => `₹${formatIndianGrouping(Number(value))}`,
          },
        },
      },
    };
  }, [animation, dayOfWeekData, themeTokens]);

  const tsStats = timeSeriesAnalysis.stats;

  // 1. Loading State Skeletons
  if (isLoading) {
    return <AnalyticsSkeleton />;
  }

  // 2. Error State with Retry
  if (loadError) {
    return (
      <div id="analytics" className="w-full max-w-md mx-auto my-12 p-8 text-center bg-surface border border-line rounded-card shadow-1 animate-section-entrance">
        <div className="w-12 h-12 rounded-full bg-danger-tint text-danger flex items-center justify-center mx-auto mb-4">
          <AlertCircleIcon size={24} />
        </div>
        <h2 className="font-display font-semibold text-lg text-ink mb-2">
          Unable to load analytics
        </h2>
        <p className="text-sm text-ink-2 mb-6">
          {loadError || 'An error occurred while calculating analytics data.'}
        </p>
        <Button
          variant="secondary"
          onClick={() => (refreshData ? refreshData() : window.location.reload())}
          className="gap-2 mx-auto"
        >
          <RefreshCwIcon size={16} />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  return (
    <div id="analytics" className="w-full space-y-6">
      {/* 1. Filter Controls Bar */}
      <div className="pb-4 border-b border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Presets SegmentedControl with sliding indicator */}
        <div id="analyticsPresets" className="flex items-center max-w-full">
          <SegmentedControl
            id="analyticsPresetsControl"
            aria-label="Date range presets"
            tone="accent"
            options={PRESET_OPTIONS}
            value={preset || ''}
            onChange={handlePreset}
            size="md"
            className="max-w-full"
          />
        </div>

        {/* Period granularity and year/month dropdowns on right */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <div className="flex-1 min-w-[7.5rem] sm:flex-none sm:w-32">
            <Dropdown
              id="analyticsPeriod"
              value={period}
              options={PERIOD_OPTIONS}
              onChange={handlePeriodChange}
              isOpen={openDropdown === 'period'}
              onOpenChange={makeDropdownOpenHandler('period')}
            />
          </div>

          <div
            id="analyticsMonthWrap"
            className={period !== 'monthly' ? 'hidden' : 'flex-1 min-w-[8.5rem] sm:flex-none sm:w-36'}
          >
            <Dropdown
              id="analyticsMonth"
              value={selectedMonth}
              options={MONTH_OPTIONS}
              onChange={handleMonthChange}
              isOpen={openDropdown === 'month'}
              onOpenChange={makeDropdownOpenHandler('month')}
            />
          </div>

          <div
            id="analyticsYearWrap"
            className={period !== 'monthly' && period !== 'yearly' ? 'hidden' : 'w-24 sm:w-28 shrink-0'}
          >
            <Dropdown
              id="analyticsYear"
              value={selectedYear}
              options={yearOptions}
              onChange={handleYearChange}
              isOpen={openDropdown === 'year'}
              onOpenChange={makeDropdownOpenHandler('year')}
            />
          </div>
        </div>
      </div>

      {/* 3. Empty State when no transactions in selected period */}
      {filteredTransactions.length === 0 ? (
        <div className="py-12">
          <EmptyState
            title="No transactions in this period"
            description="There are no transactions recorded for the selected date range. Try choosing another preset or period."
            action={
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setOpenDropdown(null);
                  setPreset(null);
                  setPeriod('overall');
                }}
              >
                View Overall Analytics
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Unified Hairline-Divided Summary Strip */}
          <Card
            id="analyticsSummaryGrid"
            className="p-0 bg-surface border border-line shadow-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden"
          >
            <div className="px-4 py-3.5 sm:p-4 border-b lg:border-b-0 sm:border-r border-line flex items-center justify-between sm:flex-col sm:items-start gap-1.5 min-w-0">
              <span className="text-xs text-ink-2 font-medium shrink-0">Income</span>
              <span
                id="analyticsIncome"
                className="text-base sm:text-lg font-semibold text-income tabular-nums tracking-normal whitespace-nowrap"
              >
                {formatInrPaise(summary.income)}
              </span>
            </div>

            <div className="px-4 py-3.5 sm:p-4 border-b lg:border-b-0 lg:border-r border-line flex items-center justify-between sm:flex-col sm:items-start gap-1.5 min-w-0">
              <span className="text-xs text-ink-2 font-medium shrink-0">Expenses</span>
              <span
                id="analyticsExpenses"
                className="text-base sm:text-lg font-semibold text-ink tabular-nums tracking-normal whitespace-nowrap"
              >
                {formatInrPaise(summary.expenses)}
              </span>
            </div>

            <div className="px-4 py-3.5 sm:p-4 border-b sm:border-b-0 sm:border-r border-line flex items-center justify-between sm:flex-col sm:items-start gap-1.5 min-w-0">
              <span className="text-xs text-ink-2 font-medium shrink-0">Net Savings</span>
              <span
                id="analyticsNet"
                className={`text-base sm:text-lg font-semibold tabular-nums tracking-normal whitespace-nowrap ${
                  summary.net >= 0 ? 'text-income' : 'text-danger'
                }`}
              >
                {formatInrPaise(summary.net)}
              </span>
            </div>

            <div className="px-4 py-3.5 sm:p-4 flex items-center justify-between sm:flex-col sm:items-start gap-1.5 min-w-0">
              <span className="text-xs text-ink-2 font-medium shrink-0">Transactions</span>
              <span
                id="analyticsCount"
                className="text-base sm:text-lg font-semibold text-ink tabular-nums tracking-normal whitespace-nowrap"
              >
                {summary.count.toLocaleString('en-IN')}
              </span>
            </div>
          </Card>

          {/* Explainable Insights & Month-End Pace Projection */}
          <ExplainableInsightsCard
            transactions={transactions}
            monthlyBudgetLimit={budgetGoal?.monthlyExpenseLimit}
          />

          {/* Grid: Daily Expenses & Category Doughnut */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 4. Daily Expenses Card */}
            <Card className="p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-4 pb-2 border-b border-line">
                  <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
                    <BarChartIcon size={16} aria-hidden="true" />
                  </div>
                  <h2 className="font-display font-semibold text-ink text-base sm:text-lg">Daily Expenses</h2>
                </div>

                {dailyData.labels.length === 0 ? (
                  <div className="flex items-center justify-center h-64 text-sm text-ink-2">
                    No expense data available
                  </div>
                ) : (
                  <div className="h-64 relative w-full">
                    <Bar
                      data={dailyBarData}
                      options={dailyBarOptions}
                      aria-label="Daily expenses bar chart"
                    />

                    {/* Visually hidden data table */}
                    <div className="sr-only">
                      <h3>Daily Expenses Table</h3>
                      <table>
                        <caption>Daily expenses for the selected period</caption>
                        <thead>
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dailyData.labels.map((lbl, idx) => (
                            <tr key={lbl}>
                              <td>{lbl}</td>
                              <td>{formatInrPaise(dailyData.amounts[idx])}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* 1 sentence underneath */}
              <div className="mt-4 pt-3 border-t border-line/70 flex items-start gap-2 text-xs text-ink-2 font-sans leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-1.5" aria-hidden="true" />
                <p className="text-pretty">{getDailyExpensesInsight(dailyData)}</p>
              </div>
            </Card>

            {/* 5. Category Doughnut Card with Linked Legend */}
            <Card className="p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-4 pb-2 border-b border-line">
                  <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
                    <PieChartIcon size={16} aria-hidden="true" />
                  </div>
                  <h2 className="font-display font-semibold text-ink text-base sm:text-lg">Expense by Category</h2>
                </div>

                {categoryData.labels.length === 0 ? (
                  <div className="flex items-center justify-center h-64 text-sm text-ink-2">
                    No category expense data available
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    {/* Doughnut Chart */}
                    <div className="sm:col-span-5 h-56 relative w-full flex items-center justify-center">
                      <Doughnut
                        ref={doughnutRef}
                        data={pieData}
                        options={pieOptions}
                        plugins={[doughnutCentreTextPlugin]}
                        aria-label="Expense by category doughnut chart"
                      />
                    </div>

                    {/* Interactive Legend beside it with percent bars */}
                    <div className="sm:col-span-7 space-y-2 max-h-60 overflow-y-auto pr-1">
                      {categoryData.labels.map((label, idx) => {
                        const amount = categoryData.amounts[idx];
                        const pct = categoryTotal > 0 ? ((amount / categoryTotal) * 100).toFixed(1) : '0';
                        const palette = categoryPalettes[idx];
                        const isHovered = hoveredCategoryIndex === idx;

                        return (
                          <div
                            key={label}
                            tabIndex={0}
                            role="button"
                            aria-label={`${label}: ${formatInrPaise(amount)} (${pct}%)`}
                            onMouseEnter={() => {
                              setHoveredCategoryIndex(idx);
                              highlightChartSegment(idx);
                            }}
                            onMouseLeave={() => {
                              setHoveredCategoryIndex(null);
                              highlightChartSegment(null);
                            }}
                            onFocus={() => {
                              setHoveredCategoryIndex(idx);
                              highlightChartSegment(idx);
                            }}
                            onBlur={() => {
                              setHoveredCategoryIndex(null);
                              highlightChartSegment(null);
                            }}
                            className={`p-2 rounded-btn transition-all duration-fast select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                              isHovered
                                ? 'bg-surface-2 ring-1 ring-line-strong'
                                : hoveredCategoryIndex !== null
                                  ? 'opacity-40'
                                  : 'hover:bg-surface-2'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-sans gap-2 min-w-0">
                              <Badge category={label} className="max-w-full truncate">
                                {label}
                              </Badge>
                              <div className="text-right shrink-0 whitespace-nowrap">
                                <span className="font-semibold text-ink tabular-nums">
                                  {formatInrPaise(amount)}
                                </span>
                                <span className="text-ink-2 ml-1.5 tabular-nums">({pct}%)</span>
                              </div>
                            </div>

                            {/* Percent bar */}
                            <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden mt-1.5">
                              <div
                                className="h-full rounded-full transition-all duration-base"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: palette.tokenInk,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Visually hidden data table */}
                    <div className="sr-only">
                      <h3>Expenses by Category Table</h3>
                      <table>
                        <caption>Category breakdown for the selected period</caption>
                        <thead>
                          <tr>
                            <th scope="col">Category</th>
                            <th scope="col">Amount</th>
                            <th scope="col">Share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categoryData.labels.map((cat, idx) => (
                            <tr key={cat}>
                              <td>{cat}</td>
                              <td>{formatInrPaise(categoryData.amounts[idx])}</td>
                              <td>
                                {categoryTotal > 0
                                  ? ((categoryData.amounts[idx] / categoryTotal) * 100).toFixed(1)
                                  : '0'}
                                %
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* 1 sentence underneath */}
              <div className="mt-4 pt-3 border-t border-line/70 flex items-start gap-2 text-xs text-ink-2 font-sans leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-1.5" aria-hidden="true" />
                <p className="text-pretty">{getCategoryExpensesInsight(categoryData)}</p>
              </div>
            </Card>
          </div>

          {/* Grid: 6. Forecast & 7. Money Runway */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 6. Forecast Card */}
            <Card className="lg:col-span-2 p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-4 pb-2 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
                      <AreaChartIcon size={16} aria-hidden="true" />
                    </div>
                    <h2 className="font-display font-semibold text-ink text-base sm:text-lg text-balance">
                      Time Series Analysis - Expense Trends
                    </h2>
                  </div>

                  {forecast.forecastDates.length > 0 && (
                    <Badge
                      variant={
                        forecast.confidence === 'high'
                          ? 'income'
                          : forecast.confidence === 'medium'
                            ? 'warning'
                            : 'danger'
                      }
                      className="text-xs"
                    >
                      Confidence: {forecast.confidence.toUpperCase()}
                    </Badge>
                  )}
                </div>

                {timeSeriesAnalysis.dates.length === 0 ? (
                  <div className="flex items-center justify-center h-64 text-sm text-ink-2">
                    No expense data available for time series analysis
                  </div>
                ) : (
                  <>
                    <div className="h-64 relative w-full mb-4">
                      <Line
                        data={timeSeriesLineData}
                        options={timeSeriesLineOptions}
                        aria-label="Time series expense trends and 7-day forecast line chart"
                      />

                      {/* Visually hidden data table */}
                      <div className="sr-only">
                        <h3>Expense Trends & Forecast Table</h3>
                        <table>
                          <caption>Daily spending and 7-day forecast predictions</caption>
                          <thead>
                            <tr>
                              <th scope="col">Date</th>
                              <th scope="col">Actual Expense</th>
                              <th scope="col">Predicted Expense</th>
                            </tr>
                          </thead>
                          <tbody>
                            {timeSeriesAnalysis.rawDates.map((date, idx) => (
                              <tr key={date}>
                                <td>{date}</td>
                                <td>{formatInrPaise(timeSeriesAnalysis.amounts[idx])}</td>
                                <td>—</td>
                              </tr>
                            ))}
                            {forecast.forecastDates.map((date, idx) => (
                              <tr key={date}>
                                <td>{date} (Predicted)</td>
                                <td>—</td>
                                <td>{formatInrPaise(forecast.forecastAmounts[idx])}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Stats Strip (flattened with hairline top divider) */}
                    <div
                      id="timeSeriesStats"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 border-t border-line text-xs font-sans"
                    >
                      <div>
                        <span className="text-ink-2 block">Total Period</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {tsStats.totalDays} {tsStats.totalDays === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-2 block">Active Spending Days</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {tsStats.daysWithSpending} {tsStats.daysWithSpending === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-2 block">Avg Daily Spend</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {formatInrPaise(tsStats.averageDailySpending)}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-2 block">Predicted Daily SMA</span>
                        <span className="font-semibold text-[var(--accent-link)] tabular-nums">
                          {formatInrPaise(forecast.smaValue)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 1 sentence underneath */}
              <div className="mt-4 pt-3 border-t border-line/70 flex items-start gap-2 text-xs text-ink-2 font-sans leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-1.5" aria-hidden="true" />
                <p className="text-pretty">{getForecastInsight(forecast)}</p>
              </div>
            </Card>

            {/* 7. Money Runway Card */}
            <Card className="p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4 pb-2 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
                      <HourglassIcon size={16} aria-hidden="true" />
                    </div>
                    <h2 className="font-display font-semibold text-ink text-base sm:text-lg">Money Runway</h2>
                  </div>
                  <Badge
                    variant={
                      runway.daysRemaining === null || runway.daysRemaining === Infinity
                        ? 'income'
                        : runway.daysRemaining <= 7
                          ? 'danger'
                          : runway.daysRemaining <= 30
                            ? 'warning'
                            : 'income'
                    }
                    className="text-xs"
                  >
                    {runway.daysRemaining === null || runway.daysRemaining === Infinity
                      ? 'Sustainable'
                      : runway.daysRemaining <= 7
                        ? 'Critical'
                        : runway.daysRemaining <= 30
                          ? 'Watch'
                          : 'Healthy'}
                  </Badge>
                </div>

                {/* Days remaining large figure */}
                <div className="my-5">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`font-display text-4xl sm:text-5xl font-semibold tabular-nums tracking-tight ${
                        runway.daysRemaining === null || runway.daysRemaining === Infinity
                          ? 'text-income'
                          : runway.daysRemaining <= 7
                            ? 'text-danger'
                            : runway.daysRemaining <= 30
                              ? 'text-warning'
                              : 'text-income'
                      }`}
                    >
                      {runway.daysRemaining === null || runway.daysRemaining === Infinity ? '∞' : runway.daysRemaining}
                    </span>
                    <span className="text-ink-2 font-sans text-sm font-medium">
                      {runway.daysRemaining === null || runway.daysRemaining === Infinity ? 'days (Sustainable)' : 'days remaining'}
                    </span>
                  </div>
                </div>

                {/* Metrics list */}
                <div className="space-y-3 pt-3 border-t border-line text-xs font-sans">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-2">Estimated Depletion</span>
                    <span className="font-semibold text-ink tabular-nums text-right">
                      {runway.depletionDate}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-2">Daily Burn Rate</span>
                    <span className="font-semibold text-ink tabular-nums text-right">
                      {runway.burnRatePercent}%/day
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-2">Current Balance</span>
                    <span
                      className={`font-semibold tabular-nums text-right ${
                        runway.balance >= 0 ? 'text-income' : 'text-danger'
                      }`}
                    >
                      {formatInrPaise(runway.balance)}
                    </span>
                  </div>
                </div>

                {/* Visually hidden data table */}
                <div className="sr-only">
                  <h3>Money Runway Summary Table</h3>
                  <table>
                    <caption>Estimated runway and burn metrics</caption>
                    <tbody>
                      <tr>
                        <td>Current Balance</td>
                        <td>{formatInrPaise(runway.balance)}</td>
                      </tr>
                      <tr>
                        <td>Days Remaining</td>
                        <td>
                          {runway.daysRemaining === null || runway.daysRemaining === Infinity
                            ? 'N/A (Sustainable)'
                            : runway.daysRemaining}
                        </td>
                      </tr>
                      <tr>
                        <td>Estimated Depletion Date</td>
                        <td>{runway.depletionDate}</td>
                      </tr>
                      <tr>
                        <td>Daily Burn Rate</td>
                        <td>{runway.burnRatePercent}%/day</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 1 sentence underneath */}
              <div className="mt-4 pt-3 border-t border-line/70 flex items-start gap-2 text-xs text-ink-2 font-sans leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-1.5" aria-hidden="true" />
                <p className="text-pretty">{getRunwayInsight(runway)}</p>
              </div>
            </Card>
          </div>

          {/* 8. Weekday Heatmap Card */}
          <Card className="p-5 sm:p-6 bg-surface border border-line rounded-card shadow-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 pb-2 border-b border-line">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0 border border-accent/20">
                    <FlameIcon size={16} aria-hidden="true" />
                  </div>
                  <h2 className="font-display font-semibold text-ink text-base sm:text-lg text-balance">
                    Spending Heatmap - Day of Week Analysis
                  </h2>
                </div>
              </div>

              {dayOfWeekData.isEmpty ? (
                <div className="flex items-center justify-center h-64 text-sm text-ink-2">
                  No expense data available for day of week analysis
                </div>
              ) : (
                <>
                  <div className="h-64 relative w-full mb-4">
                    <Bar
                      data={dayOfWeekBarData}
                      options={dayOfWeekBarOptions}
                      aria-label="Spending heatmap by day of week bar chart"
                    />

                    {/* Visually hidden data table */}
                    <div className="sr-only">
                      <h3>Day of Week Spending Heatmap Table</h3>
                      <table>
                        <caption>Total and average spending by day of week</caption>
                        <thead>
                          <tr>
                            <th scope="col">Day</th>
                            <th scope="col">Total Spending</th>
                            <th scope="col">Transaction Count</th>
                            <th scope="col">Average Spending</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.keys(dayOfWeekData.dayTotals).map((day) => (
                            <tr key={day}>
                              <td>{day}</td>
                              <td>{formatInrPaise(dayOfWeekData.dayTotals[day])}</td>
                              <td>{dayOfWeekData.dayCounts[day] || 0}</td>
                              <td>{formatInrPaise(dayOfWeekData.dayAverages[day] || 0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Quick stats strip (flattened with hairline top divider) */}
                  <div
                    id="dayOfWeekStats"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 border-t border-line text-xs font-sans mb-3"
                  >
                    <div>
                      <span className="text-ink-2 block">Highest Day</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {dayOfWeekData.maxDay} ({formatInrPaise(dayOfWeekData.maxAmount)})
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-2 block">Lowest Day</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {dayOfWeekData.minDay} ({formatInrPaise(dayOfWeekData.minAmount)})
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-2 block">Total Weekly Spend</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatInrPaise(dayOfWeekData.totalExpenses)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-2 block">Average Daily Spend</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatInrPaise(dayOfWeekData.totalExpenses / 7)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 1 sentence underneath (existing insight sentence) */}
            <div className="mt-3 pt-3 border-t border-line/70 flex items-start gap-2 text-xs text-ink-2 font-sans leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 mt-1.5" aria-hidden="true" />
              <p className="text-pretty">{getWeekdayExpensesInsight(dayOfWeekData)}</p>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
