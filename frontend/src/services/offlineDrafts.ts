/**
 * Safe local complaint drafts queue (for offline mobile usage).
 * Drafts are NEVER silently submitted behind the user's back — when connectivity
 * returns, the citizen explicitly confirms submission.
 */

export interface ComplaintDraft {
  id: string;
  created_at: string;
  reporter_name: string;
  phone?: string;
  village_id?: string;
  category: string;
  title?: string;
  description: string;
  latitude?: number | null;
  longitude?: number | null;
  photo_data_url?: string | null;
  photo_name?: string | null;
}

const DRAFTS_KEY = 'aquasentry_offline_complaint_drafts';

export function readComplaintDrafts(): ComplaintDraft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveComplaintDraft(draft: Omit<ComplaintDraft, 'id' | 'created_at'>): ComplaintDraft {
  const full: ComplaintDraft = {
    ...draft,
    id: `DRAFT-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  const next = [full, ...readComplaintDrafts()].slice(0, 10);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // If photo data URL exceeds quota, retry saving draft text safely without photo
    const textOnly: ComplaintDraft = { ...full, photo_data_url: null, photo_name: null };
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([textOnly, ...readComplaintDrafts()].slice(0, 10)));
    return textOnly;
  }
  return full;
}

export function removeComplaintDraft(id: string): void {
  const next = readComplaintDrafts().filter((d) => d.id !== id);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(next));
  } catch {}
}

export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, content] = dataUrl.split(',');
  const mimeMatch = /data:(.*?);base64/.exec(meta);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}
