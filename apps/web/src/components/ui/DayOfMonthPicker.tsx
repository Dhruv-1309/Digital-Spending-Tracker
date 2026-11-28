import React, { useState, useRef, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { CalendarDayIcon, ChevronDownIcon } from '../icons';
import { EASING } from '../../ui/motion';

export interface DayOfMonthPickerProps {
  id?: string;
  value: number | string; // 1-31, 'last', or ''
  onChange: (value: number | string) => void;
  label?: string;
  hasError?: boolean;
  errorMessage?: string;
  disabled?: boolean;
  className?: string;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/**
 * DayOfMonthPicker Primitive (SPEC Section 5)
 * 7-column grid of 40px cells for Autopay recurring date selection.
 * Selected day animates a filled circle with scale 0.8 to 1.
 * Separate "Last Day" toggle row below.
 * Supports controlled (isOpen / onOpenChange) and uncontrolled open state, plus upward placement.
 */
export function DayOfMonthPicker({
  id,
  value,
  onChange,
  label,
  hasError = false,
  errorMessage,
  disabled = false,
  className = '',
  isOpen: controlledOpen,
  onOpenChange,
}: DayOfMonthPickerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const [openUpward, setOpenUpward] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isLastDay = value === 31 || value === '31' || value === 'last';
  const numericDay = typeof value === 'number' ? value : parseInt(String(value), 10);
  const hasValidDay = !isNaN(numericDay) && numericDay >= 1 && numericDay <= 31;

  const setOpenState = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onOpenChangeRef.current?.(next);
    },
    [isControlled],
  );

  const closeDropdown = useCallback(() => {
    setOpenState(false);
  }, [setOpenState]);

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const bottomReserved = window.innerWidth < 1025 ? 72 : 12;

    // Also respect nearest scrollable container (e.g. slide-over drawer form body)
    let containerBottom = window.innerHeight - bottomReserved;
    let containerTop = 72;
    let parent: HTMLElement | null = triggerRef.current.parentElement;
    while (parent) {
      const style = window.getComputedStyle(parent);
      if (/(auto|scroll|hidden)/.test(style.overflowY) && parent !== document.body && parent !== document.documentElement) {
        const pRect = parent.getBoundingClientRect();
        containerBottom = Math.min(containerBottom, pRect.bottom);
        containerTop = Math.max(containerTop, pRect.top);
        break;
      }
      parent = parent.parentElement;
    }

    const spaceBelow = containerBottom - rect.bottom;
    const spaceAbove = rect.top - containerTop;
    setOpenUpward(spaceBelow < 340 && spaceAbove > spaceBelow);
  }, []);

  useEffect(() => {
    if (isOpen) {
      updatePlacement();
    }
  }, [isOpen, updatePlacement]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointer = (e: Event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown();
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
  }, [isOpen, closeDropdown]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePlacement();
      setOpenState(true);
    } else {
      closeDropdown();
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        updatePlacement();
        setOpenState(true);
      } else {
        closeDropdown();
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closeDropdown();
      triggerRef.current?.focus();
    }
  };

  const handleDaySelect = (day: number) => {
    onChange(day);
    closeDropdown();
    triggerRef.current?.focus();
  };

  const handleLastDaySelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('last');
    closeDropdown();
    triggerRef.current?.focus();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    closeDropdown();
    triggerRef.current?.focus();
  };

  const formatDisplay = () => {
    if (value === 'last' || (value === 31 && isLastDay)) {
      return 'Last day of month';
    }
    if (hasValidDay) {
      const day = numericDay;
      const s = ['th', 'st', 'nd', 'rd'];
      const v = day % 100;
      const ord = s[(v - 20) % 10] || s[v] || s[0];
      return `${day}${ord} of the month`;
    }
    return 'Select day of month (1-31)';
  };

  const triggerId = id || (label ? `day-picker-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  const errorId = triggerId ? `${triggerId}-error` : undefined;
  const isInvalid = hasError || Boolean(errorMessage);
  const borderStyles = isInvalid
    ? 'border-danger focus:border-danger focus:ring-danger focus-visible:border-danger focus-visible:ring-danger'
    : 'border-line-strong hover:border-ink-2 focus:border-accent focus:ring-accent focus-visible:border-accent focus-visible:ring-accent';

  return (
    <div ref={wrapperRef} className={`relative flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={triggerId} className="text-sm font-medium text-ink select-none">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        role="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-invalid={isInvalid}
        aria-describedby={errorMessage && errorId ? errorId : undefined}
        aria-label={label ? `${label}, ${formatDisplay()}` : formatDisplay()}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`h-[44px] w-full rounded-btn bg-surface px-3.5 flex items-center justify-between text-sm font-sans text-ink border outline-none focus:outline-none transition-[border-color,box-shadow,background-color] duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-45 disabled:cursor-not-allowed disabled:bg-surface-2 ${borderStyles}`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className="text-ink-2 shrink-0">
            <CalendarDayIcon size={18} />
          </span>
          <span className={!value ? 'text-ink-3' : 'text-ink font-normal'}>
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

      {/* Dropdown 7-column Calendar Panel */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            role="dialog"
            aria-label="Day of month selector"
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
            style={{
              transformOrigin: openUpward ? 'bottom left' : 'top left',
            }}
            className={`absolute z-50 left-0 w-full sm:w-80 rounded-card bg-surface border border-line shadow-2 p-3.5 focus:outline-none ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-line">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-2">
                Select Day of Month
              </span>
              {value !== '' && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-xs text-ink-3 hover:text-danger transition-colors duration-fast"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Weekdays */}
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-ink-3 mb-1">
              {WEEKDAYS.map((wd) => (
                <span key={wd} className="py-1">
                  {wd}
                </span>
              ))}
            </div>

            {/* 7-column grid of 40px cells */}
            <div className="grid grid-cols-7 gap-1 mb-3">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                const isSelected = String(value) === String(day) && value !== 'last';
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleDaySelect(day)}
                    className={`relative w-9 h-10 sm:w-10 sm:h-10 rounded-btn text-xs font-sans tabular-nums flex items-center justify-center transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isSelected
                        ? 'text-[var(--accent-ink)] font-semibold'
                        : 'text-ink hover:bg-surface-2'
                    }`}
                  >
                    {/* Animated filled circle */}
                    {isSelected && (
                      <m.span
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.16, ease: EASING.out }}
                        className="absolute inset-1 rounded-full bg-accent -z-0"
                      />
                    )}
                    <span className="relative z-10">{day}</span>
                  </button>
                );
              })}
            </div>

            {/* Separate Last Day toggle row below */}
            <div className="pt-2 border-t border-line">
              <button
                type="button"
                onClick={handleLastDaySelect}
                className={`w-full h-10 px-3.5 rounded-btn text-xs font-medium flex items-center justify-between border transition-[background-color,border-color,color] duration-fast ${
                  isLastDay
                    ? 'bg-accent-tint border-accent text-[var(--accent-link)] font-semibold'
                    : 'bg-surface border-line text-ink hover:bg-surface-2'
                }`}
              >
                <span>Last Day of Month (28th–31st automatically)</span>
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                    isLastDay ? 'border-accent bg-accent' : 'border-line-strong'
                  }`}
                >
                  {isLastDay && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-ink)]" />}
                </span>
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {errorMessage && (
        <span id={errorId} role="alert" className="text-xs text-danger font-medium transition-opacity duration-fast">
          {errorMessage}
        </span>
      )}
    </div>
  );
}

export default DayOfMonthPicker;
