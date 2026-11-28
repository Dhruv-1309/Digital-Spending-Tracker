import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  GoogleAuthProvider: vi.fn().mockImplementation(function () {
    return { setCustomParameters: vi.fn() };
  }),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn(),
  updateProfile: vi.fn(),
  updatePassword: vi.fn(),
  deleteUser: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  sendEmailVerification: vi.fn(),
  EmailAuthProvider: {
    credential: vi.fn((email, pass) => ({ email, pass })),
  },
  reauthenticateWithCredential: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
}));

const mockDeleteMe = vi.fn();
const mockRevokeSessions = vi.fn();
vi.mock('../services/apiClient', () => ({
  apiClient: {
    deleteMe: () => mockDeleteMe(),
    revokeSessions: () => mockRevokeSessions(),
  },
}));

const mockClearAll = vi.fn();
vi.mock('../services/syncQueue', () => ({
  syncQueue: {
    clearAll: () => mockClearAll(),
  },
}));

let mockCurrentUser: any = null;
vi.mock('../services/firebase', () => ({
  getFirebaseAuth: vi.fn(() => ({
    get currentUser() {
      return mockCurrentUser;
    },
  })),
}));

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  deleteUserAccount,
  signOutUser,
  resendVerificationEmail,
  reloadCurrentUser,
  sendPasswordReset,
  reauthenticateCurrentUser,
} from '../services/auth';
import {
  LAST_AUTH_METHOD_KEY,
  SESSION_MAX_AGE_MS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_STARTED_AT_KEY,
  getLastAuthMethod,
  isSessionExpired,
  recordSessionStart,
} from '../services/session';

describe('authService.signInWithEmail [AUTH-1]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCurrentUser = null;
  });

  it('rejects on auth/invalid-credential without calling createUserWithEmailAndPassword', async () => {
    vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce({
      code: 'auth/invalid-credential',
    });

    await expect(signInWithEmail('test@example.com', 'wrongpassword')).rejects.toThrow(
      /incorrect email or password/i,
    );

    // CRITICAL: Must NEVER silently create account on mistyped credentials
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('rejects on auth/user-not-found without calling createUserWithEmailAndPassword', async () => {
    vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce({
      code: 'auth/user-not-found',
    });

    await expect(signInWithEmail('nonexistent@example.com', 'password123')).rejects.toThrow(
      /incorrect email or password/i,
    );

    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('resolves cleanly when signInWithEmailAndPassword succeeds', async () => {
    vi.mocked(signInWithEmailAndPassword).mockResolvedValueOnce({} as any);

    await expect(signInWithEmail('valid@example.com', 'correctpass')).resolves.toBeUndefined();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });
});

describe('authService.deleteUserAccount [AUTH-2]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCurrentUser = { uid: 'user_123', email: 'delete@test.com' };
    mockDeleteMe.mockResolvedValue({ message: 'Deleted' });
    mockClearAll.mockResolvedValue(undefined);
    vi.mocked(deleteUser).mockResolvedValue(undefined);
  });

  it('throws error if user is not signed in', async () => {
    mockCurrentUser = null;
    await expect(deleteUserAccount()).rejects.toThrow(/please sign in to manage your account/i);
    expect(mockDeleteMe).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('cascades delete across backend API, local storage, syncQueue, and auth', async () => {
    const localSpy = vi.spyOn(Storage.prototype, 'clear');

    await deleteUserAccount();

    expect(mockDeleteMe).toHaveBeenCalledTimes(1);
    expect(mockClearAll).toHaveBeenCalledTimes(1);
    expect(localSpy).toHaveBeenCalled();
    expect(deleteUser).toHaveBeenCalledWith(mockCurrentUser);

    localSpy.mockRestore();
  });

  it('continues local and auth cleanup even if backend deleteMe fails', async () => {
    mockDeleteMe.mockRejectedValueOnce(new Error('Network error'));
    const localSpy = vi.spyOn(Storage.prototype, 'clear');

    await deleteUserAccount();

    expect(mockDeleteMe).toHaveBeenCalledTimes(1);
    expect(mockClearAll).toHaveBeenCalledTimes(1);
    expect(localSpy).toHaveBeenCalled();
    expect(deleteUser).toHaveBeenCalledWith(mockCurrentUser);

    localSpy.mockRestore();
  });

  it('throws user-friendly error when deleteUser fails due to recent login requirement', async () => {
    vi.mocked(deleteUser).mockRejectedValueOnce({ code: 'auth/requires-recent-login' });

    await expect(deleteUserAccount()).rejects.toThrow();
  });
});

describe('authService.signOutUser [AUTH-3]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    mockCurrentUser = { uid: 'user_123', email: 'test@example.com' };
    mockRevokeSessions.mockResolvedValue({ revoked: true });
    mockClearAll.mockResolvedValue(undefined);
    vi.mocked(signOut).mockResolvedValue(undefined);
  });

  it('purges syncQueue, local storage, session storage, revokes sessions, preserves last auth method, and calls Firebase signOut', async () => {
    localStorage.setItem(LAST_AUTH_METHOD_KEY, 'google');
    localStorage.setItem(SESSION_STARTED_AT_KEY, String(Date.now()));
    localStorage.setItem('mt_sensitive_cache', 'should-be-wiped');
    const localSpy = vi.spyOn(Storage.prototype, 'clear');

    await signOutUser();

    expect(mockRevokeSessions).toHaveBeenCalledTimes(1);
    expect(mockClearAll).toHaveBeenCalledTimes(1);
    expect(localSpy).toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('mt_sensitive_cache')).toBeNull();
    expect(localStorage.getItem(SESSION_STARTED_AT_KEY)).toBeNull();
    expect(getLastAuthMethod()).toBe('google');

    localSpy.mockRestore();
  });
});

describe('15-day session lifetime & last auth method tracking', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    mockCurrentUser = null;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    } as Response);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('uses an exact 15-day maximum session lifetime (1,296,000 seconds)', () => {
    expect(SESSION_MAX_AGE_SECONDS).toBe(15 * 24 * 60 * 60);
    expect(SESSION_MAX_AGE_MS).toBe(15 * 24 * 60 * 60 * 1000);
  });

  it('records session start and password auth method on email sign-in and sign-up', async () => {
    vi.mocked(signInWithEmailAndPassword).mockResolvedValueOnce({} as any);
    await signInWithEmail('valid@example.com', 'correctpass');

    expect(getLastAuthMethod()).toBe('password');
    expect(Number(localStorage.getItem(SESSION_STARTED_AT_KEY))).toBeGreaterThan(0);

    localStorage.clear();
    vi.mocked(createUserWithEmailAndPassword).mockResolvedValueOnce({
      user: { uid: 'u2', email: 'new@example.com' },
    } as any);
    await signUpWithEmail('new@example.com', 'StrongPass123!');

    expect(getLastAuthMethod()).toBe('password');
    expect(Number(localStorage.getItem(SESSION_STARTED_AT_KEY))).toBeGreaterThan(0);
  });

  it('records session start and google auth method on Google sign-in', async () => {
    const { signInWithPopup } = await import('firebase/auth');
    vi.mocked(signInWithPopup).mockResolvedValueOnce({ user: { uid: 'g1' } } as any);

    await signInWithGoogle();

    expect(getLastAuthMethod()).toBe('google');
    expect(Number(localStorage.getItem(SESSION_STARTED_AT_KEY))).toBeGreaterThan(0);
  });

  it('expires sessions once 15 days have elapsed and fails closed on tampered timestamps', () => {
    const now = 1_800_000_000_000;
    recordSessionStart(now - SESSION_MAX_AGE_MS + 1_000);
    expect(isSessionExpired(now)).toBe(false);

    recordSessionStart(now - SESSION_MAX_AGE_MS - 1_000);
    expect(isSessionExpired(now)).toBe(true);

    localStorage.setItem(SESSION_STARTED_AT_KEY, 'not-a-timestamp');
    expect(isSessionExpired(now)).toBe(true);
  });

  it('ignores non-whitelisted values in moneytracker_last_auth_method', () => {
    localStorage.setItem(LAST_AUTH_METHOD_KEY, 'user@email.com');
    expect(getLastAuthMethod()).toBeNull();
  });

  it('triggers server-side expiration check when fallback lastSignInTime exceeds 15 days even if local key is deleted', () => {
    const now = 1_800_000_000_000;
    const oldSignInIso = new Date(now - SESSION_MAX_AGE_MS - 60_000).toISOString();
    localStorage.removeItem(SESSION_STARTED_AT_KEY);
    expect(isSessionExpired(now, oldSignInIso)).toBe(true);
  });
});

describe('authService email verification [AUTH-4]', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    } as Response);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('triggers sendEmailVerification when signing up with email', async () => {
    const mockUser = { uid: 'user_123', email: 'new@example.com' };
    vi.mocked(createUserWithEmailAndPassword).mockResolvedValueOnce({
      user: mockUser,
    } as any);

    await signUpWithEmail('new@example.com', 'validPass123');

    expect(createUserWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(sendEmailVerification).toHaveBeenCalledWith(mockUser);
  });

  it('resends verification email to the current authenticated user', async () => {
    const mockUser = { uid: 'user_123', email: 'unverified@example.com', emailVerified: false };
    mockCurrentUser = mockUser;

    await resendVerificationEmail();

    expect(sendEmailVerification).toHaveBeenCalledWith(mockUser);
  });

  it('throws error when resending verification email without an active session', async () => {
    mockCurrentUser = null;
    await expect(resendVerificationEmail()).rejects.toThrow(/No authenticated user found/i);
  });

  it('reloads the current user and returns updated profile', async () => {
    const reloadMock = vi.fn().mockResolvedValue(undefined);
    mockCurrentUser = {
      uid: 'user_123',
      email: 'test@example.com',
      displayName: 'Test User',
      providerData: [{ providerId: 'password' }],
      metadata: { creationTime: '2026-01-01', lastSignInTime: '2026-01-02' },
      emailVerified: true,
      reload: reloadMock,
    };

    const updated = await reloadCurrentUser();

    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(updated?.emailVerified).toBe(true);
  });
});

describe('authService.sendPasswordReset [AUTH-6]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls sendPasswordResetEmail with the auth instance and email', async () => {
    vi.mocked(sendPasswordResetEmail).mockResolvedValueOnce(undefined);

    await sendPasswordReset('user@example.com');

    expect(sendPasswordResetEmail).toHaveBeenCalledWith(expect.anything(), 'user@example.com');
  });

  it('resolves silently when Firebase returns auth/user-not-found to prevent user enumeration', async () => {
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: 'auth/user-not-found' });

    // Must NOT throw, resolving smoothly so UI provides generic confirmation
    await expect(sendPasswordReset('nonexistent@example.com')).resolves.toBeUndefined();
  });

  it('throws friendly validation error when email is malformed', async () => {
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: 'auth/invalid-email' });

    await expect(sendPasswordReset('bad-email')).rejects.toThrow(/valid email address/i);
  });

  it('translates network or service errors into user-friendly message', async () => {
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: 'auth/too-many-requests' });

    await expect(sendPasswordReset('user@example.com')).rejects.toThrow(/too many failed attempts/i);
  });
});

describe('authService.reauthenticateCurrentUser [AUTH-10]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws error if no user is signed in', async () => {
    mockCurrentUser = null;
    await expect(reauthenticateCurrentUser('password123')).rejects.toThrow(/sign in to continue/i);
  });

  it('reauthenticates password user with EmailAuthProvider credential', async () => {
    const mockUser = {
      uid: 'user_123',
      email: 'user@example.com',
      providerData: [{ providerId: 'password' }],
    };
    mockCurrentUser = mockUser;
    vi.mocked(reauthenticateWithCredential).mockResolvedValueOnce({} as any);

    await reauthenticateCurrentUser('currentPass123!');

    expect(reauthenticateWithCredential).toHaveBeenCalledWith(
      mockUser,
      expect.objectContaining({ email: 'user@example.com', pass: 'currentPass123!' }),
    );
  });

  it('throws friendly error on incorrect password during re-authentication', async () => {
    const mockUser = {
      uid: 'user_123',
      email: 'user@example.com',
      providerData: [{ providerId: 'password' }],
    };
    mockCurrentUser = mockUser;
    vi.mocked(reauthenticateWithCredential).mockRejectedValueOnce({ code: 'auth/wrong-password' });

    await expect(reauthenticateCurrentUser('wrongPass')).rejects.toThrow(/Incorrect password/i);
  });

  it('reauthenticates Google federated user with reauthenticateWithPopup', async () => {
    const mockUser = {
      uid: 'user_456',
      email: 'googleuser@example.com',
      providerData: [{ providerId: 'google.com' }],
    };
    mockCurrentUser = mockUser;
    vi.mocked(reauthenticateWithPopup).mockResolvedValueOnce({} as any);

    await reauthenticateCurrentUser();

    expect(reauthenticateWithPopup).toHaveBeenCalledWith(mockUser, expect.anything());
  });
});
