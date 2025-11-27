import { API_BASE_URL } from '../constants/api';

const PORTIONS_ENDPOINT = `${API_BASE_URL}/api/portions`;

export interface CreatePortionRequest {
  portionId: string;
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
}

export interface PortionApiResponse {
  status?: string;
  message?: string;
  portionId?: string;
  [key: string]: unknown;
}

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
    const data = await response.json();
    return data as PortionApiResponse;
  } catch {
    return { status: 'success' };
  }
};


