import { Feature, FeatureStatus } from '../components/types';
import {
  DataTablePortionResponse,
  fetchPortions
} from '../api/dataTableApi';

const normalizePortionStatus = (status?: string): FeatureStatus => {
  if (!status) {
    return 'draft';
  }

  const normalized = status.toLowerCase();

  if (['approved', 'active', 'completed'].includes(normalized)) {
    return 'approved';
  }
  if (normalized === 'rejected') {
    return 'rejected';
  }
  if (['pending', 'pending_qaqc', 'in_review', 'survey_in_progress'].includes(normalized)) {
    return 'pending_qaqc';
  }
  return 'draft';
};

const buildPortionFeature = (record: DataTablePortionResponse): Feature | null => {
  const id =
    record.assessmentFormRowId ??
    record.assessment_form_row_id ??
    record.portionId ??
    record.portion_id ??
    record.id;

  if (!id) {
    return null;
  }

  const status = normalizePortionStatus(
    record.surveyStatus ?? record.survey_status ?? record.status
  );

  const ownerName = record.ownerName ?? record.owner_name ?? 'N/A';
  const doorNo = record.doorNo ?? record.door_no ?? 'N/A';
  const floorNumber = record.floorNumber ?? record.floor_number ?? 'N/A';
  const category = record.category ?? 'N/A';
  const area =
    record.totalBuildupAreaSqft ?? record.total_buildup_area_sq_ft ?? undefined;
  const buildingId = record.buildingId ?? record.building_id;

  const recordExtras = record as Record<string, unknown>;
  const now = new Date().toISOString();
  const createdAt =
    (typeof recordExtras['created_at'] === 'string' && recordExtras['created_at']) ||
    (typeof recordExtras['createdAt'] === 'string' && recordExtras['createdAt']) ||
    now;
  const updatedAt =
    (typeof recordExtras['updated_at'] === 'string' && recordExtras['updated_at']) ||
    (typeof recordExtras['updatedAt'] === 'string' && recordExtras['updatedAt']) ||
    now;
  const createdBy =
    (typeof recordExtras['created_by'] === 'string' && recordExtras['created_by']) ||
    (typeof recordExtras['createdBy'] === 'string' && recordExtras['createdBy']) ||
    'System';
  const updatedBy =
    (typeof recordExtras['updated_by'] === 'string' && recordExtras['updated_by']) ||
    (typeof recordExtras['updatedBy'] === 'string' && recordExtras['updatedBy']) ||
    'System';

  return {
    id: String(id),
    type: 'portion',
    status,
    parentId: buildingId ? String(buildingId) : undefined,
    properties: {
      ...record,
      assessment_form_row_id:
        record.assessment_form_row_id ?? record.assessmentFormRowId ?? id,
      owner_name: ownerName,
      door_no: doorNo,
      floor_number: floorNumber,
      category,
      total_buildup_area_sq_ft: area,
      survey_status: record.survey_status ?? record.surveyStatus ?? status,
      created_at: createdAt,
      created_by: createdBy,
      updated_at: updatedAt,
      updated_by: updatedBy,
      send_to_qaqc: status === 'pending_qaqc',
      building_id: buildingId ?? null
    }
  };
};

export const mergePortionFeatures = async (baseFeatures: Feature[]): Promise<Feature[]> => {
  try {
    const portionRecords = await fetchPortions();
    if (!Array.isArray(portionRecords) || portionRecords.length === 0) {
      return baseFeatures;
    }

    const existingPortionKeys = new Set<string>();
    baseFeatures.forEach(feature => {
      if (feature.type !== 'portion') return;
      const possibleKeys = [
        feature.id,
        feature.properties?.assessment_form_row_id,
        feature.properties?.portion_id
      ].filter((value): value is string => typeof value === 'string' && value.length > 0);
      possibleKeys.forEach(key => existingPortionKeys.add(key));
    });

    const portionFeatures = portionRecords
      .map(buildPortionFeature)
      .filter((feature): feature is Feature => {
        if (!feature) return false;
        if (existingPortionKeys.has(feature.id)) return false;
        const altId = feature.properties?.assessment_form_row_id;
        if (typeof altId === 'string' && existingPortionKeys.has(altId)) {
          return false;
        }
        return true;
      });

    if (portionFeatures.length === 0) {
      return baseFeatures;
    }

    return [...baseFeatures, ...portionFeatures];
  } catch (error) {
    console.error('[portionFeatures] Portion data load failed:', error);
    return baseFeatures;
  }
};

