# Quick Task 005: Polish Privacy Policy Page Copy and Tokens — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Callout Box & Badge Styling (`PrivacyPage.tsx`)**:
   - Updated the `Privacy First — No Trackers, No Data Selling` callout box to match `/terms`'s `Summary in Plain English` box using `bg-[color-mix(in_srgb,var(--accent-tint)_60%,var(--surface))]` and `border-[color-mix(in_srgb,var(--accent)_22%,var(--line))]` with `text-accent` on `ShieldIcon`.
   - Added `shrink-0` to numbered section badges (`1`–`5`) so multi-line headings stay circular on `390px` mobile viewports.

2. **Section 1 Alignment (`PrivacyPage.tsx`)**:
   - Under **Account Details**, documented optional Two-Factor Authentication (TOTP) configuration if enabled.
   - Under **Device Storage**, explicitly documented: (a) local offline cache (`IndexedDB` and `localStorage`), (b) 15-day persistent session state, and (c) the non-sensitive `Last used` sign-in method flag (`google` or `password` only—no email or credentials).

3. **Section 3 Infrastructure Verification (`PrivacyPage.tsx`)**:
   - Verified active providers in `apps/api/src/config/index.ts`, `apps/api/src/services/weeklyDigestService.ts`, `apps/api/src/routes/authRoutes.ts`, `apps/web/src/components/auth/TurnstileWidget.tsx`, `render.yaml`, and `vercel.json`.
   - Listed Firebase Authentication (Google Cloud), PostgreSQL Database & Cloud Hosting (Render & Vercel), Cloudflare Turnstile (when enabled), and optional Transactional Email Delivery (Resend or SendGrid, when configured for weekly spending digests).

4. **Section 4 & Section 5 Updates (`PrivacyPage.tsx`)**:
   - Added **client-side AES-256-GCM passphrase-encrypted JSON backups** alongside **CSV exports**, clarifying local browser encryption and non-recoverable passphrases.
   - Added 30-day **Trash** recovery for soft-deleted transactions and updated `Profile Settings → Delete Account` to `Settings → Delete Account`.
   - Updated Section 5 (**Contact**) with direct links to `mailto:support@pocketlog.app` (matching `FeedbackModal.tsx`) and `/help` (**Help & Knowledge Base**).

5. **Tests (`legal_routes.test.tsx`)**:
   - Expanded `PrivacyPage (/privacy)` assertions in `apps/web/src/test/legal_routes.test.tsx` to cover TOTP 2FA, 15-day session state, `Last used` flag, Resend/SendGrid, AES-256-GCM encrypted backups, 30-day Trash retention, `Settings → Delete Account`, `support@pocketlog.app`, and `/help`.

## Files Modified
| File | Action | Description |
|------|--------|-------------|
| `apps/web/src/components/legal/PrivacyPage.tsx` | Modified | Aligned callout styling with `/terms`, updated Sections 1–5 copy and contact links |
| `apps/web/src/test/legal_routes.test.tsx` | Modified | Expanded `/privacy` unit test coverage |

## Verification
- `npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx src/test/help_page.test.tsx src/test/route_focus_and_title.test.tsx src/test/a11y_axe.test.tsx`: 4/4 files, 45/45 tests passed.
- `npm --workspace=@moneytracker/web run lint`: Passed with 0 errors (64 pre-existing warnings).
- `npm --workspace=@moneytracker/web run build`: `tsc -b && vite build` succeeded cleanly.
- Headless Chromium live verification on `http://localhost:5181/privacy` vs `/terms` across desktop light (`1280x800`), desktop dark (`1280x800`), and mobile (`390x844` dark & light): confirmed exact computed callout color parity (`parityLightMatch: true`, `parityDarkMatch: true`), zero horizontal overflow, valid `mailto:support@pocketlog.app` link, clean `Back to App` navigation, and zero console/page errors.

---
*Completed: 2026-11-28*
