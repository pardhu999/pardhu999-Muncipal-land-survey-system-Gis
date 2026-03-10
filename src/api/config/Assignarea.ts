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

/** User item returned by GET /api/users/role/{role} for assign-area user list */
export interface UserByRoleItem {
  id?: number | string;
  userId?: number | string;
  fullName?: string;
  name?: string;
  contactNo?: string | null;
  phone?: string | null;
  email?: string;
  role?: string;
  alias?: string;
  userName?: string;
  [key: string]: unknown;
}

/**
 * GET /api/users/role/{role} – fetch users by role for area assignment (e.g. MANAGER, SURVEYOR).
 * Used when user selects Field Officer or Supervisor in the assign-area flow.
 */
export const getUsersByRole = async (role: string): Promise<UserByRoleItem[]> => {
  const url = `${API_BASE_URL}/api/users/role/${encodeURIComponent(role)}`;
  const headers: Record<string, string> = {
    accept: '*/*',
    ...getAuthHeaders(),
  };
  const response = await fetch(url, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Get users by role failed: ${response.status}`);
  }
  const data = await response.json().catch(() => null);
  if (Array.isArray(data)) return data as UserByRoleItem[];
  if (data && typeof data === 'object' && Array.isArray((data as { data?: unknown }).data)) {
    return (data as { data: UserByRoleItem[] }).data;
  }
  return [];
};

export interface AssignAreaToUsersPayload {
  assignId: string;
  userIds: number[];
}

/**
 * POST /api/assign-areas/assign-to-users
 * Assign selected users to an area. Call when user clicks "Save & close" in Work assignment popup.
 */
export const assignAreaToUsers = async (
  assignId: string,
  userIds: number[]
): Promise<{ [key: string]: unknown }> => {
  const url = `${API_BASE_URL}/api/assign-areas/assign-to-users`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    accept: '*/*',
    ...getAuthHeaders(),
  };
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ assignId, userIds }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Assign area to users failed: ${response.status}`);
  }
  const data = await response.json().catch(() => ({}));
  return data as { [key: string]: unknown };
};

/**
 * DELETE /api/assign-areas/{assignId}
 * Delete an assign area. Call when user confirms delete in the UI.
 */
export const deleteAssignArea = async (assignId: string): Promise<void> => {
  const url = `${API_BASE_URL}/api/assign-areas/${encodeURIComponent(assignId)}`;
  const headers: Record<string, string> = {
    accept: '*/*',
    ...getAuthHeaders(),
  };
  const response = await fetch(url, {
    method: 'DELETE',
    headers,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Delete assign area failed: ${response.status}`);
  }
};
