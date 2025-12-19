import { API_BASE_URL, getAuthHeaders } from '../constants/api';

const PORTIONS_ENDPOINT = `${API_BASE_URL}/api/portions`;

export interface CreatePortionRequest {
  portionId?: string;
  buildingId: string;
  floorNumber: string;
  ptin: string;
  ownerName: string;
  doorNo: string;
  localityName: string;
  waterConnection: boolean;
  noOfWaterConnections: number;
  canNumber: string;
  electricityConnection: boolean;
  electricityConnectionCategory: string;
  noOfElectricityConnections: number;
  usn: string;
  scNumber: string;
  category: string;
  residentialFloorNumber: number;
  residentialType: string;
  residentialAreaSqft: number;
  nonResidentialAreaSqft: number;
  totalBuildupAreaSqft: number;
  totalResidentialPlinthAreaSqft: number;
  totalNonResidentialPlinthAreaSqft: number;
  residentialOwnerMobileNumber: string;
  residentialOwnerEmailId: string;
  nonResidentialOwnerMobileNumber: string;
  nonResidentialOwnerEmailId: string;
  nonResidentialFloorNumber: number;
  nonResidentialUsageOfBuilding: string;
  nonResidentialFirmShopIndustryName: string;
  nonResidentialTradeOwnerAddress: string;
  nonResidentialTradeLicenseNumber: string;
  nonResidentialRccRbAreaSqft: number;
  nonResidentialAsbestosAreaSqft: number;
  nonResidentialStoneSlabAreaSqft: number;
  surveyorName: string;
  respondedName: string;
  respondedStatus: string;
  respondedRemark: string;
  surveyStartDate: string;
  surveyEndDate: string;
  surveyStatus: string;
  sendToQaqc: boolean;
  waterConnectionBill?: string;
  electricBill?: string;
  propertyImage1?: string;
  propertyImage2?: string;
  surveyImage?: string;
  solarPanelPhoto?: string;
  fireSafetyPhoto?: string;
  rainWaterHarvestingPhoto?: string;
  parkingPhoto?: string;
}

export interface PortionApiResponse {
  status?: string;
  message?: string;
  portionId?: string;
  [key: string]: unknown;
}

const extractPortionId = (data: unknown): string | undefined => {
  if (!data || typeof data !== 'object') {
    return undefined;
  }

  if ('portionId' in data && typeof (data as { portionId?: unknown }).portionId === 'string') {
    return (data as { portionId: string }).portionId;
  }

  const candidates = ['data', 'result', 'portion', 'payload'];
  for (const key of candidates) {
    const nested = (data as Record<string, unknown>)[key];
    if (nested && typeof nested === 'object') {
      const nestedId = extractPortionId(nested);
      if (nestedId) {
        return nestedId;
      }
    }
  }

  return undefined;
};

const buildErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `Portion API request failed with status ${response.status}`;

  try {
    const data = await response.json();
    if (typeof data === 'object' && data !== null) {
      const maybeMessage = (data as { message?: string }).message;
      if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
        return maybeMessage;
      }
      return JSON.stringify(data);
    }
  } catch {
    try {
      const text = await response.text();
      if (text) {
        return text;
      }
    } catch {
      // ignore
    }
  }

  return fallback;
};

export const createPortion = async (
  payload: CreatePortionRequest
): Promise<PortionApiResponse> => {
  const response = await fetch(PORTIONS_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: '*/*',
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return { status: 'success' };
  }

  try {
    const data = (await response.json()) as PortionApiResponse;
    const portionId = data?.portionId ?? extractPortionId(data);
    return portionId ? { ...data, portionId } : data;
  } catch {
    return { status: 'success' };
  }
};

export const updatePortion = async (
  portionId: string,
  payload: CreatePortionRequest
): Promise<PortionApiResponse> => {
  const response = await fetch(`${PORTIONS_ENDPOINT}/${encodeURIComponent(portionId)}`, {
    method: 'PUT',
    headers: {
      Accept: '*/*',
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return { status: 'success', portionId };
  }

  try {
    const data = (await response.json()) as PortionApiResponse;
    const normalizedId = data?.portionId ?? extractPortionId(data) ?? portionId;
    return normalizedId ? { ...data, portionId: normalizedId } : data;
  } catch {
    return { status: 'success', portionId };
  }
};