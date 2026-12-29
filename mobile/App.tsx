import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LegacyDialog } from './src/components/LegacyDialog';
import { TopAppBar } from './src/components/TopAppBar';
import { STRINGS } from './src/i18n/strings';
import { HomeScreen } from './src/screens/HomeScreen';
import { InfoScreen } from './src/screens/InfoScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ProcessScreen } from './src/screens/ProcessScreen';
import { RegisterScreen, type RegisterFormValues } from './src/screens/RegisterScreen';
import { UserScreen } from './src/screens/UserScreen';
import {
  clearSession,
  loadSession,
  loginWithPassword,
  profileFromAuth,
  registerAccount,
} from './src/services/auth';
import { loadCountHistory, saveCountRecord } from './src/services/counts';
import {
  findFieldData,
  openFieldData,
  saveFieldData,
  shareFieldData,
} from './src/services/fieldData';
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
  type AuthScreenName,
  type AuthUser,
  type CalibrationValues,
  type CountMetrics,
  type CountRecord,
  type DebugSettings,
  type GpsCoords,
  type Language,
  type PlantLog,
  type ScreenName,
  type UserProfile,
} from './src/types/app';
import { parseFurrowSpacing } from './src/utils/furrowSpacing';
import { findDoubleSuspects, type DoubleStats } from './src/utils/doubles';
import { computeSpacingStats, type CountSpacing } from './src/utils/spacing';

type ActiveDialog =
  | { type: 'none' }
  | { type: 'gpsLoading' }
  | { type: 'gpsWarning' }
  | { type: 'confirmReport' }
  | { type: 'reportSuccess'; paths: GeneratedReportPaths }
  | { type: 'noFieldData' }
  | { type: 'forgotPassword' }
  | { type: 'error'; message: string };

function parseFurrowSpacingCm(raw: string | undefined): number {
  return parseFurrowSpacing(raw) ?? 53;
}

function plotProfileForUser(user: AuthUser, previous?: UserProfile): UserProfile {
  const savedCm = parseFurrowSpacingCm(previous?.distEntreSurcosCM);
  return {
    ...DEFAULT_PROFILE,
    ...profileFromAuth(user),
    distEntreSurcosCM: String(savedCm),
  };
}

export default function App() {
  const [language, setLanguage] = useState<Language>('es');
  const [booting, setBooting] = useState(true);
  const [authScreen, setAuthScreen] = useState<AuthScreenName>('Login');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState('');
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('Home');
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [calibration, setCalibration] = useState<CalibrationValues>(DEFAULT_CALIBRATION);
  const [debugSettings, setDebugSettings] = useState<DebugSettings>(DEFAULT_DEBUG_SETTINGS);
  const [counts, setCounts] = useState<CountRecord[]>([]);

  const [isCameraPlaying, setIsCameraPlaying] = useState(false);
  const [isCounting, setIsCounting] = useState(false);
  const [lastMetrics, setLastMetrics] = useState<CountMetrics>(EMPTY_METRICS);
  const [lastSpacing, setLastSpacing] = useState<CountSpacing | null>(null);
  const [lastDoubles, setLastDoubles] = useState<DoubleStats | null>(null);
  const [gps, setGps] = useState<GpsCoords>({ lat: 0, lon: 0, available: false });
  const [fieldDataPath, setFieldDataPath] = useState<string | null>(null);
  const [dialog, setDialog] = useState<ActiveDialog>({ type: 'none' });

  const strings = STRINGS[language];

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [session, savedCal, history, savedProfile] = await Promise.all([
        loadSession(),
        loadSavedCalibration(),
        loadCountHistory(),
        loadSavedProfile(),
      ]);
      if (!mounted) return;
      setCalibration(savedCal);
      setCounts(history);
      if (session) {
        setAuthUser(session);
        setProfile(plotProfileForUser(session, savedProfile));
        setCurrentScreen('Home');
      }
      setBooting(false);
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
    saveProfile(next);
  }, []);

  const stopCameraSession = useCallback(() => {
    setIsCounting(false);
    setIsCameraPlaying(false);
  }, []);

  const goHome = useCallback(() => {
    stopCameraSession();
    setCurrentScreen('Home');
  }, [stopCameraSession]);

  const handleLogin = useCallback(async (email: string, password: string) => {
    const user = await loginWithPassword(email, password);
    if (!user) {
      setAuthError(STRINGS[language].auth.invalidCredentials);
      return;
    }
    setAuthError('');
    setAuthUser(user);
    const saved = await loadSavedProfile();
    setProfile(plotProfileForUser(user, saved));
    setCurrentScreen('Home');
  }, [language]);

  const handleRegister = useCallback(async (values: RegisterFormValues) => {
    const result = await registerAccount(values);
    if (!result.ok) {
      setAuthError(STRINGS[language].auth.emailTaken);
      return;
    }
    setAuthError('');
    setAuthUser(result.user);
    const saved = await loadSavedProfile();
    setProfile(plotProfileForUser(result.user, saved));
    setCurrentScreen('Home');
  }, [language]);

  const handleLogout = useCallback(async () => {
    stopCameraSession();
    await clearSession();
    setAuthUser(null);
    setAuthScreen('Login');
    setAuthError('');
    setProfile(DEFAULT_PROFILE);
    setDialog({ type: 'none' });
  }, [stopCameraSession]);

  const handleNewCount = useCallback(() => {
    if (!authUser) return;
    stopCameraSession();
    setProfile(plotProfileForUser(authUser, profile));
    setLastMetrics({ ...EMPTY_METRICS });
    setCurrentScreen('NuevoConteo');
  }, [authUser, profile, stopCameraSession]);

  const handleContinueToProcess = useCallback(() => {
    setCurrentScreen('Procesar');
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
      stopCameraSession();
      setCurrentScreen('Home');
      setDialog({ type: 'reportSuccess', paths });
    } catch (err) {
      setDialog({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, [gps, language, lastMetrics, profile, stopCameraSession]);

  const handleOpenCount = useCallback(async (record: CountRecord) => {
    let path: string | null = null;
    try {
      path = await findFieldData(record);
    } catch {
      path = null;
    }
    if (path) {
      await openFieldData(path);
    } else {
      setDialog({ type: 'noFieldData' });
    }
  }, []);

  const persistFinishedCount = useCallback(async (dataFile?: string) => {
    if (!profile.cultivo) {
      return;
    }
    const next = await saveCountRecord({
      id: `${Date.now()}`,
      campo: profile.campo,
      lote: profile.lote,
      cultivo: profile.cultivo,
      fecha: new Date().toISOString(),
      dataFile,
    });
    setCounts(next);
  }, [profile.campo, profile.cultivo, profile.lote]);

  const handleToggleCount = useCallback(
    async (latestFromOverlay: CountMetrics, plantLog: PlantLog) => {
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
        setLastSpacing(null);
        setLastDoubles(null);
        setFieldDataPath(null);
        setIsCounting(true);
      } else {
        setLastMetrics(latestFromOverlay);
        setLastSpacing(computeSpacingStats(plantLog.plants, plantLog.cmPerPx));
        setLastDoubles(findDoubleSuspects(plantLog.plants, plantLog.cmPerPx));
        setIsCounting(false);
        setIsCameraPlaying(false);
        let dataPath: string | null = null;
        try {
          dataPath = await saveFieldData(profile, latestFromOverlay, plantLog, gps, calibration);
        } catch {
          // Validation data is secondary: failing to write it must not block the report
        }
        setFieldDataPath(dataPath);
        await persistFinishedCount(dataPath?.split('/').pop());
        setDialog({ type: 'confirmReport' });
      }
    },
    [calibration, gps, isCounting, persistFinishedCount, profile],
  );

  const handleConfirmGenerateReport = useCallback(() => {
    stopCameraSession();
    setCurrentScreen('Home');
    setDialog({ type: 'none' });
    runReportGeneration();
  }, [runReportGeneration, stopCameraSession]);

  const distEntreSurcosCM = parseFurrowSpacingCm(profile.distEntreSurcosCM);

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

  const spacingNote = (() => {
    const stats = lastSpacing?.all;
    if (!stats || stats.averageCm === null) {
      return strings.dialogs.experimentalSpacingMissing;
    }
    const average = stats.averageCm.toLocaleString(language === 'es' ? 'es-AR' : 'en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const cv =
      stats.cvPercent === null
        ? '—'
        : `${stats.cvPercent.toLocaleString(language === 'es' ? 'es-AR' : 'en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} %`;
    return strings.dialogs.experimentalSpacing(average, cv);
  })();

  const doublesNote =
    lastDoubles && lastDoubles.medianCm2 !== null
      ? strings.dialogs.experimentalDoubles(lastDoubles.suspects.length)
      : strings.dialogs.experimentalDoublesMissing;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar backgroundColor={COLORS.primaryDark} barStyle="light-content" />

        {authUser ? (
          <TopAppBar
            title={strings.appTitle}
            language={language}
            helpActive={currentScreen === 'Info'}
            helpLabel={strings.menu.help}
            languageLabel={strings.menu.language}
            logoutLabel={strings.menu.logout}
            backLabel={strings.menu.back}
            onBackPress={currentScreen === 'NuevoConteo' ? goHome : undefined}
            onTitlePress={currentScreen !== 'NuevoConteo' ? goHome : undefined}
            onHelpPress={() => {
              stopCameraSession();
              setCurrentScreen('Info');
            }}
            onLanguagePress={() => setLanguage((prev) => (prev === 'es' ? 'en' : 'es'))}
            onLogoutPress={handleLogout}
          />
        ) : null}

        <View
          style={[
            styles.content,
            !authUser && authScreen === 'Login' && styles.authContent,
          ]}
        >
          {booting ? null : !authUser ? (
            authScreen === 'Login' ? (
              <LoginScreen
                strings={strings}
                errorMessage={authError}
                onLogin={handleLogin}
                onGoRegister={() => {
                  setAuthError('');
                  setAuthScreen('Register');
                }}
                onForgotPassword={() => setDialog({ type: 'forgotPassword' })}
              />
            ) : (
              <RegisterScreen
                strings={strings}
                errorMessage={authError}
                onRegister={handleRegister}
                onGoLogin={() => {
                  setAuthError('');
                  setAuthScreen('Login');
                }}
              />
            )
          ) : (
            <>
              {currentScreen === 'Home' && (
                <HomeScreen
                  strings={strings}
                  language={language}
                  counts={counts}
                  onNewCount={handleNewCount}
                  onOpenCount={handleOpenCount}
                />
              )}

              {currentScreen === 'NuevoConteo' && (
                <UserScreen
                  strings={strings}
                  profile={profile}
                  onChangeProfile={handleChangeProfile}
                  onContinue={handleContinueToProcess}
                />
              )}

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

              {currentScreen === 'Info' && <InfoScreen strings={strings} />}
            </>
          )}
        </View>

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
          message={
            dialog.type === 'confirmReport'
              ? `${strings.dialogs.countedLead(unitSummaryText)}\n\n${spacingNote}\n${doublesNote}`
              : ''
          }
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
            {
              label: strings.dialogs.cancel,
              onPress: () => {
                setDialog({ type: 'none' });
                goHome();
              },
            },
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
                  ...(fieldDataPath
                    ? [
                        {
                          label: strings.dialogs.fieldData,
                          onPress: () => {
                            shareFieldData(fieldDataPath);
                          },
                        },
                      ]
                    : []),
                  {
                    label: strings.dialogs.share,
                    onPress: async () => {
                      await shareGeneratedReports(dialog.paths);
                    },
                  },
                  {
                    label: strings.dialogs.ok,
                    onPress: () => {
                      setDialog({ type: 'none' });
                      goHome();
                    },
                  },
                ]
              : []
          }
        />

        <LegacyDialog
          visible={dialog.type === 'noFieldData'}
          title={strings.home.noDataTitle}
          message={strings.home.noDataBody}
          actions={[{ label: strings.dialogs.ok, onPress: () => setDialog({ type: 'none' }) }]}
        />

        <LegacyDialog
          visible={dialog.type === 'forgotPassword'}
          title={strings.auth.forgotPassword}
          message={strings.auth.forgotPasswordBody}
          actions={[{ label: strings.dialogs.ok, onPress: () => setDialog({ type: 'none' }) }]}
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
  authContent: {
    backgroundColor: COLORS.primaryDark,
  },
});
