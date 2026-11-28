# Quick Task 003: Post-Login Redirect, Desktop Login Header, and Tag Icon Polish — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Post-Login & Active-Session `/login` Redirect (`replace: true`)**:
   - Added `isLoginRoute()` and `options?: { replace?: boolean }` to `navigateTo()` in `apps/web/src/lib/routes.ts` so `window.history.replaceState` clears `/login` without adding a history entry.
   - Updated `apps/web/src/context/TrackerContext.tsx` (`setCurrentTab`) to use `replaceState` when navigating away from `/login`, `/signin`, or `?redirect=`.
   - Added a `useLayoutEffect` guard in `apps/web/src/components/layout/AppLayout.tsx` so authenticated users (either immediately after login or when visiting `/login` with an active 15-day session) immediately redirect to `/` or the validated internal `?redirect=` target via `replace: true`, while unsafe external `?redirect=` payloads fall back safely to `/`.
   - Updated `restoreIntendedRoute` in `apps/web/src/components/auth/AuthModal.tsx` to use `replace: true` and normalize `/login` → `/`.

2. **Remove Duplicate Desktop Login Brand Header**:
   - Added `lg:hidden` (`hidden md:flex lg:hidden`) to the right-hand form panel's PocketLog logo + tagline block in `apps/web/src/components/auth/AuthModal.tsx` so desktop shows the PocketLog lockup once in the left hero panel while mobile (`390px`) keeps the brand lockup above the form and the theme toggle stays aligned at top-right.

3. **Dashboard Top Spending Category Icon**:
   - Replaced `SparklesIcon` with `TagIcon` in `apps/web/src/components/dashboard/DashboardTab.tsx` inside the Top Spending Category card's circular badge.

## Verification
- `npm run build` & `npm run lint`: Passed with 0 TypeScript, Vite, or ESLint errors.
- `npm --workspace=@moneytracker/web run test -- src/test/auth_deep_linking.test.tsx src/test/auth_profile_redesign.test.tsx src/test/route_focus_and_title.test.tsx src/test/dashboard_redesign.test.tsx`: 4/4 files, 88/88 tests passed.
- `npx playwright test e2e/auth.spec.ts`: 10/10 passed (including `/login` → `/` and `/login?redirect=/transactions` → `/transactions` active-session redirects).
- Headless Chromium live verification (`desktop-light-auth`, `desktop-dark-auth`, `mobile-390-light-auth`, `desktop-light-app`, `desktop-dark-app`, `mobile-390-dark-app`): Verified `/login` redirects to `/`, single desktop brand lockup on `/login`, mobile brand lockup above form, `TagIcon` on Dashboard Top Spending Category, and zero console errors / zero 404 asset requests.

---
*Completed: 2026-11-28*
