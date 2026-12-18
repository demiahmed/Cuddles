'use client';

import { useState } from 'react';
import { KickSummary } from '@/types/pregnancy';
import { addKick, removeKick } from '@/utils/pregnancy';

interface KickCardProps {
  kicks: KickSummary | undefined;
  onChanged: () => Promise<void>;
}

export default function KickCard({ kicks, onChanged }: KickCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = kicks?.today ?? [];
  const recent = kicks?.recent ?? [];
  const last = today[today.length - 1];
  const max = Math.max(1, ...recent.map((r) => r.count));

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">Kicks today</p>
          <p className="font-display text-4xl font-extrabold text-ink leading-none mt-1">{today.length}</p>
          <p className="text-[12px] text-ink-faint mt-1.5">
            {last ? `Last at ${last.time.slice(0, 5)}` : 'None logged yet'}
          </p>
        </div>
        <button
          onClick={() => run(addKick)}
          disabled={busy}
          aria-label="Log a kick"
          className="w-24 h-24 rounded-full bg-accent text-white font-bold text-sm shadow-lg active:scale-95 transition-transform disabled:opacity-60 flex flex-col items-center justify-center gap-0.5"
        >
          <span className="text-2xl leading-none">👣</span>
          <span>Kick!</span>
        </button>
      </div>

      <p className="text-[12px] text-ink-faint">
        Tapping sends a notification to every phone using Cuddles.
      </p>

      <div className="flex items-end gap-1.5 h-12" aria-label="Kicks over the last 7 days">
        {recent.map((r, i) => (
          <div key={r.date} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
            <div
              className={`w-full rounded-sm ${i === recent.length - 1 ? 'bg-accent' : 'bg-[color-mix(in_srgb,var(--app-accent)_40%,transparent)]'}`}
              style={{ height: `${Math.max(r.count ? 12 : 3, (r.count / max) * 100)}%` }}
              title={`${r.date}: ${r.count}`}
            />
          </div>
        ))}
      </div>

      {last && (
        <button
          onClick={() => run(() => removeKick(last.id))}
          disabled={busy}
          className="text-[12px] font-semibold text-ink-dim underline underline-offset-2"
        >
          Undo last kick
        </button>
      )}
      {error && <p className="text-sm text-period">{error}</p>}
    </div>
  );
}
