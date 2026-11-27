import React from 'react';
import { ChevronLeftIcon, SunIcon, MoonIcon } from '../icons';
import { BrandLogo } from '../common/BrandLogo';
import { Button } from '../ui/Button';
import { navigateTo } from '../../lib/routes';
import { useTheme } from '../../hooks/useTheme';

export interface LegalLayoutProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  onBack?: () => void;
  children: React.ReactNode;
}

export function LegalLayout({
  title,
  subtitle,
  lastUpdated,
  onBack,
  children,
}: LegalLayoutProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined') {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = '/';
      }
    }
  };

  const handleNav = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigateTo(path);
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col transition-colors duration-200">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo variant="icon" size="md" alt="" />
            <div>
              <span className="font-display font-semibold text-base sm:text-lg text-ink tracking-tight block leading-tight">
                PocketLog
              </span>
              <span className="text-[11px] text-ink-3 hidden sm:block">
                Every rupee, accounted for.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-xl text-ink-2 hover:text-ink hover:bg-surface-2 border border-line transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              {resolvedTheme === 'dark' ? (
                <SunIcon size={16} className="text-warning" />
              ) : (
                <MoonIcon size={16} className="text-accent" />
              )}
            </button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleBack}
              icon={<ChevronLeftIcon size={14} />}
              className="text-xs"
            >
              Back to App
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-surface rounded-card border border-line shadow-1 p-6 sm:p-10 space-y-8 animate-fadeIn">
          {/* Header Banner */}
          <div className="border-b border-line pb-6 space-y-2">
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-chip text-xs font-medium bg-accent-tint text-accent">
              Plain-Language Policy
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              {title}
            </h1>
            <p className="text-sm text-ink-2 max-w-2xl">{subtitle}</p>
            <p className="text-xs text-ink-3 pt-1">Last updated: {lastUpdated}</p>
          </div>

          {/* Document Content */}
          <div className="prose prose-sm max-w-none text-ink-2 space-y-6 text-sm leading-relaxed">
            {children}
          </div>
        </div>
      </main>

      {/* Page Footer */}
      <footer className="w-full border-t border-line py-6 bg-surface mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-3">
          <span>© {new Date().getFullYear()} PocketLog · Every rupee, accounted for.</span>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/about"
              onClick={handleNav('/about')}
              className="hover:text-ink hover:underline transition-colors"
            >
              About
            </a>
            <span>•</span>
            <a
              href="/terms"
              onClick={handleNav('/terms')}
              className="hover:text-ink hover:underline transition-colors"
            >
              Terms
            </a>
            <span>•</span>
            <a
              href="/privacy"
              onClick={handleNav('/privacy')}
              className="hover:text-ink hover:underline transition-colors"
            >
              Privacy
            </a>
            <span>•</span>
            <a
              href="/accessibility"
              onClick={handleNav('/accessibility')}
              className="hover:text-ink hover:underline transition-colors"
            >
              Accessibility
            </a>
            <span>•</span>
            <a
              href="/help"
              onClick={handleNav('/help')}
              className="hover:text-ink hover:underline transition-colors"
            >
              Help
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
