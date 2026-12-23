import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

export const CODE_LENGTH = 6;
export const CODE_TTL_MINUTES = 15;
/** Wrong guesses allowed against one code before a new one must be requested. */
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_SENDS_PER_HOUR = 5;

// Anchored on both sides so look-alikes such as intel.com.example.org or
// notintel.com cannot pass. Sub-domains of intel.com are accepted.
const INTEL_EMAIL = /^[a-z0-9._%+'-]+@([a-z0-9-]+\.)*intel\.com$/;

/** The address lower-cased, or null when it is not an Intel mailbox. */
export function normalizeIntelEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return email.length <= 254 && INTEL_EMAIL.test(email) ? email : null;
}

export function generateCode(): string {
  return String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
}

/** Bound to the member and address so a code cannot be replayed for another one. */
export function hashCode(userId: string, email: string, code: string): string {
  return createHash('sha256').update(`${userId}\n${email}\n${code}`).digest('hex');
}

export function codeMatches(
  expectedHash: string,
  userId: string,
  email: string,
  code: string,
): boolean {
  const expected = Buffer.from(expectedHash, 'hex');
  const actual = Buffer.from(hashCode(userId, email, code), 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
