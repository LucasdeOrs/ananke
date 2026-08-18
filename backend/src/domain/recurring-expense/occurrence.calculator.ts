export interface OccurrenceEligibility {
  eligible: boolean;
  occurrenceDate?: Date;
}

// Pure date math — no framework, no I/O, monthly-only (Phase 3.4 scope).
// Clamps to the last valid day of the target month when the start day
// doesn't exist there (e.g. startDate=31/01 -> 28/02 or 29/02 -> 31/03),
// the standard convention for recurring billing — never rolls over into
// the next month.
export function calculateOccurrenceDate(startDate: Date, targetMonth: number, targetYear: number): Date {
  const day = startDate.getUTCDate();
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return new Date(Date.UTC(targetYear, targetMonth - 1, clampedDay));
}

// Determines whether a recurring expense has an applicable occurrence for
// the given period, per the approved Phase 3.4 rules:
// - never before the period startDate itself belongs to;
// - never after endDate, when set;
// - never in the future relative to `today` — an Expense is a historical
//   event (docs/Domain-model.md), so nothing is materialized ahead of time,
//   even for a period the caller explicitly queried.
export function resolveOccurrence(
  startDate: Date,
  endDate: Date | undefined,
  targetMonth: number,
  targetYear: number,
  today: Date,
): OccurrenceEligibility {
  const startPeriod = startDate.getUTCFullYear() * 12 + (startDate.getUTCMonth() + 1);
  const targetPeriod = targetYear * 12 + targetMonth;
  if (targetPeriod < startPeriod) {
    return { eligible: false };
  }

  const occurrenceDate = calculateOccurrenceDate(startDate, targetMonth, targetYear);

  if (occurrenceDate.getTime() > today.getTime()) {
    return { eligible: false };
  }
  if (endDate && occurrenceDate.getTime() > endDate.getTime()) {
    return { eligible: false };
  }

  return { eligible: true, occurrenceDate };
}
