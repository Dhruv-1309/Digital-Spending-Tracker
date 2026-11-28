import type { CategoriesMap, TransactionType } from '../types';

export const DEFAULT_CATEGORIES: CategoriesMap = {
  income: [
    'Salary',
    'Freelance Work',
    'Business Income',
    'Investment Returns',
    'Rental Income',
    'Side Hustle',
    'Bonus',
    'Gift/Cash Received',
    'Refund',
    'Other Income',
  ],
  expense: [
    'Food & Dining',
    'Groceries',
    'Transportation',
    'Fuel/Gas',
    'Entertainment',
    'Shopping',
    'Clothing',
    'Utilities',
    'Rent/Mortgage',
    'Healthcare',
    'Insurance',
    'Education',
    'Travel',
    'Subscriptions',
    'Personal Care',
    'Home & Garden',
    'Electronics',
    'Gifts & Donations',
    'Bank Fees',
    'Other Expenses',
  ],
};

export const CATEGORY_ALIASES: Record<string, string[]> = {
  // Expense defaults
  'Food & Dining': ['food', 'dining', 'food and dining', 'eating out', 'restaurant', 'restaurants', 'meals', 'dinner', 'lunch'],
  Groceries: ['grocery', 'supermarket', 'kirana', 'provisions'],
  Transportation: ['transport', 'commute', 'transit', 'cab', 'uber', 'ola', 'metro', 'bus', 'auto'],
  'Fuel/Gas': ['fuel', 'gas', 'petrol', 'diesel', 'cng', 'ev charging'],
  Entertainment: ['movies', 'cinema', 'games', 'gaming', 'fun', 'leisure'],
  Shopping: ['shop', 'retail', 'online shopping', 'amazon', 'flipkart'],
  Clothing: ['clothes', 'apparel', 'fashion', 'wardrobe', 'garments'],
  Utilities: ['utility', 'bills', 'electricity', 'water', 'internet', 'wifi', 'broadband', 'phone bill'],
  'Rent/Mortgage': ['rent', 'mortgage', 'housing', 'lease'],
  Healthcare: ['health', 'medical', 'doctor', 'hospital', 'pharmacy', 'medicine'],
  Insurance: ['policy', 'premium', 'lic'],
  Education: ['tuition', 'school', 'college', 'courses', 'books', 'learning'],
  Travel: ['trip', 'vacation', 'holiday', 'flight', 'hotel'],
  Subscriptions: ['subscription', 'membership', 'ott', 'streaming', 'netflix', 'spotify'],
  'Personal Care': ['grooming', 'salon', 'haircut', 'skincare', 'gym', 'fitness'],
  'Home & Garden': ['home', 'garden', 'furniture', 'maintenance', 'repair'],
  Electronics: ['gadgets', 'tech', 'hardware', 'appliances'],
  'Gifts & Donations': ['gift', 'gifts', 'charity', 'donation', 'donations'],
  'Bank Fees': ['bank fee', 'charges', 'atm fee', 'interest', 'penalty'],
  'Other Expenses': ['misc', 'miscellaneous', 'other'],
  // Income defaults
  Salary: ['paycheck', 'wage', 'wages', 'payroll', 'stipend'],
  'Freelance Work': ['freelance', 'consulting', 'contract', 'gig'],
  'Business Income': ['business', 'revenue', 'sales', 'profit'],
  'Investment Returns': ['investments', 'investment', 'dividends', 'dividend', 'stocks', 'mutual funds'],
  'Rental Income': ['rent received', 'rental', 'tenant'],
  'Side Hustle': ['side income', 'part time'],
  Bonus: ['incentive', 'commission', 'reward'],
  'Gift/Cash Received': ['gift received', 'cash gift', 'cashback'],
  Refund: ['reimbursement', 'return', 'rebate'],
  'Other Income': ['misc income', 'other'],
};

const LOWERCASE_CONNECTORS = new Set(['and', 'or', 'of', 'the', 'in', 'on', 'for', 'to', 'with', 'at', 'by']);

/**
 * Normalizes a category label or search query for deduplication and alias matching.
 * e.g. "Food & Dining" and "food and dining" both normalize to "food and dining".
 */
export function normalizeCategory(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[/_-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats a newly created custom category name (trimmed and cleanly capitalized).
 */
export function formatCategoryLabel(input: string): string {
  const collapsed = input.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';

  const capitalizeSegment = (seg: string, isFirstWord: boolean): string => {
    if (!seg) return '';
    const lower = seg.toLowerCase();
    if (!isFirstWord && LOWERCASE_CONNECTORS.has(lower)) {
      return lower;
    }
    // Preserve intentional mixed-case tokens (e.g. iPhone, eBay) or short acronyms (UPI, EMI)
    const hasInternalUpper = /[A-Z]/.test(seg.slice(1)) && /[a-z]/.test(seg);
    if (hasInternalUpper) return seg;
    if (seg.length <= 4 && seg === seg.toUpperCase() && /^[A-Z0-9]+$/.test(seg)) {
      return seg;
    }
    const chars = Array.from(lower);
    const first = chars[0]?.toLocaleUpperCase() || '';
    return `${first}${chars.slice(1).join('')}`;
  };

  return collapsed
    .split(' ')
    .map((word, idx) =>
      word
        .split('/')
        .map((part, partIdx) => capitalizeSegment(part, idx === 0 && partIdx === 0))
        .join('/'),
    )
    .join(' ');
}

export type CategoryMatchType = 'all' | 'exact' | 'alias' | 'loose';

export interface CategoryMatchItem {
  value: string;
  label: string;
  matchType: CategoryMatchType;
}

export interface CategoryMatchResult {
  items: CategoryMatchItem[];
  exactOrAliasMatch: string | null;
  creatableLabel: string | null;
}

/**
 * Matches typed query against existing categories and canonical aliases.
 * - Exact normalized match or alias match surfaces canonical option at top without + Create.
 * - Genuinely new input returns loose matches first + a cleanly formatted creatableLabel.
 */
export function matchCategories(
  options: { value: string; label: string }[],
  query: string,
  aliases: Record<string, string[]> = CATEGORY_ALIASES,
): CategoryMatchResult {
  const trimmed = query.trim();
  const normalizedQuery = normalizeCategory(trimmed);

  if (!trimmed || !normalizedQuery) {
    return {
      items: options.map((opt) => ({ ...opt, matchType: 'all' })),
      exactOrAliasMatch: null,
      creatableLabel: null,
    };
  }

  let exactMatch: CategoryMatchItem | null = null;
  const aliasMatches: CategoryMatchItem[] = [];
  const startsWithMatches: CategoryMatchItem[] = [];
  const containsMatches: CategoryMatchItem[] = [];

  const queryTokens = normalizedQuery.split(' ').filter(Boolean);

  for (const opt of options) {
    const normLabel = normalizeCategory(opt.label);
    const optAliases = (aliases[opt.label] || aliases[opt.value] || []).map(normalizeCategory);

    if (normLabel === normalizedQuery) {
      exactMatch = { ...opt, matchType: 'exact' };
      continue;
    }

    if (optAliases.some((a) => a === normalizedQuery)) {
      aliasMatches.push({ ...opt, matchType: 'alias' });
      continue;
    }

    if (
      normLabel.startsWith(normalizedQuery) ||
      opt.label.toLowerCase().startsWith(trimmed.toLowerCase())
    ) {
      startsWithMatches.push({ ...opt, matchType: 'loose' });
      continue;
    }

    const labelTokens = normLabel.split(' ');
    const tokenOverlap = queryTokens.some(
      (qt) =>
        qt.length >= 2 &&
        (labelTokens.some((lt) => lt.startsWith(qt)) ||
          optAliases.some((a) => a.split(' ').some((at) => at.startsWith(qt)))),
    );

    if (
      normLabel.includes(normalizedQuery) ||
      opt.label.toLowerCase().includes(trimmed.toLowerCase()) ||
      optAliases.some((a) => a.includes(normalizedQuery)) ||
      tokenOverlap
    ) {
      containsMatches.push({ ...opt, matchType: 'loose' });
    }
  }

  if (exactMatch) {
    return {
      items: [exactMatch, ...aliasMatches, ...startsWithMatches, ...containsMatches],
      exactOrAliasMatch: exactMatch.value,
      creatableLabel: null,
    };
  }

  if (aliasMatches.length > 0) {
    return {
      items: [...aliasMatches, ...startsWithMatches, ...containsMatches],
      exactOrAliasMatch: aliasMatches[0].value,
      creatableLabel: null,
    };
  }

  return {
    items: [...startsWithMatches, ...containsMatches],
    exactOrAliasMatch: null,
    creatableLabel: formatCategoryLabel(trimmed),
  };
}

export function getAllCategories(
  customCategories: CategoriesMap = { income: [], expense: [] },
  type: TransactionType,
): string[] {
  const defaults = DEFAULT_CATEGORIES[type] || [];
  const custom = customCategories[type] || [];
  return [...defaults, ...custom];
}
