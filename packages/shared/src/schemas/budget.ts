import { z } from 'zod';

const MAX_BUDGET_LIMIT_PAISE = 10_000_000_000; // ₹10 Crore

export const BudgetGoalSchema = z.object({
  monthlyExpenseLimitPaise: z
    .number()
    .int()
    .min(0, 'Monthly expense limit must be 0 or greater')
    .max(MAX_BUDGET_LIMIT_PAISE, 'Monthly expense limit cannot exceed ₹10 Crore'),
  thresholdPercent: z.number().int().min(1).max(100, 'Threshold percent must be between 1 and 100').default(80),
});

export type BudgetGoalInput = z.infer<typeof BudgetGoalSchema>;

export const CategoryBudgetLimitSchema = z.object({
  category: z.string().min(1, 'Category name is required').max(50),
  limitPaise: z
    .number()
    .int()
    .min(0, 'Category budget limit must be 0 or greater')
    .max(MAX_BUDGET_LIMIT_PAISE, 'Category budget limit cannot exceed ₹10 Crore'),
  thresholdPercent: z.number().int().min(1).max(100).default(80),
});

export type CategoryBudgetLimit = z.infer<typeof CategoryBudgetLimitSchema>;

export const CategoryBudgetConfigSchema = z.record(
  z.string().max(50),
  z.object({
    limitPaise: z.number().int().min(0).max(MAX_BUDGET_LIMIT_PAISE),
    thresholdPercent: z.number().int().min(1).max(100).default(80),
  }),
);

export type CategoryBudgetConfig = z.infer<typeof CategoryBudgetConfigSchema>;

