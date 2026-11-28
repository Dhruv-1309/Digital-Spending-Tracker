import React, { useState, useEffect, useMemo, useContext, useCallback, useRef } from 'react';
import { m, AnimatePresence } from 'motion/react';
import type { NavTab } from '../../types';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { useTheme } from '../../hooks/useTheme';
import { TrackerContext } from '../../context/trackerContextDef';
import { toUserFriendlyError } from '../../lib/errorMessages';
import { validatePassword } from '../../lib/validation';
import { navigateTo, getTabFromRoute, isLoginRoute, isSafeRelativeRedirect, isValidNavTab } from '../../lib/routes';
import { DURATION, EASING, useReducedMotion } from '../../ui/motion';
import { getLastAuthMethod, getSessionExpiredNotice } from '../../services/session';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/TextInput';
import { BrandLogo } from '../common/BrandLogo';
import {
  GoogleIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ArrowRightIcon,
  ShieldIcon,
  CheckIcon,
  SunIcon,
  MoonIcon,
} from '../icons';
import { TurnstileWidget } from './TurnstileWidget';

const REDIRECT_TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  transactions: 'Transactions',
  autopay: 'Autopay',
  analytics: 'Analytics',
  'add-transaction': 'New Transaction',
};

const LEDGER_PILLARS = [
  {
    title: 'Zero account aggregators',
    detail: 'No bank logins or SMS scraping',
  },
  {
    title: 'Exact integer-paise math',
    detail: 'Zero floating-point drift across ledgers',
  },
  {
    title: 'Offline-first sync queue',
    detail: 'Client-side encrypted backup & local speed',
  },
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isCredentialMismatchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string })?.code ?? '';
  return (
    msg.includes('Incorrect email or password') ||
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  );
}

function isAlreadyRegisteredError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string })?.code ?? '';
  return msg.includes('already registered') || code === 'auth/email-already-in-use';
}

/**
 * AuthModal (Auth Screen)
 *
 * Balanced 50/50 split layout with deep forest-charcoal brand panel + compact 2-row INR ledger preview,
 * neutral-bordered "Continue with Google", unified email + progressive password step,
 * and a quiet legal footer.
 */
export function AuthModal({ turnstileSiteKey: propSiteKey }: { turnstileSiteKey?: string } = {}) {
  const turnstileSiteKey =
    propSiteKey ??
    ((typeof import.meta !== 'undefined' && import.meta.env?.VITE_TURNSTILE_SITE_KEY) || '');

  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    enterDemoMode,
    pending2FAEmail,
    complete2FAVerification,
    cancel2FAVerification,
    sessionExpiredNotice: contextSessionExpiredNotice,
    clearSessionExpiredNotice,
  } = useAuth();
  const [totpCode, setTotpCode] = useState('');
  const [totpLoading, setTotpLoading] = useState(false);
  const { showToast } = useToast();
  const { resolvedTheme, toggleTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [lastAuthMethod] = useState(() => getLastAuthMethod());
  const effectiveSessionExpiredNotice = useMemo(
    () => contextSessionExpiredNotice ?? getSessionExpiredNotice(),
    [contextSessionExpiredNotice],
  );

  const [showPasswordStep, setShowPasswordStep] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);

  // Inline Password Reset state (fixed controlled state instead of `resetEmail || email`)
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'error' | 'success';
  } | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const resetInputRef = useRef<HTMLInputElement>(null);

  const passwordValidation = useMemo(() => validatePassword(password), [password]);
  const passwordLength = password.length;
  const strengthScore = passwordLength === 0 ? 0 : passwordValidation.score;

  const triggerError = (msg: string) => {
    setStatusMessage({ text: msg, type: 'error' });
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  };

  const triggerSuccess = (msg: string) => {
    setStatusMessage({ text: msg, type: 'success' });
  };

  const clearErrors = () => {
    if (statusMessage?.type === 'error') {
      setStatusMessage(null);
    }
  };

  useEffect(() => {
    if (showPasswordStep) {
      const frame = requestAnimationFrame(() => {
        passwordInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [showPasswordStep]);

  useEffect(() => {
    if (isResetOpen) {
      const frame = requestAnimationFrame(() => {
        resetInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [isResetOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (sessionStorage.getItem('mt_auto_demo') === 'true') {
        sessionStorage.removeItem('mt_auto_demo');
        enterDemoMode?.();
      }
    } catch {
      // ignore
    }
  }, [enterDemoMode]);

  const trackerContext = useContext(TrackerContext);
  const setCurrentTab = trackerContext?.setCurrentTab;

  const getIntendedRedirectTab = useCallback((): NavTab | null => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = sessionStorage.getItem('post_login_redirect');
      if (stored && isValidNavTab(stored)) {
        return stored;
      }
    } catch {
      // ignore session error
    }
    return getTabFromRoute(window.location.pathname, window.location.hash, window.location.search);
  }, []);

  const intendedTab = useMemo(() => getIntendedRedirectTab(), [getIntendedRedirectTab]);

  const restoreIntendedRoute = useCallback(() => {
    if (typeof window === 'undefined') return;
    const targetTab = getIntendedRedirectTab();
    const searchParams = new URLSearchParams(window.location.search);
    const rawRedirect = searchParams.get('redirect');
    const onLoginUrl = isLoginRoute(window.location.pathname, window.location.hash);
    try {
      sessionStorage.removeItem('post_login_redirect');
    } catch {
      // ignore
    }
    if (targetTab && targetTab !== 'dashboard') {
      if (setCurrentTab) {
        setCurrentTab(targetTab);
      }
      navigateTo(`/${targetTab}`, { replace: true });
    } else if (rawRedirect && isSafeRelativeRedirect(rawRedirect)) {
      const normalized = rawRedirect.startsWith('/') ? rawRedirect : `/${rawRedirect}`;
      const cleanNormalized = normalized.replace(/\/+$/, '') || '/';
      const dest =
        cleanNormalized === '/dashboard' ||
        cleanNormalized === '/login' ||
        cleanNormalized === '/signin'
          ? '/'
          : normalized;
      navigateTo(dest, { replace: true });
    } else if (onLoginUrl || window.location.search.includes('redirect')) {
      navigateTo('/', { replace: true });
    }
  }, [getIntendedRedirectTab, setCurrentTab]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setEmailError('Enter your email address.');
      triggerError('Please enter your email address.');
      return;
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setEmailError('Enter a valid email address.');
      triggerError('Please enter a valid email address.');
      return;
    }

    // Step 1 -> Step 2: reveal password input when user clicks Continue
    if (!showPasswordStep) {
      setEmailError(undefined);
      setStatusMessage(null);
      setShowPasswordStep(true);
      return;
    }

    if (!password) {
      setPasswordError('Enter your password.');
      triggerError('Please enter both email and password');
      return;
    }

    try {
      setStatusMessage(null);
      setEmailError(undefined);
      setPasswordError(undefined);
      setLoading(true);

      // Unified email flow: attempt existing-account sign-in first so returning users are
      // never gated by new-account Turnstile/complexity rules, and fall through cleanly to
      // account creation only when no existing credential matches.
      try {
        await signInWithEmail(cleanEmail, password);
        restoreIntendedRoute();
        return;
      } catch (signInErr: unknown) {
        if (!isCredentialMismatchError(signInErr)) {
          throw signInErr;
        }
      }

      if (!passwordValidation.isValid) {
        setPasswordError(passwordValidation.error || 'Password does not meet requirements.');
        triggerError(passwordValidation.error || 'Password does not meet requirements');
        return;
      }

      if (turnstileSiteKey && !turnstileToken) {
        triggerError('Please complete the security verification challenge to create an account.');
        return;
      }

      try {
        if (turnstileToken) {
          await signUpWithEmail(cleanEmail, password, turnstileToken);
        } else {
          await signUpWithEmail(cleanEmail, password);
        }
      } catch (signUpErr: unknown) {
        if (isAlreadyRegisteredError(signUpErr)) {
          throw new Error('Incorrect email or password. Please double-check and try again.');
        }
        throw signUpErr;
      }

      showToast(
        'Account created! A verification link has been sent to your email.',
        'success',
        5000,
      );
      restoreIntendedRoute();
    } catch (err: unknown) {
      triggerError(
        toUserFriendlyError(
          err,
          'Unable to continue with email. Please check your details and try again.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTotpChallengeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpCode.trim() || !complete2FAVerification) return;
    try {
      setStatusMessage(null);
      setTotpLoading(true);
      await complete2FAVerification(totpCode.trim());
      setTotpCode('');
      restoreIntendedRoute();
    } catch (err: unknown) {
      triggerError(
        toUserFriendlyError(err, 'Invalid verification code. Please try again.'),
      );
    } finally {
      setTotpLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setStatusMessage(null);
      setEmailError(undefined);
      setPasswordError(undefined);
      setGoogleLoading(true);
      await signInWithGoogle();
      restoreIntendedRoute();
    } catch (err: unknown) {
      triggerError(
        toUserFriendlyError(
          err,
          'Google sign-in was unsuccessful. Please try again or continue with email.',
        ),
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleOpenReset = () => {
    setIsResetOpen((prev) => {
      const next = !prev;
      if (next && !resetEmail) {
        setResetEmail(email.trim());
      }
      return next;
    });
  };

  const handleForgotPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = resetEmail.trim();
    if (!cleanEmail) {
      showToast('Please enter your email address for password reset', 'error');
      triggerError('Please enter your email address for password reset');
      return;
    }

    try {
      setStatusMessage(null);
      setResetLoading(true);
      await sendPasswordReset(cleanEmail);
      showToast('Password reset email sent! Check your inbox.', 'success');
      triggerSuccess('Password reset email sent! Check your inbox.');
      setIsResetOpen(false);
    } catch (err: unknown) {
      const msg = toUserFriendlyError(
        err,
        'Unable to send password reset email. Please try again.',
      );
      showToast(msg, 'error');
      triggerError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (isResetOpen) {
        setIsResetOpen(false);
      } else if (showPasswordStep) {
        setShowPasswordStep(false);
        setTurnstileToken(null);
        setPasswordError(undefined);
      }
    }
  };

  const isBusy = loading || googleLoading;
  const activeStrengthColor = passwordValidation.isBlacklisted
    ? 'bg-danger'
    : strengthScore >= 4
    ? 'bg-income'
    : strengthScore >= 3
    ? 'bg-accent'
    : strengthScore >= 2
    ? 'bg-warning'
    : 'bg-danger';

  const submitLabel = 'Continue';

  return (
    <div
      id="authModal"
      aria-label="Account authentication"
      onKeyDown={handleFormKeyDown}
      className="min-h-screen w-full bg-bg text-ink flex flex-col justify-between px-4 py-4 sm:px-6 sm:py-6 transition-colors duration-base"
    >
      {/* Balanced 50/50 Split Auth Card */}
      <m.main
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : DURATION.slow, ease: EASING.out }}
        className="w-full max-w-[960px] mx-auto my-auto bg-surface rounded-card border border-line shadow-2 overflow-hidden flex flex-col md:flex-row shrink-0"
      >
        {/* Left Panel (50%): Deep Forest-Charcoal Brand Surface + 3 Pillars */}
        <div
          id="authBrandPanel"
          className="w-full md:w-1/2 p-6 sm:p-8 md:p-10 flex flex-col justify-between shrink-0 border-b md:border-b-0 md:border-r border-[var(--auth-brand-border)] bg-[var(--auth-brand-bg)] text-[var(--auth-brand-ink)]"
        >
          {/* Top Brand Lockup & Vision Statement */}
          <div>
            <div className="flex items-center gap-3">
              <BrandLogo variant="icon" surface="dark" size="lg" alt="" className="shadow-1" />
              <div>
                <span className="font-display text-lg sm:text-xl font-semibold block text-[var(--auth-brand-ink)] leading-tight tracking-tight">
                  PocketLog
                </span>
                <span className="text-xs font-medium text-[var(--auth-brand-ink-muted)] block">
                  Track daily. Spend clearly.
                </span>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 md:mt-7">
              <h1 className="font-display text-xl sm:text-2xl md:text-[26px] font-semibold text-[var(--auth-brand-ink)] leading-[1.2] tracking-[-0.025em] [text-wrap:balance]">
                No trackers, no bank logins.
              </h1>
              <p className="text-sm text-[var(--auth-brand-ink-muted)] mt-2 hidden md:block leading-relaxed max-w-[38ch] [text-wrap:balance]">
                Privacy-first personal finance tracking that stays under your control.
              </p>

              {/* Mobile Compact Assurances */}
              <div className="flex md:hidden flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-[var(--auth-brand-ink-muted)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckIcon size={13} className="text-[var(--auth-brand-icon)] shrink-0" aria-hidden="true" />
                  Zero trackers
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <LockIcon size={12} className="text-[var(--auth-brand-icon)] shrink-0" aria-hidden="true" />
                  On-device privacy
                </span>
              </div>
            </div>
          </div>

          {/* Bottom 3 Privacy / Paise / Offline Feature Rows (Desktop & Tablet) */}
          <div className="hidden md:block mt-8">
            <ul className="divide-y divide-[var(--auth-brand-border)] border-t border-[var(--auth-brand-border)]">
              {LEDGER_PILLARS.map((item) => (
                <li key={item.title} className="py-2.5 flex items-start gap-2.5">
                  <CheckIcon
                    size={15}
                    className="text-[var(--auth-brand-icon)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="text-[13px] font-semibold text-[var(--auth-brand-ink)] block leading-snug">
                      {item.title}
                    </span>
                    <span className="text-xs text-[var(--auth-brand-ink-muted)] block leading-snug mt-0.5">
                      {item.detail}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Panel (50%): Crisp White Surface with Corner Theme Switcher & Centered Form */}
        <div className="relative w-full md:w-1/2 p-6 sm:p-8 md:p-10 bg-surface flex flex-col justify-center">
          {/* Top-Right Theme Switcher aligned with card padding */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="absolute top-5 right-5 sm:top-7 sm:right-7 md:top-10 md:right-10 min-h-[44px] min-w-[44px] rounded-btn bg-surface border border-line text-ink-2 hover:text-ink hover:border-line-strong shadow-1 flex items-center justify-center transition-[color,border-color,background-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <SunIcon size={17} className="text-warning" aria-hidden="true" />
            ) : (
              <MoonIcon size={17} className="text-ink-2" aria-hidden="true" />
            )}
          </button>

          <div className="w-full max-w-[360px] mx-auto">
            {/* Form Brand Header (prominent above Login, Sign Up, and 2FA forms; hidden on desktop where left hero panel owns lockup) */}
            <div className="hidden md:flex lg:hidden flex-col items-start gap-1 pr-14 mb-5 pb-3.5 border-b border-line">
              <BrandLogo variant="full" surface="auto" size="md" alt="PocketLog" className="h-7 w-auto" />
              <span className="text-xs font-medium text-ink-3">
                Track daily. Spend clearly.
              </span>
            </div>

            {/* Header */}
            <div className="mb-5">
              <h2
                id="authHeading"
                className="font-display text-xl sm:text-2xl font-semibold text-ink mb-1 tracking-[-0.02em]"
              >
                Open your ledger
              </h2>
              <p className="text-sm text-ink-2">
                Continue privately with Google or email.
              </p>
            </div>

            {/* 15-day session expiration notice */}
            {effectiveSessionExpiredNotice && (
              <div
                data-testid="session-expired-notice"
                role="status"
                className="mb-4 px-3.5 py-2.5 rounded-btn bg-warning-tint border border-warning/40 flex items-center gap-2.5 text-xs text-ink"
              >
                <AlertCircleIcon size={15} className="text-warning shrink-0" aria-hidden="true" />
                <span className="font-medium">{effectiveSessionExpiredNotice}</span>
              </div>
            )}

            {/* Deep link redirect notice (AUTH-12) */}
            {intendedTab && intendedTab !== 'dashboard' && (
              <div
                data-testid="auth-redirect-notice"
                role="status"
                className="mb-4 px-3.5 py-2.5 rounded-btn bg-[var(--auth-accent-tint)] border border-[var(--auth-accent)] flex items-center gap-2.5 text-xs text-ink"
              >
                <ShieldIcon size={15} className="text-[var(--auth-accent)] shrink-0" aria-hidden="true" />
                <span>
                  Please continue to access <strong>{REDIRECT_TAB_LABELS[intendedTab] ?? 'Dashboard'}</strong>.
                </span>
              </div>
            )}

            {/* Status Alert with Shake & Smooth Transitions */}
            <AnimatePresence>
              {statusMessage && (
                <m.div
                  id="authError"
                  role={statusMessage.type === 'error' ? 'alert' : 'status'}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: prefersReducedMotion ? 0.12 : DURATION.base, ease: EASING.out }}
                  className={`px-3.5 py-3 rounded-btn text-xs sm:text-sm mb-4 border flex items-center gap-2.5 ${
                    statusMessage.type === 'error'
                      ? 'bg-danger-tint text-danger border-danger'
                      : 'bg-income-tint text-income border-income'
                  } ${isShaking ? 'animate-shake' : ''}`}
                >
                  <div className="shrink-0">
                    {statusMessage.type === 'error' ? (
                      <AlertCircleIcon size={17} aria-hidden="true" />
                    ) : (
                      <CheckCircleIcon size={17} aria-hidden="true" />
                    )}
                  </div>
                  <span id="authErrorMessage" className="font-medium">
                    {statusMessage.text}
                  </span>
                </m.div>
              )}
            </AnimatePresence>

            {pending2FAEmail ? (
              <form id="twoFactorChallengeForm" onSubmit={handleTotpChallengeSubmit} className="space-y-4">
                <div className="p-3.5 rounded-btn bg-[var(--auth-accent-tint)] border border-[var(--auth-accent)] text-xs text-ink space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <ShieldIcon size={15} className="text-[var(--auth-accent)] shrink-0" aria-hidden="true" />
                    <span>Two-Factor Verification Required</span>
                  </p>
                  <p className="text-ink-2">
                    Enter the 6-digit authenticator code or a single-use recovery code for{' '}
                    <strong>{pending2FAEmail}</strong>.
                  </p>
                </div>

                <TextInput
                  id="auth2FACode"
                  label="Authenticator or Recovery Code"
                  type="text"
                  autoComplete="one-time-code"
                  placeholder="123456 or A1B2-C3D4"
                  value={totpCode}
                  onChange={(e) => {
                    setTotpCode(e.target.value);
                    clearErrors();
                  }}
                  leftAddon={<ShieldIcon size={16} aria-hidden="true" />}
                  autoFocus
                />

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      setTotpCode('');
                      setStatusMessage(null);
                      void cancel2FAVerification?.();
                    }}
                    className="flex-1 justify-center text-sm"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={totpLoading}
                    disabled={totpLoading || !totpCode.trim()}
                    className="auth-btn-primary flex-1 justify-center text-sm font-semibold"
                  >
                    Verify &amp; Sign In
                  </Button>
                </div>
              </form>
            ) : (
            <>
            {/* Clean Neutral-Bordered "Continue with Google" Button */}
            <div className="relative">
              {lastAuthMethod === 'google' && (
                <Badge
                  variant="accent"
                  data-testid="last-used-badge"
                  className="pointer-events-none select-none absolute -top-2.5 right-3 z-10 border border-[var(--auth-accent)]/30 ring-2 ring-surface text-[11px] font-medium leading-none px-2 py-1 shadow-1"
                >
                  Last used
                </Badge>
              )}
              <Button
                type="button"
                id="googleSignInBtn"
                variant="secondary"
                size="lg"
                loading={googleLoading}
                disabled={isBusy}
                onClick={() => {
                  clearSessionExpiredNotice?.();
                  void handleGoogleSignIn();
                }}
                className="w-full justify-center gap-2.5 text-sm font-medium border-line-strong"
                icon={<GoogleIcon size={18} id="googleIcon" aria-hidden="true" />}
              >
                <span id="googleSignInText">Continue with Google</span>
              </Button>
            </div>

            {/* Divider */}
            <div className="relative flex py-4 items-center">
              <div className="flex-grow border-t border-line" />
              <span className="shrink-0 mx-3 text-xs text-ink-3 font-medium">
                or
              </span>
              <div className="flex-grow border-t border-line" />
            </div>

            {/* Inline Email Input + Primary "Continue" Button */}
            <form id="authForm" onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
              <TextInput
                id="authEmail"
                label="Email"
                labelAction={
                  lastAuthMethod === 'password' ? (
                    <Badge
                      variant="accent"
                      data-testid="last-used-badge"
                      className="pointer-events-none select-none border border-[var(--auth-accent)]/30 text-[11px] font-medium leading-none px-2 py-1"
                    >
                      Last used
                    </Badge>
                  ) : undefined
                }
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError(undefined);
                  clearErrors();
                  clearSessionExpiredNotice?.();
                }}
                placeholder="name@example.com"
                aria-required="true"
                leftAddon={<MailIcon size={16} aria-hidden="true" />}
                error={emailError}
              />

              {/* Progressive Password Step */}
              <AnimatePresence>
                {showPasswordStep && (
                  <m.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: prefersReducedMotion ? 0.12 : DURATION.base, ease: EASING.out }}
                    className="space-y-3.5"
                  >
                    <TextInput
                      ref={passwordInputRef}
                      id="authPassword"
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setPasswordError(undefined);
                        clearErrors();
                      }}
                      placeholder="••••••••"
                      aria-required="true"
                      leftAddon={<LockIcon size={16} aria-hidden="true" />}
                      rightAddon={
                        <button
                          type="button"
                          id="togglePassword"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="text-ink-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-chip transition-[color,transform] duration-fast active:scale-95 touch-manipulation min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOffIcon size={17} id="eyeIcon" aria-hidden="true" />
                          ) : (
                            <EyeIcon size={17} id="eyeIcon" aria-hidden="true" />
                          )}
                        </button>
                      }
                      error={passwordError}
                    />

                    {/* Password Strength Indicator */}
                    {passwordLength > 0 && (
                      <div className="p-3 rounded-btn bg-surface-2 border border-line text-xs space-y-2">
                        <div className="flex items-center justify-between text-xs text-ink-2 font-medium">
                          <span>Password strength</span>
                          <span
                            id="passwordStrengthLabel"
                            className={
                              passwordValidation.isBlacklisted
                                ? 'text-danger font-semibold'
                                : strengthScore >= 4
                                ? 'text-[var(--auth-link)] font-semibold'
                                : strengthScore >= 3
                                ? 'text-accent font-semibold'
                                : strengthScore >= 2
                                ? 'text-warning font-semibold'
                                : 'text-danger font-semibold'
                            }
                          >
                            {passwordValidation.isBlacklisted
                              ? 'Common / Insecure'
                              : passwordValidation.strengthLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 h-1.5">
                          {[1, 2, 3, 4].map((step) => {
                            const isFilled =
                              step === 1
                                ? strengthScore >= 1
                                : strengthScore >= step && !passwordValidation.isBlacklisted;
                            return (
                              <div
                                key={step}
                                className={`rounded-full transition-[background-color] duration-base ease-out ${
                                  isFilled ? activeStrengthColor : 'bg-line'
                                }`}
                              />
                            );
                          })}
                        </div>
                        {passwordValidation.isBlacklisted ? (
                          <p id="passwordBlacklistWarning" className="text-xs text-danger font-medium flex items-center gap-1.5">
                            <AlertTriangleIcon size={13} className="shrink-0" aria-hidden="true" />
                            <span>This password is too common and easily guessed.</span>
                          </p>
                        ) : !passwordValidation.isValid ? (
                          <p id="passwordRequirementHint" className="text-xs text-ink-2">
                            {passwordValidation.error}
                          </p>
                        ) : (
                          <p className="text-xs text-[var(--auth-link)] font-medium flex items-center gap-1.5">
                            <CheckIcon size={13} className="shrink-0" aria-hidden="true" />
                            <span>Satisfies character length &amp; complexity</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Forgot Password Toggle */}
                    <div className="flex items-center justify-end -mt-1">
                      <button
                        type="button"
                        id="forgotPasswordBtn"
                        onClick={handleOpenReset}
                        className="min-h-[44px] inline-flex items-center text-xs text-[var(--auth-accent)] hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-focus-ring)] rounded-chip px-1.5 -mr-1.5 transition-colors duration-fast whitespace-nowrap cursor-pointer"
                      >
                        {isResetOpen ? 'Close password reset' : 'Forgot password?'}
                      </button>
                    </div>

                    {/* Cloudflare Turnstile Bot Protection (SEC-19) */}
                    <TurnstileWidget
                      siteKey={turnstileSiteKey}
                      theme={resolvedTheme}
                      onSuccess={(token) => {
                        setTurnstileToken(token);
                        setStatusMessage(null);
                      }}
                      onError={() => {
                        setTurnstileToken(null);
                      }}
                      onExpire={() => {
                        setTurnstileToken(null);
                      }}
                    />
                  </m.div>
                )}
              </AnimatePresence>

              {/* Primary Continue / Submit Button */}
              <Button
                type="submit"
                id="signInBtn"
                variant="primary"
                size="lg"
                loading={loading}
                disabled={isBusy}
                className="auth-btn-primary group w-full justify-center text-sm font-semibold"
                icon={
                  <ArrowRightIcon
                    size={16}
                    id="signInIcon"
                    className="transition-transform duration-fast [@media(hover:hover)]:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                }
                iconPosition="right"
              >
                <span id="signInText">{submitLabel}</span>
              </Button>
            </form>

            {/* Inline Password Reset Sub-panel */}
            <AnimatePresence>
              {isResetOpen && (
                <m.div
                  id="resetPasswordSection"
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: prefersReducedMotion ? 0.12 : DURATION.base, ease: EASING.out }}
                  className="mt-4 p-4 rounded-btn bg-surface-2 border border-line space-y-3"
                >
                  <p className="text-xs sm:text-sm text-ink-2 font-medium">
                    Enter your email to receive a password reset link:
                  </p>
                  <form
                    onSubmit={handleForgotPassword}
                    className="flex flex-col gap-2.5"
                  >
                    <TextInput
                      ref={resetInputRef}
                      id="resetEmailInput"
                      type="email"
                      inputMode="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-label="Password reset email"
                      placeholder="name@example.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      leftAddon={<MailIcon size={16} aria-hidden="true" />}
                      containerClassName="w-full"
                    />
                    <Button
                      type="submit"
                      id="sendResetBtn"
                      variant="primary"
                      size="lg"
                      loading={resetLoading}
                      className="auth-btn-primary w-full text-sm"
                    >
                      Send Reset Link
                    </Button>
                  </form>
                </m.div>
              )}
            </AnimatePresence>
            </>
            )}

            {/* Quiet Legal Footer */}
            <p className="mt-4 text-center text-xs text-ink-3 leading-relaxed">
              By continuing, you agree to our{' '}
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/terms');
                }}
                className="text-ink-2 underline hover:text-ink font-medium transition-colors duration-fast whitespace-nowrap"
              >
                Terms and Conditions
              </a>{' '}
              and{' '}
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/privacy');
                }}
                className="text-ink-2 underline hover:text-ink font-medium transition-colors duration-fast whitespace-nowrap"
              >
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </div>
      </m.main>

      {/* Quiet Website Footer */}
      <footer
        id="authWebsiteFooter"
        aria-label="Website Footer"
        className="w-full max-w-[960px] mx-auto pt-3 pb-1 mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-3 shrink-0 border-t border-line"
      >
        <span className="font-medium text-ink-2">PocketLog · Track daily. Spend clearly.</span>
        <nav aria-label="Legal and Info Links" className="flex flex-wrap items-center justify-center gap-5">
          <a
            href="/landing"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/landing');
            }}
            className="min-h-[44px] inline-flex items-center text-ink-2 hover:text-ink hover:underline transition-colors duration-fast font-medium"
          >
            About &amp; Features
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/terms');
            }}
            className="min-h-[44px] inline-flex items-center text-ink-2 hover:text-ink hover:underline transition-colors duration-fast font-medium"
          >
            Terms and Conditions
          </a>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/privacy');
            }}
            className="min-h-[44px] inline-flex items-center text-ink-2 hover:text-ink hover:underline transition-colors duration-fast font-medium"
          >
            Privacy Policy
          </a>
        </nav>
      </footer>
    </div>
  );
}
