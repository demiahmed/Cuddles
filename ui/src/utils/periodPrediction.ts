import { PeriodStats } from '@/types';

function startOfDay(d: Date) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export type CyclePhase = 'Menstrual' | 'Follicular' | 'Ovulation' | 'Luteal';

export interface PeriodPrediction {
  avgCycle: number;
  avgPeriodLen: number;
  /** 0-based day within the current cycle, wraps via modulo if cycles were missed */
  cycleDay: number;
  cyclesElapsed: number;
  /** Next occurrence rolled forward past any missed cycles — always in the future */
  nextOccurrence: Date;
  daysUntilNext: number;
  fertileStartDate: Date;
  fertileEndDate: Date;
  phase: CyclePhase;
}

/**
 * Derives an always-current period prediction from stats, rolling `last_period_start`
 * forward by whole cycles instead of trusting the backend's single-cycle-ahead
 * `predicted_next`, which goes stale (and can land in the past) once cycles are missed.
 */
export function getPeriodPrediction(
  stats: Pick<PeriodStats, 'avg_cycle' | 'avg_period_length' | 'last_period_start'> | null
): PeriodPrediction | null {
  const avgCycle = stats?.avg_cycle ? Math.round(stats.avg_cycle) : null;
  const avgPeriodLen = stats?.avg_period_length ? Math.round(stats.avg_period_length) : 5;
  const lastStart = stats?.last_period_start ? startOfDay(new Date(stats.last_period_start)) : null;

  if (!avgCycle || !lastStart || isNaN(lastStart.getTime())) {
    return null;
  }

  const today = startOfDay(new Date());
  const diffDays = Math.floor((today.getTime() - lastStart.getTime()) / 86400000);
  const cycleDay = ((diffDays % avgCycle) + avgCycle) % avgCycle;

  const cyclesElapsed = Math.floor(diffDays / avgCycle);
  const nextOccurrence = new Date(lastStart);
  nextOccurrence.setDate(nextOccurrence.getDate() + (cyclesElapsed + 1) * avgCycle);
  const daysUntilNext = Math.round((nextOccurrence.getTime() - today.getTime()) / 86400000);

  const fertileStart = avgCycle - 16;
  const fertileEnd = avgCycle - 12;
  const inFertileWindow = cycleDay >= fertileStart && cycleDay <= fertileEnd;
  const inPeriod = cycleDay < avgPeriodLen;
  const phase: CyclePhase = inPeriod
    ? 'Menstrual'
    : inFertileWindow
    ? 'Ovulation'
    : cycleDay < fertileStart
    ? 'Follicular'
    : 'Luteal';

  const fertileStartDate = new Date(lastStart);
  fertileStartDate.setDate(fertileStartDate.getDate() + fertileStart + cyclesElapsed * avgCycle);
  const fertileEndDate = new Date(fertileStartDate);
  fertileEndDate.setDate(fertileEndDate.getDate() + (fertileEnd - fertileStart));

  return {
    avgCycle,
    avgPeriodLen,
    cycleDay,
    cyclesElapsed,
    nextOccurrence,
    daysUntilNext,
    fertileStartDate,
    fertileEndDate,
    phase,
  };
}
