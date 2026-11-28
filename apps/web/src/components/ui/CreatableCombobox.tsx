import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { ChevronDownIcon, CheckIcon, PlusIcon } from '../icons';
import { EASING } from '../../ui/motion';
import { matchCategories, CATEGORY_ALIASES, type CategoryMatchItem } from '../../lib/categories';

export interface ComboboxOption {
  value: string;
  label: string;
}

export interface CreatableComboboxProps {
  id?: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onCreateOption?: (newLabel: string) => Promise<boolean | void> | boolean | void;
  options: ComboboxOption[];
  aliases?: Record<string, string[]>;
  placeholder?: string;
  hasError?: boolean;
  errorMessage?: string;
  disabled?: boolean;
  className?: string;
  maxLength?: number;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Reusable CreatableCombobox Primitive (SPEC Section 4 & 5)
 * - Editable combobox input: click/focus opens full list; typing filters live.
 * - Smart deduplication & canonical aliasing (surfaces existing canonical match without + Create).
 * - Inline + Create "<Label>" option for genuinely new values.
 * - Keyboard navigation (ArrowUp/ArrowDown/Home/End/Enter/Escape) via aria-activedescendant.
 * - Safe blur / outside-click / Tab-out handling reverts unselected typed text.
 * - Supports controlled (isOpen / onOpenChange) and uncontrolled open state.
 */
export function CreatableCombobox({
  id,
  name,
  label,
  value,
  onChange,
  onCreateOption,
  options,
  aliases = CATEGORY_ALIASES,
  placeholder = 'Select or type...',
  hasError = false,
  errorMessage,
  disabled = false,
  className = '',
  maxLength = 60,
  isOpen: controlledOpen,
  onOpenChange,
}: CreatableComboboxProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const [inputText, setInputText] = useState(value);
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [openUpward, setOpenUpward] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const selectOnNextFocusRef = useRef(true);

  const setOpenState = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onOpenChangeRef.current?.(next);
    },
    [isControlled],
  );

  // Sync displayed input text whenever external value changes and user isn't mid-filter
  useEffect(() => {
    if (!isFiltering) {
      setInputText(value);
    }
  }, [value, isFiltering]);

  // Reset filter state when dropdown closes externally (e.g. another popover opened)
  useEffect(() => {
    if (!isOpen) {
      setIsFiltering(false);
      setInputText(value);
      setActiveIndex(-1);
      selectOnNextFocusRef.current = true;
    }
  }, [isOpen, value]);

  const matchResult = useMemo(() => {
    const query = isFiltering ? inputText : '';
    return matchCategories(options, query, aliases);
  }, [options, isFiltering, inputText, aliases]);

  const visibleItems: CategoryMatchItem[] = matchResult.items;
  const creatableLabel = onCreateOption ? matchResult.creatableLabel : null;
  const totalRows = visibleItems.length + (creatableLabel ? 1 : 0);

  const updatePlacement = useCallback(() => {
    if (!inputRef.current || typeof window === 'undefined') return;
    const rect = inputRef.current.getBoundingClientRect();
    const estimatedHeight = Math.min(Math.max(totalRows, 1) * 40 + 16, 288);
    const bottomReserved = window.innerWidth < 1025 ? 72 : 12;

    let containerBottom = window.innerHeight - bottomReserved;
    let containerTop = 72;
    let parent: HTMLElement | null = inputRef.current.parentElement;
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
    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  }, [totalRows]);

  useEffect(() => {
    if (isOpen) {
      updatePlacement();
    }
  }, [isOpen, updatePlacement]);

  const closeAndRevert = useCallback(() => {
    setIsFiltering(false);
    setInputText(value);
    setActiveIndex(-1);
    setOpenState(false);
  }, [value, setOpenState]);

  // Capture-phase outside click, tabbing out (focusin), and Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointer = (e: Event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closeAndRevert();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        closeAndRevert();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeAndRevert();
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
  }, [isOpen, closeAndRevert]);

  // Keep keyboard-highlighted row visible when scrolling
  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listboxRef.current) return;
    const rowEl = listboxRef.current.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    rowEl?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const handleSelectOption = useCallback(
    (optionValue: string) => {
      setIsFiltering(false);
      setInputText(optionValue);
      setActiveIndex(-1);
      onChange(optionValue);
      setOpenState(false);
    },
    [onChange, setOpenState],
  );

  const handleCreate = useCallback(
    async (newLabel: string) => {
      const trimmed = newLabel.trim();
      if (!trimmed || !onCreateOption || isCreating) return;
      setIsCreating(true);
      try {
        const result = await onCreateOption(trimmed);
        if (result !== false) {
          setIsFiltering(false);
          setInputText(trimmed);
          setActiveIndex(-1);
          onChange(trimmed);
          setOpenState(false);
        }
      } finally {
        setIsCreating(false);
      }
    },
    [onCreateOption, isCreating, onChange, setOpenState],
  );

  const openList = useCallback(() => {
    if (disabled) return;
    setIsFiltering(false);
    setOpenState(true);
    const selectedIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : options.length > 0 ? 0 : -1);
  }, [disabled, setOpenState, options, value]);

  const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (!isOpen) {
      openList();
    }
    if (selectOnNextFocusRef.current && e.currentTarget.value) {
      e.currentTarget.select();
      selectOnNextFocusRef.current = false;
    }
  };

  const handleInputClick = () => {
    if (disabled) return;
    if (!isOpen) {
      openList();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    setInputText(nextVal);
    setIsFiltering(true);
    if (!isOpen) {
      setOpenState(true);
    }
    setActiveIndex(0);
  };

  const handleChevronClick = () => {
    if (disabled) return;
    if (isOpen) {
      closeAndRevert();
    } else {
      inputRef.current?.focus();
      openList();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openList();
        return;
      }
      if (totalRows > 0) {
        setActiveIndex((prev) => (prev + 1) % totalRows);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openList();
        return;
      }
      if (totalRows > 0) {
        setActiveIndex((prev) => (prev - 1 + totalRows) % totalRows);
      }
    } else if (e.key === 'Home' && isOpen && totalRows > 0) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && isOpen && totalRows > 0) {
      e.preventDefault();
      setActiveIndex(totalRows - 1);
    } else if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        if (activeIndex >= 0 && activeIndex < visibleItems.length) {
          handleSelectOption(visibleItems[activeIndex].value);
        } else if (creatableLabel && activeIndex === visibleItems.length) {
          void handleCreate(creatableLabel);
        } else if (visibleItems.length > 0 && (matchResult.exactOrAliasMatch || !creatableLabel)) {
          handleSelectOption(visibleItems[0].value);
        } else if (creatableLabel) {
          void handleCreate(creatableLabel);
        }
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeAndRevert();
    }
  };

  const inputId = id || (label ? `combobox-${label.toLowerCase().replace(/\s+/g, '-')}` : 'combobox');
  const listboxId = `${inputId}-listbox`;
  const errorId = `${inputId}-error`;
  const isInvalid = hasError || Boolean(errorMessage);

  const activeOptionId =
    isOpen && activeIndex >= 0
      ? activeIndex < visibleItems.length
        ? `${inputId}-opt-${activeIndex}`
        : creatableLabel && activeIndex === visibleItems.length
          ? `${inputId}-create`
          : undefined
      : undefined;

  const borderStyles = isInvalid
    ? 'border-danger focus:border-danger focus-visible:border-danger focus-visible:ring-1 focus-visible:ring-danger'
    : 'border-line-strong hover:border-ink-2 focus:border-accent focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent';

  return (
    <div ref={wrapperRef} className={`relative flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-ink select-none">
          {label}
        </label>
      )}

      {name && <input type="hidden" name={name} value={value} />}

      <div className="relative flex items-center w-full">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          value={inputText}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          aria-invalid={isInvalid}
          aria-describedby={errorMessage ? errorId : undefined}
          onFocus={handleInputFocus}
          onClick={handleInputClick}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className={`h-[44px] w-full rounded-btn bg-surface pl-3.5 pr-10 text-sm font-sans text-ink placeholder:text-ink-3 truncate border outline-none focus:outline-none transition-[border-color,box-shadow,background-color] duration-fast ease-out focus-visible:outline-none disabled:opacity-45 disabled:cursor-not-allowed disabled:bg-surface-2 ${borderStyles}`}
        />

        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleChevronClick}
          className={`absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-chip text-ink-3 hover:text-ink transition-[color,transform] duration-base ${
            isOpen ? 'rotate-180 text-ink' : ''
          }`}
        >
          <ChevronDownIcon size={18} />
        </button>
      </div>

      {/* Options Popover */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={label ? `${label} options` : 'Options'}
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
              transformOrigin: openUpward ? 'bottom center' : 'top center',
            }}
            className={`dropdown-scroll absolute z-50 left-0 right-0 max-h-72 overflow-y-auto overflow-x-hidden rounded-btn bg-surface border border-line shadow-2 p-1 focus:outline-none ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            {visibleItems.map((item, idx) => {
              const isSelected = item.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <div
                  key={item.value}
                  id={`${inputId}-opt-${idx}`}
                  data-index={idx}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectOption(item.value)}
                  className={`min-h-[40px] px-3 py-2 flex items-center justify-between gap-2 rounded-btn text-sm font-sans cursor-pointer select-none transition-colors duration-fast ${
                    isSelected
                      ? 'bg-accent-tint text-[var(--accent-link)] font-medium'
                      : isHighlighted
                        ? 'bg-surface-2 text-ink'
                        : 'text-ink hover:bg-surface-2'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate" title={item.label}>
                    {item.label}
                  </span>

                  {isSelected && (
                    <span className="text-[var(--accent-link)] shrink-0">
                      <CheckIcon size={16} />
                    </span>
                  )}
                </div>
              );
            })}

            {creatableLabel && (
              <div
                id={`${inputId}-create`}
                data-index={visibleItems.length}
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(visibleItems.length)}
                onClick={() => void handleCreate(creatableLabel)}
                className={`min-h-[40px] px-3 py-2 flex items-center gap-2 rounded-btn text-sm font-sans cursor-pointer select-none transition-colors duration-fast ${
                  visibleItems.length > 0 ? 'mt-1 pt-2 border-t border-line' : ''
                } ${
                  activeIndex === visibleItems.length
                    ? 'bg-accent-tint text-[var(--accent-link)] font-medium'
                    : 'text-[var(--accent-link)] font-medium hover:bg-surface-2'
                }`}
              >
                <PlusIcon size={15} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate" title={`Create "${creatableLabel}"`}>
                  Create &ldquo;{creatableLabel}&rdquo;
                </span>
              </div>
            )}

            {visibleItems.length === 0 && !creatableLabel && (
              <div className="px-3 py-2.5 text-sm text-ink-3 text-center">
                No matching categories
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>

      {errorMessage && (
        <span
          id={errorId}
          role="alert"
          className="text-xs text-danger font-medium transition-opacity duration-fast"
        >
          {errorMessage}
        </span>
      )}
    </div>
  );
}

export default CreatableCombobox;
