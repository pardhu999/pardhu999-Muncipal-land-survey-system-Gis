import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

export interface UserStatusItem {
  userId: number;
  fullName: string;
  email: string;
  contactNo: string | null;
  role: string;
  isActive: boolean;
  status: 'ONLINE' | 'OFFLINE';
  lastSeen: string | null;
  latitude: number | null;
  longitude: number | null;
  locationUpdatedAt: string | null;
}

/**
 * GET /api/user-status/all – fetch all users with online/offline status
 */
export const getAllUserStatus = async (): Promise<UserStatusItem[]> => {
  const url = `${API_BASE_URL}/api/user-status/all`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load user locations right now. Please try again in a moment.');
  }

  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? data : [];
};

/**
 * GET /api/user-status/{id} – fetch single user status by user id
 */
export const getUserStatusById = async (userId: number | string): Promise<UserStatusItem> => {
  const url = `${API_BASE_URL}/api/user-status/${encodeURIComponent(String(userId))}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load user details. Please try again.');
  }

  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid user status response.');
  }
  return data as UserStatusItem;
};
