import { describe, it, expect, vi, beforeEach } from 'vitest';

const { authMock, functionsMock } = vi.hoisted(() => ({
  functionsMock: { invoke: vi.fn() },
  authMock: {
    signInWithOtp: vi.fn(),
    verifyOtp: vi.fn(),
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    refreshSession: vi.fn(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
  },
}));

vi.mock('../../supabase/client', () => ({
  supabase: { auth: authMock, functions: functionsMock },
  isSupabaseConfigured: () => true,
  openedPasswordRecoveryLink: false,
}));

import {
  AuthServiceError,
  AUTH_UNREACHABLE_MESSAGE,
  isNetworkAuthError,
  friendlyEmailCodeError,
  friendlyEmailSendError,
  friendlySmsSendError,
  friendlySignUpError,
  requestEmailCode,
  verifyEmailCode,
  signUpWithShopEmail,
  completeEmailSignupPassword,
  signInWithShopEmailPassword,
  sendAdminPasswordReset,
  sendShopPasswordResetEmail,
  updatePasswordAfterReset,
  startGoogleSignIn,
  signOutEverywhere,
  waitForEmailLinkSession,
} from '../authService';
import { captureEmailLinkLanding, parseEmailLinkLanding } from '../emailLinkLanding';

const session = {
  access_token: 'test-token',
  user: {
    id: 'user-1',
    email: 'keeper@shop.co.zm',
    phone: null,
    app_metadata: {},
  },
} as never;

beforeEach(() => {
  vi.clearAllMocks();
  captureEmailLinkLanding('', '');
  authMock.getSession.mockResolvedValue({ data: { session: null }, error: null });
  authMock.refreshSession.mockResolvedValue({ data: { session }, error: null });
  functionsMock.invoke.mockResolvedValue({ data: { ok: true, sent: true }, error: null });
});

describe('email sign-in', () => {
  it('sends a sign-in code only through send-auth-email, with no Supabase OTP call', async () => {
    const result = await requestEmailCode('  Keeper@Shop.CO.ZM ', 'turnstile-token');
    expect(result.email).toBe('keeper@shop.co.zm');
    expect(authMock.signInWithOtp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'signin', captchaToken: 'turnstile-token' },
    });
  });

  it('rejects a malformed email before any network call', async () => {
    await expect(requestEmailCode('not-an-email')).rejects.toBeInstanceOf(AuthServiceError);
    expect(authMock.signInWithOtp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).not.toHaveBeenCalled();
  });

  it('keeps the security check error from send-auth-email and does not send a code', async () => {
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({
            error: 'The security check failed. Complete it again, then try again.',
            code: 'captcha_failed',
          })
        ),
      },
    });
    await expect(requestEmailCode('keeper@shop.co.zm')).rejects.toThrow(/security check/i);
    expect(authMock.signInWithOtp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
  });

  it('says plainly when no account uses the email', async () => {
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({
            error: 'No CountUp account uses this email. Create an account first.',
            code: 'user_not_found',
          })
        ),
      },
    });
    await expect(requestEmailCode('keeper@shop.co.zm')).rejects.toThrow(/No CountUp account/i);
    expect(authMock.signInWithOtp).not.toHaveBeenCalled();
  });

  it('opens a session for a correct 6-digit code', async () => {
    authMock.verifyOtp.mockResolvedValue({ data: { session }, error: null });
    const identity = await verifyEmailCode('keeper@shop.co.zm', '123 456');
    expect(authMock.verifyOtp).toHaveBeenCalledWith({
      email: 'keeper@shop.co.zm',
      token: '123456',
      type: 'email',
    });
    expect(identity.email).toBe('keeper@shop.co.zm');
  });

  it('accepts a sign-in code created by generateLink as a magiclink code', async () => {
    authMock.verifyOtp
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'Invalid OTP', code: 'otp_expired' },
      })
      .mockResolvedValueOnce({ data: { session }, error: null });
    const identity = await verifyEmailCode('keeper@shop.co.zm', '123456');
    expect(authMock.verifyOtp).toHaveBeenNthCalledWith(1, {
      email: 'keeper@shop.co.zm',
      token: '123456',
      type: 'email',
    });
    expect(authMock.verifyOtp).toHaveBeenNthCalledWith(2, {
      email: 'keeper@shop.co.zm',
      token: '123456',
      type: 'magiclink',
    });
    expect(identity.email).toBe('keeper@shop.co.zm');
  });

  it('tries the signup type after email and magiclink fail', async () => {
    authMock.verifyOtp
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'Invalid OTP', code: 'otp_expired' },
      })
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'Invalid OTP', code: 'otp_expired' },
      })
      .mockResolvedValueOnce({ data: { session }, error: null });
    const identity = await verifyEmailCode('keeper@shop.co.zm', '123456');
    expect(authMock.verifyOtp).toHaveBeenNthCalledWith(3, {
      email: 'keeper@shop.co.zm',
      token: '123456',
      type: 'signup',
    });
    expect(identity.email).toBe('keeper@shop.co.zm');
  });

  it('refuses a short code in plain words', async () => {
    await expect(verifyEmailCode('keeper@shop.co.zm', '1234')).rejects.toThrow(/6-digit code/);
    expect(authMock.verifyOtp).not.toHaveBeenCalled();
  });

  it('tells the user when the password does not match', async () => {
    authMock.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid login credentials', code: 'invalid_credentials' },
    });
    await expect(
      signInWithShopEmailPassword('keeper@shop.co.zm', 'wrong-password')
    ).rejects.toThrow(/do not match/);
  });

  it('keeps password sign-in on Supabase with its own fresh CAPTCHA token', async () => {
    authMock.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    const identity = await signInWithShopEmailPassword(
      'keeper@shop.co.zm',
      'correct-password',
      'password-turnstile-token'
    );
    expect(authMock.signInWithPassword).toHaveBeenCalledWith({
      email: 'keeper@shop.co.zm',
      password: 'correct-password',
      options: { captchaToken: 'password-turnstile-token' },
    });
    expect(functionsMock.invoke).not.toHaveBeenCalled();
    expect(identity.email).toBe('keeper@shop.co.zm');
  });

  it('sends the sign-up code only through send-auth-email, never Supabase signUp, and sends the token once', async () => {
    const result = await signUpWithShopEmail(
      'keeper@shop.co.zm',
      'long-enough-pass',
      'signup-turnstile-token'
    );
    expect(result.needsEmailCode).toBe(true);
    expect(result.identity).toBeNull();
    expect(authMock.signUp).not.toHaveBeenCalled();
    expect(authMock.updateUser).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: {
        email: 'keeper@shop.co.zm',
        purpose: 'signup',
        captchaToken: 'signup-turnstile-token',
      },
    });
    const body = functionsMock.invoke.mock.calls[0]?.[1]?.body as Record<string, unknown>;
    expect(body).not.toHaveProperty('password');
  });

  it('keeps the security-check refusal from send-auth-email and sends no second request', async () => {
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({
            error: 'The security check failed. Complete it again, then try again.',
            code: 'captcha_failed',
          })
        ),
      },
    });
    await expect(
      signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass', 'signup-turnstile-token')
    ).rejects.toThrow(/security check/i);
    expect(authMock.signUp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
  });

  it('tells the user when the sign-up code email could not be sent', async () => {
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
    });
    await expect(signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass')).rejects.toThrow(
      /could not send the email/i
    );
    expect(authMock.signUp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
  });

  it('refuses a password shorter than 12 characters on sign-up', async () => {
    await expect(signUpWithShopEmail('keeper@shop.co.zm', 'short')).rejects.toThrow(
      /12 characters/
    );
    expect(authMock.signUp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).not.toHaveBeenCalled();
  });

  it('saves the chosen password only after the code is verified, then refreshes the session', async () => {
    authMock.updateUser.mockResolvedValue({ error: null });
    authMock.verifyOtp.mockResolvedValue({ data: { session }, error: null });
    await signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass', 'signup-turnstile-token');
    expect(authMock.updateUser).not.toHaveBeenCalled();
    expect(authMock.signUp).not.toHaveBeenCalled();
    await verifyEmailCode('keeper@shop.co.zm', '123456');
    expect(authMock.updateUser).not.toHaveBeenCalled();
    await completeEmailSignupPassword('long-enough-pass');
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'long-enough-pass' });
    expect(authMock.refreshSession).toHaveBeenCalled();
    expect(authMock.signUp).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
  });

  it('saves the optional full name in Supabase Auth user metadata without touching app metadata', async () => {
    await completeEmailSignupPassword('long-enough-pass', '  Chanda Bwalya  ');
    expect(authMock.updateUser).toHaveBeenCalledWith({
      password: 'long-enough-pass',
      data: { full_name: 'Chanda Bwalya' },
    });
  });

  it('treats same_password as success when the account already has that password', async () => {
    authMock.updateUser.mockResolvedValue({
      error: {
        message: 'New password should be different from the old password.',
        code: 'same_password',
      },
    });
    await expect(completeEmailSignupPassword('long-enough-pass')).resolves.toBeUndefined();
    expect(authMock.refreshSession).toHaveBeenCalled();
    expect(authMock.signOut).not.toHaveBeenCalled();
  });

  it('asks for a longer, stronger password when Supabase rejects a weak password', async () => {
    authMock.updateUser.mockResolvedValue({
      error: { message: 'Password should be at least 6 characters.', code: 'weak_password' },
    });
    await expect(completeEmailSignupPassword('long-enough-pass')).rejects.toThrow(
      /longer, stronger password/i
    );
  });

  it('asks for a new code when the sign-up session is missing or expired', async () => {
    authMock.updateUser.mockResolvedValue({
      error: { message: 'Auth session missing!', code: 'session_expired' },
    });
    await expect(completeEmailSignupPassword('long-enough-pass')).rejects.toThrow(
      /get a new code/i
    );
  });

  it('shows a clear message when saving the sign-up password fails and keeps the session open', async () => {
    authMock.updateUser.mockResolvedValue({
      error: { message: 'Error updating user: database error', code: 'unexpected_failure' },
    });
    await expect(completeEmailSignupPassword('long-enough-pass')).rejects.toThrow(
      /could not save your password/i
    );
    expect(authMock.signOut).not.toHaveBeenCalled();
  });

  it('refuses a short password when saving the sign-up password', async () => {
    await expect(completeEmailSignupPassword('short')).rejects.toThrow(/12 characters/);
    expect(authMock.updateUser).not.toHaveBeenCalled();
  });

  it('says passwords need at least 12 characters in plain words', () => {
    expect(friendlySignUpError('Password should be at least 12 characters')).toMatch(
      /12 characters/
    );
  });

  it('sends the reset link only through send-auth-email and shows plain words when it fails', async () => {
    await sendShopPasswordResetEmail('keeper@shop.co.zm');
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'recovery' },
    });

    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
    });
    await expect(sendShopPasswordResetEmail('keeper@shop.co.zm')).rejects.toThrow(
      /could not send the email/i
    );
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it('sends recovery and admin reset only through send-auth-email, with one CAPTCHA token', async () => {
    await sendShopPasswordResetEmail('keeper@shop.co.zm', 'turnstile-token');
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'recovery', captchaToken: 'turnstile-token' },
    });

    functionsMock.invoke.mockClear();
    await sendAdminPasswordReset('Admin@Shop.CO.ZM', 'admin-turnstile-token');
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(functionsMock.invoke).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: {
        email: 'admin@shop.co.zm',
        purpose: 'recovery',
        captchaToken: 'admin-turnstile-token',
      },
    });
  });

  it('saves a new password after the reset link and keeps the session fresh', async () => {
    authMock.updateUser.mockResolvedValue({ error: null });
    await updatePasswordAfterReset('another-long-pass');
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'another-long-pass' });
    expect(authMock.refreshSession).toHaveBeenCalled();
  });

  it('verifies a recovery token_hash only when the new password is saved', async () => {
    captureEmailLinkLanding('', '?token_hash=recovery-hash-1&type=recovery');
    authMock.verifyOtp.mockResolvedValue({ data: { session }, error: null });
    authMock.updateUser.mockResolvedValue({ error: null });

    expect(authMock.verifyOtp).not.toHaveBeenCalled();
    await updatePasswordAfterReset('another-long-pass');
    expect(authMock.verifyOtp).toHaveBeenCalledWith({
      type: 'recovery',
      token_hash: 'recovery-hash-1',
    });
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'another-long-pass' });
    expect(authMock.verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(
      authMock.updateUser.mock.invocationCallOrder[0]
    );
  });

  it('shows a friendly expired message for a used or expired recovery token_hash', async () => {
    captureEmailLinkLanding('', '?token_hash=recovery-hash-2&type=recovery');
    authMock.verifyOtp.mockResolvedValue({
      data: { session: null },
      error: { message: 'Email link is invalid or has expired', code: 'otp_expired' },
    });
    await expect(updatePasswordAfterReset('another-long-pass')).rejects.toThrow(
      /expired or was already used/i
    );
    expect(authMock.updateUser).not.toHaveBeenCalled();
  });

  it('waits for an email-link recovery session instead of failing before it is ready', async () => {
    authMock.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    let listener: ((event: string, current: unknown) => void) | undefined;
    authMock.onAuthStateChange.mockImplementation(
      (cb: (event: string, current: unknown) => void) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }
    );
    const pending = waitForEmailLinkSession(1000);
    await vi.waitFor(() => expect(listener).toBeTypeOf('function'));
    listener?.('SIGNED_IN', session);
    const identity = await pending;
    expect(identity?.email).toBe('keeper@shop.co.zm');
  });

  it('starts Google sign-in and says so when it is not set up yet', async () => {
    authMock.signInWithOAuth.mockResolvedValue({ error: null });
    await startGoogleSignIn();
    expect(authMock.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'google' })
    );

    authMock.signInWithOAuth.mockResolvedValue({
      error: { message: 'Unsupported provider', code: 'provider_not_enabled' },
    });
    await expect(startGoogleSignIn()).rejects.toThrow(/not ready yet/i);
  });

  it('signs out of every device', async () => {
    authMock.signOut.mockResolvedValue({ error: null });
    await signOutEverywhere();
    expect(authMock.signOut).toHaveBeenCalledWith({ scope: 'global' });
  });
});

describe('Google OAuth return detection', () => {
  it('detects a hash with access_token and provider_token as a Google return', () => {
    const landing = parseEmailLinkLanding(
      '#access_token=abc&refresh_token=def&provider_token=google-token&token_type=bearer',
      ''
    );
    expect(landing.kind).toBe('oauth');
  });

  it('detects a query with code as a Google return', () => {
    const landing = parseEmailLinkLanding('', '?code=auth-code-123');
    expect(landing.kind).toBe('oauth');
  });

  it('keeps recovery, signup and magiclink links classified as before', () => {
    expect(parseEmailLinkLanding('#access_token=abc&type=recovery', '')).toMatchObject({
      kind: 'recovery',
      type: 'recovery',
    });
    expect(parseEmailLinkLanding('#access_token=abc&type=signup', '')).toMatchObject({
      kind: 'signup',
      type: 'signup',
    });
    expect(parseEmailLinkLanding('', '?token_hash=magic-hash&type=magiclink')).toMatchObject({
      kind: 'email_link',
      type: 'magiclink',
      tokenHash: 'magic-hash',
    });
    expect(
      parseEmailLinkLanding(
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid',
        ''
      ).kind
    ).toBe('error');
  });

  it('classifies a Google OAuth error separately from email link errors', () => {
    expect(
      parseEmailLinkLanding('', '?error=access_denied&error_description=User+denied+access').kind
    ).toBe('oauth_error');
    expect(parseEmailLinkLanding('', '?error=server_error').kind).toBe('oauth_error');
  });
});

/**
 * A dropped connection used to be reported as a wrong password or a wrong
 * code, which sent shopkeepers to reset credentials that were never wrong.
 */
describe('network failures read as connection problems', () => {
  it('recognises the shapes browsers use for an unreachable server', () => {
    expect(isNetworkAuthError('Failed to fetch')).toBe(true);
    expect(isNetworkAuthError('TypeError: Load failed')).toBe(true);
    expect(isNetworkAuthError('NetworkError when attempting to fetch resource.')).toBe(true);
    expect(isNetworkAuthError('fetch failed')).toBe(true);
    expect(isNetworkAuthError('Invalid login credentials')).toBe(false);
    expect(isNetworkAuthError('')).toBe(false);
    expect(isNetworkAuthError(null)).toBe(false);
    expect(isNetworkAuthError(undefined)).toBe(false);
  });

  it('never blames the password when the request did not reach Supabase', async () => {
    authMock.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Failed to fetch', code: 'fetch_error' },
    });

    const failure = signInWithShopEmailPassword('keeper@shop.co.zm', 'correct-password');
    await expect(failure).rejects.toThrow(AUTH_UNREACHABLE_MESSAGE);
    await expect(failure).rejects.not.toThrow(/do not match/);
  });

  it('never blames the 6-digit code when the request did not reach Supabase', async () => {
    authMock.verifyOtp.mockResolvedValue({
      data: { session: null },
      error: { message: 'Failed to fetch', code: 'fetch_error' },
    });

    await expect(verifyEmailCode('keeper@shop.co.zm', '123456')).rejects.toThrow(
      AUTH_UNREACHABLE_MESSAGE
    );
  });

  it('never blames Google when the request did not reach Supabase', async () => {
    authMock.signInWithOAuth.mockResolvedValue({
      error: { message: 'NetworkError when attempting to fetch resource.', code: 'fetch_error' },
    });

    await expect(startGoogleSignIn()).rejects.toThrow(AUTH_UNREACHABLE_MESSAGE);
  });

  it('keeps the plain-words mappers on the connection message', () => {
    for (const mapper of [
      friendlySignUpError,
      friendlyEmailCodeError,
      friendlyEmailSendError,
      friendlySmsSendError,
    ]) {
      expect(mapper('Failed to fetch')).toBe(AUTH_UNREACHABLE_MESSAGE);
    }
  });

  it('says the connection failed when a new password cannot be saved', async () => {
    authMock.updateUser.mockResolvedValue({
      error: { message: 'Failed to fetch', code: 'fetch_error' },
    });

    await expect(updatePasswordAfterReset('another-long-pass')).rejects.toThrow(
      AUTH_UNREACHABLE_MESSAGE
    );
  });
});
