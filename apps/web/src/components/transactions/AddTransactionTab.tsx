import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTracker } from '../../hooks/useTracker';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { AmountInput } from '../ui/AmountInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Dropdown } from '../ui/Dropdown';
import { CreatableCombobox } from '../ui/CreatableCombobox';
import { DatePicker } from '../ui/DatePicker';
import { TextInput } from '../ui/TextInput';
import { Button } from '../ui/Button';
import { ArrowLeftIcon } from '../icons';
import { getAllCategories, CATEGORY_ALIASES } from '../../lib/categories';
import { validateTransactionForm } from '../../lib/validation';
import { toUserFriendlyError } from '../../lib/errorMessages';
import { logger } from '../../lib/logger';
import { containsMathExpression, evaluateMathExpression, getLocalDateString } from '@moneytracker/shared';
import type { TransactionType, PaymentMethod } from '../../types';

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Credit/Debit Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'wallet', label: 'Digital Wallet' },
  { value: 'other', label: 'Other' },
];

const LAST_CAT_EXPENSE = 'moneytracker_last_cat_expense';
const LAST_CAT_INCOME = 'moneytracker_last_cat_income';
const LAST_METHOD_EXPENSE = 'moneytracker_last_method_expense';
const LAST_METHOD_INCOME = 'moneytracker_last_method_income';

export interface AddTransactionTabProps {
  onSuccess?: () => void;
}

export function AddTransactionTab({ onSuccess }: AddTransactionTabProps) {
  const { categories, addTransaction, addCustomCategory, setCurrentTab, setNavigationGuard } = useTracker();
  const { showToast } = useToast();
  const { showConfirm } = useConfirm();

  const amountRef = useRef<HTMLInputElement>(null);
  const getTodayString = () => getLocalDateString();

  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState<string>('');
  const [numericAmount, setNumericAmount] = useState<number>(0);
  const [date, setDate] = useState<string>(getTodayString);
  const [category, setCategory] = useState<string>(() => {
    try {
      return sessionStorage.getItem(LAST_CAT_EXPENSE) || '';
    } catch (err: unknown) {
      logger.warn('Failed to read last expense category from sessionStorage', err, { action: 'initCategory' });
      return '';
    }
  });
  const [paymentMethod, setPaymentMethod] = useState<string>(() => {
    try {
      return sessionStorage.getItem(LAST_METHOD_EXPENSE) || 'card';
    } catch (err: unknown) {
      logger.warn('Failed to read last payment method from sessionStorage', err, { action: 'initPaymentMethod' });
      return 'card';
    }
  });
  const [description, setDescription] = useState<string>('');
  const [openDropdown, setOpenDropdown] = useState<'date' | 'payment' | 'category' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [amountTouched, setAmountTouched] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [initialValues, setInitialValues] = useState({
    type: 'expense' as TransactionType,
    amountStr: '',
    date: getTodayString(),
    category,
    paymentMethod,
    description: '',
  });

  const isDirty = useMemo(() => {
    return (
      amountStr.trim() !== initialValues.amountStr.trim() ||
      description.trim() !== initialValues.description.trim() ||
      category !== initialValues.category ||
      type !== initialValues.type ||
      paymentMethod !== initialValues.paymentMethod ||
      date !== initialValues.date
    );
  }, [amountStr, description, category, type, paymentMethod, date, initialValues]);

  // Warn before browser tab close / refresh if form is dirty
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  // Intercept navigation if form is dirty
  useEffect(() => {
    if (!setNavigationGuard) return;

    if (isDirty) {
      setNavigationGuard(async () => {
        const confirmed = await showConfirm(
          'You have unsaved changes. Discard?',
          {
            title: 'Discard unsaved changes?',
            confirmText: 'Discard',
            cancelText: 'Keep editing',
            variant: 'warning',
          }
        );
        return confirmed;
      });
    } else {
      setNavigationGuard(null);
    }

    return () => {
      setNavigationGuard(null);
    };
  }, [isDirty, setNavigationGuard, showConfirm]);

  const handleCancel = useCallback(async () => {
    if (isDirty) {
      const confirmed = await showConfirm(
        'You have unsaved changes. Discard?',
        {
          title: 'Discard unsaved changes?',
          confirmText: 'Discard',
          cancelText: 'Keep editing',
          variant: 'warning',
        }
      );
      if (!confirmed) return;
    }
    setNavigationGuard?.(null);
    setCurrentTab('transactions');
  }, [isDirty, showConfirm, setNavigationGuard, setCurrentTab]);

  useEffect(() => {
    amountRef.current?.focus();
  }, []);

  // Available categories for selected type
  const availableCategories = useMemo(() => {
    if (!type) return [];
    const list = getAllCategories(categories, type);
    const unique = Array.from(new Set(list));
    return unique.map((cat) => ({ value: cat, label: cat }));
  }, [categories, type]);

  const handleTypeChange = (newTypeStr: string) => {
    const newType = newTypeStr as TransactionType;
    setType(newType);

    try {
      const catKey = newType === 'income' ? LAST_CAT_INCOME : LAST_CAT_EXPENSE;
      const methodKey = newType === 'income' ? LAST_METHOD_INCOME : LAST_METHOD_EXPENSE;
      const rememberedCat = sessionStorage.getItem(catKey) || '';
      const rememberedMethod =
        sessionStorage.getItem(methodKey) || (newType === 'income' ? 'bank_transfer' : 'card');
      setCategory(rememberedCat);
      setPaymentMethod(rememberedMethod);
    } catch (err: unknown) {
      logger.warn('Failed to retrieve remembered category from sessionStorage', err, { action: 'handleTypeChange' });
      setCategory('');
    }

    if (!hasSubmitted) {
      setErrors({});
    } else {
      setErrors((prev) => ({ ...prev, type: '', category: '' }));
    }
  };

  const validateField = (field: 'amount' | 'category' | 'date' | 'paymentMethod', val?: unknown) => {
    const amt = field === 'amount' ? (typeof val === 'number' ? val : numericAmount) : numericAmount;
    const cat = field === 'category' ? String(val ?? category) : category;
    const dt = field === 'date' ? String(val ?? date) : date;
    const pm = field === 'paymentMethod' ? String(val ?? paymentMethod) : paymentMethod;

    const validation = validateTransactionForm({
      amount: amt > 0 ? String(amt) : '',
      type,
      date: dt,
      category: cat,
      paymentMethod: pm,
    });

    setErrors((prev) => ({
      ...prev,
      [field]: validation.errors[field] || '',
    }));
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

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setHasSubmitted(true);
    setOpenDropdown(null);

    let finalAmount = numericAmount;
    if (containsMathExpression(amountStr)) {
      const evalRes = evaluateMathExpression(amountStr);
      if (evalRes.isValid && evalRes.result !== null && evalRes.result > 0) {
        finalAmount = evalRes.result;
      }
    }

    const amtStr = finalAmount > 0 ? String(finalAmount) : amountStr.trim();
    const validation = validateTransactionForm({
      amount: amtStr,
      type,
      date,
      category,
      paymentMethod,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      setIsSubmitting(true);

      try {
        const catKey = type === 'income' ? LAST_CAT_INCOME : LAST_CAT_EXPENSE;
        const methodKey = type === 'income' ? LAST_METHOD_INCOME : LAST_METHOD_EXPENSE;
        sessionStorage.setItem(catKey, category);
        sessionStorage.setItem(methodKey, paymentMethod);
      } catch (err: unknown) {
        logger.warn('Failed to save category preference to sessionStorage', err, { action: 'handleSubmit.savePreference' });
      }

      await addTransaction({
        amount: finalAmount,
        type,
        date,
        category,
        paymentMethod,
        description: description.trim(),
        source: 'manual',
      });

      showToast('Transaction saved successfully.', 'success');

      if (setNavigationGuard) {
        setNavigationGuard(null);
      }
      setInitialValues({
        type: 'expense',
        amountStr: '',
        date: getTodayString(),
        category,
        paymentMethod,
        description: '',
      });

      // Reset
      setAmountStr('');
      setNumericAmount(0);
      setDescription('');
      setDate(getTodayString());
      setHasSubmitted(false);
      setAmountTouched(false);

      if (onSuccess) {
        onSuccess();
      } else {
        setCurrentTab('transactions');
      }
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Failed to save transaction. Please try again.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="add-transaction" className="tab-content active max-w-xl mx-auto">
      <div className="bg-surface rounded-card border border-line p-5 sm:p-6 shadow-1">
        <div className="mb-3 flex items-center">
          <button
            id="backToTransactionsBtn"
            type="button"
            onClick={handleCancel}
            className="group inline-flex items-center gap-1.5 -ml-2 px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-btn text-sm font-medium text-ink-2 hover:text-ink hover:bg-surface-2 transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <ArrowLeftIcon
              size={16}
              className="transition-transform duration-fast ease-out [@media(hover:hover)]:group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Back</span>
          </button>
        </div>

        <form
          id="transactionForm"
          noValidate
          onSubmit={handleSubmit}
          className="space-y-4"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              const target = e.target as HTMLElement;
              if (target.tagName !== 'BUTTON' && !openDropdown) {
                e.preventDefault();
                handleSubmit();
              }
            }
          }}
        >
          {/* Type Toggle */}
          <div>
            <SegmentedControl
              id="type"
              fullWidth
              value={type}
              onChange={handleTypeChange}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
              ]}
            />
          </div>

          {/* Amount Hero */}
          <div>
            <AmountInput
              ref={amountRef}
              id="amount"
              label="Amount"
              size="hero"
              hideRequiredIndicator
              aria-required="true"
              value={amountStr}
              onChange={(formatted, num) => {
                setAmountStr(formatted);
                setNumericAmount(num);
                setAmountTouched(true);
                if (errors.amount) validateField('amount', num);
              }}
              onBlur={(e) => {
                const movingToTypeToggle = Boolean(
                  (e.relatedTarget as HTMLElement | null)?.closest('[role="radiogroup"]'),
                );
                if (
                  !movingToTypeToggle &&
                  (hasSubmitted || amountTouched || amountStr.trim() !== '')
                ) {
                  validateField('amount', numericAmount);
                }
              }}
              error={errors.amount}
              placeholder="0.00"
            />
          </div>

          {/* Date & Payment Method (Side-by-Side) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DatePicker
              id="date"
              label="Date"
              value={date}
              isOpen={openDropdown === 'date'}
              onOpenChange={(open) =>
                setOpenDropdown((prev) => (open ? 'date' : prev === 'date' ? null : prev))
              }
              onChange={(newDate) => {
                setDate(newDate);
                if (errors.date) validateField('date', newDate);
              }}
              hasError={Boolean(errors.date)}
              errorMessage={errors.date}
            />

            <Dropdown
              id="paymentMethod"
              label="Payment Method"
              value={paymentMethod}
              options={PAYMENT_METHODS}
              placeholder="Select Method"
              isOpen={openDropdown === 'payment'}
              onOpenChange={(open) =>
                setOpenDropdown((prev) => (open ? 'payment' : prev === 'payment' ? null : prev))
              }
              onChange={(val) => {
                setPaymentMethod(val);
                if (errors.paymentMethod) validateField('paymentMethod', val);
              }}
              hasError={Boolean(errors.paymentMethod)}
              errorMessage={errors.paymentMethod}
            />
          </div>

          {/* Category Creatable Combobox */}
          <div>
            <CreatableCombobox
              id="category"
              label="Category"
              value={category}
              options={availableCategories}
              aliases={CATEGORY_ALIASES}
              placeholder="Search or create category"
              isOpen={openDropdown === 'category'}
              onOpenChange={(open) =>
                setOpenDropdown((prev) => (open ? 'category' : prev === 'category' ? null : prev))
              }
              onChange={(val) => {
                setCategory(val);
                if (errors.category) validateField('category', val);
              }}
              onCreateOption={handleCreateCategory}
              hasError={Boolean(errors.category)}
              errorMessage={errors.category}
            />
          </div>

          {/* Description */}
          <div>
            <TextInput
              id="description"
              label="Description (Optional)"
              placeholder="What was this for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Submit & Cancel Buttons */}
          <div className="pt-1 flex gap-3">
            <Button
              id="submitTransactionBtn"
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              className="flex-1 justify-center"
            >
              {type === 'income' ? 'Save Income' : 'Save Expense'}
            </Button>
            <Button
              id="cancelTransactionBtn"
              type="button"
              variant="secondary"
              size="lg"
              onClick={handleCancel}
              className="justify-center border-line-strong"
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddTransactionTab;
