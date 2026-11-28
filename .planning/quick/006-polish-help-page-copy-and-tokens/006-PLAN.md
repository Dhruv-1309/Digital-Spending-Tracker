---
task: 006
name: Polish Help & Knowledge Base Page Copy and Tokens
description: Reconcile Trash retention to verified 30 days across /help, /terms, and /privacy, replace dev CTA copy, add theme toggle to /help header, soften callout borders with DESIGN.md tokens, and sync security accordion copy
---

# Quick Task 006: Polish Help & Knowledge Base Page Copy and Tokens

## Objective
Bring `/help` (`HelpPage.tsx`) into visual, functional, and factual parity with `/terms` and `/privacy` using locked `DESIGN.md` tokens, verified 30-day Trash retention (`TRASH_RETENTION_DAYS = 30`), user-facing bottom CTA copy with `/privacy` and `/terms` links, a dark/light theme toggle in the sticky header, and updated security accordion coverage (15-day sessions, optional TOTP 2FA, and non-recoverable AES-256-GCM backup passphrases).

## Tasks

<task type="auto">
  <name>Update HelpPage header, callout tokens, Trash retention copy, security accordion, and bottom CTA</name>
  <files>
    apps/web/src/components/help/HelpPage.tsx
  </files>
  <action>
    1. Replace bg-canvas with bg-bg transition-colors duration-200 and add the dark/light theme toggle (via useTheme + SunIcon/MoonIcon) next to Back to App in the header.
    2. Reconcile Trash retention wording from 90 days to 30 days (matching TRASH_RETENTION_DAYS = 30, listTrash, TrashModal, /terms, and /privacy).
    3. Replace broken Tailwind opacity/amber/emerald/rose callout classes and dark-mode contrast issues with locked DESIGN.md color-mix and semantic tokens (--accent-tint/--accent/--line, --warning-tint/--warning, --income-tint/--income, --danger-tint/--danger/--danger-ink, text-accent-ink on active pill).
    4. Expand the Privacy-First Architecture accordion to cover 15-day persistent sessions, optional 2FA (TOTP), and client-side AES-256-GCM passphrase-encrypted backups (noting passphrases cannot be recovered).
    5. Replace the developer-oriented bottom CTA copy with user-facing copy ("Still have questions?") and inline /privacy and /terms links alongside Return to Dashboard.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/help_page.test.tsx</verify>
  <done>HelpPage matches /terms and /privacy tokens, copy, and header/footer parity.</done>
</task>

<task type="auto">
  <name>Update help_page tests, run lint/build, and verify /help live across themes and mobile</name>
  <files>
    apps/web/src/test/help_page.test.tsx
  </files>
  <action>
    Add unit test coverage for the header theme toggle, 30-day Trash retention, security accordion (15-day sessions, 2FA TOTP, unrecoverable passphrases), and bottom CTA /privacy and /terms links. Run vitest, lint, build, and live headless Chromium verification across dark mode, light mode, and 390px mobile—expanding all accordions, exercising search and topic pills, and confirming zero console errors.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/help_page.test.tsx src/test/legal_routes.test.tsx src/test/route_focus_and_title.test.tsx src/test/a11y_axe.test.tsx && npm --workspace=@moneytracker/web run lint && npm --workspace=@moneytracker/web run build</verify>
  <done>All unit/a11y tests, lint, build, and live browser checks pass with zero console errors.</done>
</task>

---
*Created: 2026-11-28*
