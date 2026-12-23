import type { SchedulingPolicy } from './types';

/**
 * House rules for MakersRoom PTK.
 *
 * Every value here is also stored in the `policy_settings` table so admins can
 * tune the rules without a redeploy; this object is the fallback/default and
 * the single source of truth for the shape of a policy.
 */
export const DEFAULT_POLICY: SchedulingPolicy = {
  timeZone: 'Asia/Jerusalem',

  slotGranularityMinutes: 5,
  minReservationMinutes: 30,
  // Back-to-back bookings are allowed; admins may add a gap from the admin page.
  bufferMinutes: 0,

  // Prints are never capped for length. Past this we suggest running overnight.
  longPrintThresholdMinutes: 5 * 60,

  overnightStartHour: 17,
  overnightEndHour: 8,
  overnightCoverageRatio: 0.7,

  primeTimeStartHour: 8,
  primeTimeEndHour: 17,

  // Sunday .. Thursday.
  workingDays: [0, 1, 2, 3, 4],
  maxPrintsPerWorkingWeek: 1,
  // Fun prints: 10h a month across every hour of the week, plus one overnight
  // print whose night hours are free. Neither limit is ever waived.
  monthlyFunMinutesCap: 10 * 60,
  maxOvernightPrintsPerMonth: 1,
  maxActiveReservations: 5,

  lateCancelHours: 3,
  lateCancelPenaltyRatio: 0.5,

  urgentRequiresJustification: true,

  // Urgent work jobs bump hobby prints, never other work.
  preemptibleBy: {
    urgent: ['fun'],
    standard: [],
    fun: [],
  },
  allowPreemptInProgress: false,
};

export const PRIORITY_LABELS: Record<string, string> = {
  urgent: 'Urgent work',
  standard: 'Work',
  fun: 'Fun',
};

/** Merge a partial policy (e.g. from the DB) over the defaults. */
export function resolvePolicy(overrides?: Partial<SchedulingPolicy> | null): SchedulingPolicy {
  if (!overrides) return DEFAULT_POLICY;
  return {
    ...DEFAULT_POLICY,
    ...overrides,
    preemptibleBy: { ...DEFAULT_POLICY.preemptibleBy, ...(overrides.preemptibleBy ?? {}) },
  };
}
