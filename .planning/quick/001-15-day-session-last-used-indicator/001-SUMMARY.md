# Quick Task 001: 15-Day Persistent Session and Last Used Auth Indicator — Summary

**Executed:** 2026-11-27
**Status:** Complete

## What Was Done
1. **15-Day Persistent Login Session**:
   - Configured Firebase Auth with explicit `browserLocalPersistence` in `apps/web/src/services/firebase.ts` so sessions persist cleanly across browser restarts.
   - Created `apps/web/src/services/session.ts` with `SESSION_MAX_AGE_SECONDS = 15 * 24 * 60 * 60` (`1296000`), `moneytracker_session_started_at` tracking, fail-closed timestamp validation (`isSessionExpired`), and non-PII `moneytracker_last_auth_method` (`'google' | 'password'`) storage.
   - Updated `apps/web/src/services/auth.ts` to record session start and `'google'` / `'password'` on sign-in, sign-up, and Google redirect sign-in, and to revoke server sessions (`apiClient.revokeSessions?.()`), purge `syncQueue` + `localStorage` + `sessionStorage`, and preserve `moneytracker_last_auth_method` on Logout.
   - Enforced strict 15-day expiration in `apps/web/src/context/AuthContext.tsx` (on mount, auth state change, focus/visibility, 60s interval, and `mt:session-expired` API events), automatically signing out, clearing auth state, and redirecting to `/login` with `"Your session expired after 15 days. Please sign in again."`.
   - Added server-side 15-day `auth_time` enforcement in `apps/api/src/services/firebaseAuth.ts` and `401 SESSION_EXPIRED` mapping in `apps/api/src/middleware/auth.ts`.

2. **"Last Used" Indicator & Expiry Banner on Login**:
   - Added optional `labelAction` slot to `apps/web/src/components/ui/TextInput.tsx`.
   - Updated `apps/web/src/components/auth/AuthModal.tsx` to render the `Last used` pill badge using locked `DESIGN.md` tokens (`--auth-accent-tint` / `--accent-link` / `--auth-accent`) anchored on the top-right edge of `Continue with Google` (`'google'`) or beside the `Email` label (`'password'`), hidden on fresh browsers and 2FA challenge views, alongside the `[data-testid="session-expired-notice"]` banner.

## Files Modified
| File | Action | Description |
|---|---|---|
| `apps/web/src/services/session.ts` | Created | 15-day session constants, timestamp validation, expiry notice & last-auth-method storage helpers |
| `apps/web/src/services/firebase.ts` | Modified | Explicit `browserLocalPersistence` initialization |
| `apps/web/src/services/auth.ts` | Modified | Record session start & auth method; revoke sessions and preserve last auth method on sign-out |
| `apps/web/src/services/apiClient.ts` | Modified | Dispatch `mt:session-expired` event on `401 SESSION_EXPIRED` |
| `apps/web/src/context/authContextDef.ts` | Modified | Expose `sessionExpiredNotice` & `clearSessionExpiredNotice` |
| `apps/web/src/context/AuthContext.tsx` | Modified | Enforce 15-day expiry on mount, auth events, focus, and interval; redirect to `/login` |
| `apps/web/src/components/ui/TextInput.tsx` | Modified | Add optional `labelAction` slot |
| `apps/web/src/components/auth/AuthModal.tsx` | Modified | Render 15-day expiry banner and `Last used` pill badge for `'google'` and `'password'` |
| `apps/api/src/services/firebaseAuth.ts` | Modified | Enforce `MAX_SESSION_AGE_SECONDS` (`15 * 24 * 60 * 60`) against `decoded.auth_time` |
| `apps/api/src/middleware/auth.ts` | Modified | Return `401 SESSION_EXPIRED` when token exceeds 15 days |
| `apps/web/src/test/authService.test.ts` | Modified | Unit tests for 15-day expiry, revocation, and `last_auth_method` preservation |
| `apps/web/src/test/auth_profile_redesign.test.tsx` | Modified | Unit tests for `Last used` badge states and session expiration banner |
| `apps/api/test/auth.test.ts` | Modified | API test verifying `401 SESSION_EXPIRED` when `auth_time` > 15 days |
| `e2e/auth.spec.ts` | Modified | Playwright E2E tests for (a) reload persistence, (b) backdated >15d expiry, (c) explicit logout, (d) light/dark/390px layout & zero console errors |

## Verification
- `npm --workspace=@moneytracker/api run test -- test/auth.test.ts`: 11/11 passed.
- `npm --workspace=@moneytracker/web run test -- src/test/authService.test.ts src/test/auth_profile_redesign.test.tsx src/test/auth_deep_linking.test.tsx src/test/primitives.test.tsx`: 124/124 passed.
- `npm test` (full monorepo): `@moneytracker/api` 89/89 passed, `@moneytracker/shared` 190/190 passed, `@moneytracker/web` 549/550 passed (1 unrelated pre-existing failure in `src/test/recurring_suggestions_card.test.tsx`).
- `npm --workspace=@moneytracker/web run lint` & `npm --workspace=@moneytracker/api run lint`: 0 errors.
- `npm run build`: `@moneytracker/shared`, `@moneytracker/api`, and `@moneytracker/web` built cleanly.
- `npx playwright test e2e/auth.spec.ts`: 9/9 passed (verified reload persistence, >15-day backdated expiry redirect to `/login`, explicit logout preserving `Last used`, light/dark/390px mobile zero overlap, and `CONSOLE_ERRORS: []`).

---
*Completed: 2026-11-27*
