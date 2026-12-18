'use client';

import { useEffect, useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';

const ServiceWorkerRegistration = dynamic(
  () => import('@/components/ServiceWorkerRegistration'),
  { ssr: false }
);
// three.js is only downloaded when the Baby tab is opened
const PregnancyPanel = dynamic(() => import('@/components/pregnancy/PregnancyPanel'), {
  ssr: false,
  loading: () => <div className="text-ink-faint text-sm py-8 text-center">Loading…</div>,
});
import Calendar from '@/components/calendar/Calendar';
import PeriodPanel from '@/components/period/PeriodPanel';
import IntimacyPanel from '@/components/intimacy/IntimacyPanel';
import WellnessPanel from '@/components/wellness/WellnessPanel';
import EntryModal from '@/components/shared/EntryModal';
import SpecialMessage from '@/components/shared/SpecialMessage';
import CurrentMonth from '@/components/shared/CurrentMonth';
import TabNavigation from '@/components/shared/TabNavigation';
import { Entry, PeriodStats, SexStats } from '@/types';
import { WellnessEntry } from '@/types/wellness';
import { PregnancyOverview } from '@/types/pregnancy';
import PregnancyBanner from '@/components/pregnancy/PregnancyBanner';
import { fetchPregnancy } from '@/utils/pregnancy';
import { fetchData, loadData as fetchEntries } from '@/utils/api';
import { fetchWellnessMonth } from '@/utils/wellness';
import { formatDate } from '@/utils/date';

type ActivePanel = 'calendar' | 'period' | 'intimacy' | 'wellness' | 'pregnancy';
const PANELS: ActivePanel[] = ['calendar', 'period', 'intimacy', 'wellness', 'pregnancy'];

export default function AppRoot() {
  // Initialize activePanel with URL parameter detection
  const getInitialTab = (): ActivePanel => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab') as ActivePanel;
      if (tabParam && PANELS.includes(tabParam)) {
        return tabParam;
      }
    }
    return 'calendar';
  };

  const [activePanel, setActivePanel] = useState<ActivePanel>(getInitialTab());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [currentDisplayDate, setCurrentDisplayDate] = useState(new Date());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [periodStats, setPeriodStats] = useState<PeriodStats | null>(null);
  const [sexStats, setSexStats] = useState<SexStats | null>(null);
  const [wellnessLogs, setWellnessLogs] = useState<WellnessEntry[]>([]);
  const [pregnancy, setPregnancy] = useState<PregnancyOverview | null>(null);

  const refreshPregnancy = useCallback(async () => {
    try {
      setPregnancy(await fetchPregnancy());
    } catch (err) {
      console.error('Error loading pregnancy data:', err);
    }
  }, []);

  useEffect(() => {
    refreshPregnancy();
  }, [refreshPregnancy]);

  const loadData = useCallback(async (year: number, month: number) => {
    try {
      const [data, wellness] = await Promise.all([
        fetchEntries(year, month),
        fetchWellnessMonth(year, month + 1),
      ]);

      const sortedData = data.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.time_of_day || '').localeCompare(b.time_of_day || '');
      });

      setEntries(sortedData);
      setWellnessLogs(wellness);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const [periodStats, sexStats] = await Promise.all([
        fetchData<PeriodStats>('/api/stats/periods'),
        fetchData<SexStats>('/api/stats/sex'),
      ]);
      setPeriodStats(periodStats);
      setSexStats(sexStats);
    } catch (err) {
      console.error('Error loading stats:', err);
    }
  }, []);

  useEffect(() => {
    const year = currentDisplayDate.getFullYear();
    const month = currentDisplayDate.getMonth();
    loadData(year, month);
  }, [currentDisplayDate, loadData]);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 60 * 1000); // Refresh stats every minute
    return () => clearInterval(interval);
  }, [loadStats]);

  // Handle URL parameter changes (for PWA shortcuts and browser navigation)
  useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab') as ActivePanel;
      if (tabParam && PANELS.includes(tabParam)) {
        setActivePanel(tabParam);
      }
    };

    // Listen for browser navigation events
    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, []);

  const handleDateSelect = useCallback((date: Date) => {
    setSelectedDate(date);
    setIsModalOpen(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setSelectedDate(null);
    setIsModalOpen(false);
  }, []);

  const handleEntrySaved = useCallback(async (entryIdToRemove?: string) => {
    const year = currentDisplayDate.getFullYear();
    const month = currentDisplayDate.getMonth();
    
    // If we have an entryIdToRemove, update state immediately for better UX
    if (entryIdToRemove) {
      setEntries(current => current.filter(entry => entry.id?.toString() !== entryIdToRemove));
    }
    
    // Then reload the data to ensure consistency
    await loadData(year, month);
    await loadStats();
  }, [currentDisplayDate, loadData, loadStats]);

  const handleTabChange = useCallback((panel: ActivePanel) => {
    setActivePanel(panel);

    // Update URL for better UX and PWA shortcuts
    const url = new URL(window.location.href);
    if (panel === 'calendar') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', panel);
    }

    // Update URL without triggering a reload
    window.history.pushState({}, '', url.toString());
  }, []);

  const handleWellnessSaved = useCallback(() => {
    const year = currentDisplayDate.getFullYear();
    const month = currentDisplayDate.getMonth();
    loadData(year, month);
  }, [currentDisplayDate, loadData]);

  const predictionsPaused = pregnancy?.predictions_paused ?? false;
  const journalDates = useMemo(
    () => (pregnancy?.journal ?? []).map((j) => j.date),
    [pregnancy?.journal],
  );

  return (
    <div className="min-h-screen bg-app-bg text-ink">
      <ServiceWorkerRegistration />

      <div className="mx-auto w-full max-w-2xl px-5 pt-5 pb-32">
        <header className="flex items-center justify-between mb-1">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-xl font-bold tracking-tight">Cuddles</span>
            <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block translate-y-[-6px]" />
          </div>
          <button className="relative w-9 h-9 flex items-center justify-center" aria-label="Notifications">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="var(--app-text-dim)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </button>
        </header>

        <main>
          {activePanel === 'calendar' && (
            <>
              {pregnancy?.active ? (
                <PregnancyBanner pregnancy={pregnancy.active} onOpen={() => handleTabChange('pregnancy')} />
              ) : (
                <SpecialMessage periodStats={predictionsPaused ? null : periodStats} />
              )}
              <CurrentMonth sexStats={sexStats} />
              <Calendar
                currentDisplayDate={currentDisplayDate}
                onMonthChange={setCurrentDisplayDate}
                entries={entries}
                onDateSelect={handleDateSelect}
                periodStats={predictionsPaused ? null : periodStats}
                wellnessLogs={wellnessLogs}
                pregnancy={pregnancy?.active ?? null}
                journalDates={journalDates}
              />
            </>
          )}
          {activePanel === 'period' && <PeriodPanel stats={periodStats} />}
          {activePanel === 'intimacy' && <IntimacyPanel stats={sexStats} />}
          {activePanel === 'wellness' && (
            <WellnessPanel onWellnessSaved={handleWellnessSaved} />
          )}
          {activePanel === 'pregnancy' && (
            <PregnancyPanel overview={pregnancy} onRefresh={refreshPregnancy} />
          )}
        </main>
      </div>

      <TabNavigation activePanel={activePanel} onTabChange={handleTabChange} />

      {isModalOpen && selectedDate && (
        <EntryModal
          date={formatDate(selectedDate)}
          entries={entries}
          onClose={handleModalClose}
          onSave={handleEntrySaved}
          wellnessEntry={wellnessLogs.find(w => w.date === formatDate(selectedDate)) ?? null}
          onWellnessSaved={handleWellnessSaved}
        />
      )}
    </div>
  );
}