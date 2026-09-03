'use client';

import { useState, useEffect, useCallback } from 'react';
import { WellnessEntry, WellnessStats, MOOD_EMOJI, MOOD_LABELS, MoodScore } from '@/types/wellness';
import { fetchWellnessStats, fetchWellnessToday } from '@/utils/wellness';
import WellnessForm from '@/components/wellness/WellnessForm';
import MoodVitalsChart from '@/components/wellness/MoodVitalsChart';
import SleepChart from '@/components/wellness/SleepChart';
import CorrelationInsights from '@/components/wellness/CorrelationInsights';

interface Props {
  onWellnessSaved?: () => void;
  initialDate?: string | null;
  initialEntry?: WellnessEntry | null;
  onBack?: () => void;
}

function todayStr() {
  return new Date().toLocaleDateString('en-CA');
}

function formatDisplayDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
  });
}

const RANGE_OPTIONS = [
  { label: '14D', days: 14 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '6M', days: 180 },
  { label: '1Y', days: 365 },
] as const;

export default function WellnessPanel({ onWellnessSaved, initialDate, initialEntry, onBack }: Props) {
  const [stats, setStats] = useState<WellnessStats | null>(null);
  const [todayEntry, setTodayEntry] = useState<WellnessEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(!!initialDate);
  const [formDate, setFormDate] = useState<string>(initialDate ?? todayStr());
  const [savedFromCalendar, setSavedFromCalendar] = useState(false);
  const [activeSection, setActiveSection] = useState<'mood' | 'sleep' | 'insights'>('mood');
  const [rangeDays, setRangeDays] = useState<number>(14);

  const reload = useCallback(async () => {
    setLoading(true);
    const [s, t] = await Promise.all([fetchWellnessStats(rangeDays), fetchWellnessToday()]);
    setStats(s);
    setTodayEntry(t);
    setLoading(false);
  }, [rangeDays]);

  useEffect(() => { reload(); }, [reload]);

  // When initialDate changes (e.g. user opened a second calendar date), reset
  useEffect(() => {
    if (initialDate) {
      setFormDate(initialDate);
      setShowForm(true);
      setSavedFromCalendar(false);
    }
  }, [initialDate]);

  const entryForFormDate = stats?.entries.find(e => e.date === formDate) ?? initialEntry ?? null;
  const isCalendarMode = !!initialDate;

  function handleSaved(entry: WellnessEntry) {
    setShowForm(false);
    if (entry.date === todayStr()) setTodayEntry(entry);
    reload();
    onWellnessSaved?.();
    if (isCalendarMode) setSavedFromCalendar(true);
  }

  const today = todayStr();
  const moodScore = todayEntry?.mood_score as MoodScore | null | undefined;

  // ── Post-save screen (came from calendar) ────────────────────────────────
  if (savedFromCalendar) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-6">
        <div className="text-5xl">✅</div>
        <div className="text-center">
          <p className="text-lg font-bold text-ink">Wellness log saved!</p>
          <p className="text-sm text-ink-dim mt-1">{formatDisplayDate(formDate)}</p>
        </div>
        <div className="flex gap-3 w-full max-w-xs">
          <button
            onClick={onBack}
            className="flex-1 py-3 rounded-xl border-2 border-app-border text-ink text-sm font-semibold hover:bg-app-surface transition-colors"
          >
            ← Back to Calendar
          </button>
          <button
            onClick={() => {
              setSavedFromCalendar(false);
              setFormDate(today);
            }}
            className="flex-1 py-3 rounded-xl bg-wellness text-white text-sm font-bold hover:opacity-90 transition-colors shadow-sm"
          >
            Stay in Wellness
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">

      {/* Calendar-mode header */}
      {isCalendarMode && (
        <div className="flex items-center gap-3 pb-1 border-b border-app-border">
          <button
            onClick={onBack}
            className="text-sm text-ink-faint hover:text-ink transition-colors"
          >
            ← Calendar
          </button>
          <span className="text-sm font-semibold text-ink">
            Wellness log — {formatDisplayDate(formDate)}
          </span>
        </div>
      )}

      {/* Today's log card (only when not in calendar mode) */}
      {!isCalendarMode && (
        <div className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-4 transition-colors ${
          todayEntry
            ? 'bg-wellness/10 border-wellness/30'
            : 'bg-app-surface border-dashed border-app-border'
        }`}>
          <div className="flex items-center gap-3">
            {todayEntry && moodScore ? (
              <>
                <span className="text-3xl">{MOOD_EMOJI[moodScore]}</span>
                <div>
                  <p className="font-semibold text-ink text-sm">Today feels {MOOD_LABELS[moodScore]}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                    {todayEntry.energy_level && (
                      <span className="text-xs text-ink-dim">⚡ Energy {todayEntry.energy_level}/5</span>
                    )}
                    {todayEntry.sleep_hours && (
                      <span className="text-xs text-ink-dim">🌙 {todayEntry.sleep_hours}h sleep</span>
                    )}
                    {todayEntry.workout && (
                      <span className="text-xs text-ink-dim">🏃 Worked out</span>
                    )}
                    {todayEntry.has_pain && (
                      <span className="text-xs text-red-400">🩺 Pain noted</span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <span className="text-3xl">📓</span>
                <div>
                  <p className="font-semibold text-ink text-sm">No log for today</p>
                  <p className="text-xs text-ink-faint">Takes less than 60 seconds</p>
                </div>
              </>
            )}
          </div>
          <button
            onClick={() => { setFormDate(today); setShowForm(true); }}
            className="shrink-0 px-4 py-2 bg-wellness text-white rounded-xl text-sm font-semibold hover:opacity-90 transition-colors shadow-sm"
          >
            {todayEntry ? 'Edit' : 'Log Today'}
          </button>
        </div>
      )}

      {/* Section tabs (hidden in calendar mode until after form dismissal) */}
      {!isCalendarMode && (
        <>
          <div className="flex gap-1 bg-app-surface2 rounded-xl p-1">
            {(['mood', 'sleep', 'insights'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setActiveSection(s)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                  activeSection === s
                    ? 'bg-app-border text-wellness shadow-sm'
                    : 'text-ink-dim hover:text-ink'
                }`}
              >
                {s === 'mood' ? '😊 Mood & Vitals' : s === 'sleep' ? '🌙 Sleep' : '✨ Insights'}
              </button>
            ))}
          </div>

          {(activeSection === 'mood' || activeSection === 'sleep') && (
            <div className="flex items-center justify-end gap-1">
              {RANGE_OPTIONS.map((r) => (
                <button
                  key={r.days}
                  onClick={() => setRangeDays(r.days)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    rangeDays === r.days
                      ? 'bg-wellness text-white'
                      : 'bg-app-surface2 text-ink-dim hover:bg-app-border'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-40 text-ink-faint text-sm">
              Loading…
            </div>
          ) : (
            <>
              {activeSection === 'mood' && (
                <div>
                  <p className="text-xs text-ink-dim mb-3">Last {rangeDays} days — mood (1-5), energy & stress. Pinch or scroll to zoom.</p>
                  <MoodVitalsChart entries={stats?.entries ?? []} />
                </div>
              )}
              {activeSection === 'sleep' && (
                <div>
                  <p className="text-xs text-ink-dim mb-3">Sleep hours & quality — last {rangeDays} days. Pinch or scroll to zoom.</p>
                  <SleepChart entries={stats?.entries ?? []} />
                </div>
              )}
              {activeSection === 'insights' && stats && (
                <CorrelationInsights summary={stats.summary} entries={stats.entries} />
              )}
              {activeSection === 'insights' && !stats && (
                <div className="text-center text-ink-faint text-sm py-10">
                  Log a few days to unlock insights.
                </div>
              )}
            </>
          )}

          {/* Past log quick-access */}
          {stats && stats.entries.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-2">Recent logs</p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {[...stats.entries].reverse().slice(0, 14).map((e) => {
                  const ms = e.mood_score as MoodScore | null;
                  return (
                    <div
                      key={e.date}
                      className="flex items-center gap-2 text-xs py-1.5 px-2 rounded-lg hover:bg-app-surface cursor-pointer"
                      onClick={() => { setFormDate(e.date); setShowForm(true); }}
                    >
                      <span className="w-20 text-ink-faint shrink-0">
                        {new Date(e.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                      <span className="text-base">{ms ? MOOD_EMOJI[ms] : '·'}</span>
                      <span className="text-ink-dim truncate">
                        {[
                          e.workout ? '🏃' : null,
                          e.has_pain ? '🩺' : null,
                          e.sleep_hours ? `${e.sleep_hours}h` : null,
                          e.food_quality ?? null,
                        ].filter(Boolean).join(' · ') || 'logged'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {showForm && (
        <WellnessForm
          date={formDate}
          existing={formDate === today ? (todayEntry ?? initialEntry ?? null) : entryForFormDate}
          onClose={() => {
            setShowForm(false);
            if (isCalendarMode) onBack?.();
          }}
          onSaved={handleSaved}
          onDeleted={() => {
            setShowForm(false);
            if (formDate === today) setTodayEntry(null);
            reload();
            onWellnessSaved?.();
            if (isCalendarMode) onBack?.();
          }}
        />
      )}
    </div>
  );
}
