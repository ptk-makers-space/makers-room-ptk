import 'server-only';

import type { SessionContext } from '@/lib/bookings/service';
import { createAdminClient } from '@/lib/supabase/admin';

import { sendIntelVerificationEmail } from './email';
import {
  CODE_TTL_MINUTES,
  MAX_CODE_ATTEMPTS,
  MAX_SENDS_PER_HOUR,
  RESEND_COOLDOWN_SECONDS,
  codeMatches,
  generateCode,
  hashCode,
  normalizeIntelEmail,
} from './intel-email';
import { isIntelVerificationEnforced } from './status';

const HOUR_MS = 60 * 60 * 1000;

type Failure = { ok: false; message: string };

/**
 * Email a fresh code to the member's Intel address. Requesting again replaces
 * the previous code, so only the latest email works.
 */
export async function requestIntelCode(
  session: SessionContext,
  rawEmail: string,
  now: Date = new Date(),
): Promise<{ ok: true; email: string } | Failure> {
  if (!isIntelVerificationEnforced()) {
    return { ok: false, message: 'Email verification is not switched on yet.' };
  }
  if (session.profile.intel_verified_at) {
    return { ok: false, message: 'Your Intel email is already confirmed.' };
  }

  const email = normalizeIntelEmail(rawEmail);
  if (!email) {
    return { ok: false, message: 'Enter your Intel address, e.g. first.last@intel.com.' };
  }

  const admin = createAdminClient();

  const { data: taken, error: takenError } = await admin
    .from('profiles')
    .select('id')
    .eq('intel_email', email)
    .neq('id', session.userId)
    .limit(1);
  if (takenError) return { ok: false, message: takenError.message };
  if (taken && taken.length > 0) {
    return {
      ok: false,
      message:
        'This Intel address is already linked to another account. Sign in with that account, or ask a makerspace admin for help.',
    };
  }

  const { data: existing, error: loadError } = await admin
    .from('intel_email_verifications')
    .select('send_count, send_window_started_at, last_sent_at')
    .eq('user_id', session.userId)
    .maybeSingle();
  if (loadError) return { ok: false, message: loadError.message };

  let sendCount = 1;
  let windowStartedAt = now;
  if (existing) {
    const sinceLastMs = now.getTime() - new Date(existing.last_sent_at).getTime();
    if (sinceLastMs < RESEND_COOLDOWN_SECONDS * 1000) {
      const wait = Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - sinceLastMs) / 1000);
      return { ok: false, message: `Wait ${wait} seconds before asking for another code.` };
    }
    const windowStart = new Date(existing.send_window_started_at);
    if (now.getTime() - windowStart.getTime() < HOUR_MS) {
      if (existing.send_count >= MAX_SENDS_PER_HOUR) {
        return { ok: false, message: 'Too many codes requested. Try again in an hour.' };
      }
      sendCount = existing.send_count + 1;
      windowStartedAt = windowStart;
    }
  }

  const code = generateCode();
  const { error: saveError } = await admin.from('intel_email_verifications').upsert({
    user_id: session.userId,
    email,
    code_hash: hashCode(session.userId, email, code),
    expires_at: new Date(now.getTime() + CODE_TTL_MINUTES * 60_000).toISOString(),
    attempts: 0,
    send_count: sendCount,
    send_window_started_at: windowStartedAt.toISOString(),
    last_sent_at: now.toISOString(),
  });
  if (saveError) return { ok: false, message: saveError.message };

  try {
    await sendIntelVerificationEmail(email, code);
  } catch (cause) {
    console.error('Intel verification email failed', cause);
    return { ok: false, message: 'We could not send the email. Try again in a minute.' };
  }

  return { ok: true, email };
}

/** Check the emailed code and, when it matches, mark the member as verified. */
export async function confirmIntelCode(
  session: SessionContext,
  code: string,
  now: Date = new Date(),
): Promise<{ ok: true; email: string } | Failure> {
  const admin = createAdminClient();

  const { data: pending, error: loadError } = await admin
    .from('intel_email_verifications')
    .select('email, code_hash, expires_at, attempts')
    .eq('user_id', session.userId)
    .maybeSingle();
  if (loadError) return { ok: false, message: loadError.message };
  if (!pending) return { ok: false, message: 'Ask for a code first.' };
  if (new Date(pending.expires_at).getTime() <= now.getTime()) {
    return { ok: false, message: 'That code has expired. Ask for a new one.' };
  }
  if (pending.attempts >= MAX_CODE_ATTEMPTS) {
    return { ok: false, message: 'Too many wrong attempts. Ask for a new code.' };
  }

  // Spend the attempt before comparing, so parallel guesses cannot exceed the limit.
  const { data: spent, error: spendError } = await admin
    .from('intel_email_verifications')
    .update({ attempts: pending.attempts + 1 })
    .eq('user_id', session.userId)
    .eq('attempts', pending.attempts)
    .select('user_id');
  if (spendError) return { ok: false, message: spendError.message };
  if (!spent || spent.length === 0) return { ok: false, message: 'Please try again.' };

  if (!codeMatches(pending.code_hash, session.userId, pending.email, code)) {
    const left = MAX_CODE_ATTEMPTS - (pending.attempts + 1);
    return {
      ok: false,
      message:
        left > 0
          ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.`
          : 'Too many wrong attempts. Ask for a new code.',
    };
  }

  const { error: verifyError } = await admin
    .from('profiles')
    .update({ intel_email: pending.email, intel_verified_at: now.toISOString() })
    .eq('id', session.userId);
  if (verifyError) {
    return {
      ok: false,
      message:
        verifyError.code === '23505'
          ? 'This Intel address is already linked to another account.'
          : verifyError.message,
    };
  }

  await admin.from('intel_email_verifications').delete().eq('user_id', session.userId);
  return { ok: true, email: pending.email };
}
