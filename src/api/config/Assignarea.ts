import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

export interface AssignAreaPayload {
  assignAreaData: string;
}

export interface AssignAreaResponse {
  areaId?: string;
  message?: string;
  [key: string]: unknown;
}

export interface AssignAreaRecord {
  assignId: string;
  assignAreaData: string;
  createdBy?: string;
  createdAt?: string;
}

/**
 * POST /api/assign-areas
 * assignAreaData: JSON string with { coordinates, parcels, buildings }
 */
export const createAssignArea = async (
  assignAreaData: string
): Promise<AssignAreaResponse> => {
  const url = `${API_BASE_URL}/api/assign-areas`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    accept: '*/*',
    ...getAuthHeaders(),
  };
  const token = typeof window !== 'undefined' && localStorage.getItem('auth_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ assignAreaData }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Assign area failed: ${response.status}`);
  }
  const data = await response.json().catch(() => ({}));
  return data as AssignAreaResponse;
};

export const getAssignAreas = async (): Promise<AssignAreaRecord[]> => {
  const url = `${API_BASE_URL}/api/assign-areas`;
  const headers: Record<string, string> = {
    accept: '*/*',
    ...getAuthHeaders(),
  };
  const token = typeof window !== 'undefined' && localStorage.getItem('auth_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Get assign areas failed: ${response.status}`);
  }
  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? (data as AssignAreaRecord[]) : [];
};
