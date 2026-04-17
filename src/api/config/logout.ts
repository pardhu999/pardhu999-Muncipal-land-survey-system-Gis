import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export interface LogoutApiResponse {
  message: string;
}

/**
 * POST /api/logout?loginLogId={id}
 */
export const logoutUser = async (
  loginLogId: string | number
): Promise<LogoutApiResponse> => {
  const url = `${API_BASE_URL}/api/logout?loginLogId=${encodeURIComponent(String(loginLogId))}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        accept: '*/*',
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to the server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to logout: ${response.status} ${response.statusText}`),
        'Unable to logout. Please try again.'
      )
    );
  }

  const data = (await response.json().catch(() => null)) as LogoutApiResponse | null;
  return {
    message: data?.message || 'Logged out successfully',
  };
};
