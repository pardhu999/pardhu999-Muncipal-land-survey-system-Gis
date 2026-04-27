/**
 * Centralized text strings for internationalization support
 * All user-facing text should be defined here for easy translation and consistency
 */

// Authentication & Login
export const AUTH = {
  TITLE: 'Municipal Land Survey System',
  SUBTITLE: 'Municipal GIS',
  WELCOME: 'Welcome',
  ENTER_CREDENTIALS: 'Enter your credentials to access the system.',
  EMAIL_OR_MOBILE: 'Email or Mobile Number',
  PASSWORD: 'Password',
  SIGN_IN: 'Sign in',
  SIGNING_IN: 'Signing in…',
  SHOW_PASSWORD: 'Show password',
  HIDE_PASSWORD: 'Hide password',
  OFFLINE_LOGIN_SUCCESS: 'Offline login successful',
  
  // Validation messages
  EMAIL_REQUIRED: 'Email or Mobile number is required',
  VALID_MOBILE: 'Enter a valid mobile number',
  VALID_EMAIL: 'Enter a valid email address',
  PASSWORD_REQUIRED: 'Password is required',
  LOGIN_FAILED: 'Unable to login. Please check your credentials and try again.',
} as const;

// Dashboard & Welcome Guide
export const DASHBOARD = {
  WELCOME_TITLE: 'Welcome to Municipal Land Survey System',
  DATA_COLLECTION_WORKFLOW: 'Data Collection Workflow',
  
  // Step 1 - Parcels
  STEP_1_TITLE: 'Step 1: Draw Parcels',
  STEP_1_DESC: 'Click "Draw Parcel" in the toolbar → Click on the map to add points → Double-click to finish',
  STEP_1_ID: 'Auto-generates ID: P00001, P00002, etc.',
  
  // Step 2 - Buildings
  STEP_2_TITLE: 'Step 2: Draw Buildings',
  STEP_2_DESC: 'Click "Draw Building" → Draw INSIDE a parcel → Double-click to finish',
  STEP_2_ID: 'Auto-generates ID: P00001-B01, P00001-B02, etc.',
  
  // Step 3 - Portions
  STEP_3_TITLE: 'Step 3: Add Portions (Property Units)',
  STEP_3_DESC: 'Select a building → Click "Add Portion" button in the right panel → Fill the form',
  STEP_3_WARNING: '⚠️ Portions are data-only (no drawing on map)',
  STEP_3_ID: 'Auto-generates ID: P00001-B01-PT01, P00001-B01-PT02, etc.',
  
  // Important Notes
  IMPORTANT_NOTES: 'Important Notes:',
  NOTE_AUTO_ID: 'All IDs are auto-generated following the hierarchy',
  NOTE_AUTO_AREA: 'Areas are auto-calculated when drawing polygons',
  NOTE_BUILDINGS_INSIDE: 'Buildings must be drawn inside parcels',
  NOTE_PORTIONS_NO_DRAW: 'Portions are added through the building form (no drawing required)',
  NOTE_EDIT_MODE: 'Edit Mode: Select a feature, click Edit (✏️), then drag vertices to reshape. Buildings must stay inside their parcel.',
  NOTE_HELP: 'Click the "?" icon in the toolbar anytime for help',
  
  GOT_IT: "Got it, Let's Start!",
} as const;

// Common UI Elements
export const COMMON = {
  SAVE: 'Save',
  SUBMIT: 'Submit',
  CANCEL: 'Cancel',
  DELETE: 'Delete',
  EDIT: 'Edit',
  CLOSE: 'Close',
  RESET: 'Reset',
  UPLOAD: 'Upload',
  EXPORT: 'Export',
  LOADING: 'Loading...',
  SAVING: 'Saving...',
  SUBMITTING: 'Submitting...',
  UPDATING: 'Updating...',
  DELETING: 'Deleting...',
  EXPORTING: 'Exporting...',
  SEARCH: 'Search',
  FILTER: 'Filter',
  REFRESH: 'Refresh',
  REQUIRED: '*',
  YES: 'Yes',
  NO: 'No',
  OK: 'OK',
  CONFIRM: 'Confirm',
  BACK: 'Back',
  NEXT: 'Next',
  PREVIOUS: 'Previous',
  SELECT: 'Select',
  NONE: 'None',
  ALL: 'All',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  COMPLETED: 'Completed',
  DRAFT: 'Draft',
  STATUS: 'Status',
  ACTIONS: 'Actions',
  DETAILS: 'Details',
  VIEW: 'View',
  ADD: 'Add',
  UPDATE: 'Update',
  REMOVE: 'Remove',
  CLEAR: 'Clear',
  APPLY: 'Apply',
  DOWNLOAD: 'Download',
  HIDE_PASSWORD: 'Hide Password',
  SHOW_PASSWORD_BTN: 'Show Password',
  SAVE_AND_CLOSE: 'Save & Close',
  UPDATE_AND_CLOSE: 'Update & Close',
  DELETING_CONFIRM: 'Deleting...',
} as const;

// Form Labels & Placeholders
export const FORM = {
  // Parcel Form
  PARCEL_ID: 'Parcel ID',
  PARCEL_ID_PLACEHOLDER: 'Parcel ID appears after submission',
  LOCALITY: 'Locality',
  WARD_ID: 'Ward ID',
  ZONE_NO: 'Zone No',
  LAND_TYPE: 'Land Type',
  TOTAL_PLOT_AREA: 'Total Plot Area',
  ROAD_NAME: 'Road Name',
  PIN_CODE: 'PIN Code',
  GOVERNMENT_TYPE: 'Government Type',
  DEPARTMENT_NAME: 'Department Name',
  LANDMARK: 'Landmark',
  LATITUDE: 'Latitude',
  LONGITUDE: 'Longitude',
  TIME_STAMP: 'Time Stamp',
  ADDITIONAL_FIELDS: 'Additional Fields',
  PROPERTY_USAGE: 'Property Usage',
  SURVEY_NUMBER: 'Survey Number',
  ELECTION_WARD_NO: 'Election Ward No',
  EXISTING_HOUSE_NUMBER: 'Existing House Number',
  NEW_HOUSE_NUMBER: 'New House Number',
  UNAUTHORISED: 'Unauthorised',
  OTHER_DEPARTMENT_NAME: 'Other Department Name',
  PLOT_PICTURE: 'Plot Picture',
  UPLOAD_PHOTO: 'Upload Photo',
  
  // Building Form
  BUILDING_ID: 'Building ID',
  BUILDING_ID_PLACEHOLDER: 'Auto-generated after submission',
  BUILDING_TYPE: 'Building Type',
  BUILDING_NAME: 'Building Name',
  BUILDING_NAME_PLACEHOLDER: 'Enter building name',
  TOTAL_ASSESSMENT_COUNT: 'Total Assessment Count',
  TOTAL_FLOORS: 'Total Floors',
  TOTAL_FLOORS_PLACEHOLDER: 'G for Ground, -1 for Basement, 1-99 for floors',
  BUILDING_HEIGHT: 'Building Height',
  BUILDING_AGE: 'Building Age',
  TOTAL_PLINTH_AREA: 'Total Plinth Area (m²)',
  TOTAL_RESIDENTIAL_AREA: 'Total Residential Area (m²)',
  TOTAL_NON_RESIDENTIAL_AREA: 'Total Non Residential Area (m²)',
  BUILDING_INFORMATION: 'Building Information',
  AREA_DETAILS: 'Area Details',
  
  // Building Types
  RESIDENTIAL: 'Residential',
  NON_RESIDENTIAL: 'Non-Residential',
  MIXED: 'MIXED',
  APARTMENT_GROUP_HOUSING: 'Apartment/Group Housing',
  RELIGIOUS: 'Religious',
  STATE_CENTRAL_GOVT: 'State or Central Govt property',
  UNDER_CONSTRUCTION: 'Under construction',
  
  // Building Age Options
  AGE_MORE_THAN_30: 'More than 30 years old',
  AGE_15_TO_30: '15-30 years old',
  AGE_5_TO_15: '5-15 years old',
  AGE_LESS_THAN_5: 'Less than 5 years old',
  
  // Portion Form
  PORTION_ID: 'Portion ID',
  ASSESSMENT_NO: 'Assessment No',
  ASSESSMENT_NO_PLACEHOLDER: 'Existing or NEW',
  OWNER_NAME: 'Owner Name',
  WATER_USAGE: 'Water Usage',
  WATER_CONNECTION_TYPE: 'Water Connection Type',
  WATER_CONNECTION_NUMBER: 'Water Connection Number',
  ELECTRIC_CONNECTION_NUMBER: 'Electric Connection Number',
  FLOOR_NO: 'Floor No',
  OCCUPANCY_STATUS: 'Occupancy Status',
  CONSTRUCTION_TYPE: 'Construction Type',
  FLOOR_USAGE: 'Floor Usage',
  FLOOR_DETAILS: 'Floor Details',
  FLOOR_DETAILS_PLACEHOLDER: 'Required if NRESD or OTHERS',
  FLOOR_AREA: 'Floor Area (m²)',
  MOBILE_NUMBER: 'Mobile Number',
  EMAIL_ID: 'Email ID',
  GUARDIAN: 'Guardian',
  GENDER: 'Gender',
  AADHAAR_NO: 'Aadhaar No',
  TENANT_NAME: 'Tenant Name',
  TENANT_NAME_PLACEHOLDER: 'If rented',
  BUILDING_PERMISSION: 'Building Permission',
  REGISTRATION_DOCUMENT_NUMBER: 'Registration Document Number',
  REGISTRATION_PLINTH_AREA: 'Registration Plinth Area',
  OCCUPANCY_CERTIFICATE_NUMBER: 'Occupancy Certificate Number',
  PORTION_IMAGE_1: 'Portion Image 1',
  PORTION_IMAGE_2: 'Portion Image 2',
  
  // Water Usage Options
  WATER_RESIDENTIAL: 'Residential',
  WATER_COMMERCIAL: 'Commercial',
  WATER_INDUSTRIES: 'Industries',
  
  // Water Connection Types
  METERED: 'Metered',
  NON_METERED: 'Non-Metered',
  
  // Occupancy Status
  SELF: 'Self',
  RENTED: 'Rented',
  
  // Construction Types
  RCC_POSH: 'RCC Posh Building',
  RCC_ORDINARY: 'RCC Ordinary Building',
  MADRAS_TERRACED: 'Madras Terraced',
  JACK_ARCH: 'Jack Arch Roofed',
  STONE_SLABS: 'Stone Slabs',
  SLATES_ROOFED: 'Slates Roofed Buildings',
  MANGALORE_TILED: 'Mangalore Tiled Roofed',
  ASBESTOS_ROOFED: 'Asbestos Roofed',
  ZINC_GI_SHEETS: 'Zinc/ G.I Sheets',
  COUNTRY_TILED: 'Country Tiled Building',
  HUTS: 'Huts',
  OTHERS: 'Others',
  
  // Floor Usage
  RESD: 'RESD (Residential)',
  NRESD: 'NRESD (Non-Residential)',
  MIX: 'MIX (Mixed)',
  
  // Gender Options
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
  
  // Validation Messages
  REQUIRED_FIELD: 'This field is required',
  VALID_NUMBER: 'Please enter a valid number',
  VALID_EMAIL: 'Please enter a valid email address',
  VALID_MOBILE: 'Please enter a valid mobile number',
  PHOTO_REQUIRED: 'Photo is required',
} as const;

// Map & Drawing
export const MAP = {
  DRAW_PARCEL: 'Draw Parcel',
  DRAW_BUILDING: 'Draw Building',
  DRAW_POLYGON: 'Draw Polygon',
  EDIT_GEOMETRY: 'Edit Geometry',
  DELETE_FEATURE: 'Delete Feature',
  SELECT_FEATURE: 'Select Feature',
  ZOOM_IN: 'Zoom In',
  ZOOM_OUT: 'Zoom Out',
  LAYERS: 'Layers',
  MAP_LAYERS: 'Map Layers',
  BASE_MAP: 'Base Map',
  OPENSTREETMAP: 'OpenStreetMap',
  SATELLITE: 'Satellite',
  STREETS: 'Streets',
  OSM: 'OSM',
  HELP: 'Help',
  INFO: 'Info',
  WARD_NUMBERS: 'Ward Numbers',
  WARD_BOUNDARY: 'Ward boundary',
  PARCEL: 'Parcel',
  SECTOR: 'Sector',
  BUILDING: 'Building',
  ROAD: 'Road',
  OPEN_LAND: 'Open land',
  LOAD_WARDS: 'Load wards',
  LOADING_WARDS: 'Loading…',
  NO_WARDS_SELECTED: 'No wards selected',
  WARD_SELECTED: 'ward selected',
  WARDS_SELECTED: 'wards selected',
  SELECT_WARD: 'Select ward',
  NO_WARDS_AVAILABLE: 'No wards available',
  
  // Drawing Instructions
  DRAW_PARCEL_TOOLTIP: 'Draw Parcel Polygon',
  DRAW_PARCEL_HINT: 'Click to add points, double-click to finish',
  DRAW_BUILDING_TOOLTIP: 'Draw Building Polygon',
  DRAW_BUILDING_HINT: 'Draw inside a parcel',
  EDIT_TOOLTIP: 'Edit Geometry',
  EDIT_HINT: 'Buildings stay inside parcels',
  EDIT_LOCKED: 'Locked for QA/QC review',
  DELETE_TOOLTIP: 'Delete Feature',
  DRAW_ASSIGN_AREA_ON: 'Draw assign area (On)',
  DRAW_ASSIGN_AREA_OFF: 'Draw assign area (Off)',
  NOT_LOGGED_OUT_YET: 'Not logged out yet',
  
  // Help Content
  HOW_TO_USE: 'How to Use',
  DRAWING_FEATURES: 'Drawing Features:',
  DRAWING_HELP_1: 'Click "Draw Parcel" and click on map to create points',
  DRAWING_HELP_2: 'Double-click to complete the polygon',
  DRAWING_HELP_3: 'Draw buildings inside parcels only',
  ADDING_PORTIONS: 'Adding Portions:',
  PORTIONS_HELP: 'Portions cannot be drawn. Select a building, then click "Add Portion" button in the right panel.',
  EDITING_FEATURES: 'Editing Features:',
  EDITING_HELP_1: 'Select a feature, click Edit (✏️), drag vertices',
  EDITING_HELP_2: 'Buildings must stay inside their parent parcel',
  EDITING_HELP_3: 'Blue dashed line = parcel boundary constraint',
  EDITING_HELP_4: 'Red = constraint violation (edit prevented)',
  KEYBOARD_SHORTCUTS: 'Keyboard Shortcuts',
  CANCEL_DESELECT: 'Cancel / Deselect',
  PAN_MAP: 'Pan Map',
  
  // Info Mode
  INFO_ON: 'Info On',
  INFO_CLICK_HINT: 'Click a parcel or building for details',
} as const;

// Feature Panel
export const FEATURE_PANEL = {
  PARCEL_DETAILS: 'Parcel Details',
  BUILDING_DETAILS: 'Building Details',
  PORTION_DETAILS: 'Portion Details',
  NEW_PARCEL: 'New Parcel',
  UNNAMED_BUILDING: 'Unnamed Building',
  CLOSE_PANEL: 'Close Panel',
  CALCULATED_AREA: 'Calculated Area:',
  PROPERTY_UNITS: 'Property Units (Portions)',
  DATA_ONLY_RECORDS: 'Data-only records within this building',
  NO_PORTIONS_YET: 'No portions added yet. Click "Add Portion" button below to create property units.',
  MORE_PORTIONS: 'more portions',
  ADD_PORTION: 'Add Portion (Property Unit)',
  PORTIONS_ARE_UNITS: 'Portions are property units within this building',
  UNNAMED: 'Unnamed',
  FLOOR: 'Floor:',
  
  // Status Messages
  READ_ONLY_MODE: '🔒 Read-only mode - Form is locked',
  LOCKED_FOR_QAQC: 'This feature is locked for QA/QC review. Editing is disabled.',
  REJECTED_BY_QAQC: 'Rejected by QA/QC:',
  APPROVED_BY: 'Approved',
  AWAITING_QAQC: 'Awaiting QA/QC Review',
  LOCKED_UNTIL_REVIEW: 'This feature is locked and cannot be edited until review is complete.',
  APPROVED_CAN_EDIT: 'This approved feature can still be edited if needed',
  SAVE_CHANGES: 'Save Changes',
  SUBMIT_CHANGES: 'Submit Changes',
  
  // Delete Confirmation
  DELETE_CONFIRM: 'Are you sure you want to delete this',
  DELETE_FAILED: 'Failed to delete',
} as const;

// QA/QC
export const QAQC = {
  TITLE: 'QA/QC Review Queue',
  SUBTITLE: 'Review and approve submitted items',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  BOUNDARIES: 'Boundaries',
  NO_PENDING: 'No pending items.',
  NO_APPROVED: 'No approved items yet.',
  NO_REJECTED: 'No rejected items.',
  NO_SUBMISSIONS: 'No QA/QC submissions found.',
  SELECT_ITEM: 'Select an item from the left to review',
  FEATURE_DETAILS: 'Feature Details',
  REVIEW_COMMENTS: 'Review Comments',
  COMMENTS_REQUIRED: 'Comments (Required for rejection)',
  COMMENTS_PLACEHOLDER: 'Add your review comments here...',
  QAQC_REMARKS: 'QA/QC Remarks',
  APPROVE: 'Approve',
  REJECT: 'Reject',
  RETURN_TO_DRAFT: 'Return to Draft',
  EDIT_IN_MAP_VIEW: 'Edit in Map View',
  REJECTED_NEEDS_CORRECTION: 'This feature was rejected and needs corrections. Edit it in Map View or return it to draft status.',
  APPROVED_CAN_EDIT_HINT: '✓ This feature has been approved. If corrections are needed, you can edit it in Map View.',
  SUBMITTED_BY: 'Submitted by:',
  SUBMITTED_AT: 'Submitted at:',
  AREA: 'Area',
  PARCEL_TYPE: 'Parcel Type',
  COLONY: 'Colony',
  ZONE: 'Zone',
  WARD: 'Ward',
  BUILDING_NAME: 'Building Name',
  BUILDING_TYPE: 'Building Type',
  FLOORS: 'Floors',
  PROPERTIES: 'Properties',
  BOUNDARY_NAME: 'Boundary Name',
  IDENTIFIER: 'Identifier',
  VERTICES: 'Vertices',
  LAYER_TYPE: 'Layer Type',
  ZONE_MUNICIPAL_BOUNDARY: 'Zone / Municipal Boundary',
  LOADING_QUEUE: 'Loading QA/QC queue...',
  UNABLE_TO_LOAD: 'Unable to load QA/QC items',
  TRY_AGAIN: 'Try Again',
} as const;

// Data Table
export const DATA_TABLE = {
  TITLE: 'Data Tables',
  SEARCH_PLACEHOLDER: 'Search across all tables...',
  PARCELS: 'Parcels',
  BUILDINGS: 'Buildings',
  PORTIONS: 'Portions',
  NO_PARCELS: 'No parcels found',
  NO_BUILDINGS: 'No buildings found',
  NO_PORTIONS: 'No portions found',
  PARCEL_ID: 'Parcel ID',
  TYPE: 'Type',
  AREA_M2: 'Area (m²)',
  BUILDING_ID: 'Building ID',
  NAME: 'Name',
  PORTION_ID: 'Portion ID',
  OWNER: 'Owner',
  DOOR_NO: 'Door No.',
  CATEGORY: 'Category',
  AREA_SQFT: 'Area (sq.ft)',
  
  // Status
  DRAFT: 'Draft',
  IN_QAQC: 'In QA/QC',
  OCCUPIED: 'Occupied',
  VACANT: 'Vacant',
  SURVEY_IN_PROGRESS: 'Survey In Progress',
  UNKNOWN: 'Unknown',
  N_A: 'N/A',
} as const;

// User Management
export const USER = {
  TITLE: 'User',
  USER_ENTRY: 'User Entry',
  USER_EDIT: 'User Edit',
  CHANGE_PASSWORD: 'Change Password',
  ACTIVE_STATUS: 'Active Status',
  SMART_SEARCH: 'Smart Search',
  SEARCH_PLACEHOLDER: 'Search by Username / Email / Name',
  FULL_NAME: 'Full Name',
  CONTACT_NO: 'Contact No.',
  ROLES: 'Roles',
  PASSWORD: 'Password',
  NEW_PASSWORD: 'New Password',
  CONFIRM_PASSWORD: 'Confirm Password',
  ROLE: 'Role',
  SAVE_AND_CLOSE: 'Save & Close',
  UPDATE_AND_CLOSE: 'Update & Close',
  NO_PERMISSION: 'You do not have permission to view users.',
  USER_CREATED: 'User created successfully',
  FAILED_TO_CREATE: 'Failed to create user.',
  FAILED_TO_UPDATE: 'Failed to update user.',
  FAILED_TO_CHANGE_PASSWORD: 'Failed to change password.',
  FAILED_TO_DELETE: 'Failed to delete user.',
  CONTACT_REQUIRED: 'Contact No is required',
  VALID_NUMBER_REQUIRED: 'Please enter a vaild number',
  
  // Roles
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  SUPERVISOR: 'SUPERVISOR',
  FIELD_OFFICER: 'FIELD_OFFICER',
} as const;

// Upload
export const UPLOAD = {
  PARCEL_TITLE: 'Parcel',
  BUILDING_TITLE: 'Building',
  PORTION_TITLE: 'Portion',
  CHOOSE_FILE: 'Choose File',
  UPLOADING: 'Uploading...',
  GEOJSON_ONLY: 'Only .geojson files are accepted.',
  CRS_REQUIREMENT: 'Please ensure your GeoJSON file uses a Coordinate Reference System (CRS) specified with an EPSG code (e.g. EPSG:3857, EPSG:4326). Avoid using generic terms like \'WGS 84\'.',
  POLYGON_ONLY: 'Only polygon geometry types are permitted.',
  PARCEL_PROPERTIES: 'Your GeoJSON file can include the following properties: ZONE, CIRCLE, WARD, COLONY and DOCKET NO.',
  BUILDING_PROPERTIES: 'Your GeoJSON file can include properties relevant to buildings (e.g. parent parcel reference, building ID).',
  PORTION_PROPERTIES: 'Your GeoJSON file should represent individual portions/units with references to parent building/parcel where applicable.',
  UPLOAD_SUCCESS: 'uploaded successfully.',
  UPLOAD_FAILED: 'Failed to upload',
  UPLOADING_PARCEL: 'Uploading parcel GeoJSON...',
  UPLOADING_BUILDING: 'Uploading building GeoJSON...',
  UPLOADING_PORTION: 'Uploading portion GeoJSON...',
} as const;

// Error Messages
export const ERRORS = {
  SOMETHING_WRONG: 'Something went wrong. Please try again later.',
  NO_DATA: 'No data available.',
  FAILED_TO_LOAD: 'Failed to load data.',
  FAILED_TO_SAVE: 'Failed to save.',
  FAILED_TO_DELETE: 'Failed to delete.',
  FAILED_TO_SUBMIT: 'Failed to submit.',
  INVALID_INPUT: 'Invalid input.',
  NETWORK_ERROR: 'Network error. Please check your connection.',
  PERMISSION_DENIED: 'You do not have permission to perform this action.',
  REJECTION_COMMENTS_REQUIRED: 'Please provide rejection comments',
  SELECT_WARD_BEFORE_LOAD: 'Please select at least one ward before clicking "Load wards".',
  INVALID_PARCEL_ID: 'Invalid parcel ID.',
  INVALID_BUILDING_ID: 'Invalid building ID.',
  INVALID_PORTION_ID: 'Invalid portion ID.',
  BUILDING_MUST_BE_INSIDE_PARCEL: 'Please draw the building completely inside an existing parcel before creating it.',
  UNABLE_TO_LOCATE: 'Unable to locate. Try a different name.',
  FAILED_TO_LOAD_DASHBOARD: 'Failed to load dashboard',
  FAILED_TO_LOAD_USERS: 'Failed to load users.',
  UNABLE_TO_LOAD_USER_LOGS: 'Unable to load user login logs.',
  FAILED_TO_DELETE_BUILDING: 'Failed to delete building.',
  FAILED_TO_DELETE_PARCEL: 'Failed to delete parcel.',
  FAILED_TO_UPDATE_STATUS: 'Failed to update status.',
} as const;

// Success Messages
export const SUCCESS = {
  SAVED: 'Saved successfully',
  DELETED: 'Deleted successfully',
  SUBMITTED: 'Submitted successfully',
  UPDATED: 'Updated successfully',
  UPLOADED: 'Uploaded successfully',
  APPROVED: 'Approved successfully',
  REJECTED: 'Rejected successfully',
  LOGGED_OUT: 'You have been logged out successfully.',
  LOGGED_OUT_LOCALLY: 'You have been logged out locally. Please try again if needed.',
} as const;


// GIS Map Module
export const GIS_MAP = {
  TITLE: 'GIS Map Module',
  GO_BACK: 'Go back',
  NO_PERMISSION: 'You do not have permission to view the GIS map.',
  TIFF_TILES: 'TIFF Tiles',
  UNABLE_TO_LOAD_WARDS: 'Unable to load wards.',
  UNABLE_TO_LOAD_JOBS: 'Unable to load jobs.',
  LOADING_WARDS: 'Loading wards…',
  NO_MATCHING_BOUNDARIES: 'No matching boundaries',
  BOUNDARY: 'Boundary',
  APPROX_AREA_COVERAGE: 'Approx. area coverage',
  UNABLE_TO_LOAD_WARD_DATA: 'Unable to load ward data. Please retry.',
} as const;

// Assign Area
export const ASSIGN_AREA = {
  VIEW_ASSIGN_AREAS: 'View assign areas',
  DRAW_ASSIGN_AREA: 'Draw assign area',
  DELETE_ASSIGN_AREA: 'Delete assign area',
  AREA_ASSIGN: 'Area Assign',
  ON: '(On)',
  OFF: '(Off)',
} as const;

// Special Features
export const SPECIAL_FEATURES = {
  SPATIAL_FEATURE: 'Spatial Feature',
  POINT: 'Point',
  LINE: 'Line',
  POLYGON: 'Polygon',
  UNABLE_TO_LOAD: 'Unable to load special features.',
  UNABLE_TO_LOAD_POINT: 'Unable to load point details.',
  UNABLE_TO_LOAD_LINE: 'Unable to load line details.',
  UNABLE_TO_LOAD_POLYGON: 'Unable to load polygon details.',
} as const;

// Portion Dialog
export const PORTION_DIALOG = {
  ADD_PORTION: 'Add Portion',
  EDIT_PORTION: 'Edit Portion',
  BUILDING: 'Building:',
  SAVE_PORTION: 'Save Portion',
  UPDATE_PORTION: 'Update Portion',
  UPLOAD_IMAGES_AND_CLOSE: 'Upload Images & Close',
  FAILED_TO_SAVE: 'Failed to save portion.',
} as const;

// Layer Panel
export const LAYER_PANEL = {
  LAYERS: 'Layers',
  SEARCH_FEATURES: 'Search features...',
  NO_FEATURES: 'No features',
  LEGEND: 'Legend',
  PARCELS_DRAW: 'Parcels (Draw)',
  BUILDINGS_DRAW: 'Buildings (Draw)',
  PORTIONS_DATA_ONLY: 'Portions (Data Only)',
  BOUNDARY_LAYERS: 'Boundary Layers',
  BOUNDARY_DESCRIPTION: 'Zone and municipal boundaries are listed separately so you can review and edit their coordinates.',
  NO_MATCHING_BOUNDARIES: 'No matching boundaries',
  DOOR: 'Door:',
  OWNER: 'Owner:',
  BOUNDARY_BADGE: 'Boundary',
  APPROX_AREA_COVERAGE: 'Approx. area coverage',
} as const;

// Basemap Switcher
export const BASEMAP = {
  OSM_TOOLTIP: 'OpenStreetMap streets (like Google Maps street view)',
  SATELLITE_TOOLTIP: 'Satellite (GeoServer WMS TIFF)',
} as const;

// Property Details (for Info Mode)
export const PROPERTY_DETAILS = {
  PROPERTY_DETAILS: 'Property Details',
  LOADING: 'Loading details...',
  UNABLE_TO_LOAD: 'Unable to load property details.',
  CLOSE: 'Close',
  PARCEL_DETAILS: 'Parcel Details',
  BUILDING_DETAILS: 'Building Details',
  OPEN_LAND_DETAILS: 'Open Land Details',
} as const;

// Notifications & Toasts
export const NOTIFICATIONS = {
  NO_USERS_TO_EXPORT: 'No users available to export logs',
  NO_LOGS_TO_EXPORT: 'No login logs available to export',
  LOGS_EXPORTED: 'User login logs exported worksheet-wise',
  FAILED_TO_EXPORT: 'Failed to export user login logs',
  NO_PARCEL_DATA: 'No parcel data to export.',
  NO_BUILDING_DATA: 'No building data to export.',
  NO_PTIN_DATA: 'No PTIN data to export.',
} as const;

// Confirmation Dialogs
export const CONFIRM = {
  DELETE_USER: 'Are you sure you want to delete this user?',
  DELETE_PARCEL: 'Are you sure you want to delete this parcel?',
  DELETE_BUILDING: 'Are you sure you want to delete this building?',
  DELETE_OPEN_LAND: 'Are you sure you want to delete this open land?',
  LOGOUT_USER: 'Are you sure you want to log out this user from their device?',
  CHANGE_STATUS: 'Are you sure you want to change the status?',
  DELETE_FEATURE: 'Are you sure you want to delete this',
  ACTION_CANNOT_BE_UNDONE: 'This action cannot be undone.',
  DELETE_OPEN_LAND_MSG: 'This will delete Open Land',
  DELETE_PARCEL_MSG: 'This will permanently delete Parcel',
  DELETE_BUILDING_MSG: 'This will permanently delete Building',
  DELETE_OPEN_LAND_TITLE: 'Delete open land?',
  DELETE_PARCEL_TITLE: 'Delete Parcel',
  DELETE_BUILDING_TITLE: 'Delete Building',
  UNABLE_TO_DELETE_PARCEL: 'Unable to delete parcel. Please try again.',
  UNABLE_TO_DELETE_BUILDING: 'Unable to delete building. Please try again.',
  UNABLE_TO_DELETE_OPEN_LAND: 'Unable to delete open land. Please try again.',
  DELETE_SPATIAL_POINT_TITLE: 'Delete point feature?',
  DELETE_SPATIAL_LINE_TITLE: 'Delete line feature?',
  DELETE_SPATIAL_POLYGON_TITLE: 'Delete polygon feature?',
  DELETE_SPATIAL_DETAIL: 'This will remove it from the map and database.',
  SUBMIT_QAQC_TITLE: 'Submit drafts for QA/QC?',
  SUBMIT_QAQC_DETAIL: 'Draft features will be sent for quality review.',
} as const;

// QAQC Forms
export const QAQC_FORMS = {
  QAQC_DATA: 'QA/QC Data',
  PARCEL_TAB: 'Parcel',
  BUILDING_TAB: 'Building',
  PTIN_TAB: 'PTIN',
  POINT_TAB: 'Point',
  LINE_TAB: 'Line',
  POLYGON_TAB: 'Polygon',
  ALL: 'ALL',
  INACTIVE: 'INACTIVE',
  ACTIVE: 'ACTIVE',
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  EXPORT_CSV: 'Export CSV',
  NO_PARCEL_DATA: 'No parcel data.',
  NO_BUILDING_DATA: 'No building data.',
  NO_PTIN_DATA: 'No PTIN data.',
  NO_POINT_DATA: 'No point data.',
  NO_LINE_DATA: 'No line data.',
  NO_POLYGON_DATA: 'No polygon data.',
  INVALID_PARCEL_ID: 'Invalid parcel ID.',
  INVALID_BUILDING_ID: 'Invalid building ID.',
  FAILED_TO_UPDATE_STATUS: 'Failed to update status.',
  SELECT_STATUS: 'Select',
  RECORD_STATUS: 'Record Status',
} as const;

// Tooltips & Help Text
export const TOOLTIPS = {
  ZOOM_IN: 'Zoom In',
  ZOOM_OUT: 'Zoom Out',
  LAYERS: 'Layers',
  INFO: 'Info',
  DRAW_AND_EDIT: 'Draw & Edit',
  AREA_ASSIGN: 'Area Assign',
  MAP_LAYERS: 'Map Layers',
  HELP: 'Help',
  CLOSE_PANEL: 'Close Panel',
  ADD_USER: 'Add User',
  REFRESH_QUEUE: 'Refresh queue',
  EXPORT: 'Export',
  TOGGLE_SIDEBAR: 'Toggle Sidebar',
  CLEAR_FILTERS: 'Clear filters',
  EDIT: 'Edit',
  USER_LOGIN_LOGS: 'User Login Logs',
  CHANGE_PASSWORD: 'Change Password',
  REFRESH_LOGOUT: 'Refresh / Log out from device',
  DELETE: 'Delete',
  SPATIAL_FEATURE: 'Spatial Feature',
  MAP_VIEW: 'Map View',
  QAQC_REVIEW: 'QA/QC Review',
  USER: 'User',
  DASHBOARD: 'Dashboard',
  UPLOAD: 'Upload',
  PROFILE: 'Profile',
  OSM_STREETS: 'OpenStreetMap streets (like Google Maps street view)',
  SATELLITE_WMS: 'Satellite (GeoServer WMS TIFF)',
} as const;

// Accessibility Labels
export const A11Y = {
  SELECT_ALL: 'Select all',
  SHOW_PASSWORD: 'Show password',
  HIDE_PASSWORD: 'Hide password',
  GO_BACK: 'Go back',
  CLOSE: 'Close',
  OPEN_MENU: 'Open menu',
  CLOSE_MENU: 'Close menu',
  BREADCRUMB: 'breadcrumb',
  GO_TO_PREVIOUS_PAGE: 'Go to previous page',
  GO_TO_NEXT_PAGE: 'Go to next page',
  PAGINATION: 'pagination',
  SELECT_LANGUAGE: 'Select language',
  PARCEL_PHOTO: 'Parcel photo',
} as const;

// Placeholders
export const PLACEHOLDERS = {
  ALL: 'All',
  SEARCH_USERNAME_EMAIL_NAME: 'Search by Username / Email / Name',
  FULL_NAME: 'Full Name',
  CONTACT_NO: 'Contact No.',
  NONE: 'None',
  PASSWORD: 'Password',
  EMAIL_ID: 'Email Id',
  SELECT_ROLE: 'Select role',
  NEW_PASSWORD: 'New Password',
  CONFIRM_PASSWORD: 'Confirm Password',
  SEARCH_PARCEL_BUILDING: 'Search by Parcel / Building Number',
  SMART_SEARCH: 'Smart search',
  IF_RENTED: 'If rented',
  LANGUAGE: 'Language',
  ENTER_EMAIL_MOBILE: 'Enter email or mobile number',
  PASSWORD_DOTS: '••••••••',
  ENTER_VIDEO: 'Enter video',
  DASH: '—',
} as const;

// Dashboard Filters
export const DASHBOARD_FILTERS = {
  CIRCLE: 'Circle',
  WARD: 'Ward',
  COLONY: 'Colony',
  ENTER_DATE_RANGE: 'Enter a date range',
  SEARCH: 'Search',
  CLEAR_FILTERS: 'Clear filters',
  LOCATING: 'Locating…',
  ENTER_CIRCLE_WARD: 'Enter Circle / Ward to locate on map.',
  LOCATED: 'Located:',
  NOT_FOUND: 'Not found. Please check Circle/Ward/Colony name.',
  UNABLE_TO_LOCATE: 'Unable to locate. Try a different name.',
  DATE_RANGE_FORMAT: 'MM/DD/YYYY - MM/DD/YYYY',
} as const;

// Dashboard Charts
export const DASHBOARD_CHARTS = {
  DAILY_PARCELS_CREATED: 'Daily Parcels Created',
  PARCELS_CREATED_DESC: 'Parcels created over the selected date range',
  WARD_WISE_COUNTS: 'Ward-wise Counts',
  WARD_WISE_DESC: 'Parcels, Buildings and Portions by ward',
  PARCELS: 'Parcels',
  BUILDINGS: 'Buildings',
  PORTIONS: 'Portions',
  BUILD_UP: 'Build up',
  VACANT: 'Vacant',
  NEW_RECORDS: 'New records',
  UPLOADED: 'Uploaded',
  RESIDENTIAL: 'Residential',
  COMMERCIAL: 'Commercial',
  MIXED: 'Mixed',
  NON_RESIDENTIAL: 'Non-residential',
  OCCUPIED: 'Occupied',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  BY_ROLE: 'By role',
  USERS: 'Users',
  TOTAL: 'Total',
  POWERED_BY: 'Powered by Port Blair Municipal Council',
} as const;

// User Management Extended
export const USER_EXTENDED = {
  LOADING_USERS: 'Loading users...',
  NO_USERS_DISPLAY: 'No users to display. Add a user with the + button.',
  NAME: 'Name',
  USER_NAME: 'User Name',
  EMAIL_ID: 'Email Id',
  CONTACT_NO: 'Contact No',
  CREATED_AT: 'Created At',
  CREATED_BY: 'Created By',
  ONLINE_STATUS: 'Online St...',
  ACTION: 'Action',
  EDIT: 'Edit',
  USER_LOGIN_LOGS: 'User Login Logs',
  CHANGE_PASSWORD: 'Change Password',
  REFRESH_LOGOUT: 'Refresh / Log out from device',
  DELETE: 'Delete',
  CONFIRMATION: 'Confirmation',
  DELETE_USER_TITLE: 'Delete User',
  DELETE_USER_CONFIRM: 'Are you sure you want to delete this user? This action cannot be undone.',
  LOGOUT_CONFIRM: 'You are about to perform an action that will log this user out from their current device. Please confirm if you wish to proceed.',
  STATUS_CHANGE_CONFIRM: 'Are you sure you want to proceed?',
  DELETING: 'Deleting...',
  HIDE_PASSWORD_BTN: 'Hide Password',
  SHOW_PASSWORD_BTN: 'Show Password',
  SUBMITTING: 'Submitting...',
  SUBMIT: 'Submit',
  EXPORTING: 'Exporting...',
  EXPORT: 'Export',
  ADD_USER: 'Add User',
  SAVING: 'Saving...',
  SAVE_AND_CLOSE: 'Save & Close',
  UPDATING: 'Updating...',
  UPDATE_AND_CLOSE: 'Update & Close',
  FULL_NAME: 'Full Name',
  ROLES: 'Roles',
  PASSWORD: 'Password',
  NEW_PASSWORD: 'New Password',
  CONFIRM_PASSWORD: 'Confirm Password',
  LOGIN_ACTIVITY: 'Login Activity',
  DEVICE_STATUS: 'Device Status',
  IMEI: 'IMEI',
  LOGIN_TIME: 'Login Time',
  LOGOUT_TIME: 'Logout Time',
  NO_LOGIN_LOGS: 'No login logs available',
  LOGIN_LOGS_DESC: 'User login and logout records will be shown here in punch-in and punch-out style.',
  LOADING_LOGIN_LOGS: 'Loading user login logs...',
  N_A: 'N/A',
} as const;

// Language Options
export const LANGUAGES = {
  ENGLISH: 'English',
  HINDI: 'Hindi',
  TELUGU: 'Telugu',
  TAMIL: 'Tamil',
} as const;

// Table Column Labels (for QAQC and other tables)
export const TABLE_COLUMNS = {
  // Parcel columns
  TOTAL_PLOT_AREA: 'Total Plot Area',
  ROAD_NAME: 'Road Name',
  PIN_CODE: 'PIN Code',
  SURVEY_NO: 'Survey No',
  ELECTION_WARD: 'Election Ward',
  OLD_HOUSE_NUMBER: 'Old House Number',
  NEW_HOUSE_NUMBER: 'New House Number',
  PLOT_NO: 'Plot No',
  UNAUTHORISED: 'Unauthorised',
  
  // Building columns
  BUILDING_TYPE: 'Building Type',
  TOTAL_PLINTH_AREA: 'Total Plinth Area',
  TOTAL_FLOORS: 'Total Floors',
  ASSESSMENT_COUNT: 'Assessment Count',
  PARKING_AREA: 'Parking Area',
  FIRE_FIGHTING: 'Fire Fighting',
  RAIN_WATER_HARVESTING: 'Rain Water Harvesting',
  GROUND_FLOOR_PLINTH: 'Ground Floor Plinth',
  TOTAL_RES_AREA: 'Total Res Area',
  TOTAL_NON_RES_AREA: 'Total Non-Res Area',
  TOTAL_SELF_RES_AREA: 'Total Self Res Area',
  TOTAL_SELF_NON_RES_AREA: 'Total Self Non-Res Area',
  
  // Portion columns
  PARCEL_ID: 'Parcel ID',
  BUILDING_ID: 'Building ID',
  PORTION_ID: 'Portion ID',
  ASSESSMENT_NO: 'Assessment No',
  OWNER_NAME: 'Owner Name',
  WATER_USAGE: 'Water Usage',
  WATER_CONNECTION_TYPE: 'Water Connection Type',
  WATER_CONNECTION_NUMBER: 'Water Connection Number',
  ELECTRIC_CONNECTION_NUMBER: 'Electric Connection Number',
  FLOOR_NO: 'Floor No',
  OCCUPANCY_STATUS: 'Occupancy Status',
  CONSTRUCTION_TYPE: 'Construction Type',
  FLOOR_USAGE: 'Floor Usage',
  FLOOR_DETAILS: 'Floor Details',
  FLOOR_AREA: 'Floor Area',
  MOBILE_NUMBER: 'Mobile Number',
  MAIL_ID: 'Mail ID',
  GIS_ID: 'GIS ID',
  GUARDIAN: 'Guardian',
  GENDER: 'Gender',
  OAADHAR_NO: 'OAADHAR No',
  TENANT_NAME: 'Tenant Name',
  BUILDING_PERMISSION: 'Building Permission',
  REGISTRATION_DOCUMENT_NUMBER: 'Registration Document Number',
  REGISTRATION_PLINTH_AREA: 'Registration Plinth Area',
  OCCUPANCY_CERTIFICATE_NUMBER: 'Occupancy Certificate Number',
  PROPERTY_CATEGORY: 'Property Category',
  CATEGORY_DETAILS: 'Category Details',
  RECORD_STATUS: 'Record Status',
} as const;

// Chart Data Labels
export const CHART_LABELS = {
  PARCELS: 'Parcels',
  BUILDINGS: 'Buildings',
  PORTIONS: 'Portions',
} as const;

// Feature Labels (for unnamed/new features)
export const FEATURE_LABELS = {
  NEW_PARCEL: 'New Parcel',
  UNNAMED_PARCEL: 'Unnamed Parcel',
  UNNAMED_BUILDING: 'Unnamed Building',
  UNNAMED_PORTION: 'Unnamed Portion',
  UNNAMED_BOUNDARY: 'Unnamed boundary',
  PORTION_FOR: 'Portion for',
  UNKNOWN: 'Unknown',
  FEATURE: 'Feature',
  WARD_BOUNDARY: 'Ward Boundary',
  BOUNDARY: 'Boundary',
  PARCELS_CREATED: 'Parcels created',
} as const;

// Toast Messages
export const TOAST = {
  UNABLE_TO_LOAD_POINT_DETAILS: 'Unable to load point details.',
  UNABLE_TO_LOAD_LINE_DETAILS: 'Unable to load line details.',
  UNABLE_TO_LOAD_POLYGON_DETAILS: 'Unable to load polygon details.',
  UNABLE_TO_LOAD_SPECIAL_FEATURES: 'Unable to load special features.',
} as const;

// Alert Messages
export const ALERT = {
  RETURNED_TO_DRAFT: 'Returned to draft',
  SUCCESSFULLY_LOADED_FEATURES: 'Successfully loaded',
  FEATURES_TEXT: 'feature(s) from API',
  NO_FEATURES_FOUND: 'No features found in API response',
  ERROR_LOADING_GEOJSON: 'Error loading GeoJSON data',
  CHECK_BACKEND: 'Please check:\n1. Backend server is running at http://192.168.100.154:8080\n2. Vite dev server terminal for proxy logs\n3. Browser Network tab for request details',
  DELETE_FEATURE_CONFIRM: 'Delete',
  ACTION_CANNOT_BE_UNDONE_FULL: 'This action cannot be undone.',
  DELETE_WITH_CHILDREN: 'This will also delete',
  BUILDINGS_AND: 'building(s) and',
  PORTIONS: 'portion(s).',
} as const;

// UI State Labels
export const UI_STATE = {
  SELECT_WARD: 'Select ward',
  WARD_SELECTED: 'ward selected',
  WARDS_SELECTED: 'wards selected',
  LOADING_WARDS: 'Loading wards...',
  LOAD_WARDS: 'Load wards',
  PARCELS_INFO: 'Parcels Info',
  BUILDING_INFO: 'Building Info',
  OPEN_LAND_INFO: 'Open Land Info',
  LOCKED_FOR_QAQC: 'Locked for QA/QC review',
  BUILDINGS_STAY_INSIDE: 'Buildings stay inside parcels',
  DRAW_ASSIGN_AREA_ON: 'Draw assign area (On)',
  DRAW_ASSIGN_AREA_OFF: 'Draw assign area (Off)',
  WELCOME_BACK: 'Welcome back!',
  SIGNED_IN_SUCCESSFULLY: 'You are signed in successfully. Device status:',
} as const;

// Portion Details View (read-only display in FeaturePanel)
export const PORTION_DETAILS = {
  BASIC_INFORMATION: 'Basic Information',
  UTILITIES: 'Utilities',
  AREA_DETAILS: 'Area Details',
  SURVEY_INFORMATION: 'Survey Information',
  FEATURE_INFORMATION: 'Feature Information',

  // Field labels
  OWNER_NAME: 'Owner Name',
  DOOR_NO: 'Door No.',
  FLOOR_NUMBER: 'Floor Number',
  CATEGORY: 'Category',
  PTIN: 'PTIN',
  LOCALITY: 'Locality',
  WATER_CONNECTION: 'Water Connection:',
  ELECTRICITY: 'Electricity:',
  CAN_NUMBER: 'CAN Number:',
  RESIDENTIAL_AREA: 'Residential Area (sq.ft)',
  NON_RESIDENTIAL_AREA: 'Non-Residential Area (sq.ft)',
  TOTAL_BUILDUP_AREA: 'Total Buildup Area (sq.ft)',
  SURVEYOR: 'Surveyor:',
  STATUS: 'Status:',
  START_DATE: 'Start Date:',

  // Generic feature labels
  PCL_ID: 'PCL ID:',
  NAME: 'Name:',
  WARD_NUMBER: 'Ward Number:',
  TYPE: 'Type:',

  // Status badge text
  STATUS_DRAFT: 'Draft',
  STATUS_PENDING_QAQC: 'Pending QA/QC',
  STATUS_APPROVED: 'Approved',
  STATUS_REJECTED: 'Rejected',

  // Feature type display
  DETAILS_SUFFIX: 'Details',
  NEW_PARCEL: 'New Parcel',
  UNNAMED_BUILDING: 'Unnamed Building',
  PORTION_FOR: 'Portion for',
  UNKNOWN: 'Unknown',
  WARD_BOUNDARY: 'Ward Boundary',
  FEATURE: 'Feature',
} as const;

// Map Left Toolbar
export const MAP_TOOLBAR = {
  // Info mode
  INFO_ON: 'Info On',
  INFO_OFF: 'Info',
  INFO_CLICK_HINT: 'Click a parcel or building for details',

  // Ward selection
  NO_WARDS_SELECTED: 'No wards selected',
  ONE_WARD_SELECTED: '1 ward selected',
  WARDS_SELECTED_COUNT: 'wards selected',
  NO_WARDS_AVAILABLE: 'No ward numbers available. Load data to see wards.',
  WARD_NUMBERS: 'Ward Numbers',
  LAYERS_LABEL: 'Layers',
  BASE_MAP_LABEL: 'Base Map',

  // Layer labels
  WARD_BOUNDARY: 'Ward boundary',
  PARCEL: 'Parcel',
  SECTOR: 'Sector',
  BUILDING: 'Building',
  ROAD: 'Road',
  OPEN_LAND: 'Open land',

  // Draw mode labels
  DRAW_PARCEL_ON: 'Draw Parcel (On)',
  DRAW_PARCEL_OFF: 'Draw Parcel (Off)',
  DRAW_BUILDING_ON: 'Draw Building (On)',
  DRAW_BUILDING_OFF: 'Draw Building (Off)',
  EDIT_ON: 'Edit (On)',
  EDIT_OFF: 'Edit (Off)',

  // Spatial feature labels
  POINT_ON: 'Point (On)',
  POINT_OFF: 'Point (Off)',
  LINE_ON: 'Line (On)',
  LINE_OFF: 'Line (Off)',
  POLYGON_ON: 'Polygon (On)',
  POLYGON_OFF: 'Polygon (Off)',

  // Assign area labels
  VIEW_ASSIGN_AREAS_ON: 'View assign areas (On)',
  VIEW_ASSIGN_AREAS_OFF: 'View assign areas (Off)',
  DELETE_ASSIGN_AREA_ON: 'Delete assign area (On)',
  DELETE_ASSIGN_AREA_OFF: 'Delete assign area (Off)',

  // User status labels
  USER_STATUS: 'User locations',
  USER_STATUS_SHOWING: 'Loading user locations...',
  USER_STATUS_SHOW_LOCATIONS: 'Show user locations',
  USER_STATUS_HIDE_LOCATIONS: 'Hide user locations',

  // Help panel
  HELP_DRAW_HINT: 'Draw parcels and buildings on the map. Select a feature to edit or add portions.',
  HELP_KEYBOARD_ESC: 'Esc',
  HELP_KEYBOARD_DEL: 'Del',
  HELP_KEYBOARD_HINT: 'deselect · ',
  HELP_KEYBOARD_DELETE_HINT: 'delete',

  // Load wards button
  LOADING: 'Loading…',
  LOAD_WARDS: 'Load wards',
} as const;

// User View
export const USER_VIEW = {
  // Dialog titles
  USER_ENTRY_TITLE: 'User Entry',
  USER_EDIT_TITLE: 'User Edit',
  CHANGE_PASSWORD_TITLE: 'Change Password',

  // Form labels
  FULL_NAME_LABEL: 'Full Name*',
  CONTACT_NO_LABEL: 'Contact No.*',
  ROLES_LABEL: 'Roles*',
  PASSWORD_LABEL: 'Password*',
  EMAIL_ID_LABEL: 'Email Id',
  ROLE_LABEL: 'Role',
  NEW_PASSWORD_LABEL: 'New Password*',
  CONFIRM_PASSWORD_LABEL: 'Confirm Password*',

  // Filter labels
  ACTIVE_STATUS_LABEL: 'Active Status',
  SMART_SEARCH_LABEL: 'Smart Search',

  // Select options
  ALL: 'All',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',

  // Buttons
  RESET: 'Reset',

  // Hardcoded values
  CREATED_BY_ADMIN: 'Admin',
  NOT_LOGGED_OUT_YET: 'Not logged out yet',

  // Role options
  ROLE_NONE: 'None',
  ROLE_ADMIN: 'ADMIN',
  ROLE_MANAGER: 'MANAGER',
  ROLE_SUPERVISOR: 'SUPERVISOR',
  ROLE_FIELD_OFFICER: 'FIELD_OFFICER',
} as const;

// Role list (ordered for dropdowns)
export const ROLES_LIST = ['None', 'ADMIN', 'MANAGER', 'SUPERVISOR', 'FIELD_OFFICER'] as const;

// App-level strings (App.tsx)
export const APP = {
  TITLE: 'Municipal Land Survey System',
  LOGOUT_TITLE: 'Log out?',
  LOGOUT_DESCRIPTION: "You'll be signed out of the Municipal Land Survey System and will need to log in again to continue.",
  LOGOUT_CONFIRM_BTN: 'Log out',
  LOGOUT_MENU_ITEM: 'Logout',
  USER_FALLBACK: 'User',
} as const;

// MapToolbar strings
export const MAP_TOOLBAR_TOP = {
  SELECT_FEATURE: 'Select Feature',
  DRAW_PARCEL: 'Draw Parcel',
  DRAW_PARCEL_TOOLTIP: 'Draw Parcel Polygon',
  DRAW_PARCEL_HINT: 'Click to add points, double-click to finish',
  DRAW_BUILDING: 'Draw Building',
  DRAW_BUILDING_TOOLTIP: 'Draw Building Polygon',
  DRAW_BUILDING_HINT: 'Draw inside a parcel',
  EDIT_GEOMETRY: 'Edit Geometry',
  DELETE_FEATURE: 'Delete Feature',
  UPLOAD_PHOTO: 'Upload Photo',
  SAVE: 'Save',
  SAVE_TOOLTIP: 'Save Changes (Ctrl+S)',
  SUBMIT: 'Submit',
  SUBMIT_TOOLTIP: 'Submit All to QA/QC',
  MAP_LAYERS: 'Map Layers',
  WARD_NUMBERS: 'Ward Numbers',
  NO_WARDS_SELECTED: 'No wards selected',
  ONE_WARD_SELECTED: '1 ward selected',
  WARDS_SELECTED_COUNT: 'wards selected',
  LAYERS: 'Layers',
  WARD_BOUNDARY: 'Ward boundary',
  PARCEL: 'Parcel',
  SECTOR: 'Sector',
  BUILDING: 'Building',
  ROAD: 'Road',
  OPEN_LAND: 'Open land',
  LOAD_WARDS: 'Load wards',
  LOADING: 'Loading…',
  HOW_TO_USE: 'How to Use',
  DRAWING_FEATURES: 'Drawing Features:',
  DRAWING_HELP_1: 'Click "Draw Parcel" and click on map to create points',
  DRAWING_HELP_2: 'Double-click to complete the polygon',
  DRAWING_HELP_3: 'Draw buildings inside parcels only',
  ADDING_PORTIONS: 'Adding Portions:',
  PORTIONS_HELP: 'Portions cannot be drawn. Select a building, then click "Add Portion" button in the right panel.',
  EDITING_FEATURES: 'Editing Features:',
  EDITING_HELP_1: 'Select a feature, click Edit (✏️), drag vertices',
  EDITING_HELP_2: 'Buildings must stay inside their parent parcel',
  EDITING_HELP_3: 'Blue dashed line = parcel boundary constraint',
  EDITING_HELP_4: 'Red = constraint violation (edit prevented)',
  KEYBOARD_SHORTCUTS: 'Keyboard Shortcuts',
  CANCEL_DESELECT: 'Cancel / Deselect',
  KEY_ESC: 'Esc',
  DELETE_FEATURE_SHORTCUT: 'Delete Feature',
  KEY_DEL: 'Del',
  SAVE_ALL: 'Save All',
  KEY_CTRL_S: 'Ctrl+S',
  PAN_MAP: 'Pan Map',
  KEY_SHIFT_DRAG: 'Shift+Drag',
  BASEMAP_OSM: 'OpenStreetMap',
  BASEMAP_SATELLITE: 'Satellite',
  BASEMAP_STREETS: 'Streets',
} as const;

// GISMap strings
export const GIS_MAP_UI = {
  TITLE: 'GIS Map Module',
  GO_BACK: 'Go back',
  NO_PERMISSION: 'You do not have permission to view the GIS map.',
  TIFF_TILES_PREFIX: 'TIFF Tiles - ',
  UNABLE_TO_LOAD_WARDS: 'Unable to load wards.',
  UNABLE_TO_LOAD_JOBS: 'Unable to load jobs.',
  UNABLE_TO_LOAD_WARD_DATA: 'Unable to load ward data. Please retry.',
  MAP_LAYERS: 'Map Layers',
  WARD_NUMBERS: 'Ward Numbers',
  SELECT_WARD: 'Select ward',
  NO_WARDS_AVAILABLE: 'No wards available',
  LAYERS: 'Layers',
  WARD_BOUNDARY: 'Ward boundary',
  PARCEL: 'Parcel',
  SECTOR: 'Sector',
  BUILDING: 'Building',
  ROAD: 'Road',
  LOAD_WARDS: 'Load wards',
  LOADING_WARDS: 'Loading wards...',
} as const;

// ParcelForm strings
export const PARCEL_FORM = {
  GEOMETRY_MISSING: 'Parcel geometry is missing. Draw the parcel before submitting.',
  FAILED_TO_UPLOAD_ATTACHMENTS: 'Failed to upload parcel attachments.',
  SUBMITTING: 'Submitting parcel...',
  ATTACHMENTS_SECTION: 'Attachments',
  UPLOAD_PHOTO_LABEL: 'Upload Photo',
  WARD_ID_LABEL: 'Ward ID',
  ZONE_NO_LABEL: 'Zone No',
  LAND_TYPE_LABEL: 'Land Type',
  TOTAL_PLOT_AREA_LABEL: 'Total Plot Area',
  ROAD_NAME_LABEL: 'Road Name',
  PIN_CODE_LABEL: 'PIN Code',
  GOVERNMENT_TYPE_LABEL: 'Government Type',
  DEPARTMENT_NAME_LABEL: 'Department Name',
  LANDMARK_LABEL: 'Landmark',
  LATITUDE_LABEL: 'Latitude',
  LONGITUDE_LABEL: 'Longitude',
  TIME_STAMP_LABEL: 'Time Stamp',
  PROPERTY_USAGE_LABEL: 'Property Usage',
  SURVEY_NUMBER_LABEL: 'Survey Number',
  ELECTION_WARD_NO_LABEL: 'Election Ward No',
  EXISTING_HOUSE_NUMBER_LABEL: 'Existing House Number',
  NEW_HOUSE_NUMBER_LABEL: 'New House Number',
  UNAUTHORISED_LABEL: 'Unauthorised',
  OTHER_DEPARTMENT_NAME_LABEL: 'Other Department Name',
  PLOT_PICTURE_LABEL: 'Plot Picture',
} as const;

// BuildingForm validation & error strings
export const BUILDING_FORM = {
  BUILDING_TYPE_REQUIRED: 'Building Type is required',
  ASSESSMENT_COUNT_REQUIRED: 'Total Assessment Count is required',
  TOTAL_FLOORS_REQUIRED: 'Total Floors is required',
  TOTAL_PLINTH_AREA_REQUIRED: 'Total Plinth Area is required',
  BUILDING_PHOTO_REQUIRED: 'Building Photo is required',
  GEOMETRY_MISSING: 'Building geometry is missing. Draw the building before submitting.',
  COORDINATES_INVALID: 'Building coordinates are not in the correct format. Please redraw the building on the map.',
  PARENT_PARCEL_MISSING: 'Parent parcel ID is missing. Select a parcel before submitting.',
  FAILED_TO_SUBMIT: 'Failed to submit building.',
  BUILDING_ID_MISSING: 'Building ID is missing. Please save the building details first.',
  SELECT_PHOTO_FIRST: 'Please select a building photo before submitting attachments.',
  FAILED_TO_UPLOAD_ATTACHMENTS: 'Failed to upload building attachments.',
  NO_NEW_ATTACHMENTS: 'No new attachments selected. Please choose a file before submitting again.',
  SUBMITTING: 'Submitting building...',
} as const;

// PortionDialog validation & label strings
export const PORTION_FORM = {
  ASSESSMENT_NO_REQUIRED: 'Assessment No is required',
  OWNER_NAME_REQUIRED: 'Owner Name is required',
  WATER_USAGE_REQUIRED: 'Water Usage is required',
  ELECTRIC_CONNECTION_REQUIRED: 'Electric Connection Number is required',
  OCCUPANCY_STATUS_REQUIRED: 'Occupancy Status is required',
  CONSTRUCTION_TYPE_REQUIRED: 'Construction Type is required',
  FLOOR_USAGE_REQUIRED: 'Floor Usage is required',
  FLOOR_DETAILS_REQUIRED: 'Floor Details is required',
  MOBILE_NUMBER_REQUIRED: 'Mobile Number is required',
  VALID_MOBILE: 'Please enter a valid mobile number',
  PORTION_IMAGE_1_REQUIRED: 'Portion Image 1 is required',
  PORTION_IMAGE_2_REQUIRED: 'Portion Image 2 is required',
  FAILED_TO_SAVE: 'Failed to save portion.',
  PARCEL_ID_LABEL: 'Parcel ID',
  BUILDING_ID_LABEL: 'Building ID',
  PORTION_ID_LABEL: 'Portion ID',
} as const;

// QAQCView inline strings
export const QAQC_VIEW = {
  APPROVED_PREFIX: '✓ Approved: ',
  REJECTED_PREFIX: '✗ Rejected: ',
  RETURNED_TO_DRAFT_PREFIX: '✓ Returned to draft: ',
  BOUNDARY_TYPE: 'Boundary',
  ZONE_SECTOR_BOUNDARY: 'Zone / Sector Boundary',
  ZONE_MUNICIPAL_BOUNDARY: 'Zone / Municipal Boundary',
  PARCEL_TYPE_LABEL: 'Parcel Type',
  COLONY_LABEL: 'Colony',
  ZONE_LABEL: 'Zone',
  WARD_LABEL: 'Ward',
  BUILDING_NAME_LABEL: 'Building Name',
  BUILDING_TYPE_LABEL: 'Building Type',
  FLOORS_LABEL: 'Floors',
  PROPERTIES_LABEL: 'Properties',
  BOUNDARY_NAME_LABEL: 'Boundary Name',
  IDENTIFIER_LABEL: 'Identifier',
  VERTICES_LABEL: 'Vertices',
  LAYER_TYPE_LABEL: 'Layer Type',
  SUBMITTED_BY: 'Submitted by:',
  SUBMITTED_AT: 'Submitted at:',
  BY_PREFIX: 'By ',
  ON_SEPARATOR: ' on ',
  AREA_LABEL: 'Area:',
  LAYER_LABEL: 'Layer:',
  VERTICES_COLON: 'Vertices:',
  NAME_LABEL: 'Name:',
  UNNAMED: 'Unnamed',
} as const;

// Qaqcforms table column headers & error strings
export const QAQC_TABLE = {
  // Parcel columns
  PARCEL_ID: 'Parcel ID',
  LOCALITY: 'Locality',
  REVENUE_WARD: 'Revenue Ward',
  ZONE_NO: 'Zone No',
  LAND_TYPE: 'Land Type',
  TOTAL_PLOT_AREA: 'Total Plot Area',
  ROAD_NAME: 'Road Name',
  PIN_CODE: 'PIN Code',
  GOVERNMENT_TYPE: 'Government Type',
  DEPARTMENT_NAME: 'Department Name',
  LANDMARK: 'Landmark',
  LATITUDE: 'Latitude',
  LONGITUDE: 'Longitude',
  ULB_CODE: 'ULB Code',
  TIME_STAMP: 'Time Stamp',
  LAND_SUBTYPE: 'Land Subtype',
  GIS_ID: 'GIS Id',
  PROPERTY_USAGE: 'Property Usage',
  SURVEY_NO: 'Survey No',
  ELECTION_WARD: 'Election Ward',
  OLD_HOUSE_NUMBER: 'Old House Number',
  NEW_HOUSE_NUMBER: 'New House Number',
  PLOT_NO: 'Plot No',
  UNAUTHORISED: 'Unauthorised',
  OTHER_DEPARTMENT: 'Other Department',
  STATUS: 'Status',
  RECORD_STATUS: 'Record Status',
  // Spatial Point/Line/Polygon table columns
  ID: 'ID',
  FIELD_NAME: 'Field Name',
  DESCRIPTION: 'Description',
  REMARKS: 'Remarks',
  COORDINATES: 'Coordinates',
  CREATED_BY: 'Created By',
  UPDATED_BY: 'Updated By',
  CREATED_AT: 'Created At',
  UPDATED_AT: 'Updated At',
  // Building columns
  BUILDING_ID: 'Building ID',
  PORTION_ID: 'Portion ID',
  BUILDING_TYPE: 'Building Type',
  TOTAL_PLINTH_AREA: 'Total Plinth Area',
  TOTAL_FLOORS: 'Total Floors',
  ASSESSMENT_COUNT: 'Assessment Count',
  LIFT: 'Lift',
  PARKING: 'Parking',
  PARKING_AREA: 'Parking Area',
  FIRE_FIGHTING: 'Fire Fighting',
  RAIN_WATER_HARVESTING: 'Rain Water Harvesting',
  SOLAR: 'Solar',
  POWER_BACKUP: 'Power Backup',
  HEIGHT: 'Height',
  AGE: 'Age',
  GROUND_FLOOR_PLINTH: 'Ground Floor Plinth',
  TOTAL_RES_AREA: 'Total Res Area',
  TOTAL_NON_RES_AREA: 'Total Non-Res Area',
  SEWERAGE: 'Sewerage',
  SEWER_NO: 'Sewer No',
  TOTAL_SELF_RES_AREA: 'Total Self Res Area',
  TOTAL_SELF_NON_RES_AREA: 'Total Self Non-Res Area',
  // Error strings
  SOMETHING_WENT_WRONG: 'Something went wrong. Please try again later.',
} as const;

// Qaqcforms table header abbreviations (short column headers)
export const QAQC_TABLE_HEADERS = {
  GOVT_TYPE: 'Govt Type',
  DEPT_NAME: 'Dept Name',
  LAND_SUBTYPE: 'Land Sub-type',
  ELEC_WARD: 'Elec Ward',
  OLD_H_NO: 'Old H.No',
  NEW_H_NO: 'New H.No',
  UNAUTH: 'Unauth',
  OTHER_DEPT: 'Other Dept',
  ID: 'ID',
  TYPE: 'Type',
  // Portion column labels (portionColumns array)
  ASSESSMENT_NO: 'Assessment No',
  OWNER_NAME: 'Owner Name',
  WATER_USAGE: 'Water Usage',
  WATER_CONNECTION_TYPE: 'Water Connection Type',
  WATER_CONNECTION_NUMBER: 'Water Connection Number',
  ELECTRIC_CONNECTION_NUMBER: 'Electric Connection Number',
  FLOOR_NO: 'Floor No',
  OCCUPANCY_STATUS: 'Occupancy Status',
  CONSTRUCTION_TYPE: 'Construction Type',
  FLOOR_USAGE: 'Floor Usage',
  FLOOR_DETAILS: 'Floor Details',
  FLOOR_AREA: 'Floor Area',
  MOBILE_NUMBER: 'Mobile Number',
  MAIL_ID: 'Mail ID',
  GIS_ID: 'GIS ID',
  GUARDIAN: 'Guardian',
  GENDER: 'Gender',
  OAADHAR_NO: 'OAADHAR No',
  TENANT_NAME: 'Tenant Name',
  BUILDING_PERMISSION: 'Building Permission',
  REGISTRATION_DOCUMENT_NUMBER: 'Registration Document Number',
  REGISTRATION_PLINTH_AREA: 'Registration Plinth Area',
  OCCUPANCY_CERTIFICATE_NUMBER: 'Occupancy Certificate Number',
  PROPERTY_CATEGORY: 'Property Category',
  CATEGORY_DETAILS: 'Category Details',
  STATUS: 'Status',
  RECORD_STATUS: 'Record Status',
  // Status select values
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
} as const;
export const USER_TABLE = {
  NAME: 'Name',
  USER_NAME: 'User Name',
  ROLE: 'Role',
  EMAIL_ID: 'Email Id',
  CONTACT_NO: 'Contact No',
  CREATED_AT: 'Created At',
  CREATED_BY: 'Created By',
  ONLINE_STATUS: 'Online St...',
  ACTION: 'Action',
} as const;

// QAQCView item card inline labels
export const QAQC_ITEM_CARD = {
  COLONY: 'Colony:',
  AREA: 'Area:',
  NAME: 'Name:',
  FLOORS: 'Floors:',
  LAYER: 'Layer:',
  VERTICES: 'Vertices:',
  N_A: 'N/A',
  UNNAMED: 'Unnamed',
} as const;

// PortionDialog form labels not yet in FORM
export const PORTION_DIALOG_LABELS = {
  WATER_CONNECTION_NUMBER: 'Water Connection Number',
  ELECTRIC_CONNECTION_NUMBER: 'Electric Connection Number',
  FLOOR_NO: 'Floor No',
  MOBILE_NUMBER: 'Mobile Number',
  EMAIL_ID: 'Email ID',
  GUARDIAN: 'Guardian',
  AADHAAR_NO: 'Aadhaar No',
  TENANT_NAME: 'Tenant Name',
  BUILDING_PERMISSION: 'Building Permission',
  REGISTRATION_DOCUMENT_NUMBER: 'Registration Document Number',
  REGISTRATION_PLINTH_AREA: 'Registration Plinth Area',
  OCCUPANCY_CERTIFICATE_NUMBER: 'Occupancy Certificate Number',
  PORTION_IMAGE_1: 'Portion Image 1',
  PORTION_IMAGE_2: 'Portion Image 2',
  UPLOAD_PLACEHOLDER: 'Upload',
} as const;

// BuildingForm additional field labels
export const BUILDING_FORM_LABELS = {
  TOTAL_PLINTH_AREA_GROUND_FLOOR: 'Total Plinth Area on Ground Floor (m²)',
  TOTAL_SELF_RES_AREA: 'Total Self Occupied Residential Area (m²)',
  TOTAL_SELF_NON_RES_AREA: 'Total Self Occupied Non-Residential Area (m²)',
  SEWERAGE_CONNECTION: 'Sewerage Connection',
  SEWERAGE_CONNECTION_NUMBER: 'Sewerage Connection Number',
  AMENITIES_FEATURES: 'Amenities & Features',
  LIFT_FACILITY: 'Lift Facility',
  PARKING_FACILITY: 'Parking Facility',
  PARKING_AREA: 'Parking Area (m²)',
  FIRE_FIGHTING_FACILITY: 'Fire Fighting Facility',
  RAIN_WATER_HARVESTING: 'Rain Water Harvesting System',
  SOLAR_PANELS: 'Solar Panels',
  POWER_BACKUP: 'Power Backup',
  BUILDING_PHOTO: 'Building Photo',
} as const;
export const QAQC_SYSTEM = {
  QA_MANAGER: 'QA Manager',
  DEFAULT_SURVEYOR: 'John Surveyor',
  SYSTEM: 'System',
} as const;
export const MAP_PROPERTY_LABELS = {
  // Parcel
  PCL_ID: 'Parcel ID',
  LOCALITY: 'Locality',
  REV_WARD: 'Revenue Ward',
  ZONE_NO: 'Zone No',
  LAND_TYPE: 'Land Type',
  PHOTO_ID: 'Photo Id',
  TPLT_AR: 'Total Plot Area',
  RD_NAME: 'Road Name',
  PIN_CODE: 'PIN Code',
  GOVT_TYPE: 'Government Type',
  DEPT_NAME: 'Department Name',
  LANDMARK: 'Landmark',
  LATITUDE: 'Latitude',
  LONGITUDE: 'Longitude',
  ULB_CODE: 'ULB Code',
  TIME_ST: 'Time Stamp',
  LAND_STYPE: 'Land Subtype',
  GIS_ID: 'GIS Id',
  PRP_USG: 'Property Usage',
  SURVEY_NO: 'Survey Number',
  ELE_WARD: 'Election Ward',
  OLD_H_NO: 'Old House Number',
  NEW_H_NO: 'New House Number',
  PLOT_NO: 'Plot No',
  UNAUTH: 'Unauthorised',
  OTH_DEP: 'Other Department',
  // Building
  BLD_ID: 'Building ID',
  BLD_TYPE: 'Building Type',
  BLD_NAME: 'Building Name',
  BLD_HGT: 'Building Height',
  BLD_AGE: 'Building Age',
  TASSM_NO: 'Total Assessment Count',
  TFLOR: 'Total Floors',
  TOTP_AR: 'Total Plinth Area (m²)',
  LIFT_F: 'Lift Facility',
  PARK_FAC: 'Parking Facility',
  PARKING_AR: 'Parking Area (m²)',
  FF_FAC: 'Fire Fighting Facility',
  RWHS: 'Rain Water Harvesting System',
  SOLAR: 'Solar Panels',
  POW_BU: 'Power Backup',
  DIST_CODE: 'District Code',
  TP_AR_GF: 'Total Plinth Area on Ground Floor (m²)',
  TS_R_AR: 'Total Self Occupied Residential Area (m²)',
  TS_NR_AR: 'Total Self Occupied Non-Residential Area (m²)',
  SEW_CON: 'Sewerage Connection',
  SEW_NO: 'Sewerage Number',
  TNR_AR: 'Total Non-Residential Area (m²)',
  TRAR: 'Total Residential Area (m²)',
  COLONY: 'Colony',
  CIRCLE: 'Circle',
  PLOT_AREA: 'Plot Area',
  PLOT_PICTURE: 'Plot Picture',
  CREATED_AT: 'Created At',
  CREATED_BY: 'Created By',
  DOCKET_NO: 'Docket No',
  FIRE_SAFETY: 'Fire Safety',
  IS_PARKING_AREA: 'Is Parking Area',
  LIFT: 'Lift',
  COUNT_OF_LIFT: 'Count Of Lift',
  NO_OF_CELLARS: 'No Of Cellars',
  NO_OF_FLOORS: 'No Of Floors Excluding Ground Cellar',
  NO_OF_FORM_COLLECTED: 'No Of Form Collected',
  NUMBER_OF_PITS: 'Number Of Pits',
  NUMBER_OF_PROPERTIES: 'Number Of Properties',
  PARKING_AREA: 'Parking Area',
  PARKING_AREA_DESC: 'Parking Area Description',
  PLANTATION_AREA: 'Plantation Area',
  PROPERTY_STATUS: 'Property Status',
  // Portion
  PORTION_ID: 'Portion_ID',
  ASSM_NO: 'Assessment_No',
  OWN_NAME: 'Owner Name',
  WATER_USG: 'WATER_USAGE',
  WCN_TYPE: 'Water Connection Type',
  WCN_TAP_NO: 'Water Connection Number',
  ELC_NO: 'Electric Connection Number',
  FLOOR_NO: 'FLOOR_NO',
  OCC_ST: 'Occupancy Status',
  CONS_TYPE: 'Construction Type',
  FL_USE: 'Floor Usage',
  FL_DET: 'Floor Details',
  FLOOR_AR: 'Floor_Area',
  MOB_NO: 'Mobile Number',
  EMAIL_ID: 'Mail_id',
  PORTION_IMAGE: 'Portion_Image',
  GUARDIAN: 'GUARDIAN',
  GENDER: 'GENDER',
  OAADHAR_NO: 'OAADHAR_NO',
  TEN_NAME: 'Tenant Name',
  BUILD_P_NO: 'Building Permission',
  REG_DOC_NO: 'Registration Document Number',
  REG_PL_AR: 'Registration Plinth Area',
  OCC_DOC_NO: 'Occupancy Certificate Number',
} as const;

// Spatial Feature Panel labels (MapView info panels)
export const SPATIAL_PANEL = {
  ID: 'ID',
  DESCRIPTION: 'Description',
  LATITUDE: 'Latitude',
  LONGITUDE: 'Longitude',
  REMARKS: 'Remarks',
  COORDINATES: 'Coordinates',
  GEOMETRY: 'Geometry',
  AVAILABLE: 'Available',
  NOT_AVAILABLE: 'Not available',
  POLYGON: 'Polygon',
  REFRESHING_LINE: 'Refreshing line details...',
  REFRESHING_POLYGON: 'Refreshing polygon details...',
  REFRESHING_POINT: 'Refreshing point details...',
  PROPERTY_DETAILS: 'Property Details',
} as const;

// MapView dialog strings (assign area, area assignment, photo/video preview)
export const MAP_DIALOGS = {
  IMAGE_PREVIEW: 'Image Preview',
  VIDEO_PREVIEW: 'Video Preview',
  LOADING_IMAGE: 'Loading image...',
  LOADING_VIDEO: 'Loading video...',
  UNABLE_TO_LOAD_IMAGE: 'Unable to load image preview.',
  ASSIGN_AREAS: 'Assign Areas',
  NO_ASSIGN_AREAS: 'No assign areas found. Click "Draw assign area" to create one.',
  POINTS: 'points',
  AREA_DRAW_CONFIRM: 'Area Draw Confirm',
  AREA_DRAW_CONFIRM_MSG: 'Are you sure you want to save this area for assign to users?',
  RESET: 'Reset',
  YES: 'Yes',
  SAVING: 'Saving...',
  DELETE_ASSIGN_AREA: 'Delete assign area',
  DELETE_ASSIGN_AREA_MSG: 'Are you sure you want to delete assign area',
  NO: 'No',
  DELETING: 'Deleting...',
  AREA_ASSIGNMENT: 'Area Assignment',
  AREA_ASSIGNMENT_FOR: 'Area Assignment For?',
  FIELD_OFFICER: 'Field Officer',
  SUPERVISOR: 'Supervisor',
  WORK_ASSIGNMENT: 'Work assignment of',
  LOADING_USERS: 'Loading users...',
  NO_USERS: 'No users found.',
  CLOSE: 'Close',
  SAVE_AND_CLOSE: 'Save & close',
  SAVING_DOTS: 'Saving...',
  OSM_ATTRIBUTION: '© OpenStreetMap contributors',
} as const;
export const PROPERTY_DIALOG = {
  TITLE: 'Property Details',
  OPEN_LAND_INFO: 'Open land info',
  BUILDING_INFO: 'Building info',
  PARCEL_INFO: 'Parcel info',
  FLOOR_LIST: 'Floor List',
  OPEN_LAND_ID: 'Open Land ID',
  TYPE: 'Type',
  PLOT_NUMBER: 'Plot Number',
  DESCRIPTION: 'Description',
  LAT_LONG: 'Lat / Long',
  REMARKS: 'Remarks',
  PHOTO: 'Photo',
  VIDEO: 'Video',
  PREVIEW: 'Preview',
  SELECTED: 'Selected',
  UPLOAD: 'Upload',
  VIDEO_SIZE_ERROR: 'Video must be 5 MB or less.',
  SAVE_CHANGES: 'Save Changes',
  SAVING: 'Saving…',
  CLOSE: 'Close',
  EDIT: 'Edit',
  CANCEL: 'Cancel',
  LOADING: 'Loading…',
  UNABLE_TO_LOAD: 'Unable to load details.',
  NO_DATA: 'No data available.',
  LOCATE: 'Locate',
  LOCATING: 'Locating…',
  VIEW: 'View',
  DELETE: 'Delete',
  DELETING: 'Deleting…',
  ASSIGN_AREA: 'Assign Area',
  ASSIGN: 'Assign',
  ASSIGNING: 'Assigning…',
  SEARCH: 'Search users…',
  NO_USERS: 'No users found.',
  SUBMIT_FOR_QAQC: 'Submit for QA/QC',
  SUBMITTING: 'Submitting…',
  RETURN_TO_DRAFT: 'Return to Draft',
  FLOOR_NO: 'Floor No',
  FLOOR_USAGE: 'Floor Usage',
  FLOOR_AREA: 'Floor Area',
  ASSESSMENT_NO: 'Assessment No',
  OWNER_NAME: 'Owner Name',
} as const;

// localStorage / sessionStorage keys (centralized to avoid scattered magic strings)
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  AUTH_EMAIL: 'auth_email',
  AUTH_USERNAME: 'auth_username',
  AUTH_ROLE: 'auth_role',
  AUTH_PRIVILEGES: 'auth_privileges',
  AUTH_ASSIGNED_AREAS: 'auth_assigned_areas',
  AUTH_LOGIN_LOG_ID: 'auth_login_log_id',
  GIS_ACTIVE_TAB: 'gis_active_tab',
  GIS_UI_LANGUAGE: 'gis_ui_language',
  GIS_WELCOME_SEEN: 'gis_welcome_seen',
  DASHBOARD_QUERY: 'dashboard_query',
} as const;

// Layer default names and colors used in MapView initial state
export const LAYER_DEFAULTS = {
  PARCELS_ID: 'parcels',
  PARCELS_NAME: 'Parcels',
  PARCELS_COLOR: '#3b82f6',
  BUILDINGS_ID: 'buildings',
  BUILDINGS_NAME: 'Buildings',
  BUILDINGS_COLOR: '#f97316',
  PORTIONS_ID: 'portions',
  PORTIONS_NAME: 'Portions',
  PORTIONS_COLOR: '#8b5cf6',
} as const;

// Brand / theme colors used inline in JSX (header, dialog title bars, etc.)
export const BRAND_COLORS = {
  HEADER_BG: '#1e3a5f',
  HEADER_BORDER: '#16304a',
} as const;

// MapView BUILDING_FIELD_LABELS entries not yet covered by MAP_PROPERTY_LABELS
export const BUILDING_EXTRA_LABELS = {
  BUILDING_HOUSE_NUMBER: 'Building House Number',
  BUILDING_ROW_ID: 'Building Row Id',
  BUILDING_PERMISSION_CERTIFICATE: 'Building Permission Certificate',
  BUILDING_PERMISSION_DATE: 'Building Permission Date',
  BUILDING_PERMISSION_NUMBER: 'Building Permission Number',
  BUILDING_PERMIT_PHOTO: 'Building Permit Photo',
  PARCEL_ID_LABEL: 'Parcel Id',
  PARCEL_ROW_ID: 'Parcel Row Id',
  PARCEL_TYPE: 'Parcel Type',
  FACILITIES_OF_FIRE_SAFETY: 'Facilities Of Fire Safety',
} as const;

// MapView PROPERTY_DETAILS_PLACEHOLDERS (inline placeholder strings)
export const PROPERTY_PLACEHOLDERS = {
  BUILDING_NAME: 'Enter building name',
  LOCALITY: 'Enter locality',
  TOTAL_ASSESSMENT_COUNT: 'Enter total assessment count',
  TOTAL_FLOORS: 'Enter number of floors (G, -1, 1-99)',
  BUILDING_HEIGHT: 'Enter building height (m)',
  LATITUDE: 'Enter latitude',
  LONGITUDE: 'Enter longitude',
  PHOTO_ID: 'Enter or upload photo ID',
  PARKING_AR: 'Enter parking area (m²)',
  SEW_NO: 'Enter sewerage number',
} as const;

// MapView inline error strings for photo/video preview
export const PREVIEW_ERRORS = {
  FAILED_TO_LOAD_IMAGE: 'Failed to load image',
  UNABLE_TO_LOAD_IMAGE: 'Unable to load image preview.',
  FAILED_TO_LOAD_VIDEO: 'Failed to load video',
  UNABLE_TO_LOAD_VIDEO: 'Unable to load video preview.',
} as const;

// Dashboard.tsx – geocoder / locate feature strings
export const GEOCODER = {
  CITY_SUFFIX: ', Port Blair',
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org/search',
  UNABLE_TO_LOCATE_ERROR: 'Unable to locate. Try a different name.',
} as const;

// Dashboard.tsx – fallback bar-chart placeholder data labels
export const FALLBACK_CHART = {
  DAY_1: 'Mar 6',
  DAY_2: 'Mar 7',
  DAY_3: 'Mar 8',
  DAY_4: 'Mar 9',
  DAY_5: 'Mar 10',
  DAY_6: 'Mar 11',
  DAY_7: 'Mar 12',
} as const;
