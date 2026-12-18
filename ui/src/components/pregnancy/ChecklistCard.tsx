'use client';

import { useState } from 'react';
import { ChecklistEntry, ChecklistKind } from '@/types/pregnancy';
import { addChecklistItem, removeChecklistItem, updateChecklistItem } from '@/utils/pregnancy';

interface ChecklistCardProps {
  items: ChecklistEntry[] | undefined;
  onChanged: () => Promise<void>;
}

const TABS: { kind: ChecklistKind; label: string; empty: string; placeholder: string }[] = [
  { kind: 'bag', label: 'Hospital bag', empty: 'Nothing on the list yet.', placeholder: 'Add something to pack' },
  { kind: 'plan', label: 'Birth plan', empty: 'No notes yet.', placeholder: 'Add a preference or note' },
];

export default function ChecklistCard({ items = [], onChanged }: ChecklistCardProps) {
  const [kind, setKind] = useState<ChecklistKind>('bag');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const tab = TABS.find((t) => t.kind === kind)!;
  const list = items.filter((i) => i.kind === kind);
  const done = list.filter((i) => i.done).length;

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  };

  return (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4 space-y-3">
      <div className="flex gap-1 rounded-xl bg-app-bg p-1">
        {TABS.map((t) => (
          <button
            key={t.kind}
            onClick={() => setKind(t.kind)}
            className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${
              kind === t.kind ? 'bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] text-accent' : 'text-ink-dim'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {list.length > 0 && (
        <p className="text-[12px] text-ink-faint">
          {done} of {list.length} {kind === 'bag' ? 'packed' : 'covered'}
        </p>
      )}

      {list.length === 0 && <p className="text-sm text-ink-faint">{tab.empty}</p>}

      <ul className="divide-y divide-app-border">
        {list.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-2">
            <input
              type="checkbox"
              checked={i.done}
              onChange={() => run(() => updateChecklistItem(i.id, { done: !i.done }))}
              className="w-5 h-5 accent-[var(--app-accent)] shrink-0"
              aria-label={i.text}
            />
            <span className={`flex-1 text-sm ${i.done ? 'text-ink-faint line-through' : 'text-ink'}`}>{i.text}</span>
            <button
              onClick={() => run(() => removeChecklistItem(i.id))}
              aria-label={`Remove ${i.text}`}
              className="text-ink-faint text-lg leading-none"
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && text.trim()) run(async () => { await addChecklistItem(kind, text); setText(''); });
          }}
          placeholder={tab.placeholder}
          maxLength={200}
          className="flex-1 min-w-0 rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-ink"
        />
        <button
          onClick={() => text.trim() && run(async () => { await addChecklistItem(kind, text); setText(''); })}
          className="rounded-xl bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] text-accent font-semibold text-sm px-4"
        >
          Add
        </button>
      </div>
      {error && <p className="text-sm text-period">{error}</p>}
    </div>
  );
}
