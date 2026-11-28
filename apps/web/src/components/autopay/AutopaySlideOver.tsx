import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'motion/react';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { AmountInput } from '../ui/AmountInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { CreatableCombobox } from '../ui/CreatableCombobox';
import { TextInput } from '../ui/TextInput';
import { DayOfMonthPicker } from '../ui/DayOfMonthPicker';
import { Button } from '../ui/Button';
import { XIcon } from '../icons';
import { getAllCategories, CATEGORY_ALIASES } from '../../lib/categories';
import { validateAutopayForm } from '../../lib/validation';
import { toUserFriendlyError } from '../../lib/errorMessages';
import { containsMathExpression, evaluateMathExpression } from '@moneytracker/shared';
import { EASING, useReducedMotion } from '../../ui/motion';
import type { AutopayPlan, TransactionType } from '../../types';

export interface AutopaySlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: AutopayPlan | null;
  triggerElement?: HTMLElement | null;
  onSuccess?: () => void;
}

/**
 * Add & Edit Recurring Autopay Plan Drawer
 * - Desktop (>= 641px): full-height right slide-over drawer (h-full flex flex-col)
 *   with sticky header, scrollable body, and footer pinned to the bottom.
 * - Phones (< 641px): bottom sheet with grab handle.
 * - Follows /add-transaction standards: full-width grid-cols-2 Expense | Income toggle,
 *   zero floating red *, ₹ 0.00 tabular-nums AmountInput, CreatableCombobox with
 *   single-active-popover coordination alongside DayOfMonthPicker, and dynamic labels
 *   (Deduction Day <-> Credit Day, Save Recurring Expense <-> Save Recurring Income).
 */
export function AutopaySlideOver({
  isOpen,
  onClose,
  initialData = null,
  triggerElement,
  onSuccess,
}: AutopaySlideOverProps) {
  const { categories, addAutopay, updateAutopay, addCustomCategory } = useTracker();
  const { showToast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const isEdit = Boolean(initialData);
  const panelRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [numericAmount, setNumericAmount] = useState(0);
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState('');
  const [day, setDay] = useState<number | string>('');
  const [description, setDescription] = useState('');
  const [openPopover, setOpenPopover] = useState<'category' | 'day' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openPopoverRef = useRef(openPopover);
  useEffect(() => {
    openPopoverRef.current = openPopover;
  }, [openPopover]);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 641;

  // Remember trigger element when opened
  useEffect(() => {
    if (isOpen) {
      triggerRef.current = triggerElement || (document.activeElement as HTMLElement | null);
    }
  }, [isOpen, triggerElement]);

  // Initialize or reset form state when opening or changing initialData
  useEffect(() => {
    if (!isOpen) {
      setOpenPopover(null);
      return;
    }

    if (initialData) {
      setName(initialData.name);
      setAmountStr(initialData.amount.toFixed(2));
      setNumericAmount(initialData.amount);
      setType(initialData.type);
      setCategory(initialData.category);
      setDay(initialData.day === 31 ? 'last' : initialData.day);
      setDescription(initialData.description || '');
    } else {
      setName('');
      setAmountStr('');
      setNumericAmount(0);
      setType('expense');
      setCategory('');
      setDay('');
      setDescription('');
    }
    setOpenPopover(null);
    setErrors({});
    setHasSubmitted(false);
  }, [isOpen, initialData]);

  // Return focus to trigger on close
  const handleClose = useCallback(() => {
    setOpenPopover(null);
    onClose();
    setTimeout(() => {
      triggerRef.current?.focus();
    }, 50);
  }, [onClose]);

  const handleCloseRef = useRef(handleClose);
  useEffect(() => {
    handleCloseRef.current = handleClose;
  }, [handleClose]);

  // Focus trap and auto-focus first input
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 80);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openPopoverRef.current !== null) {
          // Let active popover handle Escape first
          return;
        }
        e.preventDefault();
        handleCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Available categories for selected type
  const availableCategories = useMemo(() => {
    const list = getAllCategories(categories, type);
    const unique = Array.from(new Set(list));
    return unique.map((cat) => ({ value: cat, label: cat }));
  }, [categories, type]);

  // Type change handler
  const handleTypeChange = (newTypeStr: string) => {
    const newType = newTypeStr as TransactionType;
    setType(newType);
    setOpenPopover(null);

    const nextTypeCategories = getAllCategories(categories, newType);
    if (!nextTypeCategories.includes(category)) {
      setCategory('');
    }

    if (!hasSubmitted) {
      setErrors({});
    } else {
      setErrors((prev) => ({ ...prev, type: '', category: '' }));
    }
  };

  const handleCreateCategory = useCallback(
    async (newCategoryName: string) => {
      const trimmed = newCategoryName.trim();
      if (!trimmed) {
        showToast('Please enter a category name.', 'warning');
        return false;
      }

      const success = await addCustomCategory(type, trimmed);
      if (success) {
        setCategory(trimmed);
        setErrors((prev) => ({ ...prev, category: '' }));
        showToast(`Category "${trimmed}" added successfully.`, 'success');
        return true;
      }
      showToast(`Category "${trimmed}" already exists.`, 'info');
      return false;
    },
    [addCustomCategory, type, showToast],
  );

  // Field-level validation on blur
  const validateField = (
    field: 'name' | 'amount' | 'category' | 'day',
    val?: unknown,
  ) => {
    const n = field === 'name' ? String(val ?? name) : name;
    const amt =
      field === 'amount'
        ? typeof val === 'number'
          ? val
          : numericAmount
        : numericAmount;
    const cat = field === 'category' ? String(val ?? category) : category;
    const rawDay = field === 'day' ? (val ?? day) : day;
    const normalizedDay = rawDay === 'last' ? 31 : Number(rawDay);

    const validation = validateAutopayForm({
      name: n,
      amount: amt > 0 ? String(amt) : '',
      type,
      category: cat,
      day: normalizedDay,
    });

    setErrors((prev) => ({
      ...prev,
      [field]: validation.errors[field] || '',
    }));
  };

  // Submit handler
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setHasSubmitted(true);
    setOpenPopover(null);

    let finalAmount = numericAmount;
    if (containsMathExpression(amountStr)) {
      const evalRes = evaluateMathExpression(amountStr);
      if (evalRes.isValid && evalRes.result !== null && evalRes.result > 0) {
        finalAmount = evalRes.result;
      }
    }

    const amtStr = finalAmount > 0 ? String(finalAmount) : amountStr.trim();
    const normalizedDay = day === 'last' ? 31 : Number(day);

    const validation = validateAutopayForm({
      name,
      amount: amtStr,
      type,
      category,
      day: normalizedDay,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      const firstError = Object.values(validation.errors)[0];
      if (firstError) {
        showToast(firstError, 'error');
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const trimmedName = name.trim();
      const trimmedDesc = description.trim();

      if (isEdit && initialData && updateAutopay) {
        const saved = await updateAutopay(initialData.id, {
          name: trimmedName,
          amount: finalAmount,
          type,
          category,
          day: normalizedDay,
          description: trimmedDesc,
        });

        showToast(
          saved
            ? 'Recurring plan updated successfully.'
            : 'Recurring plan updated locally. Cloud sync will retry automatically.',
          saved ? 'success' : 'warning',
        );
      } else {
        const saved = await addAutopay({
          name: trimmedName,
          amount: finalAmount,
          type,
          category,
          day: normalizedDay,
          description: trimmedDesc || undefined,
          active: true,
        });

        showToast(
          saved
            ? 'Autopay added and synced successfully.'
            : 'Autopay added locally. Cloud sync will retry automatically.',
          saved ? 'success' : 'warning',
        );
      }

      onSuccess?.();
      handleClose();
    } catch (err: unknown) {
      showToast(
        toUserFriendlyError(
          err,
          isEdit
            ? 'Failed to update recurring plan. Please try again.'
            : 'Failed to add recurring plan. Please try again.',
        ),
        'error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  const isIncome = type === 'income';
  const dayLabel = isIncome ? 'Credit Day' : 'Deduction Day';
  const submitLabel = isEdit
    ? isIncome
      ? 'Update Recurring Income'
      : 'Update Recurring Expense'
    : isIncome
      ? 'Save Recurring Income'
      : 'Save Recurring Expense';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="autopay-form-title"
        >
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: EASING.out } }}
            transition={{ duration: 0.2, ease: EASING.standard }}
            onClick={handleClose}
            className="fixed inset-0 bg-ink/40 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Full-height Right Slide-Over Drawer on >= sm, Bottom Sheet on < sm */}
          <m.div
            ref={panelRef}
            initial={shouldReduceMotion ? { opacity: 0 } : isMobile ? { y: '100%' } : { x: '100%' }}
            animate={shouldReduceMotion ? { opacity: 1 } : isMobile ? { y: 0 } : { x: 0 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0, transition: { duration: 0.12 } }
                : isMobile
                  ? { y: '100%', transition: { duration: 0.2, ease: EASING.in } }
                  : { x: '100%', transition: { duration: 0.2, ease: EASING.in } }
            }
            transition={{ duration: 0.26, ease: EASING.drawer }}
            className="fixed inset-x-0 bottom-0 max-h-[92dvh] rounded-t-card sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:max-h-none sm:w-full sm:max-w-md sm:rounded-none bg-surface shadow-3 flex flex-col border-t sm:border-t-0 sm:border-l border-line z-[60] overflow-hidden"
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                const target = e.target as HTMLElement;
                if (target.tagName !== 'BUTTON' && !openPopover) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }
            }}
          >
            {/* Grab handle on mobile only */}
            <div className="w-12 h-1.5 bg-line-strong rounded-full mx-auto mt-2.5 mb-1 shrink-0 sm:hidden" />

            {/* Sticky Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-line shrink-0 bg-surface">
              <div className="min-w-0">
                <h2
                  id="autopay-form-title"
                  className="font-display font-semibold text-lg sm:text-xl text-ink truncate"
                >
                  {isEdit ? 'Edit Recurring Plan' : 'Add Recurring Plan'}
                </h2>
                <p className="text-xs text-ink-2 mt-0.5 truncate">
                  {isEdit
                    ? 'Update amount, schedule, or category'
                    : 'Scheduled to post automatically each month'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close form"
                className="h-9 w-9 inline-flex items-center justify-center rounded-btn text-ink-2 hover:text-ink hover:bg-surface-2 transition-[color,background-color,transform] duration-fast active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
              >
                <XIcon size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form
              id="autopayForm"
              noValidate
              onSubmit={handleSubmit}
              className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
            >
              {/* Full-width grid-cols-2 Expense | Income Toggle */}
              <div>
                <SegmentedControl
                  id="autopayType"
                  aria-label="Recurring Type"
                  fullWidth
                  value={type}
                  onChange={handleTypeChange}
                  options={[
                    { value: 'expense', label: 'Expense' },
                    { value: 'income', label: 'Income' },
                  ]}
                />
              </div>

              {/* Payment Name Input */}
              <div>
                <TextInput
                  ref={nameInputRef}
                  id="autopayName"
                  label="Payment Name"
                  hideRequiredIndicator
                  aria-required="true"
                  maxLength={100}
                  placeholder={
                    isIncome
                      ? 'e.g., Monthly Salary, Freelance Retainer'
                      : 'e.g., Netflix, Rent, Broadband'
                  }
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  onBlur={(e) => {
                    const movingToTypeToggle = Boolean(
                      (e.relatedTarget as HTMLElement | null)?.closest('[role="radiogroup"]'),
                    );
                    if (!movingToTypeToggle && (hasSubmitted || name.trim() !== '')) {
                      validateField('name', name);
                    }
                  }}
                  error={errors.name}
                />
              </div>

              {/* Amount Input (₹ 0.00 tabular-nums, matching /add-transaction) */}
              <div>
                <AmountInput
                  id="autopayAmount"
                  label="Amount"
                  size="hero"
                  hideRequiredIndicator
                  aria-required="true"
                  placeholder="0.00"
                  value={amountStr}
                  onChange={(formatted, numeric) => {
                    setAmountStr(formatted);
                    setNumericAmount(numeric);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
                  }}
                  onBlur={(e) => {
                    const movingToTypeToggle = Boolean(
                      (e.relatedTarget as HTMLElement | null)?.closest('[role="radiogroup"]'),
                    );
                    if (!movingToTypeToggle && (hasSubmitted || amountStr.trim() !== '')) {
                      validateField('amount', numericAmount);
                    }
                  }}
                  error={errors.amount}
                />
              </div>

              {/* Creatable Category Combobox (single-active-popover coordinated) */}
              <div>
                <CreatableCombobox
                  id="autopayCategory"
                  label="Category"
                  value={category}
                  options={availableCategories}
                  aliases={CATEGORY_ALIASES}
                  placeholder="Search or create category"
                  isOpen={openPopover === 'category'}
                  onOpenChange={(open) =>
                    setOpenPopover((prev) => (open ? 'category' : prev === 'category' ? null : prev))
                  }
                  onChange={(val) => {
                    setCategory(val);
                    if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
                  }}
                  onCreateOption={handleCreateCategory}
                  hasError={Boolean(errors.category)}
                  errorMessage={errors.category}
                />
              </div>

              {/* Deduction Day / Credit Day Selector (single-active-popover coordinated) */}
              <div>
                <DayOfMonthPicker
                  id="autopayDay"
                  label={dayLabel}
                  value={day}
                  isOpen={openPopover === 'day'}
                  onOpenChange={(open) =>
                    setOpenPopover((prev) => (open ? 'day' : prev === 'day' ? null : prev))
                  }
                  onChange={(val) => {
                    setDay(val);
                    if (errors.day) setErrors((prev) => ({ ...prev, day: '' }));
                  }}
                  hasError={Boolean(errors.day)}
                  errorMessage={errors.day}
                />
              </div>

              {/* Description Input (Optional) */}
              <div>
                <TextInput
                  id="autopayDescription"
                  label="Description (Optional)"
                  maxLength={255}
                  placeholder={
                    isIncome
                      ? 'Notes about this recurring credit'
                      : 'Additional details about this payment'
                  }
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </form>

            {/* Footer pinned to bottom */}
            <div className="px-5 sm:px-6 py-4 border-t border-line bg-surface shrink-0 flex items-center gap-3">
              <Button
                type="submit"
                form="autopayForm"
                variant="primary"
                size="lg"
                loading={isSubmitting}
                className="flex-1 justify-center"
              >
                {submitLabel}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={handleClose}
                disabled={isSubmitting}
                className="justify-center"
              >
                Cancel
              </Button>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default AutopaySlideOver;
