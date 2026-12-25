import { getApiBase, getAuthHeaders } from './apiConfig';

async function portalFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers: getAuthHeaders(options?.headers),
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      msg = body.detail || body.message || msg;
    } catch {}
    if (
      res.status === 401 &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/register') &&
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('aquasentry_token')
    ) {
      window.dispatchEvent(new CustomEvent('aquasentry-session-expired', { detail: { message: msg } }));
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const portalApi = {
  getBase: () => getApiBase(),
  // Datasets
  getDatasetCatalog: (status?: string, module?: string) => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (module) qs.set('module', module);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return portalFetch<any>(`/datasets/catalog${suffix}`);
  },
  // Modules
  getAquaWaterBudget: (villageId: number) => portalFetch<any>(`/modules/aquawater/budget/${villageId}`),
  getAquaGroundSummary: (villageId: number) => portalFetch<any>(`/modules/aquaground/summary/${villageId}`),
  getAquaAgriPlanner: (villageId: number) => portalFetch<any>(`/modules/aquaagri/planner/${villageId}`),
  getReportSummary: (villageId: number) => portalFetch<any>(`/modules/reports/summary/${villageId}`),
  getReportExportUrl: (reportType: string, villageId: number) => `${getApiBase()}/modules/reports/export/${reportType}/${villageId}`,
  askTeluguAssistant: (question: string, language: 'te' | 'en') =>
    portalFetch<any>('/modules/assistant/telugu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, language }),
    }),
  // Complaints
  listComplaints: (params?: {
    village_id?: number;
    status?: string;
    category?: string;
    priority?: string;
    mine?: boolean;
    tickets?: string[];
    overdue_only?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.village_id) qs.set('village_id', String(params.village_id));
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.priority) qs.set('priority', params.priority);
    if (params?.mine) qs.set('mine', 'true');
    if (params?.tickets && params.tickets.length > 0) qs.set('tickets', params.tickets.join(','));
    if (params?.overdue_only) qs.set('overdue_only', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return portalFetch<any[]>(`/complaints${suffix}`);
  },
  getComplaintStats: () => portalFetch<any>('/complaints/stats'),
  createComplaint: (formData: FormData) =>
    portalFetch<any>('/complaints', { method: 'POST', body: formData }),
  updateComplaint: (id: number, body: { status?: string; priority?: string; officer_notes?: string; assigned_to?: string }) =>
    portalFetch<any>(`/complaints/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  submitComplaintAction: (id: number, formData: FormData) =>
    portalFetch<any>(`/complaints/${id}/action`, { method: 'POST', body: formData }),
  confirmComplaint: (id: number, solved: boolean, feedback?: string) =>
    portalFetch<any>(`/complaints/${id}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ solved, feedback }),
    }),
  escalateComplaint: (id: number, body?: { reason?: string; escalate_to?: string }) =>
    portalFetch<any>(`/complaints/${id}/escalate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    }),
  getComplaintNotifications: (targetRole: 'citizen' | 'officer', tickets?: string[]) => {
    const qs = new URLSearchParams({ target_role: targetRole });
    if (tickets && tickets.length > 0) qs.set('tickets', tickets.join(','));
    return portalFetch<{ unread_count: number; items: any[] }>(`/complaints/notifications?${qs.toString()}`);
  },
  markNotificationRead: (id: number) =>
    portalFetch<any>(`/complaints/notifications/${id}/read`, { method: 'POST' }),
  // Admin
  listUsers: () => portalFetch<any[]>('/modules/admin/users'),
  createUser: (body: { full_name: string; email: string; password: string; role: string; phone?: string; language?: string }) =>
    portalFetch<any>('/modules/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  getSettings: () => portalFetch<any[]>('/modules/admin/settings'),
  saveSetting: (key: string, value_json: Record<string, any>, description?: string) =>
    portalFetch<any>(`/modules/admin/settings/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value_json, description }),
    }),
  // Auth
  register: (body: any) =>
    portalFetch<any>('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  login: (email: string, password: string, expected_role?: 'citizen' | 'officer') =>
    portalFetch<any>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, expected_role }),
    }),
  me: () => portalFetch<any>('/auth/me'),
  logout: () => portalFetch<any>('/auth/logout', { method: 'POST' }),
};
