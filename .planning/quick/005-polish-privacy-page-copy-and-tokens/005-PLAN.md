---
task: 005
name: Polish Privacy Policy Page Copy and Tokens
description: Match /privacy callout styling to /terms DESIGN.md tokens, align Section 1 and Section 3 with actual app/backend features, sync Section 4 deletion/backup copy, and add direct contact links in Section 5
---

# Quick Task 005: Polish Privacy Policy Page Copy and Tokens

## Objective
Bring PocketLog's Privacy Policy page (`/privacy`) into visual and factual parity with `/terms` and locked `DESIGN.md` tokens, accurately reflecting TOTP 2FA, 15-day sessions, the non-sensitive `Last used` sign-in flag, active infrastructure/email providers, AES-256-GCM encrypted backups, 30-day Trash retention, `Settings → Delete Account`, and actionable support contact links.

## Tasks

<task type="auto">
  <name>Update PrivacyPage styling and copy across callout and Sections 1–5</name>
  <files>
    apps/web/src/components/legal/PrivacyPage.tsx
  </files>
  <action>
    Update PrivacyPage callout box to match /terms Summary box (color-mix accent-tint/surface background and accent/line hairline border, text-accent icon), add shrink-0 to numbered section badges, document optional TOTP 2FA and device storage (a) offline IndexedDB/localStorage cache, (b) 15-day session state, (c) non-sensitive Last used flag (google or password only), align Section 3 with verified backend/frontend providers (Firebase Auth, Vercel/Render PostgreSQL hosting, Cloudflare Turnstile, optional Resend/SendGrid weekly digest), sync Section 4 with client-side AES-256-GCM JSON backups + CSV exports, 30-day Trash recovery, and Settings -> Delete Account, and link Section 5 to support@pocketlog.app and /help.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx</verify>
  <done>PrivacyPage renders accurate copy and matches /terms callout tokens.</done>
</task>

<task type="auto">
  <name>Expand legal_routes tests, run lint/build, and verify /privacy live</name>
  <files>
    apps/web/src/test/legal_routes.test.tsx
  </files>
  <action>
    Add unit test assertions in legal_routes.test.tsx for PrivacyPage's updated Section 1, 3, 4, and 5 copy and contact links, run vitest + lint + build, and verify /privacy live in headless Chromium across dark mode, light mode, and 390px mobile with zero console errors.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx src/test/route_focus_and_title.test.tsx src/test/a11y_axe.test.tsx && npm --workspace=@moneytracker/web run lint && npm --workspace=@moneytracker/web run build</verify>
  <done>All tests, lint, build, and live browser checks pass with zero console errors.</done>
</task>

---
*Created: 2026-11-28*
