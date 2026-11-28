import { Fragment, useEffect, useRef } from 'react';
import { XIcon, KeyboardIcon } from '../icons';
import { Button } from '../ui/Button';

export interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  separator?: 'or' | '+';
  description: string;
}

interface ShortcutGroup {
  title: string;
  shortcuts: ShortcutItem[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Navigation',
    shortcuts: [
      { keys: ['1'], description: 'Go to Dashboard' },
      { keys: ['2'], description: 'Go to Transactions' },
      { keys: ['3'], description: 'Go to Autopay' },
      { keys: ['4'], description: 'Go to Analytics' },
    ],
  },
  {
    title: 'Actions & Quick Capture',
    shortcuts: [
      { keys: ['N', '+'], separator: 'or', description: 'Open Add Transaction dialog' },
      { keys: ['/'], description: 'Focus search bar (in Transactions)' },
      { keys: ['Esc'], description: 'Close active modal or slide-over' },
      { keys: ['?'], description: 'Open this keyboard shortcuts guide' },
    ],
  },
  {
    title: 'Form & Calculation Shortcuts',
    shortcuts: [
      { keys: ['Enter'], description: 'Evaluate math formula in Amount input' },
      { keys: ['Tab'], description: 'Navigate forward between interactive inputs' },
      { keys: ['Shift', 'Tab'], separator: '+', description: 'Navigate backward between inputs' },
    ],
  },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus trap / auto-focus
  useEffect(() => {
    if (isOpen) {
      dialogRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg bg-surface rounded-card border border-line shadow-3 p-5 space-y-4 focus:outline-none animate-scaleIn"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-accent-tint flex items-center justify-center text-accent shrink-0">
              <KeyboardIcon size={18} />
            </div>
            <div>
              <h2
                id="shortcuts-dialog-title"
                className="font-display font-semibold text-lg text-ink leading-tight"
              >
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-ink-3">Speed up your financial workflow</p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
            aria-label="Close keyboard shortcuts dialog"
            className="p-1.5 text-ink-3 hover:text-ink"
            icon={<XIcon size={18} />}
          />
        </div>

        {/* Shortcut Groups */}
        <div className="modal-scroll space-y-3.5 max-h-[68vh] overflow-y-auto pr-1">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <h3 className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider">
                {group.title}
              </h3>
              <div className="rounded-card border border-line bg-[color-mix(in_srgb,var(--surface-2)_50%,var(--surface))] divide-y divide-line">
                {group.shortcuts.map((sc) => (
                  <div
                    key={sc.description}
                    className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs"
                  >
                    <span className="text-ink-2">{sc.description}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {sc.keys.map((keyLabel, idx) => (
                        <Fragment key={`${sc.description}-${keyLabel}`}>
                          {idx > 0 && sc.separator && (
                            <span className="text-[11px] text-ink-3 px-0.5">
                              {sc.separator}
                            </span>
                          )}
                          <kbd className="px-2 py-0.5 rounded-chip bg-surface border border-line font-mono text-[11px] font-semibold text-ink shadow-1">
                            {keyLabel}
                          </kbd>
                        </Fragment>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-line flex items-center justify-between gap-3 text-xs text-ink-3">
          <span>
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded-chip bg-surface-2 border border-line font-mono text-[10px] font-semibold text-ink">
              ?
            </kbd>{' '}
            anywhere to view shortcuts
          </span>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            className="!border-line"
          >
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
}
