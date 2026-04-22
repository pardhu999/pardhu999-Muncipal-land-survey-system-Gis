import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export type UiLabelsResponse = Record<string, string>;
export type UiLanguageCode = 'en' | 'hi' | 'te' | 'ta';

/**
 * GET /api/ui/labels
 * Fetches UI labels for the requested language.
 */
export const getUiLabels = async (language: UiLanguageCode): Promise<UiLabelsResponse> => {
  const url = `${API_BASE_URL}/api/ui/labels`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        'Accept-Language': language,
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
        new Error(text || `Failed to fetch labels: ${response.status} ${response.statusText}`),
        'Unable to load language labels.'
      )
    );
  }

  const data = (await response.json().catch(() => ({}))) as UiLabelsResponse;
  return data && typeof data === 'object' ? data : {};
};

