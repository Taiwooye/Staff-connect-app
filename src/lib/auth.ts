import { resetRecordsSession } from './records';
import type { Profile, ProviderProfile, Role } from './store';
import { supabase } from './supabase';

/**
 * Email + password accounts in the shared StaffConnect Supabase project.
 * The profile is kept in the user's metadata so signing in on any device
 * restores the account without asking the onboarding questions again.
 */

export type SignedInAccount = { role: Role; profile: Profile; providerProfile?: ProviderProfile };

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const MIN_PASSWORD = 6;

const offline = 'Sign-in is not available right now. Please try again later.';

function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Wrong email or password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link we sent.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'An account with this email already exists. Go back and sign in instead.';
  return message;
}

/** The photo stays on the device: it is too large for account metadata. */
function storableProfile({ photo: _p, ...rest }: Profile) {
  return rest;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  role: Role,
  profile: Profile,
): Promise<{ error?: string; needsConfirmation?: boolean }> {
  if (!supabase) return { error: offline };
  // Leave any earlier anonymous/demo session before creating the real account.
  await supabase.auth.signOut().catch(() => {});
  resetRecordsSession();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { account_type: role, display_name: profile.name, profile: storableProfile(profile) } },
  });
  if (error) return { error: friendly(error.message) };
  // Supabase returns a user with no identities when the email is already taken.
  if (data.user && data.user.identities?.length === 0) return { error: friendly('already registered') };
  return { needsConfirmation: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<{ error: string } | SignedInAccount> {
  if (!supabase) return { error: offline };
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error || !data.user) return { error: friendly(error?.message ?? 'Wrong email or password.') };
  resetRecordsSession();

  const meta = (data.user.user_metadata ?? {}) as {
    account_type?: string;
    display_name?: string;
    full_name?: string;
    profile?: Profile;
    provider_profile?: ProviderProfile;
  };

  let profile = meta.profile;
  let role: Role | undefined = meta.account_type === 'provider' ? 'provider' : meta.account_type === 'client' ? 'client' : undefined;

  if (!profile) {
    // Fall back to the contact details kept in the company records.
    const { data: row } = await supabase.from('contact_details').select('*').eq('user_id', data.user.id).maybeSingle();
    if (row) {
      profile = {
        name: row.full_name,
        phone: row.phone ?? '',
        state: row.state,
        area: row.area,
        address: row.address ?? undefined,
        landmark: row.landmark ?? undefined,
      };
      role ??= row.account_type === 'provider' ? 'provider' : 'client';
    }
  }

  if (!profile) {
    const name = meta.display_name ?? meta.full_name;
    if (!name) {
      await supabase.auth.signOut().catch(() => {});
      return { error: 'We could not find your StaffConnect details. Please sign up to finish setting up your account.' };
    }
    profile = { name, phone: '', state: 'Lagos', area: '' };
  }

  return { role: role ?? 'client', profile, providerProfile: meta.provider_profile };
}

/** Saves the pro's setup to their account so it is restored on sign-in. */
export async function saveProviderToAccount(providerProfile: ProviderProfile) {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous) return;
  await supabase.auth.updateUser({ data: { provider_profile: providerProfile } }).catch(() => {});
}

export async function signOutAccount() {
  resetRecordsSession();
  if (supabase) await supabase.auth.signOut().catch(() => {});
}
