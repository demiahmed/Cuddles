import { PeriodStats } from '@/types';
import { getPeriodPrediction } from '@/utils/periodPrediction';

interface SpecialMessageProps {
  periodStats: PeriodStats | null;
}

export default function SpecialMessage({ periodStats }: SpecialMessageProps) {
  const prediction = getPeriodPrediction(periodStats);
  if (!prediction) {
    return null;
  }
  const { avgCycle, avgPeriodLen, cycleDay, nextOccurrence, daysUntilNext, fertileStartDate, fertileEndDate, phase } = prediction;

  const fertileStart = avgCycle - 16;
  const fertileEnd = avgCycle - 12;

  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // Timeline bar geometry (percent of the cycle width) — every number here is real, not decorative.
  const periodPct = (avgPeriodLen / avgCycle) * 100;
  const fertilePct = ((fertileEnd - fertileStart + 1) / avgCycle) * 100;
  const fertileOffsetPct = (fertileStart / avgCycle) * 100;
  const markerPct = (cycleDay / avgCycle) * 100;

  const headline = daysUntilNext > 0 ? `${daysUntilNext}` : daysUntilNext === 0 ? '0' : `${Math.abs(daysUntilNext)}`;
  const headlineUnit = daysUntilNext === 0 ? 'today' : daysUntilNext < 0 ? 'days overdue' : daysUntilNext === 1 ? 'day' : 'days';

  return (
    <div className="mt-3.5 rounded-[22px] border border-app-border px-5 pt-[18px] pb-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">Next period</p>
      <div className="flex items-baseline gap-2 mt-1">
        <span className="font-display text-[64px] font-extrabold leading-[0.85] tracking-tight text-ink">
          {headline}
        </span>
        <span className="text-lg font-bold text-accent pb-1.5">{headlineUnit}</span>
      </div>

      <div className="mt-3.5">
        <div className="relative h-2.5 rounded-full bg-app-surface2 overflow-hidden">
          <div className="absolute top-0 bottom-0 rounded-full bg-period" style={{ left: '0%', width: `${periodPct}%` }} />
          <div className="absolute top-0 bottom-0 rounded-full bg-ovulation" style={{ left: `${fertileOffsetPct}%`, width: `${fertilePct}%` }} />
          <div className="absolute top-1/2 w-[3px] h-4 -mt-2 -ml-px rounded-sm bg-ink" style={{ left: `${markerPct}%` }} />
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-[9.5px] font-semibold text-ink-faint">Day 1</span>
          <span className="text-[9.5px] font-semibold text-ink-faint">Day {avgCycle}</span>
        </div>
      </div>

      <p className="text-sm font-bold text-ink mt-3">
        Day {cycleDay + 1} of {avgCycle} &middot; <span className="text-accent">{phase}</span>
      </p>

      <div className="flex gap-3.5 mt-3.5 pt-3.5 border-t border-app-border">
        <div className="flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-faint">Fertile Window</p>
          <p className="text-sm font-bold text-ovulation mt-0.5">{fmt(fertileStartDate)}&ndash;{fmt(fertileEndDate)}</p>
        </div>
        <div className="w-px bg-app-border" />
        <div className="flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-faint">Predicted</p>
          <p className="text-sm font-bold text-period mt-0.5">{fmt(nextOccurrence)}</p>
        </div>
      </div>
    </div>
  );
}
