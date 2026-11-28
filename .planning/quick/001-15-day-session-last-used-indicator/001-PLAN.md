---
task: 001
name: 15-Day Persistent Session and Last Used Auth Indicator
description: Enforce strict 15-day session persistence & expiry and show Last Used indicator on login
---

# Quick Task 001: 15-Day Persistent Session and Last Used Auth Indicator

## Objective
Enforce a strict 15-day (`15 * 24 * 60 * 60` seconds) persistent login session across browser restarts with automatic sign-out and `/login` redirect upon expiry, immediate revocation on Logout, and a non-PII `Last used` pill badge on the login view using locked `DESIGN.md` tokens.

## Tasks

<task type="auto">
  <name>Enforce 15-day session lifetime across client auth and API verification</name>
  <files>
    apps/web/src/services/session.ts,
    apps/web/src/services/firebase.ts,
    apps/web/src/services/auth.ts,
    apps/web/src/services/apiClient.ts,
    apps/web/src/context/authContextDef.ts,
    apps/web/src/context/AuthContext.tsx,
    apps/api/src/services/firebaseAuth.ts,
    apps/api/src/middleware/auth.ts
  </files>
  <action>
    Configure Firebase browserLocalPersistence, record session start timestamp on sign-in/sign-up, enforce 15-day max age on mount/auth change/focus/interval and server-side via decoded auth_time, revoke tokens & clear session on Logout while preserving moneytracker_last_auth_method, and redirect to /login with expiry notice when 15 days elapse.
  </action>
  <verify>npm --workspace=@moneytracker/api run test -- test/auth.test.ts && npm --workspace=@moneytracker/web run test -- src/test/authService.test.ts</verify>
  <done>15-day expiry, logout revocation, and server-side auth_time enforcement pass all unit tests.</done>
</task>

<task type="auto">
  <name>Render Last Used pill badge and session expiry notice on Login page</name>
  <files>
    apps/web/src/components/ui/TextInput.tsx,
    apps/web/src/components/auth/AuthModal.tsx
  </files>
  <action>
    Display the 15-day expiry notice banner when redirected from an expired session, and show a tasteful Forest Charcoal `Last used` pill badge anchored on the Google button ('google') or beside the Email header ('password') using locked DESIGN.md CSS tokens.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/auth_profile_redesign.test.tsx src/test/auth_deep_linking.test.tsx src/test/primitives.test.tsx</verify>
  <done>All auth UI, accessibility, and primitive unit tests pass.</done>
</task>

<task type="auto">
  <name>Verify live auth UX and session lifecycle in browser</name>
  <files>
    apps/web/src/test/authService.test.ts,
    apps/web/src/test/auth_profile_redesign.test.tsx,
    apps/api/test/auth.test.ts
  </files>
  <action>
    Test reload persistence, backdated >15-day session auto-logout to /login, explicit logout preserving Last used badge, and visual inspection of 'google' and 'password' badges in light mode, dark mode, and 390px mobile with zero console errors.
  </action>
  <verify>npm run lint && npm test && npm run build</verify>
  <done>Full lint, test, build, and live browser verification succeed.</done>
</task>

---
*Created: 2026-11-27*
