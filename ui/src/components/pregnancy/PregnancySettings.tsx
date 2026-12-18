'use client';

import { useState } from 'react';
import { ActivePregnancy, DatingBasis } from '@/types/pregnancy';
import { endPregnancy, updatePregnancyDating } from '@/utils/pregnancy';
import { BASIS_OPTIONS } from './StartPregnancy';

interface PregnancySettingsProps {
  pregnancy: ActivePregnancy;
  onChanged: () => Promise<void>;
}

type Outcome = 'birth' | 'loss' | 'other';

const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: 'birth', label: 'Baby has arrived 💛' },
  { value: 'loss', label: 'We lost the pregnancy' },
  { value: 'other', label: 'Something else / just stop tracking' },
];

export default function PregnancySettings({ pregnancy, onChanged }: PregnancySettingsProps) {
  const [open, setOpen] = useState(false);
  const [basis, setBasis] = useState<DatingBasis>(pregnancy.basis);
  const [date, setDate] = useState(pregnancy.reference_date);
  const [testDate, setTestDate] = useState(pregnancy.test_date ?? '');
  const [outcome, setOutcome] = useState<Outcome>('birth');
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
      setEnding(false);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-ink-faint"
        aria-expanded={open}
      >
        Pregnancy settings
        <span>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink">Adjust the dating</p>
            <p className="text-[12px] text-ink-faint">Changed after a scan? Update it and everything re-aligns.</p>
            <select
              value={basis}
              onChange={(e) => setBasis(e.target.value as DatingBasis)}
              className="w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-ink"
            >
              {BASIS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">
              {BASIS_OPTIONS.find((o) => o.value === basis)!.dateLabel}
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm font-normal text-ink"
              />
            </label>
            {basis !== 'test' && (
              <label className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                Positive test date (optional)
                <input
                  type="date"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm font-normal text-ink"
                />
              </label>
            )}
            <button
              onClick={() => run(() => updatePregnancyDating(basis, date, basis === 'test' ? undefined : testDate || undefined))}
              disabled={busy || !date}
              className="w-full rounded-xl bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] text-accent font-semibold text-sm py-2.5 disabled:opacity-60"
            >
              Update dating
            </button>
          </div>

          <div className="space-y-2 border-t border-app-border pt-4">
            <p className="text-sm font-semibold text-ink">End pregnancy mode</p>
            {!ending ? (
              <button onClick={() => setEnding(true)} className="text-sm font-semibold text-ink-dim underline underline-offset-2">
                This pregnancy has ended
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-[12px] text-ink-faint">
                  Your journal, photos and logs are kept. Period predictions stay off until you log your next period.
                </p>
                {OUTCOMES.map((o) => (
                  <label key={o.value} className="flex items-center gap-3 text-sm text-ink">
                    <input
                      type="radio"
                      name="outcome"
                      checked={outcome === o.value}
                      onChange={() => setOutcome(o.value)}
                      className="accent-[var(--app-accent)]"
                    />
                    {o.label}
                  </label>
                ))}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => run(() => endPregnancy(outcome))}
                    disabled={busy}
                    className="flex-1 rounded-xl bg-accent text-white font-semibold text-sm py-2.5 disabled:opacity-60"
                  >
                    Confirm
                  </button>
                  <button
                    onClick={() => setEnding(false)}
                    className="flex-1 rounded-xl border border-app-border text-ink font-semibold text-sm py-2.5"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && <p className="text-sm text-period">{error}</p>}
        </div>
      )}
    </div>
  );
}
