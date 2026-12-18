import { Entry, FlowType, ProtectionType, PeriodStats } from '@/types';
import { WellnessEntry, MOOD_COLOR, MoodScore } from '@/types/wellness';
import { BloodDrop, getHeartIcon } from '@/components/shared/Icons';
import { isToday } from '@/utils/date';
import { getPeriodPrediction } from '@/utils/periodPrediction';

interface DayCellProps {
  date: Date;
  entries?: Entry[];
  onClick: (date: Date) => void;
  isCurrentMonth?: boolean;
  periodStats?: PeriodStats | null;
  allEntries?: Entry[];
  currentDisplayDate?: Date;
  wellnessLog?: WellnessEntry | null;
  pregnancy?: { lmp_date: string; due_date: string; test_date?: string | null } | null;
  hasJournal?: boolean;
}

const DAY_MS = 86_400_000;

export default function DayCell({
  date,
  entries = [],
  onClick,
  isCurrentMonth = true,
  periodStats,
  allEntries = [],
  currentDisplayDate = new Date(),
  wellnessLog = null,
  pregnancy = null,
  hasJournal = false,
}: DayCellProps) {
  // Pregnancy overlay: a "W14" badge on the first day of each gestational week,
  // and a marker on the due date.
  let weekBadge: string | null = null;
  let isDueDate = false;
  let isTestDate = false;
  if (pregnancy) {
    isTestDate = pregnancy.test_date === `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const lmp = new Date(`${pregnancy.lmp_date}T00:00:00`);
    const dayIndex = Math.round(
      (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - lmp.getTime()) / DAY_MS,
    );
    if (dayIndex > 0 && dayIndex <= 280 && dayIndex % 7 === 0) weekBadge = `W${dayIndex / 7}`;
    const due = new Date(`${pregnancy.due_date}T00:00:00`);
    isDueDate =
      due.getFullYear() === date.getFullYear() && due.getMonth() === date.getMonth() && due.getDate() === date.getDate();
  }

  const periodEntries = entries.filter(
    (e) => e.entry_type === 'period_start' || e.entry_type === 'period_end'
  );
  const sexEntries = entries.filter((e) => e.entry_type === 'sex');
  const flow = periodEntries.find((e) => e.flow)?.flow || null;
  const today = isToday(date);

  // REAL PREDICTIONS from API data
  const isPredictedPeriod = usePredictedPeriod(date, periodStats);
  const isPredictedOvulation = usePredictedOvulation(date, periodStats);
  
  // Show indicators for current display month only
  const isCurrentDisplayMonth = date.getMonth() === currentDisplayDate.getMonth() && 
                                date.getFullYear() === currentDisplayDate.getFullYear();
  
  // Only show predictions if:
  // 1. It's the current display month
  // 2. There are no actual period entries for this month (don't predict if actual data exists)
  const currentMonthPeriodEntries = allEntries.filter(entry => 
    (entry.entry_type === 'period_start' || entry.entry_type === 'period_end') &&
    new Date(entry.date).getMonth() === date.getMonth() &&
    new Date(entry.date).getFullYear() === date.getFullYear()
  );
  const shouldShowPredictions = isCurrentDisplayMonth && currentMonthPeriodEntries.length === 0;  const renderIcons = () => {
    const icons: any[] = [];

    // Period Icon (Blood Drop)
    if (flow && flow !== 'none') {
      icons.push(
        <span key="blood" className="inline-flex items-center justify-center h-3.5 w-3.5">
          <BloodDrop className="h-full w-full text-period" />
        </span>
      );
    }

    // Sex/Intimacy Icons (Hearts)
    if (sexEntries.length > 0) {
      const maxIcons = 2;

      const protectedEntries = sexEntries
        .filter((e) => e.protected === 'protected');
      const unprotectedEntries = sexEntries
        .filter((e) => e.protected === 'unprotected');
      const nullProtectedEntries = sexEntries
        .filter((e) => e.protected === null || e.protected === undefined);

      const visibleEntries = [
        ...protectedEntries,
        ...unprotectedEntries,
        ...nullProtectedEntries,
      ].slice(0, maxIcons);

      const totalEntriesCount = sexEntries.length;

      visibleEntries.forEach(
        (entry, idx) => {
          icons.push(
            <span key={`heart-${idx}`} className="inline-flex items-center justify-center h-3.5 w-3.5">
              {getHeartIcon(entry.protected, "h-full w-full")}
            </span>
          );
        }
      );

      // 'More' Icon
      if (totalEntriesCount > maxIcons) {
        icons.push(
          <span
            key="more"
            className="text-[9px] font-bold text-ink-faint leading-none"
          >{`+${totalEntriesCount - maxIcons}`}</span>
        );
      }
    }

    return icons;
  };

  // Build tooltip with predictions
  const tooltipParts = [
    flow && flow !== 'none' && `Period: ${flow}`,
    sexEntries.length > 0 &&
      `${sexEntries.length} Intimacy Entr${
        sexEntries.length === 1 ? 'y' : 'ies'
      }`,
    (shouldShowPredictions && isPredictedPeriod) && 'Predicted Period Day',
    (shouldShowPredictions && isPredictedOvulation) && 'Predicted Ovulation Day',
    weekBadge && `Pregnancy week ${weekBadge.slice(1)} begins`,
    isTestDate && 'First positive test',
    isDueDate && 'Due date',
    hasJournal && 'Journal entry',
  ].filter(Boolean);

  const tooltip = tooltipParts.length > 0 ? tooltipParts.join(', ') : 'No entries';

  const isPredictedPeriodDay = shouldShowPredictions && isPredictedPeriod;
  const isPredictedOvulationDay = shouldShowPredictions && isPredictedOvulation;

  // Build CSS classes
  const classNames = [
    'day-cell',
    'rounded-xl',
    'border',
    'flex',
    'flex-col',
    'justify-between',
    'px-1.5',
    'py-1.5',
    'cursor-pointer',
    'transition',
    'relative',
  ];

  const hasLoggedFlow = !!flow && flow !== 'none';
  const hasAnyLog = hasLoggedFlow || sexEntries.length > 0 || !!wellnessLog?.mood_score || hasJournal;

  // A flat single-tone border reads as "slapped on" against a near-black cell —
  // a thin diagonal highlight sweep (padding-box fill + border-box gradient)
  // catches light like a bevel instead, and a touch more fill opacity keeps the
  // tint from washing out on real (especially OLED) screens.
  let cellStyle: { border: string; background: string } | undefined;
  const shimmerBorder = (rgb: string, fill?: string) => ({
    border: '1px solid transparent',
    background:
      `linear-gradient(${fill ?? 'var(--app-bg)'}, ${fill ?? 'var(--app-bg)'}) padding-box, ` +
      `linear-gradient(125deg, rgba(255,255,255,0.5) 0%, rgba(${rgb},0.4) 32%, rgba(255,255,255,0.16) 58%, rgba(${rgb},0.55) 100%) border-box`,
  });

  if (today) {
    classNames.push('border-app-border');
  } else if (isPredictedPeriodDay) {
    classNames.push('border-dashed', 'border-period');
  } else if (isPredictedOvulationDay) {
    classNames.push('border-2', 'border-ovulation');
  } else if (hasLoggedFlow) {
    classNames.push('border-transparent');
    cellStyle = shimmerBorder('201,63,40', 'rgba(201,63,40,0.22)');
  } else if (hasAnyLog) {
    classNames.push('border-transparent');
    cellStyle = shimmerBorder('255,255,255', 'var(--app-surface)');
  } else if (isCurrentMonth) {
    classNames.push('border-app-border', 'hover:bg-app-surface', 'hover:border-ink-faint');
  } else {
    classNames.push('border-app-border/40', 'opacity-35');
  }

  const moodScore = wellnessLog?.mood_score as MoodScore | null | undefined;

  return (
    <div
      className={classNames.join(' ')}
      style={cellStyle}
      onClick={() => onClick(date)}
      title={tooltip}
    >
      <div className="flex items-start justify-between">
        {today ? (
          <span className="day-number w-7 h-7 rounded-full bg-accent text-white text-[16px] font-extrabold flex items-center justify-center leading-none -m-0.5">
            {date.getDate()}
          </span>
        ) : (
          <span
            className={`day-number text-[17px] leading-none ${
              isPredictedPeriodDay
                ? 'font-bold text-period'
                : isPredictedOvulationDay
                  ? 'font-bold text-ovulation'
                  : hasLoggedFlow
                    ? 'font-bold text-period'
                    : isCurrentMonth
                      ? 'font-semibold text-ink'
                      : 'font-medium text-ink-faint'
            }`}
          >
            {date.getDate()}
          </span>
        )}
        {moodScore && (
          <span
            className="w-2 h-2 rounded-full mt-0.5"
            style={{ background: MOOD_COLOR[moodScore] }}
            title={`Mood logged`}
          />
        )}
      </div>
      {renderIcons().length > 0 && (
        <div className="icon-container flex items-center gap-0.5">
          {renderIcons()}
        </div>
      )}
      {(weekBadge || isDueDate || isTestDate || hasJournal) && (
        <div className="flex items-center gap-1 text-[9px] font-extrabold leading-none">
          {weekBadge && <span className="text-accent">{weekBadge}</span>}
          {isTestDate && <span className="rounded border border-accent px-1 py-px text-accent">+TEST</span>}
          {isDueDate && <span className="rounded bg-accent px-1 py-px text-white">DUE</span>}
          {hasJournal && <span className="w-1.5 h-1.5 rounded-full bg-accent" title="Journal entry" />}
        </div>
      )}
    </div>
  );
}

// Helper functions for predictions — both derive from the same rolled-forward
// prediction used by the hero card, so a missed cycle can't leave the calendar
// highlighting a stale period/ovulation window while the hero shows a current one.
function usePredictedPeriod(date: Date, periodStats?: PeriodStats | null): boolean {
  const prediction = getPeriodPrediction(periodStats ?? null);
  if (!prediction) return false;

  const periodStart = prediction.nextOccurrence;
  const periodEnd = new Date(periodStart);
  periodEnd.setDate(periodEnd.getDate() + prediction.avgPeriodLen - 1);

  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const startOnly = new Date(periodStart.getFullYear(), periodStart.getMonth(), periodStart.getDate());
  const endOnly = new Date(periodEnd.getFullYear(), periodEnd.getMonth(), periodEnd.getDate());

  return dateOnly >= startOnly && dateOnly <= endOnly;
}

function usePredictedOvulation(date: Date, periodStats?: PeriodStats | null): boolean {
  const prediction = getPeriodPrediction(periodStats ?? null);
  if (!prediction) return false;

  const { fertileStartDate, fertileEndDate } = prediction;
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const startOnly = new Date(fertileStartDate.getFullYear(), fertileStartDate.getMonth(), fertileStartDate.getDate());
  const endOnly = new Date(fertileEndDate.getFullYear(), fertileEndDate.getMonth(), fertileEndDate.getDate());

  return dateOnly >= startOnly && dateOnly <= endOnly;
}