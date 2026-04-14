import { API_BASE_URL, getFriendlyApiError } from '../../constants/api';

export interface LoginRequestPayload {
  identifier: string;
  password: string;
  imeiNumber: string | null;
}

export interface LoginApiResponse {
  token: string;
  username: string;
  role: string;
  privileges: string[];
  assignedAreas: unknown[];
  deviceStatus?: string;
  imeiNumber?: string;
  loginTime?: string;
  loginLogId?: number;
}

/**
 * POST /api/login
 * Authenticates a user and returns token + RBAC details.
 */
export const loginUser = async (
  payload: LoginRequestPayload
): Promise<LoginApiResponse> => {
  const url = `${API_BASE_URL}/api/login`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: '*/*',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const message = getFriendlyApiError(
      err,
      'Unable to connect to the server. Please try again.'
    );
    throw new Error(message);
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => '');
    let backendMessage = rawBody;
    if (rawBody) {
      try {
        const parsed = JSON.parse(rawBody) as { message?: string; error?: string };
        backendMessage = parsed.message || parsed.error || rawBody;
      } catch {
        backendMessage = rawBody;
      }
    }

    const normalized = backendMessage.toLowerCase();
    if (normalized.includes('password') && (normalized.includes('wrong') || normalized.includes('incorrect'))) {
      throw new Error('Incorrect password');
    }
    if (
      normalized.includes('user not found') ||
      normalized.includes('user not registered') ||
      normalized.includes('not registered')
    ) {
      throw new Error('User not registered');
    }

    throw new Error('Invalid credentials');
  }

  const data = (await response.json().catch(() => null)) as LoginApiResponse | null;
  if (!data || !data.token) {
    throw new Error('Login response is invalid. Please contact administrator.');
  }

  return data;
};
