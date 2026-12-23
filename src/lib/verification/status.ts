import { isVerificationEmailConfigured } from '@/lib/supabase/env';
import type { ProfileRow } from '@/lib/supabase/types';

/**
 * Members must confirm an Intel address before booking, but only where the
 * deployment can email them a code. Until a sending mailbox is configured the
 * requirement stays off rather than locking everyone out.
 */
export function isIntelVerificationEnforced(): boolean {
  return isVerificationEmailConfigured();
}

/** True when the member may book as far as Intel email verification is concerned. */
export function isIntelVerified(profile: Pick<ProfileRow, 'intel_verified_at'>): boolean {
  return !isIntelVerificationEnforced() || Boolean(profile.intel_verified_at);
}
