import admin from 'firebase-admin';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

let firebaseInitialized = false;

export function initFirebaseAuth(): void {
  if (firebaseInitialized || admin.apps.length > 0) {
    firebaseInitialized = true;
    return;
  }

  if (config.firebase.clientEmail && config.firebase.privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });
    firebaseInitialized = true;
    logger.info('Firebase Admin initialized with service account');
  } else {
    // Fallback without service account credentials:
    // Firebase Admin can still verify ID tokens against Google's public certificates.
    try {
      admin.initializeApp({
        projectId: config.firebase.projectId,
      });
      firebaseInitialized = true;
      logger.info('Firebase Admin initialized without service account (public token verification)');
    } catch (err: unknown) {
      logger.warn({ err }, 'Firebase Admin fallback initialization skipped or already initialized');
    }
  }
}

export const MAX_SESSION_AGE_SECONDS = 15 * 24 * 60 * 60; // 15 days

export interface VerifiedUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  authMethod: string;
}

export async function verifyFirebaseIdToken(
  token: string,
  checkRevoked = false,
): Promise<VerifiedUser> {
  // Test-only token bypass strictly scoped to NODE_ENV === 'test'
  if (
    config.nodeEnv === 'test' &&
    (token.startsWith('test-token-') || token.startsWith('mock-'))
  ) {
    const uid = token.replace('test-token-', '').replace('mock-', '');
    return {
      uid: uid || 'test-user-123',
      email: `${uid || 'test-user'}@example.com`,
      displayName: uid ? `User ${uid}` : 'Test User',
      authMethod: 'password',
    };
  }

  initFirebaseAuth();

  let decoded: admin.auth.DecodedIdToken;
  try {
    decoded = await admin.auth().verifyIdToken(token, checkRevoked);
  } catch (err: any) {
    logger.warn({ errCode: err?.code, msg: err?.message }, 'Firebase token verification failed');
    throw new Error('UNAUTHORIZED');
  }

  // Enforce strict 15-day maximum session lifetime using original sign-in time (auth_time)
  if (typeof decoded.auth_time === 'number' && Number.isFinite(decoded.auth_time)) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (nowSeconds - decoded.auth_time >= MAX_SESSION_AGE_SECONDS) {
      logger.warn(
        { uid: decoded.uid, authTime: decoded.auth_time, nowSeconds },
        'Firebase session exceeded 15-day maximum lifetime',
      );
      throw new Error('SESSION_EXPIRED');
    }
  }

  const authMethod = decoded.firebase?.sign_in_provider || 'password';

  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    displayName: decoded.name ?? null,
    authMethod,
  };
}

export async function deleteFirebaseUser(uid: string): Promise<void> {
  if (config.nodeEnv === 'test' && uid.startsWith('test-')) {
    return;
  }
  if (!config.firebase.clientEmail || !config.firebase.privateKey) {
    logger.warn({ uid }, 'Skipping Firebase Auth user deletion (no service account private key configured)');
    return;
  }
  initFirebaseAuth();
  try {
    await admin.auth().deleteUser(uid);
  } catch (err) {
    logger.error({ uid, err }, 'Failed to delete user in Firebase Auth');
  }
}

export async function revokeFirebaseUserTokens(uid: string): Promise<boolean> {
  if (config.nodeEnv === 'test' && uid.startsWith('test-')) {
    return true;
  }
  if (!config.firebase.clientEmail || !config.firebase.privateKey) {
    logger.warn({ uid }, 'Skipping Firebase refresh token revocation (no service account private key configured)');
    return false;
  }
  initFirebaseAuth();
  try {
    await admin.auth().revokeRefreshTokens(uid);
    return true;
  } catch (err) {
    logger.error({ uid, err }, 'Failed to revoke Firebase refresh tokens');
    return false;
  }
}
