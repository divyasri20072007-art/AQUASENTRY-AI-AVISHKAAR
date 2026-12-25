import { getApiOrigin, getAuthHeaders } from './apiConfig';

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiOrigin()}${path}`, {
    ...init,
    headers: getAuthHeaders(init?.headers),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  return res.json();
}

export const v2Api = {
  getDistricts: () => getJson<Array<{ district_id: string; district_name: string; centroid_lat: number | null; centroid_lon: number | null }>>('/api/v2/boundaries/districts'),
  getMandals: (district?: string) =>
    getJson<Array<{ mandal_name: string; district_name: string }>>(
      `/api/v2/boundaries/mandals${district ? `?district=${encodeURIComponent(district)}` : ''}`
    ),
  searchVillages: (params: { q?: string; district?: string; mandal?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.district) qs.set('district', params.district);
    if (params.mandal) qs.set('mandal', params.mandal);
    if (params.limit) qs.set('limit', String(params.limit));
    return getJson<Array<{ id: number; village_name: string; mandal_name: string; district_name: string; latitude: number | null; longitude: number | null }>>(
      `/api/v2/boundaries/villages?${qs.toString()}`
    );
  },

  getAquaWaterOverview: (district?: string) =>
    getJson<any>(`/api/v2/aquawater/overview${district ? `?district=${encodeURIComponent(district)}` : ''}`),

  getAquaGroundOverview: (district?: string, wellLimit = 300) => {
    const qs = new URLSearchParams({ well_limit: String(wellLimit) });
    if (district) qs.set('district', district);
    return getJson<any>(`/api/v2/aquaground/overview?${qs.toString()}`);
  },

  getAquaAgriOverview: (district?: string, commodity?: string) => {
    const qs = new URLSearchParams();
    if (district) qs.set('district', district);
    if (commodity) qs.set('commodity', commodity);
    const s = qs.toString();
    return getJson<any>(`/api/v2/aquaagri/overview${s ? `?${s}` : ''}`);
  },

  getRegistry: (status?: string, module?: string) => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (module) qs.set('module', module);
    const s = qs.toString();
    return getJson<any>(`/api/v2/registry${s ? `?${s}` : ''}`);
  },

  getIngestionRuns: () => getJson<any[]>('/api/v2/registry/runs'),
  getDistrictCoverage: () => getJson<any>('/api/v2/registry/district-coverage'),
  getRasters: (datasetId?: string) =>
    getJson<any>(`/api/v2/registry/rasters${datasetId ? `?dataset_id=${encodeURIComponent(datasetId)}` : ''}`),
  getCensus2011: (district?: string) =>
    getJson<any>(`/api/v2/registry/census-2011${district ? `?district=${encodeURIComponent(district)}` : ''}`),

  syncOpenMeteo: (maxDistricts = 6) =>
    getJson<any>(`/api/v2/registry/sync/open-meteo?max_districts=${maxDistricts}`, { method: 'POST' }),
  syncGdacs: () => getJson<any>('/api/v2/registry/sync/gdacs', { method: 'POST' }),
  revalidateRegistry: () => getJson<any>('/api/v2/registry/revalidate', { method: 'POST' }),
};
