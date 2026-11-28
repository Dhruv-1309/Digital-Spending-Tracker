import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile,
  updatePassword,
  deleteUser,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from './firebase';
import { apiClient } from './apiClient';
import { syncQueue } from './syncQueue';
import { toUserFriendlyError } from '../lib/errorMessages';
import { logger } from '../lib/logger';
import {
  getLastAuthMethod,
  recordSessionStart,
  setLastAuthMethod,
} from './session';
import type { UserProfile } from '../types';

export function mapFirebaseUser(user: User): UserProfile {
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const hasPassword = user.providerData.some((p) => p.providerId === 'password');

  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    authMethod: isGoogle ? 'Google' : 'Email/Password',
    createdAt: user.metadata.creationTime || '-',
    lastSignIn: user.metadata.lastSignInTime || '-',
    hasPassword,
    emailVerified: user.emailVerified,
  };
}

export function getCurrentUser(): User | null {
  return getFirebaseAuth().currentUser;
}

export function onAuthStateChange(
  callback: (profile: UserProfile | null) => void,
): () => void {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      callback(mapFirebaseUser(user));
    } else {
      callback(null);
    }
  });
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<void> {
  const auth = getFirebaseAuth();

  try {
    await signInWithEmailAndPassword(auth, email, password);
    recordSessionStart();
    setLastAuthMethod('password');
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };

    if (
      err.code === 'auth/invalid-credential' ||
      err.code === 'auth/user-not-found' ||
      err.code === 'auth/wrong-password'
    ) {
      throw new Error('Incorrect email or password. Please double-check and try again.');
    } else if (err.code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    } else if (err.code === 'auth/too-many-requests') {
      throw new Error('Too many failed attempts. For your security, please wait a moment and try again.');
    } else {
      throw new Error(toUserFriendlyError(err, 'Unable to sign in. Please try again.'));
    }
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  turnstileToken?: string,
): Promise<void> {
  const auth = getFirebaseAuth();

  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }

  // Pre-flight spam protection & rate limiting check on backend POST /auth/register
  try {
    const apiBase =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
      'http://localhost:4000/api/v1';
    const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
    const registerUrl = `${baseUrl}/auth/register`;

    const res = await fetch(registerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, turnstileToken }),
    });

    if (res.status === 429) {
      throw new Error('Too many registration attempts. Please wait a moment and try again.');
    }

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.error?.code === 'RATE_LIMIT_EXCEEDED') {
        throw Object.assign(new Error('Too many registration attempts. Please wait a moment and try again.'), {
          isPreFlightRejection: true,
        });
      }
      if (data?.error?.message) {
        throw Object.assign(new Error(data.error.message), { isPreFlightRejection: true });
      }
      throw Object.assign(new Error('Security verification failed. Please try again.'), {
        isPreFlightRejection: true,
      });
    }
  } catch (rateErr: unknown) {
    if ((rateErr as { isPreFlightRejection?: boolean })?.isPreFlightRejection) {
      throw rateErr;
    }
    const msg = (rateErr as Error)?.message || '';
    if (msg.includes('registration attempts') || msg.includes('verification')) {
      throw rateErr;
    }
    // Network error when offline / API unreachable in unit tests: continue gracefully
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    recordSessionStart();
    setLastAuthMethod('password');
    try {
      await sendEmailVerification(cred.user);
    } catch (err: unknown) {
      logger.warn('Failed to dispatch verification email upon sign up', err, { action: 'signUpWithEmail.sendVerification' });
    }
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err.code === 'auth/email-already-in-use') {
      throw new Error('This email is already registered. Please sign in instead.');
    } else if (err.code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    } else if (err.code === 'auth/weak-password') {
      throw new Error('Password is too weak. Please use at least 6 characters.');
    } else {
      throw new Error(toUserFriendlyError(err, 'Unable to create account. Please try again.'));
    }
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth.currentUser) {
    throw new Error('No authenticated user found.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentUser(): Promise<UserProfile | null> {
  const auth = getFirebaseAuth();
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return mapFirebaseUser(auth.currentUser);
}

export async function handleRedirectResult(): Promise<UserProfile | null> {
  const auth = getFirebaseAuth();
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      recordSessionStart();
      setLastAuthMethod('google');
      return mapFirebaseUser(result.user);
    }
    return null;
  } catch (error: unknown) {
    logger.warn('Failed to retrieve redirect sign-in result', error, { action: 'handleRedirectResult' });
    return null;
  }
}

export async function signInWithGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    await signInWithPopup(auth, provider);
    recordSessionStart();
    setLastAuthMethod('google');
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
      return;
    }

    // When popup is blocked by browser or fails due to third-party cookie partitioning (auth/internal-error),
    // automatically fall back to redirect sign-in which does not rely on popups or cross-origin window messaging.
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/internal-error') {
      logger.warn('Google sign-in popup failed, attempting fallback to redirect', { code: err.code });
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (redirectErr: unknown) {
        const rErr = redirectErr as { code?: string; message?: string };
        if (rErr.code === 'auth/unauthorized-domain') {
          throw new Error('Google sign-in is not authorized for this domain yet. Please sign in using your email and password.');
        }
        throw new Error(toUserFriendlyError(rErr, 'Google sign-in was unsuccessful. Please try again.'));
      }
    }

    if (err.code === 'auth/unauthorized-domain') {
      throw new Error('Google sign-in is not authorized for this domain yet. Please sign in using your email and password.');
    } else if (err.code === 'auth/operation-not-allowed') {
      throw new Error('Google sign-in is currently unavailable. Please sign in using your email and password.');
    } else if (err.code === 'auth/invalid-api-key') {
      throw new Error('The sign-in service is temporarily undergoing maintenance. Please try again later.');
    } else if (err.code === 'auth/network-request-failed') {
      throw new Error('Unable to connect to the sign-in service. Please check your internet connection and try again.');
    } else if (err.code === 'auth/account-exists-with-different-credential') {
      throw new Error('An account already exists with this email using a different sign-in method.');
    } else {
      throw new Error(toUserFriendlyError(err, 'Google sign-in was unsuccessful. Please try again.'));
    }
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err.code === 'auth/user-not-found') {
      // OWASP ASVS CWE-204: Neutralize account enumeration.
      // Resolve cleanly so the UI displays the generic confirmation message.
      return;
    } else if (err.code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    } else {
      throw new Error(toUserFriendlyError(err, 'Unable to send password reset email. Please try again.'));
    }
  }
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  const preservedAuthMethod = getLastAuthMethod();

  if (auth.currentUser) {
    await apiClient.revokeSessions?.().catch(() => {});
  }

  try {
    await syncQueue.clearAll();
  } catch (err: unknown) {
    logger.warn('Failed to clear sync queue on sign-out', err, { action: 'signOutUser.clearSyncQueue' });
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
      if (preservedAuthMethod) {
        setLastAuthMethod(preservedAuthMethod);
      }
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  } catch (err: unknown) {
    logger.warn('Failed to clear web storage on sign-out', err, { action: 'signOutUser.clearStorage' });
  }

  await signOut(auth);
}

export async function updateUserDisplayName(displayName: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Please sign in to update your profile.');
  try {
    await updateProfile(user, { displayName });
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'Unable to update display name. Please try again.'));
  }
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Please sign in to update your password.');
  try {
    await updatePassword(user, newPassword);
    // Revoke existing refresh tokens across other sessions after password change
    await apiClient.revokeSessions?.().catch(() => {});
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'Unable to update password. Please try again.'));
  }
}

export async function deleteUserAccount(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Please sign in to manage your account.');

  // Ensure recent authentication BEFORE wiping backend PostgreSQL records
  const lastSignInStr = user.metadata?.lastSignInTime;
  if (lastSignInStr) {
    const lastSignInMs = Date.parse(lastSignInStr);
    if (!Number.isNaN(lastSignInMs) && Date.now() - lastSignInMs > 4 * 60 * 1000) {
      throw Object.assign(
        new Error('For security reasons, please verify your identity before deleting your account.'),
        { code: 'auth/requires-recent-login' },
      );
    }
  }

  await apiClient.deleteMe().catch(() => {
    // If backend delete failed or user already wiped in DB, proceed with local and auth cleanup
  });

  try {
    await syncQueue.clearAll();
  } catch (err: unknown) {
    logger.warn('Failed to clear sync queue on account deletion', err, { action: 'deleteUserAccount.clearSyncQueue' });
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  } catch (err: unknown) {
    logger.warn('Failed to clear web storage on account deletion', err, { action: 'deleteUserAccount.clearStorage' });
  }

  try {
    await deleteUser(user);
  } catch (err: unknown) {
    throw new Error(toUserFriendlyError(err, 'Unable to delete account. Please try again.'));
  }
}

export async function reauthenticateCurrentUser(password?: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Please sign in to continue.');

  const isPasswordUser = user.providerData.some((p) => p.providerId === 'password');

  if (isPasswordUser) {
    if (!password) {
      throw new Error('Please enter your current password.');
    }
    if (!user.email) {
      throw new Error('User email not found for re-authentication.');
    }
    const cred = EmailAuthProvider.credential(user.email, password);
    try {
      await reauthenticateWithCredential(user, cred);
    } catch (err: unknown) {
      const e = err as { code?: string };
      if (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
        throw new Error('Incorrect password. Please verify and try again.');
      }
      throw new Error(toUserFriendlyError(err, 'Re-authentication failed. Please try again.'));
    }
  } else {
    const provider = new GoogleAuthProvider();
    try {
      await reauthenticateWithPopup(user, provider);
    } catch (err: unknown) {
      throw new Error(toUserFriendlyError(err, 'Google verification failed. Please try again.'));
    }
  }
}
