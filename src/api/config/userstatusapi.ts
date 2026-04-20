import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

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
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch user status: ${response.status}`),
        'Unable to load user status. Please try again.'
      )
    );
  }

  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? data : [];
};
