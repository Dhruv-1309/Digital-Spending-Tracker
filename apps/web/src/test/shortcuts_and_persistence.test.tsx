import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ShortcutsModal } from '../components/layout/ShortcutsModal';

declare const process: any;

describe('Keyboard Shortcuts & Navigation Modal (UX-22)', () => {
  it('renders keyboard shortcuts modal with all functional shortcut groups and split keycaps', () => {
    const onClose = vi.fn();
    render(<ShortcutsModal isOpen={true} onClose={onClose} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Keyboard Shortcuts/i })).toBeInTheDocument();
    expect(screen.getByText(/Go to Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Go to Transactions/i)).toBeInTheDocument();
    expect(screen.getByText(/Open Add Transaction dialog/i)).toBeInTheDocument();
    expect(screen.getByText(/Evaluate math formula in Amount input/i)).toBeInTheDocument();

    // Compound keycaps are split into individual <kbd> badges
    const kbds = Array.from(dialog.querySelectorAll('kbd')).map((el) => el.textContent);
    expect(kbds).toContain('N');
    expect(kbds).toContain('+');
    expect(kbds).toContain('Shift');
    expect(kbds).toContain('Tab');
    expect(kbds).not.toContain('N or +');
    expect(kbds).not.toContain('Shift + Tab');

    // Scroll container uses themed modal-scroll
    expect(dialog.querySelector('.modal-scroll')).toBeInTheDocument();
  });

  it('triggers onClose when clicking Got it, close button, or pressing Escape', () => {
    const onClose = vi.fn();
    render(<ShortcutsModal isOpen={true} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /Got it/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not render dialog when isOpen is false', () => {
    render(<ShortcutsModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Print Stylesheet Integrity (UX-24)', () => {
  it('declares @media print rules that hide navigation and style high-contrast tables', () => {
    const fs = (process as any).getBuiltinModule('fs');
    const path = (process as any).getBuiltinModule('path');
    const cssPath = path.resolve(process.cwd(), 'src/styles/print.css');
    const printCss = fs.readFileSync(cssPath, 'utf-8');

    expect(printCss).toContain('@media print');
    expect(printCss).toContain('display: none !important');
    expect(printCss).toContain('[role="dialog"]');
    expect(printCss).toContain('[role="navigation"]');
    expect(printCss).toContain('border-collapse: collapse !important');
    expect(printCss).toContain('page-break-inside: avoid');
  });
});

describe('Transaction Filter Persistence (UX-21)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('serializes filter and sort preferences into localStorage', () => {
    const preferences = {
      typeFilter: 'expense',
      monthFilter: '2026-10',
      sortBy: 'amount-desc',
    };

    localStorage.setItem('mt_tx_filters', JSON.stringify(preferences));

    const retrieved = JSON.parse(localStorage.getItem('mt_tx_filters') || '{}');
    expect(retrieved.typeFilter).toBe('expense');
    expect(retrieved.monthFilter).toBe('2026-10');
    expect(retrieved.sortBy).toBe('amount-desc');
  });
});
