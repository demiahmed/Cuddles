'use client';

import { WellnessSummary, WellnessEntry } from '@/types/wellness';

interface Props {
  summary: WellnessSummary;
  entries: WellnessEntry[];
}

function StatCard({
  label, value, sub, color = 'pink',
}: {
  label: string; value: string | number | null; sub?: string; color?: string;
}) {
  const textMap: Record<string, string> = {
    pink: 'text-accent', amber: 'text-wellness', violet: 'text-intimacy',
    indigo: 'text-ovulation', green: 'text-wellness', red: 'text-period', cyan: 'text-ovulation',
  };

  return (
    <div className="rounded-xl border border-app-border bg-app-surface p-3">
      <p className="text-[11px] font-medium text-ink-faint mb-1">{label}</p>
      <p className={`text-xl font-bold ${textMap[color] ?? textMap.pink}`}>
        {value ?? '—'}
      </p>
      {sub && <p className="text-[10px] text-ink-faint mt-0.5">{sub}</p>}
    </div>
  );
}

function moodLabel(n: number | null) {
  if (!n) return null;
  const m: Record<number, string> = { 1: 'Awful', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Amazing' };
  return `${n} · ${m[Math.round(n)] ?? ''}`;
}

function PainBar({ location, count, max }: { location: string; count: number; max: number }) {
  const pct = Math.round((count / max) * 100);
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 text-ink-dim shrink-0 capitalize">{location}</span>
      <div className="flex-1 bg-app-surface2 rounded-full h-2">
        <div className="bg-period h-2 rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-ink-faint w-6 text-right">{count}</span>
    </div>
  );
}

export default function CorrelationInsights({ summary, entries }: Props) {
  const {
    total_entries, avg_mood, avg_energy, avg_stress,
    avg_sleep_hours, avg_sleep_quality,
    workout_days_count, pain_days_count,
    pain_location_counts, workout_type_counts,
    avg_mood_workout_days, avg_mood_no_workout, food_mood_avg,
  } = summary;

  const workoutDelta =
    avg_mood_workout_days !== null && avg_mood_no_workout !== null
      ? +(avg_mood_workout_days - avg_mood_no_workout).toFixed(1)
      : null;

  const bestFoodMood = Object.entries(food_mood_avg).sort(([, a], [, b]) => b - a)[0];

  const maxPain = Math.max(1, ...Object.values(pain_location_counts));
  const painEntries = Object.entries(pain_location_counts).sort(([, a], [, b]) => b - a);

  const topWorkout = Object.entries(workout_type_counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);

  const daysRange = entries.length > 0
    ? `${entries.length} days tracked`
    : '';

  return (
    <div className="space-y-5">

      {/* Summary grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatCard label="Avg Mood" value={moodLabel(avg_mood)} sub={daysRange} color="pink" />
        <StatCard label="Avg Energy" value={avg_energy !== null ? `${avg_energy} / 5` : null} color="amber" />
        <StatCard label="Avg Stress" value={avg_stress !== null ? `${avg_stress} / 5` : null} color="violet" />
        <StatCard label="Avg Sleep" value={avg_sleep_hours !== null ? `${avg_sleep_hours}h` : null} sub={avg_sleep_quality !== null ? `Quality: ${avg_sleep_quality}/5` : undefined} color="indigo" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatCard label="Workout Days" value={workout_days_count} sub={total_entries > 0 ? `${Math.round((workout_days_count / total_entries) * 100)}% of logged days` : undefined} color="green" />
        <StatCard label="Pain Days" value={pain_days_count} sub={total_entries > 0 ? `${Math.round((pain_days_count / total_entries) * 100)}% of logged days` : undefined} color="red" />
      </div>

      {/* Workout mood lift */}
      {workoutDelta !== null && (
        <div className="rounded-xl border border-app-border bg-app-surface p-4">
          <p className="text-xs font-semibold text-ink-dim mb-1">Workout effect on mood</p>
          <p className="text-sm text-ink">
            On days you exercise, your mood averages{' '}
            <span className={`font-bold ${workoutDelta >= 0 ? 'text-wellness' : 'text-period'}`}>
              {workoutDelta >= 0 ? '+' : ''}{workoutDelta} pts
            </span>{' '}
            higher ({avg_mood_workout_days} vs {avg_mood_no_workout} without).
          </p>
        </div>
      )}

      {/* Best food for mood */}
      {bestFoodMood && (
        <div className="rounded-xl border border-app-border bg-app-surface p-4">
          <p className="text-xs font-semibold text-ink-dim mb-1">Food &amp; mood</p>
          <p className="text-sm text-ink">
            Your mood is highest after{' '}
            <span className="font-bold text-wellness capitalize">{bestFoodMood[0]}</span>{' '}
            food days (avg {bestFoodMood[1]}/5).
          </p>
          {Object.entries(food_mood_avg).length > 1 && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {Object.entries(food_mood_avg)
                .sort(([, a], [, b]) => b - a)
                .map(([q, m]) => (
                  <span key={q} className="text-xs text-ink-faint capitalize">
                    {q}: <span className="font-semibold text-ink-dim">{m}</span>
                  </span>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Pain locations */}
      {painEntries.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-ink-dim mb-2">Pain frequency by location</p>
          <div className="space-y-1.5">
            {painEntries.slice(0, 6).map(([loc, count]) => (
              <PainBar key={loc} location={loc} count={count} max={maxPain} />
            ))}
          </div>
        </div>
      )}

      {/* Top workout types */}
      {topWorkout.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-ink-dim mb-2">Favourite activities</p>
          <div className="flex flex-wrap gap-2">
            {topWorkout.map(([type, count]) => (
              <span key={type} className="px-3 py-1 bg-app-surface border border-app-border rounded-full text-xs text-ink-dim font-medium">
                {type} <span className="text-ink-faint">×{count}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
