import { useState } from 'react';
import { WellnessEntry, MoodScore, FoodQuality } from '@/types/wellness';
import { saveWellnessEntry, deleteWellnessEntry } from '@/utils/wellness';

export function useWellnessForm(date: string, existing: WellnessEntry | null | undefined, onSaved: (entry: WellnessEntry) => void, onDeleted?: () => void) {
  const [mood, setMood] = useState<MoodScore | null>(existing?.mood_score ?? null);
  const [energy, setEnergy] = useState<number | null>(existing?.energy_level ?? null);
  const [stress, setStress] = useState<number | null>(existing?.stress_level ?? null);
  const [sleepHours, setSleepHours] = useState<number | null>(existing?.sleep_hours ?? null);
  const [sleepQuality, setSleepQuality] = useState<number | null>(existing?.sleep_quality ?? null);
  const [foodQuality, setFoodQuality] = useState<FoodQuality | null>(existing?.food_quality ?? null);
  const [foodNotes, setFoodNotes] = useState(existing?.food_notes ?? '');
  const [workout, setWorkout] = useState(existing?.workout ?? false);
  const [workoutTypes, setWorkoutTypes] = useState<string[]>(existing?.workout_type ?? []);
  const [workoutDuration, setWorkoutDuration] = useState<number | null>(existing?.workout_duration_min ?? null);
  const [hasPain, setHasPain] = useState(existing?.has_pain ?? false);
  const [painLocations, setPainLocations] = useState<string[]>(existing?.pain_locations ?? []);
  const [painLevel, setPainLevel] = useState<number | null>(existing?.pain_level ?? null);
  const [painNotes, setPainNotes] = useState(existing?.pain_notes ?? '');
  const [partnerRating, setPartnerRating] = useState<number | null>(existing?.partner_rating ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function toggleChip(arr: string[], val: string, set: (a: string[]) => void) {
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  }

  async function handleSave() {
    setSaving(true);
    const result = await saveWellnessEntry({
      date,
      mood_score: mood,
      energy_level: energy,
      stress_level: stress,
      sleep_hours: sleepHours,
      sleep_quality: sleepQuality,
      food_quality: foodQuality,
      food_notes: foodNotes || null,
      workout,
      workout_type: workoutTypes,
      workout_duration_min: workoutDuration,
      has_pain: hasPain,
      pain_locations: painLocations,
      pain_level: painLevel,
      pain_notes: painNotes || null,
      partner_rating: partnerRating,
      notes: notes || null,
    });
    setSaving(false);
    if (result) onSaved(result);
  }

  async function handleDelete() {
    if (!confirm('Delete this wellness log? This cannot be undone.')) return;
    setDeleting(true);
    const ok = await deleteWellnessEntry(date);
    setDeleting(false);
    if (ok) onDeleted?.();
  }

  return {
    mood, setMood, energy, setEnergy, stress, setStress,
    sleepHours, setSleepHours, sleepQuality, setSleepQuality,
    foodQuality, setFoodQuality, foodNotes, setFoodNotes,
    workout, setWorkout, workoutTypes, setWorkoutTypes, workoutDuration, setWorkoutDuration,
    hasPain, setHasPain, painLocations, setPainLocations, painLevel, setPainLevel, painNotes, setPainNotes,
    partnerRating, setPartnerRating, notes, setNotes,
    saving, deleting, handleSave, handleDelete, toggleChip,
  };
}

export type WellnessFormState = ReturnType<typeof useWellnessForm>;
