import { API_BASE_URL, getAuthHeaders } from '../constants/api';

const BUILDINGS_ENDPOINT = `${API_BASE_URL}/api/buildings`;
const PORTIONS_ENDPOINT = `${API_BASE_URL}/api/portions`;

type JsonRecord = Record<string, unknown>;

export interface DataTableBuildingResponse extends JsonRecord {
  buildingId?: string;
  building_id?: string;
  building_row_id?: string;
  buildingRowId?: string;
  id?: string;
  buildingName?: string;
  building_name?: string;
  buildingType?: string;
  building_type?: string;
  propertyStatus?: string;
  property_status?: string;
  numberOfProperties?: number;
  number_of_properties?: number;
  noOfFloorsExcludingGroundCellar?: number;
  no_of_floors_excluding_ground_cellar?: number;
  status?: string;
}

export interface DataTablePortionResponse extends JsonRecord {
  portionId?: string;
  portion_id?: string;
  assessmentFormRowId?: string;
  assessment_form_row_id?: string;
  buildingId?: string;
  building_id?: string;
  floorNumber?: string;
  floor_number?: string;
  ownerName?: string;
  owner_name?: string;
  doorNo?: string;
  door_no?: string;
  category?: string;
  totalBuildupAreaSqft?: number;
  total_buildup_area_sq_ft?: number;
  surveyStatus?: string;
  survey_status?: string;
  status?: string;
}

const buildErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `Building list request failed (${response.status})`;
  try {
    const data = await response.json();
    if (data && typeof data === 'object') {
      if (typeof (data as JsonRecord).message === 'string') {
        return (data as JsonRecord).message as string;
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
      /* noop */
    }
  }
  return fallback;
};

const requestJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return [] as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    return [] as T;
  }
};

export const fetchBuildings = async (): Promise<DataTableBuildingResponse[]> =>
  requestJson<DataTableBuildingResponse[]>(BUILDINGS_ENDPOINT);

export const fetchPortions = async (): Promise<DataTablePortionResponse[]> =>
  requestJson<DataTablePortionResponse[]>(PORTIONS_ENDPOINT);


