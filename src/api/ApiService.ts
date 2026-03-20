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
        // Login failures should show a clear validation message.
        if (endpoint === '/api/login') {
          throw new Error('Invalid credentials. Please provide valid email and password.');
        }
      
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

  /**
   * Client-side logout only.
   * The app clears the stored login token in localStorage (see App.tsx)
   * so no API call is required here.
   */
  async logout(): Promise<void> {
    return;
  }
}

export const apiService = new ApiService();
export default ApiService;
