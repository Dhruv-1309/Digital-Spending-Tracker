import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { LazyMotion, domAnimation } from 'motion/react';
import { AutopayTab } from '../components/autopay/AutopayTab';
import { TrackerContext, type TrackerContextValue } from '../context/trackerContextDef';
import { ToastContext } from '../context/toastContextDef';
import { ConfirmContext } from '../context/confirmContextDef';
import {
  calculateMonthlyFlow,
  calculateAutopayFlows,
  getUpcomingAutopays,
} from '../lib/autopay';
import { getNextDeductionDate, getCountdownChipText, getUpcomingAutopaysInWindow } from '../components/autopay/autopayHelpers';
import type { AutopayPlan, CategoriesMap } from '../types';

const mockCategories: CategoriesMap = {
  income: ['Salary', 'Investments', 'Freelance'],
  expense: ['Subscriptions', 'Utilities', 'Healthcare', 'Rent', 'Food & Dining'],
};

const sampleAutopays: AutopayPlan[] = [
  {
    id: 'auto_1',
    name: 'Salary',
    amount: 60000,
    type: 'income',
    category: 'Salary',
    day: 1,
    active: true,
  },
  {
    id: 'auto_2',
    name: 'Netflix',
    amount: 649,
    type: 'expense',
    category: 'Subscriptions',
    day: 18,
    active: true,
  },
  {
    id: 'auto_3',
    name: 'Gym Membership',
    amount: 2000,
    type: 'expense',
    category: 'Healthcare',
    day: 10,
    active: true,
    description: 'Monthly gym fee',
  },
  {
    id: 'auto_4',
    name: 'Cloud Storage',
    amount: 1500,
    type: 'expense',
    category: 'Utilities',
    day: 31, // Last Day
    active: false, // Paused
  },
];

const createMockTracker = (overrides: Partial<TrackerContextValue> = {}): TrackerContextValue => ({
  currentTab: 'autopay',
  setCurrentTab: vi.fn(),
  transactions: [],
  categories: mockCategories,
  approvedAnomalies: [],
  autopays: sampleAutopays,
  budgetGoal: {
    monthlyExpenseLimit: 30000,
    thresholdPercent: 80,
  },
  isOnline: true,
  isLoading: false,
  loadError: null,
  refreshData: vi.fn().mockResolvedValue(undefined),
  addTransaction: vi.fn().mockResolvedValue(true),
  deleteTransaction: vi.fn().mockResolvedValue(true),
  importTransactions: vi.fn().mockResolvedValue(true),
  addCustomCategory: vi.fn().mockResolvedValue(true),
  approveAnomaly: vi.fn().mockResolvedValue(true),
  dismissAnomaly: vi.fn().mockResolvedValue(true),
  addAutopay: vi.fn().mockResolvedValue(true),
  updateAutopay: vi.fn().mockResolvedValue(true),
  deleteAutopay: vi.fn().mockResolvedValue(true),
  toggleAutopay: vi.fn().mockResolvedValue(true),
  updateBudgetGoal: vi.fn().mockResolvedValue(true),
  ...overrides,
});

const createMockToast = () => ({
  toasts: [],
  showToast: vi.fn(),
  dismissToast: vi.fn(),
});

const createMockConfirm = (confirmResult = true) => ({
  confirmState: {
    isOpen: false,
    message: '',
    title: 'Confirm',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    variant: 'warning' as const,
  },
  showConfirm: vi.fn().mockResolvedValue(confirmResult),
  handleConfirm: vi.fn(),
  handleCancel: vi.fn(),
});

function renderAutopay(
  trackerOverrides: Partial<TrackerContextValue> = {},
  confirmResult = true,
) {
  const trackerValue = createMockTracker(trackerOverrides);
  const toastValue = createMockToast();
  const confirmValue = createMockConfirm(confirmResult);

  const view = render(
    <LazyMotion features={domAnimation}>
      <ToastContext.Provider value={toastValue}>
        <ConfirmContext.Provider value={confirmValue}>
          <TrackerContext.Provider value={trackerValue}>
            <AutopayTab />
          </TrackerContext.Provider>
        </ConfirmContext.Provider>
      </ToastContext.Provider>
    </LazyMotion>,
  );

  return {
    ...view,
    trackerValue,
    toastValue,
    confirmValue,
  };
}

describe('Autopay Screen & Drawer Redesign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Standardized 3-Column Hairline Summary Strip', () => {
    it('renders Projected Net / mo, Recurring Income, and Recurring Expenses formatted to 2 decimal places', () => {
      // 60,000 (Salary) - 649 (Netflix) - 2000 (Gym) = 57,351 (Cloud Storage is paused)
      renderAutopay();
      const summary = screen.getByTestId('autopay-flow-banner');
      expect(summary).toHaveClass('grid', 'sm:grid-cols-3', 'divide-line');
      expect(summary).toHaveTextContent('Projected Net / mo');
      expect(summary).toHaveTextContent('Recurring Income');
      expect(summary).toHaveTextContent('Recurring Expenses');

      const netFigure = screen.getByTestId('autopay-net-flow');
      expect(netFigure).toHaveTextContent('+₹57,351.00');
      expect(netFigure).toHaveClass('text-income', 'font-semibold', 'tabular-nums');

      const incomeStat = screen.getByTestId('autopay-income-chip');
      expect(incomeStat).toHaveTextContent('+₹60,000.00');
      expect(incomeStat).toHaveClass('text-income', 'font-semibold', 'tabular-nums');

      const expenseStat = screen.getByTestId('autopay-expense-chip');
      expect(expenseStat).toHaveTextContent('-₹2,649.00');
      expect(expenseStat).toHaveClass('text-ink', 'font-semibold', 'tabular-nums');

      // Decorative pulse banner and SVG waves removed
      expect(screen.queryByText('Automatic Cashflow Pulse')).not.toBeInTheDocument();
    });

    it('displays negative net flow in danger colour (--danger)', () => {
      const expenseHeavy: AutopayPlan[] = [
        {
          id: 'auto_exp',
          name: 'Office Rent',
          amount: 25000,
          type: 'expense',
          category: 'Rent',
          day: 5,
          active: true,
        },
      ];
      renderAutopay({ autopays: expenseHeavy });
      const netFigure = screen.getByTestId('autopay-net-flow');
      expect(netFigure).toHaveTextContent('-₹25,000.00');
      expect(netFigure).toHaveClass('text-danger');
    });

    it('renders ₹0.00 across all 3 columns when autopays is empty', () => {
      renderAutopay({ autopays: [] });
      expect(screen.getByTestId('autopay-net-flow')).toHaveTextContent('₹0.00');
      expect(screen.getByTestId('autopay-income-chip')).toHaveTextContent('₹0.00');
      expect(screen.getByTestId('autopay-expense-chip')).toHaveTextContent('₹0.00');
    });

    it('matches calculateMonthlyFlow and calculateAutopayFlows values', () => {
      const net = calculateMonthlyFlow(sampleAutopays);
      const flows = calculateAutopayFlows(sampleAutopays);
      expect(net).toBe(57351);
      expect(flows.income).toBe(60000);
      expect(flows.expense).toBe(2649);
    });

    it('aligns page container width with footer (max-w-6xl mx-auto)', () => {
      const { container } = renderAutopay();
      const root = container.querySelector('#autopay');
      expect(root).toHaveClass('max-w-6xl', 'mx-auto', 'w-full');
    });
  });

  describe('2. Populated Plan Rows & Controls', () => {
    it('renders hairline-divided rows with 2-decimal tabular-nums amounts, badges, frequency, and next-run metadata', () => {
      renderAutopay();

      const list = document.getElementById('autopayList');
      expect(list).toHaveClass('divide-y', 'divide-line', 'border', 'border-line', 'rounded-card');

      const salaryNext = getNextDeductionDate(sampleAutopays[0]);
      const salaryRow = screen.getByTestId('autopay-card-auto_1');
      expect(within(salaryRow).getByText('Salary')).toBeInTheDocument();
      expect(within(salaryRow).getByTestId('autopay-amount-auto_1')).toHaveTextContent('+₹60,000.00');
      expect(within(salaryRow).getByTestId('autopay-amount-auto_1')).toHaveClass('text-income', 'tabular-nums');
      expect(screen.getByTestId('autopay-schedule-auto_1')).toHaveTextContent(
        `Monthly · Next: ${salaryNext.formattedDue}`,
      );

      const netflixNext = getNextDeductionDate(sampleAutopays[1]);
      const netflixRow = screen.getByTestId('autopay-card-auto_2');
      expect(within(netflixRow).getByText('Netflix')).toBeInTheDocument();
      expect(within(netflixRow).getByTestId('autopay-amount-auto_2')).toHaveTextContent('-₹649.00');
      expect(within(netflixRow).getByTestId('autopay-amount-auto_2')).toHaveClass('text-ink', 'tabular-nums');
      expect(screen.getByTestId('autopay-schedule-auto_2')).toHaveTextContent(
        `Monthly · Next: ${netflixNext.formattedDue}`,
      );
      expect(within(netflixRow).getByText('Subscriptions')).toBeInTheDocument();

      const editBtn = within(netflixRow).getByRole('button', { name: /Edit autopay Netflix/i });
      const deleteBtn = within(netflixRow).getByRole('button', { name: /Delete autopay Netflix/i });
      expect(editBtn).toHaveClass('p-1.5', 'rounded-md');
      expect(deleteBtn).toHaveClass('p-1.5', 'rounded-md');

      const gymNext = getNextDeductionDate(sampleAutopays[2]);
      const gymRow = screen.getByTestId('autopay-card-auto_3');
      expect(within(gymRow).getByText('Gym Membership')).toBeInTheDocument();
      expect(within(gymRow).getByTestId('autopay-amount-auto_3')).toHaveTextContent('-₹2,000.00');
      expect(screen.getByTestId('autopay-schedule-auto_3')).toHaveTextContent(
        `Monthly · Next: ${gymNext.formattedDue}`,
      );
      expect(within(gymRow).getByText('Healthcare')).toBeInTheDocument();

      const lastDayRow = screen.getByTestId('autopay-card-auto_4');
      expect(within(lastDayRow).getByTestId('autopay-schedule-auto_4')).toHaveTextContent(
        'Monthly · Last day · Paused',
      );
      expect(lastDayRow.querySelectorAll('svg').length).toBe(4); // category + single calendar + edit + delete
    });

    it('renders Active/Paused switch with role="switch", aria-checked, and animated knob', () => {
      renderAutopay();
      const activeSwitch = screen.getByRole('switch', { name: /Pause autopay Netflix/i });
      expect(activeSwitch).toHaveAttribute('aria-checked', 'true');
      expect(activeSwitch).toHaveClass('bg-accent');

      const activeKnob = activeSwitch.querySelector('span');
      expect(activeKnob).toHaveClass('translate-x-5', 'duration-200');

      const pausedSwitch = screen.getByRole('switch', { name: /Activate autopay Cloud Storage/i });
      expect(pausedSwitch).toHaveAttribute('aria-checked', 'false');
      expect(pausedSwitch).toHaveClass('bg-line-strong');

      const pausedKnob = pausedSwitch.querySelector('span');
      expect(pausedKnob).toHaveClass('translate-x-0', 'duration-200');
    });

    it('toggling switch calls toggleAutopay with plan id', () => {
      const { trackerValue } = renderAutopay();
      const activeSwitch = screen.getByRole('switch', { name: /Pause autopay Netflix/i });
      fireEvent.click(activeSwitch);

      expect(trackerValue.toggleAutopay).toHaveBeenCalledWith('auto_2');
    });

    it('clicking Edit opens Edit Recurring Plan drawer pre-filled and calls updateAutopay', async () => {
      const { trackerValue, toastValue } = renderAutopay();
      const editBtn = screen.getByRole('button', { name: /Edit autopay Gym Membership/i });
      fireEvent.click(editBtn);

      const dialog = screen.getByRole('dialog', { name: /Edit Recurring Plan/i });
      expect(dialog).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Payment Name/i)).toHaveValue('Gym Membership');
      expect(within(dialog).getByLabelText(/Amount/i)).toHaveValue('2,000.00');
      expect(within(dialog).getByRole('combobox', { name: /Category/i })).toHaveValue('Healthcare');
      expect(within(dialog).getByLabelText(/Description/i)).toHaveValue('Monthly gym fee');

      fireEvent.change(within(dialog).getByLabelText(/Amount/i), { target: { value: '2500' } });
      const updateBtn = within(dialog).getByRole('button', { name: /Update Recurring Expense/i });
      fireEvent.click(updateBtn);

      await waitFor(() => {
        expect(trackerValue.updateAutopay).toHaveBeenCalledWith(
          'auto_3',
          expect.objectContaining({
            name: 'Gym Membership',
            amount: 2500,
            type: 'expense',
            category: 'Healthcare',
            day: 10,
            description: 'Monthly gym fee',
          }),
        );
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Recurring plan updated successfully.',
          'success',
        );
      });
    });

    it('delete keeps confirmation dialog and calls deleteAutopay when confirmed', async () => {
      const { trackerValue, confirmValue, toastValue } = renderAutopay({}, true);
      const deleteBtn = screen.getByRole('button', { name: /Delete autopay Netflix/i });
      fireEvent.click(deleteBtn);

      expect(confirmValue.showConfirm).toHaveBeenCalledWith(
        'Are you sure you want to delete this autopay?',
        expect.objectContaining({
          title: 'Delete autopay',
          confirmText: 'Delete',
          variant: 'danger',
        }),
      );

      await waitFor(() => {
        expect(trackerValue.deleteAutopay).toHaveBeenCalledWith('auto_2');
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Autopay deleted successfully.',
          'success',
        );
      });
    });

    it('canceling confirmation dialog does not delete the plan', async () => {
      const { trackerValue, confirmValue } = renderAutopay({}, false);
      const deleteBtn = screen.getByRole('button', { name: /Delete autopay Netflix/i });
      fireEvent.click(deleteBtn);

      expect(confirmValue.showConfirm).toHaveBeenCalled();
      expect(trackerValue.deleteAutopay).not.toHaveBeenCalled();
    });

    it('handles worst-case long names, RTL text, and extreme numbers without breaking markup', () => {
      const worstAutopays: AutopayPlan[] = [
        {
          id: 'w1',
          name: 'Aleksandra Wiśniewska-Kowalczyk — Northwind Enterprise Cloud Infrastructure Retainer',
          amount: 12345678.9,
          type: 'income',
          category: 'Senior Executive Consulting & Retainer',
          day: 1,
          active: true,
        },
        {
          id: 'w2',
          name: 'نور الهدى عبد الرحمن',
          amount: 149.5,
          type: 'expense',
          category: 'Subscriptions',
          day: 28,
          active: true,
        },
      ];
      renderAutopay({ autopays: worstAutopays });

      expect(screen.getByTestId('autopay-amount-w1')).toHaveTextContent('+₹1,23,45,678.90');
      expect(screen.getByTestId('autopay-amount-w2')).toHaveTextContent('-₹149.50');
      const rtlTitle = screen.getAllByText('نور الهدى عبد الرحمن')[0];
      expect(rtlTitle).toHaveAttribute('dir', 'auto');
    });
  });

  describe('3. Upcoming Agenda as Vertical Timeline', () => {
    it('renders upcoming agenda timeline spanning next 30 days with secondary heading hierarchy', () => {
      renderAutopay();
      const upcomingHeading = screen.getByRole('heading', { name: 'Upcoming (Next 30 Days)' });
      expect(upcomingHeading).toBeInTheDocument();
      expect(upcomingHeading).toHaveClass('text-sm', 'font-semibold');

      const upcoming = getUpcomingAutopaysInWindow(sampleAutopays);
      expect(upcoming.length).toBe(3);
      const first = upcoming[0];
      const entry = screen.getByTestId(`agenda-entry-${first.autopay.id}`);
      expect(entry).toBeInTheDocument();

      const countdownChip = screen.getByTestId(`agenda-countdown-${first.autopay.id}`);
      expect(countdownChip).toBeInTheDocument();
    });

    it('includes active plans across month boundaries within the next 30 days', () => {
      // Ref date Nov 26, 2026: day 1 (1 Dec, 5d), day 10 (10 Dec, 14d), day 18 (18 Dec, 22d) appear; paused day 31 excluded
      const lateMonthRef = new Date(2026, 10, 26);
      const upcoming = getUpcomingAutopaysInWindow(sampleAutopays, lateMonthRef, 30);

      expect(upcoming.map((item) => item.autopay.id)).toEqual(['auto_1', 'auto_3', 'auto_2']);
      expect(upcoming[1].dueDateStr).toBe('2026-12-10');
      expect(upcoming[1].formattedDue).toBe('10 Dec');
      expect(upcoming[1].daysRemaining).toBe(14);
    });

    it('uses accent colour with semantic accent-ink contrast for entries due today', () => {
      const today = new Date();
      const currentDay = today.getDate();

      const autopayDueToday: AutopayPlan = {
        id: 'auto_today',
        name: 'Internet Bill',
        amount: 999,
        type: 'expense',
        category: 'Utilities',
        day: currentDay,
        active: true,
      };

      renderAutopay({ autopays: [autopayDueToday] });
      const countdownChip = screen.getByTestId('agenda-countdown-auto_today');
      expect(countdownChip).toHaveTextContent('Due today');
      expect(countdownChip).toHaveClass('bg-accent', 'text-[var(--accent-ink)]');
    });

    it('formats countdown chip as "in 1 day" or "in X days" for future entries', () => {
      expect(getCountdownChipText(0)).toBe('Due today');
      expect(getCountdownChipText(1)).toBe('in 1 day');
      expect(getCountdownChipText(3)).toBe('in 3 days');
      expect(getCountdownChipText(14)).toBe('in 14 days');
    });
  });

  describe('4. Add / Edit Recurring Plan Drawer', () => {
    it('opens full-height right slide-over drawer with /add-transaction standards and no stray *', () => {
      renderAutopay();
      const addBtn = screen.getByRole('button', { name: /Add Recurring Plan/i });
      fireEvent.click(addBtn);

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });
      expect(dialog).toBeInTheDocument();

      // Full-height right drawer classes (no sm:bottom-auto bug)
      const drawerPanel = document.getElementById('autopayForm')?.parentElement;
      expect(drawerPanel).toHaveClass('sm:inset-y-0', 'sm:right-0', 'sm:h-full', 'flex', 'flex-col');
      expect(drawerPanel).not.toHaveClass('sm:bottom-auto');

      // Full-width grid-cols-2 Expense | Income toggle
      const toggle = within(dialog).getByRole('radiogroup', { name: /Recurring Type/i });
      expect(toggle).toHaveClass('grid', 'w-full', 'grid-cols-2');

      // No stray floating red *
      expect(within(dialog).queryByText('*')).not.toBeInTheDocument();

      // Amount placeholder 0.00 with tabular-nums
      const amountInput = within(dialog).getByLabelText(/Amount/i);
      expect(amountInput).toHaveAttribute('placeholder', '0.00');
      expect(amountInput).toHaveClass('tabular-nums');

      // CreatableCombobox for Category and DayOfMonthPicker for Deduction Day
      expect(within(dialog).getByRole('combobox', { name: /Category/i })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /Deduction Day/i })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /Save Recurring Expense/i })).toBeInTheDocument();
    });

    it('dynamically adapts labels (Deduction Day -> Credit Day, Save Recurring Expense -> Save Recurring Income)', () => {
      renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });
      expect(within(dialog).getByRole('button', { name: /Deduction Day/i })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /Save Recurring Expense/i })).toBeInTheDocument();

      const incomeOption = within(dialog).getByRole('radio', { name: 'Income' });
      fireEvent.click(incomeOption);
      expect(incomeOption).toHaveAttribute('aria-checked', 'true');

      expect(within(dialog).getByRole('button', { name: /Credit Day/i })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /Save Recurring Income/i })).toBeInTheDocument();
    });

    it('coordinates single-active-popover between Creatable Category Combobox and Day Selector', () => {
      renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });
      const categoryInput = within(dialog).getByRole('combobox', { name: /Category/i });
      const dayTrigger = within(dialog).getByRole('button', { name: /Deduction Day/i });

      // Open Category combobox
      fireEvent.click(categoryInput);
      expect(categoryInput).toHaveAttribute('aria-expanded', 'true');
      expect(dayTrigger).toHaveAttribute('aria-expanded', 'false');

      // Opening Day selector closes Category combobox
      fireEvent.click(dayTrigger);
      expect(dayTrigger).toHaveAttribute('aria-expanded', 'true');
      expect(categoryInput).toHaveAttribute('aria-expanded', 'false');

      // Re-opening Category closes Day selector
      fireEvent.click(categoryInput);
      expect(categoryInput).toHaveAttribute('aria-expanded', 'true');
      expect(dayTrigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('allows creating a custom category inline via CreatableCombobox', async () => {
      const { trackerValue } = renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });
      const categoryInput = within(dialog).getByRole('combobox', { name: /Category/i });

      fireEvent.focus(categoryInput);
      fireEvent.change(categoryInput, { target: { value: 'Coworking Space' } });

      const createOpt = await screen.findByRole('option', { name: /Create “Coworking Space”/i });
      fireEvent.click(createOpt);

      await waitFor(() => {
        expect(trackerValue.addCustomCategory).toHaveBeenCalledWith('expense', 'Coworking Space');
      });
    });

    it('validates required fields on submission', async () => {
      const { toastValue } = renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });
      const submitBtn = within(dialog).getByRole('button', { name: /Save Recurring Expense/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(toastValue.showToast).toHaveBeenCalledWith(
          expect.stringMatching(/please enter a payment name/i),
          'error',
        );
      });
    });

    it('submits valid plan and calls addAutopay', async () => {
      const { trackerValue, toastValue } = renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });

      fireEvent.change(within(dialog).getByLabelText(/Payment Name/i), {
        target: { value: 'Spotify Premium' },
      });
      fireEvent.change(within(dialog).getByLabelText(/Amount/i), {
        target: { value: '119' },
      });

      const categoryTrigger = within(dialog).getByRole('combobox', { name: /Category/i });
      fireEvent.click(categoryTrigger);
      fireEvent.click(screen.getByRole('option', { name: 'Subscriptions' }));

      const dayTrigger = within(dialog).getByRole('button', { name: /Deduction Day/i });
      fireEvent.click(dayTrigger);
      fireEvent.click(screen.getByRole('button', { name: '5' }));

      const submitBtn = within(dialog).getByRole('button', { name: /Save Recurring Expense/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(trackerValue.addAutopay).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Spotify Premium',
            amount: 119,
            type: 'expense',
            category: 'Subscriptions',
            day: 5,
            active: true,
          }),
        );
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Autopay added and synced successfully.',
          'success',
        );
      });
    });

    it('submits "Last Day" selection as day 31', async () => {
      const { trackerValue } = renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      const dialog = screen.getByRole('dialog', { name: /Add Recurring Plan/i });

      fireEvent.change(within(dialog).getByLabelText(/Payment Name/i), { target: { value: 'Rent' } });
      fireEvent.change(within(dialog).getByLabelText(/Amount/i), { target: { value: '20000' } });
      fireEvent.click(within(dialog).getByRole('combobox', { name: /Category/i }));
      fireEvent.click(screen.getByRole('option', { name: 'Rent' }));

      fireEvent.click(within(dialog).getByRole('button', { name: /Deduction Day/i }));
      fireEvent.click(screen.getByRole('button', { name: /Last Day of Month/i }));

      fireEvent.click(within(dialog).getByRole('button', { name: /Save Recurring Expense/i }));

      await waitFor(() => {
        expect(trackerValue.addAutopay).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Rent',
            day: 31,
          }),
        );
      });
    });

    it('closes on Escape key press', async () => {
      renderAutopay();
      fireEvent.click(screen.getByRole('button', { name: /Add Recurring Plan/i }));

      expect(screen.getByRole('dialog', { name: /Add Recurring Plan/i })).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: /Add Recurring Plan/i })).not.toBeInTheDocument();
      });
    });
  });

  describe('5. Loading skeletons, Empty State, Error State', () => {
    it('renders loading skeletons matching final layout when isLoading is true', () => {
      const { container } = renderAutopay({ isLoading: true });
      expect(screen.queryByText('Your Recurring Plans')).not.toBeInTheDocument();
      const skeletons = container.querySelectorAll('.animate-shimmer');
      expect(skeletons.length).toBeGreaterThan(5);
    });

    it('renders empty state with "Add your first plan" button when autopays is empty', () => {
      renderAutopay({ autopays: [] });
      expect(screen.getByText('No recurring plans set up yet')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Add your first plan/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Add your first plan/i }));
      expect(screen.getByRole('dialog', { name: /Add Recurring Plan/i })).toBeInTheDocument();
    });

    it('renders error state with Retry button when loadError is present', () => {
      const refreshMock = vi.fn().mockResolvedValue(undefined);
      renderAutopay({ loadError: 'Network timeout', refreshData: refreshMock });

      expect(screen.getByText('Unable to load autopay plans')).toBeInTheDocument();
      expect(screen.getByText('Network timeout')).toBeInTheDocument();

      const retryBtn = screen.getByRole('button', { name: /Retry/i });
      fireEvent.click(retryBtn);
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  describe('6. Parity Verification with Pre-redesign Baseline', () => {
    it('computes exact projections, agenda dates and countdowns matching baseline logic', () => {
      const refDate = new Date(2026, 9, 15); // Oct 15, 2026

      const monthlyFlow = calculateMonthlyFlow(sampleAutopays);
      expect(monthlyFlow).toBe(57351);

      const flows = calculateAutopayFlows(sampleAutopays);
      expect(flows.income).toBe(60000);
      expect(flows.expense).toBe(2649);
      expect(flows.text).toBe('+₹60,000 / -₹2,649');

      const upcoming = getUpcomingAutopays(sampleAutopays, refDate);
      expect(upcoming.length).toBe(1);
      expect(upcoming[0].autopay.id).toBe('auto_2');
      expect(upcoming[0].daysRemaining).toBe(3);
      expect(upcoming[0].dueDateStr).toBe('2026-10-18');
      expect(getCountdownChipText(upcoming[0].daysRemaining)).toBe('in 3 days');

      const gymPlan = sampleAutopays.find((a) => a.id === 'auto_3')!;
      const nextGym = getNextDeductionDate(gymPlan, refDate);
      expect(nextGym.dueDateStr).toBe('2026-11-10');
      expect(nextGym.dayLabel).toBe('the 10th');

      const netflixPlan = sampleAutopays.find((a) => a.id === 'auto_2')!;
      const nextNetflix = getNextDeductionDate(netflixPlan, refDate);
      expect(nextNetflix.dueDateStr).toBe('2026-10-18');
      expect(nextNetflix.dayLabel).toBe('the 18th');

      const lastDayPlan = sampleAutopays.find((a) => a.id === 'auto_4')!;
      const nextLastDay = getNextDeductionDate(lastDayPlan, refDate);
      expect(nextLastDay.dueDateStr).toBe('2026-10-31');
      expect(nextLastDay.dayLabel).toBe('Last day');

      const febNonLeap = getNextDeductionDate(lastDayPlan, new Date(2025, 1, 10));
      expect(febNonLeap.dueDateStr).toBe('2025-02-28');
      expect(febNonLeap.formattedDue).toBe('28 Feb');
      expect(febNonLeap.dayLabel).toBe('Last day');

      const febLeap = getNextDeductionDate(lastDayPlan, new Date(2024, 1, 10));
      expect(febLeap.dueDateStr).toBe('2024-02-29');
      expect(febLeap.formattedDue).toBe('29 Feb');

      const jan31Ref = new Date(2025, 0, 31);
      const day30Plan: AutopayPlan = {
        id: 'auto_30',
        name: 'Day 30 Plan',
        amount: 1000,
        type: 'expense',
        category: 'Utilities',
        day: 30,
        active: true,
      };
      const rolledFeb = getNextDeductionDate(day30Plan, jan31Ref);
      expect(rolledFeb.dueDateStr).toBe('2025-02-28');
      expect(rolledFeb.formattedDue).toBe('28 Feb');
    });
  });
});
