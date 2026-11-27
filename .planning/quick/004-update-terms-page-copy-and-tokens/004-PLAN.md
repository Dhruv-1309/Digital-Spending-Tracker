---
task: 004
name: Update Terms Page Copy, Taglines, and Callout Tokens
description: Sync legal page header/footer taglines to "Every rupee, accounted for.", update /terms copy to match actual PocketLog features (removing phantom friend-sharing), and soften callout borders using DESIGN.md tokens
---

# Quick Task 004: Update Terms Page Copy, Taglines, and Callout Tokens

## Objective
Update PocketLog's legal layout and Terms and Conditions page (`/terms`) so the header/footer taglines and links stay consistent across public/legal pages (`Every rupee, accounted for.`), the Terms copy accurately reflects actual app behavior (15-day sessions, 2FA, client-side passphrase-encrypted JSON backups, CSV imports, 30-day Trash recovery, and immediate Delete Account) with no phantom friend-sharing claims, and callout boxes use soft token-derived borders in both light and dark modes.

## Tasks

<task type="auto">
  <name>Sync legal header/footer taglines and links across public/legal pages</name>
  <files>
    apps/web/src/components/legal/LegalLayout.tsx,
    apps/web/src/components/help/HelpPage.tsx
  </files>
  <action>
    Update the header and footer tagline in LegalLayout.tsx (shared by /terms, /privacy, /about, /accessibility) from "Track daily. Spend clearly." to "Every rupee, accounted for.", and align footer links across LegalLayout.tsx and HelpPage.tsx (About, Terms, Privacy, Accessibility, Help) with "© {year} PocketLog · Every rupee, accounted for.".
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx src/test/help_page.test.tsx</verify>
  <done>All public/legal pages render the synced tagline and matching footer links.</done>
</task>

<task type="auto">
  <name>Update TermsPage copy and soften callout box borders with DESIGN.md tokens</name>
  <files>
    apps/web/src/components/legal/TermsPage.tsx,
    apps/web/src/test/legal_routes.test.tsx
  </files>
  <action>
    Update Summary in Plain English, Section 1 (mention encrypted JSON alongside CSV exports), Section 2 (rename to "Your Account, Sessions & What You Log" and add Sessions & Security and Encrypted Backups & CSV Imports bullets), replace Section 3 with "Acceptable Use & Security" (no friend-sharing/invitations), update Section 4 to "Account Deletion & Data Control" ("Settings", 30-day Trash recovery vs immediate Delete Account), confirm Section 5 and "November 2026", replace broken Tailwind opacity-modifier borders (border-accent/20, border-danger/20) with valid CSS color-mix token borders and tints, and update legal_routes.test.tsx assertions.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx && npm run build && npm run lint</verify>
  <done>TermsPage copy, unit tests, build, and lint pass cleanly.</done>
</task>

<task type="auto">
  <name>Verify /terms live in Chrome DevTools across dark, light, and 390px mobile</name>
  <files>
    apps/web/src/components/legal/TermsPage.tsx,
    apps/web/src/components/legal/LegalLayout.tsx
  </files>
  <action>
    Start or connect to the local web dev server and inspect /terms via Chrome DevTools MCP across dark mode, light mode, and 390px mobile viewport, confirming softened callout borders, synced taglines/links, clean Back to App navigation, and zero console errors.
  </action>
  <verify>npm --workspace=@moneytracker/web run test:a11y</verify>
  <done>Live Chrome DevTools verification and accessibility checks pass with zero console errors.</done>
</task>

---
*Created: 2026-11-28*
