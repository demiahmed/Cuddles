import {
  ChecklistEntry,
  ChecklistKind,
  DatingBasis,
  JournalItem,
  KickSummary,
  PregnancyOverview,
  WeightEntry,
} from '@/types/pregnancy';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((body && body.error) || `Request failed (${res.status})`);
  }
  return body as T;
}

const json = (method: string, data?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: data === undefined ? undefined : JSON.stringify(data),
});

export const fetchPregnancy = () => request<PregnancyOverview>('/api/pregnancy');

export const startPregnancy = (basis: DatingBasis, date: string, test_date?: string) =>
  request<PregnancyOverview>('/api/pregnancy', json('POST', { basis, date, test_date }));

export const updatePregnancyDating = (basis: DatingBasis, date: string, test_date?: string) =>
  request<PregnancyOverview>('/api/pregnancy', json('PUT', { basis, date, test_date }));

export const endPregnancy = (outcome: 'birth' | 'loss' | 'other' | null) =>
  request<PregnancyOverview>('/api/pregnancy/end', json('POST', { outcome }));

export const addKick = () =>
  request<KickSummary & { added: { id: number } }>('/api/pregnancy/kicks', json('POST'));

export const removeKick = (id: number) =>
  request<KickSummary>(`/api/pregnancy/kicks/${id}`, json('DELETE'));

export const saveWeight = (date: string, weight_kg: number) =>
  request<WeightEntry[]>('/api/pregnancy/weights', json('POST', { date, weight_kg }));

export const removeWeight = (id: number) =>
  request<WeightEntry[]>(`/api/pregnancy/weights/${id}`, json('DELETE'));

export const addJournal = (date: string, note: string, photo: Blob | null) => {
  const form = new FormData();
  form.set('date', date);
  form.set('note', note);
  if (photo) form.set('photo', photo, 'photo.jpg');
  return request<JournalItem[]>('/api/pregnancy/journal', { method: 'POST', body: form });
};

export const removeJournal = (id: number) =>
  request<JournalItem[]>(`/api/pregnancy/journal/${id}`, json('DELETE'));

export const addChecklistItem = (kind: ChecklistKind, text: string) =>
  request<ChecklistEntry[]>('/api/pregnancy/checklist', json('POST', { kind, text }));

export const updateChecklistItem = (id: number, patch: { done?: boolean; text?: string }) =>
  request<ChecklistEntry[]>(`/api/pregnancy/checklist/${id}`, json('PATCH', patch));

export const removeChecklistItem = (id: number) =>
  request<ChecklistEntry[]>(`/api/pregnancy/checklist/${id}`, json('DELETE'));

/** Shrink a phone photo before upload: keeps backups small and uploads quick. */
export async function downscaleImage(file: File, maxEdge = 1600, quality = 0.85): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob) return blob;
  } catch {
    // fall through: send the original and let the server validate it
  }
  return file;
}

/** Save a photo to the phone: the share sheet where available, else a normal download. */
export async function savePhotoToDevice(url: string, filename: string): Promise<void> {
  const blob = await (await fetch(url)).blob();
  const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
}

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
