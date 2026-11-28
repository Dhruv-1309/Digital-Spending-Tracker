import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useConfirm } from '../../hooks/useConfirm';
import { useToast } from '../../hooks/useToast';
import { toUserFriendlyError } from '../../lib/errorMessages';
import { validatePassword } from '../../lib/validation';
import { navigateTo } from '../../lib/routes';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/TextInput';
import {
  XIcon,
  UserIcon,
  KeyIcon,
  LockIcon,
  TrashIcon,
  EditIcon,
  SaveIcon,
  InfoIcon,
  EyeIcon,
  EyeOffIcon,
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  GoogleIcon,
  TagIcon,
  ShieldIcon,
  MailIcon,
} from '../icons';
import { CategorySettingsModal } from './CategorySettingsModal';
import { TwoFactorModal } from './TwoFactorModal';

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ProfileTab = 'account' | 'security' | 'preferences';

const PROFILE_TABS: { id: ProfileTab; label: string }[] = [
  { id: 'account', label: 'Account' },
  { id: 'security', label: 'Security' },
  { id: 'preferences', label: 'Preferences' },
];

function parseDateValue(raw?: string | null): { date: Date; dateOnly: boolean } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const localDate = new Date(Number(year), Number(month) - 1, Number(day));
    return Number.isNaN(localDate.getTime()) ? null : { date: localDate, dateOnly: true };
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : { date: parsed, dateOnly: false };
}

function formatMemberDate(raw?: string | null): string {
  const parsed = parseDateValue(raw);
  if (!parsed) return raw?.trim() || '-';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed.date);
}

function formatLastSignIn(raw?: string | null): string {
  const parsed = parseDateValue(raw);
  if (!parsed) return raw?.trim() || '-';

  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed.date);

  if (parsed.dateOnly) {
    return datePart;
  }

  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(parsed.date);

  return `${datePart}, ${timePart}`;
}

/**
 * ProfileModal
 * Three-tab settings dialog (Account | Security | Preferences) using flat sections
 * with 1px hairline dividers and locked DESIGN.md tokens.
 */
export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, updateDisplayName, updatePassword, deleteAccount, reauthenticate } = useAuth();
  const { showConfirm } = useConfirm();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ProfileTab>('account');

  // Display Name editable in place
  const [isEditingName, setIsEditingName] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [nameLoading, setNameLoading] = useState(false);

  // Change Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [passLoading, setPassLoading] = useState(false);
  const [isCategorySettingsOpen, setIsCategorySettingsOpen] = useState(false);
  const [isTwoFactorOpen, setIsTwoFactorOpen] = useState(false);
  const [is2FAEnabled, setIs2FAEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const email = user?.email || 'user@pocketlog.local';
      const saved = localStorage.getItem(`mt_2fa_${email.toLowerCase()}`);
      return saved ? JSON.parse(saved).enabled === true : false;
    } catch {
      return false;
    }
  });

  // Weekly Email Digest Opt-in state (DIFF-9)
  const [weeklyDigestOptIn, setWeeklyDigestOptIn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('mt_weekly_digest_opt_in') === 'true';
  });

  const previousFocusRef = useRef<HTMLElement | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);

  // Re-authentication state for sensitive operations (AUTH-10)
  const [reauthAction, setReauthAction] = useState<'update-password' | 'delete-account' | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [reauthLoading, setReauthLoading] = useState(false);

  // Preserve and restore focus on open/close, and reset tab state on open
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setActiveTab('account');
      setIsEditingName(false);
      setPassError(null);
      setPassSuccess(null);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  // Sync display name if user changes
  useEffect(() => {
    if (user?.displayName) {
      setDisplayName(user.displayName);
    }
  }, [user?.displayName]);

  // Sync 2FA status when user email changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const email = user?.email || 'user@pocketlog.local';
      const saved = localStorage.getItem(`mt_2fa_${email.toLowerCase()}`);
      setIs2FAEnabled(saved ? JSON.parse(saved).enabled === true : false);
    } catch {
      setIs2FAEnabled(false);
    }
  }, [user?.email, isOpen]);

  // Handle Escape key to close top-most layer only
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isCategorySettingsOpen || isTwoFactorOpen) return;
      e.preventDefault();
      if (reauthAction) {
        setReauthAction(null);
        setCurrentPassword('');
        setReauthError(null);
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isCategorySettingsOpen, isTwoFactorOpen, reauthAction]);

  if (!isOpen || !user) return null;

  const initial = (user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase();

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = PROFILE_TABS.findIndex((t) => t.id === activeTab);
    let nextIndex = currentIndex;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextIndex = (currentIndex + 1) % PROFILE_TABS.length;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      nextIndex = (currentIndex - 1 + PROFILE_TABS.length) % PROFILE_TABS.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIndex = PROFILE_TABS.length - 1;
    }

    if (nextIndex !== currentIndex) {
      const nextTab = PROFILE_TABS[nextIndex];
      setActiveTab(nextTab.id);
      const nextBtn = tabListRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${nextTab.id}"]`);
      nextBtn?.focus();
    }
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) return;

    try {
      setNameLoading(true);
      await updateDisplayName(cleanName);
      showToast('Display name updated successfully.', 'success');
      setIsEditingName(false);
    } catch (err: unknown) {
      showToast(toUserFriendlyError(err, 'Failed to update display name.'), 'error');
    } finally {
      setNameLoading(false);
    }
  };

  const handleCancelEditName = () => {
    setDisplayName(user.displayName || '');
    setIsEditingName(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (newPassword.length < 6) {
      setPassError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassError('Passwords do not match.');
      return;
    }

    const strengthCheck = validatePassword(newPassword);
    if (!strengthCheck.isValid) {
      setPassError(strengthCheck.error || 'Please choose a stronger password.');
      return;
    }

    try {
      setPassLoading(true);
      await updatePassword(newPassword);
      const msg = user.hasPassword
        ? 'Password updated successfully!'
        : 'Password set successfully! You can now log in with email.';
      setPassSuccess(msg);
      showToast(msg, 'success');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      if (
        e.code === 'auth/requires-recent-login' ||
        (e.message && e.message.includes('requires-recent-login')) ||
        (e.message && e.message.includes('sign out and sign back in'))
      ) {
        setReauthAction('update-password');
        return;
      }
      const errMsg = toUserFriendlyError(err, 'Failed to update password. Please try again.');
      setPassError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setPassLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const firstConfirm = await showConfirm(
      'Are you sure you want to delete your account?\n\nThis action is permanent and will delete all your data including transactions, custom categories, and settings.\n\nThis cannot be undone!',
      {
        title: 'Delete account',
        confirmText: 'Continue',
        variant: 'danger',
      }
    );

    if (!firstConfirm) return;

    const secondConfirm = await showConfirm(
      'Please confirm again that you want to permanently delete your account and all associated data.',
      {
        title: 'Final confirmation',
        confirmText: 'Delete account',
        variant: 'danger',
      }
    );

    if (!secondConfirm) return;

    try {
      await deleteAccount();
      onClose();
      showToast('Your account has been deleted successfully.', 'success');
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      if (
        e.code === 'auth/requires-recent-login' ||
        (e.message && e.message.includes('requires-recent-login')) ||
        (e.message && e.message.includes('sign out and sign back in'))
      ) {
        setReauthAction('delete-account');
        return;
      }
      showToast(
        toUserFriendlyError(
          err,
          'Unable to delete account right now. Please try again or re-authenticate first.',
        ),
        'error',
      );
    }
  };

  const handleConfirmReauth = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setReauthLoading(true);
      setReauthError(null);
      await reauthenticate(currentPassword);
      const action = reauthAction;
      setReauthAction(null);
      setCurrentPassword('');

      if (action === 'update-password') {
        setPassLoading(true);
        await updatePassword(newPassword);
        const msg = 'Password updated successfully!';
        setPassSuccess(msg);
        showToast(msg, 'success');
        setNewPassword('');
        setConfirmPassword('');
      } else if (action === 'delete-account') {
        await deleteAccount();
        onClose();
        showToast('Your account has been deleted successfully.', 'success');
      }
    } catch (err: unknown) {
      const msg = toUserFriendlyError(err, 'Verification failed. Please try again.');
      setReauthError(msg);
    } finally {
      setReauthLoading(false);
      setPassLoading(false);
    }
  };

  return (
    <div
      id="profileModal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-sm overflow-y-auto modal-scroll"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profileTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isCategorySettingsOpen && !isTwoFactorOpen && !reauthAction) {
          onClose();
        }
      }}
    >
      <div className="relative bg-surface rounded-modal border border-line shadow-3 w-full max-w-xl overflow-hidden my-auto max-h-[90vh] flex flex-col animate-scaleIn">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 flex items-center justify-between gap-3 bg-surface shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              id="profileAvatar"
              className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-accent-tint text-accent-link font-display text-lg sm:text-xl font-bold flex items-center justify-center border border-line-strong shrink-0"
              aria-label={`Avatar for ${user.displayName || user.email || 'user'}`}
            >
              {initial}
              <span
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-income border-2 border-surface"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0">
              <h2 id="profileTitle" className="font-display text-lg sm:text-xl font-semibold text-ink leading-tight truncate">
                Profile Settings
              </h2>
              <p id="profileEmail" className="text-xs sm:text-sm text-ink-2 truncate mt-0.5">
                {user.email || 'user@example.com'}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="closeProfileModal"
            onClick={onClose}
            aria-label="Close profile settings"
            className="w-11 h-11 -mr-2 rounded-btn flex items-center justify-center text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
          >
            <XIcon size={20} />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-5 sm:px-6 pb-3.5 border-b border-line bg-surface shrink-0">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Profile settings sections"
            onKeyDown={handleTabKeyDown}
            className="grid grid-cols-3 gap-1 bg-surface-2 border border-line rounded-btn p-1"
          >
            {PROFILE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`profile-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  data-tab={tab.id}
                  aria-selected={isSelected}
                  aria-controls={`profile-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-9 sm:h-9 px-2 rounded-chip text-xs sm:text-sm font-sans transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? 'bg-surface text-ink font-semibold shadow-1 border border-line'
                      : 'text-ink-2 font-medium hover:text-ink border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Body */}
        <div className="px-5 sm:px-6 py-4 overflow-y-auto modal-scroll flex-1">
          {activeTab === 'account' && (
            <div
              id="profile-panel-account"
              role="tabpanel"
              aria-labelledby="profile-tab-account"
              className="divide-y divide-line"
            >
              {/* Section 1: Display Name */}
              <section className="pb-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                    <UserIcon size={16} className="text-accent shrink-0" />
                    <h3>Display Name</h3>
                  </div>
                  {!isEditingName && (
                    <Button
                      type="button"
                      id="editDisplayNameBtn"
                      variant="ghost"
                      size="md"
                      onClick={() => setIsEditingName(true)}
                      icon={<EditIcon size={14} />}
                      className="text-xs h-9 px-3 text-accent-link font-medium hover:bg-accent-tint"
                    >
                      Edit
                    </Button>
                  )}
                </div>

                {!isEditingName ? (
                  <p id="profileDisplayName" className="text-sm font-medium text-ink">
                    {user.displayName || 'No display name set'}
                  </p>
                ) : (
                  <form id="displayNameForm" onSubmit={handleSaveDisplayName} className="space-y-3 pt-1">
                    <TextInput
                      id="displayNameInput"
                      type="text"
                      aria-label="Display name"
                      placeholder="Enter your display name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      autoFocus
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <Button
                        type="button"
                        id="cancelDisplayNameBtn"
                        variant="secondary"
                        size="md"
                        onClick={handleCancelEditName}
                        disabled={nameLoading}
                        className="text-xs h-9 px-3.5"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        id="saveDisplayNameBtn"
                        variant="primary"
                        size="md"
                        loading={nameLoading}
                        disabled={!displayName.trim() || nameLoading}
                        icon={<SaveIcon size={14} />}
                        className="text-xs h-9 px-4"
                      >
                        Save
                      </Button>
                    </div>
                  </form>
                )}
              </section>

              {/* Section 2: Account Information */}
              <section className="py-4 space-y-2.5">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <InfoIcon size={16} className="text-accent shrink-0" />
                  <h3>Account Information</h3>
                </div>

                <dl className="divide-y divide-line text-xs sm:text-sm">
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-ink-2 font-medium shrink-0">Email</dt>
                    <dd id="profileEmailDisplay" className="text-ink font-medium truncate text-right">
                      {user.email || '-'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-ink-2 font-medium shrink-0">Provider / Auth Method</dt>
                    <dd id="profileAuthMethod" className="text-ink font-medium capitalize text-right">
                      {user.authMethod}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-ink-2 font-medium shrink-0">Member Since</dt>
                    <dd id="profileCreatedAt" className="text-ink font-medium tabular-nums text-right">
                      {formatMemberDate(user.createdAt)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-ink-2 font-medium shrink-0">Last Sign In</dt>
                    <dd id="profileLastSignIn" className="text-ink font-medium tabular-nums text-right">
                      {formatLastSignIn(user.lastSignIn)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Section 3: Danger Zone */}
              <section id="dangerZoneSection" className="pt-4 space-y-3">
                <div className="flex items-center gap-2 text-[var(--danger-ink)] font-semibold text-sm">
                  <AlertTriangleIcon size={16} className="shrink-0" />
                  <h3>Danger Zone</h3>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                    Permanently delete your account, transactions, recurring plans, and settings. This cannot be undone.
                  </p>
                  <Button
                    type="button"
                    id="deleteAccountBtn"
                    variant="danger"
                    size="md"
                    onClick={handleDeleteAccount}
                    icon={<TrashIcon size={16} />}
                    style={{ color: 'var(--accent-ink)' }}
                    className="shrink-0 self-end sm:self-center"
                  >
                    Delete Account
                  </Button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'security' && (
            <div
              id="profile-panel-security"
              role="tabpanel"
              aria-labelledby="profile-tab-security"
              className="divide-y divide-line"
            >
              {/* Section 1: Change Password */}
              <section id="passwordSection" className="pb-5 space-y-3.5">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <KeyIcon size={16} className="text-accent shrink-0" />
                  <h3>Change Password</h3>
                </div>

                {!user.hasPassword && (
                  <div
                    id="passwordNotSet"
                    className="p-3 bg-accent-tint border border-line rounded-btn flex items-start gap-2.5 text-xs text-ink-2"
                  >
                    <AlertCircleIcon size={16} className="text-accent-link shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-ink">No password set</p>
                      <p>
                        Your account was created using Google Sign-In. Set a password to enable
                        email login.
                      </p>
                    </div>
                  </div>
                )}

                <form id="passwordForm" onSubmit={handleUpdatePassword} className="space-y-3">
                  <TextInput
                    id="newPassword"
                    label="New Password"
                    type={showNewPass ? 'text' : 'password'}
                    placeholder="Enter new password (min. 6 characters)"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    leftAddon={<LockIcon size={16} />}
                    rightAddon={
                      <button
                        type="button"
                        aria-label={showNewPass ? 'Hide password' : 'Show new password'}
                        onClick={() => setShowNewPass((prev) => !prev)}
                        className="w-8 h-8 flex items-center justify-center rounded-chip text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {showNewPass ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                      </button>
                    }
                  />

                  <TextInput
                    id="confirmPassword"
                    label="Confirm Password"
                    type={showConfirmPass ? 'text' : 'password'}
                    placeholder="Confirm new password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    leftAddon={<LockIcon size={16} />}
                    rightAddon={
                      <button
                        type="button"
                        aria-label={showConfirmPass ? 'Hide password' : 'Show confirm password'}
                        onClick={() => setShowConfirmPass((prev) => !prev)}
                        className="w-8 h-8 flex items-center justify-center rounded-chip text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {showConfirmPass ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                      </button>
                    }
                  />

                  {passError && (
                    <div
                      id="passwordError"
                      role="alert"
                      className="p-2.5 rounded-btn bg-danger-tint text-[var(--danger-ink)] text-xs font-medium border border-line flex items-center gap-2 animate-shake"
                    >
                      <AlertCircleIcon size={14} className="shrink-0" />
                      <span>{passError}</span>
                    </div>
                  )}

                  {passSuccess && (
                    <div
                      id="passwordSuccess"
                      role="status"
                      className="p-2.5 rounded-btn bg-income-tint text-accent-link text-xs font-medium border border-line flex items-center gap-2"
                    >
                      <CheckCircleIcon size={14} className="shrink-0" />
                      <span>{passSuccess}</span>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Button
                      type="submit"
                      id="updatePasswordBtn"
                      variant="primary"
                      size="md"
                      loading={passLoading}
                      disabled={passLoading || !newPassword || !confirmPassword}
                      icon={<KeyIcon size={16} />}
                    >
                      <span id="updatePasswordText">
                        {user.hasPassword ? 'Update Password' : 'Set Password'}
                      </span>
                    </Button>
                  </div>
                </form>
              </section>

              {/* Section 2: Two-Factor Authentication (2FA) */}
              <section id="twoFactorSection" className="pt-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-ink font-semibold text-sm min-w-0">
                    <ShieldIcon
                      size={16}
                      className={is2FAEnabled ? 'text-income shrink-0' : 'text-accent shrink-0'}
                    />
                    <h3>Two-Factor Authentication (2FA)</h3>
                    <Badge
                      id="twoFactorStatusBadge"
                      variant={is2FAEnabled ? 'income' : 'neutral'}
                    >
                      {is2FAEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    id="configure2FABtn"
                    variant={is2FAEnabled ? 'secondary' : 'primary'}
                    size="md"
                    onClick={() => setIsTwoFactorOpen(true)}
                    className="shrink-0"
                  >
                    {is2FAEnabled ? 'Manage 2FA' : 'Set Up 2FA'}
                  </Button>
                </div>

                <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                  Add an extra layer of defense using Time-Based One-Time Passwords (TOTP) from an authenticator app.
                </p>
              </section>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div
              id="profile-panel-preferences"
              role="tabpanel"
              aria-labelledby="profile-tab-preferences"
              className="divide-y divide-line"
            >
              {/* Section 1: Categories */}
              <section id="categorySettingsSection" className="pb-5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                    <TagIcon size={16} className="text-accent shrink-0" />
                    <h3>Categories</h3>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setIsCategorySettingsOpen(true)}
                    className="shrink-0"
                  >
                    Manage Categories
                  </Button>
                </div>
                <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                  Customize income and expense categories, rename them across your existing transactions, or delete unused categories with reassignment.
                </p>
              </section>

              {/* Section 2: Weekly Email Digest */}
              <section id="emailDigestSection" className="pt-5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                    <MailIcon size={16} className="text-accent shrink-0" />
                    <span id="weeklyDigestLabel">Weekly Email Digest</span>
                  </div>
                  <label className="relative inline-flex items-center min-h-[44px] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      id="weeklyDigestToggle"
                      aria-labelledby="weeklyDigestLabel"
                      checked={weeklyDigestOptIn}
                      onChange={(e) => {
                        const nextVal = e.target.checked;
                        setWeeklyDigestOptIn(nextVal);
                        try {
                          localStorage.setItem('mt_weekly_digest_opt_in', String(nextVal));
                        } catch {
                          // ignore storage error
                        }
                        showToast(
                          nextVal
                            ? 'Subscribed to weekly financial summary email digest.'
                            : 'Unsubscribed from weekly summary email digest.',
                          'info',
                        );
                      }}
                      className="sr-only peer"
                    />
                    <div className="relative w-11 h-6 bg-surface-2 border border-line-strong rounded-pill transition-colors duration-fast peer-checked:bg-accent peer-checked:border-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-ink-2 peer-checked:after:bg-[var(--accent-ink)] after:rounded-full after:h-[18px] after:w-[18px] after:transition-transform after:duration-fast peer-checked:after:translate-x-5" />
                  </label>
                </div>
                <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                  Receive a private Monday morning email with your past week's spending summary, current budget status, and upcoming autopay charges.
                </p>
              </section>
            </div>
          )}
        </div>

        {/* Legal Links Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-line bg-surface shrink-0 flex items-center justify-center gap-3 text-xs text-ink-2">
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onClose();
              navigateTo('/terms');
            }}
            className="hover:text-ink hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-chip px-1 py-0.5"
          >
            Terms and Conditions
          </a>
          <span aria-hidden="true">•</span>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onClose();
              navigateTo('/privacy');
            }}
            className="hover:text-ink hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-chip px-1 py-0.5"
          >
            Privacy Policy
          </a>
        </div>
      </div>

      {/* Re-authentication Dialog for Sensitive Operations (AUTH-10) */}
      {reauthAction && (
        <div
          id="reauthModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reauthTitle"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="bg-surface rounded-modal border border-line p-5 sm:p-6 shadow-3 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-accent-tint text-accent-link flex items-center justify-center shrink-0">
                <KeyIcon size={18} />
              </div>
              <div>
                <h3 id="reauthTitle" className="font-display font-semibold text-base text-ink">
                  Confirm Your Identity
                </h3>
                <p className="text-xs text-ink-2">
                  For your security, please verify your credentials to continue.
                </p>
              </div>
            </div>

            {reauthError && (
              <div
                role="alert"
                id="reauthErrorAlert"
                className="p-3 rounded-btn bg-danger-tint border border-line text-xs text-[var(--danger-ink)] font-medium"
              >
                {reauthError}
              </div>
            )}

            {user.hasPassword ? (
              <form onSubmit={handleConfirmReauth} className="space-y-3.5">
                <TextInput
                  id="currentPasswordInput"
                  label="Current Password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setReauthError(null);
                  }}
                  placeholder="Enter your current password"
                  autoFocus
                  required
                />
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => {
                      setReauthAction(null);
                      setCurrentPassword('');
                      setReauthError(null);
                    }}
                    disabled={reauthLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    id="confirmReauthBtn"
                    loading={reauthLoading}
                    disabled={reauthLoading || !currentPassword}
                  >
                    Verify & Continue
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs text-ink-2">
                  Please re-authenticate with your Google account to confirm this action.
                </p>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => {
                      setReauthAction(null);
                      setReauthError(null);
                    }}
                    disabled={reauthLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    id="confirmGoogleReauthBtn"
                    onClick={handleConfirmReauth}
                    loading={reauthLoading}
                    disabled={reauthLoading}
                    icon={<GoogleIcon size={16} />}
                  >
                    Verify with Google
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Category Settings Modal (CORE-19) */}
      {isCategorySettingsOpen && (
        <CategorySettingsModal
          isOpen={isCategorySettingsOpen}
          onClose={() => setIsCategorySettingsOpen(false)}
        />
      )}

      {/* Two-Factor Authentication Modal (AUTH-14) */}
      <TwoFactorModal
        isOpen={isTwoFactorOpen}
        onClose={() => setIsTwoFactorOpen(false)}
        userEmail={user?.email || 'user@pocketlog.local'}
        onStatusChange={(enabled) => setIs2FAEnabled(enabled)}
      />
    </div>
  );
}

export default ProfileModal;
