import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  getAllCategories,
  normalizeCategory,
  formatCategoryLabel,
  matchCategories,
} from '../lib/categories';

describe('categories', () => {
  it('DEFAULT_CATEGORIES includes essential income and expense categories', () => {
    expect(DEFAULT_CATEGORIES.income).toContain('Salary');
    expect(DEFAULT_CATEGORIES.income).toContain('Freelance Work');
    expect(DEFAULT_CATEGORIES.expense).toContain('Food & Dining');
    expect(DEFAULT_CATEGORIES.expense).toContain('Groceries');
  });

  it('getAllCategories merges default and custom categories', () => {
    const custom = {
      income: ['Bonus Dividend'],
      expense: ['Cryptocurrency'],
    };

    const expenseCategories = getAllCategories(custom, 'expense');
    expect(expenseCategories).toContain('Food & Dining');
    expect(expenseCategories).toContain('Cryptocurrency');

    const incomeCategories = getAllCategories(custom, 'income');
    expect(incomeCategories).toContain('Salary');
    expect(incomeCategories).toContain('Bonus Dividend');
  });

  it('normalizeCategory & formatCategoryLabel handle separators, casing, and whitespace', () => {
    expect(normalizeCategory('Food & Dining')).toBe('food and dining');
    expect(normalizeCategory('  FOOD   and   dining ')).toBe('food and dining');
    expect(normalizeCategory('Fuel/Gas')).toBe('fuel gas');

    expect(formatCategoryLabel('  street   food ')).toBe('Street Food');
    expect(formatCategoryLabel('coffee & tea')).toBe('Coffee & Tea');
    expect(formatCategoryLabel('coffee and tea')).toBe('Coffee and Tea');
  });

  it('matchCategories deduplicates normalized & alias matches without + Create', () => {
    const options = DEFAULT_CATEGORIES.expense.map((c) => ({ value: c, label: c }));

    // Alias matches
    const foodAlias = matchCategories(options, 'food');
    expect(foodAlias.items[0]).toMatchObject({ value: 'Food & Dining', matchType: 'alias' });
    expect(foodAlias.creatableLabel).toBeNull();

    const petrolAlias = matchCategories(options, 'petrol');
    expect(petrolAlias.items[0]).toMatchObject({ value: 'Fuel/Gas', matchType: 'alias' });
    expect(petrolAlias.creatableLabel).toBeNull();

    const groceryAlias = matchCategories(options, 'grocery');
    expect(groceryAlias.items[0]).toMatchObject({ value: 'Groceries', matchType: 'alias' });
    expect(groceryAlias.creatableLabel).toBeNull();

    const commuteAlias = matchCategories(options, 'commute');
    expect(commuteAlias.items[0]).toMatchObject({ value: 'Transportation', matchType: 'alias' });
    expect(commuteAlias.creatableLabel).toBeNull();

    // Normalized exact matches
    const andDining = matchCategories(options, 'Food and Dining');
    expect(andDining.items[0]).toMatchObject({ value: 'Food & Dining', matchType: 'exact' });
    expect(andDining.creatableLabel).toBeNull();

    const mixedCase = matchCategories(options, 'FOOD & dining');
    expect(mixedCase.items[0]).toMatchObject({ value: 'Food & Dining', matchType: 'exact' });
    expect(mixedCase.creatableLabel).toBeNull();

    // Genuinely new category -> loose matches + creatableLabel
    const streetFood = matchCategories(options, 'street food');
    expect(streetFood.creatableLabel).toBe('Street Food');
    expect(streetFood.items.some((i) => i.value === 'Food & Dining')).toBe(true);
  });
});
