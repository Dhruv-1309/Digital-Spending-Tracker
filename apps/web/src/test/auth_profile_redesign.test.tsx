import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import axe from 'axe-core';
import { LazyMotion, domAnimation } from 'motion/react';
import { AuthModal } from '../components/auth/AuthModal';
import { ProfileModal } from '../components/profile/ProfileModal';
import { AuthContext, type AuthContextValue } from '../context/authContextDef';
import { ToastContext, type ToastContextValue } from '../context/toastContextDef';
import { ConfirmContext, type ConfirmContextValue } from '../context/confirmContextDef';
import type { UserProfile } from '../types';

const mockUserWithPassword: UserProfile = {
  uid: 'user_123',
  email: 'dhruv@example.com',
  displayName: 'Dhruv B',
  authMethod: 'password',
  createdAt: '2026-01-15',
  lastSignIn: '2026-11-02 22:30',
  hasPassword: true,
};

const mockUserGoogleOnly: UserProfile = {
  uid: 'user_456',
  email: 'alex@gmail.com',
  displayName: 'Alex Rivers',
  authMethod: 'google.com',
  createdAt: '2026-03-10',
  lastSignIn: '2026-11-02 18:45',
  hasPassword: false,
};

function createMockAuthContext(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    loading: false,
    signInWithEmail: vi.fn().mockResolvedValue(undefined),
    signUpWithEmail: vi.fn().mockResolvedValue(undefined),
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    sendPasswordReset: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    updateDisplayName: vi.fn().mockResolvedValue(undefined),
    updatePassword: vi.fn().mockResolvedValue(undefined),
    deleteAccount: vi.fn().mockResolvedValue(undefined),
    resendVerificationEmail: vi.fn().mockResolvedValue(undefined),
    reloadUser: vi.fn().mockResolvedValue(null),
    reauthenticate: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function createMockToastContext(overrides: Partial<ToastContextValue> = {}): ToastContextValue {
  return {
    toasts: [],
    showToast: vi.fn(),
    dismissToast: vi.fn(),
    ...overrides,
  };
}

function createMockConfirmContext(overrides: Partial<ConfirmContextValue> = {}): ConfirmContextValue {
  return {
    confirmState: {
      isOpen: false,
      title: 'Confirm',
      message: '',
      confirmText: 'Confirm',
      cancelText: 'Cancel',
      variant: 'danger',
    },
    showConfirm: vi.fn().mockResolvedValue(true),
    handleConfirm: vi.fn(),
    handleCancel: vi.fn(),
    ...overrides,
  };
}

function renderAuthModal(authContextOverrides: Partial<AuthContextValue> = {}, toastContextOverrides: Partial<ToastContextValue> = {}) {
  const authValue = createMockAuthContext(authContextOverrides);
  const toastValue = createMockToastContext(toastContextOverrides);

  const utils = render(
    <LazyMotion features={domAnimation}>
      <ToastContext.Provider value={toastValue}>
        <AuthContext.Provider value={authValue}>
          <AuthModal />
        </AuthContext.Provider>
      </ToastContext.Provider>
    </LazyMotion>
  );

  return { ...utils, authValue, toastValue };
}

function renderProfileModal({
  isOpen = true,
  onClose = vi.fn(),
  user = mockUserWithPassword,
  authContextOverrides = {},
  toastContextOverrides = {},
  confirmContextOverrides = {},
}: {
  isOpen?: boolean;
  onClose?: () => void;
  user?: UserProfile | null;
  authContextOverrides?: Partial<AuthContextValue>;
  toastContextOverrides?: Partial<ToastContextValue>;
  confirmContextOverrides?: Partial<ConfirmContextValue>;
} = {}) {
  const authValue = createMockAuthContext({ user, ...authContextOverrides });
  const toastValue = createMockToastContext(toastContextOverrides);
  const confirmValue = createMockConfirmContext(confirmContextOverrides);

  const utils = render(
    <LazyMotion features={domAnimation}>
      <ToastContext.Provider value={toastValue}>
        <ConfirmContext.Provider value={confirmValue}>
          <AuthContext.Provider value={authValue}>
            <ProfileModal isOpen={isOpen} onClose={onClose} />
          </AuthContext.Provider>
        </ConfirmContext.Provider>
      </ToastContext.Provider>
    </LazyMotion>
  );

  return { ...utils, authValue, toastValue, confirmValue, onClose };
}

describe('Phase 8: Auth Redesign Screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Auth Layout (Desktop split screen & Mobile header strip)', () => {
    beforeEach(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    it('renders desktop split screen with PocketLog branding, tagline, and PRD vision line', () => {
      renderAuthModal();

      // Brand panel exists
      expect(screen.getByText('PocketLog')).toBeInTheDocument();
      expect(screen.getAllByText('Track daily. Spend clearly.').length).toBeGreaterThanOrEqual(1);
      const desktopHiddenBrandHeader = screen.getByAltText('PocketLog').closest('div');
      expect(desktopHiddenBrandHeader).toHaveClass('lg:hidden');

      // PRD vision line: "No trackers, no bank logins."
      expect(screen.getByText('No trackers, no bank logins.')).toBeInTheDocument();

      // Solid brand panel without decorative wave image
      expect(document.getElementById('authBrandPanel')).toBeInTheDocument();
      expect(document.getElementById('authWaveImg')).not.toBeInTheDocument();
    });

    it('renders 50/50 split with 3 privacy pillars, Continue with Google above inline email + Continue, and footer toggle', () => {
      renderAuthModal();

      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Sample INR ledger preview/i)).not.toBeInTheDocument();
      expect(screen.getByText('Zero account aggregators')).toBeInTheDocument();
      expect(screen.getByText('Exact integer-paise math')).toBeInTheDocument();
      expect(screen.getByText('Offline-first sync queue')).toBeInTheDocument();

      const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
      const emailInput = screen.getByLabelText(/Email/i, { selector: 'input' });
      const continueBtn = screen.getByRole('button', { name: /^Continue$/i });
      expect(googleBtn).toBeInTheDocument();
      expect(emailInput).toBeInTheDocument();
      expect(continueBtn).toBeInTheDocument();

      // Google button sits before inline email input
      expect(
        Boolean(googleBtn.compareDocumentPosition(emailInput) & Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBe(true);

      // Password input stays hidden until Continue with valid email
      expect(screen.queryByLabelText(/Password/i, { selector: 'input' })).not.toBeInTheDocument();
      fireEvent.change(emailInput, { target: { value: 'alex@example.com' } });
      fireEvent.click(continueBtn);

      expect(screen.getByLabelText(/Password/i, { selector: 'input' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Already have an account/i })).not.toBeInTheDocument();
      expect(screen.getByText(/By continuing, you agree to our/i)).toBeInTheDocument();
    });

    it('does not show Last used badge on a fresh browser with no prior auth history', () => {
      renderAuthModal();
      expect(screen.queryByTestId('last-used-badge')).not.toBeInTheDocument();
    });

    it('shows Last used badge anchored to Google button when last method is google', () => {
      localStorage.setItem('moneytracker_last_auth_method', 'google');
      renderAuthModal();

      const badge = screen.getByTestId('last-used-badge');
      expect(badge).toHaveTextContent('Last used');
      const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
      expect(badge.parentElement).toContainElement(googleBtn);
    });

    it('shows Last used badge beside Email header when last method is password', () => {
      localStorage.setItem('moneytracker_last_auth_method', 'password');
      renderAuthModal();

      const badge = screen.getByTestId('last-used-badge');
      expect(badge).toHaveTextContent('Last used');
      const emailLabel = screen.getByText('Email');
      expect(badge.parentElement).toContainElement(emailLabel);
    });

    it('displays 15-day session expiration notice when sessionExpiredNotice is set', () => {
      renderAuthModal({
        sessionExpiredNotice: 'Your session expired after 15 days. Please sign in again.',
      });

      const notice = screen.getByTestId('session-expired-notice');
      expect(notice).toHaveTextContent('Your session expired after 15 days. Please sign in again.');
    });
  });

  describe('2. Form Behaviors & Field Controls', () => {
    it('renders unified Open your ledger copy and reveals password step with Forgot password', () => {
      renderAuthModal();

      expect(screen.getByText('Open your ledger')).toBeInTheDocument();
      expect(screen.getByText('Continue privately with Google or email.')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'alex@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      expect(screen.getByLabelText(/Password/i, { selector: 'input' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Forgot password\?/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Continue$/i })).toBeInTheDocument();
    });

    it('toggles password visibility between password and text input types', () => {
      renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'alex@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      const passwordInput = screen.getByLabelText(/Password/i, { selector: 'input' });
      expect(passwordInput).toHaveAttribute('type', 'password');

      const toggleBtn = screen.getByLabelText('Show password');
      fireEvent.click(toggleBtn);

      expect(passwordInput).toHaveAttribute('type', 'text');
      expect(screen.getByLabelText('Hide password')).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText('Hide password'));
      expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('shows inline error with shake when submitting empty email or password', async () => {
      renderAuthModal();

      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      const emailAlert = await screen.findByText('Please enter your email address.');
      expect(emailAlert).toBeInTheDocument();
      expect(document.getElementById('authError')).toHaveClass('animate-shake');

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'user@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      const passAlert = await screen.findByText('Please enter both email and password');
      expect(passAlert).toBeInTheDocument();
    });

    it('calls signInWithEmail with credentials for existing account submission', async () => {
      const { authValue } = renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'user@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
        target: { value: 'mysecretpass' },
      });

      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      await waitFor(() => {
        expect(authValue.signInWithEmail).toHaveBeenCalledWith('user@example.com', 'mysecretpass');
      });
      expect(authValue.signUpWithEmail).not.toHaveBeenCalled();
    });

    it('routes new users cleanly to signUpWithEmail when signInWithEmail reports no matching account', async () => {
      const { authValue } = renderAuthModal({
        signInWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('Incorrect email or password. Please double-check and try again.')),
      });

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'newuser@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
        target: { value: 'newpassword123' },
      });

      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      await waitFor(() => {
        expect(authValue.signInWithEmail).toHaveBeenCalledWith('newuser@example.com', 'newpassword123');
        expect(authValue.signUpWithEmail).toHaveBeenCalledWith('newuser@example.com', 'newpassword123');
      });
    });

    it('shows unified credential error when existing user enters wrong password', async () => {
      const { authValue } = renderAuthModal({
        signInWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('Incorrect email or password. Please double-check and try again.')),
        signUpWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('This email is already registered. Please sign in instead.')),
      });

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'existing@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
        target: { value: 'WrongPass123!' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      expect(
        await screen.findByText('Incorrect email or password. Please double-check and try again.'),
      ).toBeInTheDocument();
      expect(authValue.signUpWithEmail).toHaveBeenCalled();
    });

    it('rejects common blacklisted passwords and shows inline warning (AUTH-5)', async () => {
      const { authValue } = renderAuthModal({
        signInWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('Incorrect email or password. Please double-check and try again.')),
      });

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'newuser@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
        target: { value: 'password123' },
      });

      // Warning text and common label shown
      expect(await screen.findByText(/Common \/ Insecure/i)).toBeInTheDocument();
      expect(screen.getByText(/This password is too common and easily guessed/i)).toBeInTheDocument();

      // Attempting to create new account with blacklisted password blocked
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      await waitFor(() => {
        expect(authValue.signInWithEmail).toHaveBeenCalled();
      });
      expect(authValue.signUpWithEmail).not.toHaveBeenCalled();
    });

    it('rejects passwords shorter than 8 characters on new account creation (AUTH-5)', async () => {
      const { authValue } = renderAuthModal({
        signInWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('Incorrect email or password. Please double-check and try again.')),
      });

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'short@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
        target: { value: 'pass1' },
      });

      expect(await screen.findByText(/Password must be at least 8 characters long/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      await waitFor(() => {
        expect(authValue.signInWithEmail).toHaveBeenCalled();
      });
      expect(authValue.signUpWithEmail).not.toHaveBeenCalled();
    });

    it('renders full-width neutral-bordered Continue with Google button and calls signInWithGoogle', async () => {
      const { authValue } = renderAuthModal();

      const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
      expect(googleBtn).toBeInTheDocument();
      expect(googleBtn).toHaveClass('w-full');

      fireEvent.click(googleBtn);

      await waitFor(() => {
        expect(authValue.signInWithGoogle).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('3. Inline Password Reset', () => {
    it('opens password reset section inline under the form when Forgot password is clicked', () => {
      renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'user@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      expect(screen.queryByText('Enter your email to receive a password reset link:')).not.toBeInTheDocument();

      const forgotBtn = screen.getByRole('button', { name: /Forgot password\?/i });
      fireEvent.click(forgotBtn);

      expect(screen.getByText('Enter your email to receive a password reset link:')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Send Reset Link/i })).toBeInTheDocument();
    });

    it('shows error toast when sending password reset with empty email', async () => {
      const { toastValue } = renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'user@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));
      fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));

      const resetInput = document.getElementById('resetEmailInput') as HTMLInputElement;
      fireEvent.change(resetInput, { target: { value: '' } });

      const sendResetBtn = screen.getByRole('button', { name: /Send Reset Link/i });
      fireEvent.click(sendResetBtn);

      await waitFor(() => {
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Please enter your email address for password reset',
          'error'
        );
      });
    });

    it('calls sendPasswordReset and triggers success toast upon successful reset', async () => {
      const { authValue, toastValue } = renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'forgot@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));
      const sendResetBtn = screen.getByRole('button', { name: /Send Reset Link/i });
      fireEvent.click(sendResetBtn);

      await waitFor(() => {
        expect(authValue.sendPasswordReset).toHaveBeenCalledWith('forgot@example.com');
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Password reset email sent! Check your inbox.',
          'success'
        );
      });
    });
  });
});

describe('Phase 8: Profile Redesign Screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Profile Header & Avatar', () => {
    it('renders avatar circle with user initial', () => {
      renderProfileModal({ user: mockUserWithPassword });

      const avatar = document.getElementById('profileAvatar');
      expect(avatar).toBeInTheDocument();
      expect(avatar).toHaveTextContent('D'); // Dhruv B -> D

      expect(screen.getByText('Profile Settings')).toBeInTheDocument();
      expect(screen.getAllByText('dhruv@example.com').length).toBeGreaterThan(0);
    });

    it('closes modal when close button is clicked', () => {
      const { onClose } = renderProfileModal();

      const closeBtn = screen.getByLabelText('Close profile settings');
      fireEvent.click(closeBtn);
      expect(onClose).toHaveBeenCalled();
    });

    it('closes modal when Escape key is pressed', () => {
      const { onClose } = renderProfileModal();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('2. Display Name Editable In-Place', () => {
    it('shows display name in read mode and switches to editable input on Edit click', () => {
      renderProfileModal({ user: mockUserWithPassword });

      expect(screen.getByText('Dhruv B')).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Enter your display name')).not.toBeInTheDocument();

      const editBtn = screen.getByRole('button', { name: /Edit/i });
      fireEvent.click(editBtn);

      const nameInput = screen.getByPlaceholderText('Enter your display name');
      expect(nameInput).toBeInTheDocument();
      expect(nameInput).toHaveValue('Dhruv B');

      expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Cancel/i })).toBeInTheDocument();
    });

    it('cancels edit without changing name when Cancel is clicked', () => {
      renderProfileModal({ user: mockUserWithPassword });

      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      const nameInput = screen.getByPlaceholderText('Enter your display name');

      fireEvent.change(nameInput, { target: { value: 'Something Else' } });
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

      expect(screen.queryByPlaceholderText('Enter your display name')).not.toBeInTheDocument();
      expect(screen.getByText('Dhruv B')).toBeInTheDocument();
    });

    it('saves new display name and shows success toast when Save is clicked', async () => {
      const { authValue, toastValue } = renderProfileModal({ user: mockUserWithPassword });

      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      const nameInput = screen.getByPlaceholderText('Enter your display name');

      fireEvent.change(nameInput, { target: { value: 'Dhruv Bharadwaj' } });
      fireEvent.click(screen.getByRole('button', { name: /Save/i }));

      await waitFor(() => {
        expect(authValue.updateDisplayName).toHaveBeenCalledWith('Dhruv Bharadwaj');
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Display name updated successfully.',
          'success'
        );
      });
    });
  });

  describe('3. Registration Metadata and Provider Read-Only Rows', () => {
    it('displays email, provider, and formatted local dates as read-only rows', () => {
      renderProfileModal({
        user: {
          ...mockUserWithPassword,
          createdAt: 'Tue, 09 Dec 2025 10:00:00 GMT',
          lastSignIn: 'Thu, 26 Nov 2026 09:40:00 GMT',
        },
      });

      expect(screen.getByText('Account Information')).toBeInTheDocument();
      expect(screen.getByText('password')).toBeInTheDocument();
      expect(screen.queryByText('Click Edit to change')).not.toBeInTheDocument();
      expect(document.getElementById('profileCreatedAt')?.textContent).not.toContain('GMT');
      expect(document.getElementById('profileLastSignIn')?.textContent).not.toContain('GMT');
      expect(screen.getByText('9 Dec 2025')).toBeInTheDocument();
    });

    it('formats YYYY-MM-DD and local timestamp strings cleanly', () => {
      renderProfileModal({ user: mockUserWithPassword });

      expect(screen.getByText('15 Jan 2026')).toBeInTheDocument();
      expect(screen.getByText('2 Nov 2026, 10:30 PM')).toBeInTheDocument();
    });
  });

  describe('4. Change Password & 2FA (Security Tab)', () => {
    it('shows No password set notice for Google-only users without password', () => {
      renderProfileModal({ user: mockUserGoogleOnly });

      fireEvent.click(screen.getByRole('tab', { name: /Security/i }));

      expect(screen.getByText('No password set')).toBeInTheDocument();
      expect(screen.getByText(/Your account was created using Google Sign-In/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Set Password/i })).toBeInTheDocument();
    });

    it('validates password minimum length and matching passwords', async () => {
      renderProfileModal({ user: mockUserWithPassword });

      fireEvent.click(screen.getByRole('tab', { name: /Security/i }));

      const newPassInput = screen.getByLabelText(/^New Password/i);
      const confirmPassInput = screen.getByLabelText(/^Confirm Password/i);

      // Short password
      fireEvent.change(newPassInput, { target: { value: '123' } });
      fireEvent.change(confirmPassInput, { target: { value: '123' } });
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

      expect(await screen.findByText('Password must be at least 6 characters long.')).toBeInTheDocument();

      // Mismatch
      fireEvent.change(newPassInput, { target: { value: 'secret123' } });
      fireEvent.change(confirmPassInput, { target: { value: 'different123' } });
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

      expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    });

    it('updates password and displays success message on matching valid input', async () => {
      const { authValue, toastValue } = renderProfileModal({ user: mockUserWithPassword });

      fireEvent.click(screen.getByRole('tab', { name: /Security/i }));

      const newPassInput = screen.getByLabelText(/^New Password/i);
      const confirmPassInput = screen.getByLabelText(/^Confirm Password/i);

      fireEvent.change(newPassInput, { target: { value: 'newsecurepass123' } });
      fireEvent.change(confirmPassInput, { target: { value: 'newsecurepass123' } });
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

      await waitFor(() => {
        expect(authValue.updatePassword).toHaveBeenCalledWith('newsecurepass123');
        expect(toastValue.showToast).toHaveBeenCalledWith('Password updated successfully!', 'success');
      });
    });

    it('handles auth/requires-recent-login by prompting for re-authentication and retrying (AUTH-10)', async () => {
      const updatePasswordMock = vi
        .fn()
        .mockRejectedValueOnce({ code: 'auth/requires-recent-login' })
        .mockResolvedValueOnce(undefined);
      const reauthMock = vi.fn().mockResolvedValue(undefined);

      const { toastValue } = renderProfileModal({
        user: mockUserWithPassword,
        authContextOverrides: {
          updatePassword: updatePasswordMock,
          reauthenticate: reauthMock,
        },
      });

      fireEvent.click(screen.getByRole('tab', { name: /Security/i }));

      const newPassInput = screen.getByLabelText(/^New Password/i);
      const confirmPassInput = screen.getByLabelText(/^Confirm Password/i);

      fireEvent.change(newPassInput, { target: { value: 'brandnewpass123' } });
      fireEvent.change(confirmPassInput, { target: { value: 'brandnewpass123' } });
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

      // Re-authentication prompt should open
      expect(await screen.findByRole('dialog', { name: /Confirm Your Identity/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Current Password/i)).toBeInTheDocument();

      // Enter current password and submit
      fireEvent.change(screen.getByLabelText(/Current Password/i), {
        target: { value: 'currentPass123!' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Continue/i }));

      await waitFor(() => {
        expect(reauthMock).toHaveBeenCalledWith('currentPass123!');
        expect(updatePasswordMock).toHaveBeenCalledTimes(2);
        expect(toastValue.showToast).toHaveBeenCalledWith('Password updated successfully!', 'success');
      });
    });

    it('shows 2FA section with inline status badge next to the title', () => {
      renderProfileModal({ user: mockUserWithPassword });

      fireEvent.click(screen.getByRole('tab', { name: /Security/i }));

      const title = screen.getByText('Two-Factor Authentication (2FA)');
      const badge = document.getElementById('twoFactorStatusBadge');
      expect(title).toBeInTheDocument();
      expect(badge).toHaveTextContent('Disabled');
      expect(badge?.parentElement).toContainElement(title);
      expect(screen.getByRole('button', { name: /Set Up 2FA/i })).toBeInTheDocument();
    });
  });

  describe('4b. Tabs & Preferences Tab', () => {
    it('supports switching all 3 tabs and opening Manage Categories & toggling Weekly Email Digest', () => {
      const { toastValue } = renderProfileModal({ user: mockUserWithPassword });

      const accountTab = screen.getByRole('tab', { name: 'Account' });
      const securityTab = screen.getByRole('tab', { name: 'Security' });
      const prefsTab = screen.getByRole('tab', { name: 'Preferences' });

      expect(accountTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'profile-panel-account');

      fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' });
      expect(securityTab).toHaveAttribute('aria-selected', 'true');

      fireEvent.click(prefsTab);
      expect(prefsTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByText('Categories')).toBeInTheDocument();
      expect(screen.getByText('Weekly Email Digest')).toBeInTheDocument();

      // Open Manage Categories
      fireEvent.click(screen.getByRole('button', { name: /Manage Categories/i }));
      expect(screen.getByText('Expense Categories')).toBeInTheDocument();

      // Toggle Weekly Email Digest
      const digestToggle = document.getElementById('weeklyDigestToggle') as HTMLInputElement;
      expect(digestToggle).toBeInTheDocument();
      fireEvent.click(digestToggle);
      expect(toastValue.showToast).toHaveBeenCalledWith(
        'Subscribed to weekly financial summary email digest.',
        'info',
      );
    });

    it('passes axe-core accessibility checks across all 3 ProfileModal tabs', async () => {
      const { container } = renderProfileModal({ user: mockUserWithPassword });

      let results = await axe.run(container);
      expect(results.violations).toEqual([]);

      fireEvent.click(screen.getByRole('tab', { name: 'Security' }));
      results = await axe.run(container);
      expect(results.violations).toEqual([]);

      fireEvent.click(screen.getByRole('tab', { name: 'Preferences' }));
      results = await axe.run(container);
      expect(results.violations).toEqual([]);
    });
  });

  describe('5. Danger Zone & Account Deletion', () => {
    it('renders Danger Zone card with Delete Account button', () => {
      renderProfileModal({ user: mockUserWithPassword });

      expect(screen.getByText('Danger Zone')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Delete Account/i })).toBeInTheDocument();
    });

    it('executes 2-step ConfirmDialog and calls deleteAccount on confirmation', async () => {
      const { authValue, confirmValue, toastValue, onClose } = renderProfileModal({
        user: mockUserWithPassword,
      });

      const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
      fireEvent.click(deleteBtn);

      await waitFor(() => {
        expect(confirmValue.showConfirm).toHaveBeenCalledTimes(2);
        expect(authValue.deleteAccount).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalled();
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Your account has been deleted successfully.',
          'success'
        );
      });
    });

    it('aborts deletion if user cancels the first confirmation', async () => {
      const { authValue, confirmValue } = renderProfileModal({
        user: mockUserWithPassword,
        confirmContextOverrides: {
          showConfirm: vi.fn().mockResolvedValue(false), // User clicks cancel
        },
      });

      const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
      fireEvent.click(deleteBtn);

      await waitFor(() => {
        expect(confirmValue.showConfirm).toHaveBeenCalledTimes(1);
        expect(authValue.deleteAccount).not.toHaveBeenCalled();
      });
    });

    it('prompts for re-authentication on deleteAccount if auth/requires-recent-login occurs (AUTH-10)', async () => {
      const deleteAccountMock = vi
        .fn()
        .mockRejectedValueOnce({ code: 'auth/requires-recent-login' })
        .mockResolvedValueOnce(undefined);
      const reauthMock = vi.fn().mockResolvedValue(undefined);

      const { toastValue, onClose } = renderProfileModal({
        user: mockUserWithPassword,
        authContextOverrides: {
          deleteAccount: deleteAccountMock,
          reauthenticate: reauthMock,
        },
      });

      const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
      fireEvent.click(deleteBtn);

      // Re-authentication modal opens
      expect(await screen.findByRole('dialog', { name: /Confirm Your Identity/i })).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Current Password/i), {
        target: { value: 'passwordVerification123' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Continue/i }));

      await waitFor(() => {
        expect(reauthMock).toHaveBeenCalledWith('passwordVerification123');
        expect(deleteAccountMock).toHaveBeenCalledTimes(2);
        expect(onClose).toHaveBeenCalled();
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Your account has been deleted successfully.',
          'success'
        );
      });
    });
  });

  describe('6. Full Keyboard Paths & Accessibility', () => {
    it('supports full keyboard submission of sign in form with Enter key', async () => {
      const { authValue } = renderAuthModal();

      const emailInput = screen.getByLabelText(/Email/i, { selector: 'input' });

      emailInput.focus();
      expect(document.activeElement).toBe(emailInput);
      fireEvent.change(emailInput, { target: { value: 'keyuser@example.com' } });

      const form = document.getElementById('authForm');
      fireEvent.submit(form!);

      const passwordInput = screen.getByLabelText(/Password/i, { selector: 'input' });
      passwordInput.focus();
      expect(document.activeElement).toBe(passwordInput);
      fireEvent.change(passwordInput, { target: { value: 'password123' } });

      fireEvent.submit(form!);

      await waitFor(() => {
        expect(authValue.signInWithEmail).toHaveBeenCalledWith('keyuser@example.com', 'password123');
      });
    });

    it('submits new email sign up via keyboard with Enter when no existing account matches', async () => {
      const { authValue } = renderAuthModal({
        signInWithEmail: vi
          .fn()
          .mockRejectedValue(new Error('Incorrect email or password. Please double-check and try again.')),
      });

      const emailInput = screen.getByLabelText(/Email/i, { selector: 'input' });
      fireEvent.change(emailInput, { target: { value: 'newkey@example.com' } });

      const form = document.getElementById('authForm');
      fireEvent.submit(form!);

      const passwordInput = screen.getByLabelText(/Password/i, { selector: 'input' });
      fireEvent.change(passwordInput, { target: { value: 'securepass123' } });

      fireEvent.submit(form!);

      await waitFor(() => {
        expect(authValue.signUpWithEmail).toHaveBeenCalledWith('newkey@example.com', 'securepass123');
      });
    });

    it('keyboard path through inline password reset form', async () => {
      const { authValue, toastValue } = renderAuthModal();

      fireEvent.change(screen.getByLabelText(/Email/i, { selector: 'input' }), {
        target: { value: 'user@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

      const forgotBtn = screen.getByRole('button', { name: /Forgot password\?/i });
      forgotBtn.focus();
      fireEvent.click(forgotBtn);

      const resetInput = document.getElementById('resetEmailInput') as HTMLInputElement;
      expect(resetInput).toBeInTheDocument();
      resetInput.focus();
      fireEvent.change(resetInput, { target: { value: 'resetkey@example.com' } });

      const resetForm = resetInput.closest('form');
      expect(resetForm).toBeInTheDocument();
      fireEvent.submit(resetForm!);

      await waitFor(() => {
        expect(authValue.sendPasswordReset).toHaveBeenCalledWith('resetkey@example.com');
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Password reset email sent! Check your inbox.',
          'success'
        );
      });
    });

    it('keyboard path through profile editing and deletion', async () => {
      const { authValue, confirmValue, toastValue } = renderProfileModal({
        user: mockUserWithPassword,
      });

      // Edit display name
      const editBtn = screen.getByRole('button', { name: /Edit/i });
      editBtn.focus();
      fireEvent.click(editBtn);

      const nameInput = screen.getByPlaceholderText('Enter your display name');
      nameInput.focus();
      fireEvent.change(nameInput, { target: { value: 'Keyboard Name' } });

      const nameForm = document.getElementById('displayNameForm');
      fireEvent.submit(nameForm!);

      await waitFor(() => {
        expect(authValue.updateDisplayName).toHaveBeenCalledWith('Keyboard Name');
      });

      // Delete account
      const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
      deleteBtn.focus();
      fireEvent.click(deleteBtn);

      await waitFor(() => {
        expect(confirmValue.showConfirm).toHaveBeenCalledTimes(2);
        expect(authValue.deleteAccount).toHaveBeenCalled();
        expect(toastValue.showToast).toHaveBeenCalledWith(
          'Your account has been deleted successfully.',
          'success'
        );
      });
    });
  });

  describe('7. Viewport Responsiveness (390px mobile & 1440px desktop)', () => {
    it('applies responsive 50/50 split classes and max-w-[360px] form constraint', () => {
      renderAuthModal();

      const brandPanel = document.getElementById('authBrandPanel');
      expect(brandPanel).toBeInTheDocument();
      // On mobile: w-full, border-b; on desktop (md): md:w-1/2, md:border-b-0, md:border-r
      expect(brandPanel).toHaveClass('w-full');
      expect(brandPanel).toHaveClass('md:w-1/2');
      expect(brandPanel).toHaveClass('border-b');
      expect(brandPanel).toHaveClass('md:border-b-0');
      expect(brandPanel).toHaveClass('md:border-r');

      const formArea = document.getElementById('authForm')?.closest('.md\\:w-1\\/2');
      expect(formArea).toBeInTheDocument();
      expect(document.getElementById('authForm')?.closest('.max-w-\\[360px\\]')).toBeInTheDocument();
    });

    it('profile modal dialog is responsive with max-width and scrollable container', () => {
      renderProfileModal({ user: mockUserWithPassword });

      const modalDialog = document.getElementById('profileModal');
      expect(modalDialog).toHaveClass('fixed', 'inset-0', 'p-4', 'sm:p-6');

      const modalPanel = modalDialog?.querySelector('.max-w-xl');
      expect(modalPanel).toBeInTheDocument();
      expect(modalPanel).toHaveClass('w-full', 'max-w-xl', 'max-h-[90vh]');
    });
  });
});
