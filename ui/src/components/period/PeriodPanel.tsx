import { PeriodStats } from '@/types';
import { getPeriodPrediction } from '@/utils/periodPrediction';
import CycleChart from './CycleChart';

interface PeriodPanelProps {
  stats: PeriodStats | null;
}

export default function PeriodPanel({ stats }: PeriodPanelProps) {
  if (!stats) {
    return <div className="text-ink-faint text-sm py-8 text-center">Loading…</div>;
  }

  const avgDuration =
    stats.durations.length > 0
      ? (
          stats.durations.reduce((sum, d) => sum + d.duration_days, 0) /
          stats.durations.length
        ).toFixed(1)
      : 'N/A';

  const prediction = getPeriodPrediction(stats);

  const statCard = (label: string, value: string, color: string) => (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4">
      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint mb-1">{label}</p>
      <p className={`font-display text-xl font-bold ${color}`}>{value}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {statCard('Avg cycle length', stats.avg_cycle ? `${stats.avg_cycle} days` : 'N/A', 'text-ink')}
        {statCard('Avg period duration', `${avgDuration} days`, 'text-period')}
        {statCard('Next period', prediction ? prediction.nextOccurrence.toLocaleDateString('en-GB') : 'N/A', 'text-ovulation')}
      </div>
      <CycleChart stats={stats} />
    </div>
  );
}
