// API endpoint configuration
export const API_ENDPOINTS = {
  // Feature endpoints
  features: {
    list: '/api/features',
    get: (id: string) => `/api/features/${id}`,
    create: '/api/features',
    update: (id: string) => `/api/features/${id}`,
    delete: (id: string) => `/api/features/${id}`,
  },
  
  // Parcel endpoints
  parcels: {
    list: '/api/parcels',
    get: (id: string) => `/api/parcels/${id}`,
    create: '/api/parcels',
    update: (id: string) => `/api/parcels/${id}`,
    delete: (id: string) => `/api/parcels/${id}`,
  },
  
  // Building endpoints
  buildings: {
    list: '/api/buildings',
    get: (id: string) => `/api/buildings/${id}`,
    create: '/api/buildings',
    update: (id: string) => `/api/buildings/${id}`,
    delete: (id: string) => `/api/buildings/${id}`,
  },
  
  // Portion endpoints
  portions: {
    list: '/api/portions',
    get: (id: string) => `/api/portions/${id}`,
    create: '/api/portions',
    update: (id: string) => `/api/portions/${id}`,
    delete: (id: string) => `/api/portions/${id}`,
  },
  
  // QA/QC endpoints
  qaqc: {
    list: '/api/qaqc',
    submit: '/api/qaqc/submit',
    approve: (id: string) => `/api/qaqc/${id}/approve`,
    reject: (id: string) => `/api/qaqc/${id}/reject`,
  },
  
  // File upload endpoints
  upload: {
    image: '/api/upload/image',
    document: '/api/upload/document',
  },
} as const;

export default API_ENDPOINTS;

