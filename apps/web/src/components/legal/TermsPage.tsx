import { LegalLayout } from './LegalLayout';
import { AlertTriangleIcon, InfoIcon } from '../icons';

export interface TermsPageProps {
  onBack?: () => void;
}

export function TermsPage({ onBack }: TermsPageProps) {
  return (
    <LegalLayout
      title="Terms and Conditions"
      subtitle="Simple, transparent terms outlining how PocketLog operates, user responsibilities, and acceptable use."
      lastUpdated="November 2026"
      onBack={onBack}
    >
      {/* Overview Card */}
      <div className="p-4 rounded-btn bg-[color-mix(in_srgb,var(--accent-tint)_60%,var(--surface))] border border-[color-mix(in_srgb,var(--accent)_22%,var(--line))] flex items-start gap-3 text-ink">
        <InfoIcon size={20} className="text-accent shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <strong className="block text-ink font-semibold mb-1">
            Summary in Plain English
          </strong>
          PocketLog is a free, privacy-first personal project for tracking INR (₹) spending and
          recurring bills, provided &ldquo;as-is&rdquo;; you own your data, are responsible for
          your account and backup passphrases, and can delete your account anytime.
        </div>
      </div>

      {/* Section 1: Personal Project & As-Is Availability */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            1
          </span>
          Personal Project &amp; &ldquo;As-Is&rdquo; Availability
        </h2>
        <p>
          PocketLog is developed and maintained as an independent personal project to
          provide an intuitive, privacy-first personal finance tracker without banking lock-in.
          The service is provided on an <strong>&ldquo;as-is&rdquo;</strong> and{' '}
          <strong>&ldquo;as-available&rdquo;</strong> basis without warranties of any kind,
          express or implied.
        </p>
        <p>
          Because this is a personal project, there is no uptime guarantee, service level
          agreement (SLA), or promise of uninterrupted service. While we strive to maintain
          high availability and data integrity through local-first offline caching and database
          backups, we are not liable for any temporary downtime, service interruptions, or
          connectivity delays. We encourage you to make periodic backups of your transactions
          using the built-in CSV export or passphrase-encrypted JSON backup feature.
        </p>
        <p>
          <strong>Not Financial Advice:</strong> All calculations, in-line arithmetic totals,
          monthly budget pacing indicators, 7-day moving averages, and money runway projections
          are generated algorithmically based on your logged entries. They are provided solely
          for personal budgeting and informational convenience, and do not constitute certified
          financial, accounting, investment, or tax advice.
        </p>
      </section>

      {/* Section 2: Account, Sessions & What You Log */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            2
          </span>
          Your Account, Sessions &amp; What You Log
        </h2>
        <p>
          You are solely responsible for keeping your login credentials confidential and for all
          activities that occur under your account.
        </p>
        <p>
          You have full control over what financial figures, categories, notes, and descriptions
          you log:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>No Banking Credentials:</strong> PocketLog does <em>not</em> connect to
            banking APIs, scrape bank portals, or require bank logins. For your security, you
            must never enter sensitive financial credentials (such as bank passwords, UPI PINs,
            or payment card CVVs) into notes or transaction descriptions.
          </li>
          <li>
            <strong>Accurate Entries &amp; Math:</strong> You are responsible for the accuracy of
            the numbers and in-line arithmetic expressions you enter. Recurring autopay
            schedules will record transactions automatically according to the rules and amounts
            you configure.
          </li>
          <li>
            <strong>Sessions &amp; Security:</strong> Sessions persist for up to 15 days for
            convenience unless you sign out; you are responsible for signing out on shared
            devices and safeguarding your password and 2FA authenticator.
          </li>
          <li>
            <strong>Encrypted Backups &amp; CSV Imports:</strong> Passphrase-encrypted backups
            use client-side encryption&mdash;we never store your passphrase, so lost passphrases
            cannot be recovered. You are responsible for reviewing transactions imported from
            bank statement CSVs.
          </li>
        </ul>
      </section>

      {/* Section 3: Acceptable Use & Security */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            3
          </span>
          Acceptable Use &amp; Security
        </h2>
        <div className="p-3.5 rounded-btn bg-[color-mix(in_srgb,var(--danger-tint)_60%,var(--surface))] border border-[color-mix(in_srgb,var(--danger)_24%,var(--line))] flex items-start gap-2.5 my-2">
          <AlertTriangleIcon size={18} className="text-[var(--danger-ink)] shrink-0 mt-0.5" />
          <p className="text-xs text-ink leading-relaxed">
            <strong>Security and fair use:</strong> PocketLog is built for personal finance
            tracking. Attempting to disrupt the service, bypass security controls, or exploit
            import and API endpoints is strictly prohibited.
          </p>
        </div>
        <p>You agree not to use PocketLog or any of its features to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Abuse, overload, or reverse-engineer the API, or run automated scrapers, bots, or
            scripts against the service.
          </li>
          <li>
            Bypass or tamper with rate limits, authentication checks, or bot protection
            mechanisms.
          </li>
          <li>Impersonate another person, entity, or email address.</li>
          <li>
            Upload malicious, corrupted, or specially crafted files (such as tampered CSVs or
            backup payloads) designed to exploit or disrupt the app.
          </li>
        </ul>
        <p className="font-medium text-ink">
          Violation of these rules can and will result in immediate, permanent account removal
          without prior notice.
        </p>
      </section>

      {/* Section 4: Account Deletion & Data Control */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            4
          </span>
          Account Deletion &amp; Data Control
        </h2>
        <p>
          We respect your autonomy. You have the right to recover accidentally deleted items or
          permanently erase your account and all data associated with it at any time.
        </p>
        <p>
          Soft-deleted transactions move to <strong>Trash</strong>, where they can be recovered
          for <strong>30 days</strong> before permanent removal. To close your account
          completely, open <strong>Settings</strong>, click <strong>Delete Account</strong>, and
          confirm&mdash;this permanently erases your account, profile, transactions, custom
          categories, monthly budget limits, and autopay plans immediately from both our database
          and your local browser cache. You may also request account deletion by contacting the
          administrator, and we will fulfill your request promptly.
        </p>
      </section>

      {/* Section 5: Updates to These Terms */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            5
          </span>
          Updates to These Terms
        </h2>
        <p>
          As PocketLog evolves with new features or performance improvements, we may update
          these terms. When updates occur, the &ldquo;Last updated&rdquo; date at the top of
          this page will be revised. Continued use of the application constitutes acceptance of
          the updated terms.
        </p>
      </section>
    </LegalLayout>
  );
}

export default TermsPage;
