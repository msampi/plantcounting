/**
 * Exact Material Green 600 palette and colors extracted from legacy
 * `Conteo.kv` and `main.py` (`PlantCensus-v2.1.apk`).
 */
export const COLORS = {
  // KivyMD theme_cls.primary_palette = "Green", primary_hue = "600"
  primary: '#43A047', // (0.263, 0.627, 0.278)
  primaryDark: '#2E7D32',
  onPrimary: '#FFFFFF',

  // Backgrounds
  screenBg: '#FAFAFA',
  drawerBg: '#FFFFFF',
  cameraIdleBg: '#009900', // rgba: 0, 0.6, 0, 1 in Conteo.kv
  controlsPanelBg: '#CCCCCC', // rgba: 0.8, 0.8, 0.8, 1 in Conteo.kv

  // Dropdown buttons (Conteo.kv: md_bg_color: .7, 1, 0, 1)
  dropdownItemBg: '#B3FF00',
  dropdownItemText: '#000000',

  // Validation error highlight (main.py: md_bg_color = (1, 0, 0, 1))
  error: '#FF0000',

  // Text & borders
  textPrimary: '#212121',
  textSecondary: '#616161',
  border: '#BDBDBD',
  disabledBg: '#9E9E9E',
  disabledText: '#E0E0E0',

  // Camera overlays (Conteo.kv & pdi.py)
  gpsText: '#FF00FF', // text_color: 1, 0, 1, 1
  calibrationContour: '#F0A050', // BGR (80, 160, 240) -> RGB (240, 160, 80)
  furrowBar: '#FF0000', // BGR (0, 0, 255) -> Red
  sizeSquare: '#0000FF', // BGR (255, 0, 0) -> Blue
  tripwireLine: '#0000FF', // BGR (255, 0, 0) -> Blue (pdi.py color_RED in BGR)
  boxPending: '#FFFF00', // BGR (0, 255, 255) -> Yellow
  boxCounted: '#FF0000', // BGR (0, 0, 255) -> Red
  counterBg: '#00FFFF', // Cyan box
  counterText: '#FFFFFF',
} as const;
