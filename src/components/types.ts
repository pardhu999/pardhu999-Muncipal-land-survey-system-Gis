export type DrawMode = 'parcel' | 'building' | 'area_assign' | 'edit' | 'select' | null;
export type CoordinateSystem = 'pixel' | 'wgs84';
export type LatLngTuple = [number, number];

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  type: 'polygon' | 'data';
  color: string;
}

export interface Point {
  x: number;
  y: number;
}

export type FeatureStatus = 'draft' | 'pending_qaqc' | 'approved' | 'rejected';

export interface Feature {
  id: string;
  type:
    | 'parcel'
    | 'building'
    | 'portion'
    | 'ward_boundary'
    | 'road'
    | 'sector'
    | 'open_land'
    | 'special_point'
    | 'special_line'
    | 'special_polygon';
  geometry?: Point[];
  latLngGeometry?: LatLngTuple[];
  properties: any;
  parentId?: string;
  area?: number;
  status: FeatureStatus;
  qaqc_remarks?: string;
  qaqc_approved_by?: string;
  qaqc_approved_at?: string;
  coordinateSystem?: CoordinateSystem;
}

export interface ParcelProperties {
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
  parcel_row_id: string;
  parcel_type: string;
  parcel_id: string;
  plot_area: number;
  circle: string;
  colony: string;
  zone: string;
  ward: string;
  docket_no: string;
  send_to_qaqc: boolean;
  plot_picture?: string;
}

export interface BuildingProperties {
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
  building_row_id: string;
  building_id: string;
  building_type: string;
  building_house_number: string;
  road_width: string;
  building_name: string;
  building_area: number;
  plot_picture?: string;
  building_permission_certificate?: string;
  building_permission_number: string;
  building_permit_photo?: string;
  number_of_properties: number;
  no_of_floors_excluding_ground_cellar: number;
  no_of_cellars: number;
  lift: boolean;
  count_of_lift: number;
  is_parking_area: boolean;
  parking_area: number;
  parking_area_description: string;
  fire_safety: boolean;
  facilities_of_fire_safety: string;
  rain_water_harvesting: boolean;
  sewerage_connection: boolean;
  solar_panel: boolean;
  building_permission_date: string;
  solar_panel_area: number;
  plantation_area: number;
  number_of_pits: number;
  property_status: string;
  no_of_form_collected: number;
  total_floor_collected: number;
  send_to_qaqc: boolean;
}

export interface PortionProperties {
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
  assessment_form_row_id: string;
  floor_number: string;
  ptin: string;
  owner_name: string;
  door_no: string;
  locality_name: string;
  water_connection: boolean;
  no_of_water_connections: number;
  can_number: string;
  water_connection_document_collect?: string;
  electricity_connection: boolean;
  electricity_connection_category: string;
  no_of_electricity_connections: number;
  usn: string;
  sc_number: string;
  electricity_connection_document_collect?: string;
  category: string;
  residential_floor_number: string;
  water_connection_bill?: string;
  electric_bill?: string;
  residential_type: string;
  residential_area_sq_ft: number;
  non_residential_area_sq_ft: number;
  total_buildup_area_sq_ft: number;
  total_residential_plinth_area_sq_ft: number;
  total_non_residential_plinth_area_sq_ft: number;
  residential_owner_mobile_number: string;
  residential_owner_email_id: string;
  non_residential_owner_mobile_number: string;
  non_residential_owner_email_id: string;
  non_residential_floor_number: string;
  non_residential_usage_of_building: string;
  non_residential_firm_shop_industry_name: string;
  non_residential_trade_owner_address: string;
  non_residential_trade_license_number: string;
  non_residential_rcc_rbc_area_sq_ft: number;
  non_residential_asbestos_area_sq_ft: number;
  non_residential_stone_slab_area_sq_ft: number;
  property_image_1?: string;
  property_image_2?: string;
  survey_image?: string;
  solar_panel_photo?: string;
  fire_safety_photo?: string;
  rain_water_harvestor_photo?: string;
  parking_photo?: string;
  surveyor_name: string;
  responded_name: string;
  responded_status: string;
  responded_remark: string;
  survey_start_date: string;
  survey_end_date: string;
  survey_status: string;
  send_to_qaqc: boolean;
}
