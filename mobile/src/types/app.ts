export type Language = 'es' | 'en';

export type ScreenName = 'Home' | 'NuevoConteo' | 'Procesar' | 'Info';

export type AuthScreenName = 'Login' | 'Register';

export type CropKey = 'corn' | 'soy' | 'sunflower' | 'sorghum';

export type UnitKey = 'hectares' | 'acres' | 'sqMeters';

export interface AuthUser {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  empresa: string;
}

export interface UserProfile {
  empresa: string;
  nombre: string;
  campo: string;
  lote: string;
  cultivo: CropKey | null;
  unidades: UnitKey | null;
  distEntreSurcosCM: string;
  telefono: string;
  mail: string;
}

export interface CountRecord {
  id: string;
  campo: string;
  lote: string;
  cultivo: CropKey;
  fecha: string;
  /** File name only: on iOS the app's folder path changes with every update */
  dataFile?: string;
}

export interface CalibrationValues {
  /** Slider value 1..100 (legacy id_slider_centros, default 50 -> normalized 0.5) */
  distanceSlider: number;
  /** Slider value 10..100 (% of inter-row spacing covered by each furrow reading corridor) */
  readingAreaSlider: number;
  /** Slider value 0.25..3.0 (legacy id_slider_size, default 1.0) */
  sizeSlider: number;
}

export interface GpsCoords {
  lat: number;
  lon: number;
  available: boolean;
}

export interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'pending' | 'counted';
}

export interface ContourPolyline {
  /** SVG polygon points string "x1,y1 x2,y2 ..." in processing coords (480x640) */
  points: string;
  /** Crossing status in counting mode ('pending' = above yLine, 'counted' = crossed) */
  status?: 'pending' | 'counted';
}

export interface CountMetrics {
  countTotal: number;
  totalM: number;
  cantidadTotalXHect: number;
  densidadM2: number;
  densidadAcre: number;
  /** Surveyed area: walked meters x visible furrows x furrow spacing */
  superficieM2: number;
}

/** One counted plant, captured when it crosses the counting line (field-validation data only) */
export interface PlantRecord {
  furrow: 'left' | 'right';
  /** Position along the furrow, in px from the start of the count */
  posPx: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Plants this blob was counted as (above 1 only when splitMergedPlants is enabled) */
  plants: number;
  /** Area of the detected contour (px²), slightly inflated by the morphology steps */
  areaPx: number;
  /** Green pixels of the original mask inside the bounding box, before morphology */
  greenPx: number;
}

export interface PlantLog {
  /** Part of the walked distance estimated from speed because no plant was trackable */
  estimatedPx: number;
  /** Scale used for every measurement of the count */
  cmPerPx: number;
  /** Scale the hand-placed bars would have given, for comparison */
  barsCmPerPx: number;
  /** Measured furrow separation (px); 0 when there was not enough data */
  separationPx: number;
  /** Same in the upper and lower half of the image: they differ when the phone is tilted */
  separationTopPx: number;
  separationBottomPx: number;
  plants: PlantRecord[];
}

export interface FrameOverlayState {
  mode: 'calibrate' | 'count';
  width: number;
  height: number;
  yLine: number;
  xCentro: number;
  yCentro: number;
  xBarritas: number;
  corridorHalfWidth: number;
  leftCorridorMinX: number;
  leftCorridorMaxX: number;
  rightCorridorMinX: number;
  rightCorridorMaxX: number;
  anchoMin: number;
  areaMin: number;
  distEntreSurcosPX: number;
  boxes: BoundingBox[];
  contours: ContourPolyline[];
  metrics: CountMetrics;
  fps: number;
  /** Debug telemetry for orientation / resolution verification */
  debugFrameInfo?: string;
  /** Optional base64 mask preview when debug toggle is active */
  maskBase64?: string;
  /** Serialized `PlantLog`, present only on frames where the log changed */
  plantLogJson?: string;
}

export interface DebugSettings {
  enabled: boolean;
  showMask: boolean;
  /** When true, tall merged blobs (> 2x blue square) estimate multiple clustered plants */
  splitMergedPlants: boolean;
  /** Exact legacy default: 40 (iLowH_verde in pdi.py) */
  lowHCount: number;
  /** Exact legacy default: 20 (iLowH_amaVerde in pdi.py) */
  lowHCalibrate: number;
  /** Exact legacy default: 80 */
  highH: number;
  /** Exact legacy default: 50 */
  lowS: number;
  /** Exact legacy default: 50 */
  lowV: number;
  rotationOverride: 'auto' | '0deg' | '90deg' | '180deg' | '270deg';
}

export const DEFAULT_PROFILE: UserProfile = {
  empresa: '',
  nombre: '',
  campo: '',
  lote: '',
  cultivo: null,
  unidades: null,
  distEntreSurcosCM: '53',
  telefono: '',
  mail: '',
};

export const DEFAULT_CALIBRATION: CalibrationValues = {
  distanceSlider: 50,
  readingAreaSlider: 60,
  sizeSlider: 1.0,
};

export const DEFAULT_DEBUG_SETTINGS: DebugSettings = {
  enabled: false,
  showMask: false,
  splitMergedPlants: false,
  lowHCount: 25,
  lowHCalibrate: 25,
  highH: 80,
  lowS: 50,
  lowV: 50,
  rotationOverride: 'auto',
};

export const EMPTY_METRICS: CountMetrics = {
  countTotal: 0,
  totalM: 0,
  cantidadTotalXHect: 0,
  densidadM2: 0,
  densidadAcre: 0,
  superficieM2: 0,
};

export const EMPTY_PLANT_LOG: PlantLog = {
  estimatedPx: 0,
  cmPerPx: 0,
  barsCmPerPx: 0,
  separationPx: 0,
  separationTopPx: 0,
  separationBottomPx: 0,
  plants: [],
};
