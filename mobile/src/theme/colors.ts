/**
 * Chrome follows the mobile sketch: a deeper field green and warm off-white surfaces.
 * Camera measurement colors stay as in the legacy PDI overlay.
 */
export const COLORS = {
  primary: '#38c172',
  primaryDark: '#124F28',
  greenInk: '#0F3D1F',
  greenSoft: '#E7F4EB',
  onPrimary: '#FFFFFF',

  screenBg: '#F3F6F3',
  drawerBg: '#FFFFFF',
  sheet: '#FFFFFF',
  cameraIdleBg: '#123D20',
  controlsPanelBg: '#FFFFFF',

  dropdownItemBg: '#E7F4EB',
  dropdownItemText: '#0F3D1F',

  error: '#C2412D',

  textPrimary: '#17211B',
  textSecondary: '#5C6B61',
  border: '#DCE3DC',
  disabledBg: '#EEF1EE',
  disabledText: '#A3AEA6',

  // Camera overlays (Conteo.kv & pdi.py)
  gpsText: '#FF00FF', // text_color: 1, 0, 1, 1
  calibrationContour: '#F0A050', // BGR (80, 160, 240) -> RGB (240, 160, 80)
  furrowBar: '#FF0000', // BGR (0, 0, 255) -> Red
  sizeSquare: '#0000FF', // BGR (255, 0, 0) -> Blue
  tripwireLine: '#0000FF', // BGR (255, 0, 0) -> Blue (pdi.py color_RED in BGR)
  boxPending: '#FFFF00', // BGR (0, 255, 255) -> Yellow
  boxCounted: '#FF0000', // BGR (0, 0, 255) -> Red
  corridorLine: '#FFFFFF',
  corridorMask: '#08140C',
  counterBg: '#00FFFF', // Cyan box
  counterText: '#FFFFFF',
} as const;
