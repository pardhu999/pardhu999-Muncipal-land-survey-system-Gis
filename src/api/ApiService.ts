import { API_BASE_URL, getAuthHeaders } from '../constants/api';

/** RBAC login response from POST /api/login */
export interface LoginResponse {
  token: string;
  username: string;
  role: string;
  privileges: string[];
  assignedAreas: unknown[];
}

// API Service class for auth and shared request handling
class ApiService {
  private baseURL: string;

  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...(options.headers as Record<string, string>),
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);

      if (!response.ok) {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      throw error;
    }
  }

  /** POST /api/login – returns JWT and RBAC (role, privileges, assignedAreas). */
  async login(payload: { email: string; password: string }): Promise<LoginResponse> {
    return this.request<LoginResponse>('/api/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async logout(): Promise<void> {
    try {
      await this.request('/api/logout', {
        method: 'POST',
      });
    } catch (error) {
      // Log but don't block local logout if backend is unavailable
    }
  }
}

export const apiService = new ApiService();
export default ApiService;
