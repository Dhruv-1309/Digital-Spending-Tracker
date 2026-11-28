import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { EASING } from '../../ui/motion';
import { Button } from '../ui';
import { CalculatorIcon, XIcon, CheckIcon } from '../icons';
import type { CalculationBreakdown } from '@moneytracker/shared';

export interface CalculationBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  breakdown: CalculationBreakdown | null;
}

export function CalculationBreakdownModal({
  isOpen,
  onClose,
  breakdown,
}: CalculationBreakdownModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !breakdown) return null;

  const modalNode = (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-ink/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calcModalTitle"
    >
      <m.div
        ref={modalRef}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.18, ease: EASING.out }}
        className="relative w-full max-w-xl max-h-[90vh] flex flex-col bg-surface border border-line-strong shadow-2 rounded-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-surface">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-tint text-[var(--accent-link)] flex items-center justify-center shrink-0">
              <CalculatorIcon size={18} />
            </div>
            <div>
              <h3 id="calcModalTitle" className="font-display font-semibold text-base sm:text-lg text-ink">
                {breakdown.title}
              </h3>
              <p className="text-xs text-ink-2">Transparent Math Breakdown</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Close calculation breakdown"
          >
            <XIcon size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs sm:text-sm">
          {/* Description */}
          <p className="text-ink-2 leading-relaxed">{breakdown.description}</p>

          {/* Formula Display Box */}
          <div className="p-3.5 rounded-btn bg-bg border border-line font-mono text-xs text-ink">
            <span className="text-ink-2 block font-sans text-[11px] mb-1 font-semibold uppercase tracking-wider">
              Formula Equation:
            </span>
            <code className="text-[var(--accent-link)] font-semibold break-words">{breakdown.formula}</code>
          </div>

          {/* Exact Inputs */}
          <div>
            <h4 className="font-sans font-semibold text-xs text-ink uppercase tracking-wider mb-2">
              Your Input Values:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-bg p-3 rounded-btn border border-line">
              {Object.entries(breakdown.inputs).map(([key, val]) => (
                <div key={key} className="flex items-center justify-between gap-2 py-0.5 min-w-0">
                  <span className="text-ink-2 text-xs shrink-0">{key}:</span>
                  <span className="font-mono font-medium text-ink text-xs tabular-nums truncate">{String(val)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-Step Derivation */}
          <div>
            <h4 className="font-sans font-semibold text-xs text-ink uppercase tracking-wider mb-2">
              Step-by-Step Arithmetic:
            </h4>
            <div className="divide-y divide-line border border-line rounded-btn bg-surface">
              {breakdown.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3 space-y-1"
                >
                  <span className="text-[11px] font-semibold text-[var(--accent-link)] block">{step.label}</span>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
                    <span className="text-ink-2">{step.math}</span>
                    <span className="font-semibold text-ink">= {step.result}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Conclusion */}
          <div className="p-3.5 rounded-btn bg-accent-tint/50 border border-accent/25">
            <span className="text-[11px] font-semibold text-[var(--accent-link)] block uppercase tracking-wider mb-1">
              Conclusion & Interpretation:
            </span>
            <p className="text-xs text-ink font-medium leading-relaxed">{breakdown.conclusion}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3.5 border-t border-line bg-surface">
          <Button type="button" variant="primary" size="md" onClick={onClose} icon={<CheckIcon size={16} />}>
            Got it
          </Button>
        </div>
      </m.div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
