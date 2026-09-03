'use client';

import { useState } from 'react';
import FlowOptions from '@/components/period/FlowOptions';
import { Entry, FlowType } from '@/types';
import { saveEntry, deleteEntry } from '@/utils/api';

interface Props {
  date: string;
  entries: Entry[];
  onSave: () => Promise<void>;
}

export default function PeriodTab({ date, entries, onSave }: Props) {
  const existing = entries.find(
    (e) => e.date.split('T')[0] === date.split('T')[0] && ['period_start', 'period_end'].includes(e.entry_type)
  );
  const [flow, setFlow] = useState<FlowType>(existing?.flow ?? 'none');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSave() {
    setSaving(true);
    setMessage('');
    try {
      if (flow === 'none') {
        if (existing) await deleteEntry(existing.entry_type, existing.id!.toString());
      } else {
        await saveEntry({
          date,
          entry_type: existing?.entry_type ?? 'period_start',
          flow,
          ...(existing ? { id: existing.id } : {}),
        });
      }
      await onSave();
      setMessage('Saved!');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!existing || !confirm('Delete this period entry?')) return;
    await deleteEntry(existing.entry_type, existing.id!.toString());
    setFlow('none');
    await onSave();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Flow</p>
        {existing && (
          <button type="button" onClick={handleDelete} className="text-xs font-semibold text-period hover:opacity-80">
            Delete entry
          </button>
        )}
      </div>
      <FlowOptions selectedFlow={flow} onFlowSelect={setFlow} />
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="w-full py-3 rounded-xl bg-accent text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-colors"
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
      {message && <p className="text-xs text-ink-dim text-center">{message}</p>}
    </div>
  );
}
