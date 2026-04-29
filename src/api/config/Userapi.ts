import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export interface CreateUserPayload {
  email: string;
  password: string;
  fullName: string;
  contactNo: string;
  role: string;
}

export interface UserResponse {
  id?: string | number;
  email?: string;
  fullName?: string;
  contactNo?: string;
  role?: string;
  [key: string]: unknown;
}

/** Single user from GET /api/users response data array */
export interface UserApiItem {
  id: number;
  email: string;
  fullName: string;
  contactNo: string | null;
  role: string;
  createdBy?: string | null;
  createdByName?: string | null;
  createdByRole?: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GetUsersResponse {
  success: boolean;
  message: string | null;
  data: UserApiItem[];
}

export interface UpdateUserPayload {
  fullName: string;
  contactNo: string;
  role: string;
  email: string;
}

export interface UserLoginLogItem {
  id: number;
  userId: number;
  username: string;
  deviceStatus: string;
  imeiNumber: string | null;
  loginTime: string | null;
  logoutTime: string | null;
  ipAddress: string | null;
  createdAt: string;
}

/**
 * GET /api/users – fetch all users
 */
export const getUsers = async (): Promise<UserApiItem[]> => {
  const url = `${API_BASE_URL}/api/users`;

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
        new Error(text || `Failed to fetch users: ${response.status} ${response.statusText}`),
        'Unable to load users. Please try again.'
      )
    );
  }

  const json: GetUsersResponse = await response.json();
  if (!json.success || !Array.isArray(json.data)) {
    return [];
  }
  return json.data;
};

/**
 * PUT /api/users/{id} – update basic user details
 */
export const updateUser = async (
  userId: string | number,
  payload: UpdateUserPayload
): Promise<void> => {
  const url = `${API_BASE_URL}/api/users/${encodeURIComponent(String(userId))}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to update user: ${response.status} ${response.statusText}`),
        'Unable to update user. Please try again.'
      )
    );
  }
};

/**
 * POST /api/users – create a new user
 */
export const createUser = async (payload: CreateUserPayload): Promise<UserResponse> => {
  const url = `${API_BASE_URL}/api/users`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to create user: ${response.status} ${response.statusText}`),
        'Unable to create user. Please try again.'
      )
    );
  }

  const json = await response.json().catch(() => ({})) as { success?: boolean; message?: string; data?: UserApiItem };
  const data = json?.data ?? json;
  return data as UserResponse;
};

/**
 * PUT /api/users/{id}/status?isActive=true|false – update user active status
 */
export const updateUserStatus = async (
  userId: string | number,
  isActive: boolean
): Promise<void> => {
  const url = `${API_BASE_URL}/api/users/${encodeURIComponent(String(userId))}/status?isActive=${isActive}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to update user status: ${response.status} ${response.statusText}`),
        'Unable to update user status. Please try again.'
      )
    );
  }
};

/**
 * PUT /api/users/{id}/reset-password – set new password for user
 */
export const resetUserPassword = async (
  userId: string | number,
  newPassword: string
): Promise<void> => {
  const url = `${API_BASE_URL}/api/users/${encodeURIComponent(String(userId))}/reset-password`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ newPassword }),
  });

  if (!response.ok) {
    throw new Error('Unable to reset password. Please try again.');
  }
};

/**
 * DELETE /api/users/{id} – delete user
 */
export const deleteUser = async (userId: string | number): Promise<void> => {
  const url = `${API_BASE_URL}/api/users/${encodeURIComponent(String(userId))}`;

  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to delete user. Please try again.');
  }
};

/**
 * GET /api/login-logs/{userId} – fetch user login logs
 */
export const getUserLoginLogs = async (
  userId: string | number
): Promise<UserLoginLogItem[]> => {
  const url = `${API_BASE_URL}/api/login-logs/${encodeURIComponent(String(userId))}`;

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
        new Error(text || `Failed to fetch login logs: ${response.status} ${response.statusText}`),
        'Unable to load user login logs. Please try again.'
      )
    );
  }

  const data = (await response.json().catch(() => [])) as UserLoginLogItem[] | null;
  return Array.isArray(data) ? data : [];
};
