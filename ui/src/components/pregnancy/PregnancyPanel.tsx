'use client';

import { PregnancyOverview } from '@/types/pregnancy';
import BabyExplorer from './BabyExplorer';
import ChecklistCard from './ChecklistCard';
import JournalCard from './JournalCard';
import KickCard from './KickCard';
import PregnancySettings from './PregnancySettings';
import StartPregnancy from './StartPregnancy';
import WeightCard from './WeightCard';

interface PregnancyPanelProps {
  overview: PregnancyOverview | null;
  onRefresh: () => Promise<void>;
}

const TRIMESTER = { 1: 'First trimester', 2: 'Second trimester', 3: 'Third trimester' } as const;

const formatLongDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function PregnancyPanel({ overview, onRefresh }: PregnancyPanelProps) {
  if (!overview) {
    return <div className="text-ink-faint text-sm py-8 text-center">Loading…</div>;
  }

  const p = overview.active;

  if (!p) {
    return (
      <div className="space-y-5">
        <StartPregnancy onStarted={onRefresh} />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint mb-2">Explore how a baby grows</p>
          <BabyExplorer currentWeek={null} />
        </div>
      </div>
    );
  }

  const toGo =
    p.days_to_due > 0
      ? `${p.days_to_due} day${p.days_to_due === 1 ? '' : 's'} to go`
      : p.days_to_due === 0
        ? 'Due today'
        : `${Math.abs(p.days_to_due)} day${p.days_to_due === -1 ? '' : 's'} past due`;
  const pct = Math.min(100, Math.max(0, (p.days / 280) * 100));

  return (
    <div className="space-y-4">
      <div className="rounded-[22px] border border-app-border px-5 pt-[18px] pb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">{TRIMESTER[p.trimester]}</p>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="font-display text-[64px] font-extrabold leading-[0.85] tracking-tight text-ink">{p.week}</span>
          <span className="text-lg font-bold text-accent pb-1.5">
            weeks{p.day > 0 ? ` + ${p.day} day${p.day === 1 ? '' : 's'}` : ''}
          </span>
        </div>
        <div className="relative h-2.5 rounded-full bg-app-surface2 overflow-hidden mt-3.5">
          <div className="absolute top-0 bottom-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between mt-2 text-sm">
          <span className="font-bold text-ink">{toGo}</span>
          <span className="text-ink-dim">Due {formatLongDate(p.due_date)}</span>
        </div>
        {p.size && <p className="text-[12px] font-semibold text-accent mt-2">About the size of a {p.size}</p>}
        {p.test_date && (
          <p className="text-[12px] text-ink-dim mt-1">Positive test: {formatLongDate(p.test_date)}</p>
        )}
        {p.basis === 'test' && (
          <p className="text-[12px] text-ink-faint mt-1">
            Dating is estimated from your test. Adjust it in settings after your first scan.
          </p>
        )}
      </div>

      <BabyExplorer currentWeek={p.week} />
      <KickCard kicks={overview.kicks} onChanged={onRefresh} />
      <JournalCard journal={overview.journal} onChanged={onRefresh} />
      <WeightCard weights={overview.weights} onChanged={onRefresh} />
      <ChecklistCard items={overview.checklist} onChanged={onRefresh} />
      <PregnancySettings pregnancy={p} onChanged={onRefresh} />

      <p className="text-[11px] text-ink-faint text-center px-4">
        Cuddles is a personal tracker, not medical advice. Contact your midwife or doctor with any concerns.
      </p>
    </div>
  );
}
