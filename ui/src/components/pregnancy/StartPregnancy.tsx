'use client';

import { useState } from 'react';
import { DatingBasis } from '@/types/pregnancy';
import { startPregnancy, toDateKey } from '@/utils/pregnancy';

export const BASIS_OPTIONS: { value: DatingBasis; label: string; dateLabel: string; hint: string }[] = [
  {
    value: 'test',
    label: 'My positive test',
    dateLabel: 'Date of the positive test',
    hint: 'A rough estimate (about 4 weeks along). Update it after your first scan for an exact date.',
  },
  {
    value: 'lmp',
    label: 'First day of my last period',
    dateLabel: 'First day of last period',
    hint: 'The usual way to date a pregnancy.',
  },
  {
    value: 'conception',
    label: 'Conception date',
    dateLabel: 'Conception date',
    hint: 'If you know it, or from tracked ovulation.',
  },
  {
    value: 'due_date',
    label: 'Due date from a scan',
    dateLabel: 'Due date',
    hint: 'The most accurate option if a scan or doctor already gave you one.',
  },
];

interface StartPregnancyProps {
  onStarted: () => Promise<void>;
}

export default function StartPregnancy({ onStarted }: StartPregnancyProps) {
  const [basis, setBasis] = useState<DatingBasis>('test');
  const [date, setDate] = useState(toDateKey(new Date()));
  const [testDate, setTestDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const option = BASIS_OPTIONS.find((o) => o.value === basis)!;
  const today = toDateKey(new Date());

  const submit = async () => {
    if (!date) {
      setError('Pick a date first');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await startPregnancy(basis, date, basis === 'test' ? undefined : testDate || undefined);
      await onStarted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[22px] border border-app-border bg-app-surface p-5 space-y-3">
      <div>
        <p className="font-display text-lg font-bold text-ink">Expecting? 💛</p>
        <p className="text-sm text-ink-dim mt-1">
          Start pregnancy mode from your first positive test. Period and fertile-window predictions pause, and the
          calendar follows your weeks instead.
        </p>
      </div>

      <label className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">
        I&apos;m starting from…
        <select
          value={basis}
          onChange={(e) => setBasis(e.target.value as DatingBasis)}
          className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-ink"
        >
          {BASIS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">
        {option.dateLabel}
        <input
          type="date"
          value={date}
          max={basis === 'due_date' ? undefined : today}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm font-normal text-ink"
        />
      </label>
      <p className="text-[12px] text-ink-faint -mt-1">{option.hint}</p>

      {basis !== 'test' && (
        <label className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">
          Date of your positive test (optional)
          <input
            type="date"
            value={testDate}
            max={today}
            onChange={(e) => setTestDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm font-normal text-ink"
          />
        </label>
      )}

      {error && <p className="text-sm text-period">{error}</p>}

      <button
        onClick={submit}
        disabled={busy}
        className="w-full rounded-2xl bg-accent text-white font-semibold text-sm py-3 disabled:opacity-60"
      >
        {busy ? 'Starting…' : 'Start pregnancy mode'}
      </button>
    </div>
  );
}
