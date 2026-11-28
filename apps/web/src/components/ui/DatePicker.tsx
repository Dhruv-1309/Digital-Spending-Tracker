import React, { useState, useRef, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon } from '../icons';
import { EASING } from '../../ui/motion';

export interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  label?: string;
  id?: string;
  hasError?: boolean;
  errorMessage?: string;
  disabled?: boolean;
  className?: string;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseISODate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const date = new Date(y, m, d);
  return isNaN(date.getTime()) ? null : date;
}

function formatISODate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

/**
 * DatePicker Primitive (SPEC Section 4 & 5)
 * - Restyled with warm palette and rounded-card panel
 * - Month navigation slides grid 16px in travel direction
 * - Dot for today, accent fill for selected date
 * - Quick chips for Today and Yesterday
 * - Escape handling and focus return to trigger
 */
export function DatePicker({
  value,
  onChange,
  label,
  id = 'datepicker',
  hasError = false,
  errorMessage,
  disabled = false,
  className = '',
  isOpen: controlledOpen,
  onOpenChange,
}: DatePickerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const [openUpward, setOpenUpward] = useState(false);
  const selectedDate = parseISODate(value);
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate || new Date());
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');

  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setOpenState = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onOpenChangeRef.current?.(next);
    },
    [isControlled],
  );

  const closePicker = useCallback(() => {
    setOpenState(false);
  }, [setOpenState]);

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const bottomReserved = window.innerWidth < 1025 ? 72 : 12;
    const spaceBelow = window.innerHeight - rect.bottom - bottomReserved;
    const spaceAbove = rect.top - 72;
    setOpenUpward(spaceBelow < 285 && spaceAbove > spaceBelow);
  }, []);

  const syncViewToSelected = useCallback(() => {
    const parsed = parseISODate(value);
    setViewDate(parsed || new Date());
  }, [value]);

  useEffect(() => {
    if (isOpen) {
      syncViewToSelected();
      updatePlacement();
    }
  }, [isOpen, syncViewToSelected, updatePlacement]);

  // Outside click (capture-phase pointerdown + click), tabbing out (focusin), and Escape key listener
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointer = (e: Event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closePicker();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closePicker();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePicker();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointer, { capture: true });
    document.addEventListener('click', handleOutsidePointer, { capture: true });
    document.addEventListener('focusin', handleFocusIn);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer, { capture: true });
      document.removeEventListener('click', handleOutsidePointer, { capture: true });
      document.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, closePicker]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      syncViewToSelected();
      updatePlacement();
      setOpenState(true);
    } else {
      closePicker();
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        syncViewToSelected();
        updatePlacement();
        setOpenState(true);
      } else {
        closePicker();
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closePicker();
      triggerRef.current?.focus();
    }
  };

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSlideDirection('left');
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSlideDirection('right');
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleSelectDate = (year: number, month: number, day: number) => {
    const iso = formatISODate(year, month, day);
    onChange(iso);
    closePicker();
    triggerRef.current?.focus();
  };

  const handleSelectToday = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = new Date();
    handleSelectDate(now.getFullYear(), now.getMonth(), now.getDate());
  };

  const handleSelectYesterday = (e: React.MouseEvent) => {
    e.stopPropagation();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    handleSelectDate(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
  };

  // Build calendar matrix with only the exact weeks required by the active month
  const currentYear = viewDate.getFullYear();
  const currentMonth = viewDate.getMonth();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const today = new Date();
  const isSameDay = (d: Date | null, y: number, m: number, day: number) =>
    d !== null && d.getFullYear() === y && d.getMonth() === m && d.getDate() === day;

  interface DayCell {
    day: number;
    month: number;
    year: number;
    isOtherMonth: boolean;
  }

  const days: DayCell[] = [];
  // Leading empty slots for previous month
  for (let i = 0; i < firstDayOfWeek; i += 1) {
    days.push({ day: 0, month: currentMonth, year: currentYear, isOtherMonth: true });
  }
  // Current month days
  for (let i = 1; i <= daysInCurrentMonth; i += 1) {
    days.push({ day: i, month: currentMonth, year: currentYear, isOtherMonth: false });
  }
  // Trailing empty slots to complete the final week row only
  const trailing = (7 - (days.length % 7)) % 7;
  for (let i = 0; i < trailing; i += 1) {
    days.push({ day: 0, month: currentMonth, year: currentYear, isOtherMonth: true });
  }

  const formatDisplay = () => {
    if (!selectedDate) return 'Select Date';
    return selectedDate.toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const isInvalid = hasError || Boolean(errorMessage);
  const borderStyles = isInvalid
    ? 'border-danger focus:border-danger focus:ring-danger focus-visible:border-danger focus-visible:ring-danger'
    : 'border-line-strong hover:border-ink-2 focus:border-accent focus:ring-accent focus-visible:border-accent focus-visible:ring-accent';

  return (
    <div ref={wrapperRef} className={`relative flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink select-none">
          {label}
        </label>
      )}

      {/* Hidden standard input for forms */}
      <input type="hidden" id={id} value={value} />

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        role="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={label ? `${label}, ${formatDisplay()}` : formatDisplay()}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`h-[44px] w-full rounded-btn bg-surface px-3.5 flex items-center justify-between text-sm font-sans text-ink border outline-none focus:outline-none transition-[border-color,box-shadow,background-color] duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-45 disabled:cursor-not-allowed disabled:bg-surface-2 ${borderStyles}`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className="text-ink-2 shrink-0">
            <CalendarIcon size={18} />
          </span>
          <span className={!selectedDate ? 'text-ink-3' : 'text-ink font-normal'}>
            {formatDisplay()}
          </span>
        </span>

        <span
          className={`shrink-0 ml-2 text-ink-3 transition-transform duration-base ${
            isOpen ? 'rotate-180 text-ink' : ''
          }`}
        >
          <ChevronDownIcon size={18} />
        </span>
      </button>

      {/* Calendar Panel with Motion Exit Animation */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            role="dialog"
            aria-label="Calendar"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              scale: 0.96,
              transition: { duration: 0.11, ease: EASING.in },
            }}
            transition={{
              duration: 0.16,
              ease: EASING.out,
            }}
            style={{ transformOrigin: openUpward ? 'bottom left' : 'top left' }}
            className={`absolute z-50 left-0 w-[272px] sm:w-[280px] rounded-card bg-surface border border-line shadow-2 p-2.5 focus:outline-none ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            {/* Quick Chips: Today and Yesterday */}
            <div className="flex items-center gap-1.5 mb-1.5 pb-1.5 border-b border-line">
              <span className="text-xs text-ink-3 font-medium mr-0.5">Quick:</span>
              <button
                type="button"
                onClick={handleSelectToday}
                className="px-2.5 py-0.5 text-xs font-medium rounded-chip bg-surface-2 text-ink hover:bg-accent-tint hover:text-[var(--accent-link)] transition-[background-color,color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleSelectYesterday}
                className="px-2.5 py-0.5 text-xs font-medium rounded-chip bg-surface-2 text-ink hover:bg-accent-tint hover:text-[var(--accent-link)] transition-[background-color,color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Yesterday
              </button>
            </div>

            {/* Header: Month and Year + Nav */}
            <div className="flex items-center justify-between mb-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={handlePrevMonth}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-btn border border-line bg-surface text-ink-2 hover:text-ink hover:bg-surface-2 hover:border-line-strong transition-[color,background-color,border-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ChevronLeftIcon size={15} aria-hidden="true" />
              </button>

              <div className="font-semibold text-sm text-ink font-display tracking-tight">
                {MONTH_NAMES[currentMonth]} {currentYear}
              </div>

              <button
                type="button"
                aria-label="Next month"
                onClick={handleNextMonth}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-btn border border-line bg-surface text-ink-2 hover:text-ink hover:bg-surface-2 hover:border-line-strong transition-[color,background-color,border-color,transform] duration-fast ease-out active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ChevronRightIcon size={15} aria-hidden="true" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium text-ink-3 mb-0.5">
              {WEEKDAYS.map((wd) => (
                <span key={wd} className="h-5 flex items-center justify-center">
                  {wd}
                </span>
              ))}
            </div>

            {/* Calendar Days with Month-Slide Animation */}
            <div className="overflow-hidden">
              <m.div
                key={`${currentYear}-${currentMonth}`}
                initial={{ opacity: 0.6, x: slideDirection === 'right' ? 16 : -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.16, ease: EASING.out }}
                className="grid grid-cols-7 gap-0.5 place-items-center"
              >
                {days.map((cell, idx) => {
                  if (cell.isOtherMonth) {
                    return <div key={`empty-${idx}`} aria-hidden="true" className="h-8 w-8" />;
                  }

                  const isCurrentDay = isSameDay(today, cell.year, cell.month, cell.day);
                  const isSelected = isSameDay(selectedDate, cell.year, cell.month, cell.day);

                  let cellColor = 'text-ink hover:bg-surface-2';
                  if (isSelected) {
                    cellColor = 'bg-accent text-[var(--accent-ink)] font-semibold shadow-1 hover:bg-[var(--accent-hover)]';
                  } else if (isCurrentDay) {
                    cellColor = 'text-[var(--accent-link)] font-semibold ring-1 ring-inset ring-accent hover:bg-accent-tint';
                  }

                  return (
                    <button
                      key={`${cell.year}-${cell.month}-${cell.day}`}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={new Date(cell.year, cell.month, cell.day).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                      onClick={() => handleSelectDate(cell.year, cell.month, cell.day)}
                      className={`h-8 w-8 rounded-full text-xs font-sans tabular-nums flex items-center justify-center transition-[background-color,color,transform] duration-fast active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface ${cellColor}`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </m.div>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {errorMessage && (
        <span role="alert" className="text-xs text-danger font-medium transition-opacity duration-fast">
          {errorMessage}
        </span>
      )}
    </div>
  );
}

export default DatePicker;
