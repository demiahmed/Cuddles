interface MonthNavigationProps {
  currentDate: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export default function MonthNavigation({
  currentDate,
  onPrevMonth,
  onNextMonth,
}: MonthNavigationProps) {
  return (
    <div className="flex items-center justify-between mb-3.5">
      <button
        onClick={onPrevMonth}
        className="w-9 h-9 rounded-[10px] bg-app-surface flex items-center justify-center hover:bg-app-surface2 transition-colors"
        aria-label="Previous month"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="var(--app-text-dim)">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h2 className="font-display text-[19px] font-semibold">
        {currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
      </h2>
      <button
        onClick={onNextMonth}
        className="w-9 h-9 rounded-[10px] bg-app-surface flex items-center justify-center hover:bg-app-surface2 transition-colors"
        aria-label="Next month"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="var(--app-text-dim)">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}