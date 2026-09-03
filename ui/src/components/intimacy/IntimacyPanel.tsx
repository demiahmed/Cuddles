import { SexStats } from '@/types';
import { useEffect, useState } from 'react';
import IntimacyChart from './IntimacyChart';
import TimeDistributionChart from './TimeDistributionChart';

interface IntimacyPanelProps {
  stats: SexStats | null;
}

interface MonthlyEntry {
  month: string;
  count: number;
  month_key: string;
}

interface TimeDistribution {
  morning: number;
  afternoon: number;
  evening: number;
  night: number;
  missing: number;
}

export default function IntimacyPanel({ stats }: IntimacyPanelProps) {
  const [monthlyData, setMonthlyData] = useState<MonthlyEntry[]>([]);
  const [timeDistribution, setTimeDistribution] = useState<TimeDistribution>({
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
    missing: 0
  });

  useEffect(() => {
    const fetchMonthlyData = async () => {
      try {
        const response = await fetch('/api/stats/sex/monthly');
        if (response.ok) {
          const data = await response.json();
          setMonthlyData(data);
        }
      } catch (error) {
        console.error('Failed to fetch monthly intimacy data:', error);
      }
    };

    const fetchTimeDistribution = async () => {
      try {
        const response = await fetch('/api/stats/sex/time-distribution');
        if (response.ok) {
          const data = await response.json();
          setTimeDistribution(data);
        }
      } catch (error) {
        console.error('Failed to fetch time distribution data:', error);
      }
    };

    fetchMonthlyData();
    fetchTimeDistribution();
  }, []);

  if (!stats) {
    return <div className="text-ink-faint text-sm py-8 text-center">Loading…</div>;
  }

  const statCard = (
    label: string,
    value: string | number,
    subtitle?: string | null,
    color: string = 'text-intimacy',
  ) => (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4">
      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint mb-1">{label}</p>
      <p className={`font-display text-xl font-bold ${color}`}>{value}</p>
      {subtitle && <p className="text-xs text-ink-faint mt-0.5">{subtitle}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-1">
        {statCard('Total entries', stats.total, null, 'text-ink')}
        {statCard('Days since last', stats.days_since_last, null, 'text-ovulation')}
        {statCard('Longest streak (with)', `${stats.longest_with} days`, stats.longest_with_period || null, 'text-intimacy')}
        {statCard('Longest streak (without)', stats.longest_without ? `${stats.longest_without} days` : 'N/A', stats.longest_without_period || null, 'text-ink')}
        {statCard('Avg time between', isFinite(stats.avg_gap_days) ? `${stats.avg_gap_days.toFixed(1)} days` : 'N/A', null, 'text-wellness')}
        {statCard('Avg per week', isFinite(stats.entries_per_week) ? stats.entries_per_week.toFixed(1) : 'N/A', null, 'text-ink')}
        {statCard('Avg per month', isFinite(stats.entries_per_month) ? stats.entries_per_month.toFixed(1) : 'N/A', null, 'text-ink')}
        {statCard('Avg satisfaction', stats.avg_satisfaction != null && isFinite(Number(stats.avg_satisfaction)) ? `${Number(stats.avg_satisfaction).toFixed(1)}/5` : 'N/A', null, 'text-wellness')}
        {statCard('Most common time', stats.most_common_time ?? 'N/A', null, 'text-intimacy')}
      </div>
      <IntimacyChart monthlyData={monthlyData} />
      <TimeDistributionChart distribution={timeDistribution} />
    </div>
  );
}