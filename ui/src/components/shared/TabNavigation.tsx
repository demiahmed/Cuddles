type Panel = 'calendar' | 'period' | 'intimacy' | 'wellness' | 'pregnancy';

interface TabNavigationProps {
  activePanel: Panel;
  onTabChange: (panel: Panel) => void;
}

const TABS = [
  {
    key: 'calendar',
    label: 'Calendar',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    key: 'period',
    label: 'Period',
    icon: <path d="M12 21.5c4.5-3.6 8-7.4 8-11.6A6 6 0 0 0 12 4a6 6 0 0 0-8 5.9c0 4.2 3.5 8 8 11.6z" />,
  },
  {
    key: 'intimacy',
    label: 'Intimacy',
    icon: <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />,
  },
  {
    key: 'wellness',
    label: 'Wellness',
    icon: <path d="M3 12h4l2 6 4-14 2 8h6" />,
  },
  {
    key: 'pregnancy',
    label: 'Baby',
    icon: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" />,
  },
] as const;

export default function TabNavigation({ activePanel, onTabChange }: TabNavigationProps) {
  return (
    <nav
      className="fixed left-0 right-0 bottom-0 z-30 h-[78px] bg-app-elevated border-t border-app-border flex items-center justify-around pb-1.5"
      aria-label="Tabs"
    >
      {TABS.map(({ key, label, icon }) => {
        const active = activePanel === key;
        return (
          <button
            key={key}
            onClick={() => onTabChange(key)}
            aria-current={active ? 'page' : undefined}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={`flex items-center justify-center w-11 h-7 rounded-2xl transition-colors ${
                active ? 'bg-accent/[0.18]' : ''
              }`}
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke={active ? 'var(--app-accent)' : 'var(--app-text-dim)'}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {icon}
              </svg>
            </span>
            <span
              className={`text-[10.5px] font-semibold ${active ? 'text-accent' : 'text-ink-dim'}`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
