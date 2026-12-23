import { isEmailConfigured } from '@/lib/supabase/env';
import type { ProfileRow } from '@/lib/supabase/types';

/**
 * Members must confirm an Intel address before booking, but only where the
 * deployment can email them a code. Until a mail provider is configured the
 * requirement stays off rather than locking everyone out.
 */
export function isIntelVerificationEnforced(): boolean {
  return isEmailConfigured();
}

/** True when the member may book as far as Intel email verification is concerned. */
export function isIntelVerified(profile: Pick<ProfileRow, 'intel_verified_at'>): boolean {
  return !isIntelVerificationEnforced() || Boolean(profile.intel_verified_at);
}
