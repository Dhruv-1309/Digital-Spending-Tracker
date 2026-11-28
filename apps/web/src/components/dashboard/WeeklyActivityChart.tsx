import { useMemo, useEffect } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartData, ChartOptions } from 'chart.js';
import '../../lib/chartConfig';
import type { Transaction } from '../../types';
import { formatIndianGrouping } from '../ui/formatIndianGrouping';
import { useChartTheme, cleanupChartTooltips } from '../../ui/chartTheme';
import { formatCalendarDate, getLocalDateString } from '@moneytracker/shared';

export interface WeeklyActivityChartProps {
  transactions: Transaction[];
}

/**
 * WeeklyActivityChart Component (SPEC Section 4 rule 6, Section 5 & 6)
 * - Renders 7-day daily Income vs Expense lines
 * - Restyles Chart.js from shared chart theme module (src/ui/chartTheme.ts)
 * - Light grid lines in --line, no chart border
 * - Custom HTML tooltip with grouped rupee values
 * - Animates 600ms easeOutQuart on first render only; updates use animation false
 * - Visually hidden data table for screen readers
 */
export function WeeklyActivityChart({ transactions }: WeeklyActivityChartProps) {
  const { themeTokens, animation } = useChartTheme();

  // Cleanup tooltips on unmount
  useEffect(() => {
    return () => cleanupChartTooltips();
  }, []);

  // Compute 7 days series
  const daysData = useMemo(() => {
    const list: Array<{
      date: Date;
      label: string;
      fullDate: string;
      income: number;
      expense: number;
    }> = [];

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dKey = getLocalDateString(d);

      const dayExpenses = transactions
        .filter((t) => t.type === 'expense' && t.date === dKey)
        .reduce((sum, t) => sum + t.amount, 0);

      const dayIncomes = transactions
        .filter((t) => t.type === 'income' && t.date === dKey)
        .reduce((sum, t) => sum + t.amount, 0);

      const weekdayStr = formatCalendarDate(dKey, { includeWeekday: true, includeYear: false }).split(',')[0];
      const fullDateStr = formatCalendarDate(dKey, { includeWeekday: false, includeYear: false });

      list.push({
        date: d,
        label: weekdayStr,
        fullDate: fullDateStr,
        income: dayIncomes,
        expense: dayExpenses,
      });
    }

    return list;
  }, [transactions]);

  const chartData = useMemo<ChartData<'line'>>(() => {
    return {
      labels: daysData.map((d) => d.label),
      datasets: [
        {
          label: 'Income',
          data: daysData.map((d) => d.income),
          borderColor: themeTokens.income,
          backgroundColor: 'rgba(46, 125, 91, 0.12)',
          borderWidth: 2,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: themeTokens.surface,
          pointBorderColor: themeTokens.income,
          pointHoverBackgroundColor: themeTokens.income,
          pointHoverBorderColor: themeTokens.surface,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: 'Expense',
          data: daysData.map((d) => d.expense),
          borderColor: themeTokens.ink,
          backgroundColor:
            themeTokens.surface === '#FFFFFF'
              ? 'rgba(31, 27, 22, 0.06)'
              : 'rgba(247, 244, 238, 0.08)',
          borderWidth: 2,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: themeTokens.surface,
          pointBorderColor: themeTokens.ink,
          pointHoverBackgroundColor: themeTokens.ink,
          pointHoverBorderColor: themeTokens.surface,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  }, [daysData, themeTokens]);

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            color: themeTokens.ink2,
            font: {
              family: themeTokens.fontBody,
              size: 12,
              weight: 500,
            },
          },
        },
        tooltip: {
          enabled: false,
          external: (context) => {
            const { chart, tooltip } = context;
            const parent = chart.canvas.parentNode as HTMLElement | null;
            if (!parent) return;

            let tooltipEl = parent.querySelector(
              '.chartjs-custom-tooltip',
            ) as HTMLDivElement | null;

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
              tooltipEl.style.fontFamily = 'var(--font-body)';
              tooltipEl.style.fontSize = '12px';
              tooltipEl.style.transition = 'opacity 120ms ease';
              parent.style.position = 'relative';
              parent.appendChild(tooltipEl);
            }

            if (tooltip.opacity === 0) {
              tooltipEl.style.opacity = '0';
              return;
            }

            if (tooltip.body) {
              const dataIndex = tooltip.dataPoints?.[0]?.dataIndex ?? 0;
              const dayItem = daysData[dataIndex];
              const titleText = dayItem ? `${dayItem.label}, ${dayItem.fullDate}` : tooltip.title?.[0] || '';
              const fragment = document.createDocumentFragment();

              const titleDiv = document.createElement('div');
              titleDiv.style.fontWeight = '600';
              titleDiv.style.color = 'var(--ink-2)';
              titleDiv.style.marginBottom = '6px';
              titleDiv.style.paddingBottom = '4px';
              titleDiv.style.borderBottom = '1px solid var(--line)';
              titleDiv.textContent = titleText;
              fragment.appendChild(titleDiv);

              const listDiv = document.createElement('div');
              listDiv.style.display = 'flex';
              listDiv.style.flexDirection = 'column';
              listDiv.style.gap = '4px';

              tooltip.dataPoints.forEach((point) => {
                const isIncome = point.dataset.label === 'Income';
                const label = point.dataset.label || '';
                const rawVal = (point.raw as number) || 0;
                const formattedVal = `₹${formatIndianGrouping(rawVal)}`;
                const dotColor = isIncome ? 'var(--income)' : 'var(--ink)';
                const valueColor = isIncome ? 'var(--income)' : 'var(--ink)';

                const rowDiv = document.createElement('div');
                rowDiv.style.display = 'flex';
                rowDiv.style.alignItems = 'center';
                rowDiv.style.justifyContent = 'space-between';
                rowDiv.style.gap = '16px';

                const leftSpan = document.createElement('span');
                leftSpan.style.display = 'flex';
                leftSpan.style.alignItems = 'center';
                leftSpan.style.gap = '6px';
                leftSpan.style.color = 'var(--ink-2)';

                const dotSpan = document.createElement('span');
                dotSpan.style.display = 'inline-block';
                dotSpan.style.width = '8px';
                dotSpan.style.height = '8px';
                dotSpan.style.borderRadius = '9999px';
                dotSpan.style.backgroundColor = dotColor;

                leftSpan.appendChild(dotSpan);
                leftSpan.appendChild(document.createTextNode(label));

                const valSpan = document.createElement('span');
                valSpan.style.fontVariantNumeric = 'tabular-nums';
                valSpan.style.fontWeight = '600';
                valSpan.style.color = valueColor;
                valSpan.textContent = `${isIncome && rawVal > 0 ? '+' : ''}${formattedVal}`;

                rowDiv.appendChild(leftSpan);
                rowDiv.appendChild(valSpan);
                listDiv.appendChild(rowDiv);
              });

              fragment.appendChild(listDiv);
              tooltipEl.replaceChildren(fragment);
            }

            const { offsetLeft: positionX, offsetTop: positionY } = chart.canvas;
            tooltipEl.style.opacity = '1';
            tooltipEl.style.left = `${positionX + tooltip.caretX}px`;
            tooltipEl.style.top = `${positionY + tooltip.caretY}px`;
            tooltipEl.style.transform = 'translate(-50%, -115%)';
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            display: true,
            color: themeTokens.line,
          },
          border: {
            display: false,
          },
          ticks: {
            color: themeTokens.ink2,
            font: {
              family: themeTokens.fontBody,
              size: 11,
            },
            callback: (value) => `₹${formatIndianGrouping(value)}`,
          },
        },
        x: {
          grid: {
            display: false,
          },
          border: {
            display: false,
          },
          ticks: {
            color: themeTokens.ink2,
            font: {
              family: themeTokens.fontBody,
              size: 12,
            },
          },
        },
      },
    };
  }, [daysData, themeTokens, animation]);

  return (
    <div className="relative w-full h-full">
      <Line data={chartData} options={chartOptions} />

      {/* Screen Reader Accessible Data Table (SPEC Section 7) */}
      <div className="sr-only">
        <h3>Weekly Activity Summary</h3>
        <table>
          <caption>Daily income and expense totals for the past 7 days</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Income</th>
              <th scope="col">Expense</th>
            </tr>
          </thead>
          <tbody>
            {daysData.map((day) => (
              <tr key={day.fullDate}>
                <td>{day.label} ({day.fullDate})</td>
                <td>₹{formatIndianGrouping(day.income)}</td>
                <td>₹{formatIndianGrouping(day.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default WeeklyActivityChart;
