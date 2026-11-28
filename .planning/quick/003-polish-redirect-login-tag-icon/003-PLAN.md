---
task: 003
name: Post-Login Redirect, Desktop Login Header, and Tag Icon Polish
description: Redirect authenticated users off /login with replace:true, hide duplicate desktop login header with lg:hidden, and replace Top Spending Category sparkle icon with TagIcon
---

# Quick Task 003: Post-Login Redirect, Desktop Login Header, and Tag Icon Polish

## Objective
Ensure authenticated users never render the Dashboard under `/login` (redirecting immediately with `replace: true` to `/` or a validated internal `?redirect=` target), hide the duplicate desktop brand header on `/login` with `lg:hidden`, and replace the remaining `SparklesIcon` on the Dashboard Top Spending Category card with `TagIcon`.

## Tasks

<task type="auto">
  <name>Fix post-login and active-session /login redirect using replace: true</name>
  <files>
    apps/web/src/lib/routes.ts,
    apps/web/src/context/TrackerContext.tsx,
    apps/web/src/components/layout/AppLayout.tsx,
    apps/web/src/components/auth/AuthModal.tsx
  </files>
  <action>
    Add replace option to navigateTo and isLoginRoute helper, ensure TrackerContext replaces history when leaving /login or ?redirect=, and redirect authenticated users in AppLayout and AuthModal immediately to / or the validated internal target with replace: true.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/auth_deep_linking.test.tsx src/test/route_focus_and_title.test.tsx</verify>
  <done>Authenticated users visiting /login or completing login are immediately redirected to / or validated target via replaceState.</done>
</task>

<task type="auto">
  <name>Hide duplicate desktop brand header on /login and swap Top Spending Category icon to TagIcon</name>
  <files>
    apps/web/src/components/auth/AuthModal.tsx,
    apps/web/src/components/dashboard/DashboardTab.tsx
  </files>
  <action>
    Add lg:hidden to the right-hand form panel brand block in AuthModal.tsx and replace SparklesIcon with TagIcon in DashboardTab.tsx's Top Spending Category card.
  </action>
  <verify>npm run build && npm run lint</verify>
  <done>Desktop /login shows brand lockup once, mobile keeps brand lockup above the form, and Dashboard uses TagIcon.</done>
</task>

<task type="auto">
  <name>Update tests and verify /login redirect, light/dark, and 390px mobile live</name>
  <files>
    apps/web/src/test/auth_deep_linking.test.tsx,
    apps/web/src/test/dashboard_redesign.test.tsx,
    e2e/auth.spec.ts
  </files>
  <action>
    Add unit and E2E assertions for /login -> / redirect when authenticated, run tests/build, and verify in headless Chromium across light mode, dark mode, and 390px mobile with zero console errors.
  </action>
  <verify>npm test && npx playwright test e2e/auth.spec.ts</verify>
  <done>All new and existing checks pass and live browser verification confirms clean URL bar and UI.</done>
</task>

---
*Created: 2026-11-28*
