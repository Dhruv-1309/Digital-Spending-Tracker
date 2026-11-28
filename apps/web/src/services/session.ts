export const SESSION_MAX_AGE_SECONDS = 15 * 24 * 60 * 60; // 15 days (1,296,000s)
export const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;

export const SESSION_STARTED_AT_KEY = 'moneytracker_session_started_at';
export const LAST_AUTH_METHOD_KEY = 'moneytracker_last_auth_method';
export const SESSION_EXPIRED_NOTICE_KEY = 'moneytracker_session_expired_notice';
export const SESSION_EXPIRED_MESSAGE =
  'Your session expired after 15 days. Please sign in again.';

export type LastAuthMethod = 'google' | 'password';

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

export function getLastAuthMethod(): LastAuthMethod | null {
  const storage = getSafeLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(LAST_AUTH_METHOD_KEY);
    if (raw === 'google' || raw === 'password') {
      return raw;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

export function setLastAuthMethod(method: LastAuthMethod): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(LAST_AUTH_METHOD_KEY, method);
  } catch {
    // ignore storage access errors
  }
}

export function getSessionStartedAt(): number | null {
  const storage = getSafeLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_STARTED_AT_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function recordSessionStart(timestampMs: number = Date.now()): void {
  const storage = getSafeLocalStorage();
  if (storage && Number.isFinite(timestampMs) && timestampMs > 0) {
    try {
      storage.setItem(SESSION_STARTED_AT_KEY, String(Math.floor(timestampMs)));
    } catch {
      // ignore storage access errors
    }
  }
  clearSessionExpiredNotice();
}

export function clearSessionStart(): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_STARTED_AT_KEY);
  } catch {
    // ignore storage access errors
  }
}

/**
 * Validates whether the current authenticated session has exceeded the strict 15-day maximum lifetime.
 * Checks both the persisted client timestamp and (optionally) Firebase's server-issued lastSignInTime
 * so clearing the localStorage key cannot silently extend an expired session.
 */
export function isSessionExpired(
  nowMs: number = Date.now(),
  fallbackLastSignInStr?: string | null,
): boolean {
  const storage = getSafeLocalStorage();
  const rawStored = (() => {
    if (!storage) return undefined;
    try {
      return storage.getItem(SESSION_STARTED_AT_KEY);
    } catch {
      return undefined;
    }
  })();

  let parsedFallbackMs: number | null = null;
  if (fallbackLastSignInStr && fallbackLastSignInStr !== '-') {
    const candidate = Date.parse(fallbackLastSignInStr);
    if (Number.isFinite(candidate) && candidate > 0) {
      parsedFallbackMs = candidate;
    }
  }

  // Corrupted/tampered timestamp fails closed (forces re-authentication)
  if (rawStored !== null && rawStored !== undefined) {
    const storedMs = Number(rawStored);
    if (!Number.isFinite(storedMs) || storedMs <= 0) {
      return true;
    }
    if (nowMs - storedMs >= SESSION_MAX_AGE_MS) {
      return true;
    }
    if (parsedFallbackMs !== null && nowMs - parsedFallbackMs >= SESSION_MAX_AGE_MS) {
      return true;
    }
    return false;
  }

  // No stored timestamp yet (upgraded session or deleted key): anchor to fallbackLastSignInStr or nowMs
  if (parsedFallbackMs !== null) {
    if (nowMs - parsedFallbackMs >= SESSION_MAX_AGE_MS) {
      return true;
    }
    const anchor = Math.min(parsedFallbackMs, nowMs);
    if (storage) {
      try {
        storage.setItem(SESSION_STARTED_AT_KEY, String(Math.floor(anchor)));
      } catch {
        // ignore
      }
    }
    return false;
  }

  if (storage) {
    try {
      storage.setItem(SESSION_STARTED_AT_KEY, String(Math.floor(nowMs)));
    } catch {
      // ignore
    }
  }
  return false;
}

export function markSessionExpiredNotice(): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(SESSION_EXPIRED_NOTICE_KEY, SESSION_EXPIRED_MESSAGE);
  } catch {
    // ignore storage access errors
  }
}

export function getSessionExpiredNotice(): string | null {
  const storage = getSafeSessionStorage();
  if (!storage) return null;
  try {
    const val = storage.getItem(SESSION_EXPIRED_NOTICE_KEY);
    return val && val.length > 0 ? val : null;
  } catch {
    return null;
  }
}

export function clearSessionExpiredNotice(): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_EXPIRED_NOTICE_KEY);
  } catch {
    // ignore storage access errors
  }
}
