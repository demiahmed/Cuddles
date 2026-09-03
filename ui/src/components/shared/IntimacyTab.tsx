'use client';

import { useState } from 'react';
import { Entry, ProtectionType } from '@/types';
import { saveEntry, deleteEntry } from '@/utils/api';

interface Props {
  date: string;
  entries: Entry[];
  onSave: (deletedEntryId?: string) => Promise<void>;
}

function ProtectionPicker({ value, onChange }: { value: ProtectionType; onChange: (v: 'protected' | 'unprotected') => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {(['protected', 'unprotected'] as const).map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`py-3 rounded-xl border-2 text-sm font-semibold capitalize transition-all ${
            value === opt
              ? 'border-intimacy bg-intimacy/10 text-intimacy shadow'
              : 'border-app-border text-ink-dim hover:border-intimacy/40'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="Satisfaction rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          title={`${n} star${n !== 1 ? 's' : ''}`}
          className="flex-1 flex items-center justify-center py-2 rounded-lg border-2 border-app-border hover:border-intimacy/40 transition-colors"
        >
          <svg
            viewBox="0 0 20 20"
            fill={n <= value ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={n <= value ? 0 : 1.5}
            className={`w-6 h-6 ${n <= value ? 'text-intimacy' : 'text-ink-faint'}`}
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118l-2.8-2.034c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

function TimeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative flex items-center gap-3 rounded-xl border-2 border-app-border px-4 py-3 hover:border-intimacy/40 transition-colors">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-intimacy shrink-0">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
      </svg>
      <span className={`text-sm font-semibold flex-1 ${value ? 'text-ink' : 'text-ink-faint'}`}>
        {value || 'Set a time (optional)'}
      </span>
      {/* Real, full-size input overlaid invisibly (not sr-only/1px) so desktop browsers
          can still target its native hour/minute segments and picker affordance — a
          near-zero-size input works on mobile (any tap opens the full picker) but
          leaves desktop Chrome with nothing real to click. */}
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
  );
}

function EntryCard({
  entry, index, isEditing, onEditToggle, onDelete, draft, setDraft, onSaveEdit,
}: {
  entry: Entry;
  index: number;
  isEditing: boolean;
  onEditToggle: () => void;
  onDelete: () => void;
  draft: { protection: ProtectionType; timeOfDay: string; satisfaction: number };
  setDraft: (d: { protection: ProtectionType; timeOfDay: string; satisfaction: number }) => void;
  onSaveEdit: () => void;
}) {
  return (
    <div className="rounded-xl border border-app-border bg-app-surface p-4 space-y-3">
      <div className="flex justify-between items-center">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">Entry {index + 1}</span>
        <div className="flex gap-3">
          <button type="button" onClick={onEditToggle} className="text-xs font-semibold text-accent hover:opacity-80">
            {isEditing ? 'Cancel' : 'Edit'}
          </button>
          <button type="button" onClick={onDelete} className="text-xs font-semibold text-period hover:opacity-80">
            Delete
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <ProtectionPicker value={draft.protection} onChange={(v) => setDraft({ ...draft, protection: v })} />
          <TimeField value={draft.timeOfDay} onChange={(v) => setDraft({ ...draft, timeOfDay: v })} />
          <StarRating value={draft.satisfaction} onChange={(v) => setDraft({ ...draft, satisfaction: v })} />
          <button
            type="button"
            onClick={onSaveEdit}
            className="w-full py-2.5 rounded-xl bg-accent text-white text-sm font-bold hover:opacity-90 transition-colors"
          >
            Save Changes
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 text-sm text-ink-dim">
          <span className="capitalize font-medium text-ink">{entry.protected ?? 'unspecified'}</span>
          {entry.time_of_day && <span>{entry.time_of_day}</span>}
          <span className="ml-auto flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <svg key={n} viewBox="0 0 20 20" fill="currentColor" className={`w-3.5 h-3.5 ${n <= (entry.satisfaction ?? 0) ? 'text-intimacy' : 'text-ink-faint'}`}>
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118l-2.8-2.034c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

export default function IntimacyTab({ date, entries, onSave }: Props) {
  const dayEntries = entries.filter((e) => e.date.split('T')[0] === date.split('T')[0] && e.entry_type === 'sex');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{ protection: ProtectionType; timeOfDay: string; satisfaction: number }>({ protection: null, timeOfDay: '', satisfaction: 0 });
  const [showAdd, setShowAdd] = useState(dayEntries.length === 0);
  const [addDraft, setAddDraft] = useState<{ protection: ProtectionType; timeOfDay: string; satisfaction: number }>({ protection: null, timeOfDay: '', satisfaction: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function handleAddSave() {
    if (!addDraft.protection) return setMessage('Protection type is required');
    if (!addDraft.satisfaction) return setMessage('Satisfaction rating is required');
    setSaving(true);
    setMessage('');
    try {
      await saveEntry({
        date,
        entry_type: 'sex',
        protected: addDraft.protection,
        time_of_day: addDraft.timeOfDay || null,
        satisfaction: addDraft.satisfaction,
      });
      await onSave();
      setAddDraft({ protection: null, timeOfDay: '', satisfaction: 0 });
      setShowAdd(false);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  }

  async function handleEditSave(entry: Entry) {
    if (!editDraft.protection) return setMessage('Protection type is required');
    if (!editDraft.satisfaction) return setMessage('Satisfaction rating is required');
    setSaving(true);
    setMessage('');
    try {
      await saveEntry({
        id: entry.id,
        date: entry.date,
        entry_type: 'sex',
        protected: editDraft.protection,
        time_of_day: editDraft.timeOfDay || null,
        satisfaction: editDraft.satisfaction,
      });
      await onSave();
      setEditingId(null);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to update entry');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(entry: Entry) {
    if (!confirm('Delete this entry?')) return;
    const result = await deleteEntry(entry.entry_type, entry.id!.toString());
    if (result.success) {
      await onSave(entry.id!.toString());
    } else {
      setMessage(result.error || 'Failed to delete entry');
    }
  }

  return (
    <div className="space-y-4">
      {dayEntries.map((entry, i) => (
        <EntryCard
          key={entry.id}
          entry={entry}
          index={i}
          isEditing={editingId === entry.id}
          onEditToggle={() => {
            if (editingId === entry.id) {
              setEditingId(null);
            } else {
              setEditingId(entry.id!);
              setEditDraft({ protection: entry.protected ?? null, timeOfDay: entry.time_of_day ?? '', satisfaction: entry.satisfaction ?? 0 });
            }
          }}
          onDelete={() => handleDelete(entry)}
          draft={editDraft}
          setDraft={setEditDraft}
          onSaveEdit={() => handleEditSave(entry)}
        />
      ))}

      {showAdd ? (
        <div className="rounded-xl border border-app-border bg-app-surface p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">
            {dayEntries.length > 0 ? 'New entry' : 'Log intimacy'}
          </p>
          <ProtectionPicker value={addDraft.protection} onChange={(v) => setAddDraft({ ...addDraft, protection: v })} />
          <TimeField value={addDraft.timeOfDay} onChange={(v) => setAddDraft({ ...addDraft, timeOfDay: v })} />
          <StarRating value={addDraft.satisfaction} onChange={(v) => setAddDraft({ ...addDraft, satisfaction: v })} />
          <div className="flex gap-2">
            {dayEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="flex-1 py-2.5 rounded-xl border border-app-border text-ink-dim text-sm font-semibold hover:bg-app-surface2"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={handleAddSave}
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-accent text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="w-full py-3 rounded-xl border-2 border-dashed border-app-border text-sm font-semibold text-intimacy hover:border-intimacy/40 hover:bg-intimacy/5 transition-colors"
        >
          + Add another entry
        </button>
      )}

      {message && <p className="text-xs text-period text-center">{message}</p>}
    </div>
  );
}
