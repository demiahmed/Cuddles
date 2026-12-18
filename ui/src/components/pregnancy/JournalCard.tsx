'use client';

import { useRef, useState } from 'react';
import { JournalItem } from '@/types/pregnancy';
import { addJournal, downscaleImage, removeJournal, savePhotoToDevice, toDateKey } from '@/utils/pregnancy';

interface JournalCardProps {
  journal: JournalItem[] | undefined;
  onChanged: () => Promise<void>;
}

export default function JournalCard({ journal = [], onChanged }: JournalCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(toDateKey(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photoCount = journal.filter((j) => j.photo_url).length;

  const submit = async () => {
    if (!file && !note.trim()) {
      setError('Add a photo or a note first');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const photo = file ? await downscaleImage(file) : null;
      await addJournal(date, note, photo);
      setFile(null);
      setNote('');
      if (fileRef.current) fileRef.current.value = '';
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-app-border bg-app-surface p-4 space-y-4">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">Bump journal</p>
        <p className="text-[12px] text-ink-faint">
          {photoCount} photo{photoCount === 1 ? '' : 's'} · stays on your own server
        </p>
      </div>

      <div className="space-y-2">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="How are you feeling this week?"
          className="w-full rounded-xl border border-app-border bg-app-bg px-3 py-2.5 text-sm text-ink resize-none"
        />
        <div className="flex gap-2 items-center">
          <input
            type="date"
            value={date}
            max={toDateKey(new Date())}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-ink"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="hidden"
            id="journal-photo"
          />
          <label
            htmlFor="journal-photo"
            className="flex-1 text-center rounded-xl border border-dashed border-app-border text-ink-dim text-sm py-2 cursor-pointer truncate px-2"
          >
            {file ? file.name : '📷 Add photo'}
          </label>
        </div>
        <button
          onClick={submit}
          disabled={busy}
          className="w-full rounded-2xl bg-accent text-white font-semibold text-sm py-2.5 disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save to journal'}
        </button>
        {error && <p className="text-sm text-period">{error}</p>}
      </div>

      {journal.length > 0 && (
        <ol className="space-y-4 border-l border-app-border pl-4 ml-1">
          {[...journal].reverse().map((j) => (
            <li key={j.id} className="relative">
              <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-accent" />
              <p className="text-[12px] font-semibold text-ink-dim">
                {j.week !== null && <span className="text-accent">Week {j.week} · </span>}
                {j.date}
              </p>
              {j.photo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={j.photo_url}
                  alt={`Bump photo, week ${j.week ?? ''}`}
                  loading="lazy"
                  className="mt-2 w-full max-h-96 object-cover rounded-2xl border border-app-border"
                />
              )}
              {j.note && <p className="text-sm text-ink mt-2 whitespace-pre-wrap">{j.note}</p>}
              <div className="flex gap-4 mt-2 text-[12px] font-semibold">
                {j.photo_url && (
                  <button
                    onClick={() => savePhotoToDevice(j.photo_url!, `bump-week-${j.week ?? 'x'}-${j.date}.jpg`)}
                    className="text-accent"
                  >
                    Save to phone
                  </button>
                )}
                <button
                  onClick={async () => {
                    if (!window.confirm('Delete this journal entry?')) return;
                    await removeJournal(j.id).catch(() => null);
                    await onChanged();
                  }}
                  className="text-ink-faint"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
