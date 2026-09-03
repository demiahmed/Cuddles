'use client';

import { useEffect } from 'react';
import { WellnessEntry } from '@/types/wellness';
import { useWellnessForm } from './useWellnessForm';
import WellnessFormFields from './WellnessFormFields';

interface Props {
  date: string;
  existing?: WellnessEntry | null;
  onClose: () => void;
  onSaved: (entry: WellnessEntry) => void;
  onDeleted?: () => void;
}

export default function WellnessForm({ date, existing, onClose, onSaved, onDeleted }: Props) {
  const s = useWellnessForm(date, existing, onSaved, onDeleted);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
      <div className="bg-app-elevated w-full sm:max-w-lg sm:rounded-2xl rounded-t-[28px] shadow-2xl flex flex-col max-h-[92dvh]">
        <div className="w-10 h-1 rounded-full bg-app-border mx-auto mt-3 sm:hidden" />
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-app-border shrink-0">
          <div>
            <h2 className="text-lg font-bold text-ink">Daily Wellness Log</h2>
            <p className="text-xs text-ink-faint mt-0.5">{date}</p>
          </div>
          <button
            onClick={onClose}
            className="text-ink-faint hover:text-ink-dim text-2xl leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-5 py-4">
          <WellnessFormFields {...s} />
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-app-border shrink-0 space-y-2">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-app-border text-ink-dim text-sm font-semibold hover:bg-app-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={s.handleSave}
              disabled={s.saving}
              className="flex-2 py-2.5 px-6 rounded-xl bg-accent text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-colors"
            >
              {s.saving ? 'Saving…' : 'Save Log'}
            </button>
          </div>
          {existing && (
            <button
              type="button"
              onClick={s.handleDelete}
              disabled={s.deleting}
              className="w-full py-2 rounded-xl text-sm font-medium text-period hover:opacity-80 hover:bg-period/10 disabled:opacity-50 transition-colors"
            >
              {s.deleting ? 'Deleting…' : '🗑 Delete this log'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
