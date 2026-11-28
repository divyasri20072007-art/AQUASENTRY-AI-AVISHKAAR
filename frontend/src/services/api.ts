import { AquaLocateAnalysisResponse, AquaLocateObservationItem } from '../types/api';

function getApiBase(): string {
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim().length > 0) {
    let clean = envUrl.trim().replace(/\/+$/, '');
    if (!clean.endsWith('/api') && !clean.includes('/api/')) {
      clean = `${clean}/api`;
    }
    return clean;
  }
  return '/api';
}

const API_BASE = getApiBase();

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${url}`, options);
  } catch (err: any) {
    throw new Error(err?.message || `Network error connecting to ${url}`);
  }

  // Consume the response body stream EXACTLY ONCE as text
  // This guarantees 'body stream already read' error can never occur
  let rawText = '';
  try {
    rawText = await res.text();
  } catch (readErr: any) {
    throw new Error(`Failed to read response from ${url}: ${readErr?.message || 'Stream read error'}`);
  }

  // Safely parse JSON if present
  let data: any = null;
  if (rawText && rawText.trim().length > 0) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status} ${res.statusText || ''})`.trim();
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') {
        detail = data.detail;
      } else if (Array.isArray(data.detail)) {
        // FastAPI 422 validation errors contain list of {loc, msg, type}
        detail = data.detail.map((d: any) => d.msg || JSON.stringify(d)).join('; ');
      } else if (data.message) {
        detail = data.message;
      } else {
        detail = JSON.stringify(data);
      }
    } else if (rawText && rawText.trim().length > 0) {
      detail = rawText.slice(0, 300);
    }
    throw new Error(detail);
  }

  return (data !== null ? data : (rawText as unknown as T)) as T;
}

export const api = {
  health: () => request<any>('/health'),
  getVillages: () => request<any[]>('/villages'),
  createVillage: (data: any) =>
    request<any>('/villages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateWaterProfile: (villageId: number, data: any) =>
    request<any>(`/villages/${villageId}/water-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  getDashboard: (villageId: number) => request<any>(`/dashboard/${villageId}`),
  getHistoricalWeather: (villageId: number, days = 30, includeCached = true) =>
    request<any>(`/weather/historical?village_id=${villageId}&days=${days}&include_cached_on_error=${includeCached}`),
  getForecastWeather: (villageId: number, days = 7, includeCached = true) =>
    request<any>(`/weather/forecast?village_id=${villageId}&days=${days}&include_cached_on_error=${includeCached}`),
  getNasaPower: (villageId: number, days = 30) =>
    request<any>(`/weather/nasa-power?village_id=${villageId}&days=${days}`),
  getGroundwater: (villageId: number) => request<any>(`/groundwater/${villageId}`),
  addGroundwaterMeasurement: (data: any) =>
    request<any>('/groundwater/measurement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  importCsv: (formData: FormData) =>
    request<any>('/data/import', {
      method: 'POST',
      body: formData,
    }),
  getDataSources: () => request<any>('/data/sources'),
  testExternalApis: () => request<any>('/data/test-connection'),
  analyzeVision: (formData: FormData) =>
    request<any>('/vision/analyze', {
      method: 'POST',
      body: formData,
    }),
  getVisionHistory: (villageId?: number) =>
    request<any>(villageId ? `/vision/history?village_id=${villageId}` : '/vision/history'),
  compareVision: (baselineAnalysisId: number, followupAnalysisId: number) =>
    request<any>('/vision/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseline_analysis_id: baselineAnalysisId,
        followup_analysis_id: followupAnalysisId,
      }),
    }),
  runPrediction: (data: any) =>
    request<any>('/prediction/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  getLatestPrediction: (villageId: number) => request<any>(`/prediction/${villageId}`),
  getRisk: (villageId: number) => request<any>(`/risk/${villageId}`),
  getExplain: (villageId: number) => request<any>(`/explain/${villageId}`),
  getInterventionCatalog: () => request<any>('/interventions/catalog'),
  optimizeInterventions: (data: any) =>
    request<any>('/interventions/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  loadDemoScenario: (scenario: 'normal_sufficient' | 'reduced_rainfall_high_demand') =>
    request<any>('/demo/load-scenario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    }),
  // AquaLocate AI Underground Groundwater Potential
  analyzeAquaLocate: (formData: FormData) =>
    request<AquaLocateAnalysisResponse>('/aqualocate/analyze', {
      method: 'POST',
      body: formData,
    }),
  getAquaLocateResult: (analysisId: number) =>
    request<AquaLocateAnalysisResponse>(`/aqualocate/result/${analysisId}`),
  getAquaLocateMap: (analysisId: number) =>
    request<any>(`/aqualocate/map/${analysisId}`),
  getAquaLocateExplain: (analysisId: number) =>
    request<any>(`/aqualocate/explain/${analysisId}`),
  addAquaLocateObservation: (data: any) =>
    request<AquaLocateObservationItem>('/aqualocate/groundwater-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  importAquaLocateObservations: (formData: FormData) =>
    request<any>('/aqualocate/import-observations', {
      method: 'POST',
      body: formData,
    }),
  listAquaLocateAnalyses: (limit = 10) =>
    request<any[]>(`/aqualocate/analyses?limit=${limit}`),
};
