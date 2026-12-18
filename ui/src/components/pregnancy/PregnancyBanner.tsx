import { ActivePregnancy } from '@/types/pregnancy';

interface PregnancyBannerProps {
  pregnancy: ActivePregnancy;
  onOpen: () => void;
}

/** Calendar-tab replacement for the "next period" hero while pregnancy mode is on. */
export default function PregnancyBanner({ pregnancy: p, onOpen }: PregnancyBannerProps) {
  const toGo =
    p.days_to_due > 0
      ? `${p.days_to_due} day${p.days_to_due === 1 ? '' : 's'} to go`
      : p.days_to_due === 0
        ? 'Due today'
        : `${Math.abs(p.days_to_due)} day${p.days_to_due === -1 ? '' : 's'} past due`;

  return (
    <button
      onClick={onOpen}
      className="mt-3.5 w-full text-left rounded-[22px] border border-app-border px-5 pt-[18px] pb-4"
      aria-label="Open pregnancy tab"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">Pregnancy</p>
      <div className="flex items-baseline gap-2 mt-1">
        <span className="font-display text-[64px] font-extrabold leading-[0.85] tracking-tight text-ink">{p.week}</span>
        <span className="text-lg font-bold text-accent pb-1.5">
          weeks{p.day > 0 ? ` + ${p.day}d` : ''}
        </span>
      </div>
      <div className="relative h-2.5 rounded-full bg-app-surface2 overflow-hidden mt-3.5">
        <div className="absolute top-0 bottom-0 rounded-full bg-accent" style={{ width: `${Math.min(100, (p.days / 280) * 100)}%` }} />
      </div>
      <p className="text-sm font-bold text-ink mt-3">
        {toGo}
        {p.size && <span className="font-semibold text-ink-dim"> · size of a {p.size}</span>}
      </p>
    </button>
  );
}
