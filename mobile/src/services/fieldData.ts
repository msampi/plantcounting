/**
 * Per-plant data file used to validate the app against tape measurements in the field.
 * Kept apart from the client report: it is never attached to the regular share action.
 *
 * Semicolon-separated with decimal commas, so spreadsheets set to es-AR open it directly.
 */
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import type {
  CalibrationValues,
  CountMetrics,
  CountRecord,
  GpsCoords,
  PlantLog,
  PlantRecord,
  UserProfile,
} from '../types/app';
import { findDoubleSuspects, plantKey } from '../utils/doubles';
import { computeSpacingStats, type SpacingStats } from '../utils/spacing';
import { ensureDir, getTodayStamp } from './reports';

const { fs } = ReactNativeBlobUtil;

const DATA_FILE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})-Datos\.csv$/;
/** Counts saved before `dataFile` existed wrote their file within a moment of the record */
const MATCH_WINDOW_MS = 10000;

function getDataDir(): string {
  return `${fs.dirs.DocumentDir}/ConteoGyD/Datos`;
}

const COLUMNS = [
  'planta',
  'surco',
  'posicion_cm',
  'distancia_anterior_cm',
  'ancho_cm',
  'alto_cm',
  'area_contorno_cm2',
  'area_verde_cm2',
  'plantas_contadas',
  'centro_x_px',
  'sospecha_doble',
];

function num(value: number, decimals: number): string {
  return value.toFixed(decimals).replace('.', ',');
}

function text(value: string): string {
  return value.replace(/[;\r\n]/g, ' ');
}

function optionalNum(value: number | null, decimals: number): string {
  return value === null ? '' : num(value, decimals);
}

function spacingLines(prefix: string, stats: SpacingStats): string[] {
  return [
    `espaciamiento_${prefix}_cm;${optionalNum(stats.averageCm, 1)}`,
    `cv_${prefix}_pct;${optionalNum(stats.cvPercent, 1)}`,
  ];
}

function furrowRows(
  log: PlantLog,
  furrow: PlantRecord['furrow'],
  suspects: Set<string>,
): string[] {
  const label = furrow === 'left' ? 'izquierdo' : 'derecho';
  const cm = log.cmPerPx;
  const sorted = log.plants.filter((p) => p.furrow === furrow).sort((a, b) => a.posPx - b.posPx);
  return sorted.map((p, i) => {
    return [
      String(i + 1),
      label,
      num(p.posPx * cm, 1),
      i === 0 ? '' : num((p.posPx - sorted[i - 1].posPx) * cm, 1),
      num(p.w * cm, 1),
      num(p.h * cm, 1),
      num(p.areaPx * cm * cm, 1),
      num(p.greenPx * cm * cm, 1),
      String(p.plants),
      num(p.x + p.w / 2, 1),
      suspects.has(plantKey(p)) ? '1' : '0',
    ].join(';');
  });
}

export function buildFieldDataCsv(
  profile: UserProfile,
  metrics: CountMetrics,
  log: PlantLog,
  gps: GpsCoords,
  calibration: CalibrationValues,
): string {
  const spacing = computeSpacingStats(log.plants, log.cmPerPx);
  const doubles = findDoubleSuspects(log.plants, log.cmPerPx);
  const suspectKeys = new Set(doubles.suspects.map((plant) => plantKey(plant)));
  const lines = [
    `campo;${text(profile.campo)}`,
    `lote;${text(profile.lote)}`,
    `cultivo;${profile.cultivo ?? ''}`,
    `fecha;${new Date().toISOString()}`,
    `gps;${gps.available ? `${gps.lat} ${gps.lon}` : ''}`,
    `distancia_entre_surcos_cm;${profile.distEntreSurcosCM.replace('.', ',')}`,
    `plantas;${metrics.countTotal}`,
    `metros;${num(metrics.totalM, 2)}`,
    `metros_estimados;${num((log.estimatedPx * log.cmPerPx) / 100, 2)}`,
    `superficie_m2;${num(metrics.superficieM2, 2)}`,
    `plantas_por_ha;${Math.round(metrics.cantidadTotalXHect)}`,
    ...spacingLines('promedio', spacing.all),
    ...spacingLines('izquierdo', spacing.left),
    ...spacingLines('derecho', spacing.right),
    `area_verde_mediana_cm2;${optionalNum(doubles.medianCm2, 1)}`,
    `area_verde_desvio_cm2;${optionalNum(doubles.sdCm2, 1)}`,
    `sospechas_doble;${doubles.suspects.length}`,
    `ajuste_distancia;${calibration.distanceSlider}`,
    `ajuste_area_lectura;${calibration.readingAreaSlider}`,
    `ajuste_tamano_planta;${num(calibration.sizeSlider, 2)}`,
    `escala_origen;${log.separationPx > 0 ? 'surcos' : 'barras'}`,
    `escala_cm_por_px;${num(log.cmPerPx, 4)}`,
    `escala_barras_cm_por_px;${num(log.barsCmPerPx, 4)}`,
    `separacion_surcos_px;${num(log.separationPx, 1)}`,
    `separacion_arriba_px;${num(log.separationTopPx, 1)}`,
    `separacion_abajo_px;${num(log.separationBottomPx, 1)}`,
    '',
    COLUMNS.join(';'),
    ...furrowRows(log, 'left', suspectKeys),
    ...furrowRows(log, 'right', suspectKeys),
  ];
  return `${lines.join('\n')}\n`;
}

export async function saveFieldData(
  profile: UserProfile,
  metrics: CountMetrics,
  log: PlantLog,
  gps: GpsCoords,
  calibration: CalibrationValues,
): Promise<string> {
  const dataDir = getDataDir();
  await ensureDir(`${fs.dirs.DocumentDir}/ConteoGyD`);
  await ensureDir(dataDir);

  const now = new Date();
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join('');
  const path = `${dataDir}/${getTodayStamp()}-${time}-Datos.csv`;
  await fs.writeFile(path, buildFieldDataCsv(profile, metrics, log, gps, calibration), 'utf8');
  return path;
}

/** Path of the data file of a past count, or `null` when it has none. */
export async function findFieldData(record: CountRecord): Promise<string | null> {
  const dataDir = getDataDir();
  if (record.dataFile) {
    const path = `${dataDir}/${record.dataFile}`;
    return (await fs.exists(path)) ? path : null;
  }
  if (!(await fs.exists(dataDir))) {
    return null;
  }

  const recordTime = new Date(record.fecha).getTime();
  let best: string | null = null;
  let bestDiff = MATCH_WINDOW_MS;
  for (const name of await fs.ls(dataDir)) {
    const m = DATA_FILE_PATTERN.exec(name);
    if (!m) {
      continue;
    }
    const [year, month, day, hour, minute, second] = m.slice(1).map(Number);
    const fileTime = new Date(year, month - 1, day, hour, minute, second).getTime();
    const diff = Math.abs(fileTime - recordTime);
    if (diff <= bestDiff) {
      best = `${dataDir}/${name}`;
      bestDiff = diff;
    }
  }
  return best;
}

/** Opens the file in the system viewer, or the share sheet when no app can show a CSV. */
export async function openFieldData(path: string): Promise<void> {
  try {
    await ReactNativeBlobUtil.open.file(path, { mime: 'text/csv' });
  } catch {
    await shareFieldData(path);
  }
}

export async function shareFieldData(path: string): Promise<void> {
  try {
    await Share.open({
      title: 'Plant Counting G&D - Datos',
      urls: [`file://${path}`],
      failOnCancel: false,
    });
  } catch {
    // User dismissed share sheet
  }
}
