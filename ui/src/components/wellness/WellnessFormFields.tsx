import { MoodScore, FoodQuality, MOOD_LABELS, MOOD_EMOJI, PAIN_LOCATIONS, WORKOUT_TYPES } from '@/types/wellness';
import { WellnessFormState } from './useWellnessForm';

const SCALE5 = [1, 2, 3, 4, 5] as const;

const ENERGY_LABELS = ['Very Low', 'Low', 'Moderate', 'High', 'Very High'];
const STRESS_LABELS = ['Very Calm', 'Relaxed', 'Moderate', 'Stressed', 'Very Stressed'];
const SLEEP_Q_LABELS = ['Poor', 'Fair', 'Good', 'Very Good', 'Great'];
const FOOD_OPTIONS: { value: FoodQuality; label: string; emoji: string }[] = [
  { value: 'poor', label: 'Poor', emoji: '🍟' },
  { value: 'fair', label: 'Fair', emoji: '🥪' },
  { value: 'good', label: 'Good', emoji: '🥗' },
  { value: 'excellent', label: 'Excellent', emoji: '🥦' },
];

function ScaleRow({
  value, onChange, labels, activeColor,
}: {
  value: number | null;
  onChange: (v: number) => void;
  labels: string[];
  activeColor: string;
}) {
  return (
    <div className="flex gap-2">
      {SCALE5.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-all ${
            value === n
              ? `${activeColor} text-white border-transparent shadow`
              : 'bg-app-surface text-ink-dim border-app-border hover:bg-app-surface2'
          }`}
        >
          {n}
          <div className="text-[10px] font-normal leading-tight mt-0.5 hidden sm:block">
            {labels[n - 1]}
          </div>
        </button>
      ))}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-bold text-ink uppercase tracking-wide mb-3">
      {children}
    </h3>
  );
}

export default function WellnessFormFields(s: WellnessFormState) {
  return (
    <div className="space-y-6">
      {/* ── Mood ── */}
      <section>
        <SectionTitle>How are you feeling? 💭</SectionTitle>
        <div className="flex gap-2 justify-between">
          {(SCALE5 as unknown as MoodScore[]).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => s.setMood(n)}
              className={`flex-1 flex flex-col items-center py-2.5 rounded-xl border-2 transition-all ${
                s.mood === n
                  ? 'border-accent bg-accent/10 shadow'
                  : 'border-app-border hover:border-accent/40'
              }`}
            >
              <span className="text-xl">{MOOD_EMOJI[n]}</span>
              <span className="text-[10px] text-ink-dim mt-0.5">{MOOD_LABELS[n]}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── Energy & Stress ── */}
      <section>
        <SectionTitle>Energy & Stress ⚡</SectionTitle>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-ink-dim mb-1.5">Energy level</p>
            <ScaleRow value={s.energy} onChange={s.setEnergy} labels={ENERGY_LABELS} activeColor="bg-wellness" />
          </div>
          <div>
            <p className="text-xs text-ink-dim mb-1.5">Stress level</p>
            <ScaleRow value={s.stress} onChange={s.setStress} labels={STRESS_LABELS} activeColor="bg-intimacy" />
          </div>
        </div>
      </section>

      {/* ── Sleep ── */}
      <section>
        <SectionTitle>Sleep 🌙</SectionTitle>
        <div className="flex gap-4 items-end mb-3">
          <div className="flex-1">
            <p className="text-xs text-ink-dim mb-1.5">Hours slept</p>
            <div className="flex items-center border border-app-border rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => s.setSleepHours((h) => Math.max(0, (h ?? 7) - 0.5))}
                className="px-3 py-2 text-ink-dim hover:bg-app-surface2 text-lg"
              >−</button>
              <span className="flex-1 text-center font-semibold text-ink">
                {s.sleepHours !== null ? s.sleepHours : '—'}
              </span>
              <button
                type="button"
                onClick={() => s.setSleepHours((h) => Math.min(24, (h ?? 7) + 0.5))}
                className="px-3 py-2 text-ink-dim hover:bg-app-surface2 text-lg"
              >+</button>
            </div>
          </div>
        </div>
        <p className="text-xs text-ink-dim mb-1.5">Sleep quality</p>
        <ScaleRow value={s.sleepQuality} onChange={s.setSleepQuality} labels={SLEEP_Q_LABELS} activeColor="bg-ovulation" />
      </section>

      {/* ── Food ── */}
      <section>
        <SectionTitle>Food & Nutrition 🍽️</SectionTitle>
        <div className="flex gap-2 mb-3">
          {FOOD_OPTIONS.map(({ value, label, emoji }) => (
            <button
              key={value}
              type="button"
              onClick={() => s.setFoodQuality(value)}
              className={`flex-1 flex flex-col items-center py-2 rounded-xl border-2 transition-all ${
                s.foodQuality === value
                  ? 'border-wellness bg-wellness/10 shadow'
                  : 'border-app-border hover:border-wellness/40'
              }`}
            >
              <span className="text-lg">{emoji}</span>
              <span className="text-[10px] text-ink-dim mt-0.5">{label}</span>
            </button>
          ))}
        </div>
        <textarea
          placeholder="What did you eat? (optional)"
          value={s.foodNotes}
          onChange={(e) => s.setFoodNotes(e.target.value)}
          rows={2}
          className="w-full text-sm text-ink placeholder:text-ink-faint bg-app-surface2 border border-app-border rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
      </section>

      {/* ── Workout ── */}
      <section>
        <SectionTitle>Movement & Activity 🏃</SectionTitle>
        <div className="flex items-center gap-3 mb-3">
          <button
            type="button"
            onClick={() => s.setWorkout(!s.workout)}
            className={`relative w-10 h-6 rounded-full transition-colors ${s.workout ? 'bg-accent' : 'bg-app-surface2'}`}
          >
            <span className={`absolute top-1 left-1 w-4 h-4 bg-app-elevated rounded-full shadow transition-transform ${s.workout ? 'translate-x-4' : ''}`} />
          </button>
          <span className="text-sm text-ink">Worked out today</span>
        </div>
        {s.workout && (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-ink-dim mb-2">Type of activity</p>
              <div className="flex flex-wrap gap-1.5">
                {WORKOUT_TYPES.map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => s.toggleChip(s.workoutTypes, wt, s.setWorkoutTypes)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                      s.workoutTypes.includes(wt)
                        ? 'bg-accent text-white border-accent'
                        : 'bg-app-elevated text-ink-dim border-app-border hover:border-accent/40'
                    }`}
                  >
                    {wt}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-xs text-ink-dim shrink-0">Duration (min)</p>
              <input
                type="number"
                min={5}
                max={300}
                step={5}
                value={s.workoutDuration ?? ''}
                onChange={(e) => s.setWorkoutDuration(Number(e.target.value) || null)}
                placeholder="e.g. 45"
                className="w-24 text-sm text-ink placeholder:text-ink-faint bg-app-surface2 border border-app-border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-accent/40"
              />
            </div>
          </div>
        )}
      </section>

      {/* ── Pain ── */}
      <section>
        <SectionTitle>Pain & Discomfort 🩺</SectionTitle>
        <div className="flex items-center gap-3 mb-3">
          <button
            type="button"
            onClick={() => s.setHasPain(!s.hasPain)}
            className={`relative w-10 h-6 rounded-full transition-colors ${s.hasPain ? 'bg-accent' : 'bg-app-surface2'}`}
          >
            <span className={`absolute top-1 left-1 w-4 h-4 bg-app-elevated rounded-full shadow transition-transform ${s.hasPain ? 'translate-x-4' : ''}`} />
          </button>
          <span className="text-sm text-ink">Experiencing pain</span>
        </div>
        {s.hasPain && (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-ink-dim mb-2">Where? (select all that apply)</p>
              <div className="flex flex-wrap gap-1.5">
                {PAIN_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => s.toggleChip(s.painLocations, loc, s.setPainLocations)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                      s.painLocations.includes(loc)
                        ? 'bg-period text-white border-period'
                        : 'bg-app-elevated text-ink-dim border-app-border hover:border-period/40'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <p className="text-xs text-ink-dim">Pain intensity</p>
                <span className="text-xs font-bold text-period">{s.painLevel ?? '—'} / 10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={s.painLevel ?? 1}
                onChange={(e) => s.setPainLevel(Number(e.target.value))}
                className="w-full accent-period"
              />
            </div>
            <textarea
              placeholder="Any notes about the pain? (optional)"
              value={s.painNotes}
              onChange={(e) => s.setPainNotes(e.target.value)}
              rows={2}
              className="w-full text-sm text-ink placeholder:text-ink-faint bg-app-surface2 border border-app-border rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-accent/40"
            />
          </div>
        )}
      </section>

      {/* ── Partner ── */}
      <section>
        <SectionTitle>Partner & Connection 💕</SectionTitle>
        <p className="text-xs text-ink-dim mb-2.5">How did your partner treat you today?</p>
        <div className="flex gap-2 justify-between">
          {([
            { n: 1, emoji: '😞', label: 'Rough' },
            { n: 2, emoji: '😐', label: 'Okay' },
            { n: 3, emoji: '🙂', label: 'Good' },
            { n: 4, emoji: '💕', label: 'Great' },
            { n: 5, emoji: '🥰', label: 'Perfect' },
          ]).map(({ n, emoji, label }) => (
            <button
              key={n}
              type="button"
              onClick={() => s.setPartnerRating(s.partnerRating === n ? null : n)}
              className={`flex-1 flex flex-col items-center py-2.5 rounded-xl border-2 transition-all ${
                s.partnerRating === n
                  ? 'border-intimacy bg-intimacy/10 shadow'
                  : 'border-app-border hover:border-intimacy/40'
              }`}
            >
              <span className="text-xl">{emoji}</span>
              <span className="text-[10px] text-ink-dim mt-0.5">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── Journal ── */}
      <section>
        <SectionTitle>Journal 📝</SectionTitle>
        <textarea
          placeholder="Anything else on your mind today? (optional)"
          value={s.notes}
          onChange={(e) => s.setNotes(e.target.value)}
          rows={3}
          className="w-full text-sm text-ink placeholder:text-ink-faint bg-app-surface2 border border-app-border rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
      </section>
    </div>
  );
}
