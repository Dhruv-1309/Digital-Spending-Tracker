import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { useDebounce } from '../../hooks/useDebounce';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Dropdown } from '../ui/Dropdown';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextInput } from '../ui/TextInput';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { Card } from '../ui/Card';
import { TransactionSlideOver } from './TransactionSlideOver';
import { BankImportModal } from './BankImportModal';
import { TrashModal } from './TrashModal';
import { ActivityHistoryModal } from './ActivityHistoryModal';
import { EncryptedBackupModal } from './EncryptedBackupModal';
import { CategorySettingsModal } from '../profile/CategorySettingsModal';
import { clearActivityHistory } from '../../lib/activityHistory';
import {
  filterTransactions,
  paginateTransactions,
  extractUniqueMonths,
  exportTransactionsCsv,
  exportTransactionsJson,
  importTransactionsFromCsv,
  importBackupFromJson,
} from '../../lib/transactions';
import { formatCalendarDate, getLocalDateString } from '../../lib/formatters';
import { toUserFriendlyError } from '../../lib/errorMessages';
import {
  SearchIcon,
  PlusIcon,
  TrashIcon,
  EditIcon,
  DownloadIcon,
  UploadIcon,
  MoreHorizontalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  RefreshCwIcon,
  AlertCircleIcon,
  CalendarIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  UtensilsIcon,
  ShoppingCartIcon,
  LandmarkIcon,
  WalletIcon,
  ZapIcon,
  CarIcon,
  FilmIcon,
  TagIcon,
  ClockIcon,
  LockIcon,
} from '../icons';
import { EASING } from '../../ui/motion';
import type { Transaction, TransactionSortOption } from '../../types';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  credit_card: 'Credit Card',
  debit_card: 'Debit Card',
  card: 'Card',
  net_banking: 'Net Banking',
  cash: 'Cash',
  wallet: 'Digital Wallet',
  other: 'Other',
};

const PAYMENT_ACRONYMS = new Set(['upi', 'neft', 'imps', 'rtgs', 'atm']);

/**
 * Formats payment method enum values cleanly with proper casing (e.g. upi -> UPI, bank_transfer -> Bank Transfer).
 */
function formatPaymentMethod(method?: string): string {
  const raw = (method || '').trim();
  if (!raw) return 'Cash';
  const normalized = raw.toLowerCase().replace(/\s+/g, '_');
  if (PAYMENT_METHOD_LABELS[normalized]) {
    return PAYMENT_METHOD_LABELS[normalized];
  }
  return raw
    .replace(/_/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (PAYMENT_ACRONYMS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Formats an INR amount with consistent 2-decimal paise precision and Indian grouping (e.g. ₹1,000.00, -₹500.00).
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
 * Category Icon Resolver: renders crisp, thematic SVG icons for common categories.
 */
function getCategoryIcon(category: string, size = 15) {
  const norm = (category || '').toLowerCase();
  if (norm.includes('food') || norm.includes('dining') || norm.includes('restaurant') || norm.includes('cafe')) {
    return <UtensilsIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('grocer') || norm.includes('supermarket') || norm.includes('market') || norm.includes('shopping')) {
    return <ShoppingCartIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('salary') || norm.includes('freelance') || norm.includes('income') || norm.includes('paycheck')) {
    return <LandmarkIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('invest') || norm.includes('dividend') || norm.includes('mutual')) {
    return <WalletIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('utilit') || norm.includes('bill') || norm.includes('electric') || norm.includes('water')) {
    return <ZapIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('travel') || norm.includes('transport') || norm.includes('train') || norm.includes('cab') || norm.includes('flight')) {
    return <CarIcon size={size} aria-hidden="true" />;
  }
  if (norm.includes('subscript') || norm.includes('stream') || norm.includes('entertain') || norm.includes('movie')) {
    return <FilmIcon size={size} aria-hidden="true" />;
  }
  return <TagIcon size={size} aria-hidden="true" />;
}

interface TransactionRowProps {
  tx: Transaction;
  onEdit: (tx: Transaction, e: React.MouseEvent<HTMLElement>) => void;
  onDelete: (tx: Transaction) => void;
}

const TransactionRow = React.memo(function TransactionRow({
  tx,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const isIncome = tx.type === 'income';
  const amountPrefix = isIncome ? '+' : '-';
  const isAuto = tx.source === 'autopay' || Boolean(tx.autopayId);
  const methodDisplay = formatPaymentMethod(tx.paymentMethod);

  const trimmedDescription = (tx.description || '').trim();
  const hasDistinctDescription =
    trimmedDescription.length > 0 &&
    trimmedDescription.toLowerCase() !== tx.category.trim().toLowerCase();
  const primaryTitle = hasDistinctDescription ? trimmedDescription : tx.category;

  return (
    <div className="group relative px-3.5 py-3 sm:px-4 transition-[background-color] duration-150 ease-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-2/60">
      <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 gap-y-1 items-start sm:items-center">
        {/* Category Glyph */}
        <div className="col-start-1 row-start-1 row-span-2 self-start sm:self-center mt-0.5 sm:mt-0 w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center text-ink-2 border border-line/60">
          {getCategoryIcon(tx.category)}
        </div>

        {/* Primary Title */}
        <div className="col-start-2 row-start-1 min-w-0">
          <p
            dir="auto"
            title={primaryTitle}
            className="text-sm font-semibold text-ink leading-snug line-clamp-2 [overflow-wrap:anywhere]"
          >
            {primaryTitle}
          </p>
        </div>

        {/* Secondary Metadata: Category Pill (only when distinct description) + Payment Method + Auto */}
        <div className="col-start-2 row-start-2 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
          {hasDistinctDescription && (
            <Badge category={tx.category} className="max-w-full truncate">
              {tx.category}
            </Badge>
          )}

          <span className="text-xs text-ink-3 whitespace-nowrap shrink-0">
            {methodDisplay}
          </span>

          {isAuto && tx.source === 'autopay' && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-chip text-[11px] font-medium bg-accent-tint text-[var(--accent-link)] whitespace-nowrap shrink-0">
              Auto
            </span>
          )}
        </div>

        {/* Right Column: Flush-Right Tabular Amount + Collapsible Desktop Hover Actions */}
        <div className="col-start-3 row-start-1 row-span-2 self-start sm:self-center justify-self-end flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-0 pt-0.5 sm:pt-0">
          <span
            data-testid="tx-row-amount"
            className={`text-sm font-semibold tabular-nums tracking-normal text-right whitespace-nowrap ${
              isIncome ? 'text-income' : 'text-ink'
            }`}
          >
            {amountPrefix}
            {formatInrPaise(Math.abs(tx.amount))}
          </span>

          <div className="row-action-btn flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => onEdit(tx, e)}
              title="Edit transaction"
              aria-label={`Edit ${tx.category} transaction`}
              className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-chip text-ink-3 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-2 transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <EditIcon size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(tx)}
              title="Delete transaction"
              aria-label={`Delete ${tx.category} transaction`}
              className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-chip text-ink-3 [@media(hover:hover)_and_(pointer:fine)]:hover:text-danger [@media(hover:hover)_and_(pointer:fine)]:hover:bg-danger-tint transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
            >
              <TrashIcon size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

const SORT_OPTIONS: { value: TransactionSortOption; label: string }[] = [
  { value: 'date-desc', label: 'Date: Newest' },
  { value: 'date-asc', label: 'Date: Oldest' },
  { value: 'amount-desc', label: 'Amount: High to Low' },
  { value: 'amount-asc', label: 'Amount: Low to High' },
  { value: 'category-asc', label: 'Category: A to Z' },
  { value: 'month-desc', label: 'Month: Newest' },
  { value: 'month-asc', label: 'Month: Oldest' },
];

const TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
];

export interface TransactionsTabProps {
  searchDebounceMs?: number;
}

export function TransactionsTab({ searchDebounceMs = 300 }: TransactionsTabProps = {}) {
  const {
    transactions,
    trashTransactions = [],
    activityHistory = [],
    autopays,
    budgetGoal,
    categories,
    addTransaction,
    deleteTransaction,
    restoreTransaction,
    purgeTrash,
    permanentlyDeleteTransaction,
    undoImportBatch,
    importTransactions,
    updateBudgetGoal,
    isLoading,
    loadError,
    refreshData,
  } = useTracker();
  const { showToast } = useToast();
  const { showConfirm } = useConfirm();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const listTopRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filters & Pagination State (restored from URL search params for deep-linking, UX-12)
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('q') || params.get('search') || '';
  });
  const debouncedSearchQuery = useDebounce(searchQuery, searchDebounceMs);
  const [typeFilter, setTypeFilter] = useState(() => {
    if (typeof window === 'undefined') return 'all';
    const params = new URLSearchParams(window.location.search);
    const urlType = params.get('type');
    if (urlType) return urlType;
    try {
      const saved = localStorage.getItem('mt_tx_filters');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.typeFilter) return parsed.typeFilter;
      }
    } catch {
      // ignore storage error
    }
    return 'all';
  });
  const [monthFilter, setMonthFilter] = useState(() => {
    if (typeof window === 'undefined') return 'all';
    const params = new URLSearchParams(window.location.search);
    const urlMonth = params.get('month');
    if (urlMonth) return urlMonth;
    try {
      const saved = localStorage.getItem('mt_tx_filters');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.monthFilter) return parsed.monthFilter;
      }
    } catch {
      // ignore storage error
    }
    return 'all';
  });
  const [sortBy, setSortBy] = useState<TransactionSortOption>(() => {
    if (typeof window === 'undefined') return 'date-desc';
    const params = new URLSearchParams(window.location.search);
    const s = params.get('sort');
    const validSorts: TransactionSortOption[] = [
      'date-asc',
      'date-desc',
      'amount-asc',
      'amount-desc',
      'category-asc',
      'month-desc',
      'month-asc',
    ];
    if (s && validSorts.includes(s as TransactionSortOption)) {
      return s as TransactionSortOption;
    }
    try {
      const saved = localStorage.getItem('mt_tx_filters');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sortBy && validSorts.includes(parsed.sortBy)) {
          return parsed.sortBy;
        }
      }
    } catch {
      // ignore storage error
    }
    return 'date-desc';
  });
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window === 'undefined') return 1;
    const params = new URLSearchParams(window.location.search);
    const p = parseInt(params.get('page') || '1', 10);
    return Number.isFinite(p) && p > 0 ? p : 1;
  });
  const [openMenu, setOpenMenu] = useState<'month' | 'sort' | 'more' | null>(null);
  const isMoreMenuOpen = openMenu === 'more';
  const setIsMoreMenuOpen = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setOpenMenu((prev) => {
      const prevOpen = prev === 'more';
      const nextOpen = typeof next === 'function' ? next(prevOpen) : next;
      if (nextOpen) return 'more';
      return prev === 'more' ? null : prev;
    });
  }, []);

  // Persist filter preferences across sessions (UX-21)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        'mt_tx_filters',
        JSON.stringify({ typeFilter, monthFilter, sortBy }),
      );
    } catch {
      // ignore storage error
    }
  }, [typeFilter, monthFilter, sortBy]);

  // URL search params sync (UX-12)
  const updateUrlParams = useCallback(
    (
      newParams: {
        month?: string;
        page?: number;
        type?: string;
        search?: string;
        sort?: string;
      },
      replace = false,
    ) => {
      if (typeof window === 'undefined') return;
      try {
        const url = new URL(window.location.href);
        const searchParams = url.searchParams;

        if (newParams.month !== undefined) {
          if (newParams.month === 'all' || !newParams.month) {
            searchParams.delete('month');
          } else {
            searchParams.set('month', newParams.month);
          }
        }

        if (newParams.page !== undefined) {
          if (newParams.page <= 1) {
            searchParams.delete('page');
          } else {
            searchParams.set('page', String(newParams.page));
          }
        }

        if (newParams.type !== undefined) {
          if (newParams.type === 'all' || !newParams.type) {
            searchParams.delete('type');
          } else {
            searchParams.set('type', newParams.type);
          }
        }

        if (newParams.search !== undefined) {
          if (!newParams.search.trim()) {
            searchParams.delete('q');
            searchParams.delete('search');
          } else {
            searchParams.set('q', newParams.search.trim());
          }
        }

        if (newParams.sort !== undefined) {
          if (newParams.sort === 'date-desc' || !newParams.sort) {
            searchParams.delete('sort');
          } else {
            searchParams.set('sort', newParams.sort);
          }
        }

        // If on root path and using query param routing or tab param was present
        if (url.pathname === '/' && !searchParams.has('tab')) {
          searchParams.set('tab', 'transactions');
        }

        const newSearch = searchParams.toString();
        const newPath = `${url.pathname}${newSearch ? `?${newSearch}` : ''}${url.hash}`;
        const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

        if (newPath !== currentPath) {
          if (replace) {
            window.history.replaceState({}, '', newPath);
          } else {
            window.history.pushState({}, '', newPath);
          }
        }
      } catch {
        // ignore navigation history error
      }
    },
    [],
  );

  // Sync debounced search with URL (replaceState to avoid polluting history on every keystroke)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlQuery = params.get('q') || params.get('search') || '';
    if (debouncedSearchQuery !== urlQuery) {
      updateUrlParams({ search: debouncedSearchQuery }, true);
    }
  }, [debouncedSearchQuery, updateUrlParams]);

  // Handle browser Back / Forward popstate
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlMonth = params.get('month') || 'all';
      const urlPage = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
      const urlType = params.get('type') || 'all';
      const urlSearch = params.get('q') || params.get('search') || '';
      const urlSort = (params.get('sort') as TransactionSortOption) || 'date-desc';

      setMonthFilter(urlMonth);
      setCurrentPage(urlPage);
      setTypeFilter(urlType);
      setSearchQuery(urlSearch);
      setSortBy(urlSort);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Slide-over modal state (Add / Edit)
  const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [slideOverTrigger, setSlideOverTrigger] = useState<HTMLElement | null>(null);
  const [isBankImportOpen, setIsBankImportOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isActivityHistoryOpen, setIsActivityHistoryOpen] = useState(false);
  const [isEncryptedBackupOpen, setIsEncryptedBackupOpen] = useState(false);
  const [isCategorySettingsOpen, setIsCategorySettingsOpen] = useState(false);

  // Close more menu on click outside or Escape
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreMenuOpen(false);
      }
    };

    if (isMoreMenuOpen) {
      document.addEventListener('mousedown', handleDocumentClick);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleDocumentClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreMenuOpen, setIsMoreMenuOpen]);

  // '/' shortcut focuses search input (matches ShortcutsModal documentation)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSlashShortcut = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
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
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleSlashShortcut);
    return () => window.removeEventListener('keydown', handleSlashShortcut);
  }, []);

  // Month options from transactions
  const monthOptions = useMemo(() => {
    const list = extractUniqueMonths(transactions);
    return [{ value: 'all', label: 'All Months' }, ...list];
  }, [transactions]);

  // Filter transactions using existing FR-3 logic
  const filtered = useMemo(() => {
    return filterTransactions(
      transactions,
      debouncedSearchQuery,
      typeFilter,
      monthFilter,
      sortBy,
    );
  }, [transactions, debouncedSearchQuery, typeFilter, monthFilter, sortBy]);

  // Filtered cashflow summary metrics (summed in integer paise to prevent float drift)
  const filteredMetrics = useMemo(() => {
    let incomePaise = 0;
    let expensePaise = 0;
    filtered.forEach((t) => {
      const paise = Number.isFinite(t.amountPaise)
        ? Math.round(t.amountPaise as number)
        : Math.round((t.amount || 0) * 100);
      if (t.type === 'income') incomePaise += paise;
      else if (t.type === 'expense') expensePaise += paise;
    });
    const income = incomePaise / 100;
    const expense = expensePaise / 100;
    return {
      income,
      expense,
      net: (incomePaise - expensePaise) / 100,
      count: filtered.length,
    };
  }, [filtered]);

  // 10-per-page pagination
  const { paginatedItems, totalPages, totalItems } = useMemo(() => {
    return paginateTransactions(filtered, currentPage, 10);
  }, [filtered, currentPage]);

  // Group paginated items under date headers
  const groupedTransactions = useMemo(() => {
    const groups: {
      date: string;
      formattedDate: string;
      dayTotal: number;
      items: Transaction[];
    }[] = [];
    const groupMap = new Map<string, Transaction[]>();

    paginatedItems.forEach((tx) => {
      const dateKey = tx.date;
      if (!groupMap.has(dateKey)) {
        groupMap.set(dateKey, []);
      }
      groupMap.get(dateKey)!.push(tx);
    });

    groupMap.forEach((items, dateKey) => {
      const dayTotalPaise = items.reduce((sum, item) => {
        const paise = Number.isFinite(item.amountPaise)
          ? Math.round(item.amountPaise as number)
          : Math.round((item.amount || 0) * 100);
        return sum + (item.type === 'income' ? paise : -paise);
      }, 0);

      const formattedDate = formatCalendarDate(dateKey, {
        includeWeekday: true,
        includeYear: true,
      });

      groups.push({
        date: dateKey,
        formattedDate,
        dayTotal: dayTotalPaise / 100,
        items,
      });
    });

    return groups;
  }, [paginatedItems]);

  // Handle Delete with Confirmation Modal
  const handleDeleteTransaction = useCallback(
    async (tx: Transaction) => {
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
        await deleteTransaction(tx.id);
        showToast(
          `Deleted ${tx.category} transaction`,
          'info',
          6000,
          {
            label: 'Undo',
            onClick: async () => {
              try {
                await addTransaction({
                  amount: tx.amount,
                  category: tx.category,
                  date: tx.date,
                  type: tx.type,
                  description: tx.description,
                  paymentMethod: tx.paymentMethod,
                });
                showToast(`Restored ${tx.category} transaction`, 'success');
              } catch (restoreErr: unknown) {
                showToast(toUserFriendlyError(restoreErr, 'Failed to restore transaction.'), 'error');
              }
            },
          },
        );
      } catch (err: unknown) {
        showToast(toUserFriendlyError(err, 'Failed to delete transaction. Please try again.'), 'error');
      }
    },
    [showConfirm, deleteTransaction, addTransaction, showToast],
  );

  const handleDeleteWithUndo = handleDeleteTransaction;

  // Pagination page change: cross-fades and scrolls list top into view
  const handlePageChange = useCallback((newPage: number) => {
    setCurrentPage(newPage);
    updateUrlParams({ page: newPage });
    listTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [updateUrlParams]);

  // Open Add slide-over (used by EmptyState CTA)
  const handleOpenAdd = useCallback((e: React.MouseEvent<HTMLElement>) => {
    setEditingTransaction(null);
    setSlideOverTrigger(e.currentTarget);
    setIsSlideOverOpen(true);
  }, []);

  // Open Edit slide-over
  const handleOpenEdit = useCallback((tx: Transaction, e: React.MouseEvent<HTMLElement>) => {
    setEditingTransaction(tx);
    setSlideOverTrigger(e.currentTarget);
    setIsSlideOverOpen(true);
  }, []);

  // Clear all filters
  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setTypeFilter('all');
    setMonthFilter('all');
    setCurrentPage(1);
    updateUrlParams({ search: '', type: 'all', month: 'all', page: 1 });
  }, [updateUrlParams]);

  // Export handlers
  const handleExport = (format: 'csv-detailed' | 'csv-basic' | 'json-backup') => {
    setIsMoreMenuOpen(false);

    if (transactions.length === 0) {
      showToast('No transactions to export.', 'info');
      return;
    }

    const datePart = getLocalDateString();
    let content = '';
    let filename = '';
    let mimeType = '';

    if (format === 'csv-basic') {
      content = exportTransactionsCsv(transactions, 'csv-basic');
      filename = `transactions_basic_${datePart}.csv`;
      mimeType = 'text/csv;charset=utf-8';
    } else if (format === 'json-backup') {
      content = exportTransactionsJson({ transactions, autopays, budgetGoal });
      filename = `pocketlog-backup-${datePart}.json`;
      mimeType = 'application/json;charset=utf-8';
    } else {
      content = exportTransactionsCsv(transactions, 'csv-detailed');
      filename = `transactions_detailed_${datePart}.csv`;
      mimeType = 'text/csv;charset=utf-8';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);

    showToast(`Exported ${transactions.length} transactions as ${filename}.`, 'success');
  };

  // 5MB file upload limit (SEC-13)
  const MAX_IMPORT_FILE_SIZE = 5 * 1024 * 1024;

  // Import handler (SEC-13: 5MB size limit & format validation)
  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate extension & MIME type
    const isCsvName = file.name.toLowerCase().endsWith('.csv');
    if (!isCsvName) {
      showToast('Invalid file format. Please upload a .csv file.', 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setIsMoreMenuOpen(false);
      return;
    }

    // Validate file size before reading into memory (max 5MB)
    if (file.size > MAX_IMPORT_FILE_SIZE) {
      showToast('File size exceeds the 5MB limit. Please choose a smaller CSV file.', 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setIsMoreMenuOpen(false);
      return;
    }

    try {
      const text = await file.text();
      const result = importTransactionsFromCsv(text, transactions);

      if (result.error) {
        showToast(result.error, 'error');
        return;
      }

      if (result.newTransactions.length > 0) {
        const batchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await importTransactions(result.newTransactions, batchId);
        const importedIds = result.newTransactions.map((t) => t.id);
        showToast(
          `Imported ${result.newTransactions.length} transactions (${result.skippedCount} duplicates skipped).`,
          'success',
          8000,
          {
            label: 'Undo',
            onClick: () => undoImportBatch?.(batchId, importedIds),
          },
        );
      } else {
        showToast(
          result.skippedCount > 0
            ? `No new transactions imported (${result.skippedCount} duplicates skipped).`
            : 'No valid transaction records found.',
          'info',
        );
      }
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Failed to read CSV file. Please make sure it is a valid CSV.'), 'error');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setIsMoreMenuOpen(false);
    }
  };

  // JSON Backup Import handler (CORE-13, SEC-13: 5MB size limit & format validation)
  const handleImportJsonChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isJsonName = file.name.toLowerCase().endsWith('.json');
    if (!isJsonName) {
      showToast('Invalid file format. Please upload a .json backup file.', 'error');
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = '';
      setIsMoreMenuOpen(false);
      return;
    }

    if (file.size > MAX_IMPORT_FILE_SIZE) {
      showToast('File size exceeds the 5MB limit. Please choose a smaller JSON file.', 'error');
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = '';
      setIsMoreMenuOpen(false);
      return;
    }

    try {
      const text = await file.text();
      const result = importBackupFromJson(text, transactions);

      if (result.error) {
        showToast(result.error, 'error');
        return;
      }

      if (result.newTransactions.length > 0) {
        await importTransactions(result.newTransactions);
      }

      if (result.budgetGoal) {
        await updateBudgetGoal(result.budgetGoal);
      }

      const count = result.newTransactions.length;
      const skipped = result.skippedCount;
      if (count > 0) {
        showToast(
          `Restored ${count} transactions from JSON backup (${skipped} duplicates skipped).`,
          'success',
        );
      } else {
        showToast(
          skipped > 0
            ? `Backup processed: all ${skipped} transactions already exist in your account.`
            : 'No valid transaction records found in backup.',
          'info',
        );
      }
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Failed to read JSON backup file.'), 'error');
    } finally {
      if (jsonFileInputRef.current) {
        jsonFileInputRef.current.value = '';
      }
      setIsMoreMenuOpen(false);
    }
  };

  // Bank Statement CSV Import handler (DIFF-2)
  const handleBankImportTransactions = useCallback(
    async (
      importedTxs: Array<{
        amount: number;
        type: 'income' | 'expense';
        category: string;
        description: string;
        date: string;
        paymentMethod: string;
      }>,
    ) => {
      if (importedTxs.length === 0) return;
      const fullTxs: Transaction[] = importedTxs.map((t) => ({
        id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        amount: t.amount,
        type: t.type,
        category: t.category,
        paymentMethod: t.paymentMethod,
        description: t.description,
        date: t.date,
        createdAt: new Date().toISOString(),
        source: 'csv_import',
      }));

      const batchId = `batch_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const success = await importTransactions(fullTxs, batchId);
      if (success) {
        const importedIds = fullTxs.map((t) => t.id);
        showToast(
          `Successfully imported ${fullTxs.length} transaction${fullTxs.length === 1 ? '' : 's'} from bank statement.`,
          'success',
          8000,
          {
            label: 'Undo',
            onClick: () => undoImportBatch?.(batchId, importedIds),
          },
        );
      } else {
        showToast('Failed to import transactions. Please try again.', 'error');
      }
    },
    [importTransactions, showToast, undoImportBatch],
  );

  // Check active filter chips
  const hasActiveFilters = searchQuery.trim() !== '' || typeFilter !== 'all' || monthFilter !== 'all';
  const selectedMonthOption = monthOptions.find((m) => m.value === monthFilter);

  return (
    <div id="transactions" className="tab-content active space-y-6 w-full">
      {/* Scroll anchor for pagination */}
      <div ref={listTopRef} />

      {/* Compact Utility Row: Transaction count on left, Trash + More on right */}
      <div className="flex items-center justify-between gap-3">
        <p
          id="txCount"
          className="text-sm font-medium text-ink-2 tabular-nums"
        >
          <span className="font-semibold text-ink">{totalItems.toLocaleString('en-IN')}</span>{' '}
          {totalItems === 1 ? 'transaction' : 'transactions'}
        </p>

        <div className="flex items-center gap-2 shrink-0">
          {/* Trash Bin Button (DIFF-5) */}
          <Button
            id="txTrashBtn"
            type="button"
            variant="secondary"
            size="md"
            icon={<TrashIcon size={16} aria-hidden="true" />}
            onClick={() => {
              setOpenMenu(null);
              setIsTrashOpen(true);
            }}
          >
            <span>Trash</span>
            {trashTransactions.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-pill text-xs font-semibold leading-none bg-danger-tint text-[var(--danger-ink)] tabular-nums">
                {trashTransactions.length}
              </span>
            )}
          </Button>

          {/* More Menu (Portability: Import & Export) */}
          <div className="relative" ref={moreMenuRef}>
            <Button
              id="txMoreMenuBtn"
              type="button"
              variant="secondary"
              size="md"
              icon={<MoreHorizontalIcon size={16} aria-hidden="true" />}
              onClick={() => setOpenMenu((prev) => (prev === 'more' ? null : 'more'))}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={isMoreMenuOpen}
            >
              More
            </Button>

            {/* Hidden CSV file input */}
            <input
              ref={fileInputRef}
              type="file"
              id="importCsvInput"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={handleImportFileChange}
            />

            {/* Hidden JSON backup file input (CORE-13) */}
            <input
              ref={jsonFileInputRef}
              type="file"
              id="importJsonInput"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportJsonChange}
            />

            {/* More Menu Dropdown Panel */}
            <AnimatePresence>
              {isMoreMenuOpen && (
                <m.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    scale: 0.95,
                    y: -4,
                    transition: { duration: 0.12, ease: EASING.out },
                  }}
                  transition={{ duration: 0.16, ease: EASING.out }}
                  style={{ transformOrigin: 'top right' }}
                  className="absolute right-0 top-full mt-1.5 w-56 rounded-card bg-surface border border-line shadow-2 p-1.5 z-30"
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    id="importCsvBtn"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <UploadIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Import CSV</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="importBankStatementBtn"
                    onClick={() => {
                      setIsBankImportOpen(true);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <UploadIcon size={16} className="text-accent shrink-0" aria-hidden="true" />
                    <span>Import Bank Statement</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="importJsonBtn"
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <UploadIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Import JSON Backup</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="encryptedBackupBtn"
                    onClick={() => {
                      setIsEncryptedBackupOpen(true);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <LockIcon size={16} className="text-[var(--accent-link)] shrink-0" aria-hidden="true" />
                    <span>Encrypted Backup & Restore</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="activityHistoryBtn"
                    onClick={() => {
                      setIsActivityHistoryOpen(true);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <ClockIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Activity History</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="manageCategoriesBtn"
                    onClick={() => {
                      setIsCategorySettingsOpen(true);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <TagIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Manage Categories</span>
                  </button>

                  <div className="my-1 border-t border-line" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('csv-detailed')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <DownloadIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Export CSV Detailed</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('csv-basic')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <DownloadIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Export CSV Basic</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('json-backup')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink rounded-btn hover:bg-surface-2 transition-colors duration-fast text-left"
                  >
                    <DownloadIcon size={16} className="text-ink-2 shrink-0" aria-hidden="true" />
                    <span>Export JSON Backup</span>
                  </button>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Cashflow Summary Strip */}
      {transactions.length > 0 && (
        <Card className="p-3.5 sm:p-4 bg-surface border border-line shadow-1 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
          <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 pb-2.5 sm:pb-0 sm:pr-4 min-w-0">
            <span className="text-xs text-ink-2 font-medium flex items-center gap-1.5 shrink-0">
              <ArrowUpIcon size={13} className="text-income" aria-hidden="true" />
              <span>Income</span>
            </span>
            <span className="text-base sm:text-lg font-semibold text-income tabular-nums tracking-normal whitespace-nowrap">
              {formatSignedInrPaise(filteredMetrics.income, 'income')}
            </span>
          </div>

          <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 py-2.5 sm:py-0 sm:px-4 min-w-0">
            <span className="text-xs text-ink-2 font-medium flex items-center gap-1.5 shrink-0">
              <ArrowDownIcon size={13} className="text-ink-2" aria-hidden="true" />
              <span>Expenses</span>
            </span>
            <span className="text-base sm:text-lg font-semibold text-ink tabular-nums tracking-normal whitespace-nowrap">
              {formatSignedInrPaise(filteredMetrics.expense, 'expense')}
            </span>
          </div>

          <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2 pt-2.5 sm:pt-0 sm:pl-4 min-w-0">
            <div className="flex items-center justify-between gap-2 sm:w-full min-w-0">
              <span className="text-xs text-ink-2 font-medium shrink-0">
                Net Flow
              </span>
              {hasActiveFilters && (
                <span
                  data-testid="tx-filtered-indicator"
                  className="inline-flex items-center px-2 py-0.5 rounded-pill text-[11px] font-medium bg-surface-2 text-ink-2 border border-line shrink-0"
                >
                  Filtered
                </span>
              )}
            </div>
            <span
              className={`text-base sm:text-lg font-semibold tabular-nums tracking-normal whitespace-nowrap ${
                filteredMetrics.net > 0
                  ? 'text-income'
                  : filteredMetrics.net < 0
                    ? 'text-danger'
                    : 'text-ink'
              }`}
            >
              {formatSignedInrPaise(filteredMetrics.net, 'signed')}
            </span>
          </div>
        </Card>
      )}

      {/* Borderless Sticky Filter Bar sitting directly on the canvas */}
      <div className="sticky top-16 z-20 bg-bg/95 backdrop-blur-sm py-1.5 space-y-2.5">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <TextInput
              ref={searchInputRef}
              id="txSearch"
              placeholder="Search transactions..."
              aria-label="Search transactions"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              leftAddon={<SearchIcon size={16} className="text-ink-3" aria-hidden="true" />}
              rightAddon={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                      updateUrlParams({ search: '', page: 1 });
                    }}
                    aria-label="Clear search"
                    className="p-1.5 rounded-chip text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors duration-fast active:scale-[0.95]"
                  >
                    <XIcon size={14} aria-hidden="true" />
                  </button>
                ) : undefined
              }
            />
          </div>

          {/* Filter Group: Type SegmentedControl, Month Dropdown, Sort Dropdown */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {/* Type Filter */}
            <div className="shrink-0 w-full sm:w-auto">
              <SegmentedControl
                id="txFilterType"
                size="md"
                fullWidth
                className="sm:inline-flex sm:w-auto"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setCurrentPage(1);
                  updateUrlParams({ type: val, page: 1 });
                }}
                options={TYPE_FILTER_OPTIONS}
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
              {/* Month Dropdown */}
              <div className="w-full sm:w-44">
                <Dropdown
                  id="txMonthFilter"
                  value={monthFilter}
                  isOpen={openMenu === 'month'}
                  onOpenChange={(open) =>
                    setOpenMenu((prev) => (open ? 'month' : prev === 'month' ? null : prev))
                  }
                  onChange={(val) => {
                    setMonthFilter(val);
                    setCurrentPage(1);
                    updateUrlParams({ month: val, page: 1 });
                  }}
                  options={monthOptions}
                  placeholder="All Months"
                />
              </div>

              {/* Sort Dropdown */}
              <div className="w-full sm:w-48">
                <Dropdown
                  id="txSortBy"
                  value={sortBy}
                  isOpen={openMenu === 'sort'}
                  onOpenChange={(open) =>
                    setOpenMenu((prev) => (open ? 'sort' : prev === 'sort' ? null : prev))
                  }
                  onChange={(val) => {
                    setSortBy(val as TransactionSortOption);
                    setCurrentPage(1);
                    updateUrlParams({ sort: val, page: 1 });
                  }}
                  options={SORT_OPTIONS}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Active Filters Chips & Live Result Count */}
        {hasActiveFilters && (
          <div className="flex items-center flex-wrap gap-2 pt-1">
            <span className="text-xs text-ink-3 font-medium">Filters:</span>

            {searchQuery.trim() !== '' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-chip text-xs bg-surface border border-line text-ink max-w-full">
                <span className="truncate max-w-[200px]">Search: &ldquo;{searchQuery}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                    updateUrlParams({ search: '', page: 1 });
                  }}
                  aria-label="Remove search filter"
                  className="inline-flex items-center justify-center rounded-full p-0.5 text-ink-3 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <XIcon size={12} aria-hidden="true" />
                </button>
              </span>
            )}

            {typeFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-chip text-xs bg-surface border border-line text-ink">
                <span>Type: {typeFilter === 'income' ? 'Income' : 'Expenses'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setCurrentPage(1);
                    updateUrlParams({ type: 'all', page: 1 });
                  }}
                  aria-label="Remove type filter"
                  className="inline-flex items-center justify-center rounded-full p-0.5 text-ink-3 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <XIcon size={12} aria-hidden="true" />
                </button>
              </span>
            )}

            {monthFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-chip text-xs bg-surface border border-line text-ink">
                <span>Month: {selectedMonthOption?.label || monthFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setMonthFilter('all');
                    setCurrentPage(1);
                    updateUrlParams({ month: 'all', page: 1 });
                  }}
                  aria-label="Remove month filter"
                  className="inline-flex items-center justify-center rounded-full p-0.5 text-ink-3 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <XIcon size={12} aria-hidden="true" />
                </button>
              </span>
            )}

            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={handleClearFilters}
              className="text-xs text-[var(--accent-link)] hover:text-[var(--accent-link)] font-semibold px-2 py-1 h-auto min-w-0"
            >
              Clear all
            </Button>

            <span className="text-xs text-ink-3 ml-auto font-medium tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
            </span>
          </div>
        )}
      </div>

      {/* Error State */}
      {loadError && (
        <div className="p-4 rounded-card bg-danger-tint border border-danger/20 flex items-center justify-between gap-3 text-ink">
          <div className="flex items-center gap-3">
            <AlertCircleIcon size={20} className="text-danger shrink-0" />
            <div className="text-sm">
              <span className="font-semibold block">Failed to load transactions</span>
              <span className="text-ink-2">{loadError}</span>
            </div>
          </div>
          {refreshData && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => refreshData()}
              className="gap-1.5 shrink-0"
            >
              <RefreshCwIcon size={14} />
              <span>Retry</span>
            </Button>
          )}
        </div>
      )}

      {/* Loading Skeleton State */}
      {isLoading && transactions.length === 0 ? (
        <div className="space-y-6">
          {[1, 2].map((group) => (
            <div key={group} className="space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton width={160} height={20} />
                <Skeleton width={80} height={20} />
              </div>
              <div className="bg-surface rounded-card border border-line divide-y divide-line overflow-hidden">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 flex-1">
                      <Skeleton width={70} height={24} className="rounded-chip" />
                      <div className="space-y-1.5 flex-1 max-w-sm">
                        <Skeleton height={16} width="80%" />
                        <Skeleton height={12} width="40%" />
                      </div>
                    </div>
                    <Skeleton width={90} height={20} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : transactions.length === 0 ? (
        /* Empty State: No Transactions recorded */
        <EmptyState
          title="No transactions yet"
          description="Add your first transaction to start tracking your income and expenses."
          action={
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleOpenAdd}
              className="gap-1.5"
            >
              <PlusIcon size={16} />
              <span>Add your first transaction</span>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        /* Empty State: No search/filter results */
        <EmptyState
          title="No matching transactions"
          description="No transactions found matching your current search or filter criteria."
          action={
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleClearFilters}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        /* Transactions List grouped by Date with Page Change Cross-Fade */
        <AnimatePresence mode="wait">
          <m.div
            key={currentPage}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASING.standard }}
            id="transactionsList"
            className="space-y-6"
          >
            {groupedTransactions.map((group) => (
              <div key={group.date} className="space-y-2">
                {/* Date Header with Day's Total (matches card border + row horizontal padding) */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 sm:px-4 border border-transparent text-xs font-semibold text-ink-3">
                  <span className="flex items-center gap-1.5 uppercase tracking-wider">
                    <CalendarIcon size={13} className="text-ink-3 shrink-0" aria-hidden="true" />
                    <span>{group.formattedDate}</span>
                  </span>
                  <span
                    data-testid="tx-day-total"
                    className={`font-semibold tabular-nums tracking-normal text-right whitespace-nowrap ${
                      group.dayTotal > 0
                        ? 'text-income'
                        : group.dayTotal < 0
                          ? 'text-ink'
                          : 'text-ink-3'
                    }`}
                  >
                    {formatSignedInrPaise(group.dayTotal, 'signed')}
                  </span>
                </div>

                {/* Group Rows Container */}
                <div className="bg-surface rounded-card border border-line shadow-1 divide-y divide-line overflow-hidden">
                  {group.items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      onEdit={handleOpenEdit}
                      onDelete={handleDeleteWithUndo}
                    />
                  ))}
                </div>
              </div>
            ))}
          </m.div>
        </AnimatePresence>
      )}

      {/* Pagination Controls */}
      {totalItems > 10 && (
        <div
          id="txPagination"
          className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-sm"
        >
          {/* Range label per SPEC section 5: e.g. 11–20 of 87 */}
          <div id="txPageInfo" className="text-ink-3 text-xs sm:text-sm tabular-nums">
            {(currentPage - 1) * 10 + 1}–{Math.min(currentPage * 10, totalItems)} of {totalItems}
          </div>

          <div className="flex items-center gap-2">
            <Button
              id="txPrevPage"
              type="button"
              variant="secondary"
              size="md"
              disabled={currentPage <= 1}
              onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
              className="gap-1"
            >
              <ChevronLeftIcon size={16} />
              <span>Previous</span>
            </Button>

            <Button
              id="txNextPage"
              type="button"
              variant="secondary"
              size="md"
              disabled={currentPage >= totalPages}
              onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
              className="gap-1"
            >
              <span>Next</span>
              <ChevronRightIcon size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* Add / Edit Slide-Over & Bottom Sheet */}
      <TransactionSlideOver
        isOpen={isSlideOverOpen}
        onClose={() => {
          setIsSlideOverOpen(false);
          setEditingTransaction(null);
        }}
        initialData={editingTransaction}
        triggerElement={slideOverTrigger}
      />

      {/* Bank Statement CSV Import Modal (DIFF-2) */}
      <BankImportModal
        isOpen={isBankImportOpen}
        onClose={() => setIsBankImportOpen(false)}
        onImportTransactions={handleBankImportTransactions}
        existingTransactions={transactions}
        availableCategories={categories}
      />

      {/* Trash Bin Modal (DIFF-5) */}
      <TrashModal
        isOpen={isTrashOpen}
        onClose={() => setIsTrashOpen(false)}
        trashItems={trashTransactions}
        onRestore={async (id) => (restoreTransaction ? restoreTransaction(id) : false)}
        onPurgeTrash={async () => (purgeTrash ? purgeTrash() : false)}
        onPermanentlyDelete={async (id) =>
          permanentlyDeleteTransaction ? permanentlyDeleteTransaction(id) : false
        }
      />

      {/* Activity History Modal (DIFF-5) */}
      <ActivityHistoryModal
        isOpen={isActivityHistoryOpen}
        onClose={() => setIsActivityHistoryOpen(false)}
        activities={activityHistory}
        onUndoBatch={async (batchId, ids) => (undoImportBatch ? undoImportBatch(batchId, ids) : false)}
        onClearHistory={() => {
          clearActivityHistory();
        }}
      />

      {/* Passphrase-Encrypted Backup and Restore Modal (DIFF-6) */}
      <EncryptedBackupModal
        isOpen={isEncryptedBackupOpen}
        onClose={() => setIsEncryptedBackupOpen(false)}
        transactions={transactions}
        autopays={autopays}
        budgetGoal={budgetGoal}
        onRestoreTransactions={importTransactions}
      />

      {/* Category Settings Modal (CORE-19) */}
      <CategorySettingsModal
        isOpen={isCategorySettingsOpen}
        onClose={() => setIsCategorySettingsOpen(false)}
      />
    </div>
  );
}

export default TransactionsTab;
