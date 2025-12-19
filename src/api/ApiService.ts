import { API_ENDPOINTS } from './config/apiEndpoints';
import { Feature } from '../components/types';
import { API_BASE_URL, getAuthHeaders } from '../constants/api';

// API Service class for handling all API calls
class ApiService {
  private baseURL: string;

  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL;
  }

  // Generic request method
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...options.headers,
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
      console.error('API Request failed:', error);
      throw error;
    }
  }

  // Feature methods
  async getFeatures(): Promise<Feature[]> {
    return this.request<Feature[]>(API_ENDPOINTS.features.list);
  }

  async getFeature(id: string): Promise<Feature> {
    return this.request<Feature>(API_ENDPOINTS.features.get(id));
  }

  async createFeature(feature: Feature): Promise<Feature> {
    return this.request<Feature>(API_ENDPOINTS.features.create, {
      method: 'POST',
      body: JSON.stringify(feature),
    });
  }

  async updateFeature(id: string, feature: Partial<Feature>): Promise<Feature> {
    return this.request<Feature>(API_ENDPOINTS.features.update(id), {
      method: 'PUT',
      body: JSON.stringify(feature),
    });
  }

  async deleteFeature(id: string): Promise<void> {
    return this.request<void>(API_ENDPOINTS.features.delete(id), {
      method: 'DELETE',
    });
  }

  // Authentication
  async login(payload: { email: string; password: string }): Promise<any> {
    return this.request('/api/login', {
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
      console.error('Logout request failed:', error);
    }
  }

  // Batch operations
  async createFeatures(features: Feature[]): Promise<Feature[]> {
    return this.request<Feature[]>(API_ENDPOINTS.features.create, {
      method: 'POST',
      body: JSON.stringify(features),
    });
  }

  async updateFeatures(features: Feature[]): Promise<Feature[]> {
    return this.request<Feature[]>(API_ENDPOINTS.features.list, {
      method: 'PUT',
      body: JSON.stringify(features),
    });
  }

  // QA/QC methods
  async submitToQAQC(featureIds: string[]): Promise<void> {
    return this.request<void>(API_ENDPOINTS.qaqc.submit, {
      method: 'POST',
      body: JSON.stringify({ featureIds }),
    });
  }

  async approveFeature(id: string, remarks?: string): Promise<Feature> {
    return this.request<Feature>(API_ENDPOINTS.qaqc.approve(id), {
      method: 'POST',
      body: JSON.stringify({ remarks }),
    });
  }

  async rejectFeature(id: string, remarks: string): Promise<Feature> {
    return this.request<Feature>(API_ENDPOINTS.qaqc.reject(id), {
      method: 'POST',
      body: JSON.stringify({ remarks }),
    });
  }

  // File upload methods
  async uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${this.baseURL}${API_ENDPOINTS.upload.image}`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.url;
  }

  async uploadDocument(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${this.baseURL}${API_ENDPOINTS.upload.document}`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.url;
  }
}

// Export singleton instance
export const apiService = new ApiService();
export default ApiService;

