import { describe, expect, it } from 'vitest';

import { DEFAULT_POLICY } from '../policy';
import { zonedWallTimeToDate } from '../time';
import { computeUsage, type UsageReservation } from '../usage';

const TZ = DEFAULT_POLICY.timeZone;
const at = (day: number, hour: number, minute = 0) =>
  zonedWallTimeToDate(2026, 3, day, hour, minute, TZ);

const NOW = at(2, 10);

function res(overrides: Partial<UsageReservation> & { id: string }): UsageReservation {
  return {
    startsAt: at(4, 10),
    endsAt: at(4, 13),
    status: 'scheduled',
    priority: 'fun',
    ...overrides,
  };
}

const base = { now: NOW, policy: DEFAULT_POLICY };

describe('computeUsage', () => {
  it('ignores cancelled and preempted reservations', () => {
    const usage = computeUsage(
      [
        res({ id: 'a', status: 'cancelled' }),
        res({ id: 'b', status: 'preempted' }),
        res({ id: 'c', status: 'scheduled' }),
      ],
      { ...base, slotStart: at(4, 14) },
    );
    expect(usage.workingWeekReservations).toBe(1);
  });

  it('counts only upcoming reservations as active', () => {
    const usage = computeUsage(
      [
        res({ id: 'past', startsAt: at(1, 10), endsAt: at(1, 13), status: 'completed' }),
        res({ id: 'future', startsAt: at(4, 10), endsAt: at(4, 13) }),
      ],
      { ...base, slotStart: at(5, 10) },
    );
    expect(usage.activeReservations).toBe(1);
  });

  it('excludes the reservation being edited', () => {
    const usage = computeUsage([res({ id: 'editing' })], {
      ...base,
      slotStart: at(4, 10),
      excludeReservationId: 'editing',
    });
    expect(usage.activeReservations).toBe(0);
    expect(usage.workingWeekReservations).toBe(0);
    expect(usage.monthFunMinutes).toBe(0);
  });

  // March 2026 opens on a Sunday: day 4 is a Wednesday, day 6 a Friday and
  // day 8 the Sunday that starts the following week.
  it('counts only daytime working-day prints in the working week', () => {
    const usage = computeUsage(
      [
        res({ id: 'workday', startsAt: at(4, 10), endsAt: at(4, 13) }),
        res({ id: 'night', startsAt: at(3, 20), endsAt: at(4, 6) }),
        res({ id: 'friday', startsAt: at(6, 10), endsAt: at(6, 13) }),
      ],
      { ...base, slotStart: at(5, 10) },
    );
    expect(usage.workingWeekReservations).toBe(1);
  });

  it('starts a fresh working week on Sunday', () => {
    const usage = computeUsage(
      [res({ id: 'lastweek', startsAt: at(4, 10), endsAt: at(4, 13) })],
      { ...base, slotStart: at(9, 10) },
    );
    expect(usage.workingWeekReservations).toBe(0);
  });

  it('charges every fun hour to the monthly budget except the night of an overnight print', () => {
    const usage = computeUsage(
      [
        // Overnight print 15:00 -> 08:00: only 15:00-17:00 is charged.
        res({ id: 'overnight', startsAt: at(4, 15), endsAt: at(5, 8) }),
        // Saturday daytime counts in full.
        res({ id: 'weekend', startsAt: at(7, 9), endsAt: at(7, 15) }),
        res({ id: 'daytime', startsAt: at(9, 9), endsAt: at(9, 12) }),
        // 13:00 -> 20:00 is not an overnight print, so its evening hours count too.
        res({ id: 'evening', startsAt: at(10, 13), endsAt: at(10, 20) }),
      ],
      { ...base, slotStart: at(11, 10) },
    );
    expect(usage.monthFunMinutes).toBe(120 + 360 + 180 + 420);
  });

  it('splits a print across the month boundary', () => {
    const usage = computeUsage(
      [
        res({
          id: 'boundary',
          startsAt: zonedWallTimeToDate(2026, 2, 28, 20, 0, TZ),
          endsAt: at(1, 14),
        }),
      ],
      { ...base, slotStart: at(10, 10) },
    );
    // 18h with 12h at night is not an overnight print, so March pays for 00:00-14:00.
    expect(usage.monthFunMinutes).toBe(14 * 60);
  });

  it('keeps the monthly budget inside the calendar month', () => {
    const usage = computeUsage(
      [
        res({
          id: 'february',
          startsAt: zonedWallTimeToDate(2026, 2, 25, 9, 0, TZ),
          endsAt: zonedWallTimeToDate(2026, 2, 25, 12, 0, TZ),
        }),
        res({ id: 'march', startsAt: at(4, 9), endsAt: at(4, 12) }),
      ],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(180);
  });

  it('does not charge work prints against the working-week quota', () => {
    const usage = computeUsage(
      [res({ id: 'work', priority: 'standard' })],
      { ...base, slotStart: at(5, 10) },
    );
    expect(usage.workingWeekReservations).toBe(0);
  });

  it('does not charge urgent prints against the working-week quota', () => {
    const usage = computeUsage(
      [res({ id: 'urgent', priority: 'urgent' })],
      { ...base, slotStart: at(5, 10) },
    );
    expect(usage.workingWeekReservations).toBe(0);
  });

  it('does not charge work or urgent prints against the monthly budget', () => {
    const usage = computeUsage(
      [
        res({ id: 'work', priority: 'standard', startsAt: at(4, 9), endsAt: at(4, 12) }),
        res({ id: 'urgent', priority: 'urgent', startsAt: at(9, 9), endsAt: at(9, 12) }),
      ],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(0);
  });

  it('still counts work and urgent prints as active reservations', () => {
    const usage = computeUsage(
      [
        res({ id: 'work', priority: 'standard', startsAt: at(4, 10), endsAt: at(4, 13) }),
        res({ id: 'urgent', priority: 'urgent', startsAt: at(5, 10), endsAt: at(5, 13) }),
      ],
      { ...base, slotStart: at(4, 10) },
    );
    expect(usage.activeReservations).toBe(2);
  });

  it('charges overrun penalties to the monthly budget', () => {
    const usage = computeUsage(
      [res({ id: 'overran', priority: 'standard', overrunPenaltyMinutes: 45 })],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(45);
  });

  it('carries a penalty-driven deficit into the next month', () => {
    const february = zonedWallTimeToDate(2026, 2, 10, 10, 0, TZ);
    const usage = computeUsage(
      [
        res({
          id: 'feb',
          priority: 'standard',
          startsAt: february,
          endsAt: new Date(february.getTime() + 60 * 60_000),
          overrunPenaltyMinutes: DEFAULT_POLICY.monthlyFunMinutesCap + 100,
        }),
      ],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(100);
  });

  it('does not carry over overage that came only from prints', () => {
    const february = zonedWallTimeToDate(2026, 2, 10, 8, 0, TZ);
    const usage = computeUsage(
      [
        res({
          id: 'feb-long',
          startsAt: february,
          endsAt: zonedWallTimeToDate(2026, 2, 12, 17, 0, TZ),
        }),
      ],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(0);
  });

  it('charges late-cancellation penalties to the monthly budget', () => {
    const usage = computeUsage(
      [res({ id: 'late', status: 'cancelled', cancelPenaltyMinutes: 90 })],
      { ...base, slotStart: at(10, 10) },
    );
    expect(usage.monthFunMinutes).toBe(90);
  });

  it('counts every overnight fun print of the month', () => {
    const usage = computeUsage(
      [
        res({ id: 'n1', startsAt: at(4, 20), endsAt: at(5, 6) }),
        res({ id: 'n2', startsAt: at(6, 20), endsAt: at(7, 6) }),
        res({ id: 'cancelled', startsAt: at(8, 20), endsAt: at(9, 6), status: 'cancelled' }),
        res({ id: 'work', startsAt: at(9, 20), endsAt: at(10, 6), priority: 'standard' }),
        res({ id: 'day', startsAt: at(4, 10), endsAt: at(4, 13) }),
      ],
      { ...base, slotStart: at(10, 20) },
    );
    expect(usage.monthOvernightPrints).toBe(2);
  });
});
