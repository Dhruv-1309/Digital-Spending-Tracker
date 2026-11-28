import React, { useState, useMemo } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { EASING } from '../../ui/motion';
import { useTheme } from '../../hooks/useTheme';
import { formatCurrency } from '../../lib/formatters';
import { BrandLogo } from '../common/BrandLogo';
import {
  ShieldIcon,
  LockIcon,
  CheckIcon,
  ArrowRightIcon,
  TrendingUpIcon,
  ZapIcon,
  RefreshCwIcon,
  DownloadIcon,
  PieChartIcon,
  CalendarDaysIcon,
  SunIcon,
  MoonIcon,
  SparklesIcon,
  ChevronDownIcon,
  MenuIcon,
  XIcon,
} from '../icons';

export interface LandingPageProps {
  onGetStarted: () => void;
  onNavigateLegal: (path: '/terms' | '/privacy' | '/help') => (e: React.MouseEvent) => void;
}

export function LandingPage({ onGetStarted, onNavigateLegal }: LandingPageProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // --------------------------------------------------------------------------
  // Interactive Live Cashflow & Runway Simulator State (Signature Feature)
  // --------------------------------------------------------------------------
  const [simIncome, setSimIncome] = useState<number>(85000);
  const [simBudget, setSimBudget] = useState<number>(50000);
  const [simAutopay, setSimAutopay] = useState<number>(7500);
  const [simSavings, setSimSavings] = useState<number>(240000);

  // Live Calculated Outputs
  const simDailySafeSpend = useMemo(() => {
    const discretionary = Math.max(0, simBudget - simAutopay);
    return Math.round(discretionary / 30);
  }, [simBudget, simAutopay]);

  const simNetSavings = useMemo(() => {
    return simIncome - simBudget;
  }, [simIncome, simBudget]);

  const simSavingsRate = useMemo(() => {
    if (simIncome <= 0) return 0;
    return Math.max(0, Math.round((simNetSavings / simIncome) * 100));
  }, [simNetSavings, simIncome]);

  const simRunwayMonths = useMemo(() => {
    if (simBudget <= 0) return '∞';
    const months = simSavings / simBudget;
    return months.toFixed(1);
  }, [simSavings, simBudget]);

  // Handle direct demo launch
  const handleLaunchDemo = () => {
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('mt_auto_demo', 'true');
      }
    } catch {
      // ignore session error
    }
    onGetStarted();
  };

  // --------------------------------------------------------------------------
  // Interactive FAQ Accordion State
  // --------------------------------------------------------------------------
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Why does PocketLog refuse to connect directly to bank accounts or read SMS?',
      a: 'Bank account aggregators and SMS scrapers harvest your transaction metadata, categorize your spending patterns, and often sell that intelligence to credit card brokers and insurers. PocketLog is engineered on zero-knowledge principles: you maintain 100% data sovereignty without surrendering your bank credentials or SMS permissions.',
    },
    {
      q: 'How does offline-first synchronization work when I have no internet?',
      a: 'All additions, edits, and deletions write instantaneously to an encrypted, client-side IndexedDB queue. The application remains 100% operational offline on flights, subways, or spotty networks. When connectivity resumes, operations replay sequentially against the backend with exponential backoff and automatic rollback on non-retryable errors.',
    },
    {
      q: 'What is exact integer paise arithmetic and why does it matter?',
      a: 'Standard JavaScript numbers use IEEE 754 binary floating-point representation, where 0.1 + 0.2 evaluates to 0.30000000000000004. In finance, floating-point drift creates compound errors over time. PocketLog stores every monetary figure as an exact integer in paise (1 INR = 100 paise), guaranteeing absolute penny-exact precision across all accounts.',
    },
    {
      q: 'Can I import historical bank statements from HDFC, ICICI, SBI, Axis, etc.?',
      a: 'Yes. PocketLog features a client-side Bank CSV Importer with intelligent automatic header detection and customizable column mapping. Your CSV files are parsed entirely inside your browser—raw bank files never leave your device.',
    },
    {
      q: 'How do recurring autopay bills handle 30-day months or leap years?',
      a: 'PocketLog incorporates an intelligent month-boundary engine. A subscription configured for the 31st automatically clamps to the 28th or 29th of February and the 30th of April/June/September/November. Strict idempotency keys prevent duplicate executions.',
    },
  ];

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col font-sans selection:bg-accent-tint selection:text-accent transition-colors duration-200">
      {/* ====================================================================
          Top Navigation Bar
          ==================================================================== */}
      <header className="sticky top-0 z-40 w-full border-b border-line bg-surface/90 backdrop-blur-md transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <BrandLogo variant="icon" size="lg" alt="" />
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-ink block leading-none">
                PocketLog
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-accent block mt-0.5">
                Track daily. Spend clearly.
              </span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav aria-label="Landing Navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium text-ink-2">
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#simulator" className="hover:text-ink transition-colors">Live Simulator</a>
            <a href="#comparison" className="hover:text-ink transition-colors">Why PocketLog</a>
            <a href="#privacy" className="hover:text-ink transition-colors">Privacy Stance</a>
            <a href="#architecture" className="hover:text-ink transition-colors">Architecture</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
            <a href="/help" onClick={onNavigateLegal('/help')} className="hover:text-ink transition-colors">Help</a>
          </nav>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2.5">
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-xl text-ink-2 hover:text-ink hover:bg-surface-2 border border-line transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              {resolvedTheme === 'dark' ? (
                <SunIcon size={18} className="text-warning" />
              ) : (
                <MoonIcon size={18} className="text-accent" />
              )}
            </button>

            {/* Quick Demo Pill Button */}
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-accent bg-accent-tint hover:bg-accent-tint/80 border border-accent/25 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[40px]"
            >
              <SparklesIcon size={14} />
              <span>Explore Demo</span>
            </button>

            {/* Launch App Primary Button */}
            <button
              id="landingSignInBtn"
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent/90 transition-all shadow-1 hover:shadow-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[40px]"
            >
              <span>Sign In / Launch</span>
              <ArrowRightIcon size={16} />
            </button>

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-xl text-ink-2 hover:text-ink hover:bg-surface-2 border border-line transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              {mobileMenuOpen ? <XIcon size={20} /> : <MenuIcon size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: EASING.standard }}
              className="lg:hidden border-t border-line bg-surface px-4 py-4 overflow-hidden"
            >
              <nav className="flex flex-col gap-3 text-sm font-medium text-ink-2">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  Features
                </a>
                <a
                  href="#simulator"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  Live Simulator
                </a>
                <a
                  href="#comparison"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  Why PocketLog
                </a>
                <a
                  href="#privacy"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  Privacy Stance
                </a>
                <a
                  href="#architecture"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  Architecture
                </a>
                <a
                  href="#faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 px-3 rounded-lg hover:bg-surface-2 hover:text-ink transition-colors"
                >
                  FAQ
                </a>
                <div className="pt-2 border-t border-line flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLaunchDemo();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl text-center text-xs font-semibold text-accent bg-accent-tint border border-accent/25"
                  >
                    ⚡ Explore Demo Mode (No account required)
                  </button>
                </div>
              </nav>
            </m.div>
          )}
        </AnimatePresence>
      </header>

      {/* ====================================================================
          Hero Section (Figures First, Clean Architectural Layout)
          ==================================================================== */}
      <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-line bg-gradient-to-b from-surface via-bg to-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto flex flex-col items-center gap-6">
            {/* Status Pill Badge */}
            <m.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASING.standard }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-tint border border-accent/25 text-xs font-semibold text-accent shadow-sm"
            >
              <ShieldIcon size={14} className="text-accent" />
              <span>Zero Account Aggregators • 100% Data Sovereignty</span>
            </m.div>

            {/* Master Headline */}
            <m.h1
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: EASING.standard }}
              className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-ink leading-[1.12]"
            >
              Master your cashflow. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-indigo-600 to-income">
                Without selling your financial data.
              </span>
            </m.h1>

            {/* Subtitle */}
            <m.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2, ease: EASING.standard }}
              className="text-base sm:text-xl text-ink-2 leading-relaxed max-w-2xl"
            >
              PocketLog is an owned, integer-precise personal finance engine engineered for absolute privacy.
              No bank logins, no SMS scrapers, and instant offline-first IndexedDB synchronization.
            </m.p>

            {/* Hero Action CTAs */}
            <m.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3, ease: EASING.standard }}
              className="flex flex-col sm:flex-row items-center gap-3.5 pt-2 w-full sm:w-auto"
            >
              {/* Required test target: 'Get Started Free' button */}
              <button
                id="heroGetStartedBtn"
                type="button"
                onClick={onGetStarted}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-accent text-white text-base font-semibold hover:bg-accent/90 transition-all shadow-2 hover:shadow-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[48px]"
              >
                <span>Get Started Free</span>
                <ArrowRightIcon size={18} />
              </button>

              <button
                type="button"
                onClick={handleLaunchDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-surface-2 text-ink text-base font-medium hover:bg-surface hover:text-accent transition-colors border border-line min-h-[48px]"
              >
                <SparklesIcon size={16} className="text-accent" />
                <span>Explore Live Demo</span>
              </button>
            </m.div>

            {/* Trust Proof Badges */}
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 pt-3 text-xs text-ink-3">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckIcon size={14} className="text-income" /> Integer Paise Precision
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <LockIcon size={14} className="text-accent" /> Strict Tenant Isolation
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <RefreshCwIcon size={14} className="text-indigo-500" /> Offline Write Queue
              </span>
            </div>
          </div>

          {/* Hero Showcase Card: Live Dashboard Preview */}
          <m.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35, ease: EASING.standard }}
            className="mt-14 max-w-4xl mx-auto rounded-2xl bg-surface border border-line shadow-2 p-6 sm:p-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-line gap-4">
              <div>
                <span className="text-xs font-semibold text-accent uppercase tracking-wider block">
                  Live Dashboard Preview
                </span>
                <h3 className="font-display text-xl font-bold text-ink mt-0.5">
                  Monthly Financial Summary
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-income-tint text-income text-xs font-semibold border border-income/30">
                  <span className="w-2 h-2 rounded-full bg-income animate-pulse" />
                  Budget on Track (68%)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
              <div className="p-4 rounded-xl bg-surface-2 border border-line">
                <span className="text-xs text-ink-3 font-medium">Monthly Outflow</span>
                <p className="font-display text-2xl font-bold text-ink mt-1 tabular-nums">
                  ₹42,850.00
                </p>
                <span className="text-[11px] text-income font-medium flex items-center gap-1 mt-1">
                  <TrendingUpIcon size={12} /> Within ₹60,000 budget cap
                </span>
              </div>

              <div className="p-4 rounded-xl bg-surface-2 border border-line">
                <span className="text-xs text-ink-3 font-medium">Safe Daily Spending</span>
                <p className="font-display text-2xl font-bold text-accent mt-1 tabular-nums">
                  ₹1,225.00
                </p>
                <span className="text-[11px] text-ink-3 mt-1 block">
                  14 days remaining in month
                </span>
              </div>

              <div className="p-4 rounded-xl bg-surface-2 border border-line">
                <span className="text-xs text-ink-3 font-medium">Autopay Obligations</span>
                <p className="font-display text-2xl font-bold text-ink mt-1 tabular-nums">
                  ₹8,499.00
                </p>
                <span className="text-[11px] text-indigo-500 font-medium block mt-1">
                  4 active recurring plans
                </span>
              </div>
            </div>
          </m.div>
        </div>
      </section>

      {/* ====================================================================
          SIGNATURE FEATURE: Interactive Live Cashflow & Runway Simulator
          ==================================================================== */}
      <section id="simulator" className="py-20 sm:py-28 bg-surface-2/50 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-accent px-3 py-1 rounded-full bg-accent-tint border border-accent/20 inline-block mb-3">
              Interactive Tool
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Test-drive the financial engine right here.
            </h2>
            <p className="text-base text-ink-2 mt-3 leading-relaxed">
              Adjust your monthly numbers to test how PocketLog computes safe daily burn rates,
              savings ratios, and emergency runways with 100% exact integer arithmetic.
            </p>
          </div>

          <div className="max-w-5xl mx-auto rounded-3xl bg-surface border border-line shadow-2 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
              {/* Left Column: Interactive Sliders & Inputs */}
              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div>
                  <h3 className="font-display text-lg font-bold text-ink mb-1">
                    Your Monthly Financial Variables
                  </h3>
                  <p className="text-xs text-ink-3 mb-6">
                    Move sliders or edit figures to recalculate instant runway metrics.
                  </p>

                  <div className="space-y-5">
                    {/* Income Input */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
                        <label htmlFor="simIncome" className="text-ink">Monthly Net Income</label>
                        <span className="font-bold text-income tabular-nums">{formatCurrency(simIncome)}</span>
                      </div>
                      <input
                        id="simIncome"
                        type="range"
                        min="20000"
                        max="300000"
                        step="5000"
                        value={simIncome}
                        onChange={(e) => setSimIncome(Number(e.target.value))}
                        className="w-full accent-accent cursor-pointer"
                      />
                    </div>

                    {/* Monthly Budget Target */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
                        <label htmlFor="simBudget" className="text-ink">Target Spending Budget</label>
                        <span className="font-bold text-ink tabular-nums">{formatCurrency(simBudget)}</span>
                      </div>
                      <input
                        id="simBudget"
                        type="range"
                        min="10000"
                        max="200000"
                        step="2500"
                        value={simBudget}
                        onChange={(e) => setSimBudget(Number(e.target.value))}
                        className="w-full accent-accent cursor-pointer"
                      />
                    </div>

                    {/* Autopay / Subscriptions */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
                        <label htmlFor="simAutopay" className="text-ink">Fixed Autopay & Subscriptions</label>
                        <span className="font-bold text-indigo-500 tabular-nums">{formatCurrency(simAutopay)}</span>
                      </div>
                      <input
                        id="simAutopay"
                        type="range"
                        min="1000"
                        max="40000"
                        step="1000"
                        value={simAutopay}
                        onChange={(e) => setSimAutopay(Number(e.target.value))}
                        className="w-full accent-accent cursor-pointer"
                      />
                    </div>

                    {/* Current Liquid Savings */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
                        <label htmlFor="simSavings" className="text-ink">Current Liquid Emergency Fund</label>
                        <span className="font-bold text-accent tabular-nums">{formatCurrency(simSavings)}</span>
                      </div>
                      <input
                        id="simSavings"
                        type="range"
                        min="50000"
                        max="1000000"
                        step="10000"
                        value={simSavings}
                        onChange={(e) => setSimSavings(Number(e.target.value))}
                        className="w-full accent-accent cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-line text-xs text-ink-3 flex items-center justify-between">
                  <span>Integer precision:</span>
                  <span className="font-mono text-accent bg-accent-tint/50 px-2 py-0.5 rounded">
                    {simIncome * 100} paise in memory
                  </span>
                </div>
              </div>

              {/* Right Column: Live Calculated Results */}
              <div className="lg:col-span-6 p-6 sm:p-8 bg-surface-2/40 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="font-display text-lg font-bold text-ink">
                      Calculated Cashflow Health
                    </h3>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
                      Live Output
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Safe to Spend Today Card */}
                    <div className="p-4 rounded-xl bg-surface border border-line shadow-sm">
                      <span className="text-xs text-ink-3 font-medium block">Daily Safe Spend</span>
                      <p className="font-display text-2xl font-bold text-accent mt-1 tabular-nums">
                        {formatCurrency(simDailySafeSpend)}
                        <span className="text-xs text-ink-3 font-normal"> / day</span>
                      </p>
                      <p className="text-[11px] text-ink-3 mt-1">
                        After deducting fixed autopay commitments.
                      </p>
                    </div>

                    {/* Monthly Net Savings */}
                    <div className="p-4 rounded-xl bg-surface border border-line shadow-sm">
                      <span className="text-xs text-ink-3 font-medium block">Monthly Savings</span>
                      <p className={`font-display text-2xl font-bold mt-1 tabular-nums ${simNetSavings >= 0 ? 'text-income' : 'text-danger'}`}>
                        {formatCurrency(simNetSavings)}
                      </p>
                      <span className="text-[11px] font-semibold text-income inline-block mt-1">
                        {simSavingsRate}% savings rate
                      </span>
                    </div>

                    {/* Financial Runway */}
                    <div className="p-4 rounded-xl bg-surface border border-line shadow-sm sm:col-span-2">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs text-ink-3 font-medium">Projected Runway</span>
                        <span className="text-sm font-bold text-ink">{simRunwayMonths} Months</span>
                      </div>
                      <div className="w-full bg-line rounded-full h-2 overflow-hidden my-2">
                        <div
                          className="bg-accent h-2 rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(10, (Number(simRunwayMonths) / 12) * 100))}%`,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-ink-3">
                        Duration your liquid reserves sustain your standard monthly spending with zero income.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-line flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleLaunchDemo}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent/90 transition-all shadow-1"
                  >
                    <SparklesIcon size={16} />
                    <span>Open in Demo Mode</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Core Features Bento Grid (WEB-3)
          ==================================================================== */}
      <section id="features" className="py-20 sm:py-28 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-accent px-3 py-1 rounded-full bg-accent-tint border border-accent/20 inline-block mb-3">
              Core Capabilities
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Built for speed, accuracy, and absolute privacy.
            </h2>
            <p className="text-base text-ink-2 mt-3">
              Every detail engineered from scratch with integer math, offline resilience, and zero third-party telemetry.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {/* Feature 1: Integer Paise Exactness */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent-tint text-accent flex items-center justify-center">
                  <ZapIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Integer Paise Exactness
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Money is stored and calculated in whole integer paise. Eliminates binary floating-point drift,
                  ensuring <code className="text-xs font-mono bg-surface-2 px-1 py-0.5 rounded text-accent">0.1 + 0.2 = 0.3</code> precision across all balance sheets and reports.
                </p>
              </div>
              <span className="text-xs font-semibold text-accent flex items-center gap-1">
                Zero rounding errors <ArrowRightIcon size={12} />
              </span>
            </div>

            {/* Feature 2: Offline-First IndexedDB */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-income-tint text-income flex items-center justify-center">
                  <RefreshCwIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Offline-First IndexedDB
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Log expenses on airplanes or spotty mobile connections. Mutations queue locally in IndexedDB
                  and sync automatically with exponential backoff when connection resumes.
                </p>
              </div>
              <span className="text-xs font-semibold text-income flex items-center gap-1">
                Persistent local queue <ArrowRightIcon size={12} />
              </span>
            </div>

            {/* Feature 3: Clamped Autopay Engine */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center">
                  <CalendarDaysIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Clamped Autopay Engine
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Recurring bills clamp safely to calendar month boundaries (28, 29, 30, or 31 days) including
                  leap years and Last Day execution, with idempotency keys preventing duplicates.
                </p>
              </div>
              <span className="text-xs font-semibold text-indigo-500 flex items-center gap-1">
                Leap year safe <ArrowRightIcon size={12} />
              </span>
            </div>

            {/* Feature 4: Statistical Anomaly Alerts */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-warning flex items-center justify-center">
                  <PieChartIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Statistical Anomaly Alerts
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Unusual transactions are flagged using local standard deviation and 2-sigma thresholds without
                  transmitting your transaction history to third-party AI models.
                </p>
              </div>
              <span className="text-xs font-semibold text-warning flex items-center gap-1">
                Local 2-sigma math <ArrowRightIcon size={12} />
              </span>
            </div>

            {/* Feature 5: Zero Vendor Lock-in */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-accent flex items-center justify-center">
                  <DownloadIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Zero Vendor Lock-in
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Full bi-directional portability. Export your entire history to RFC 4180 CSV or structured JSON
                  with SHA-256 integrity checksums whenever you choose.
                </p>
              </div>
              <span className="text-xs font-semibold text-accent flex items-center gap-1">
                RFC 4180 CSV export <ArrowRightIcon size={12} />
              </span>
            </div>

            {/* Feature 6: 1-Click Account Obliteration */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 hover:shadow-2 transition-all flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-danger-tint text-danger flex items-center justify-center">
                  <LockIcon size={20} />
                </div>
                <h3 className="font-display text-lg font-bold text-ink">
                  1-Click Account Obliteration
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Permanently purge your account, database records, and local offline queue with a single click.
                  No retained shadow copies or delayed deletion queues.
                </p>
              </div>
              <span className="text-xs font-semibold text-danger flex items-center gap-1">
                Immediate hard purge <ArrowRightIcon size={12} />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          COMPARISON MATRIX: PocketLog vs Traditional Aggregators
          ==================================================================== */}
      <section id="comparison" className="py-20 sm:py-28 bg-surface-2/40 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-accent px-3 py-1 rounded-full bg-accent-tint border border-accent/20 inline-block mb-3">
              Clear Comparison
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Why data sovereignty matters.
            </h2>
            <p className="text-base text-ink-2 mt-3">
              Compare our privacy architecture against mainstream commercial spending trackers.
            </p>
          </div>

          <div className="max-w-4xl mx-auto rounded-2xl bg-surface border border-line shadow-2 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-2/70 text-xs font-semibold text-ink-2">
                    <th className="py-4 px-5">Architectural Dimension</th>
                    <th className="py-4 px-5 text-accent font-bold">PocketLog</th>
                    <th className="py-4 px-5">Bank Aggregator Apps</th>
                    <th className="py-4 px-5">Cloud Spreadsheets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink-2">
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">Requires Bank / NetBanking Login</td>
                    <td className="py-3.5 px-5 text-income font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> Never
                    </td>
                    <td className="py-3.5 px-5 text-danger font-medium">Mandatory</td>
                    <td className="py-3.5 px-5">Never</td>
                  </tr>
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">Scrapes Personal SMS Messages</td>
                    <td className="py-3.5 px-5 text-income font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> Never
                    </td>
                    <td className="py-3.5 px-5 text-danger font-medium">Frequent</td>
                    <td className="py-3.5 px-5">Never</td>
                  </tr>
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">100% Offline Operational Capability</td>
                    <td className="py-3.5 px-5 text-income font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> Full IndexedDB
                    </td>
                    <td className="py-3.5 px-5 text-danger font-medium">Fails without network</td>
                    <td className="py-3.5 px-5">Partial cache</td>
                  </tr>
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">Financial Arithmetic Engine</td>
                    <td className="py-3.5 px-5 text-accent font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> Exact Integer Paise
                    </td>
                    <td className="py-3.5 px-5">Floating-Point</td>
                    <td className="py-3.5 px-5">Floating-Point</td>
                  </tr>
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">Third-Party Ad & Net Worth Trackers</td>
                    <td className="py-3.5 px-5 text-income font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> Zero Telemetry
                    </td>
                    <td className="py-3.5 px-5 text-danger font-medium">Aggressive profiling</td>
                    <td className="py-3.5 px-5">Platform telemetry</td>
                  </tr>
                  <tr className="hover:bg-surface-2/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-ink">Instant Permanent Account Deletion</td>
                    <td className="py-3.5 px-5 text-income font-semibold flex items-center gap-1.5">
                      <CheckIcon size={15} /> 1-Click Obliteration
                    </td>
                    <td className="py-3.5 px-5 text-danger font-medium">30-90 day delay</td>
                    <td className="py-3.5 px-5">Manual trash purge</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Privacy & Security Manifesto (WEB-3)
          ==================================================================== */}
      <section id="privacy" className="py-20 sm:py-28 border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center gap-6">
          <div className="w-12 h-12 rounded-2xl bg-accent-tint text-accent flex items-center justify-center">
            <ShieldIcon size={26} />
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
            Our Privacy Stance: You are the owner, not the product.
          </h2>
          <p className="text-base sm:text-lg text-ink-2 leading-relaxed text-left sm:text-center">
            Most finance apps monetize by harvesting your transaction history, aggregating your net worth,
            or marketing credit cards to you. PocketLog is designed to be the exact opposite: an owned
            personal tool with strict zero-knowledge architecture.
          </p>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 text-left pt-6">
            <div className="p-4 rounded-xl bg-surface-2 border border-line flex items-start gap-3">
              <CheckIcon size={18} className="text-income shrink-0 mt-0.5" />
              <p className="text-sm text-ink">No bank credential requests, account aggregators, or read SMS permissions.</p>
            </div>
            <div className="p-4 rounded-xl bg-surface-2 border border-line flex items-start gap-3">
              <CheckIcon size={18} className="text-income shrink-0 mt-0.5" />
              <p className="text-sm text-ink">Strict tenant isolation backed by PostgreSQL user-scoped row queries.</p>
            </div>
            <div className="p-4 rounded-xl bg-surface-2 border border-line flex items-start gap-3">
              <CheckIcon size={18} className="text-income shrink-0 mt-0.5" />
              <p className="text-sm text-ink">Zero advertising cookies, tracking beacons, or telemetry SDKs.</p>
            </div>
            <div className="p-4 rounded-xl bg-surface-2 border border-line flex items-start gap-3">
              <CheckIcon size={18} className="text-income shrink-0 mt-0.5" />
              <p className="text-sm text-ink">Aligned with India DPDP Act 2023: explicit purpose and right to erasure.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Architecture & System Topology Section
          ==================================================================== */}
      <section id="architecture" className="py-20 sm:py-28 bg-surface-2/40 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-accent px-3 py-1 rounded-full bg-accent-tint border border-accent/20 inline-block mb-3">
              Engineered Architecture
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Enterprise-grade monorepo topology.
            </h2>
            <p className="text-base text-ink-2 mt-3">
              Decoupled client-side UI, shared pure calculations, and robust API scheduler.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* Tier 1: Client */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 space-y-3">
              <span className="text-xs font-mono font-semibold text-accent bg-accent-tint px-2.5 py-1 rounded-full inline-block">
                Tier 1: Client
              </span>
              <h3 className="font-display text-lg font-bold text-ink">
                React 19 + IndexedDB
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                Single-page application featuring optimistic state transitions, local cache eviction, and an offline IndexedDB sync queue.
              </p>
            </div>

            {/* Tier 2: Shared Engine */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 space-y-3">
              <span className="text-xs font-mono font-semibold text-income bg-income-tint px-2.5 py-1 rounded-full inline-block">
                Tier 2: Shared Math
              </span>
              <h3 className="font-display text-lg font-bold text-ink">
                Paise Arithmetic & Zod
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                Pure business logic package enforcing whole-number paise validation, moving average runway calculations, and leap-year autopay rules.
              </p>
            </div>

            {/* Tier 3: Backend */}
            <div className="p-6 rounded-2xl bg-surface border border-line shadow-1 space-y-3">
              <span className="text-xs font-mono font-semibold text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-full inline-block">
                Tier 3: Backend
              </span>
              <h3 className="font-display text-lg font-bold text-ink">
                Express 5 + PostgreSQL
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                Isolated row-level tenant queries, token bucket rate-limiting, and pg-boss background worker executing recurring subscription plans.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Interactive FAQ Accordion Section
          ==================================================================== */}
      <section id="faq" className="py-20 sm:py-28 border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-accent px-3 py-1 rounded-full bg-accent-tint border border-accent/20 inline-block mb-3">
              Got Questions?
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-base text-ink-2 mt-3">
              Everything you need to know about PocketLog's offline mechanics and security model.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl border border-line bg-surface overflow-hidden transition-all duration-200"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-ink hover:text-accent transition-colors"
                  >
                    <span className="text-base">{faq.q}</span>
                    <ChevronDownIcon
                      size={18}
                      className={`shrink-0 text-ink-3 transition-transform duration-200 ${isOpen ? 'rotate-180 text-accent' : ''}`}
                    />
                  </button>
                  <AnimatePresence>
                    {isOpen && (
                      <m.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASING.standard }}
                      >
                        <div className="px-5 pb-5 text-sm text-ink-2 leading-relaxed border-t border-line/50 pt-3">
                          {faq.a}
                        </div>
                      </m.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          Final Call to Action Banner
          ==================================================================== */}
      <section className="py-16 sm:py-24 bg-gradient-to-b from-surface to-accent-tint/30 border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center gap-6">
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-ink tracking-tight">
            Start tracking with clarity today.
          </h2>
          <p className="text-base sm:text-lg text-ink-2 max-w-xl">
            Free, fast, and private. Takes less than 30 seconds to get started with zero vendor lock-in.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-2">
            <button
              id="bottomCtaBtn"
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl bg-accent text-white text-base font-semibold hover:bg-accent/90 transition-all shadow-2 hover:shadow-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[48px]"
            >
              <span>Launch PocketLog</span>
              <ArrowRightIcon size={18} />
            </button>
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-surface-2 text-ink text-base font-medium hover:bg-surface border border-line transition-all min-h-[48px]"
            >
              <SparklesIcon size={16} className="text-accent" />
              <span>Explore Demo Session</span>
            </button>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Website Footer
          ==================================================================== */}
      <footer className="py-12 bg-surface text-xs text-ink-3 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="icon" size="sm" alt="" className="h-6 w-6" />
            <span className="font-display font-semibold text-ink text-sm">PocketLog</span>
            <span>•</span>
            <span>Licensed under MIT License</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-medium text-ink-2">
            <a href="/terms" onClick={onNavigateLegal('/terms')} className="hover:text-ink transition-colors">
              Terms of Use
            </a>
            <a href="/privacy" onClick={onNavigateLegal('/privacy')} className="hover:text-ink transition-colors">
              Privacy Policy
            </a>
            <a href="/help" onClick={onNavigateLegal('/help')} className="hover:text-ink transition-colors">
              Help & FAQ
            </a>
            <a href="/about" onClick={onNavigateLegal('/help')} className="hover:text-ink transition-colors">
              About
            </a>
            <a href="/accessibility" onClick={onNavigateLegal('/help')} className="hover:text-ink transition-colors">
              Accessibility
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
