/**
 * Central API origin & auth header resolver for Web + Capacitor Android.
 * Priority:
 *   1. User-configured server URL stored in localStorage ('aquasentry_api_origin')
 *   2. Build-time env var VITE_API_BASE_URL
 *   3. Empty string (relative '/api' for Vite proxy / same-origin web hosting)
 */

const API_ORIGIN_KEY = 'aquasentry_api_origin';

export function getApiOrigin(): string {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(API_ORIGIN_KEY) : null;
    if (saved && saved.trim().length > 0) {
      return saved.trim().replace(/\/+$/, '').replace(/\/api$/, '');
    }
  } catch {}
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '').replace(/\/api$/, '');
  }
  return '';
}

export function setApiOrigin(url: string): void {
  try {
    const clean = url.trim().replace(/\/+$/, '').replace(/\/api$/, '');
    if (!clean) localStorage.removeItem(API_ORIGIN_KEY);
    else localStorage.setItem(API_ORIGIN_KEY, clean);
  } catch {}
}

export function getApiBase(): string {
  const origin = getApiOrigin();
  return origin ? `${origin}/api` : '/api';
}

export function getAuthHeaders(extra?: HeadersInit): HeadersInit {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('aquasentry_token') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
    Object.assign(h, extra);
  }
  return h;
}
