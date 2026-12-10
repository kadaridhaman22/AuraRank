import type { User, UserIdentity } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { requireSupabase } from '@/src/services/supabase/client';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = 'google' | 'github';

export interface LinkedAccountSummary {
  isAnonymous: boolean;
  email: string | null;
  phone: string | null;
  providers: string[];
  identities: UserIdentity[];
}

export function normalizePhoneNumber(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[\s\-().]/g, '').trim();
  if (!/^\+[1-9]\d{6,14}$/.test(cleaned)) {
    throw new Error(
      'Enter a valid mobile number with country code (for example, +919876543210).',
    );
  }
  return cleaned;
}

export function normalizeEmail(rawEmail: string): string {
  const cleaned = rawEmail.trim().toLowerCase();
  if (!cleaned) {
    throw new Error('Enter your account email address.');
  }
  if (!cleaned.includes('@')) {
    throw new Error(
      'Enter your email address (Hunter Username is a display name and cannot be used to sign in).',
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    throw new Error('Enter a valid email address.');
  }
  return cleaned;
}

export function formatAuthErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  const lower = raw.toLowerCase();

  if (lower.includes('unsupported provider') || lower.includes('provider is not enabled')) {
    return 'This sign-in provider is not enabled in Supabase yet. Configure its provider credentials in Supabase Authentication → Providers.';
  }
  if (lower.includes('manual linking is disabled')) {
    return 'Account linking is disabled in Supabase Auth settings (enable Manual Linking under Authentication → Settings).';
  }
  if (
    lower.includes('sms') &&
    (lower.includes('provider') || lower.includes('not configured') || lower.includes('disabled'))
  ) {
    return 'SMS OTP could not be sent because no SMS provider is configured in Supabase Authentication → Providers → Phone.';
  }
  if (lower.includes('phone') && lower.includes('provider') && lower.includes('disabled')) {
    return 'Phone sign-in is disabled in Supabase Authentication → Providers → Phone.';
  }
  if (lower.includes('signups not allowed for otp') || lower.includes('user not found')) {
    return 'No existing account matched that email. Use "Create an account" to verify your email first.';
  }
  if (lower.includes('identity is already linked') || lower.includes('already been registered')) {
    return 'This email, mobile number, or provider is already linked to an existing AuraRank account. Sign in with that account instead.';
  }
  if (lower.includes('email not confirmed')) {
    return 'This email is not confirmed yet. Use "Forgot password? Sign in with email code" below to verify your inbox once Email OTP is configured, or confirm the user in Supabase Auth.';
  }
  if (lower.includes('token has expired') || lower.includes('otp_expired')) {
    return 'That verification code is invalid or has expired. Request a new code and try again.';
  }
  return raw;
}

async function completeOAuthRedirectFlow(
  authorizeUrl: string,
  redirectTo: string,
) {
  const client = requireSupabase();
  const result = await WebBrowser.openAuthSessionAsync(authorizeUrl, redirectTo);
  if (result.type !== 'success' || !result.url) {
    return null;
  }

  const parsed = Linking.parse(result.url);
  const oauthError =
    typeof parsed.queryParams?.error_description === 'string'
      ? parsed.queryParams.error_description
      : typeof parsed.queryParams?.error === 'string'
        ? parsed.queryParams.error
        : null;
  if (oauthError) {
    throw new Error(oauthError);
  }

  const code = typeof parsed.queryParams?.code === 'string' ? parsed.queryParams.code : null;
  if (!code) {
    throw new Error('Authorization code missing from OAuth callback.');
  }

  const { data: sessionData, error: exchangeError } =
    await client.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return sessionData;
}

export async function signInWithEmail(rawEmail: string, password: string) {
  const client = requireSupabase();
  const email = normalizeEmail(rawEmail);
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Email sign-in failed.'));
  }
}

export async function sendEmailOtp(
  rawEmail: string,
  options: { shouldCreateUser: boolean },
) {
  const client = requireSupabase();
  const email = normalizeEmail(rawEmail);
  try {
    const { data, error } = await client.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: options.shouldCreateUser,
      },
    });
    if (error) throw error;
    return { email, data };
  } catch (err) {
    throw new Error(
      formatAuthErrorMessage(err, 'Unable to send verification code to this email.'),
    );
  }
}

export async function verifyEmailOtp(rawEmail: string, token: string) {
  const client = requireSupabase();
  const email = normalizeEmail(rawEmail);
  const code = token.trim();
  if (code.length < 6) {
    throw new Error('Enter the verification code sent to your email.');
  }
  try {
    const { data, error } = await client.auth.verifyOtp({
      email,
      token: code,
      type: 'email',
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Email verification code failed.'));
  }
}

export async function setAccountPassword(password: string) {
  const client = requireSupabase();
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  try {
    const { data, error } = await client.auth.updateUser({ password });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Unable to save account password.'));
  }
}

export async function sendPhoneOtp(rawPhone: string) {
  const client = requireSupabase();
  const phone = normalizePhoneNumber(rawPhone);
  try {
    const { data, error } = await client.auth.signInWithOtp({ phone });
    if (error) throw error;
    return { phone, data };
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Unable to send SMS OTP to this mobile number.'));
  }
}

export async function verifyPhoneOtp(rawPhone: string, token: string) {
  const client = requireSupabase();
  const phone = normalizePhoneNumber(rawPhone);
  const code = token.trim();
  if (code.length < 4) {
    throw new Error('Enter the SMS verification code sent to your mobile number.');
  }
  try {
    const { data, error } = await client.auth.verifyOtp({
      phone,
      token: code,
      type: 'sms',
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'SMS OTP verification failed.'));
  }
}

export async function signInWithPhonePassword(rawPhone: string, password: string) {
  const client = requireSupabase();
  const phone = normalizePhoneNumber(rawPhone);
  if (!password) {
    throw new Error('Enter your password.');
  }
  try {
    const { data, error } = await client.auth.signInWithPassword({
      phone,
      password,
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Mobile number sign-in failed.'));
  }
}

export async function signInWithOAuthPKCE(provider: OAuthProvider) {
  const client = requireSupabase();
  const redirectTo = Linking.createURL('auth-callback');
  if (__DEV__) {
    console.info('[AuraRank Auth] OAuth redirectTo:', redirectTo);
  }
  try {
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error) throw error;
    if (!data?.url) {
      throw new Error(`Could not obtain ${provider} authorization URL.`);
    }
    return await completeOAuthRedirectFlow(data.url, redirectTo);
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, `${provider} sign-in failed.`));
  }
}

export async function signInWithGooglePKCE() {
  return signInWithOAuthPKCE('google');
}

export async function linkOAuthIdentity(provider: OAuthProvider) {
  const client = requireSupabase();
  const redirectTo = Linking.createURL('auth-callback');
  if (__DEV__) {
    console.info('[AuraRank Auth] OAuth link redirectTo:', redirectTo);
  }
  try {
    const { data, error } = await client.auth.linkIdentity({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error) throw error;
    if (!data?.url) {
      throw new Error(`Could not obtain ${provider} account-linking URL.`);
    }
    return await completeOAuthRedirectFlow(data.url, redirectTo);
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, `Unable to connect ${provider} account.`));
  }
}

export async function requestLinkPhone(rawPhone: string) {
  const client = requireSupabase();
  const phone = normalizePhoneNumber(rawPhone);
  try {
    const { data, error } = await client.auth.updateUser({ phone });
    if (error) throw error;
    return { phone, data };
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Unable to send verification code to this number.'));
  }
}

export async function verifyLinkPhone(rawPhone: string, token: string) {
  const client = requireSupabase();
  const phone = normalizePhoneNumber(rawPhone);
  const code = token.trim();
  if (code.length < 4) {
    throw new Error('Enter the verification code sent to your mobile number.');
  }
  try {
    const { data, error } = await client.auth.verifyOtp({
      phone,
      token: code,
      type: 'phone_change',
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Unable to verify mobile number.'));
  }
}

export async function linkEmailAndPassword(rawEmail: string, password: string) {
  const client = requireSupabase();
  const email = normalizeEmail(rawEmail);
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  try {
    const { data, error } = await client.auth.updateUser({
      email,
      password,
    });
    if (error) throw error;
    return data;
  } catch (err) {
    throw new Error(formatAuthErrorMessage(err, 'Unable to link email address.'));
  }
}

export async function fetchLinkedAccountSummary(
  fallbackUser?: User | null,
): Promise<LinkedAccountSummary> {
  const client = requireSupabase();
  const [{ data: userData }, { data: idData, error: idError }] = await Promise.all([
    client.auth.getUser(),
    client.auth.getUserIdentities(),
  ]);

  const user = userData.user ?? fallbackUser ?? null;
  const identities = !idError && idData?.identities ? idData.identities : (user?.identities ?? []);
  const providers = Array.from(new Set(identities.map((id) => id.provider)));

  return {
    isAnonymous:
      Boolean(user?.is_anonymous) &&
      providers.length === 0 &&
      !user?.email?.trim() &&
      !user?.phone?.trim(),
    email: user?.email?.trim() ? user.email.trim() : null,
    phone: user?.phone?.trim() ? user.phone.trim() : null,
    providers,
    identities,
  };
}
