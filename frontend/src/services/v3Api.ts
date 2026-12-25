import { getApiOrigin, getAuthHeaders } from './apiConfig';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiOrigin()}${path}`, {
    ...init,
    headers: getAuthHeaders(init?.headers),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export const v3Api = {
  getModelStatus: () => req<any>('/api/v3/ai/model-status'),
  getSharedIntelligence: (district: string) =>
    req<any>(`/api/v3/ai/shared-intelligence?district=${encodeURIComponent(district)}`),
  getTelecomStatus: () => req<any>('/api/v3/ai/telecom-status'),
  getSchedulerStatus: () => req<any>('/api/v3/ai/scheduler-status'),
  getGroundwaterRisk: (district?: string) =>
    req<any>(`/api/v3/ai/groundwater-risk${district ? `?district=${encodeURIComponent(district)}` : ''}`),
  getCropRecommendations: (district: string) =>
    req<any>(`/api/v3/ai/crop-recommendations?district=${encodeURIComponent(district)}`),
  getAllDistrictCropRecommendations: () =>
    req<{ total_districts: number; districts: any[] }>('/api/v3/ai/crop-recommendations-all'),
  getWaterForecast: (district: string) =>
    req<any>(`/api/v3/ai/water-forecast?district=${encodeURIComponent(district)}`),
  askTeluguRAG: (question: string, district: string, language: 'te' | 'en' = 'te') =>
    req<any>('/api/v3/ai/telugu-rag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, district, language }),
    }),
};
