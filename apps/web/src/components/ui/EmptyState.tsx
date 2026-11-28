import React from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  illustration?: React.ReactNode;
  action?: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}

/**
 * Default Botanical Pine & Warm Parchment Icon Badge
 * Light mode uses warm surface-2 + hairline ring with deep forest accent;
 * dark mode shifts to a crisp white/5 badge with white/10 ring and clear mint icon.
 */
function DefaultWarmIllustration() {
  return (
    <div
      className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 border border-line text-[var(--accent)] [[data-theme=dark]_&]:bg-white/5 [[data-theme=dark]_&]:border-white/10 [:root.dark_&]:bg-white/5 [:root.dark_&]:border-white/10 [[data-theme=dark]_&]:text-[var(--auth-brand-icon)] [:root.dark_&]:text-[var(--auth-brand-icon)]"
      aria-hidden="true"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 28 28"
        fill="none"
        width="28"
        height="28"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="22"
          height="22"
          rx="6"
          fill="currentColor"
          fillOpacity="0.12"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M10 14H18M14 10V18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * EmptyState Primitive (SPEC Section 5)
 * Slot for warm palette SVG illustration, clear headline, single explanatory sentence,
 * primary action button, and optional keyboard shortcut hint.
 */
export function EmptyState({
  title,
  description,
  illustration,
  action,
  hint,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-6 sm:p-8 rounded-card bg-surface border border-line shadow-1 max-w-lg mx-auto ${className}`}
    >
      <div className="mb-4 flex items-center justify-center">
        {illustration || <DefaultWarmIllustration />}
      </div>

      <h2 className="font-display text-lg sm:text-xl font-semibold text-ink mb-1.5">
        {title}
      </h2>

      <p className="text-sm text-ink-2 max-w-sm mb-5 leading-relaxed">
        {description}
      </p>

      {action && <div className="inline-flex items-center justify-center">{action}</div>}

      {hint && (
        <div className="mt-3.5 text-xs text-ink-3 flex items-center justify-center gap-1.5">
          {hint}
        </div>
      )}
    </div>
  );
}

export default EmptyState;
