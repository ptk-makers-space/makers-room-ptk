import { describe, expect, it } from 'vitest';

import { codeMatches, generateCode, hashCode, normalizeIntelEmail } from '../intel-email';

describe('normalizeIntelEmail', () => {
  it('accepts Intel addresses and lower-cases them', () => {
    expect(normalizeIntelEmail('  Dana.Levi@Intel.com ')).toBe('dana.levi@intel.com');
    expect(normalizeIntelEmail('dana@linux.intel.com')).toBe('dana@linux.intel.com');
  });

  it('rejects anything that is not an Intel mailbox', () => {
    for (const address of [
      'dana@gmail.com',
      'dana@notintel.com',
      'dana@intel.com.example.org',
      'dana@intel.co',
      'dana@gmail.com@intel.com',
      'dana levi@intel.com',
      '@intel.com',
      'intel.com',
      '',
    ]) {
      expect(normalizeIntelEmail(address), address).toBeNull();
    }
  });
});

describe('verification codes', () => {
  it('generates six digits, keeping leading zeros', () => {
    for (let i = 0; i < 200; i += 1) expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it('matches only the code issued for that member and address', () => {
    const hash = hashCode('user-1', 'dana@intel.com', '123456');
    expect(codeMatches(hash, 'user-1', 'dana@intel.com', '123456')).toBe(true);
    expect(codeMatches(hash, 'user-1', 'dana@intel.com', '123457')).toBe(false);
    expect(codeMatches(hash, 'user-2', 'dana@intel.com', '123456')).toBe(false);
    expect(codeMatches(hash, 'user-1', 'other@intel.com', '123456')).toBe(false);
    expect(codeMatches('not-a-hash', 'user-1', 'dana@intel.com', '123456')).toBe(false);
  });
});
