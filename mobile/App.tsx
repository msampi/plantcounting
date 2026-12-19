import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LegacyDialog } from './src/components/LegacyDialog';
import { NavigationDrawer, type DrawerAction } from './src/components/NavigationDrawer';
import { TopAppBar } from './src/components/TopAppBar';
import { STRINGS } from './src/i18n/strings';
import { InfoScreen } from './src/screens/InfoScreen';
import { ProcessScreen } from './src/screens/ProcessScreen';
import { UserScreen } from './src/screens/UserScreen';
import { getCurrentLocation } from './src/services/gps';
import {
  generateLegacyReports,
  shareGeneratedReports,
  type GeneratedReportPaths,
} from './src/services/reports';
import {
  loadSavedCalibration,
  loadSavedProfile,
  saveCalibration,
  saveProfile,
} from './src/services/storage';
import { COLORS } from './src/theme/colors';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_DEBUG_SETTINGS,
  DEFAULT_PROFILE,
  EMPTY_METRICS,
  type CalibrationValues,
  type CountMetrics,
  type DebugSettings,
  type GpsCoords,
  type Language,
  type ScreenName,
  type UserProfile,
} from './src/types/app';

type ActiveDialog =
  | { type: 'none' }
  | { type: 'gpsLoading' }
  | { type: 'gpsWarning' }
  | { type: 'confirmReport' }
  | { type: 'reportSuccess'; paths: GeneratedReportPaths }
  | { type: 'error'; message: string };

export default function App() {
  const [language, setLanguage] = useState<Language>('es');
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('Procesar');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isValidated, setIsValidated] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationValues>(DEFAULT_CALIBRATION);
  const [debugSettings, setDebugSettings] = useState<DebugSettings>(DEFAULT_DEBUG_SETTINGS);

  const [isCameraPlaying, setIsCameraPlaying] = useState(false);
  const [isCounting, setIsCounting] = useState(false);
  const [hasCompletedCount, setHasCompletedCount] = useState(false);
  const [lastMetrics, setLastMetrics] = useState<CountMetrics>(EMPTY_METRICS);
  const [gps, setGps] = useState<GpsCoords>({ lat: 0, lon: 0, available: false });
  const [dialog, setDialog] = useState<ActiveDialog>({ type: 'none' });

  const strings = STRINGS[language];

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [savedProfile, savedCal] = await Promise.all([
        loadSavedProfile(),
        loadSavedCalibration(),
      ]);
      if (!mounted) return;
      setProfile(savedProfile);
      setCalibration(savedCal);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleChangeCalibration = useCallback((next: CalibrationValues) => {
    setCalibration(next);
    saveCalibration(next);
  }, []);

  const handleChangeProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    setIsValidated(false);
  }, []);

  const handleValidateProfile = useCallback(async () => {
    setIsValidated(true);
    await saveProfile(profile);
  }, [profile]);

  const handleDrawerSelect = useCallback((action: DrawerAction) => {
    setDrawerOpen(false);
    if (action === 'Idioma') {
      setLanguage((prev) => (prev === 'es' ? 'en' : 'es'));
      return;
    }
    if (action === 'Salir') {
      setIsCounting(false);
      setIsCameraPlaying(false);
      if (Platform.OS === 'android') {
        BackHandler.exitApp();
      }
      return;
    }
    if (action !== 'Procesar') {
      setIsCounting(false);
      setIsCameraPlaying(false);
    }
    setCurrentScreen(action);
  }, []);

  const handleToggleCamera = useCallback(() => {
    setIsCameraPlaying((prev) => {
      if (prev) {
        setIsCounting(false);
        return false;
      }
      return true;
    });
  }, []);

  const runReportGeneration = useCallback(async () => {
    setDialog({ type: 'gpsLoading' });
    const loc = await getCurrentLocation();
    const finalCoords = loc.available ? loc : gps;
    if (loc.available) {
      setGps(loc);
    }

    try {
      const paths = await generateLegacyReports(profile, lastMetrics, finalCoords, language);
      setDialog({ type: 'reportSuccess', paths });
    } catch (err) {
      setDialog({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, [gps, language, profile, lastMetrics]);

  const handleToggleCount = useCallback(
    async (latestFromOverlay: CountMetrics) => {
      if (!isCounting) {
        setDialog({ type: 'gpsLoading' });
        const loc = await getCurrentLocation();
        if (loc.available) {
          setGps(loc);
          setDialog({ type: 'none' });
        } else {
          setDialog({ type: 'gpsWarning' });
        }
        setLastMetrics({ ...EMPTY_METRICS });
        setIsCounting(true);
      } else {
        setLastMetrics(latestFromOverlay);
        setIsCounting(false);
        setIsCameraPlaying(false);
        setHasCompletedCount(true);
        setDialog({ type: 'confirmReport' });
      }
    },
    [isCounting],
  );

  const handleConfirmGenerateReport = useCallback(() => {
    setDialog({ type: 'none' });
    if (isValidated) {
      runReportGeneration();
    } else {
      // Exact legacy flow: if user hasn't validated profile yet, navigate to Usuario screen
      setCurrentScreen('Usuario');
    }
  }, [isValidated, runReportGeneration]);

  const parsedFurrowCm = parseInt(profile.distEntreSurcosCM, 10);
  const distEntreSurcosCM =
    Number.isFinite(parsedFurrowCm) && parsedFurrowCm > 0 ? parsedFurrowCm : 53;

  const densityValue =
    profile.unidades === 'acres'
      ? lastMetrics.densidadAcre
      : profile.unidades === 'sqMeters'
        ? lastMetrics.densidadM2
        : lastMetrics.cantidadTotalXHect;

  const densityStatLabel =
    profile.unidades === 'acres'
      ? strings.dialogs.statPerAcre
      : profile.unidades === 'sqMeters'
        ? strings.dialogs.statPerM2
        : strings.dialogs.statPerHa;

  const formatStat = (val: number) =>
    Math.round(val).toLocaleString(language === 'es' ? 'es-AR' : 'en-US');

  const unitSummaryText =
    profile.unidades === 'acres'
      ? strings.dialogs.unitPerAcre(lastMetrics.densidadAcre)
      : profile.unidades === 'sqMeters'
        ? strings.dialogs.unitPerM2(lastMetrics.densidadM2)
        : strings.dialogs.unitPerHa(lastMetrics.cantidadTotalXHect);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar backgroundColor={COLORS.primaryDark} barStyle="light-content" />

      <TopAppBar title={strings.appTitle} onMenuPress={() => setDrawerOpen(true)} />

      <View style={styles.content}>
        {currentScreen === 'Procesar' && (
          <ProcessScreen
            strings={strings}
            calibration={calibration}
            distEntreSurcosCM={distEntreSurcosCM}
            isCameraPlaying={isCameraPlaying}
            isCounting={isCounting}
            gps={gps}
            debugSettings={debugSettings}
            onChangeCalibration={handleChangeCalibration}
            onChangeDebugSettings={setDebugSettings}
            onToggleCamera={handleToggleCamera}
            onToggleCount={handleToggleCount}
            onMetricsUpdate={setLastMetrics}
          />
        )}

        {currentScreen === 'Usuario' && (
          <UserScreen
            strings={strings}
            profile={profile}
            isValidated={isValidated}
            canGenerateReport={isValidated && hasCompletedCount}
            onChangeProfile={handleChangeProfile}
            onValidate={handleValidateProfile}
            onGenerateReport={runReportGeneration}
          />
        )}

        {currentScreen === 'Info' && <InfoScreen strings={strings} />}
      </View>

      <NavigationDrawer
        visible={drawerOpen}
        currentScreen={currentScreen}
        language={language}
        strings={strings}
        onSelect={handleDrawerSelect}
        onClose={() => setDrawerOpen(false)}
      />

      {/* Exact Legacy Dialogs */}
      <LegacyDialog
        visible={dialog.type === 'gpsLoading'}
        title={strings.dialogs.locatingTitle}
        message={strings.dialogs.locatingBody}
        actions={[]}
      />

      <LegacyDialog
        visible={dialog.type === 'gpsWarning'}
        title={strings.dialogs.gpsWarnTitle}
        message={strings.dialogs.gpsWarnBody}
        actions={[{ label: strings.dialogs.ok, onPress: () => setDialog({ type: 'none' }) }]}
      />

      <LegacyDialog
        visible={dialog.type === 'confirmReport'}
        title={strings.dialogs.makeReportTitle}
        message={dialog.type === 'confirmReport' ? strings.dialogs.countedLead(unitSummaryText) : ''}
        stats={
          dialog.type === 'confirmReport'
            ? [
                { value: formatStat(densityValue), label: densityStatLabel },
                { value: (lastMetrics.totalM ?? 0).toFixed(2), label: strings.dialogs.statMeters },
                { value: formatStat(lastMetrics.countTotal ?? 0), label: strings.dialogs.statPlants },
              ]
            : undefined
        }
        actions={[
          { label: strings.dialogs.cancel, onPress: () => setDialog({ type: 'none' }) },
          { label: strings.dialogs.generate, onPress: handleConfirmGenerateReport },
        ]}
      />

      <LegacyDialog
        visible={dialog.type === 'reportSuccess'}
        title={strings.dialogs.reportDoneTitle}
        message={
          dialog.type === 'reportSuccess'
            ? `${strings.dialogs.reportDoneBody}\n\n${dialog.paths.txtPath}`
            : ''
        }
        actions={
          dialog.type === 'reportSuccess'
            ? [
                {
                  label: strings.dialogs.share,
                  onPress: async () => {
                    await shareGeneratedReports(dialog.paths);
                  },
                },
                { label: strings.dialogs.ok, onPress: () => setDialog({ type: 'none' }) },
              ]
            : []
        }
      />

      <LegacyDialog
        visible={dialog.type === 'error'}
        title="Error"
        message={dialog.type === 'error' ? dialog.message : ''}
        actions={[{ label: strings.dialogs.ok, onPress: () => setDialog({ type: 'none' }) }]}
      />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
  },
  content: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
  },
});
