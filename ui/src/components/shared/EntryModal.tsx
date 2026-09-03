'use client';

import { useEffect, useState } from 'react';
import { Entry } from '@/types';
import { WellnessEntry } from '@/types/wellness';
import { isFutureDate } from '@/utils/date';
import PeriodTab from './PeriodTab';
import IntimacyTab from './IntimacyTab';
import WellnessFormFields from '@/components/wellness/WellnessFormFields';
import { useWellnessForm } from '@/components/wellness/useWellnessForm';

type TabKey = 'period' | 'intimacy' | 'wellness';

interface EntryModalProps {
  date: string;
  entries: Entry[];
  onClose: () => void;
  onSave: (deletedEntryId?: string) => Promise<void>;
  wellnessEntry?: WellnessEntry | null;
  onWellnessSaved: (entry: WellnessEntry) => void;
}

const TABS: { key: TabKey; label: string; activeClass: string; icon: React.ReactNode }[] = [
  {
    key: 'period', label: 'Period', activeClass: 'bg-app-border text-period',
    icon: <path d="M12 21.5c4.5-3.6 8-7.4 8-11.6A6 6 0 0 0 12 4a6 6 0 0 0-8 5.9c0 4.2 3.5 8 8 11.6z" />,
  },
  {
    key: 'intimacy', label: 'Intimacy', activeClass: 'bg-app-border text-intimacy',
    icon: <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />,
  },
  {
    key: 'wellness', label: 'Wellness', activeClass: 'bg-app-border text-wellness',
    icon: <path d="M3 12h4l2 6 4-14 2 8h6" />,
  },
];

export default function EntryModal({ date, entries, onClose, onSave, wellnessEntry, onWellnessSaved }: EntryModalProps) {
  const dayEntries = entries.filter((e) => e.date.split('T')[0] === date.split('T')[0]);
  const hasPeriod = dayEntries.some((e) => ['period_start', 'period_end'].includes(e.entry_type));
  const hasSex = dayEntries.some((e) => e.entry_type === 'sex');

  const [activeTab, setActiveTab] = useState<TabKey>(
    hasPeriod ? 'period' : hasSex ? 'intimacy' : wellnessEntry ? 'wellness' : 'period'
  );

  const wellness = useWellnessForm(date, wellnessEntry, onWellnessSaved, onClose);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const isFuture = isFutureDate(new Date(date));

  return (
    <div className="modal-overlay fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center sm:p-4 z-50">
      <div className="modal-content bg-app-elevated rounded-t-[28px] sm:rounded-2xl shadow-2xl w-full sm:max-w-md flex flex-col max-h-[92dvh]">
        <div className="w-10 h-1 rounded-full bg-app-border mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex justify-between items-center px-6 pt-4 sm:pt-5 pb-4 border-b border-app-border shrink-0">
          <div>
            <p className="text-xs font-semibold text-ink-faint uppercase tracking-wide">Log entry</p>
            <h2 className="text-lg font-bold text-ink">
              {new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' })}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-app-surface2 text-ink-dim hover:bg-app-surface2 transition-colors text-lg font-bold"
          >
            ×
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-app-surface2 rounded-xl p-1 mx-6 mt-4 shrink-0">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  active ? t.activeClass : 'text-ink-dim hover:text-ink'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  {t.icon}
                </svg>
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {isFuture ? (
            <p className="text-sm text-ink-faint text-center py-8">Cannot create entries for future dates</p>
          ) : (
            <>
              {activeTab === 'period' && <PeriodTab date={date} entries={entries} onSave={onSave} />}
              {activeTab === 'intimacy' && <IntimacyTab date={date} entries={entries} onSave={onSave} />}
              {activeTab === 'wellness' && (
                <div className="space-y-6">
                  <WellnessFormFields {...wellness} />
                  <div className="space-y-2 pt-2 border-t border-app-border">
                    <button
                      type="button"
                      onClick={wellness.handleSave}
                      disabled={wellness.saving}
                      className="w-full py-3 rounded-xl bg-accent text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-colors mt-4"
                    >
                      {wellness.saving ? 'Saving…' : 'Save Log'}
                    </button>
                    {wellnessEntry && (
                      <button
                        type="button"
                        onClick={wellness.handleDelete}
                        disabled={wellness.deleting}
                        className="w-full py-2 rounded-xl text-sm font-medium text-period hover:opacity-80 hover:bg-period/10 disabled:opacity-50 transition-colors"
                      >
                        {wellness.deleting ? 'Deleting…' : '🗑 Delete this log'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
