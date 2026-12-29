/**
 * Generates exact legacy `.txt` and `.kml` reports inside the app's Documents/ConteoGyD folder
 * (modern Scoped Storage safe on Android & visible in iOS Files app) + native Share Sheet export.
 */
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import { STRINGS } from '../i18n/strings';
import type { CountMetrics, GpsCoords, Language, UserProfile } from '../types/app';

const { fs } = ReactNativeBlobUtil;

export async function ensureDir(dir: string): Promise<void> {
  const exists = await fs.exists(dir);
  if (!exists) {
    await fs.mkdir(dir);
  }
}

export interface GeneratedReportPaths {
  txtPath: string;
  kmlPath: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getTodayStamp(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function generateLegacyReports(
  profile: UserProfile,
  metrics: CountMetrics,
  gps: GpsCoords,
  language: Language,
): Promise<GeneratedReportPaths> {
  const rootDir = `${fs.dirs.DocumentDir}/ConteoGyD`;
  const reportsDir = `${rootDir}/Reportes`;
  const kmlDir = `${rootDir}/Ubicaciones`;

  await ensureDir(rootDir);
  await ensureDir(reportsDir);
  await ensureDir(kmlDir);

  const today = getTodayStamp();
  const txtPath = `${reportsDir}/${today}-Reportes.txt`;
  const kmlPath = `${kmlDir}/${today}-Reportes.kml`;

  const dict = STRINGS[language];
  const cropLabel = profile.cultivo ? dict.user.crops[profile.cultivo] : '';
  const unitLabel = profile.unidades ? dict.user.units[profile.unidades] : '';

  let densityLine = '';
  let kmlUnitText = '';
  if (profile.unidades === 'hectares') {
    const val = Math.round(metrics.cantidadTotalXHect);
    densityLine = `Cantidad de Plantas por Hectárea: ${val}\n`;
    kmlUnitText = `Unidades/hectarea: ${val}`;
  } else if (profile.unidades === 'sqMeters') {
    const val = Math.round(metrics.densidadM2);
    densityLine = `Cantidad de Plantas por Metros²: ${val}\n`;
    kmlUnitText = `Unidades/metros²: ${val}`;
  } else if (profile.unidades === 'acres') {
    const val = Math.round(metrics.densidadAcre);
    densityLine = `Cantidad de Plantas por Acre: ${val}\n`;
    kmlUnitText = `Unidades/acres: ${val}`;
  }

  const txtExists = await fs.exists(txtPath);
  if (!txtExists) {
    await fs.writeFile(txtPath, '** Informes de Conteos realizados **\n\n', 'utf8');
  }

  const entry =
    `Nombre de la Empresa: ${profile.empresa}\n` +
    `Nombre del Usuario: ${profile.nombre}\n` +
    `Nombre del campo: ${profile.campo}\n` +
    `Nombre del lote: ${profile.lote}\n` +
    `Localización GPS (LAT, LONG): ${gps.lat}, ${gps.lon}\n` +
    `Tipo de cultivo: ${cropLabel}\n` +
    `Unidad de cálculo: ${unitLabel}\n` +
    `Distancia entre surcos: ${profile.distEntreSurcosCM} centímetros\n` +
    `Cantidad de Plantas total: ${metrics.countTotal}\n` +
    `Cantidad de metros totales: ${metrics.totalM.toFixed(2)} metros\n` +
    `Superficie relevada: ${metrics.superficieM2.toFixed(1)} m²\n` +
    densityLine +
    `Fecha del conteo: ${new Date().toISOString().replace('T', ' ').slice(0, 19)}\n` +
    `E-mail de contacto: ${profile.mail}\n` +
    `Teléfono de contacto: ${profile.telefono}\n\n`;

  await fs.appendFile(txtPath, entry, 'utf8');

  // KML placemark matching legacy pykml output in main.py:430-448
  const placemarkName = escapeXml(`${profile.campo} - ${profile.lote}`);
  const placemarkDesc = escapeXml(
    `Empresa: ${profile.empresa} - Campo: ${profile.campo} - Lote: ${profile.lote} - Cultivo: ${cropLabel} - ${kmlUnitText}`,
  );
  const placemarkXml =
    `    <Placemark>\n` +
    `      <name>${placemarkName}</name>\n` +
    `      <description>${placemarkDesc}</description>\n` +
    `      <Point>\n` +
    `        <coordinates>${gps.lon},${gps.lat}</coordinates>\n` +
    `      </Point>\n` +
    `    </Placemark>\n`;

  const kmlExists = await fs.exists(kmlPath);
  if (!kmlExists) {
    const kmlDoc =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<kml xmlns="http://www.opengis.net/kml/2.2">\n` +
      `  <Document>\n` +
      `    <name>Reportes de Conteo</name>\n` +
      placemarkXml +
      `  </Document>\n` +
      `</kml>\n`;
    await fs.writeFile(kmlPath, kmlDoc, 'utf8');
  } else {
    const existing = await fs.readFile(kmlPath, 'utf8');
    const updated = existing.replace('  </Document>', `${placemarkXml}  </Document>`);
    await fs.writeFile(kmlPath, updated, 'utf8');
  }

  return { txtPath, kmlPath };
}

export async function shareGeneratedReports(paths: GeneratedReportPaths): Promise<void> {
  try {
    await Share.open({
      title: 'Plant Counting G&D - Reportes',
      urls: [`file://${paths.txtPath}`, `file://${paths.kmlPath}`],
      failOnCancel: false,
    });
  } catch {
    // User dismissed share sheet
  }
}
