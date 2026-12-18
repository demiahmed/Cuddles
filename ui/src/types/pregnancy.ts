export type DatingBasis = 'test' | 'lmp' | 'conception' | 'due_date';

export interface ActivePregnancy {
  id: number;
  status: 'active';
  basis: DatingBasis;
  reference_date: string;
  lmp_date: string;
  due_date: string;
  /** day of the first positive test, if known */
  test_date: string | null;
  /** whole days since the first day of the last period */
  days: number;
  week: number;
  /** 0-6, day within the week */
  day: number;
  trimester: 1 | 2 | 3;
  days_to_due: number;
  size: string | null;
}

export interface Kick {
  id: number;
  date: string;
  time: string;
}

export interface KickSummary {
  today: Kick[];
  recent: { date: string; count: number }[];
}

export interface WeightEntry {
  id: number;
  date: string;
  weight_kg: number;
}

export interface JournalItem {
  id: number;
  date: string;
  week: number | null;
  note: string | null;
  photo_url: string | null;
}

export type ChecklistKind = 'bag' | 'plan';

export interface ChecklistEntry {
  id: number;
  kind: ChecklistKind;
  text: string;
  done: boolean;
  position: number;
}

export interface PregnancyOverview {
  active: ActivePregnancy | null;
  /** true during pregnancy, and after it until the next period is logged */
  predictions_paused: boolean;
  kicks?: KickSummary;
  weights?: WeightEntry[];
  journal?: JournalItem[];
  checklist?: ChecklistEntry[];
}
