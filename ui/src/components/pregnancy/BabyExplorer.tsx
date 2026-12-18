'use client';

import { useEffect, useState } from 'react';
import BabyNebula from './BabyNebula';
import { FETUS_CREDIT } from './meshCloud';
import { sizeComparison, stageFor } from './stages';

interface BabyExplorerProps {
  /** The real current week when pregnant, otherwise null (free exploring). */
  currentWeek: number | null;
}

const clampWeek = (w: number) => Math.max(0, Math.min(40, w));

export default function BabyExplorer({ currentWeek }: BabyExplorerProps) {
  const [week, setWeek] = useState(currentWeek === null ? 0 : clampWeek(currentWeek));
  const [playing, setPlaying] = useState(false);

  // Follow the real week when it first arrives or ticks over.
  useEffect(() => {
    if (currentWeek !== null) setWeek(clampWeek(currentWeek));
  }, [currentWeek]);

  // "Watch it grow": sweep from week 0 to 40.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setWeek((w) => {
        if (w >= 40) {
          setPlaying(false);
          return 40;
        }
        return Math.min(40, Math.round((w + 0.25) * 100) / 100);
      });
    }, 90);
    return () => clearInterval(id);
  }, [playing]);

  const whole = Math.floor(week);
  const stage = stageFor(week);
  const fruit = sizeComparison(week);
  const away = currentWeek !== null && whole !== clampWeek(currentWeek);

  return (
    <div className="space-y-4">
      <div className="relative rounded-[22px] border border-app-border overflow-hidden bg-[radial-gradient(ellipse_at_center,#2b2119_0%,#0e0b09_75%)]">
        <BabyNebula week={week} className="w-full h-[420px]" />
        <div className="pointer-events-none absolute left-4 top-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">Week</p>
          <p className="font-display text-3xl font-bold text-ink leading-none">{whole}</p>
        </div>
        {currentWeek !== null && !away && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-[color-mix(in_srgb,var(--app-accent)_20%,transparent)] px-2.5 py-1 text-[11px] font-bold text-accent">
            You are here
          </span>
        )}
        <div className="pointer-events-none absolute bottom-1.5 left-0 right-0 px-3 text-center leading-tight">
          <p className="text-[10.5px] text-ink-faint">Drag to rotate · pinch to zoom · an illustration, not a medical image</p>
          <p className="text-[9px] text-ink-faint opacity-70 mt-0.5">{FETUS_CREDIT}</p>
        </div>
      </div>

      <div className="rounded-[18px] border border-app-border bg-app-surface p-4">
        <p className="font-display text-lg font-bold text-ink">{stage.title}</p>
        {fruit && <p className="text-[12px] font-semibold text-accent mt-0.5">About the size of a {fruit}</p>}
        <p className="text-sm text-ink-dim mt-2">{stage.blurb}</p>
      </div>

      <div className="rounded-[18px] border border-app-border bg-app-surface p-4 space-y-3">
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          value={Math.round(week)}
          onChange={(e) => {
            setPlaying(false);
            setWeek(Number(e.target.value));
          }}
          className="w-full accent-[var(--app-accent)]"
          aria-label="Pregnancy week"
        />
        <div className="flex justify-between text-[10.5px] text-ink-faint">
          <span>Seed</span>
          <span>12</span>
          <span>20</span>
          <span>28</span>
          <span>40</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              if (week >= 40) setWeek(0);
              setPlaying((p) => !p);
            }}
            className="flex-1 rounded-2xl bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] text-accent font-semibold text-sm py-2.5"
          >
            {playing ? 'Pause' : 'Watch it grow'}
          </button>
          {away && currentWeek !== null && (
            <button
              onClick={() => {
                setPlaying(false);
                setWeek(clampWeek(currentWeek));
              }}
              className="flex-1 rounded-2xl border border-app-border text-ink font-semibold text-sm py-2.5"
            >
              Back to week {clampWeek(currentWeek)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
