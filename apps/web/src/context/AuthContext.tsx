import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { UserProfile } from '../types';
import { AuthContext } from './authContextDef';
import { logger } from '../lib/logger';
import { navigateTo } from '../lib/routes';
import { verifyTotpCode } from '@moneytracker/shared';
import {
  SESSION_EXPIRED_MESSAGE,
  clearSessionExpiredNotice as clearStoredSessionExpiredNotice,
  clearSessionStart,
  getSessionExpiredNotice,
  isSessionExpired,
  markSessionExpiredNotice,
} from '../services/session';
import {
  onAuthStateChange,
  handleRedirectResult,
  signInWithEmail as apiSignInWithEmail,
  signUpWithEmail as apiSignUpWithEmail,
  signInWithGoogle as apiSignInWithGoogle,
  sendPasswordReset as apiSendPasswordReset,
  signOutUser as apiSignOutUser,
  updateUserDisplayName as apiUpdateDisplayName,
  updateUserPassword as apiUpdatePassword,
  deleteUserAccount as apiDeleteAccount,
  resendVerificationEmail as apiResendVerificationEmail,
  reloadCurrentUser as apiReloadCurrentUser,
  reauthenticateCurrentUser as apiReauthenticateCurrentUser,
} from '../services/auth';

function getStored2FAConfig(email?: string | null): {
  enabled: boolean;
  secret: string;
  recoveryCodes: string[];
  lastVerifiedStep?: number;
} | null {
  if (typeof window === 'undefined' || !email) return null;
  try {
    const raw = localStorage.getItem(`mt_2fa_${email.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.enabled === true && typeof parsed.secret === 'string') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function is2FASessionVerified(uid: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(`mt_2fa_verified_${uid}`) === 'true';
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pending2FAUser, setPending2FAUser] = useState<UserProfile | null>(null);
  const [twoFactorAttempts, setTwoFactorAttempts] = useState<{ count: number; lockedUntil: number }>({
    count: 0,
    lockedUntil: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(() =>
    getSessionExpiredNotice(),
  );
  const isExpiringRef = useRef(false);
  const isMockSessionRef = useRef(false);

  const clearSessionExpiredNotice = useCallback(() => {
    clearStoredSessionExpiredNotice();
    setSessionExpiredNotice(null);
  }, []);

  const expireSessionToLogin = useCallback(async () => {
    if (isExpiringRef.current) return;
    isExpiringRef.current = true;
    try {
      isMockSessionRef.current = false;
      if (import.meta.env.DEV && typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem('e2e_mock_user');
        } catch {
          // ignore
        }
      }
      setPending2FAUser(null);
      setUser(null);
      await apiSignOutUser().catch(() => {});
      clearSessionStart();
      markSessionExpiredNotice();
      setSessionExpiredNotice(SESSION_EXPIRED_MESSAGE);
      navigateTo('/login');
    } finally {
      isExpiringRef.current = false;
    }
  }, []);

  const applyAuthenticatedProfile = useCallback(
    (profile: UserProfile | null) => {
      if (!profile) {
        setPending2FAUser(null);
        setUser(null);
        return;
      }
      if (isSessionExpired(Date.now(), profile.lastSignIn)) {
        void expireSessionToLogin();
        return;
      }
      clearStoredSessionExpiredNotice();
      setSessionExpiredNotice(null);
      const cfg = getStored2FAConfig(profile.email);
      if (cfg && !is2FASessionVerified(profile.uid)) {
        setPending2FAUser(profile);
        setUser(null);
      } else {
        setPending2FAUser(null);
        setUser(profile);
      }
    },
    [expireSessionToLogin],
  );

  useEffect(() => {
    const handleApiSessionExpired = () => {
      void expireSessionToLogin();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('mt:session-expired', handleApiSessionExpired);
    }

    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const e2eUser = window.localStorage.getItem('e2e_mock_user');
      if (e2eUser) {
        try {
          const parsed = JSON.parse(e2eUser) as UserProfile;
          if (isSessionExpired(Date.now())) {
            void expireSessionToLogin();
            setLoading(false);
            return () => {
              window.removeEventListener('mt:session-expired', handleApiSessionExpired);
            };
          }
          isMockSessionRef.current = true;
          setUser(parsed);
          setLoading(false);
          return () => {
            window.removeEventListener('mt:session-expired', handleApiSessionExpired);
          };
        } catch (err: unknown) {
          logger.warn('Failed to parse e2e_mock_user from localStorage', err, { action: 'initE2EMockUser' });
        }
      }
    }

    // Process Google redirect result if returning from a redirect authentication flow
    handleRedirectResult()
      .then((profile) => {
        if (profile) {
          applyAuthenticatedProfile(profile);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        logger.warn('Failed to handle redirect result on mount', err, { action: 'handleRedirectResult' });
      });

    const unsubscribe = onAuthStateChange((profile) => {
      if (!profile) {
        setUser((current) => {
          if (current?.uid === 'demo_user_visitor') {
            return current;
          }
          return null;
        });
        setPending2FAUser(null);
      } else {
        applyAuthenticatedProfile(profile);
      }
      setLoading(false);
    });

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('mt:session-expired', handleApiSessionExpired);
      }
      unsubscribe();
    };
  }, [applyAuthenticatedProfile, expireSessionToLogin]);

  // Enforce strict 15-day maximum session lifetime while app remains open or regains focus
  useEffect(() => {
    const activeProfile = user?.uid === 'demo_user_visitor' ? null : (user ?? pending2FAUser);
    if (!activeProfile) return;

    const checkSessionLifetime = () => {
      const fallbackLastSignIn = isMockSessionRef.current ? undefined : activeProfile.lastSignIn;
      if (isSessionExpired(Date.now(), fallbackLastSignIn)) {
        void expireSessionToLogin();
      }
    };

    const intervalId = window.setInterval(checkSessionLifetime, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSessionLifetime();
      }
    };
    window.addEventListener('focus', checkSessionLifetime);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkSessionLifetime);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, pending2FAUser, expireSessionToLogin]);

  const isDemoMode = user?.uid === 'demo_user_visitor';

  const enterDemoMode = useCallback(() => {
    setUser({
      uid: 'demo_user_visitor',
      email: 'demo@pocketlog.app',
      displayName: 'Demo Guest',
      authMethod: 'anonymous',
      createdAt: new Date().toISOString(),
      lastSignIn: new Date().toISOString(),
      isAnonymous: true,
      emailVerified: true,
    });
    setLoading(false);
  }, []);

  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    clearSessionExpiredNotice();
    await apiSignInWithEmail(email, pass);
  }, [clearSessionExpiredNotice]);

  const signUpWithEmail = useCallback(async (email: string, pass: string, turnstileToken?: string) => {
    clearSessionExpiredNotice();
    await apiSignUpWithEmail(email, pass, turnstileToken);
  }, [clearSessionExpiredNotice]);

  const signInWithGoogle = useCallback(async () => {
    clearSessionExpiredNotice();
    await apiSignInWithGoogle();
  }, [clearSessionExpiredNotice]);

  const sendPasswordReset = useCallback(async (email: string) => {
    await apiSendPasswordReset(email);
  }, []);

  const signOut = useCallback(async () => {
    if (user?.uid === 'demo_user_visitor') {
      setUser(null);
      navigateTo('/login');
      return;
    }
    isMockSessionRef.current = false;
    clearSessionExpiredNotice();
    setPending2FAUser(null);
    try {
      await apiSignOutUser();
    } finally {
      setUser(null);
      navigateTo('/login');
    }
  }, [user, clearSessionExpiredNotice]);

  const updateDisplayName = useCallback(async (name: string) => {
    await apiUpdateDisplayName(name);
    setUser((prev) => (prev ? { ...prev, displayName: name } : null));
  }, []);

  const updatePassword = useCallback(async (newPass: string) => {
    await apiUpdatePassword(newPass);
    setUser((prev) => (prev ? { ...prev, hasPassword: true } : null));
  }, []);

  const deleteAccount = useCallback(async () => {
    await apiDeleteAccount();
    setUser(null);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    await apiResendVerificationEmail();
  }, []);

  const reloadUser = useCallback(async () => {
    const refreshed = await apiReloadCurrentUser();
    setUser(refreshed);
    return refreshed;
  }, []);

  const reauthenticate = useCallback(async (password?: string) => {
    await apiReauthenticateCurrentUser(password);
  }, []);

  const complete2FAVerification = useCallback(
    async (rawCode: string) => {
      if (!pending2FAUser?.email) {
        throw new Error('No pending 2FA session found.');
      }
      const now = Date.now();
      if (twoFactorAttempts.lockedUntil > now) {
        const secs = Math.ceil((twoFactorAttempts.lockedUntil - now) / 1000);
        throw new Error(`Too many failed attempts. Please wait ${secs}s before trying again.`);
      }

      const cfg = getStored2FAConfig(pending2FAUser.email);
      if (!cfg) {
        setUser(pending2FAUser);
        setPending2FAUser(null);
        return;
      }

      const trimmed = rawCode.trim().toUpperCase();
      const storageKey = `mt_2fa_${pending2FAUser.email.toLowerCase()}`;

      // 1. Check 6-digit TOTP with replay protection
      if (/^\d{6}$/.test(trimmed)) {
        const result = await verifyTotpCode(cfg.secret, trimmed, {
          lastUsedTimeStep: cfg.lastVerifiedStep,
        });
        if (result.valid) {
          try {
            localStorage.setItem(
              storageKey,
              JSON.stringify({ ...cfg, lastVerifiedStep: result.timeStep }),
            );
            sessionStorage.setItem(`mt_2fa_verified_${pending2FAUser.uid}`, 'true');
          } catch {
            // ignore storage errors
          }
          setTwoFactorAttempts({ count: 0, lockedUntil: 0 });
          setUser(pending2FAUser);
          setPending2FAUser(null);
          return;
        }
      }

      // 2. Check single-use recovery code
      const recoveryIdx = Array.isArray(cfg.recoveryCodes)
        ? cfg.recoveryCodes.findIndex((c) => c.toUpperCase() === trimmed)
        : -1;
      if (recoveryIdx >= 0) {
        const remainingCodes = cfg.recoveryCodes.filter((_, i) => i !== recoveryIdx);
        try {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ ...cfg, recoveryCodes: remainingCodes }),
          );
          sessionStorage.setItem(`mt_2fa_verified_${pending2FAUser.uid}`, 'true');
        } catch {
          // ignore storage errors
        }
        setTwoFactorAttempts({ count: 0, lockedUntil: 0 });
        setUser(pending2FAUser);
        setPending2FAUser(null);
        return;
      }

      const nextCount = twoFactorAttempts.count + 1;
      if (nextCount >= 5) {
        setTwoFactorAttempts({ count: 0, lockedUntil: Date.now() + 30_000 });
        throw new Error('Too many failed attempts. Verification locked for 30 seconds.');
      }
      setTwoFactorAttempts({ count: nextCount, lockedUntil: 0 });
      throw new Error('Invalid 2FA verification code or recovery code.');
    },
    [pending2FAUser, twoFactorAttempts],
  );

  const cancel2FAVerification = useCallback(async () => {
    setPending2FAUser(null);
    setTwoFactorAttempts({ count: 0, lockedUntil: 0 });
    await apiSignOutUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode,
        sessionExpiredNotice,
        clearSessionExpiredNotice,
        pending2FAEmail: pending2FAUser?.email || null,
        complete2FAVerification,
        cancel2FAVerification,
        enterDemoMode,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        signOut,
        updateDisplayName,
        updatePassword,
        deleteAccount,
        resendVerificationEmail,
        reloadUser,
        reauthenticate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
