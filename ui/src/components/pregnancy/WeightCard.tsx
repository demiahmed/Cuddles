'use client';

import { useState } from 'react';
import { WeightEntry } from '@/types/pregnancy';
import { removeWeight, saveWeight, toDateKey } from '@/utils/pregnancy';

interface WeightCardProps {
  weights: WeightEntry[] | undefined;
  onChanged: () => Promise<void>;
}

function Sparkline({ weights }: { weights: WeightEntry[] }) {
  if (weights.length < 2) return null;
  const W = 300;
  const H = 70;
  const pad = 6;
  const vals = weights.map((w) => w.weight_kg);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pts = weights.map((w, i) => {
    const x = pad + (i / (weights.length - 1)) * (W - pad * 2);
    const y = H - pad - ((w.weight_kg - min) / span) * (H - pad * 2);
    return [x, y] as const;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[70px]" role="img" aria-label="Weight over time">
      <polyline
        points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke="var(--app-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 3.5 : 2} fill="var(--app-accent)" />
      ))}
    </svg>
  );
}

export default function WeightCard({ weights = [], onChanged }: WeightCardProps) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = weights[weights.length - 1];
  const gain = latest && weights.length > 1 ? latest.weight_kg - weights[0].weight_kg : null;

  const submit = async () => {
    const kg = parseFloat(value);
    if (!Number.isFinite(kg)) {
      setError('Enter your weight in kg');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveWeight(toDateKey(new Date()), kg);
      setValue('');
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4 space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">Weight</p>
        {latest && (
          <p className="text-sm text-ink-dim">
            <span className="font-display font-bold text-ink">{latest.weight_kg} kg</span>
            {gain !== null && (
              <span className="ml-2 text-[12px]">
                {gain >= 0 ? '+' : ''}
                {gain.toFixed(1)} since first
              </span>
            )}
          </p>
        )}
      </div>

      <Sparkline weights={weights} />

      <div className="flex gap-2">
        <input
          type="number"
          inputMode="decimal"
          step="0.1"
          min="20"
          max="300"
          placeholder="Today's weight (kg)"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          className="flex-1 min-w-0 rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-ink"
        />
        <button
          onClick={submit}
          disabled={busy}
          className="rounded-xl bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] text-accent font-semibold text-sm px-4 disabled:opacity-60"
        >
          Add
        </button>
      </div>
      {error && <p className="text-sm text-period">{error}</p>}

      {weights.length > 0 && (
        <ul className="divide-y divide-app-border text-sm">
          {[...weights].reverse().slice(0, 5).map((w) => (
            <li key={w.id} className="flex items-center justify-between py-1.5">
              <span className="text-ink-dim">{w.date}</span>
              <span className="flex items-center gap-3">
                <span className="font-semibold text-ink">{w.weight_kg} kg</span>
                <button
                  onClick={async () => {
                    await removeWeight(w.id).catch(() => null);
                    await onChanged();
                  }}
                  aria-label={`Delete weight from ${w.date}`}
                  className="text-ink-faint text-lg leading-none"
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
