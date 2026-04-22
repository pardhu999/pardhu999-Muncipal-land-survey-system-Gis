import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import LayerPanel from '../panels/LayerPanel';
import MapLeftToolbar from './MapLeftToolbar';
import { type WardLayerVisibility, type WardLayerKey } from './MapToolbar';
import FeaturePanel from '../panels/FeaturePanel';
import MapCanvas, { type MapCanvasRef } from './MapCanvas';
import BasemapSwitcher from './BasemapSwitcher';
import WelcomeGuide from '../dashboard/WelcomeGuide';
import { Feature, DrawMode, Layer, type LatLngTuple } from '../types';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '../ui/alert-dialog';
import { Button } from '../ui/button';
import { CheckCircle2, MapIcon, ClipboardCheckIcon, Search, Maximize2, X, Eye, ZoomIn, ZoomOut, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { fetchGeoJSONDataWithRetry, fetchJobs, extractWardNumbers, fetchWardFeaturesByTypes } from '../../api/mapViewapi';
import { mergePortionFeatures } from '../../utils/portionFeatures';
import {
  getParcelsWithStatusNew,
  getParcelById,
  updateParcel,
  deleteParcel,
  uploadParcelAttachments,
  uploadParcelVideo,
  type ParcelResponse
} from '../../api/config/parcelapi';
import {
  getBuildingsWithStatusNew,
  getBuildingById,
  updateBuilding,
  deleteBuilding,
  uploadBuildingAttachments,
  uploadBuildingVideo,
  type BuildingResponse,
  type BuildingDetailsResponse,
  getPortionsByBuildingId,
  type PortionByBuildingItem,
} from '../../api/config/Buildingapi';
import { createAssignArea, getAssignAreas, getUsersByRole, assignAreaToUsers, deleteAssignArea, type AssignAreaRecord, type UserByRoleItem } from '../../api/config/Assignarea';
import { globalSearch, type GlobalSearchApiResponse, type GlobalSearchItem } from '../../api/config/Gobalsearch';
import { deleteSpatialLine, deleteSpatialPoint, deleteSpatialPolygon, getSpatialLineById, getSpatialLines, getSpatialPointById, getSpatialPoints, getSpatialPolygonById, getSpatialPolygons, parseSpatialCoordinates, parseSpatialPolygonCoordinates, parseSpatialPolygonGeometry, updateSpatialLine, updateSpatialPoint, updateSpatialPolygon, type SpatialLineItem, type SpatialPointItem, type SpatialPolygonItem } from '../../api/config/specialfeaturesapi';

import { getPortionsByFloor, updatePortion, uploadPortionAttachments, uploadPortionVideo, type PortionDetailsResponse, type PortionPayload, type PortionUploadAttachmentsParams } from '../../api/config/Portionapi';
import { getOpenLands, getOpenLandById, updateOpenLand, uploadOpenLandMedia, deleteOpenLand, type OpenLandData, type OpenLandRecord } from '../../api/config/openlandapi';

import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import { A11Y, PLACEHOLDERS, TOOLTIPS, TOAST, UI_STATE, ALERT, MAP_PROPERTY_LABELS, ERRORS, CONFIRM, COMMON, SPATIAL_PANEL, PROPERTY_DIALOG, MAP_DIALOGS, BUILDING_EXTRA_LABELS, PROPERTY_PLACEHOLDERS, PREVIEW_ERRORS, STORAGE_KEYS, LAYER_DEFAULTS, BRAND_COLORS } from '../../constants/strings';
import { isPointInPolygonLatLng } from '../../utils/geometry';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from 'sonner';

/** Centroid of a line’s coordinates for anchoring the detail card when picking from the list. */
function getSpatialLineAnchorLatLngFromItem(item: SpatialLineItem): [number, number] | null {
  const coords = parseSpatialCoordinates(item.coordinates);
  if (coords.length === 0) return null;
  let latSum = 0;
  let lngSum = 0;
  let n = 0;
  for (const c of coords) {
    const lat = Number(c.latitude);
    const lng = Number(c.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      latSum += lat;
      lngSum += lng;
      n += 1;
    }
  }
  if (n === 0) return null;
  return [latSum / n, lngSum / n];
}

function buildMapFeatureDeletePayload(feature: Feature, allFeatures: Feature[]): {
  id: string;
  title: string;
  description: string;
} {
  const featureName =
    feature.type === 'parcel'
      ? String(feature.properties.parcel_id ?? feature.id)
      : feature.type === 'building'
        ? String(feature.properties.building_id ?? feature.id)
        : 'Portion';

  let childrenSummary = '';
  if (feature.type === 'parcel') {
    const buildings = allFeatures.filter((f) => f.type === 'building' && f.parentId === feature.id);
    const portions = allFeatures.filter(
      (f) => f.type === 'portion' && buildings.some((b) => b.id === f.parentId)
    );
    if (buildings.length + portions.length > 0) {
      childrenSummary = ` This will also delete ${buildings.length} building(s) and ${portions.length} portion(s).`;
    }
  } else if (feature.type === 'building') {
    const portions = allFeatures.filter((f) => f.type === 'portion' && f.parentId === feature.id);
    if (portions.length > 0) {
      childrenSummary = ` This will also delete ${portions.length} portion(s).`;
    }
  }

  const typeLabel =
    feature.type === 'parcel' ? 'parcel' : feature.type === 'building' ? 'building' : 'portion';

  return {
    id: feature.id,
    title: `Delete ${typeLabel}?`,
    description: `You are about to remove "${featureName}".${childrenSummary} ${CONFIRM.ACTION_CANNOT_BE_UNDONE}`,
  };
}

/** Map API keys to full display names for Property Details modal */
const PARCEL_FIELD_LABELS: Record<string, string> = {
  pclId: MAP_PROPERTY_LABELS.PCL_ID,
  locality: MAP_PROPERTY_LABELS.LOCALITY,
  revWard: MAP_PROPERTY_LABELS.REV_WARD,
  zoneNo: MAP_PROPERTY_LABELS.ZONE_NO,
  landType: MAP_PROPERTY_LABELS.LAND_TYPE,
  photoId: MAP_PROPERTY_LABELS.PHOTO_ID,
  tpltAr: MAP_PROPERTY_LABELS.TPLT_AR,
  rdName: MAP_PROPERTY_LABELS.RD_NAME,
  pinCode: MAP_PROPERTY_LABELS.PIN_CODE,
  govtType: MAP_PROPERTY_LABELS.GOVT_TYPE,
  deptName: MAP_PROPERTY_LABELS.DEPT_NAME,
  landmark: MAP_PROPERTY_LABELS.LANDMARK,
  latitude: MAP_PROPERTY_LABELS.LATITUDE,
  longitude: MAP_PROPERTY_LABELS.LONGITUDE,
  ulbCode: MAP_PROPERTY_LABELS.ULB_CODE,
  timeSt: MAP_PROPERTY_LABELS.TIME_ST,
  landStype: MAP_PROPERTY_LABELS.LAND_STYPE,
  gisId: MAP_PROPERTY_LABELS.GIS_ID,
  prpUsg: MAP_PROPERTY_LABELS.PRP_USG,
  surveyNo: MAP_PROPERTY_LABELS.SURVEY_NO,
  eleWard: MAP_PROPERTY_LABELS.ELE_WARD,
  oldHNo: MAP_PROPERTY_LABELS.OLD_H_NO,
  newHNo: MAP_PROPERTY_LABELS.NEW_H_NO,
  plotNo: MAP_PROPERTY_LABELS.PLOT_NO,
  unauth: MAP_PROPERTY_LABELS.UNAUTH,
  othDep: MAP_PROPERTY_LABELS.OTH_DEP,
};

const BUILDING_FIELD_LABELS: Record<string, string> = {
  bldId: MAP_PROPERTY_LABELS.BLD_ID,
  bldType: MAP_PROPERTY_LABELS.BLD_TYPE,
  bldName: MAP_PROPERTY_LABELS.BLD_NAME,
  bldHgt: MAP_PROPERTY_LABELS.BLD_HGT,
  bldAge: MAP_PROPERTY_LABELS.BLD_AGE,
  buildingId: MAP_PROPERTY_LABELS.BLD_ID,
  buildingHouseNumber: BUILDING_EXTRA_LABELS.BUILDING_HOUSE_NUMBER,
  buildingName: MAP_PROPERTY_LABELS.BLD_NAME,
  buildingType: MAP_PROPERTY_LABELS.BLD_TYPE,
  buildingRowId: BUILDING_EXTRA_LABELS.BUILDING_ROW_ID,
  buildingPermissionCertificate: BUILDING_EXTRA_LABELS.BUILDING_PERMISSION_CERTIFICATE,
  buildingPermissionDate: BUILDING_EXTRA_LABELS.BUILDING_PERMISSION_DATE,
  buildingPermissionNumber: BUILDING_EXTRA_LABELS.BUILDING_PERMISSION_NUMBER,
  buildingPermitPhoto: BUILDING_EXTRA_LABELS.BUILDING_PERMIT_PHOTO,
  pclId: MAP_PROPERTY_LABELS.PCL_ID,
  parcelId: BUILDING_EXTRA_LABELS.PARCEL_ID_LABEL,
  parcelRowId: BUILDING_EXTRA_LABELS.PARCEL_ROW_ID,
  parcelType: BUILDING_EXTRA_LABELS.PARCEL_TYPE,
  photoId: MAP_PROPERTY_LABELS.PHOTO_ID,
  tassmNo: MAP_PROPERTY_LABELS.TASSM_NO,
  tflor: MAP_PROPERTY_LABELS.TFLOR,
  totpAr: MAP_PROPERTY_LABELS.TOTP_AR,
  liftF: MAP_PROPERTY_LABELS.LIFT_F,
  parkFac: MAP_PROPERTY_LABELS.PARK_FAC,
  parkingAr: MAP_PROPERTY_LABELS.PARKING_AR,
  ffFac: MAP_PROPERTY_LABELS.FF_FAC,
  rwhs: MAP_PROPERTY_LABELS.RWHS,
  solar: MAP_PROPERTY_LABELS.SOLAR,
  powBu: MAP_PROPERTY_LABELS.POW_BU,
  latitude: MAP_PROPERTY_LABELS.LATITUDE,
  longitude: MAP_PROPERTY_LABELS.LONGITUDE,
  timeSt: MAP_PROPERTY_LABELS.TIME_ST,
  distCode: MAP_PROPERTY_LABELS.DIST_CODE,
  ulbCode: MAP_PROPERTY_LABELS.ULB_CODE,
  gisId: MAP_PROPERTY_LABELS.GIS_ID,
  tpArGf: MAP_PROPERTY_LABELS.TP_AR_GF,
  tsRAr: MAP_PROPERTY_LABELS.TS_R_AR,
  tsNrAr: MAP_PROPERTY_LABELS.TS_NR_AR,
  sewCon: MAP_PROPERTY_LABELS.SEW_CON,
  sewNo: MAP_PROPERTY_LABELS.SEW_NO,
  tnrAr: MAP_PROPERTY_LABELS.TNR_AR,
  trar: MAP_PROPERTY_LABELS.TRAR,
  colony: MAP_PROPERTY_LABELS.COLONY,
  circle: MAP_PROPERTY_LABELS.CIRCLE,
  plotArea: MAP_PROPERTY_LABELS.PLOT_AREA,
  plotPicture: MAP_PROPERTY_LABELS.PLOT_PICTURE,
  createdAt: MAP_PROPERTY_LABELS.CREATED_AT,
  createdBy: MAP_PROPERTY_LABELS.CREATED_BY,
  docketNo: MAP_PROPERTY_LABELS.DOCKET_NO,
  facilitiesOfFireSafety: BUILDING_EXTRA_LABELS.FACILITIES_OF_FIRE_SAFETY,
  fireSafety: MAP_PROPERTY_LABELS.FIRE_SAFETY,
  isParkingArea: MAP_PROPERTY_LABELS.IS_PARKING_AREA,
  lift: MAP_PROPERTY_LABELS.LIFT,
  countOfLift: MAP_PROPERTY_LABELS.COUNT_OF_LIFT,
  noOfCellars: MAP_PROPERTY_LABELS.NO_OF_CELLARS,
  noOfFloorsExcludingGroundCellar: MAP_PROPERTY_LABELS.NO_OF_FLOORS,
  noOfFormCollected: MAP_PROPERTY_LABELS.NO_OF_FORM_COLLECTED,
  numberOfPits: MAP_PROPERTY_LABELS.NUMBER_OF_PITS,
  numberOfProperties: MAP_PROPERTY_LABELS.NUMBER_OF_PROPERTIES,
  parkingArea: MAP_PROPERTY_LABELS.PARKING_AREA,
  parkingAreaDescription: MAP_PROPERTY_LABELS.PARKING_AREA_DESC,
  plantationArea: MAP_PROPERTY_LABELS.PLANTATION_AREA,
  propertyStatus: MAP_PROPERTY_LABELS.PROPERTY_STATUS,
};

/** Portion form: API keys → full display names (from user mapping) */
const PORTION_FIELD_LABELS: Record<string, string> = {
  portionId: MAP_PROPERTY_LABELS.PORTION_ID,
  pclId: MAP_PROPERTY_LABELS.PCL_ID,
  bldId: MAP_PROPERTY_LABELS.BLD_ID,
  assmNo: MAP_PROPERTY_LABELS.ASSM_NO,
  ownName: MAP_PROPERTY_LABELS.OWN_NAME,
  waterUsg: MAP_PROPERTY_LABELS.WATER_USG,
  wcnType: MAP_PROPERTY_LABELS.WCN_TYPE,
  wcnTapNo: MAP_PROPERTY_LABELS.WCN_TAP_NO,
  elcNo: MAP_PROPERTY_LABELS.ELC_NO,
  floorNo: MAP_PROPERTY_LABELS.FLOOR_NO,
  occSt: MAP_PROPERTY_LABELS.OCC_ST,
  consType: MAP_PROPERTY_LABELS.CONS_TYPE,
  flUse: MAP_PROPERTY_LABELS.FL_USE,
  flDet: MAP_PROPERTY_LABELS.FL_DET,
  floorAr: MAP_PROPERTY_LABELS.FLOOR_AR,
  mobNo: MAP_PROPERTY_LABELS.MOB_NO,
  emailId: MAP_PROPERTY_LABELS.EMAIL_ID,
  photoId: MAP_PROPERTY_LABELS.PORTION_IMAGE,
  photoId2: MAP_PROPERTY_LABELS.PORTION_IMAGE,
  photoId3: MAP_PROPERTY_LABELS.PORTION_IMAGE,
  photoId4: MAP_PROPERTY_LABELS.PORTION_IMAGE,
  gisId: MAP_PROPERTY_LABELS.GIS_ID,
  guardian: MAP_PROPERTY_LABELS.GUARDIAN,
  gender: MAP_PROPERTY_LABELS.GENDER,
  oaadharNo: MAP_PROPERTY_LABELS.OAADHAR_NO,
  tenName: MAP_PROPERTY_LABELS.TEN_NAME,
  buildPNo: MAP_PROPERTY_LABELS.BUILD_P_NO,
  regDocNo: MAP_PROPERTY_LABELS.REG_DOC_NO,
  regPlAr: MAP_PROPERTY_LABELS.REG_PL_AR,
  occDocNo: MAP_PROPERTY_LABELS.OCC_DOC_NO,
};

const PROPERTY_DETAILS_LABELS: Record<string, string> = {
  ...PARCEL_FIELD_LABELS,
  ...BUILDING_FIELD_LABELS,
  ...PORTION_FIELD_LABELS,
};

/** Placeholders for editable fields in Property Details modal */
const PROPERTY_DETAILS_PLACEHOLDERS: Record<string, string> = {
  ...Object.fromEntries(
    Object.keys(PARCEL_FIELD_LABELS).map(k => [k, `Enter ${(PARCEL_FIELD_LABELS[k] || k).toLowerCase()}`])
  ),
  ...Object.fromEntries(
    Object.keys(BUILDING_FIELD_LABELS).map(k => [k, `Enter ${(BUILDING_FIELD_LABELS[k] || k).toLowerCase()}`])
  ),
  buildingName: PROPERTY_PLACEHOLDERS.BUILDING_NAME,
  bldName: PROPERTY_PLACEHOLDERS.BUILDING_NAME,
  locality: PROPERTY_PLACEHOLDERS.LOCALITY,
  total_assessment_count: PROPERTY_PLACEHOLDERS.TOTAL_ASSESSMENT_COUNT,
  total_floors: PROPERTY_PLACEHOLDERS.TOTAL_FLOORS,
  building_height: PROPERTY_PLACEHOLDERS.BUILDING_HEIGHT,
  latitude: PROPERTY_PLACEHOLDERS.LATITUDE,
  longitude: PROPERTY_PLACEHOLDERS.LONGITUDE,
  photoId: PROPERTY_PLACEHOLDERS.PHOTO_ID,
  parkingAr: PROPERTY_PLACEHOLDERS.PARKING_AR,
  sewNo: PROPERTY_PLACEHOLDERS.SEW_NO,
};

/** Keys that are read-only (IDs) in Property Details edit form */
const READONLY_DETAIL_KEYS = new Set(['bldId', 'buildingId', 'pclId', 'parcelId', 'buildingRowId', 'parcelRowId', 'createdAt', 'createdBy']);

function getPropertyDetailsLabel(key: string): string {
  return PROPERTY_DETAILS_LABELS[key] ?? key
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function getPropertyDetailsPlaceholder(key: string): string {
  return PROPERTY_DETAILS_PLACEHOLDERS[key] ?? `Enter ${getPropertyDetailsLabel(key).toLowerCase()}`;
}

interface MapViewProps {
  features: Feature[];
  onFeaturesChange: (features: Feature[]) => void;
  selectedFeatureId?: string | null;
  /** When true, only the map is shown (no left toolbar, search bar, or fullscreen button). Used when embedded e.g. in QA/QC view. */
  embedded?: boolean;
  uiLabels?: Record<string, string>;
}

export default function MapView({ features, onFeaturesChange, selectedFeatureId, embedded = false, uiLabels = {} }: MapViewProps) {
  const storedUiLabels = (() => {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem('gis_ui_labels');
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed ?? {};
    } catch {
      return {};
    }
  })();
  const t = (key: string, fallback: string) => uiLabels[key] || storedUiLabels[key] || fallback;
  const [layers, setLayers] = useState<Layer[]>([
    { id: LAYER_DEFAULTS.PARCELS_ID, name: LAYER_DEFAULTS.PARCELS_NAME, visible: true, type: 'polygon', color: LAYER_DEFAULTS.PARCELS_COLOR },
    { id: LAYER_DEFAULTS.BUILDINGS_ID, name: LAYER_DEFAULTS.BUILDINGS_NAME, visible: true, type: 'polygon', color: LAYER_DEFAULTS.BUILDINGS_COLOR },
    { id: LAYER_DEFAULTS.PORTIONS_ID, name: LAYER_DEFAULTS.PORTIONS_NAME, visible: true, type: 'data', color: LAYER_DEFAULTS.PORTIONS_COLOR }
  ]);
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isFeaturePanelOpen, setIsFeaturePanelOpen] = useState(false);
  // Default to OpenStreetMap so users see a standard street map on first load.
  const [baseMap, setBaseMap] = useState<'osm' | 'satellite' | 'streets'>('osm');
  const [showWelcome, setShowWelcome] = useState(() => {
    // Show welcome guide only on first visit
    return !localStorage.getItem(STORAGE_KEYS.GIS_WELCOME_SEEN);
  });
  const [showSubmissionDialog, setShowSubmissionDialog] = useState(false);
  const [submittedCount, setSubmittedCount] = useState(0);
  const [canvasKey, setCanvasKey] = useState(0); // Key to force canvas remount on new session
  const [infoMode, setInfoMode] = useState(false);
  const [infoPopupFeature, setInfoPopupFeature] = useState<Feature | null>(null);
  const [assignAreas, setAssignAreas] = useState<{ id: string; latLngGeometry: LatLngTuple[] }[]>([]);
  const [pendingAssignArea, setPendingAssignArea] = useState<LatLngTuple[] | null>(null);
  const [assignConfirmOpen, setAssignConfirmOpen] = useState(false);
  const [assignAreaSaving, setAssignAreaSaving] = useState(false);
  const [assignAreaError, setAssignAreaError] = useState<string | null>(null);
  const [assignAreaResult, setAssignAreaResult] = useState<{ areaId: string } | null>(null);
  const [assignAreaListOpen, setAssignAreaListOpen] = useState(false);
  const [assignUserListOpen, setAssignUserListOpen] = useState(false);
  const [usersForAssign, setUsersForAssign] = useState<UserByRoleItem[]>([]);
  const [usersForAssignLoading, setUsersForAssignLoading] = useState(false);
  const [assignUserSearch, setAssignUserSearch] = useState('');
  const [selectedAssignUserIds, setSelectedAssignUserIds] = useState<(number | string)[]>([]);
  const [assignToUsersSaving, setAssignToUsersSaving] = useState(false);
  const [assignToUsersError, setAssignToUsersError] = useState<string | null>(null);
  const [assignDeleteModeOn, setAssignDeleteModeOn] = useState(false);
  const [assignAreaToDelete, setAssignAreaToDelete] = useState<string | null>(null);
  const [assignDeleteSaving, setAssignDeleteSaving] = useState(false);
  const [assignDeleteError, setAssignDeleteError] = useState<string | null>(null);
  const [showAssignAreasOnMap, setShowAssignAreasOnMap] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoPreviewError, setPhotoPreviewError] = useState<string | null>(null);
  const [photoPreviewLoading, setPhotoPreviewLoading] = useState(false);
  const photoObjectUrlRef = useRef<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoPreviewError, setVideoPreviewError] = useState<string | null>(null);
  const [videoPreviewLoading, setVideoPreviewLoading] = useState(false);
  const videoObjectUrlRef = useRef<string | null>(null);
  const [openLandDeleteConfirmOpen, setOpenLandDeleteConfirmOpen] = useState(false);
  const [openLandDeleteError, setOpenLandDeleteError] = useState<string | null>(null);
  const [isOpenLandDeleting, setIsOpenLandDeleting] = useState(false);
  const [parcelDeleteConfirmOpen, setParcelDeleteConfirmOpen] = useState(false);
  const [parcelDeleteError, setParcelDeleteError] = useState<string | null>(null);
  const [isParcelDeleting, setIsParcelDeleting] = useState(false);
  const [buildingDeleteConfirmOpen, setBuildingDeleteConfirmOpen] = useState(false);
  const [buildingDeleteError, setBuildingDeleteError] = useState<string | null>(null);
  const [isBuildingDeleting, setIsBuildingDeleting] = useState(false);
  const [mapFeatureDeleteOpen, setMapFeatureDeleteOpen] = useState(false);
  const [mapFeatureDeletePayload, setMapFeatureDeletePayload] = useState<{
    id: string;
    title: string;
    description: string;
  } | null>(null);
  const [qaqcSubmitConfirmOpen, setQaqcSubmitConfirmOpen] = useState(false);
  const [spatialDeleteKind, setSpatialDeleteKind] = useState<'point' | 'line' | 'polygon' | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false);
  const [globalSearchError, setGlobalSearchError] = useState<string | null>(null);
  const [searchSelectedFeatureId, setSearchSelectedFeatureId] = useState<string | null>(null);
  const [specialFeatureModes, setSpecialFeatureModes] = useState<{ point: boolean; line: boolean; polygon: boolean }>({
    point: false,
    line: false,
    polygon: false,
  });
  const [specialPointItems, setSpecialPointItems] = useState<SpatialPointItem[]>([]);
  const [clickedSpatialPoint, setClickedSpatialPoint] = useState<SpatialPointItem | null>(null);
  const [isSpatialPointDetailsLoading, setIsSpatialPointDetailsLoading] = useState(false);
  const [specialLineItems, setSpecialLineItems] = useState<SpatialLineItem[]>([]);
  const [clickedSpatialLine, setClickedSpatialLine] = useState<SpatialLineItem | null>(null);
  const [isSpatialLineDetailsLoading, setIsSpatialLineDetailsLoading] = useState(false);
  const [specialPolygonItems, setSpecialPolygonItems] = useState<SpatialPolygonItem[]>([]);
  const [clickedSpatialPolygon, setClickedSpatialPolygon] = useState<SpatialPolygonItem | null>(null);
  const [isSpatialPolygonDetailsLoading, setIsSpatialPolygonDetailsLoading] = useState(false);
  const [openSpatialFeaturePanel, setOpenSpatialFeaturePanel] = useState<'point' | 'line' | 'polygon' | null>(null);
  const [spatialFeatureLoading, setSpatialFeatureLoading] = useState<{ point: boolean; line: boolean; polygon: boolean }>({
    point: false,
    line: false,
    polygon: false,
  });
  // Edit state for spatial feature info popups
  const [editingSpatialPoint, setEditingSpatialPoint] = useState<Partial<SpatialPointItem> | null>(null);
  const [editingSpatialLine, setEditingSpatialLine] = useState<Partial<SpatialLineItem> | null>(null);
  const [editingSpatialPolygon, setEditingSpatialPolygon] = useState<Partial<SpatialPolygonItem> | null>(null);
  const [spatialUpdateLoading, setSpatialUpdateLoading] = useState(false);
  const [spatialUpdateError, setSpatialUpdateError] = useState<string | null>(null);
  /** Drives re-projecting the spatial point detail card when the map pans or zooms. */
  const [mapViewportEpoch, setMapViewportEpoch] = useState(0);
  const [spatialPointPopupPx, setSpatialPointPopupPx] = useState<{ x: number; y: number } | null>(null);
  /** Map click position or list centroid — detail card follows this on pan/zoom. */
  const [spatialLineAnchorLatLng, setSpatialLineAnchorLatLng] = useState<[number, number] | null>(null);
  const [spatialLinePopupPx, setSpatialLinePopupPx] = useState<{ x: number; y: number } | null>(null);
  const [spatialPolygonAnchorLatLng, setSpatialPolygonAnchorLatLng] = useState<[number, number] | null>(null);
  const [spatialPolygonPopupPx, setSpatialPolygonPopupPx] = useState<{ x: number; y: number } | null>(null);

  const handleSpecialFeatureToggle = (mode: 'point' | 'line' | 'polygon') => {
    setSpecialFeatureModes((prev) => {
      const nextOn = !prev[mode];
      if (!nextOn) {
        if (mode === 'point') {
          setClickedSpatialPoint(null);
          setEditingSpatialPoint(null);
        } else if (mode === 'line') {
          setClickedSpatialLine(null);
          setSpatialLineAnchorLatLng(null);
          setEditingSpatialLine(null);
        } else {
          setClickedSpatialPolygon(null);
          setSpatialPolygonAnchorLatLng(null);
          setEditingSpatialPolygon(null);
        }
        setSpatialUpdateError(null);
      }
      setOpenSpatialFeaturePanel((curr) => {
        // Keep the right-side spatial list closed; selection should happen on-map.
        return curr === mode ? null : curr;
      });
      return { ...prev, [mode]: nextOn };
    });
  };
  const uniqueSpecialPointItems = useMemo<SpatialPointItem[]>(() => {
    const seen = new Set<string>();
    const unique: SpatialPointItem[] = [];
    specialPointItems.forEach((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const key = `${(item.fieldName || '').trim().toLowerCase()}|${lat.toFixed(6)}|${lng.toFixed(6)}`;
      if (seen.has(key)) return;
      seen.add(key);
      unique.push(item);
    });
    return unique;
  }, [specialPointItems]);

  const handleSpatialPointSelect = useCallback(async (pointId: number, fallbackItem?: SpatialPointItem) => {
    if (fallbackItem) {
      setClickedSpatialPoint(fallbackItem);
    }
    setIsSpatialPointDetailsLoading(true);
    try {
      const latest = await getSpatialPointById(pointId);
      setClickedSpatialPoint(latest);
    } catch (err) {
      if (fallbackItem) {
        setClickedSpatialPoint(fallbackItem);
      }
      toast.error(getFriendlyApiError(err, TOAST.UNABLE_TO_LOAD_POINT_DETAILS));
    } finally {
      setIsSpatialPointDetailsLoading(false);
    }
  }, []);

  const handleSpatialLineSelect = useCallback(async (lineId: number, fallbackItem?: SpatialLineItem) => {
    if (fallbackItem) {
      setClickedSpatialLine(fallbackItem);
    }
    setIsSpatialLineDetailsLoading(true);
    try {
      const latest = await getSpatialLineById(lineId);
      setClickedSpatialLine(latest);
    } catch (err) {
      if (fallbackItem) {
        setClickedSpatialLine(fallbackItem);
      }
      toast.error(getFriendlyApiError(err, TOAST.UNABLE_TO_LOAD_LINE_DETAILS));
    } finally {
      setIsSpatialLineDetailsLoading(false);
    }
  }, []);

  const handleSpatialPolygonSelect = useCallback(async (polygonId: number, fallbackItem?: SpatialPolygonItem) => {
    if (fallbackItem) {
      setClickedSpatialPolygon(fallbackItem);
    }
    setIsSpatialPolygonDetailsLoading(true);
    try {
      const latest = await getSpatialPolygonById(polygonId);
      setClickedSpatialPolygon(latest);
    } catch (err) {
      if (fallbackItem) {
        setClickedSpatialPolygon(fallbackItem);
      }
      toast.error(getFriendlyApiError(err, TOAST.UNABLE_TO_LOAD_POLYGON_DETAILS));
    } finally {
      setIsSpatialPolygonDetailsLoading(false);
    }
  }, []);

  const handleUpdateSpatialPoint = async () => {
    if (!clickedSpatialPoint || !editingSpatialPoint) return;
    setSpatialUpdateLoading(true);
    setSpatialUpdateError(null);
    try {
      const updated = await updateSpatialPoint(clickedSpatialPoint.id, {
        latitude: editingSpatialPoint.latitude ?? clickedSpatialPoint.latitude,
        longitude: editingSpatialPoint.longitude ?? clickedSpatialPoint.longitude,
        remarks: editingSpatialPoint.remarks ?? clickedSpatialPoint.remarks ?? '',
      });
      setClickedSpatialPoint(updated);
      setSpecialPointItems(prev => prev.map(p => p.id === updated.id ? updated : p));
      setEditingSpatialPoint(null);
      toast.success('Point updated successfully.');
    } catch (err) {
      setSpatialUpdateError(getFriendlyApiError(err, 'Failed to update point.'));
    } finally {
      setSpatialUpdateLoading(false);
    }
  };

  const handleRequestDeleteSpatialPoint = () => {
    if (!clickedSpatialPoint) return;
    setSpatialDeleteKind('point');
  };

  const handleRequestDeleteSpatialLine = () => {
    if (!clickedSpatialLine) return;
    setSpatialDeleteKind('line');
  };

  const handleRequestDeleteSpatialPolygon = () => {
    if (!clickedSpatialPolygon) return;
    setSpatialDeleteKind('polygon');
  };

  const executeConfirmedSpatialDelete = async () => {
    const kind = spatialDeleteKind;
    if (!kind) return;
    const point = clickedSpatialPoint;
    const line = clickedSpatialLine;
    const poly = clickedSpatialPolygon;
    setSpatialDeleteKind(null);

    setSpatialUpdateLoading(true);
    setSpatialUpdateError(null);
    try {
      if (kind === 'point') {
        if (!point) return;
        await deleteSpatialPoint(point.id);
        setSpecialPointItems((prev) => prev.filter((item) => item.id !== point.id));
        setClickedSpatialPoint(null);
        setEditingSpatialPoint(null);
        setOpenSpatialFeaturePanel((curr) => (curr === 'point' ? null : curr));
        toast.success('Point deleted successfully.');
      } else if (kind === 'line') {
        if (!line) return;
        await deleteSpatialLine(line.id);
        setSpecialLineItems((prev) => prev.filter((item) => item.id !== line.id));
        setClickedSpatialLine(null);
        setSpatialLineAnchorLatLng(null);
        setEditingSpatialLine(null);
        setOpenSpatialFeaturePanel((curr) => (curr === 'line' ? null : curr));
        toast.success('Line deleted successfully.');
      } else {
        if (!poly) return;
        await deleteSpatialPolygon(poly.id);
        setSpecialPolygonItems((prev) => prev.filter((item) => item.id !== poly.id));
        setClickedSpatialPolygon(null);
        setSpatialPolygonAnchorLatLng(null);
        setEditingSpatialPolygon(null);
        setOpenSpatialFeaturePanel((curr) => (curr === 'polygon' ? null : curr));
        toast.success('Polygon deleted successfully.');
      }
    } catch (err) {
      const fallback =
        kind === 'point'
          ? 'Failed to delete point.'
          : kind === 'line'
            ? 'Failed to delete line.'
            : 'Failed to delete polygon.';
      setSpatialUpdateError(getFriendlyApiError(err, fallback));
    } finally {
      setSpatialUpdateLoading(false);
    }
  };

  const handleUpdateSpatialLine = async () => {
    if (!clickedSpatialLine || !editingSpatialLine) return;
    setSpatialUpdateLoading(true);
    setSpatialUpdateError(null);
    try {
      const updated = await updateSpatialLine(clickedSpatialLine.id, {
        fieldname: editingSpatialLine.fieldName ?? clickedSpatialLine.fieldName,
        description: editingSpatialLine.description ?? clickedSpatialLine.description ?? '',
        remarks: editingSpatialLine.remarks ?? clickedSpatialLine.remarks ?? '',
      });
      setClickedSpatialLine(updated);
      setSpecialLineItems(prev => prev.map(l => l.id === updated.id ? updated : l));
      setEditingSpatialLine(null);
      toast.success('Line updated successfully.');
    } catch (err) {
      setSpatialUpdateError(getFriendlyApiError(err, 'Failed to update line.'));
    } finally {
      setSpatialUpdateLoading(false);
    }
  };

  const handleUpdateSpatialPolygon = async () => {
    if (!clickedSpatialPolygon || !editingSpatialPolygon) return;
    setSpatialUpdateLoading(true);
    setSpatialUpdateError(null);
    try {
      const updated = await updateSpatialPolygon(clickedSpatialPolygon.id, {
        fieldName: editingSpatialPolygon.fieldName ?? clickedSpatialPolygon.fieldName,
        description: editingSpatialPolygon.description ?? clickedSpatialPolygon.description ?? '',
        remarks: editingSpatialPolygon.remarks ?? clickedSpatialPolygon.remarks ?? '',
        latitude: editingSpatialPolygon.latitude ?? clickedSpatialPolygon.latitude ?? '',
        longitude: editingSpatialPolygon.longitude ?? clickedSpatialPolygon.longitude ?? '',
      });
      setClickedSpatialPolygon(updated);
      setSpecialPolygonItems(prev => prev.map(p => p.id === updated.id ? updated : p));
      setEditingSpatialPolygon(null);
      toast.success('Polygon updated successfully.');
    } catch (err) {
      setSpatialUpdateError(getFriendlyApiError(err, 'Failed to update polygon.'));
    } finally {
      setSpatialUpdateLoading(false);
    }
  };

  const focusSpatialFeatureOnMap = useCallback((featureId: string) => {
    setSearchSelectedFeatureId(featureId);
  }, []);

  const getSpatialNumericId = useCallback((featureId: string): number | null => {
    const s = String(featureId);
    const prefixed = s.match(/^special-(?:point|line|polygon)-(\d+)$/);
    if (prefixed) {
      const n = Number(prefixed[1]);
      return Number.isFinite(n) ? n : null;
    }
    const match = s.match(/(\d+)$/);
    if (!match) return null;
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }, []);

  const getSpatialPolygonLatLngGeometry = useCallback((item: SpatialPolygonItem): LatLngTuple[] => {
    const getExtentScore = (points: LatLngTuple[]): number => {
      if (points.length < 3) return Number.POSITIVE_INFINITY;
      const lats = points.map(([lat]) => lat);
      const lngs = points.map(([, lng]) => lng);
      const latSpan = Math.max(...lats) - Math.min(...lats);
      const lngSpan = Math.max(...lngs) - Math.min(...lngs);
      return Math.abs(latSpan * lngSpan);
    };

    const parsedGeometry = parseSpatialPolygonGeometry(item.geometry);
    const firstRing = parsedGeometry?.coordinates?.[0] ?? [];
    const fromGeometry = firstRing
      .map(([lng, lat]) => [lat, lng] as LatLngTuple)
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    const validGeometry = fromGeometry.length >= 3 ? fromGeometry : [];

    // Fallback for older payloads where only `coordinates` is populated.
    const fromCoordinates = parseSpatialPolygonCoordinates(item.coordinates)
      .map(([lng, lat]) => [lat, lng] as LatLngTuple)
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    const validCoordinates = fromCoordinates.length >= 3 ? fromCoordinates : [];

    if (validGeometry.length > 0 && validCoordinates.length > 0) {
      // Some APIs return a broad bbox in one field and the actual shape in the other.
      // Prefer the smaller geographic extent so map shows the true polygon footprint.
      const geometryExtent = getExtentScore(validGeometry);
      const coordinatesExtent = getExtentScore(validCoordinates);
      return coordinatesExtent < geometryExtent ? validCoordinates : validGeometry;
    }

    if (validGeometry.length > 0) return validGeometry;
    if (validCoordinates.length > 0) return validCoordinates;
    return [];
  }, []);

  /** Ring centroid or stored lat/lng for anchoring the polygon detail card when picking from the list. */
  const getSpatialPolygonAnchorLatLngFromItem = useCallback(
    (item: SpatialPolygonItem): [number, number] | null => {
      const ring = getSpatialPolygonLatLngGeometry(item);
      if (ring.length >= 3) {
        const lat = ring.reduce((s, [la]) => s + la, 0) / ring.length;
        const lng = ring.reduce((s, [, ln]) => s + ln, 0) / ring.length;
        return [lat, lng];
      }
      const la = Number(item.latitude);
      const ln = Number(item.longitude);
      if (Number.isFinite(la) && Number.isFinite(ln)) return [la, ln];
      return null;
    },
    [getSpatialPolygonLatLngGeometry]
  );

  const specialFeatureShapes = useMemo<Feature[]>(() => {
    const generated: Feature[] = [];

    if (specialFeatureModes.point) {
      uniqueSpecialPointItems.forEach((item) => {
        const lat = Number(item.latitude);
        const lng = Number(item.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        generated.push({
          id: `special-point-${item.id}`,
          type: 'special_point',
          coordinateSystem: 'wgs84',
          latLngGeometry: [[lat, lng]],
          status: 'approved',
          properties: {
            fileType: 'special_point',
            fieldName: item.fieldName,
            description: item.description,
          },
        } as unknown as Feature);
      });
    }

    if (specialFeatureModes.line) {
      specialLineItems.forEach((item) => {
        const parsed = parseSpatialCoordinates(item.coordinates);
        const latLngGeometry = parsed
          .map((point) => [Number(point.latitude), Number(point.longitude)] as LatLngTuple)
          .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
        if (latLngGeometry.length < 2) return;
        generated.push({
          id: `special-line-${item.id}`,
          type: 'special_line',
          coordinateSystem: 'wgs84',
          latLngGeometry,
          status: 'approved',
          properties: {
            fileType: 'special_line',
            fieldName: item.fieldName,
            description: item.description,
          },
        } as unknown as Feature);
      });
    }

    if (specialFeatureModes.polygon) {
      specialPolygonItems.forEach((item) => {
        const latLngGeometry = getSpatialPolygonLatLngGeometry(item);
        if (latLngGeometry.length < 3) return;
        generated.push({
          id: `special-polygon-${item.id}`,
          type: 'special_polygon',
          coordinateSystem: 'wgs84',
          latLngGeometry,
          status: 'approved',
          properties: {
            fileType: 'special_polygon',
            fieldName: item.fieldName,
            description: item.description,
          },
        } as unknown as Feature);
      });
    }

    return generated;
  }, [specialFeatureModes, uniqueSpecialPointItems, specialLineItems, specialPolygonItems, getSpatialPolygonLatLngGeometry]);

  const openPhotoPreview = useCallback(async (url: string) => {
    if (!url) return;
    const shouldUseAuthFetch = (() => {
      try {
        const target = new URL(url);
        const api = new URL(API_BASE_URL);
        return target.origin === api.origin;
      } catch {
        return false;
      }
    })();
    setPhotoPreviewError(null);
    setPhotoPreviewLoading(true);
    try {
      if (photoObjectUrlRef.current) {
        URL.revokeObjectURL(photoObjectUrlRef.current);
        photoObjectUrlRef.current = null;
      }
      // External URLs (e.g. Azure Blob) should be previewed directly without auth headers.
      if (!shouldUseAuthFetch) {
        setPhotoPreviewUrl(url);
        return;
      }
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          accept: '*/*',
          ...getAuthHeaders(),
        },
      });
      if (!response.ok) {
        throw new Error(PREVIEW_ERRORS.FAILED_TO_LOAD_IMAGE);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      photoObjectUrlRef.current = objectUrl;
      setPhotoPreviewUrl(objectUrl);
    } catch {
      setPhotoPreviewError(PREVIEW_ERRORS.UNABLE_TO_LOAD_IMAGE);
    } finally {
      setPhotoPreviewLoading(false);
    }
  }, []);

  const openVideoPreview = useCallback(async (url: string) => {
    if (!url) return;
    const shouldUseAuthFetch = (() => {
      try {
        const target = new URL(url);
        const api = new URL(API_BASE_URL);
        return target.origin === api.origin;
      } catch {
        return false;
      }
    })();
    setVideoPreviewError(null);
    setVideoPreviewLoading(true);
    try {
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
        videoObjectUrlRef.current = null;
      }
      // External URLs (e.g. Azure Blob) should be previewed directly without auth headers.
      if (!shouldUseAuthFetch) {
        setVideoPreviewUrl(url);
        return;
      }
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          accept: '*/*',
          ...getAuthHeaders(),
        },
      });
      if (!response.ok) {
        throw new Error(PREVIEW_ERRORS.FAILED_TO_LOAD_VIDEO);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      videoObjectUrlRef.current = objectUrl;
      setVideoPreviewUrl(objectUrl);
    } catch {
      setVideoPreviewError(PREVIEW_ERRORS.UNABLE_TO_LOAD_VIDEO);
    } finally {
      setVideoPreviewLoading(false);
    }
  }, []);

  const fetchAndSetAssignAreas = useCallback(async () => {
    try {
      const records = await getAssignAreas();
      const mapped = records.flatMap(record => {
        if (!record.assignAreaData) return [];
        try {
          const parsed = JSON.parse(record.assignAreaData as string);
          let latLngs: LatLngTuple[] | null = null;
          if (Array.isArray(parsed.coordinatesLatLng)) {
            latLngs = parsed.coordinatesLatLng as LatLngTuple[];
          } else if (Array.isArray(parsed.coordinates)) {
            latLngs = parsed.coordinates.map(
              ([lng, lat]: [number, number]) => [lat, lng] as LatLngTuple
            );
          }
          if (!latLngs || latLngs.length < 3) return [];
          const id = record.assignId || `assign-${Math.random().toString(36).slice(2)}`;
          return [{ id, latLngGeometry: latLngs }];
        } catch {
          return [];
        }
      });
      setAssignAreas(mapped);
    } catch {
      setAssignAreas([]);
    }
  }, []);

  // Load existing assign areas from backend on first mount
  useEffect(() => {
    fetchAndSetAssignAreas();
  }, [fetchAndSetAssignAreas]);

  useEffect(() => {
    const shouldLoadPoint = specialFeatureModes.point && specialPointItems.length === 0;
    const shouldLoadLine = specialFeatureModes.line && specialLineItems.length === 0;
    const shouldLoadPolygon = specialFeatureModes.polygon && specialPolygonItems.length === 0;

    if (!shouldLoadPoint && !shouldLoadLine && !shouldLoadPolygon) {
      return;
    }

    let isCancelled = false;

    const loadSpecialFeatureData = async () => {
      try {
        setSpatialFeatureLoading((p) => ({
          point: p.point || shouldLoadPoint,
          line: p.line || shouldLoadLine,
          polygon: p.polygon || shouldLoadPolygon,
        }));
        const [points, lines, polygons] = await Promise.all([
          shouldLoadPoint ? getSpatialPoints() : Promise.resolve(null),
          shouldLoadLine ? getSpatialLines() : Promise.resolve(null),
          shouldLoadPolygon ? getSpatialPolygons() : Promise.resolve(null),
        ]);

        if (isCancelled) return;
        if (points) setSpecialPointItems(points);
        if (lines) setSpecialLineItems(lines);
        if (polygons) setSpecialPolygonItems(polygons);
      } catch (err) {
        if (!isCancelled) toast.error(getFriendlyApiError(err, TOAST.UNABLE_TO_LOAD_SPECIAL_FEATURES));
      } finally {
        if (!isCancelled) {
          setSpatialFeatureLoading((p) => ({
            point: shouldLoadPoint ? false : p.point,
            line: shouldLoadLine ? false : p.line,
            polygon: shouldLoadPolygon ? false : p.polygon,
          }));
        }
      }
    };

    void loadSpecialFeatureData();
    return () => {
      isCancelled = true;
    };
  }, [
    specialFeatureModes.point,
    specialFeatureModes.line,
    specialFeatureModes.polygon,
    specialPointItems.length,
    specialLineItems.length,
    specialPolygonItems.length,
  ]);

  const handleInfoModeChange = (on: boolean) => {
    setInfoMode(on);
    if (on) {
      // When Info mode is ON, we only want the small info card on the left.
      // Close any open parcel/building details panel on the right and clear selection.
      setDrawMode(null);
      setSelectedFeature(null);
      setIsFeaturePanelOpen(false);
    } else {
      // Turning Info mode OFF: clear any existing info popup + loading/errors.
      setInfoPopupFeature(null);
      setShowDetailsCard(false);
      setBuildingInfoDetails(null);
      setBuildingInfoError(null);
      setIsBuildingInfoLoading(false);
      setParcelInfoDetails(null);
      setParcelInfoError(null);
      setIsParcelInfoLoading(false);
      setOpenLandInfoDetails(null);
      setOpenLandInfoError(null);
      setClickedSpatialPoint(null);
      setEditingSpatialPoint(null);
      setClickedSpatialLine(null);
      setSpatialLineAnchorLatLng(null);
      setEditingSpatialLine(null);
      setClickedSpatialPolygon(null);
      setSpatialPolygonAnchorLatLng(null);
      setEditingSpatialPolygon(null);
      setSpatialUpdateError(null);
    }
  };
  const [isLoadingGeoJSON, setIsLoadingGeoJSON] = useState(false);
  const [geoJSONError, setGeoJSONError] = useState<string | null>(null);
  const [hasLoadedGeoJSON, setHasLoadedGeoJSON] = useState(() => features.length > 0);
  const [tileLayerUrl, setTileLayerUrl] = useState<string | null>(null);
  const [tileLayerMaxZoom, setTileLayerMaxZoom] = useState<number | null>(null);

  // Map Layers: ward boundary, parcel, sector, building, road, open land (from /api/geojson)
  const [wardLayerVisibility, setWardLayerVisibility] = useState<WardLayerVisibility>(() => {
    const saved = localStorage.getItem('wardLayerVisibility');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<WardLayerVisibility>;
        // Always start with ward boundary visible after refresh/login.
        return {
          ward_boundary: true,
          parcel: Boolean(parsed.parcel),
          sector: Boolean(parsed.sector),
          building: Boolean(parsed.building),
          road: Boolean(parsed.road),
          open_land: Boolean(parsed.open_land),
        };
      } catch {
        return {
          ward_boundary: true,
          parcel: false,
          sector: false,
          building: false,
          road: false,
          open_land: false,
        };
      }
    }
    return {
      ward_boundary: true,
      parcel: false,
      sector: true,
      building: false,
      road: false,
      open_land: false,
    };
  });
  const [selectedWardNumbers, setSelectedWardNumbers] = useState<number[]>([]);
  const [availableWardNumbers, setAvailableWardNumbers] = useState<number[]>([]);
  const [isLoadingWards, setIsLoadingWards] = useState(false);
  const [wardBoundaryFeatures, setWardBoundaryFeatures] = useState<Feature[]>([]);
  const [isLoadingBoundaries, setIsLoadingBoundaries] = useState(false);
  const [newParcelFeatures, setNewParcelFeatures] = useState<Feature[]>([]);
  const [newBuildingFeatures, setNewBuildingFeatures] = useState<Feature[]>([]);
  const [openLandFeatures, setOpenLandFeatures] = useState<Feature[]>([]);
  const [openLandInfoDetails, setOpenLandInfoDetails] = useState<OpenLandRecord | null>(null);
  const [isOpenLandInfoLoading, setIsOpenLandInfoLoading] = useState(false);
  const [openLandInfoError, setOpenLandInfoError] = useState<string | null>(null);
  const [buildingInfoDetails, setBuildingInfoDetails] = useState<BuildingDetailsResponse | null>(null);
  const [isBuildingInfoLoading, setIsBuildingInfoLoading] = useState(false);
  const [buildingInfoError, setBuildingInfoError] = useState<string | null>(null);
  const [parcelInfoDetails, setParcelInfoDetails] = useState<ParcelResponse | null>(null);
  const [isParcelInfoLoading, setIsParcelInfoLoading] = useState(false);
  const [parcelInfoError, setParcelInfoError] = useState<string | null>(null);
  const [showDetailsCard, setShowDetailsCard] = useState(false);
  const [editingBuildingDetails, setEditingBuildingDetails] = useState<BuildingDetailsResponse | null>(null);
  const [editingParcelDetails, setEditingParcelDetails] = useState<ParcelResponse | null>(null);
  const [editingOpenLandDetails, setEditingOpenLandDetails] = useState<OpenLandData | null>(null);
  const [isDetailsUpdating, setIsDetailsUpdating] = useState(false);
  const [detailsUpdateError, setDetailsUpdateError] = useState<string | null>(null);
  const [isParcelPhotoUploading, setIsParcelPhotoUploading] = useState(false);
  const [isParcelVideoUploading, setIsParcelVideoUploading] = useState(false);
  const [parcelVideoSizeError, setParcelVideoSizeError] = useState<string | null>(null);
  const [isBuildingPhotoUploading, setIsBuildingPhotoUploading] = useState(false);
  const [pendingBuildingPhoto, setPendingBuildingPhoto] = useState<File | null>(null);
  const [buildingPhotoSizeError, setBuildingPhotoSizeError] = useState<string | null>(null);
  const [isBuildingVideoUploading, setIsBuildingVideoUploading] = useState(false);
  const [pendingBuildingVideo, setPendingBuildingVideo] = useState<File | null>(null);
  const [buildingVideoSizeError, setBuildingVideoSizeError] = useState<string | null>(null);
  const [isOpenLandMediaUploading, setIsOpenLandMediaUploading] = useState(false);
  const [openLandVideoSizeError, setOpenLandVideoSizeError] = useState<string | null>(null);
  const [pendingParcelVideo, setPendingParcelVideo] = useState<File | null>(null);
  const [pendingOpenLandPhoto, setPendingOpenLandPhoto] = useState<File | null>(null);
  const [pendingOpenLandVideo, setPendingOpenLandVideo] = useState<File | null>(null);
  const [buildingPortions, setBuildingPortions] = useState<PortionByBuildingItem[]>([]);
  const [isBuildingPortionsLoading, setIsBuildingPortionsLoading] = useState(false);
  const [buildingPortionsError, setBuildingPortionsError] = useState<string | null>(null);
  const [selectedFloorLabel, setSelectedFloorLabel] = useState<string | null>(null);
  const [floorPortions, setFloorPortions] = useState<PortionDetailsResponse[]>([]);
  const [floorPortionsLoading, setFloorPortionsLoading] = useState(false);
  const [floorPortionsError, setFloorPortionsError] = useState<string | null>(null);
  const [selectedPortionId, setSelectedPortionId] = useState<string | null>(null);
  const [portionDetails, setPortionDetails] = useState<PortionDetailsResponse | null>(null);
  const [editingPortionDetails, setEditingPortionDetails] = useState<PortionDetailsResponse | null>(null);
  const [portionDetailsLoading, setPortionDetailsLoading] = useState(false);
  const [portionDetailsError, setPortionDetailsError] = useState<string | null>(null);
  const [portionDetailsUpdateError, setPortionDetailsUpdateError] = useState<string | null>(null);
  const [portionDetailsUpdating, setPortionDetailsUpdating] = useState(false);
  const [pendingPortionVideo, setPendingPortionVideo] = useState<File | null>(null);
  const [isPortionVideoUploading, setIsPortionVideoUploading] = useState(false);
  const [portionVideoSizeError, setPortionVideoSizeError] = useState<string | null>(null);
  const [pendingPortionPhotos, setPendingPortionPhotos] = useState<Record<string, File>>({});
  const mapCanvasRef = useRef<MapCanvasRef>(null);

  const flyMapToSpatialPoint = useCallback((item: SpatialPointItem) => {
    const lat = Number(item.latitude);
    const lng = Number(item.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    mapCanvasRef.current?.flyToLatLng?.([lat, lng], 17);
  }, []);

  const flyMapToSpatialLine = useCallback((item: SpatialLineItem) => {
    const ll = getSpatialLineAnchorLatLngFromItem(item);
    if (!ll) return;
    mapCanvasRef.current?.flyToLatLng?.(ll, 17);
  }, []);

  /** When Info is turned on, open spatial point/line card if that feature was already focused. */
  useEffect(() => {
    if (!infoMode) return;
    const sid = searchSelectedFeatureId;
    if (!sid) return;
    if (sid.startsWith('special-point-')) {
      const numId = getSpatialNumericId(sid);
      if (numId == null) return;
      const fallback = uniqueSpecialPointItems.find((p) => p.id === numId);
      void handleSpatialPointSelect(numId, fallback);
      return;
    }
    if (sid.startsWith('special-line-')) {
      const numId = getSpatialNumericId(sid);
      if (numId == null) return;
      const fallback = specialLineItems.find((l) => l.id === numId);
      void handleSpatialLineSelect(numId, fallback);
    }
  }, [infoMode]);

  useLayoutEffect(() => {
    if (!clickedSpatialPoint) {
      setSpatialPointPopupPx(null);
      return;
    }
    const lat = Number(clickedSpatialPoint.latitude);
    const lng = Number(clickedSpatialPoint.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setSpatialPointPopupPx(null);
      return;
    }
    const p = mapCanvasRef.current?.latLngToContainerPixel([lat, lng]);
    setSpatialPointPopupPx(p ?? null);
  }, [clickedSpatialPoint, mapViewportEpoch]);

  useLayoutEffect(() => {
    if (!clickedSpatialLine) {
      setSpatialLinePopupPx(null);
      return;
    }
    const ll =
      spatialLineAnchorLatLng ?? getSpatialLineAnchorLatLngFromItem(clickedSpatialLine);
    if (!ll) {
      setSpatialLinePopupPx(null);
      return;
    }
    const p = mapCanvasRef.current?.latLngToContainerPixel(ll);
    setSpatialLinePopupPx(p ?? null);
  }, [clickedSpatialLine, spatialLineAnchorLatLng, mapViewportEpoch]);

  useLayoutEffect(() => {
    if (!clickedSpatialPolygon) {
      setSpatialPolygonPopupPx(null);
      return;
    }
    const ll =
      spatialPolygonAnchorLatLng ?? getSpatialPolygonAnchorLatLngFromItem(clickedSpatialPolygon);
    if (!ll) {
      setSpatialPolygonPopupPx(null);
      return;
    }
    const p = mapCanvasRef.current?.latLngToContainerPixel(ll);
    setSpatialPolygonPopupPx(p ?? null);
  }, [clickedSpatialPolygon, spatialPolygonAnchorLatLng, mapViewportEpoch, getSpatialPolygonAnchorLatLngFromItem]);

  const parcelPhotoFileInputRef = useRef<HTMLInputElement | null>(null);
  const parcelVideoFileInputRef = useRef<HTMLInputElement | null>(null);
  const buildingPhotoFileInputRef = useRef<HTMLInputElement | null>(null);
  const portionVideoFileInputRef = useRef<HTMLInputElement | null>(null);
  const buildingVideoFileInputRef = useRef<HTMLInputElement | null>(null);
  const openLandPhotoFileInputRef = useRef<HTMLInputElement | null>(null);
  const openLandVideoFileInputRef = useRef<HTMLInputElement | null>(null);
  const [portionPhotoUploadingKey, setPortionPhotoUploadingKey] = useState<string | null>(null);
  const portionPhotoInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const onFeaturesChangeRef = useRef(onFeaturesChange);
  onFeaturesChangeRef.current = onFeaturesChange;

  // When Layers panel opens/closes, map container size changes; tell Leaflet to reflow after layout
  useEffect(() => {
    const id = requestAnimationFrame(() => mapCanvasRef.current?.invalidateSize());
    return () => cancelAnimationFrame(id);
  }, [isPanelOpen]);

  // Sync editable state when Property Details dialog opens
  useEffect(() => {
    if (showDetailsCard) {
      setDetailsUpdateError(null);
      if (infoPopupFeature?.type === 'building' && buildingInfoDetails) {
        setEditingBuildingDetails({ ...buildingInfoDetails });
        setEditingParcelDetails(null);
        setEditingOpenLandDetails(null);
      } else if (infoPopupFeature?.type === 'parcel' && parcelInfoDetails) {
        setEditingParcelDetails({ ...parcelInfoDetails });
        setEditingBuildingDetails(null);
        setEditingOpenLandDetails(null);
      } else if (String(infoPopupFeature?.type) === 'open_land' && openLandInfoDetails?.data) {
        setEditingOpenLandDetails({ ...openLandInfoDetails.data });
        setEditingBuildingDetails(null);
        setEditingParcelDetails(null);
      }
    } else {
      setEditingBuildingDetails(null);
      setEditingParcelDetails(null);
      setEditingOpenLandDetails(null);
      setDetailsUpdateError(null);
    }
  }, [showDetailsCard, infoPopupFeature?.type, buildingInfoDetails, parcelInfoDetails, openLandInfoDetails?.data]);

  // Load building portions for Property Details modal (bottom Portion List)
  useEffect(() => {
    if (!showDetailsCard || infoPopupFeature?.type !== 'building') {
      setBuildingPortions([]);
      setBuildingPortionsError(null);
      setIsBuildingPortionsLoading(false);
      setSelectedFloorLabel(null);
      setFloorPortions([]);
      setFloorPortionsError(null);
      setFloorPortionsLoading(false);
      return;
    }
    const bldId = buildingInfoDetails?.bldId;
    if (!bldId) return;
    let cancelled = false;
    setIsBuildingPortionsLoading(true);
    setBuildingPortionsError(null);
    getPortionsByBuildingId(bldId)
      .then((list) => {
        if (cancelled) return;
        setBuildingPortions(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setBuildingPortions([]);
        setBuildingPortionsError(err instanceof Error ? err.message : 'Failed to load portions.');
      })
      .finally(() => {
        if (cancelled) return;
        setIsBuildingPortionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showDetailsCard, infoPopupFeature?.type, buildingInfoDetails?.bldId]);

  const handleFloorClick = (floorLabel: string) => {
    const bldId = buildingInfoDetails?.bldId;
    if (!bldId) return;
    if (selectedFloorLabel === floorLabel) {
      setSelectedFloorLabel(null);
      setSelectedPortionId(null);
      setPortionDetails(null);
      setEditingPortionDetails(null);
      setFloorPortions([]);
      setFloorPortionsError(null);
      return;
    }
    setSelectedFloorLabel(floorLabel);
    setFloorPortionsError(null);
    setFloorPortionsLoading(true);
    getPortionsByFloor(bldId, floorLabel)
      .then((list) => {
        setFloorPortions(list);
        if (list.length > 0) {
          const first = list[0] as PortionDetailsResponse;
          const pid =
            (first as any).portionId ??
            (first as any).portion_id ??
            (first as any).id;
          if (pid) {
            const idStr = String(pid);
            setSelectedPortionId(idStr);
            const withId: PortionDetailsResponse = { ...first, portionId: idStr } as PortionDetailsResponse;
            setPortionDetails(withId);
            setEditingPortionDetails({ ...withId });
          }
        } else {
          setSelectedPortionId(null);
          setPortionDetails(null);
          setEditingPortionDetails(null);
        }
      })
      .catch((err) => {
        setFloorPortions([]);
        setFloorPortionsError(err instanceof Error ? err.message : 'Failed to load portions for this floor.');
      })
      .finally(() => setFloorPortionsLoading(false));
  };

  const handleOpenPortionDetails = async (portionId: string, initialData?: PortionDetailsResponse | null) => {
    const pid = portionId.trim();
    if (!pid) return;

    // Toggle selection
    if (selectedPortionId && selectedPortionId === pid) {
      setSelectedPortionId(null);
      setPortionDetails(null);
      setEditingPortionDetails(null);
      setPortionDetailsError(null);
      setPortionDetailsLoading(false);
      setPortionPhotoUploadingKey(null);
      return;
    }

    setSelectedPortionId(pid);
    setPortionDetails(initialData || null);
    setEditingPortionDetails(initialData ? { ...initialData } : null);
    setPortionDetailsError(null);
    setPortionDetailsUpdateError(null);
    setPortionDetailsLoading(false);
  };

  const PORTION_READONLY_KEYS = new Set(['portionId']);

  const handleUpdatePortionDetails = async () => {
    if (!selectedPortionId || !editingPortionDetails) return;

    setPortionDetailsUpdating(true);
    setPortionDetailsUpdateError(null);
        try {
          // Build payload only with API-supported fields
      const payload: any = {
        pclId: editingPortionDetails.pclId,
        bldId: editingPortionDetails.bldId,
        assmNo: editingPortionDetails.assmNo,
        ownName: editingPortionDetails.ownName,
        waterUsg: editingPortionDetails.waterUsg,
        wcnType: editingPortionDetails.wcnType,
        photoId: editingPortionDetails.photoId,
        wcnTapNo: editingPortionDetails.wcnTapNo,
        elcNo: editingPortionDetails.elcNo,
        photoId2: editingPortionDetails.photoId2,
        floorNo: editingPortionDetails.floorNo,
        occSt: editingPortionDetails.occSt,
        consType: editingPortionDetails.consType,
        flUse: editingPortionDetails.flUse,
        flDet: editingPortionDetails.flDet,
        floorAr: editingPortionDetails.floorAr,
        mobNo: editingPortionDetails.mobNo,
        photoId3: editingPortionDetails.photoId3,
        photoId4: editingPortionDetails.photoId4,
        gisId: editingPortionDetails.gisId,
        guardian: editingPortionDetails.guardian,
        gender: editingPortionDetails.gender,
        oaadharNo: editingPortionDetails.oaadharNo,
        tenName: editingPortionDetails.tenName,
        buildPNo: editingPortionDetails.buildPNo,
        regDocNo: editingPortionDetails.regDocNo,
        regPlAr: editingPortionDetails.regPlAr,
        occDocNo: editingPortionDetails.occDocNo,
        propCat: editingPortionDetails.propCat,
        catDet: editingPortionDetails.catDet,
        emailId: editingPortionDetails.emailId,
      };

      await updatePortion(selectedPortionId, payload);
      const fresh: PortionDetailsResponse = { ...editingPortionDetails, ...payload, portionId: selectedPortionId };
      setPortionDetails(fresh);
      setEditingPortionDetails({ ...fresh });

      // Upload portion video if one was selected
      if (pendingPortionVideo) {
        setIsPortionVideoUploading(true);
        try {
          await uploadPortionVideo(selectedPortionId, pendingPortionVideo);
          setPendingPortionVideo(null);
          setPortionVideoSizeError(null);
        } finally {
          setIsPortionVideoUploading(false);
        }
      }

      // Upload portion photos if any were selected
      const photoEntries = Object.entries(pendingPortionPhotos);
      if (photoEntries.length > 0) {
        const apiFieldMap: Record<string, string> = {
          photoId: 'propertyImage1',
          photoId2: 'propertyImage2',
          photoId3: 'surveyImage',
          photoId4: 'parkingPhoto',
        };
        const attachmentPayload: Record<string, File> = {};
        photoEntries.forEach(([key, file]) => {
          const apiField = apiFieldMap[key];
          if (apiField) attachmentPayload[apiField] = file;
        });
        if (Object.keys(attachmentPayload).length > 0) {
          setPortionPhotoUploadingKey('uploading');
          try {
            await uploadPortionAttachments(selectedPortionId, attachmentPayload as any);
            setPendingPortionPhotos({});
          } finally {
            setPortionPhotoUploadingKey(null);
          }
        }
      }
    } catch (err) {
      setPortionDetailsUpdateError(err instanceof Error ? err.message : 'Failed to update portion.');
    } finally {
      setPortionDetailsUpdating(false);
    }
  };

  const handleWardLayerVisibilityChange = (layer: WardLayerKey, visible: boolean) => {
    setWardLayerVisibility(prev => {
      const updated = { ...prev, [layer]: visible };
      localStorage.setItem('wardLayerVisibility', JSON.stringify(updated));
      return updated;
    });
    // When open land is turned on, zoom the map to the first valid open land feature
    if (layer === 'open_land' && visible && openLandFeatures.length > 0) {
      const first = openLandFeatures.find(f => f.latLngGeometry && f.latLngGeometry.length > 0);
      if (first?.latLngGeometry) {
        mapCanvasRef.current?.flyToLatLng?.(first.latLngGeometry[0]);
      }
    }
  };

  const handleSelectedWardNumbersChange = (wards: number[]) => {
    // Allow empty selection (will show all features when no wards selected)
    setSelectedWardNumbers(wards);
  };

  // No API call when layer checkboxes or ward selection change – only when "Load wards" is clicked (see handleLoadWards).

  // Helper function to extract ward number from a feature
  const getFeatureWardNumber = (feature: Feature): number | null => {
    const raw =
      feature.properties?.wardNumber ||
      feature.properties?.ward ||
      feature.properties?.Ward ||
      feature.properties?.WRD_NO ||
      feature.properties?.WRD_NAME ||
      feature.properties?.WRD_ID ||
      feature.properties?.WARD_NO ||
      feature.properties?.WARD_NAME;

    if (!raw) return null;

    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : null;
    }

    if (typeof raw === 'string') {
      // Accept formats like "Ward 06", "06", "6"
      const match = raw.match(/\d+/);
      if (match) {
        const num = parseInt(match[0], 10);
        return !isNaN(num) ? num : null;
      }
    }

    return null;
  };

  // Filter loaded ward features by selected wards and visible layer types (no API call – client-side only)
  // NOTE: memoize so opening Info (state-only render) doesn't rebuild Leaflet layers via new array references.
  const filteredFeatures = useMemo(() => {
    const visibleTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road' | 'open_land'> = [];
    if (wardLayerVisibility.ward_boundary) visibleTypes.push('ward_boundary');
    if (wardLayerVisibility.parcel) visibleTypes.push('parcel');
    if (wardLayerVisibility.sector) visibleTypes.push('sector');
    if (wardLayerVisibility.building) visibleTypes.push('building');
    if (wardLayerVisibility.road) visibleTypes.push('road');
    if (wardLayerVisibility.open_land) visibleTypes.push('open_land');

    const visibleWardFeatures = wardBoundaryFeatures.filter(f => {
      const wardNum = getFeatureWardNumber(f);
      if (wardNum === null || !selectedWardNumbers.includes(wardNum)) return false;
      const fType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
      if (!fType) return false;
      return visibleTypes.some(t => fType.includes(t) || t.includes(fType));
    });

    const wardIds = new Set(wardBoundaryFeatures.map(wf => String(wf.id)));
    const locallyDrawnFeatures = features.filter(f => !wardIds.has(String(f.id)));

    return [
      ...visibleWardFeatures,
      ...locallyDrawnFeatures,
      ...newParcelFeatures,
      ...newBuildingFeatures,
      ...(wardLayerVisibility.open_land ? openLandFeatures : []),
      ...specialFeatureShapes,
    ];
  }, [
    wardLayerVisibility.ward_boundary,
    wardLayerVisibility.parcel,
    wardLayerVisibility.sector,
    wardLayerVisibility.building,
    wardLayerVisibility.road,
    wardLayerVisibility.open_land,
    wardBoundaryFeatures,
    selectedWardNumbers,
    features,
    newParcelFeatures,
    newBuildingFeatures,
    openLandFeatures,
    specialFeatureShapes,
  ]);

  const handleLoadWards = async (opts?: { autoSelectFirstWard?: boolean }) => {
    const autoSelectFirstWard = opts?.autoSelectFirstWard ?? false;
    if (autoSelectFirstWard) {
      setWardLayerVisibility(prev => {
        const updated = { ...prev, ward_boundary: true };
        localStorage.setItem('wardLayerVisibility', JSON.stringify(updated));
        return updated;
      });
    }
    setIsLoadingWards(true);
    try {
      // 1. Get ward list (single API hit for ward numbers)
      const { features: apiFeatures, wardNumbers } = await fetchGeoJSONDataWithRetry(
        1,
        undefined,
        undefined
      );
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);
      const extractedWards = wardNumbers.length > 0 ? wardNumbers : extractWardNumbers(enrichedFeatures);

      if (extractedWards.length === 0) {
        setIsLoadingWards(false);
        return;
      }

      setAvailableWardNumbers(extractedWards);
      if (selectedWardNumbers.length === 0) {
        if (!autoSelectFirstWard) {
          alert(ERRORS.SELECT_WARD_BEFORE_LOAD);
          return;
        }
        // Initial/auto-load: pick the first ward so map has something to show.
        setSelectedWardNumbers([extractedWards[0]]);
      }

      const wardsToLoad = selectedWardNumbers.length > 0 ? selectedWardNumbers : [extractedWards[0]];

      // 2. Fetch all layer types for all wards – only time layer API is hit; after this, layer/ward changes are client-side filter only
      const allTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = [
        'ward_boundary', 'parcel', 'sector', 'building', 'road'
      ];
      setIsLoadingBoundaries(true);
      const allFeatures = await fetchWardFeaturesByTypes(wardsToLoad, allTypes);
      setWardBoundaryFeatures(allFeatures);
      onFeaturesChangeRef.current(allFeatures);

      // 3. Fetch parcels with status "new" after ward data loads
      try {
        const newParcels = await getParcelsWithStatusNew();
        
        // Convert parcel responses to Feature format and add to map
        const parcelFeatures: Feature[] = newParcels
          .filter(p => p.geometry?.coordinates && Array.isArray(p.geometry.coordinates))
          .map(parcel => {
            const coords = parcel.geometry!.coordinates[0];
            const latLngGeometry: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
            
            return {
              id: parcel.pclId,
              type: 'parcel',
              geometry: coords.map(([lng, lat]) => ({ x: lng, y: lat })),
              latLngGeometry,
              area: parcel.tpltAr || 0,
              properties: {
                parcel_id: parcel.pclId,
                PCL_ID: parcel.pclId,
                locality: parcel.locality,
                tpltAr: parcel.tpltAr,
                plot_area: parcel.tpltAr,
                latitude: parcel.latitude,
                longitude: parcel.longitude,
                created_at: parcel.timeSt || new Date().toISOString(),
                created_by: 'System',
                updated_at: parcel.timeSt || new Date().toISOString(),
                updated_by: 'System',
                fileType: 'parcel',
              },
              status: 'approved' as const,
              coordinateSystem: 'wgs84' as const,
            };
          });

        setNewParcelFeatures(parcelFeatures);
      } catch {
        // Parcel fetch failed; optional, no popup
      }

      // 4. Fetch buildings with status "new" after parcels load
      try {
        const newBuildings: BuildingResponse[] = await getBuildingsWithStatusNew();

        const buildingFeatures: Feature[] = newBuildings
          .filter(b => b.geometry?.coordinates && Array.isArray(b.geometry.coordinates))
          .map(building => {
            const coords = building.geometry!.coordinates[0] || [];
            const latLngGeometry: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);

            return {
              id: building.bldId,
              type: 'building',
              geometry: coords.map(([lng, lat]) => ({ x: lng, y: lat })),
              latLngGeometry,
              area: building.totpAr || 0,
              parentId: building.pclId,
              properties: {
                building_id: building.bldId,
                BLD_ID: building.bldId,
                parent_parcel_id: building.pclId,
                parcel_id: building.pclId,
                PCL_ID: building.pclId,
                building_type: building.bldType,
                latitude: building.latitude,
                longitude: building.longitude,
                created_at: building.timeSt || new Date().toISOString(),
                created_by: 'System',
                updated_at: building.timeSt || new Date().toISOString(),
                updated_by: 'System',
                fileType: 'building',
              },
              status: 'approved' as const,
              coordinateSystem: 'wgs84' as const,
            };
          });

        setNewBuildingFeatures(buildingFeatures);
      } catch {
        // Building fetch failed; optional, no popup
      }

      // 5. Fetch open lands — handled by a dedicated useEffect below

      // Do NOT reset wardLayerVisibility here.
      // User layer checkbox choices should persist across "Load wards" clicks.
    } catch {
      // Load wards failed; no popup so UX is not interrupted when server is unreachable
    } finally {
      setIsLoadingWards(false);
      setIsLoadingBoundaries(false);
    }
  };

  // Configure blob tiles URL (satellite basemap) – fixed storage URL instead of per-job host
  useEffect(() => {
    // If env override exists, prefer it; otherwise default to the provided blob URL.
    const fromEnv = (import.meta as any)?.env?.VITE_BLOB_TILES_URL as string | undefined;
    const url =
      fromEnv && fromEnv.trim().length > 0
        ? fromEnv.trim()
        : 'https://allvystorage.blob.core.windows.net/tiles/{z}/{x}/{y}.png';

    setTileLayerUrl(url);
    // Standard tile max zoom
    setTileLayerMaxZoom(20);
  }, []);

  // Auto-load ward list + layer data on first mount/refresh (same as Load wards button); user can click Load wards again to reload after backend adds data
  const hasAutoLoadedWardsRef = useRef(false);
  useEffect(() => {
    if (hasAutoLoadedWardsRef.current) return;
    hasAutoLoadedWardsRef.current = true;
    handleLoadWards({ autoSelectFirstWard: true });
  }, []);

  // Fetch open land features independently — not tied to ward selection
  useEffect(() => {
    const buildOpenLandFeatures = async () => {
      try {
        const openLands = await getOpenLands();
        const olFeatures: Feature[] = openLands
          .filter(ol => ol.data?.geometry?.coordinates && Array.isArray(ol.data.geometry.coordinates))
          .flatMap(ol => {
            const geom = ol.data.geometry;
            let rings: number[][][] = [];
            if (geom.type === 'MultiPolygon') {
              rings = (geom.coordinates as number[][][][]).flatMap(poly => poly);
            } else {
              rings = geom.coordinates as unknown as number[][][];
            }
            return rings.map((ring, ringIdx) => {
              const validCoords = ring.filter(
                (c): c is [number, number] =>
                  Array.isArray(c) && c.length >= 2 &&
                  c[0] != null && c[1] != null &&
                  isFinite(c[0]) && isFinite(c[1]) &&
                  c[0] >= -180 && c[0] <= 180 &&
                  c[1] >= -90  && c[1] <= 90
              );
              const latLngGeometry: [number, number][] = validCoords.map(([lng, lat]) => [lat, lng]);
              return {
                id: ringIdx === 0 ? ol.data.openLandId : `${ol.data.openLandId}_${ringIdx}`,
                type: 'open_land' as const,
                geometry: validCoords.map(([lng, lat]) => ({ x: lng, y: lat })),
                latLngGeometry,
                area: 0,
                properties: {
                  open_land_id: ol.data.openLandId,
                  plotNumber: ol.data.plotNumber,
                  type: ol.data.type,
                  description: ol.data.description,
                  latLong: ol.data.latLong,
                  remarks: ol.data.remarks,
                  fileType: 'open_land',
                },
                status: 'approved' as const,
                coordinateSystem: 'wgs84' as const,
              };
            }).filter(f => f.latLngGeometry.length >= 3);
          });
        setOpenLandFeatures(olFeatures);
      } catch {
        // silent — open land is optional
      }
    };
    buildOpenLandFeatures();
  }, []);

  // Handle programmatic feature selection from QA/QC view
  useEffect(() => {
    if (selectedFeatureId) {
      const feature = features.find(f => f.id === selectedFeatureId);
      if (feature) {
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(true);
      }
    }
  }, [selectedFeatureId, features]);

  const resolveSearchTargetFeature = (q: string, apiResponse: GlobalSearchApiResponse | null): Feature | null => {
    const query = q.trim();
    if (!query) return null;
    const uq = query.toUpperCase();

    const candidates: string[] = [query];
    if (apiResponse) {
      const first: GlobalSearchItem | undefined =
        apiResponse.parcels?.[0] ??
        apiResponse.buildings?.[0] ??
        apiResponse.portions?.[0] ??
        apiResponse.assignAreas?.[0];
      if (first?.id) candidates.unshift(first.id);
    }

    const matches = (f: Feature, token: string) => {
      const ut = token.trim().toUpperCase();
      if (!ut) return false;
      const pid = String(f.properties?.parcel_id ?? f.properties?.pclId ?? f.properties?.PCL_ID ?? '').toUpperCase();
      const bid = String(f.properties?.building_id ?? f.properties?.bldId ?? f.properties?.BLD_ID ?? '').toUpperCase();
      const porid = String(f.properties?.portion_id ?? (f.properties as any)?.portionId ?? '').toUpperCase();
      const fid = String(f.id ?? '').toUpperCase();
      return fid === ut || pid === ut || bid === ut || porid === ut;
    };

    // Prefer expected type by prefix
    if (uq.startsWith('PL') || uq.startsWith('PC')) {
      for (const token of candidates) {
        const f = features.find((x) => x.type === 'parcel' && matches(x, token));
        if (f) return f;
      }
    }
    if (uq.startsWith('BL') || uq.startsWith('BD')) {
      for (const token of candidates) {
        const f = features.find((x) => x.type === 'building' && matches(x, token));
        if (f) return f;
      }
    }
    if (uq.startsWith('PN') || uq.startsWith('PT')) {
      for (const token of candidates) {
        const f = features.find((x) => x.type === 'portion' && matches(x, token));
        if (f) return f;
      }
    }

    // Fallback: any feature match
    for (const token of candidates) {
      const f = features.find((x) => matches(x, token));
      if (f) return f;
    }
    return null;
  };

  const coordsToLatLng = (coords: number[][]): LatLngTuple[] => {
    // coords: [[lng, lat], ...]
    return coords
      .map((pair) => {
        const lng = pair?.[0];
        const lat = pair?.[1];
        if (typeof lat !== 'number' || typeof lng !== 'number') return null;
        return [lat, lng] as LatLngTuple;
      })
      .filter((x): x is LatLngTuple => x !== null);
  };

  const ensureParcelOnMap = async (parcelId: string): Promise<Feature | null> => {
    const existing = features.find((f) => f.type === 'parcel' && String(f.id) === String(parcelId));
    if (existing?.latLngGeometry?.length) return existing;
    try {
      const p = await getParcelById(parcelId);
      const ring =
        (p.geometry && (p.geometry as any).coordinates?.[0] ? (p.geometry as any).coordinates[0] : null) ??
        ((p as any).coordinates ? (p as any).coordinates : null);
      if (!Array.isArray(ring) || ring.length < 3) return null;
      const latLngGeometry = coordsToLatLng(ring as number[][]);
      if (latLngGeometry.length < 3) return null;
      const feature: Feature = {
        id: p.pclId ?? parcelId,
        type: 'parcel',
        latLngGeometry,
        coordinateSystem: 'wgs84',
        properties: { ...p, parcel_id: p.pclId ?? parcelId, pclId: p.pclId ?? parcelId },
        status: 'draft',
      };
      const without = features.filter((f) => !(f.type === 'parcel' && String(f.id) === String(feature.id)));
      onFeaturesChange([...without, feature]);
      return feature;
    } catch {
      return null;
    }
  };

  const ensureBuildingOnMap = async (bldId: string): Promise<Feature | null> => {
    const existing = features.find((f) => f.type === 'building' && String(f.id) === String(bldId));
    if (existing?.latLngGeometry?.length) return existing;
    try {
      const b = await getBuildingById(bldId);
      const ring =
        (b.geometry && (b.geometry as any).coordinates?.[0] ? (b.geometry as any).coordinates[0] : null) ??
        ((b as any).coordinates ? (b as any).coordinates : null);
      if (!Array.isArray(ring) || ring.length < 3) return null;
      const latLngGeometry = coordsToLatLng(ring as number[][]);
      if (latLngGeometry.length < 3) return null;
      const feature: Feature = {
        id: b.bldId ?? bldId,
        type: 'building',
        latLngGeometry,
        coordinateSystem: 'wgs84',
        properties: { ...b, building_id: b.bldId ?? bldId, bldId: b.bldId ?? bldId, pclId: (b as any).pclId },
        parentId: (b as any).pclId ? String((b as any).pclId) : undefined,
        status: 'draft',
      };
      const without = features.filter((f) => !(f.type === 'building' && String(f.id) === String(feature.id)));
      onFeaturesChange([...without, feature]);
      return feature;
    } catch {
      return null;
    }
  };

  const handleGlobalSearch = async () => {
    const q = globalSearchQuery.trim();
    if (!q) return;

    setGlobalSearchLoading(true);
    setGlobalSearchError(null);

    let apiResponse: GlobalSearchApiResponse | null = null;
    try {
      apiResponse = await globalSearch(q);
    } catch (err) {
      // If API fails, still try to locate locally in already-loaded features
      setGlobalSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setGlobalSearchLoading(false);
    }

    // If API provides an ID but feature isn't drawn yet, fetch geometry by ID
    const uq = q.toUpperCase();
    const apiId =
      apiResponse?.parcels?.[0]?.id ??
      apiResponse?.buildings?.[0]?.id ??
      apiResponse?.portions?.[0]?.id ??
      null;

    let target: Feature | null = resolveSearchTargetFeature(q, apiResponse);
    if (!target && apiId) {
      if (uq.startsWith('PL') || uq.startsWith('PC') || apiResponse?.parcels?.some((p) => p.id === apiId)) {
        target = await ensureParcelOnMap(apiId);
      } else if (uq.startsWith('BL') || uq.startsWith('BD') || apiResponse?.buildings?.some((b) => b.id === apiId)) {
        target = await ensureBuildingOnMap(apiId);
      }
    }

    if (!target) {
      if (!globalSearchError) setGlobalSearchError('No matching parcel/building found.');
      return;
    }

    setSelectedFeature(target);
    setIsFeaturePanelOpen(false);
    setSearchSelectedFeatureId(String(target.id));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to cancel drawing or deselect
      if (e.key === 'Escape') {
        setDrawMode(null);
        setSelectedFeature(null);
        setIsFeaturePanelOpen(false);
      }
      // Delete key to delete selected feature
      if (e.key === 'Delete' && selectedFeature) {
        // Open land: use popup confirm (no browser confirm)
        if (String(selectedFeature.type) === 'open_land') {
          setOpenLandDeleteError(null);
          setOpenLandDeleteConfirmOpen(true);
          return;
        }

        setMapFeatureDeletePayload(buildMapFeatureDeletePayload(selectedFeature, features));
        setMapFeatureDeleteOpen(true);
      }
      // Ctrl/Cmd + S to save (disabled - data comes from API only)
      // if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      //   e.preventDefault();
      //   // Save functionality removed - data is managed by backend API
      // }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFeature, features]);

  const handleFeatureCreated = (feature: Feature) => {
    // Assign the currently selected ward number to the new feature
    const featureWithWard: Feature = {
      ...feature,
      properties: {
        ...feature.properties,
        wardNumber: selectedWardNumbers.length > 0 
          ? `Ward ${String(selectedWardNumbers[0]).padStart(2, '0')}` 
          : feature.properties.wardNumber || undefined,
        ward: selectedWardNumbers.length > 0 
          ? selectedWardNumbers[0] 
          : feature.properties.ward || undefined
      }
    };
    
    onFeaturesChange([...features, featureWithWard]);
    setSelectedFeature(featureWithWard);
    setIsFeaturePanelOpen(true);
    setDrawMode(null);
  };

  const handleFeatureClick = async (feature: Feature) => {
    if (String(feature.type) === 'ward_boundary') return; // Don't open details panel for ward boundary
    if (String(feature.type) === 'road') {
      // Roads should be visible but not have details panels.
      setIsFeaturePanelOpen(false);
      setSelectedFeature(null);
      setInfoPopupFeature(null);
      return;
    }

  // Open land: show info popup only when Info mode is ON (like parcel/building)
    if (String(feature.type) === 'open_land') {
    if (infoMode) {
      setSelectedFeature(feature);
      setIsFeaturePanelOpen(false);
      setInfoPopupFeature(feature);
      setOpenLandInfoDetails(null);
      setOpenLandInfoError(null);
      const olId = feature.properties?.openLandId || feature.properties?.open_land_id || feature.id;
      if (olId) {
        try {
          setIsOpenLandInfoLoading(true);
          const details = await getOpenLandById(String(olId));
          setOpenLandInfoDetails(details);
        } catch (error) {
          setOpenLandInfoError(getFriendlyApiError(error, 'Unable to load open land details. Please try again.'));
        } finally {
          setIsOpenLandInfoLoading(false);
        }
      }
    } else {
      // Info OFF: just select open land for highlight, but keep panels closed
      setSelectedFeature(feature);
      setIsFeaturePanelOpen(false);
    }
    return;
    }

    // Building: when Info mode is ON, show the Building Info popup AND highlight the building.
    // When Info mode is OFF, just select the building (for highlight / label) without opening the right panel.
    if (feature.type === 'building') {
      if (infoMode) {
        // Keep the right details panel closed in Info mode, but still highlight this building on the map
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(false);
        setInfoPopupFeature(feature);
        setBuildingInfoDetails(null);
        setBuildingInfoError(null);
        const bldId =
          feature.properties?.BLD_ID ||
          feature.properties?.building_id ||
          feature.properties?.building_row_id ||
          feature.id;
        if (bldId) {
          try {
            setIsBuildingInfoLoading(true);
            const details = await getBuildingById(String(bldId));
            setBuildingInfoDetails(details);
          } catch (error) {
            const msg = getFriendlyApiError(error, 'Unable to load building details. Please try again.');
            setBuildingInfoError(msg);
          } finally {
            setIsBuildingInfoLoading(false);
          }
        }
      } else {
        // Info OFF: select building so it highlights and its ID shows on the map label
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(false);
      }
      return;
    }
    // Parcel: show info popup only when Info button is ON; when OFF, do NOT open right panel
    if (feature.type === 'parcel') {
      if (infoMode) {
        // Keep the right details panel closed in Info mode, but still highlight this parcel on the map
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(false);
        setInfoPopupFeature(feature);
        setParcelInfoDetails(null);
        setParcelInfoError(null);
        const pclId =
          feature.properties?.parcel_id ||
          feature.properties?.PCL_ID ||
          feature.id;
        if (!pclId) {
          setParcelInfoError(t('ERRORS_INVALID_PARCEL_ID', 'Parcel ID is missing.'));
          return;
        }
        try {
          setIsParcelInfoLoading(true);
          const details = await getParcelById(String(pclId));
          setParcelInfoDetails(details);
        } catch (error) {
          const msg = getFriendlyApiError(
            error,
            t('ERRORS_FAILED_TO_LOAD', 'Unable to load parcel details. Please try again.')
          );
          setParcelInfoError(msg);
        } finally {
          setIsParcelInfoLoading(false);
        }
      } else {
        // Info OFF: just select parcel (for highlight / future actions), but keep right panel closed
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(false);
      }
      return;
    }
    // Other types (e.g. portion): open right panel as before
    setSelectedFeature(feature);
    setIsFeaturePanelOpen(true);
  };

  /**
   * When a user clicks a feature from the Layers panel (parcel/building/portion list),
   * we want to both select it (existing behavior) and also zoom/focus it on the map.
   * Reuse the same "selectedFeatureId" path that global search uses so MapCanvas
   * handles the centering logic consistently.
   */
  const handleLayerFeatureSelect = (feature: Feature) => {
    if (feature?.id != null) {
      setSearchSelectedFeatureId(String(feature.id));
    }
    void handleFeatureClick(feature);
  };

  const handlePropertyDetailsUpdate = async () => {
    setDetailsUpdateError(null);
    setPortionDetailsUpdateError(null);

    if (infoPopupFeature?.type === 'building' && editingBuildingDetails?.bldId) {
      setIsDetailsUpdating(true);
      try {
        // 1) Update building
        const { bldId, geometry, coordinates, ...payload } =
          editingBuildingDetails as BuildingDetailsResponse & { geometry?: unknown; coordinates?: unknown };
        await updateBuilding(editingBuildingDetails.bldId, payload);
        const updatedBuilding = await getBuildingById(editingBuildingDetails.bldId);
        setBuildingInfoDetails(updatedBuilding);
        setEditingBuildingDetails(updatedBuilding);

        // Upload building video if one was selected
        if (pendingBuildingVideo) {
          setIsBuildingVideoUploading(true);
          try {
            await uploadBuildingVideo(editingBuildingDetails.bldId, pendingBuildingVideo);
            setPendingBuildingVideo(null);
            setBuildingVideoSizeError(null);
          } finally {
            setIsBuildingVideoUploading(false);
          }
        }

        // Upload building photo if one was selected
        if (pendingBuildingPhoto) {
          setIsBuildingPhotoUploading(true);
          try {
            await uploadBuildingAttachments(editingBuildingDetails.bldId, pendingBuildingPhoto);
            setPendingBuildingPhoto(null);
            setBuildingPhotoSizeError(null);
            // Refresh to get updated photoId URL
            const refreshed = await getBuildingById(editingBuildingDetails.bldId);
            setBuildingInfoDetails(refreshed);
            setEditingBuildingDetails(refreshed);
          } finally {
            setIsBuildingPhotoUploading(false);
          }
        }

        // 2) If a portion is selected, update portion as well
        if (selectedPortionId && editingPortionDetails) {
          const payloadPortion: PortionPayload = {
            pclId: (editingPortionDetails.pclId as string) || '',
            bldId: (editingPortionDetails.bldId as string) || editingBuildingDetails.bldId,
            assmNo: editingPortionDetails.assmNo as string | undefined,
            ownName: editingPortionDetails.ownName as string | undefined,
            waterUsg: editingPortionDetails.waterUsg as string | undefined,
            wcnType: editingPortionDetails.wcnType as string | undefined,
            photoId: editingPortionDetails.photoId as string | undefined,
            wcnTapNo: editingPortionDetails.wcnTapNo as string | undefined,
            elcNo: editingPortionDetails.elcNo as string | undefined,
            photoId2: editingPortionDetails.photoId2 as string | undefined,
            floorNo: editingPortionDetails.floorNo as string | undefined,
            occSt: editingPortionDetails.occSt as string | undefined,
            consType: editingPortionDetails.consType as string | undefined,
            flUse: editingPortionDetails.flUse as string | undefined,
            flDet: editingPortionDetails.flDet as string | undefined,
            floorAr: editingPortionDetails.floorAr as number | undefined,
            mobNo: editingPortionDetails.mobNo as string | undefined,
            photoId3: editingPortionDetails.photoId3 as string | undefined,
            photoId4: editingPortionDetails.photoId4 as string | undefined,
            gisId: editingPortionDetails.gisId as string | undefined,
            guardian: editingPortionDetails.guardian as string | undefined,
            gender: editingPortionDetails.gender as string | undefined,
            oaadharNo: editingPortionDetails.oaadharNo as string | undefined,
            tenName: editingPortionDetails.tenName as string | undefined,
            buildPNo: editingPortionDetails.buildPNo as string | undefined,
            regDocNo: editingPortionDetails.regDocNo as string | undefined,
            regPlAr: editingPortionDetails.regPlAr as string | undefined,
            occDocNo: editingPortionDetails.occDocNo as string | undefined,
            propCat: editingPortionDetails.propCat as string | undefined,
            catDet: editingPortionDetails.catDet as string | undefined,
            emailId: editingPortionDetails.emailId as string | undefined,
          };

          try {
            await updatePortion(selectedPortionId, payloadPortion);
            const fresh: PortionDetailsResponse = {
              ...(portionDetails as PortionDetailsResponse),
              ...payloadPortion,
              portionId: selectedPortionId,
            };
            setPortionDetails(fresh);
            setEditingPortionDetails({ ...fresh });

            // Upload portion video if one was selected
            if (pendingPortionVideo) {
              setIsPortionVideoUploading(true);
              try {
                await uploadPortionVideo(selectedPortionId, pendingPortionVideo);
                setPendingPortionVideo(null);
                setPortionVideoSizeError(null);
              } finally {
                setIsPortionVideoUploading(false);
              }
            }

            // Upload portion photos if any were selected
            const photoEntries = Object.entries(pendingPortionPhotos);
            if (photoEntries.length > 0) {
              const apiFieldMap: Record<string, string> = {
                photoId: 'propertyImage1',
                photoId2: 'propertyImage2',
                photoId3: 'surveyImage',
                photoId4: 'parkingPhoto',
              };
              const attachmentPayload: Record<string, File> = {};
              photoEntries.forEach(([key, file]) => {
                const apiField = apiFieldMap[key];
                if (apiField) attachmentPayload[apiField] = file;
              });
              if (Object.keys(attachmentPayload).length > 0) {
                setPortionPhotoUploadingKey('uploading');
                try {
                  await uploadPortionAttachments(selectedPortionId, attachmentPayload as any);
                  setPendingPortionPhotos({});
                } finally {
                  setPortionPhotoUploadingKey(null);
                }
              }
            }
          } catch (err) {
            setPortionDetailsUpdateError(
              err instanceof Error ? err.message : 'Failed to update portion.'
            );
          }
        }
      } catch (err) {
        setDetailsUpdateError(err instanceof Error ? err.message : 'Failed to update building.');
      } finally {
        setIsDetailsUpdating(false);
      }
    } else if (infoPopupFeature?.type === 'parcel' && editingParcelDetails?.pclId) {
      setIsDetailsUpdating(true);
      try {
        const { pclId, geometry, coordinates, ...payload } = editingParcelDetails as ParcelResponse & { geometry?: unknown; coordinates?: unknown };
        await updateParcel(editingParcelDetails.pclId, payload);

        // If user selected a new parcel video, upload it after updating fields
        if (pendingParcelVideo) {
          setIsParcelVideoUploading(true);
          try {
            await uploadParcelVideo(editingParcelDetails.pclId, pendingParcelVideo);
            setPendingParcelVideo(null);
          } finally {
            setIsParcelVideoUploading(false);
          }
        }

        const updated = await getParcelById(editingParcelDetails.pclId);
        setParcelInfoDetails(updated);
        setEditingParcelDetails(updated);
      } catch (err) {
        setDetailsUpdateError(err instanceof Error ? err.message : 'Failed to update parcel.');
      } finally {
        setIsDetailsUpdating(false);
      }
    } else if (String(infoPopupFeature?.type) === 'open_land' && editingOpenLandDetails?.openLandId) {
      setIsDetailsUpdating(true);
      try {
        const { openLandId } = editingOpenLandDetails;
        await updateOpenLand(openLandId, {
          featureType: 'OPEN_LAND',
          data: {
            type: editingOpenLandDetails.type,
            plotNumber: editingOpenLandDetails.plotNumber,
            description: editingOpenLandDetails.description,
            remarks: editingOpenLandDetails.remarks,
          },
        });

        // If user selected new photo/video, upload them after updating fields
        if (pendingOpenLandPhoto || pendingOpenLandVideo) {
          setIsOpenLandMediaUploading(true);
          try {
            await uploadOpenLandMedia(openLandId, {
              photo: pendingOpenLandPhoto,
              video: pendingOpenLandVideo,
            });
            setPendingOpenLandPhoto(null);
            setPendingOpenLandVideo(null);
          } finally {
            setIsOpenLandMediaUploading(false);
          }
        }

        const updated = await getOpenLandById(openLandId);
        setOpenLandInfoDetails(updated);
        setEditingOpenLandDetails({ ...updated.data });
      } catch (err) {
        setDetailsUpdateError(err instanceof Error ? err.message : 'Failed to update open land.');
      } finally {
        setIsDetailsUpdating(false);
      }
    }
  };

  const handleAreaAssignComplete = (latLngGeometry: LatLngTuple[]) => {
    setPendingAssignArea(latLngGeometry);
    setAssignConfirmOpen(true);
    setAssignAreaError(null);
    setDrawMode(null);
  };

  const getCentroidLatLng = (latLngs: LatLngTuple[]): LatLngTuple | null => {
    if (!latLngs?.length) return null;
    const sumLat = latLngs.reduce((s, [lat]) => s + lat, 0);
    const sumLng = latLngs.reduce((s, [, lng]) => s + lng, 0);
    return [sumLat / latLngs.length, sumLng / latLngs.length];
  };

  const handleAssignAreaConfirmReset = () => {
    setPendingAssignArea(null);
    setAssignConfirmOpen(false);
    setAssignAreaError(null);
  };

  const handleAssignAreaConfirmYes = async () => {
    if (!pendingAssignArea || pendingAssignArea.length < 3) return;
    setAssignAreaSaving(true);
    setAssignAreaError(null);
    try {
      const polygon = pendingAssignArea;
      const parcelsInArea = features.filter(f => {
        if (f.type !== 'parcel' || !f.latLngGeometry?.length) return false;
        const centroid = getCentroidLatLng(f.latLngGeometry);
        return centroid ? isPointInPolygonLatLng(centroid, polygon) : false;
      });
      const buildingsInArea = features.filter(f => {
        if (f.type !== 'building' || !f.latLngGeometry?.length) return false;
        const centroid = getCentroidLatLng(f.latLngGeometry);
        return centroid ? isPointInPolygonLatLng(centroid, polygon) : false;
      });
      const coordinatesGeoJSON = polygon.map(([lat, lng]) => [lng, lat] as [number, number]);
      const parcelIds = parcelsInArea.map(f =>
        f.properties?.parcel_id ||
        f.properties?.parcel_row_id ||
        f.id
      );
      const buildingIds = buildingsInArea.map(f =>
        f.properties?.building_id ||
        f.properties?.building_row_id ||
        f.id
      );

      const assignAreaData = JSON.stringify({
        coordinates: coordinatesGeoJSON,
        coordinatesLatLng: polygon, // [lat, lng][] as drawn
        parcelIds,
        buildingIds,
        parcels: parcelsInArea.map(f => ({
          id: f.id,
          parcel_id: f.properties?.parcel_id ?? null,
          parcel_row_id: f.properties?.parcel_row_id ?? null,
          properties: f.properties,
          area: f.area,
          latLngGeometry: f.latLngGeometry,
        })),
        buildings: buildingsInArea.map(f => ({
          id: f.id,
          building_id: f.properties?.building_id ?? null,
          building_row_id: f.properties?.building_row_id ?? null,
          properties: f.properties,
          area: f.area,
          parentId: f.parentId,
          latLngGeometry: f.latLngGeometry,
        })),
      });
      const result = await createAssignArea(assignAreaData);
      const areaId = (result as any)?.assignId ?? result?.areaId ?? `assign-${Date.now()}`;
      setAssignAreas(prev => [...prev, { id: areaId, latLngGeometry: pendingAssignArea }]);
      setPendingAssignArea(null);
      setAssignConfirmOpen(false);
      setAssignAreaResult({ areaId });
    } catch (err) {
      setAssignAreaError(err instanceof Error ? err.message : 'Failed to save assign area.');
    } finally {
      setAssignAreaSaving(false);
    }
  };

  const handleAssignRoleClick = async (role: 'FIELD_OFFICER' | 'SUPERVISOR') => {
    setAssignUserListOpen(true);
    setUsersForAssign([]);
    setUsersForAssignLoading(true);
    setAssignUserSearch('');
    setSelectedAssignUserIds([]);
    setAssignToUsersError(null);
    try {
      const list = await getUsersByRole(role);
      setUsersForAssign(list);
    } catch {
      setUsersForAssign([]);
    } finally {
      setUsersForAssignLoading(false);
    }
  };

  const handleAssignUserListClose = () => {
    setAssignUserListOpen(false);
    setUsersForAssign([]);
    setAssignUserSearch('');
    setSelectedAssignUserIds([]);
    setAssignAreaResult(null);
    setAssignToUsersError(null);
  };

  const handleAssignAreaClick = (areaId: string) => {
    if (assignDeleteModeOn) {
      setAssignAreaToDelete(areaId);
      setAssignDeleteError(null);
    } else {
      setAssignAreaResult({ areaId });
    }
  };

  const handleAssignDeleteConfirmClose = () => {
    if (!assignDeleteSaving) {
      setAssignAreaToDelete(null);
      setAssignDeleteError(null);
    }
  };

  const handleAssignDeleteConfirmYes = async () => {
    const areaId = assignAreaToDelete;
    if (!areaId) return;
    setAssignDeleteSaving(true);
    setAssignDeleteError(null);
    try {
      await deleteAssignArea(areaId);
      setAssignAreas((prev) => prev.filter((a) => a.id !== areaId));
      setAssignAreaToDelete(null);
      await fetchAndSetAssignAreas();
    } catch (err) {
      setAssignDeleteError(err instanceof Error ? err.message : 'Failed to delete assign area.');
    } finally {
      setAssignDeleteSaving(false);
    }
  };

  const handleToggleAssignUser = (id: number | string) => {
    setSelectedAssignUserIds((prev) => {
      const s = String(id);
      if (prev.some((x) => String(x) === s)) return prev.filter((x) => String(x) !== s);
      return [...prev, id];
    });
  };

  const handleSaveAndCloseAssignUsers = async () => {
    const assignId = assignAreaResult?.areaId;
    if (!assignId) {
      setAssignToUsersError('No area selected.');
      return;
    }
    const userIds = selectedAssignUserIds.map((id) => (typeof id === 'string' ? parseInt(id, 10) : id)).filter((n) => !Number.isNaN(n));
    if (userIds.length === 0) {
      setAssignToUsersError('Select at least one user.');
      return;
    }
    setAssignToUsersSaving(true);
    setAssignToUsersError(null);
    try {
      await assignAreaToUsers(assignId, userIds);
      handleAssignUserListClose();
    } catch (err) {
      setAssignToUsersError(err instanceof Error ? err.message : 'Failed to assign area to users.');
    } finally {
      setAssignToUsersSaving(false);
    }
  };

  const handleFeatureUpdate = (updatedFeature: Feature) => {
    onFeaturesChange(features.map(f => f.id === updatedFeature.id ? updatedFeature : f));
    setSelectedFeature(updatedFeature);
  };

  const handleFeatureDelete = (featureId: string) => {
    // Also delete child features (buildings when deleting parcel, portions when deleting building)
    const featureToDelete = features.find(f => f.id === featureId);
    const idsToDelete = [featureId];

    if (featureToDelete?.type === 'parcel') {
      // Find all buildings in this parcel
      const buildingIds = features
        .filter(f => f.type === 'building' && f.parentId === featureId)
        .map(b => b.id);
      idsToDelete.push(...buildingIds);

      // Find all portions in those buildings
      const portionIds = features
        .filter(f => f.type === 'portion' && buildingIds.includes(f.parentId || ''))
        .map(p => p.id);
      idsToDelete.push(...portionIds);
    } else if (featureToDelete?.type === 'building') {
      // Find all portions in this building
      const portionIds = features
        .filter(f => f.type === 'portion' && f.parentId === featureId)
        .map(p => p.id);
      idsToDelete.push(...portionIds);
    }

    onFeaturesChange(features.filter(f => !idsToDelete.includes(f.id)));
    setSelectedFeature(null);
    setIsFeaturePanelOpen(false);
  };

  const handleAddPortion = (portion: Feature) => {
    const portionIdCandidates = [
      portion.id,
      portion.properties?.portion_id,
      portion.properties?.assessment_form_row_id
    ].filter(Boolean);

    const existingIndex = features.findIndex(f => {
      if (f.type !== 'portion') {
        return false;
      }
      const existingIds = [
        f.id,
        f.properties?.portion_id,
        f.properties?.assessment_form_row_id
      ].filter(Boolean);
      return existingIds.some(id => portionIdCandidates.includes(id));
    });

    if (existingIndex !== -1) {
      const updatedFeatures = [...features];
      updatedFeatures[existingIndex] = portion;
      onFeaturesChange(updatedFeatures);
    } else {
      onFeaturesChange([...features, portion]);
    }
  };

  const toggleLayer = (layerId: string) => {
    setLayers(layers.map(layer =>
      layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
    ));
  };

  const handleToolbarDelete = () => {
    if (!selectedFeature) return;

    // Open land: use popup confirm (no browser alert/confirm)
    if (String(selectedFeature.type) === 'open_land') {
      setOpenLandDeleteError(null);
      setOpenLandDeleteConfirmOpen(true);
      return;
    }

    setMapFeatureDeletePayload(buildMapFeatureDeletePayload(selectedFeature, features));
    setMapFeatureDeleteOpen(true);
  };

  const handleSave = () => {
    // Save functionality - data is managed by backend API only
    // No-op: no UI popup
  };

  const handleSubmit = () => {
    const itemsToSubmit = features.filter(f => f.status === 'draft');
    if (itemsToSubmit.length === 0) {
      return;
    }
    setQaqcSubmitConfirmOpen(true);
  };

  const executeQaqcSubmit = () => {
    const itemsToSubmit = features.filter(f => f.status === 'draft');
    if (itemsToSubmit.length === 0) {
      setQaqcSubmitConfirmOpen(false);
      return;
    }

    const updatedFeatures = features.map(f =>
      f.status === 'draft' ? {
        ...f,
        status: 'pending_qaqc' as const,
        properties: {
          ...f.properties,
          send_to_qaqc: true,
          updated_at: new Date().toISOString(),
          updated_by: f.properties.created_by || 'John Surveyor'
        }
      } : f
    );
    onFeaturesChange(updatedFeatures);

    setSelectedFeature(null);
    setIsFeaturePanelOpen(false);
    setDrawMode(null);

    setSubmittedCount(itemsToSubmit.length);
    setShowSubmissionDialog(true);
    setQaqcSubmitConfirmOpen(false);
  };

  const handleContinueMapping = () => {
    setShowSubmissionDialog(false);
    // User stays on map view with cleared state
  };

  const handleViewQAQC = () => {
    setShowSubmissionDialog(false);
    // Parent component will handle tab switching
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('switchToQAQC'));
    }
  };

  // Function to manually reload GeoJSON data from API
  const handleReloadGeoJSON = async () => {
    setIsLoadingGeoJSON(true);
    setGeoJSONError(null);
    setHasLoadedGeoJSON(false); // Reset flag to allow reload

    try {
      // Get visible layer types - fetch the first visible type, or undefined to get all
      const visibleTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = [];
      if (wardLayerVisibility.ward_boundary) visibleTypes.push('ward_boundary');
      if (wardLayerVisibility.parcel) visibleTypes.push('parcel');
      if (wardLayerVisibility.sector) visibleTypes.push('sector');
      if (wardLayerVisibility.building) visibleTypes.push('building');
      if (wardLayerVisibility.road) visibleTypes.push('road');
      
      const typeToFetch = visibleTypes.length > 0 ? visibleTypes[0] : undefined;
      
      const { features: apiFeatures, wardNumbers } = await fetchGeoJSONDataWithRetry(
        1,
        selectedWardNumbers.length > 0 ? selectedWardNumbers : undefined,
        typeToFetch
      );
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);

      // Update ward numbers from API response
      if (wardNumbers.length > 0) {
        setAvailableWardNumbers(wardNumbers);
        if (selectedWardNumbers.length === 0 || !wardNumbers.includes(selectedWardNumbers[0])) {
          setSelectedWardNumbers([wardNumbers[0]]);
        }
      } else {
        const fallbackWardNumbers = extractWardNumbers(enrichedFeatures);
        if (fallbackWardNumbers.length > 0) {
          setAvailableWardNumbers(fallbackWardNumbers);
        }
      }

      // Replace all features with API data only (no merging)
      onFeaturesChange(enrichedFeatures);
      setHasLoadedGeoJSON(true);

      if (enrichedFeatures.length > 0) {
        alert(`✓ Successfully loaded ${enrichedFeatures.length} feature(s) from API`);
      } else {
        alert('ℹ No features found in API response');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load GeoJSON data';
      setGeoJSONError(errorMessage);
      // Clear features on error
      onFeaturesChange([]);
      // Show alert with troubleshooting info
      alert(`✗ Error loading GeoJSON data\n\n${errorMessage}\n\nPlease check:\n1. Backend server is running at http://192.168.100.154:8080\n2. Vite dev server terminal for proxy logs\n3. Browser Network tab for request details`);
    } finally {
      setIsLoadingGeoJSON(false);
    }
  };

  const handleWelcomeClose = () => {
    localStorage.setItem(STORAGE_KEYS.GIS_WELCOME_SEEN, 'true');
    setShowWelcome(false);
  };

  return (
    <div className="flex h-full min-h-0 relative flex-col overflow-hidden">
      {/* Welcome Guide */}
      <WelcomeGuide isOpen={showWelcome} onClose={handleWelcomeClose} />

      {/* Submission Success Dialog */}
      <AlertDialog open={showSubmissionDialog} onOpenChange={setShowSubmissionDialog}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 bg-green-50 rounded-full">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <AlertDialogTitle>Submission Successful!</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  {submittedCount} item(s) submitted to QA/QC for review
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <div className="py-4 px-4 bg-slate-50 rounded-lg">
            <p className="text-sm text-slate-600">
              Your features have been submitted for quality assurance review.
              You can now continue creating new features or review submitted items.
            </p>
          </div>

          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={handleContinueMapping}
              className="gap-2 flex-1"
            >
              <MapIcon className="w-4 h-4" />
              Continue Mapping
            </Button>
            <Button
              onClick={handleViewQAQC}
              className="gap-2 flex-1 bg-blue-600 hover:bg-blue-700"
            >
              <ClipboardCheckIcon className="w-4 h-4" />
              View QA/QC Review
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Open land delete confirmation (popup, no alert/confirm) */}
      <AlertDialog open={openLandDeleteConfirmOpen} onOpenChange={setOpenLandDeleteConfirmOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{CONFIRM.DELETE_OPEN_LAND_TITLE}</AlertDialogTitle>
            <AlertDialogDescription className="mt-1">
              {selectedFeature && String(selectedFeature.type) === 'open_land'
                ? `${CONFIRM.DELETE_OPEN_LAND_MSG} "${selectedFeature.properties?.openLandId || selectedFeature.id}". ${CONFIRM.ACTION_CANNOT_BE_UNDONE}`
                : CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {openLandDeleteError && (
            <div className="mt-2 text-sm text-red-600">{openLandDeleteError}</div>
          )}
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isOpenLandDeleting}
              onClick={() => setOpenLandDeleteConfirmOpen(false)}
            >
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={isOpenLandDeleting || !selectedFeature || String(selectedFeature.type) !== 'open_land'}
              onClick={async () => {
                if (!selectedFeature || String(selectedFeature.type) !== 'open_land') return;
                const id = String(selectedFeature.properties?.openLandId || selectedFeature.id);
                setIsOpenLandDeleting(true);
                setOpenLandDeleteError(null);
                try {
                  await deleteOpenLand(id);
                  setOpenLandFeatures((prev) => prev.filter((f) => String(f.id) !== id));
                  setSelectedFeature(null);
                  setIsFeaturePanelOpen(false);
                  setInfoPopupFeature(null);
                  setOpenLandInfoDetails(null);
                  setOpenLandInfoError(null);
                  setShowDetailsCard(false);
                  setOpenLandDeleteConfirmOpen(false);
                } catch (err) {
                  setOpenLandDeleteError(
                    getFriendlyApiError(err, 'Unable to delete open land. Please try again.')
                  );
                } finally {
                  setIsOpenLandDeleting(false);
                }
              }}
            >
              {isOpenLandDeleting ? COMMON.DELETING : COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Parcel Delete Confirmation */}
      <AlertDialog open={parcelDeleteConfirmOpen} onOpenChange={setParcelDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{CONFIRM.DELETE_PARCEL_TITLE}</AlertDialogTitle>
            <AlertDialogDescription>
              {infoPopupFeature?.type === 'parcel'
                ? `${CONFIRM.DELETE_PARCEL_MSG} "${parcelInfoDetails?.pclId || infoPopupFeature.id}". ${CONFIRM.ACTION_CANNOT_BE_UNDONE}`
                : CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {parcelDeleteError && (
            <div className="mt-2 text-sm text-red-600">{parcelDeleteError}</div>
          )}
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" disabled={isParcelDeleting} onClick={() => setParcelDeleteConfirmOpen(false)}>
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={isParcelDeleting || !infoPopupFeature || infoPopupFeature.type !== 'parcel'}
              onClick={async () => {
                const id = parcelInfoDetails?.pclId || infoPopupFeature?.id;
                if (!id) return;
                setIsParcelDeleting(true);
                setParcelDeleteError(null);
                try {
                  await deleteParcel(String(id));
                  setNewParcelFeatures(prev => prev.filter(f => f.id !== String(id)));
                  setInfoPopupFeature(null);
                  setParcelInfoDetails(null);
                  setShowDetailsCard(false);
                  setSelectedFeature(null);
                  setParcelDeleteConfirmOpen(false);
                } catch (err) {
                  setParcelDeleteError(getFriendlyApiError(err, CONFIRM.UNABLE_TO_DELETE_PARCEL));
                } finally {
                  setIsParcelDeleting(false);
                }
              }}
            >
              {isParcelDeleting ? COMMON.DELETING : COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Building Delete Confirmation */}
      <AlertDialog open={buildingDeleteConfirmOpen} onOpenChange={setBuildingDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{CONFIRM.DELETE_BUILDING_TITLE}</AlertDialogTitle>
            <AlertDialogDescription>
              {infoPopupFeature?.type === 'building'
                ? `${CONFIRM.DELETE_BUILDING_MSG} "${buildingInfoDetails?.bldId || infoPopupFeature.id}". ${CONFIRM.ACTION_CANNOT_BE_UNDONE}`
                : CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {buildingDeleteError && (
            <div className="mt-2 text-sm text-red-600">{buildingDeleteError}</div>
          )}
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" disabled={isBuildingDeleting} onClick={() => setBuildingDeleteConfirmOpen(false)}>
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={isBuildingDeleting || !infoPopupFeature || infoPopupFeature.type !== 'building'}
              onClick={async () => {
                const id = buildingInfoDetails?.bldId || infoPopupFeature?.id;
                if (!id) return;
                setIsBuildingDeleting(true);
                setBuildingDeleteError(null);
                try {
                  await deleteBuilding(String(id));
                  setNewBuildingFeatures(prev => prev.filter(f => f.id !== String(id)));
                  setInfoPopupFeature(null);
                  setBuildingInfoDetails(null);
                  setShowDetailsCard(false);
                  setSelectedFeature(null);
                  setBuildingDeleteConfirmOpen(false);
                } catch (err) {
                  setBuildingDeleteError(getFriendlyApiError(err, CONFIRM.UNABLE_TO_DELETE_BUILDING));
                } finally {
                  setIsBuildingDeleting(false);
                }
              }}
            >
              {isBuildingDeleting ? COMMON.DELETING : COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Parcel / building / portion delete (toolbar & Delete key) — in-app dialog */}
      <AlertDialog
        open={mapFeatureDeleteOpen}
        onOpenChange={(open) => {
          setMapFeatureDeleteOpen(open);
          if (!open) setMapFeatureDeletePayload(null);
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{mapFeatureDeletePayload?.title ?? COMMON.DELETE}</AlertDialogTitle>
            <AlertDialogDescription className="mt-1">
              {mapFeatureDeletePayload?.description ?? CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" onClick={() => setMapFeatureDeleteOpen(false)}>
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (!mapFeatureDeletePayload) return;
                handleFeatureDelete(mapFeatureDeletePayload.id);
                setMapFeatureDeleteOpen(false);
                setMapFeatureDeletePayload(null);
              }}
            >
              {COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* QA/QC bulk submit confirmation */}
      <AlertDialog open={qaqcSubmitConfirmOpen} onOpenChange={setQaqcSubmitConfirmOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{CONFIRM.SUBMIT_QAQC_TITLE}</AlertDialogTitle>
            <AlertDialogDescription className="mt-1">
              {(() => {
                const n = features.filter((f) => f.status === 'draft').length;
                return n > 0
                  ? `${CONFIRM.SUBMIT_QAQC_DETAIL} ${n} item(s) will be submitted. ${CONFIRM.ACTION_CANNOT_BE_UNDONE}`
                  : CONFIRM.ACTION_CANNOT_BE_UNDONE;
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" onClick={() => setQaqcSubmitConfirmOpen(false)}>
              {COMMON.CANCEL}
            </Button>
            <Button type="button" className="bg-blue-600 hover:bg-blue-700 text-white" onClick={executeQaqcSubmit}>
              {COMMON.SUBMIT}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Spatial point / line / polygon delete */}
      <AlertDialog
        open={spatialDeleteKind !== null}
        onOpenChange={(open) => {
          if (!open) setSpatialDeleteKind(null);
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {spatialDeleteKind === 'point'
                ? CONFIRM.DELETE_SPATIAL_POINT_TITLE
                : spatialDeleteKind === 'line'
                  ? CONFIRM.DELETE_SPATIAL_LINE_TITLE
                  : CONFIRM.DELETE_SPATIAL_POLYGON_TITLE}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1">
              {CONFIRM.DELETE_SPATIAL_DETAIL} {CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={spatialUpdateLoading}
              onClick={() => setSpatialDeleteKind(null)}
            >
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={spatialUpdateLoading}
              onClick={() => void executeConfirmedSpatialDelete()}
            >
              {spatialUpdateLoading ? COMMON.DELETING : COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex-1 flex relative overflow-hidden min-h-0">
        {/* Layer panel (collapsible, toggled from left toolbar) - in flow so map shifts when open */}
        <LayerPanel
          layers={layers}
          features={filteredFeatures}
          isOpen={isPanelOpen}
          onToggle={() => setIsPanelOpen(!isPanelOpen)}
          onLayerToggle={toggleLayer}
          onFeatureSelect={handleLayerFeatureSelect}
        />

        {/* Main Map Area - full width; toolbar overlays on top */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden relative">
          {/* Embedded: only search bar + zoom in/out (screenshot style) */}
          {embedded && (
            <>
              <div className="absolute left-0 top-0 bottom-0 z-20 flex flex-col gap-1 p-2 pointer-events-none">
                <div className="pointer-events-auto flex flex-col gap-1 bg-blue-500 rounded-lg shadow-lg border border-slate-200 p-1">
                  <button
                    type="button"
                    onClick={() => mapCanvasRef.current?.zoomIn()}
                    className="flex items-center justify-center w-7 h-7 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                    title={uiLabels.MAP_ZOOM_IN || TOOLTIPS.ZOOM_IN}
                  >
                    <ZoomIn className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => mapCanvasRef.current?.zoomOut()}
                    className="flex items-center justify-center w-7 h-7 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                    title={uiLabels.MAP_ZOOM_OUT || TOOLTIPS.ZOOM_OUT}
                  >
                    <ZoomOut className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="absolute top-4 left-14 z-20 w-80 max-w-[calc(100%-6rem)]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t('DATA_TABLE_SEARCH_PLACEHOLDER', PLACEHOLDERS.SEARCH_PARCEL_BUILDING)}
                    value={globalSearchQuery}
                    disabled={globalSearchLoading}
                    onChange={(e) => {
                      setGlobalSearchQuery(e.target.value);
                      if (globalSearchError) setGlobalSearchError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleGlobalSearch();
                    }}
                    className="w-full h-10 pl-10 pr-4 bg-white/95 border border-slate-200 rounded-lg shadow-lg text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                {globalSearchError && (
                  <div className="mt-1 text-xs text-red-600 bg-white/90 rounded px-2 py-1 border border-red-200">
                    {globalSearchError}
                  </div>
                )}
              </div>
            </>
          )}

          {!embedded && (
          <div className="absolute left-0 top-0 bottom-0 z-20 pointer-events-none">
            <div className="pointer-events-auto h-full">
              <MapLeftToolbar
                onZoomIn={() => mapCanvasRef.current?.zoomIn()}
                onZoomOut={() => mapCanvasRef.current?.zoomOut()}
                onLayersToggle={() => setIsPanelOpen((o) => !o)}
                drawMode={drawMode}
                onDrawModeChange={setDrawMode}
                selectedFeature={selectedFeature}
                onDelete={handleToolbarDelete}
                onSubmit={handleSubmit}
                baseMap={baseMap}
                onBaseMapChange={setBaseMap}
                wardLayerVisibility={wardLayerVisibility}
                onWardLayerVisibilityChange={handleWardLayerVisibilityChange}
                selectedWardNumbers={selectedWardNumbers}
                onSelectedWardNumbersChange={handleSelectedWardNumbersChange}
                availableWardNumbers={availableWardNumbers}
              onLoadWards={handleLoadWards}
              isLoadingWards={isLoadingWards}
              infoMode={infoMode}
              onInfoModeChange={handleInfoModeChange}
              onOpenAssignAreas={async () => {
                const nextShow = !showAssignAreasOnMap;
                if (nextShow) {
                  await fetchAndSetAssignAreas();
                }
                setShowAssignAreasOnMap(nextShow);
              }}
                isAssignViewOn={showAssignAreasOnMap}
                isAssignDrawOn={drawMode === 'area_assign'}
                isAssignDeleteOn={assignDeleteModeOn}
                onToggleAssignDelete={() => setAssignDeleteModeOn((on) => !on)}
                specialFeatureModes={specialFeatureModes}
                onSpecialFeatureModeToggle={handleSpecialFeatureToggle}
              />
            </div>
          </div>
          )}

          {!embedded && (
          <>
          {/* Search bar - top left of map (Portblair style) - offset so not under toolbar */}
          <div className="absolute top-4 left-20 z-20 w-80 max-w-[calc(100%-8rem)]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t('DATA_TABLE_SEARCH_PLACEHOLDER', PLACEHOLDERS.SEARCH_PARCEL_BUILDING)}
                value={globalSearchQuery}
                disabled={globalSearchLoading}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  if (globalSearchError) setGlobalSearchError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleGlobalSearch();
                }}
                className="w-full h-10 pl-10 pr-4 bg-white/95 border border-slate-200 rounded-lg shadow-lg text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            {globalSearchError && (
              <div className="mt-1 text-xs text-red-600 bg-white/90 rounded px-2 py-1 border border-red-200">
                {globalSearchError}
              </div>
            )}
          </div>

          {/* Fullscreen button removed per UI request */}
          </>
          )}

          {/* Map Canvas */}
          <div className="flex-1 min-h-0 relative">
            {drawMode === 'area_assign' && !embedded && (
              <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-30 px-4 py-2 rounded-full bg-black/70 text-white text-xs shadow-lg pointer-events-none">
                Double click inside the drawn polygon to save assign area.
              </div>
            )}

            {/* Spatial Feature list panels (Point / Line / Polygon) */}
            {openSpatialFeaturePanel === 'point' && infoMode && !clickedSpatialPoint && (
              <div className="absolute top-44 right-4 z-30 w-80 max-h-[60vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e3a5f] shrink-0">
                  <h3 className="font-semibold text-white text-sm">Spatial Feature - Point</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenSpatialFeaturePanel(null);
                      setSpecialFeatureModes((p) => ({ ...p, point: false }));
                    }}
                    className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-3 text-sm flex-1 min-h-0 space-y-2">
                  {spatialFeatureLoading.point && uniqueSpecialPointItems.length === 0 ? (
                    <div className="text-xs text-slate-500">Loading...</div>
                  ) : uniqueSpecialPointItems.length === 0 ? (
                    <div className="text-xs text-slate-500">No point features.</div>
                  ) : (
                    uniqueSpecialPointItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          focusSpatialFeatureOnMap(`special-point-${item.id}`);
                          flyMapToSpatialPoint(item);
                          if (infoMode) {
                            void handleSpatialPointSelect(item.id, item);
                          } else {
                            setClickedSpatialPoint(null);
                            setEditingSpatialPoint(null);
                            setSpatialUpdateError(null);
                          }
                        }}
                        className="w-full text-left rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors p-3"
                      >
                        <div className="font-semibold text-slate-800 text-sm">{item.fieldName || `Point ${item.id}`}</div>
                        <div className="mt-1 text-[11px] text-slate-500">ID: {item.id}</div>
                        <div className="mt-1 text-xs text-slate-600">
                          Lat: {item.latitude || '—'}, Lng: {item.longitude || '—'}
                        </div>
                        {(item.remarks || item.description) && (
                          <div className="mt-1 text-xs text-slate-500 line-clamp-2">
                            {item.remarks || item.description}
                          </div>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {openSpatialFeaturePanel === 'line' && infoMode && !clickedSpatialLine && (
              <div className="absolute top-44 right-4 z-30 w-80 max-h-[60vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e3a5f] shrink-0">
                  <h3 className="font-semibold text-white text-sm">Spatial Feature - Line</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenSpatialFeaturePanel(null);
                      setSpecialFeatureModes((p) => ({ ...p, line: false }));
                    }}
                    className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-3 text-sm flex-1 min-h-0 space-y-2">
                  {spatialFeatureLoading.line && specialLineItems.length === 0 ? (
                    <div className="text-xs text-slate-500">Loading...</div>
                  ) : specialLineItems.length === 0 ? (
                    <div className="text-xs text-slate-500">No line features.</div>
                  ) : (
                    specialLineItems.map((item) => {
                      const coords = parseSpatialCoordinates(item.coordinates);
                      const hasCoords = coords.length >= 2;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            const anchor = getSpatialLineAnchorLatLngFromItem(item);
                            setSpatialLineAnchorLatLng(anchor);
                            focusSpatialFeatureOnMap(`special-line-${item.id}`);
                            flyMapToSpatialLine(item);
                            if (infoMode) {
                              void handleSpatialLineSelect(item.id, item);
                            } else {
                              setClickedSpatialLine(null);
                              setEditingSpatialLine(null);
                              setSpatialUpdateError(null);
                            }
                          }}
                          className="w-full text-left rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="font-semibold text-slate-800 text-sm">{item.fieldName || `Line ${item.id}`}</div>
                          <div className="mt-1 text-[11px] text-slate-500">ID: {item.id}</div>
                          <div className="mt-1 text-xs text-slate-600">
                            Coordinates: {hasCoords ? 'Available' : 'Not available'}
                          </div>
                          {(item.remarks || item.description) && (
                            <div className="mt-1 text-xs text-slate-500 line-clamp-2">
                              {item.remarks || item.description}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {openSpatialFeaturePanel === 'polygon' && !clickedSpatialPolygon && (
              <div className="absolute top-44 right-4 z-30 w-80 max-h-[60vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e3a5f] shrink-0">
                  <h3 className="font-semibold text-white text-sm">Spatial Feature - Polygon</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenSpatialFeaturePanel(null);
                      setSpecialFeatureModes((p) => ({ ...p, polygon: false }));
                    }}
                    className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-3 text-sm flex-1 min-h-0 space-y-2">
                  {spatialFeatureLoading.polygon && specialPolygonItems.length === 0 ? (
                    <div className="text-xs text-slate-500">Loading...</div>
                  ) : specialPolygonItems.length === 0 ? (
                    <div className="text-xs text-slate-500">No polygon features.</div>
                  ) : (
                    specialPolygonItems.map((item) => {
                      const hasGeom = getSpatialPolygonLatLngGeometry(item).length >= 3;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            const anchor = getSpatialPolygonAnchorLatLngFromItem(item);
                            setSpatialPolygonAnchorLatLng(anchor);
                            focusSpatialFeatureOnMap(`special-polygon-${item.id}`);
                            void handleSpatialPolygonSelect(item.id, item);
                          }}
                          className="w-full text-left rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="font-semibold text-slate-800 text-sm">{item.fieldName || `Polygon ${item.id}`}</div>
                          <div className="mt-1 text-[11px] text-slate-500">ID: {item.id}</div>
                          <div className="mt-1 text-xs text-slate-600">
                            Geometry: {hasGeom ? 'Polygon' : 'Not available'}
                          </div>
                          {(item.remarks || item.description) && (
                            <div className="mt-1 text-xs text-slate-500 line-clamp-2">
                              {item.remarks || item.description}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Info popup card when user clicks parcel/building/open_land in info mode */}
            {infoPopupFeature && (infoPopupFeature.type === 'parcel' || infoPopupFeature.type === 'building' || String(infoPopupFeature.type) === 'open_land') && (
              <div className="absolute top-4 left-12 z-30 w-80 max-h-[70vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--brand-header)] shrink-0">
                  <h3 className="font-semibold text-white text-sm truncate mr-2">
                    {infoPopupFeature.type === 'parcel'
                      ? t('UI_STATE_PARCELS_INFO', UI_STATE.PARCELS_INFO)
                      : infoPopupFeature.type === 'building'
                        ? t('UI_STATE_BUILDING_INFO', UI_STATE.BUILDING_INFO)
                        : t('UI_STATE_OPEN_LAND_INFO', UI_STATE.OPEN_LAND_INFO)}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setInfoPopupFeature(null);
                        setShowDetailsCard(false);
                        setOpenLandInfoDetails(null);
                        setOpenLandInfoError(null);
                      }}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                      aria-label={A11Y.CLOSE}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="overflow-y-auto p-3 text-sm flex-1 min-h-0">
                  {String(infoPopupFeature.type) === 'open_land' ? (
                    <>
                      {isOpenLandInfoLoading && (
                        <p className="text-xs text-slate-500">Loading open land details...</p>
                      )}
                      {openLandInfoError && (
                        <p className="text-xs text-red-600">{openLandInfoError}</p>
                      )}
                      {openLandInfoDetails && !isOpenLandInfoLoading && !openLandInfoError && (
                        <>
                          {([
                            ['Open Land ID', openLandInfoDetails.data.openLandId],
                            ['Type', openLandInfoDetails.data.type],
                            ['Plot Number', openLandInfoDetails.data.plotNumber],
                            ['Description', openLandInfoDetails.data.description],
                            ['Lat / Long', openLandInfoDetails.data.latLong],
                            ['Remarks', openLandInfoDetails.data.remarks],
                            ['Photo', openLandInfoDetails.data.photo],
                            ['Video', openLandInfoDetails.data.video],
                            ['Created At', openLandInfoDetails.createdAt],
                            ['Updated At', openLandInfoDetails.updatedAt],
                          ] as [string, string][]).map(([label, value]) => {
                            const url = (value || '').toString();
                            const isPhoto = label === 'Photo';
                            const isVideo = label === 'Video';
                            if (isPhoto || isVideo) {
                              return (
                                <div
                                  key={label}
                                  className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                >
                                  <span className="text-slate-600 shrink-0">{label}:</span>
                                  <div className="flex items-center justify-end gap-2 text-right">
                                    {url ? (
                                      <>
                                        <button
                                          type="button"
                                          className="px-2 py-0.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                                          onClick={() => {
                                            if (isPhoto) openPhotoPreview(url);
                                            else openVideoPreview(url);
                                          }}
                                        >
                                          Preview
                                        </button>
                                      </>
                                    ) : (
                                      <span className="text-slate-800">—</span>
                                    )}
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div key={label} className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
                                <span className="text-slate-600 shrink-0">{label}:</span>
                                <span className="text-slate-800 text-right break-all">{value || '—'}</span>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </>
                  ) : infoPopupFeature.type === 'building' ? (
                    <>
                      {isBuildingInfoLoading && (
                        <p className="text-xs text-slate-500">Loading building details...</p>
                      )}
                      {buildingInfoError && (
                        <p className="text-xs text-red-600">{buildingInfoError}</p>
                      )}
                      {buildingInfoDetails && !isBuildingInfoLoading && !buildingInfoError && (
                        <>
                          {Object.entries(buildingInfoDetails)
                            .filter(([key]) => {
                              if (key.startsWith('_')) return false;
                              if (key === 'geometry' || key === 'coordinates') return false;
                              return true;
                            })
                            .map(([key, value]) => {
                              const label = getPropertyDetailsLabel(key);
                              // For building Photo Id, show Preview button and hide raw URL
                              if (key === 'photoId') {
                                const url = typeof value === 'string' ? value : '';
                                return (
                                  <div
                                    key={key}
                                    className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                  >
                                    <span className="text-slate-600 shrink-0">{label}:</span>
                                    <div className="flex items-center justify-end gap-2 text-right">
                                      {url && (
                                        <button
                                          type="button"
                                          className="px-2 py-0.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                                          onClick={() => {
                                            openPhotoPreview(url);
                                          }}
                                        >
                                          Preview
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              // For building Video, show Preview button
                              if (key === 'video') {
                                const url = typeof value === 'string' ? value : '';
                                return (
                                  <div
                                    key={key}
                                    className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                  >
                                    <span className="text-slate-600 shrink-0">{label}:</span>
                                    <div className="flex items-center justify-end gap-2 text-right">
                                      {url ? (
                                        <button
                                          type="button"
                                          className="px-2 py-0.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                                          onClick={() => openVideoPreview(url)}
                                        >
                                          Preview
                                        </button>
                                      ) : (
                                        <span className="text-slate-800">—</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              const display =
                                value === null || value === undefined
                                  ? '—'
                                  : typeof value === 'object'
                                    ? JSON.stringify(value)
                                    : String(value);
                              return (
                                <div
                                  key={key}
                                  className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                >
                                  <span className="text-slate-600 shrink-0">{label}:</span>
                                  <span className="text-slate-800 text-right break-all">
                                    {display || '—'}
                                  </span>
                                </div>
                              );
                            })}
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {isParcelInfoLoading && (
                        <p className="text-xs text-slate-500">Loading parcel details...</p>
                      )}
                      {parcelInfoError && (
                        <p className="text-xs text-red-600">{parcelInfoError}</p>
                      )}
                      {parcelInfoDetails && !isParcelInfoLoading && !parcelInfoError && (
                        <>
                          {Object.entries(parcelInfoDetails)
                            .filter(([key]) => {
                              if (key.startsWith('_')) return false;
                              if (key === 'geometry' || key === 'coordinates') return false;
                              return true;
                            })
                            .map(([key, value]) => {
                              const label = getPropertyDetailsLabel(key);
                              // Special handling for Photo Id: show Preview button instead of raw URL text
                              if (key === 'photoId') {
                                const url = typeof value === 'string' ? value : '';
                                return (
                                  <div
                                    key={key}
                                    className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                  >
                                    <span className="text-slate-600 shrink-0">{label}:</span>
                                    <div className="flex items-center justify-end gap-2 text-right">
                                      {url && (
                                        <button
                                          type="button"
                                          className="px-2 py-0.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                                          onClick={() => {
                                            openPhotoPreview(url);
                                          }}
                                        >
                                          Preview
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              // Parcel video: show Preview button (in-app popup)
                              if (key === 'video') {
                                const url = typeof value === 'string' ? value : '';
                                return (
                                  <div
                                    key={key}
                                    className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                  >
                                    <span className="text-slate-600 shrink-0">{label}:</span>
                                    <div className="flex items-center justify-end gap-2 text-right">
                                      {url ? (
                                        <button
                                          type="button"
                                          className="px-2 py-0.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                                          onClick={() => {
                                            openVideoPreview(url);
                                          }}
                                        >
                                          Preview
                                        </button>
                                      ) : (
                                        <span className="text-slate-800">—</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              const display =
                                value === null || value === undefined
                                  ? '—'
                                  : typeof value === 'object'
                                    ? JSON.stringify(value)
                                    : String(value);
                              return (
                                <div
                                  key={key}
                                  className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                >
                                  <span className="text-slate-600 shrink-0">{label}:</span>
                                  <span className="text-slate-800 text-right break-all">
                                    {display || '—'}
                                  </span>
                                </div>
                              );
                            })}
                        </>
                      )}
                    </>
                  )}
                </div>
                {/* View button - opens full details card */}
                {((infoPopupFeature.type === 'building' && buildingInfoDetails) ||
                  (infoPopupFeature.type === 'parcel' && parcelInfoDetails) ||
                  (String(infoPopupFeature.type) === 'open_land' && openLandInfoDetails)) && (
                  <div className="shrink-0 p-3 pt-0 border-t border-slate-100">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full gap-2"
                      onClick={() => setShowDetailsCard(true)}
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Spatial Point info popup — only in Info mode, after selection (list or map) */}
            {infoMode && specialFeatureModes.point && clickedSpatialPoint && (
              <div
                className="absolute z-30 w-72 max-w-[min(18rem,calc(100%-1rem))] rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden pointer-events-auto"
                style={
                  spatialPointPopupPx
                    ? {
                        left: spatialPointPopupPx.x,
                        top: spatialPointPopupPx.y,
                        transform: 'translate(-50%, 12px)',
                      }
                    : {
                        left: '50%',
                        top: '40%',
                        transform: 'translate(-50%, -50%)',
                      }
                }
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--brand-header)]">
                  <h3 className="font-semibold text-white text-sm truncate pr-2">{clickedSpatialPoint.fieldName}</h3>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleRequestDeleteSpatialPoint}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                      aria-label="Delete point"
                      disabled={spatialUpdateLoading}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {!editingSpatialPoint && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSpatialPoint({
                            latitude: clickedSpatialPoint.latitude ?? '',
                            longitude: clickedSpatialPoint.longitude ?? '',
                            remarks: clickedSpatialPoint.remarks ?? '',
                          })
                        }
                        className="px-2 py-1 rounded hover:bg-white/20 text-white text-[11px] transition-colors"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setClickedSpatialPoint(null);
                        setEditingSpatialPoint(null);
                        setSpatialUpdateError(null);
                        setOpenSpatialFeaturePanel((curr) => (curr === 'point' ? null : curr));
                      }}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                      aria-label={A11Y.CLOSE}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.ID}</span>
                    <span className="text-slate-800">{clickedSpatialPoint.id}</span>
                  </div>
                  {clickedSpatialPoint.description && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.DESCRIPTION}</span>
                      <span className="text-slate-800 text-right">{clickedSpatialPoint.description}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.LATITUDE}</span>
                    {editingSpatialPoint ? (
                      <Input
                        value={editingSpatialPoint.latitude ?? ''}
                        onChange={(e) =>
                          setEditingSpatialPoint((prev) => ({ ...(prev ?? {}), latitude: e.target.value }))
                        }
                        className="h-7 text-xs font-mono text-right"
                        placeholder="Enter latitude"
                      />
                    ) : (
                      <span className="text-slate-800 font-mono">{clickedSpatialPoint.latitude}</span>
                    )}
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.LONGITUDE}</span>
                    {editingSpatialPoint ? (
                      <Input
                        value={editingSpatialPoint.longitude ?? ''}
                        onChange={(e) =>
                          setEditingSpatialPoint((prev) => ({ ...(prev ?? {}), longitude: e.target.value }))
                        }
                        className="h-7 text-xs font-mono text-right"
                        placeholder="Enter longitude"
                      />
                    ) : (
                      <span className="text-slate-800 font-mono">{clickedSpatialPoint.longitude}</span>
                    )}
                  </div>
                  {(clickedSpatialPoint.remarks || editingSpatialPoint) && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.REMARKS}</span>
                      {editingSpatialPoint ? (
                        <Input
                          value={editingSpatialPoint.remarks ?? ''}
                          onChange={(e) =>
                            setEditingSpatialPoint((prev) => ({ ...(prev ?? {}), remarks: e.target.value }))
                          }
                          className="h-7 text-xs text-right"
                          placeholder="Enter remarks"
                        />
                      ) : (
                        <span className="text-slate-800 text-right">{clickedSpatialPoint.remarks}</span>
                      )}
                    </div>
                  )}
                  {spatialUpdateError && (
                    <div className="text-[11px] text-red-600">{spatialUpdateError}</div>
                  )}
                  {clickedSpatialPoint.photoUrl && (
                    <div className="pt-1">
                      <button
                        type="button"
                        className="w-full px-3 py-1.5 text-xs rounded border border-blue-500 text-blue-600 hover:bg-blue-50 transition-colors"
                        onClick={() => openPhotoPreview(clickedSpatialPoint.photoUrl!)}
                      >
                        Preview Photo
                      </button>
                    </div>
                  )}
                  {isSpatialPointDetailsLoading && (
                    <div className="text-[11px] text-slate-500 pt-1">{SPATIAL_PANEL.REFRESHING_POINT}</div>
                  )}
                  {editingSpatialPoint && (
                    <div className="pt-2 flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSpatialPoint(null);
                          setSpatialUpdateError(null);
                        }}
                        disabled={spatialUpdateLoading}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleUpdateSpatialPoint()}
                        disabled={spatialUpdateLoading}
                      >
                        {spatialUpdateLoading ? 'Updating...' : 'Update'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Spatial Line info popup — only in Info mode */}
            {infoMode && specialFeatureModes.line && clickedSpatialLine && (
              <div
                className="absolute z-30 w-72 max-w-[min(18rem,calc(100%-1rem))] rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden pointer-events-auto"
                style={
                  spatialLinePopupPx
                    ? {
                        left: spatialLinePopupPx.x,
                        top: spatialLinePopupPx.y,
                        transform: 'translate(-50%, 12px)',
                      }
                    : {
                        left: '50%',
                        top: '40%',
                        transform: 'translate(-50%, -50%)',
                      }
                }
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--brand-header)]">
                  <h3 className="font-semibold text-white text-sm truncate pr-2">{clickedSpatialLine.fieldName}</h3>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleRequestDeleteSpatialLine}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                      aria-label="Delete line"
                      disabled={spatialUpdateLoading}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {!editingSpatialLine && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSpatialLine({
                            fieldName: clickedSpatialLine.fieldName ?? '',
                            description: clickedSpatialLine.description ?? '',
                            remarks: clickedSpatialLine.remarks ?? '',
                          })
                        }
                        className="px-2 py-1 rounded hover:bg-white/20 text-white text-[11px] transition-colors"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setClickedSpatialLine(null);
                        setSpatialLineAnchorLatLng(null);
                        setEditingSpatialLine(null);
                        setSpatialUpdateError(null);
                        setOpenSpatialFeaturePanel((curr) => (curr === 'line' ? null : curr));
                      }}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors shrink-0"
                      aria-label={A11Y.CLOSE}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.ID}</span>
                    <span className="text-slate-800">{clickedSpatialLine.id}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">Field Name</span>
                    {editingSpatialLine ? (
                      <Input
                        value={editingSpatialLine.fieldName ?? ''}
                        onChange={(e) =>
                          setEditingSpatialLine((prev) => ({ ...(prev ?? {}), fieldName: e.target.value }))
                        }
                        className="h-7 text-xs text-right"
                        placeholder="Enter field name"
                      />
                    ) : (
                      <span className="text-slate-800 text-right">{clickedSpatialLine.fieldName || '—'}</span>
                    )}
                  </div>
                  {(clickedSpatialLine.description || editingSpatialLine) && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.DESCRIPTION}</span>
                      {editingSpatialLine ? (
                        <Input
                          value={editingSpatialLine.description ?? ''}
                          onChange={(e) =>
                            setEditingSpatialLine((prev) => ({ ...(prev ?? {}), description: e.target.value }))
                          }
                          className="h-7 text-xs text-right"
                          placeholder="Enter description"
                        />
                      ) : (
                        <span className="text-slate-800 text-right">{clickedSpatialLine.description}</span>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.COORDINATES}</span>
                    <span className="text-slate-800 text-right">
                      {parseSpatialCoordinates(clickedSpatialLine.coordinates).length >= 2 ? SPATIAL_PANEL.AVAILABLE : SPATIAL_PANEL.NOT_AVAILABLE}
                    </span>
                  </div>
                  {(clickedSpatialLine.remarks || editingSpatialLine) && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.REMARKS}</span>
                      {editingSpatialLine ? (
                        <Input
                          value={editingSpatialLine.remarks ?? ''}
                          onChange={(e) =>
                            setEditingSpatialLine((prev) => ({ ...(prev ?? {}), remarks: e.target.value }))
                          }
                          className="h-7 text-xs text-right"
                          placeholder="Enter remarks"
                        />
                      ) : (
                        <span className="text-slate-800 text-right">{clickedSpatialLine.remarks}</span>
                      )}
                    </div>
                  )}
                  {spatialUpdateError && (
                    <div className="text-[11px] text-red-600">{spatialUpdateError}</div>
                  )}
                  {isSpatialLineDetailsLoading && (
                    <div className="text-[11px] text-slate-500 pt-1">{SPATIAL_PANEL.REFRESHING_LINE}</div>
                  )}
                  {editingSpatialLine && (
                    <div className="pt-2 flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSpatialLine(null);
                          setSpatialUpdateError(null);
                        }}
                        disabled={spatialUpdateLoading}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleUpdateSpatialLine()}
                        disabled={spatialUpdateLoading}
                      >
                        {spatialUpdateLoading ? 'Updating...' : 'Update'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Spatial Polygon info popup — anchored to click point or polygon centroid */}
            {infoMode && specialFeatureModes.polygon && clickedSpatialPolygon && (
              <div
                className="absolute z-30 w-72 max-w-[min(18rem,calc(100%-1rem))] rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden pointer-events-auto"
                style={
                  spatialPolygonPopupPx
                    ? {
                        left: spatialPolygonPopupPx.x,
                        top: spatialPolygonPopupPx.y,
                        transform: 'translate(-50%, 12px)',
                      }
                    : {
                        left: '50%',
                        top: '40%',
                        transform: 'translate(-50%, -50%)',
                      }
                }
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--brand-header)]">
                  <h3 className="font-semibold text-white text-sm truncate pr-2">{clickedSpatialPolygon.fieldName}</h3>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleRequestDeleteSpatialPolygon}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                      aria-label="Delete polygon"
                      disabled={spatialUpdateLoading}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {!editingSpatialPolygon && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSpatialPolygon({
                            fieldName: clickedSpatialPolygon.fieldName ?? '',
                            description: clickedSpatialPolygon.description ?? '',
                            remarks: clickedSpatialPolygon.remarks ?? '',
                            latitude: clickedSpatialPolygon.latitude ?? '',
                            longitude: clickedSpatialPolygon.longitude ?? '',
                          })
                        }
                        className="px-2 py-1 rounded hover:bg-white/20 text-white text-[11px] transition-colors"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setClickedSpatialPolygon(null);
                        setSpatialPolygonAnchorLatLng(null);
                        setEditingSpatialPolygon(null);
                        setSpatialUpdateError(null);
                        setOpenSpatialFeaturePanel((curr) => (curr === 'polygon' ? null : curr));
                      }}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors shrink-0"
                      aria-label={A11Y.CLOSE}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.ID}</span>
                    <span className="text-slate-800">{clickedSpatialPolygon.id}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">Field Name</span>
                    {editingSpatialPolygon ? (
                      <Input
                        value={editingSpatialPolygon.fieldName ?? ''}
                        onChange={(e) =>
                          setEditingSpatialPolygon((prev) => ({ ...(prev ?? {}), fieldName: e.target.value }))
                        }
                        className="h-7 text-xs text-right"
                        placeholder="Enter field name"
                      />
                    ) : (
                      <span className="text-slate-800 text-right">{clickedSpatialPolygon.fieldName || '—'}</span>
                    )}
                  </div>
                  {(clickedSpatialPolygon.description || editingSpatialPolygon) && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.DESCRIPTION}</span>
                      {editingSpatialPolygon ? (
                        <Input
                          value={editingSpatialPolygon.description ?? ''}
                          onChange={(e) =>
                            setEditingSpatialPolygon((prev) => ({ ...(prev ?? {}), description: e.target.value }))
                          }
                          className="h-7 text-xs text-right"
                          placeholder="Enter description"
                        />
                      ) : (
                        <span className="text-slate-800 text-right">{clickedSpatialPolygon.description}</span>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.LATITUDE}</span>
                    {editingSpatialPolygon ? (
                      <Input
                        value={editingSpatialPolygon.latitude ?? ''}
                        onChange={(e) =>
                          setEditingSpatialPolygon((prev) => ({ ...(prev ?? {}), latitude: e.target.value }))
                        }
                        className="h-7 text-xs font-mono text-right"
                        placeholder="Enter latitude"
                      />
                    ) : (
                      <span className="text-slate-800 font-mono">{clickedSpatialPolygon.latitude || '—'}</span>
                    )}
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.LONGITUDE}</span>
                    {editingSpatialPolygon ? (
                      <Input
                        value={editingSpatialPolygon.longitude ?? ''}
                        onChange={(e) =>
                          setEditingSpatialPolygon((prev) => ({ ...(prev ?? {}), longitude: e.target.value }))
                        }
                        className="h-7 text-xs font-mono text-right"
                        placeholder="Enter longitude"
                      />
                    ) : (
                      <span className="text-slate-800 font-mono">{clickedSpatialPolygon.longitude || '—'}</span>
                    )}
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.GEOMETRY}</span>
                    <span className="text-slate-800 text-right">
                      {getSpatialPolygonLatLngGeometry(clickedSpatialPolygon).length >= 3 ? SPATIAL_PANEL.POLYGON : SPATIAL_PANEL.NOT_AVAILABLE}
                    </span>
                  </div>
                  {(clickedSpatialPolygon.remarks || editingSpatialPolygon) && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-100">
                      <span className="text-slate-500 shrink-0">{SPATIAL_PANEL.REMARKS}</span>
                      {editingSpatialPolygon ? (
                        <Input
                          value={editingSpatialPolygon.remarks ?? ''}
                          onChange={(e) =>
                            setEditingSpatialPolygon((prev) => ({ ...(prev ?? {}), remarks: e.target.value }))
                          }
                          className="h-7 text-xs text-right"
                          placeholder="Enter remarks"
                        />
                      ) : (
                        <span className="text-slate-800 text-right">{clickedSpatialPolygon.remarks}</span>
                      )}
                    </div>
                  )}
                  {spatialUpdateError && (
                    <div className="text-[11px] text-red-600">{spatialUpdateError}</div>
                  )}
                  {isSpatialPolygonDetailsLoading && (
                    <div className="text-[11px] text-slate-500 pt-1">{SPATIAL_PANEL.REFRESHING_POLYGON}</div>
                  )}
                  {editingSpatialPolygon && (
                    <div className="pt-2 flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSpatialPolygon(null);
                          setSpatialUpdateError(null);
                        }}
                        disabled={spatialUpdateLoading}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleUpdateSpatialPolygon()}
                        disabled={spatialUpdateLoading}
                      >
                        {spatialUpdateLoading ? 'Updating...' : 'Update'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Property Details card (full details modal when View is clicked) */}
            <Dialog open={showDetailsCard} onOpenChange={setShowDetailsCard}>
              <DialogContent className="w-[98vw] sm:max-w-[90vw] max-w-[90vw] max-h-[85vh] flex flex-col p-0 gap-0">
                <DialogHeader className="px-6 py-4 bg-[var(--brand-header)] text-white shrink-0 rounded-t-lg">
                  <DialogTitle className="text-white text-lg">{PROPERTY_DIALOG.TITLE}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto p-6 flex-1 min-h-0">
                  {detailsUpdateError && (
                    <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
                      {detailsUpdateError}
                    </div>
                  )}
                  {String(infoPopupFeature?.type) === 'open_land' && editingOpenLandDetails && (
                    <>
                      <h4 className="text-sm font-medium text-slate-700 mb-4">{PROPERTY_DIALOG.OPEN_LAND_INFO}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                        <div className="flex flex-col gap-0.5">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.OPEN_LAND_ID}</Label>
                          <Input
                            value={editingOpenLandDetails.openLandId || ''}
                            disabled
                            className="h-9 text-xs bg-white"
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.TYPE}</Label>
                          <Input
                            value={editingOpenLandDetails.type || ''}
                            className="h-9 text-xs bg-white"
                            onChange={(e) => setEditingOpenLandDetails(prev => prev ? { ...prev, type: e.target.value } : null)}
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.PLOT_NUMBER}</Label>
                          <Input
                            value={editingOpenLandDetails.plotNumber || ''}
                            className="h-9 text-xs bg-white"
                            onChange={(e) => setEditingOpenLandDetails(prev => prev ? { ...prev, plotNumber: e.target.value } : null)}
                          />
                        </div>
                        <div className="flex flex-col gap-0.5 sm:col-span-2 lg:col-span-3">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.DESCRIPTION}</Label>
                          <Input
                            value={editingOpenLandDetails.description || ''}
                            className="h-9 text-xs bg-white"
                            onChange={(e) => setEditingOpenLandDetails(prev => prev ? { ...prev, description: e.target.value } : null)}
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.LAT_LONG}</Label>
                          <Input
                            value={editingOpenLandDetails.latLong || ''}
                            className="h-9 text-xs bg-white"
                            onChange={(e) => setEditingOpenLandDetails(prev => prev ? { ...prev, latLong: e.target.value } : null)}
                          />
                        </div>
                        <div className="flex flex-col gap-0.5 sm:col-span-2 lg:col-span-2">
                          <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.REMARKS}</Label>
                          <Input
                            value={editingOpenLandDetails.remarks || ''}
                            className="h-9 text-xs bg-white"
                            onChange={(e) => setEditingOpenLandDetails(prev => prev ? { ...prev, remarks: e.target.value } : null)}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs text-slate-500">{PROPERTY_DIALOG.PHOTO}</span>
                          <div className="flex gap-2 items-center">
                            <Input
                              value={editingOpenLandDetails.photo || ''}
                              disabled
                              className="h-9 text-xs bg-white flex-1"
                              placeholder="—"
                            />
                            <input
                              type="file"
                              accept="image/*"
                              ref={openLandPhotoFileInputRef}
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0] ?? null;
                                if (!file) return;
                                setDetailsUpdateError(null);
                                setPendingOpenLandPhoto(file);
                                // Keep input value so user can re-select same file after Update if needed
                              }}
                            />
                            {editingOpenLandDetails.photo && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="text-xs"
                                onClick={() => openPhotoPreview(editingOpenLandDetails.photo)}
                              >
                                {PROPERTY_DIALOG.PREVIEW}
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              className="text-xs"
                              disabled={isDetailsUpdating || isOpenLandMediaUploading || !editingOpenLandDetails.openLandId}
                              onClick={() => openLandPhotoFileInputRef.current?.click()}
                            >
                              {pendingOpenLandPhoto ? PROPERTY_DIALOG.SELECTED : PROPERTY_DIALOG.UPLOAD}
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs text-slate-500">{PROPERTY_DIALOG.VIDEO}</span>
                          <div className="flex gap-2 items-center">
                            <Input
                              value={pendingOpenLandVideo ? pendingOpenLandVideo.name : (editingOpenLandDetails.video || '')}
                              disabled
                              className="h-9 text-xs bg-white flex-1"
                              placeholder="—"
                            />
                            <input
                              type="file"
                              accept="video/*"
                              ref={openLandVideoFileInputRef}
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0] ?? null;
                                e.target.value = '';
                                if (!file) return;
                                if (file.size > 5 * 1024 * 1024) {
                                  setOpenLandVideoSizeError(PROPERTY_DIALOG.VIDEO_SIZE_ERROR);
                                  return;
                                }
                                setOpenLandVideoSizeError(null);
                                setPendingOpenLandVideo(file);
                              }}
                            />
                            {editingOpenLandDetails.video && (
                              <Button type="button" size="sm" variant="outline" className="text-xs" onClick={() => openVideoPreview(editingOpenLandDetails.video)}>
                                {PROPERTY_DIALOG.PREVIEW}
                              </Button>
                            )}
                            <Button
                              type="button" size="sm" className="text-xs"
                              disabled={isDetailsUpdating || isOpenLandMediaUploading || !editingOpenLandDetails.openLandId}
                              onClick={() => openLandVideoFileInputRef.current?.click()}
                            >
                              {pendingOpenLandVideo ? PROPERTY_DIALOG.SELECTED : PROPERTY_DIALOG.UPLOAD}
                            </Button>
                          </div>
                          {openLandVideoSizeError && (
                            <span className="text-xs text-red-500 mt-0.5">{openLandVideoSizeError}</span>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {infoPopupFeature?.type === 'building' && editingBuildingDetails && (
                    <>
                      <h4 className="text-sm font-medium text-slate-700 mb-4">{PROPERTY_DIALOG.BUILDING_INFO}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                        {Object.entries(editingBuildingDetails)
                          .filter(([key]) => {
                            if (key.startsWith('_')) return false;
                            if (key === 'geometry' || key === 'coordinates') return false;
                            return true;
                          })
                          .map(([key, value]) => {
                            const label = getPropertyDetailsLabel(key);
                            const isReadOnly = READONLY_DETAIL_KEYS.has(key);
                            const displayValue =
                              value === null || value === undefined
                                ? ''
                                : typeof value === 'object'
                                  ? JSON.stringify(value)
                                  : String(value);

                            // Special case: Building Photo Id – show URL and an Upload button
                            if (key === 'photoId') {
                              return (
                                <div key={key} className="flex flex-col gap-0.5">
                                  <Label className="text-slate-500 text-xs">{label}</Label>
                                  <div className="flex gap-2">
                                    <Input
                                      value={pendingBuildingPhoto ? pendingBuildingPhoto.name : displayValue}
                                      disabled
                                      placeholder={getPropertyDetailsPlaceholder(key)}
                                      className="h-9 text-xs bg-white flex-1"
                                    />
                                    <input
                                      type="file"
                                      accept="image/*"
                                      ref={buildingPhotoFileInputRef}
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        e.target.value = '';
                                        if (!file) return;
                                        setBuildingPhotoSizeError(null);
                                        setPendingBuildingPhoto(file);
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="text-xs"
                                      disabled={isDetailsUpdating || isBuildingPhotoUploading || !editingBuildingDetails?.bldId}
                                      onClick={() => buildingPhotoFileInputRef.current?.click()}
                                    >
                                      {pendingBuildingPhoto ? 'Selected' : 'Upload'}
                                    </Button>
                                  </div>
                                  {buildingPhotoSizeError && (
                                    <span className="text-xs text-red-500 mt-0.5">{buildingPhotoSizeError}</span>
                                  )}
                                </div>
                              );
                            }

                            // Special case: Building Video – show filename + Upload button
                            if (key === 'video') {
                              return (
                                <div key={key} className="flex flex-col gap-0.5">
                                  <Label className="text-slate-500 text-xs">{label}</Label>
                                  <div className="flex gap-2">
                                    <Input
                                      value={pendingBuildingVideo ? pendingBuildingVideo.name : displayValue}
                                      disabled
                                      placeholder={PLACEHOLDERS.ENTER_VIDEO}
                                      className="h-9 text-xs bg-white flex-1"
                                    />
                                    <input
                                      type="file"
                                      accept="video/*"
                                      ref={buildingVideoFileInputRef}
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        e.target.value = '';
                                        if (!file) return;
                                        if (file.size > 5 * 1024 * 1024) {
                                          setBuildingVideoSizeError('Video must be 5 MB or less.');
                                          return;
                                        }
                                        setBuildingVideoSizeError(null);
                                        setPendingBuildingVideo(file);
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="text-xs"
                                      disabled={isDetailsUpdating || isBuildingVideoUploading || !editingBuildingDetails?.bldId}
                                      onClick={() => buildingVideoFileInputRef.current?.click()}
                                    >
                                      {pendingBuildingVideo ? 'Selected' : 'Upload'}
                                    </Button>
                                  </div>
                                  {buildingVideoSizeError && (
                                    <span className="text-xs text-red-500 mt-0.5">{buildingVideoSizeError}</span>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div key={key} className="flex flex-col gap-0.5">
                                <Label className="text-slate-500 text-xs">{label}</Label>
                                <Input
                                  value={displayValue}
                                  disabled={isReadOnly}
                                  placeholder={getPropertyDetailsPlaceholder(key)}
                                  className="h-9 text-xs bg-white"
                                  onChange={(e) =>
                                    setEditingBuildingDetails((prev) =>
                                      prev ? { ...prev, [key]: e.target.value } : null
                                    )
                                  }
                                />
                              </div>
                            );
                          })}
                      </div>

                      {/* Floor list (derived from building Total Floors) + Portion List */}
                      <div className="mt-6">
                        {(() => {
                          const rawTotalFloors =
                            (buildingInfoDetails as any)?.tflor ??
                            (editingBuildingDetails as any)?.tflor ??
                            (buildingInfoDetails as any)?.total_floors ??
                            0;
                          const totalFloors =
                            typeof rawTotalFloors === 'number'
                              ? rawTotalFloors
                              : Number(String(rawTotalFloors || '0'));
                          if (!Number.isFinite(totalFloors) || totalFloors < 0) return null;
                          const labels: string[] = ['G'];
                          for (let i = 1; i <= totalFloors; i += 1) {
                            labels.push(`G+${i}`);
                          }
                          return (
                            <>
                              <h4 className="text-sm font-medium text-slate-700 mb-2">{PROPERTY_DIALOG.FLOOR_LIST}</h4>
                              <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                                {labels.map((label) => (
                                  <button
                                    key={label}
                                    type="button"
                                    onClick={() => handleFloorClick(label)}
                                    className={`rounded-lg border px-3 py-2 text-xs font-medium shadow-sm transition-colors ${
                                      selectedFloorLabel === label
                                        ? 'border-blue-500 bg-blue-50 text-blue-800'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </>
                          );
                        })()}

                        {selectedFloorLabel && (
                          <>
                            {floorPortionsError && (
                              <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                {floorPortionsError}
                              </div>
                            )}
                            {floorPortionsLoading && (
                              <div className="text-sm text-slate-500">{PROPERTY_DIALOG.LOADING} {selectedFloorLabel}...</div>
                            )}
                            {!floorPortionsLoading && floorPortions.length === 0 && (
                              <div className="text-sm text-slate-500">{PROPERTY_DIALOG.NO_DATA}</div>
                            )}
                          </>
                        )}

                        {/* Portion Details (same page) */}
                        {selectedPortionId && (
                          <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <h4 className="text-sm font-medium text-slate-700 mb-2">
                                {PROPERTY_DIALOG.FLOOR_LIST}{selectedFloorLabel ? ` — ${selectedFloorLabel}` : ''}
                              </h4>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => {
                                  setSelectedPortionId(null);
                                  setPortionDetails(null);
                                  setEditingPortionDetails(null);
                                  setPortionDetailsError(null);
                                  setPortionDetailsLoading(false);
                                  setPortionDetailsUpdateError(null);
                                  setPortionDetailsUpdating(false);
                                  setPortionPhotoUploadingKey(null);
                                }}
                              >
                                {PROPERTY_DIALOG.CLOSE}
                              </Button>
                            </div>

                            {portionDetailsError && (
                              <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                {portionDetailsError}
                              </div>
                            )}
                            {portionDetailsUpdateError && (
                              <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                {portionDetailsUpdateError}
                              </div>
                            )}
                            {portionDetailsLoading ? (
                              <div className="text-sm text-slate-500">{PROPERTY_DIALOG.LOADING}</div>
                            ) : editingPortionDetails ? (
                              <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                                {Object.entries(editingPortionDetails)
                                  .filter(([key]) => {
                                    if (key.startsWith('_')) return false;
                                    // hide non-form keys
                                    if (key === 'geometry' || key === 'coordinates') return false;
                                    return true;
                                  })
                                  .map(([key, value]) => {
                                    const label = getPropertyDetailsLabel(key);
                                    const isReadOnly = PORTION_READONLY_KEYS.has(key) || key === 'pclId' || key === 'bldId';
                                    const displayValue =
                                      value === null || value === undefined
                                        ? ''
                                        : typeof value === 'object'
                                          ? JSON.stringify(value)
                                          : String(value);

                                    // Photo Id, Photo Id2, Photo Id3, Photo Id4: show value + upload button, hit portion upload API
                                    const isPhotoKey = key === 'photoId' || key === 'photoId2' || key === 'photoId3' || key === 'photoId4';
                                    const apiFieldMap: Record<string, keyof PortionUploadAttachmentsParams> = {
                                      photoId: 'propertyImage1',
                                      photoId2: 'propertyImage2',
                                      photoId3: 'surveyImage',
                                      photoId4: 'parkingPhoto',
                                    };
                                    if (isPhotoKey) {
                                      return (
                                        <div key={key} className="flex flex-col gap-0.5">
                                          <Label className="text-slate-500 text-xs">{label}</Label>
                                          <div className="flex gap-2 items-center">
                                            <Input
                                              value={pendingPortionPhotos[key] ? pendingPortionPhotos[key].name : displayValue}
                                              disabled
                                              placeholder={getPropertyDetailsPlaceholder(key)}
                                              className="h-9 text-xs bg-white flex-1"
                                            />
                                            <input
                                              type="file"
                                              accept="image/*"
                                              className="hidden"
                                              ref={(el) => { portionPhotoInputRefs.current[key] = el; }}
                                              onChange={(e) => {
                                                const f = e.target.files?.[0] ?? null;
                                                e.target.value = '';
                                                if (!f) return;
                                                setPendingPortionPhotos(prev => ({ ...prev, [key]: f }));
                                              }}
                                            />
                                            <Button
                                              type="button"
                                              size="sm"
                                              className="text-xs shrink-0"
                                              disabled={portionDetailsUpdating || !selectedPortionId}
                                              onClick={() => portionPhotoInputRefs.current[key]?.click()}
                                            >
                                              {pendingPortionPhotos[key] ? PROPERTY_DIALOG.SELECTED : PROPERTY_DIALOG.UPLOAD}
                                            </Button>
                                          </div>
                                        </div>
                                      );
                                    }

                                    // Video field: show filename when selected, Upload button
                                    if (key === 'video') {
                                      return (
                                        <div key={key} className="flex flex-col gap-0.5">
                                          <Label className="text-slate-500 text-xs">{label}</Label>
                                          <div className="flex gap-2 items-center">
                                            <Input
                                              value={pendingPortionVideo ? pendingPortionVideo.name : displayValue}
                                              disabled
                                              placeholder={PLACEHOLDERS.ENTER_VIDEO}
                                              className="h-9 text-xs bg-white flex-1"
                                            />
                                            <input
                                              type="file"
                                              accept="video/*"
                                              ref={portionVideoFileInputRef}
                                              className="hidden"
                                              onChange={(e) => {
                                                const file = e.target.files?.[0] ?? null;
                                                e.target.value = '';
                                                if (!file) return;
                                                if (file.size > 5 * 1024 * 1024) {
                                                  setPortionVideoSizeError('Video must be 5 MB or less.');
                                                  return;
                                                }
                                                setPortionVideoSizeError(null);
                                                setPendingPortionVideo(file);
                                              }}
                                            />
                                            <Button
                                              type="button"
                                              size="sm"
                                              className="text-xs shrink-0"
                                              disabled={portionDetailsUpdating || isPortionVideoUploading || !selectedPortionId}
                                              onClick={() => portionVideoFileInputRef.current?.click()}
                                            >
                                              {pendingPortionVideo ? 'Selected' : 'Upload'}
                                            </Button>
                                          </div>
                                          {portionVideoSizeError && (
                                            <span className="text-xs text-red-500 mt-0.5">{portionVideoSizeError}</span>
                                          )}
                                        </div>
                                      );
                                    }

                                    return (
                                      <div key={key} className="flex flex-col gap-0.5">
                                        <Label className="text-slate-500 text-xs">{label}</Label>
                                        <Input
                                          value={displayValue}
                                          disabled={isReadOnly}
                                          placeholder={getPropertyDetailsPlaceholder(key)}
                                          className="h-9 text-xs bg-white"
                                          onChange={(e) =>
                                            setEditingPortionDetails((prev) =>
                                              prev ? { ...prev, [key]: e.target.value } : null
                                            )
                                          }
                                        />
                                      </div>
                                    );
                                  })}
                              </div>
                              {/* Always show Video upload field for portions when video key not in API response */}
                              {!Object.keys(editingPortionDetails).includes('video') && (
                                <div className="flex flex-col gap-0.5 mt-3">
                                  <Label className="text-slate-500 text-xs">{PROPERTY_DIALOG.VIDEO}</Label>
                                  <div className="flex gap-2 items-center">
                                    <Input
                                      value={pendingPortionVideo ? pendingPortionVideo.name : ''}
                                      disabled
                                      placeholder={PLACEHOLDERS.ENTER_VIDEO}
                                      className="h-9 text-xs bg-white flex-1"
                                    />
                                    <input
                                      type="file"
                                      accept="video/*"
                                      ref={portionVideoFileInputRef}
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        e.target.value = '';
                                        if (!file) return;
                                        if (file.size > 5 * 1024 * 1024) {
                                          setPortionVideoSizeError('Video must be 5 MB or less.');
                                          return;
                                        }
                                        setPortionVideoSizeError(null);
                                        setPendingPortionVideo(file);
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="text-xs shrink-0"
                                      disabled={portionDetailsUpdating || isPortionVideoUploading || !selectedPortionId}
                                      onClick={() => portionVideoFileInputRef.current?.click()}
                                    >
                                      {pendingPortionVideo ? 'Selected' : 'Upload'}
                                    </Button>
                                  </div>
                                  {portionVideoSizeError && (
                                    <span className="text-xs text-red-500 mt-0.5">{portionVideoSizeError}</span>
                                  )}
                                </div>
                              )}
                              </>
                            ) : (
                              <div className="text-sm text-slate-500">{PROPERTY_DIALOG.NO_DATA}</div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                {infoPopupFeature?.type === 'parcel' && editingParcelDetails && (
                    <>
                      <h4 className="text-sm font-medium text-slate-700 mb-4">{PROPERTY_DIALOG.PARCEL_INFO}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                        {Object.entries(editingParcelDetails)
                          .filter(([key]) => {
                            if (key.startsWith('_')) return false;
                            if (key === 'geometry' || key === 'coordinates') return false;
                            return true;
                          })
                          .map(([key, value]) => {
                            const label = getPropertyDetailsLabel(key);
                            const isReadOnly = READONLY_DETAIL_KEYS.has(key);
                            const displayValue =
                              value === null || value === undefined
                                ? ''
                                : typeof value === 'object'
                                  ? JSON.stringify(value)
                                  : String(value);

                            // Special case: Parcel Photo Id – show URL and an Upload button
                            if (key === 'photoId') {
                              const hasUrl = !!displayValue;
                              return (
                                <div key={key} className="flex flex-col gap-0.5">
                                  <Label className="text-slate-500 text-xs">{label}</Label>
                                  <div className="flex gap-2">
                                    <Input
                                      value={displayValue}
                                      disabled
                                      placeholder={getPropertyDetailsPlaceholder(key)}
                                      className="h-9 text-xs bg-white flex-1"
                                    />
                                    <input
                                      type="file"
                                      accept="image/*"
                                      ref={parcelPhotoFileInputRef}
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file || !editingParcelDetails?.pclId) return;
                                        try {
                                          setIsParcelPhotoUploading(true);
                                          await uploadParcelAttachments(editingParcelDetails.pclId, file);
                                          const updated = await getParcelById(editingParcelDetails.pclId);
                                          setEditingParcelDetails(updated);
                                          setParcelInfoDetails(updated);
                                        } finally {
                                          setIsParcelPhotoUploading(false);
                                          if (parcelPhotoFileInputRef.current) {
                                            parcelPhotoFileInputRef.current.value = '';
                                          }
                                        }
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="text-xs"
                                      disabled={isParcelPhotoUploading || !editingParcelDetails?.pclId}
                                      onClick={() => parcelPhotoFileInputRef.current?.click()}
                                    >
                                      {isParcelPhotoUploading ? COMMON.LOADING : PROPERTY_DIALOG.UPLOAD}
                                    </Button>
                                  </div>
                                </div>
                              );
                            }

                            // Special case: Parcel Video – show URL + Preview + Upload button
                            if (key === 'video') {
                              const url = displayValue;
                              return (
                                <div key={key} className="flex flex-col gap-0.5">
                                  <Label className="text-slate-500 text-xs">{label}</Label>
                                  <div className="flex gap-2 items-center">
                                    <Input
                                      value={pendingParcelVideo ? pendingParcelVideo.name : url}
                                      disabled
                                      placeholder={getPropertyDetailsPlaceholder(key)}
                                      className="h-9 text-xs bg-white flex-1"
                                    />
                                    <input
                                      type="file"
                                      accept="video/*"
                                      ref={parcelVideoFileInputRef}
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        e.target.value = '';
                                        if (!file || !editingParcelDetails?.pclId) return;
                                        if (file.size > 5 * 1024 * 1024) {
                                          setParcelVideoSizeError(PROPERTY_DIALOG.VIDEO_SIZE_ERROR);
                                          return;
                                        }
                                        setParcelVideoSizeError(null);
                                        setPendingParcelVideo(file);
                                      }}
                                    />
                                    {url && (
                                      <Button type="button" size="sm" variant="outline" className="text-xs" onClick={() => openVideoPreview(url)}>
                                        {PROPERTY_DIALOG.PREVIEW}
                                      </Button>
                                    )}
                                    <Button
                                      type="button" size="sm" className="text-xs"
                                      disabled={isDetailsUpdating || isParcelVideoUploading || !editingParcelDetails?.pclId}
                                      onClick={() => parcelVideoFileInputRef.current?.click()}
                                    >
                                      {pendingParcelVideo ? PROPERTY_DIALOG.SELECTED : PROPERTY_DIALOG.UPLOAD}
                                    </Button>
                                  </div>
                                  {parcelVideoSizeError && (
                                    <span className="text-xs text-red-500 mt-0.5">{parcelVideoSizeError}</span>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div key={key} className="flex flex-col gap-0.5">
                                <Label className="text-slate-500 text-xs">{label}</Label>
                                <Input
                                  value={displayValue}
                                  disabled={isReadOnly}
                                  placeholder={getPropertyDetailsPlaceholder(key)}
                                  className="h-9 text-xs bg-white"
                                  onChange={(e) =>
                                    setEditingParcelDetails((prev) =>
                                      prev ? { ...prev, [key]: e.target.value } : null
                                    )
                                  }
                                />
                              </div>
                            );
                          })}
                      </div>
                    </>
                  )}
                </div>
                <DialogFooter className="shrink-0 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-lg flex items-center justify-between">
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isDetailsUpdating || isParcelDeleting || isBuildingDeleting || isOpenLandDeleting}
                    onClick={() => {
                      if (infoPopupFeature?.type === 'parcel') setParcelDeleteConfirmOpen(true);
                      else if (infoPopupFeature?.type === 'building') setBuildingDeleteConfirmOpen(true);
                      else if (String(infoPopupFeature?.type) === 'open_land') setOpenLandDeleteConfirmOpen(true);
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    {COMMON.DELETE}
                  </Button>
                  <Button
                    type="button"
                    disabled={isDetailsUpdating}
                    onClick={handlePropertyDetailsUpdate}
                  >
                    {isDetailsUpdating ? COMMON.UPDATING : COMMON.UPDATE}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <MapCanvas
              ref={mapCanvasRef}
              key={canvasKey}
              features={filteredFeatures}
              layers={layers}
              drawMode={drawMode}
              selectedFeature={selectedFeature}
              selectedFeatureId={selectedFeatureId ?? searchSelectedFeatureId}
              baseMap={baseMap}
              tileLayerUrl={baseMap === 'satellite' ? tileLayerUrl : null}
              tileLayerMaxZoom={tileLayerMaxZoom}
              onFeatureCreated={handleFeatureCreated}
              onFeatureClick={handleFeatureClick}
              onFeatureUpdate={handleFeatureUpdate}
              assignAreas={showAssignAreasOnMap ? assignAreas : []}
              onAreaAssignComplete={handleAreaAssignComplete}
              onAssignAreaClick={handleAssignAreaClick}
              onSpecialLineClick={(featureId, latLng) => {
                setSpatialLineAnchorLatLng(latLng);
                focusSpatialFeatureOnMap(featureId);
                const numId = getSpatialNumericId(featureId);
                const suffix = String(featureId).replace(/^special-line-/i, '');
                const fallback =
                  (numId !== null ? specialLineItems.find((l) => l.id === numId) : null) ??
                  specialLineItems.find((l) => String(l.id) === suffix);
                if (infoMode) {
                  if (fallback) {
                    void handleSpatialLineSelect(fallback.id, fallback);
                    return;
                  }
                  if (numId !== null) {
                    void handleSpatialLineSelect(numId, undefined);
                  }
                } else {
                  if (latLng && Number.isFinite(latLng[0]) && Number.isFinite(latLng[1])) {
                    mapCanvasRef.current?.flyToLatLng?.(latLng, 17);
                  } else if (fallback) {
                    flyMapToSpatialLine(fallback);
                  } else if (numId !== null) {
                    const item = specialLineItems.find((l) => l.id === numId);
                    if (item) flyMapToSpatialLine(item);
                  }
                  setClickedSpatialLine(null);
                  setEditingSpatialLine(null);
                  setSpatialUpdateError(null);
                }
              }}
              onSpecialPolygonClick={(featureId, latLng) => {
                setSpatialPolygonAnchorLatLng(latLng);
                const numId = getSpatialNumericId(featureId);
                const suffix = String(featureId).replace(/^special-polygon-/i, '');
                const fallback =
                  (numId !== null ? specialPolygonItems.find((p) => p.id === numId) : null) ??
                  specialPolygonItems.find((p) => String(p.id) === suffix);
                if (fallback) {
                  void handleSpatialPolygonSelect(fallback.id, fallback);
                  return;
                }
                if (numId !== null) {
                  void handleSpatialPolygonSelect(numId, undefined);
                }
              }}
              onSpecialPointClick={(featureId, latLng) => {
                focusSpatialFeatureOnMap(featureId);
                const fallback = uniqueSpecialPointItems.find((p) => String(p.id) === String(featureId).replace(/^.*?(\d+)$/, '$1'));
                const numId = getSpatialNumericId(featureId);
                if (infoMode) {
                  if (numId === null) {
                    setClickedSpatialPoint(fallback ?? null);
                    return;
                  }
                  const resolvedFallback = fallback ?? uniqueSpecialPointItems.find((p) => p.id === numId);
                  void handleSpatialPointSelect(numId, resolvedFallback);
                } else {
                  if (latLng && Number.isFinite(latLng[0]) && Number.isFinite(latLng[1])) {
                    mapCanvasRef.current?.flyToLatLng?.(latLng, 17);
                  } else if (fallback) {
                    flyMapToSpatialPoint(fallback);
                  }
                  setClickedSpatialPoint(null);
                  setEditingSpatialPoint(null);
                  setSpatialUpdateError(null);
                }
              }}
              onMapViewportChange={() => setMapViewportEpoch((n) => n + 1)}
              disableFeatureHighlight={
                // Suppress normal highlight only for assign-area view/delete and draw/edit tools.
                // When Info mode is ON, we still want highlight on click.
                showAssignAreasOnMap ||
                assignDeleteModeOn ||
                (drawMode !== null && !infoMode)
              }
            />

          </div>

          {/* Attribution - bottom right of map (Portblair style) */}
          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-2 text-[10px] text-slate-500 bg-white/80 px-2 py-1 rounded shadow">
            <span>© OpenStreetMap contributors</span>
          </div>
        </div>

        {/* Right Panel - Feature Details (only this panel scrolls) */}
        <FeaturePanel
          feature={selectedFeature}
          isOpen={isFeaturePanelOpen}
          onClose={() => {
            setIsFeaturePanelOpen(false);
            setSelectedFeature(null);
          }}
          onUpdate={handleFeatureUpdate}
          onDelete={handleFeatureDelete}
          onAddPortion={handleAddPortion}
          features={features}
          isEditModeActive={drawMode === 'edit'}
        />

        {/* View Assign Areas list (simple) */}
        <Dialog
          open={assignAreaListOpen}
          onOpenChange={(open) => {
            setAssignAreaListOpen(open);
            if (!open) {
              setShowAssignAreasOnMap(false);
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white -m-6 -mt-6 mb-4 px-6 py-4 rounded-t-lg">
                {MAP_DIALOGS.ASSIGN_AREAS}
              </DialogTitle>
            </DialogHeader>
            {assignAreas.length === 0 ? (
              <p className="text-sm text-slate-600 py-2">
                {MAP_DIALOGS.NO_ASSIGN_AREAS}
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-1 py-1">
                {assignAreas.map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => {
                      setAssignAreaResult({ areaId: area.id });
                      setAssignAreaListOpen(false);
                    }}
                    className="w-full text-left text-xs px-3 py-1.5 rounded border border-slate-200 flex items-center justify-between hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-800">{area.id}</span>
                    <span className="text-slate-500">
                      {area.latLngGeometry.length} {MAP_DIALOGS.POINTS}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                onClick={() => {
                  setAssignAreaListOpen(false);
                  setShowAssignAreasOnMap(false);
                }}
              >
                {MAP_DIALOGS.CLOSE}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Area Draw Confirm popup – after drawing assign border */}
        <Dialog open={assignConfirmOpen} onOpenChange={(open) => !open && handleAssignAreaConfirmReset()}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white -m-6 -mt-6 mb-4 px-6 py-4 rounded-t-lg">
                {MAP_DIALOGS.AREA_DRAW_CONFIRM}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-700 py-2">
              {MAP_DIALOGS.AREA_DRAW_CONFIRM_MSG}
            </p>
            {assignAreaError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {assignAreaError}
              </div>
            )}
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleAssignAreaConfirmReset}
                disabled={assignAreaSaving}
              >
                {MAP_DIALOGS.RESET}
              </Button>
              <Button
                type="button"
                onClick={handleAssignAreaConfirmYes}
                disabled={assignAreaSaving}
              >
                {assignAreaSaving ? MAP_DIALOGS.SAVING : MAP_DIALOGS.YES}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete assign area – confirm when delete mode is on and user clicks a drawn area */}
        <Dialog open={!!assignAreaToDelete} onOpenChange={(open) => !open && handleAssignDeleteConfirmClose()}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white -m-6 -mt-6 mb-4 px-6 py-4 rounded-t-lg">
                {MAP_DIALOGS.DELETE_ASSIGN_AREA}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-700 py-2">
              {MAP_DIALOGS.DELETE_ASSIGN_AREA_MSG} <strong>{assignAreaToDelete}</strong>?
            </p>
            {assignDeleteError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {assignDeleteError}
              </div>
            )}
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleAssignDeleteConfirmClose}
                disabled={assignDeleteSaving}
              >
                {MAP_DIALOGS.NO}
              </Button>
              <Button
                type="button"
                onClick={handleAssignDeleteConfirmYes}
                disabled={assignDeleteSaving}
              >
                {assignDeleteSaving ? MAP_DIALOGS.DELETING : MAP_DIALOGS.YES}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Area Assignment popup – after API success; Field Officer / Supervisor open user list */}
        <Dialog open={!!assignAreaResult} onOpenChange={(open) => !open && setAssignAreaResult(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white -m-6 -mt-6 mb-4 px-6 py-4 rounded-t-lg">
                {assignAreaResult ? `Area (${assignAreaResult.areaId}) ${MAP_DIALOGS.AREA_ASSIGNMENT_FOR}` : MAP_DIALOGS.AREA_ASSIGNMENT}
              </DialogTitle>
            </DialogHeader>
            <div className="flex gap-3 py-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => handleAssignRoleClick('FIELD_OFFICER')}
              >
                {MAP_DIALOGS.FIELD_OFFICER}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => handleAssignRoleClick('SUPERVISOR')}
              >
                {MAP_DIALOGS.SUPERVISOR}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Work assignment – user list by role (after clicking Field Officer or Supervisor) */}
        <Dialog open={assignUserListOpen} onOpenChange={(open) => !open && handleAssignUserListClose()}>
          <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
            <DialogHeader className="shrink-0">
              <DialogTitle className="bg-[var(--brand-header)] text-white -m-6 -mt-6 mb-4 px-6 py-4 rounded-t-lg flex items-center justify-between gap-2">
                <span>
                  {MAP_DIALOGS.WORK_ASSIGNMENT} {assignAreaResult?.areaId ?? 'area'}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-white hover:bg-white/20 h-8 w-8"
                    onClick={handleAssignUserListClose}
                    aria-label={A11Y.CLOSE}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </DialogTitle>
            </DialogHeader>
            <div className="px-1 pb-2">
              <Input
                type="text"
                placeholder={PLACEHOLDERS.SMART_SEARCH}
                value={assignUserSearch}
                onChange={(e) => setAssignUserSearch(e.target.value)}
                className="w-full h-9 text-sm border-slate-200"
              />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-lg">
              {usersForAssignLoading ? (
                <div className="p-6 text-center text-sm text-slate-500">{MAP_DIALOGS.LOADING_USERS}</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                  {usersForAssign
                    .filter((u) => {
                      const name = (u.fullName ?? u.name ?? '').toString().toLowerCase();
                      const phone = (u.contactNo ?? u.phone ?? '').toString();
                      const alias = (u.alias ?? u.userName ?? u.email ?? u.id ?? '').toString().toLowerCase();
                      const q = assignUserSearch.trim().toLowerCase();
                      if (!q) return true;
                      return name.includes(q) || phone.includes(q) || alias.includes(q);
                    })
                    .map((u) => {
                      const id = u.id ?? u.userId ?? '';
                      const name = u.fullName ?? u.name ?? '—';
                      const phone = u.contactNo ?? u.phone ?? '—';
                      const alias = u.alias ?? u.userName ?? u.email ?? String(id);
                      const isSelected = selectedAssignUserIds.some((x) => String(x) === String(id));
                      return (
                        <button
                          key={String(id)}
                          type="button"
                          onClick={() => handleToggleAssignUser(id)}
                          className={`text-left p-3 rounded-lg border transition-colors ${
                            isSelected ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="font-medium text-slate-800 text-sm">{name}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{phone}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{alias}</div>
                        </button>
                      );
                    })}
                </div>
              )}
              {!usersForAssignLoading && usersForAssign.length === 0 && (
                <div className="p-6 text-center text-sm text-slate-500">{MAP_DIALOGS.NO_USERS}</div>
              )}
            </div>
            {assignToUsersError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
                {assignToUsersError}
              </div>
            )}
            <DialogFooter className="shrink-0 pt-4 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={handleAssignUserListClose} disabled={assignToUsersSaving}>
                {MAP_DIALOGS.CLOSE}
              </Button>
              <Button type="button" onClick={handleSaveAndCloseAssignUsers} disabled={assignToUsersSaving}>
                {assignToUsersSaving ? MAP_DIALOGS.SAVING_DOTS : MAP_DIALOGS.SAVE_AND_CLOSE}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Photo preview dialog for parcel Photo Id */}
        <Dialog
          open={!!photoPreviewUrl}
          onOpenChange={(open) => {
            if (!open) {
              if (photoObjectUrlRef.current) {
                URL.revokeObjectURL(photoObjectUrlRef.current);
                photoObjectUrlRef.current = null;
              }
              setPhotoPreviewUrl(null);
              setPhotoPreviewError(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-lg w-full p-0">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white px-4 py-3 rounded-t-lg">
                {MAP_DIALOGS.IMAGE_PREVIEW}
              </DialogTitle>
            </DialogHeader>
            {photoPreviewLoading && !photoPreviewUrl && !photoPreviewError && (
              <div className="flex items-center justify-center px-4 pb-4">
                <span className="text-sm text-slate-600">{MAP_DIALOGS.LOADING_IMAGE}</span>
              </div>
            )}
            {photoPreviewUrl && (
              <div className="flex flex-col items-center justify-center max-h-[70vh] gap-3 px-4 pb-4">
                {!photoPreviewError ? (
                  <img
                    src={photoPreviewUrl}
                    alt={A11Y.PARCEL_PHOTO}
                    className="max-h-[60vh] max-w-full object-contain rounded-lg border border-slate-200"
                    onError={() =>
                      setPhotoPreviewError(
                        MAP_DIALOGS.UNABLE_TO_LOAD_IMAGE
                      )
                    }
                  />
                ) : (
                  <div className="text-sm text-red-600 text-center px-4">
                    {photoPreviewError}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Video preview dialog (Open land video) */}
        <Dialog
          open={!!videoPreviewUrl || videoPreviewLoading || !!videoPreviewError}
          onOpenChange={(open) => {
            if (!open) {
              if (videoObjectUrlRef.current) {
                URL.revokeObjectURL(videoObjectUrlRef.current);
                videoObjectUrlRef.current = null;
              }
              setVideoPreviewUrl(null);
              setVideoPreviewError(null);
              setVideoPreviewLoading(false);
            }
          }}
        >
          <DialogContent className="sm:max-w-xl w-full p-0">
            <DialogHeader>
              <DialogTitle className="bg-[var(--brand-header)] text-white px-4 py-3 rounded-t-lg">
                {MAP_DIALOGS.VIDEO_PREVIEW}
              </DialogTitle>
            </DialogHeader>
            {videoPreviewLoading && !videoPreviewUrl && !videoPreviewError && (
              <div className="flex items-center justify-center px-4 pb-4">
                <span className="text-sm text-slate-600">{MAP_DIALOGS.LOADING_VIDEO}</span>
              </div>
            )}
            {videoPreviewError && (
              <div className="text-sm text-red-600 text-center px-4 pb-4">
                {videoPreviewError}
              </div>
            )}
            {videoPreviewUrl && !videoPreviewError && (
              <div className="flex flex-col items-center justify-center max-h-[70vh] gap-3 px-4 pb-4">
                <video
                  src={videoPreviewUrl}
                  controls
                  className="w-full max-h-[60vh] rounded-lg border border-slate-200 bg-black"
                />
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

