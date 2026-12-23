import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LegacyDialog } from './src/components/LegacyDialog';
import { NavigationDrawer, type DrawerAction } from './src/components/NavigationDrawer';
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
import { getCurrentLocation } from './src/services/gps';
import {
  generateLegacyReports,
  shareGeneratedReports,
  type GeneratedReportPaths,
} from './src/services/reports';
import { loadSavedCalibration, saveCalibration } from './src/services/storage';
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
  type ScreenName,
  type UserProfile,
} from './src/types/app';

type ActiveDialog =
  | { type: 'none' }
  | { type: 'gpsLoading' }
  | { type: 'gpsWarning' }
  | { type: 'confirmReport' }
  | { type: 'reportSuccess'; paths: GeneratedReportPaths }
  | { type: 'forgotPassword' }
  | { type: 'error'; message: string };

function plotProfileForUser(user: AuthUser, previous?: UserProfile): UserProfile {
  return {
    ...DEFAULT_PROFILE,
    ...profileFromAuth(user),
    distEntreSurcosCM: previous?.distEntreSurcosCM || DEFAULT_PROFILE.distEntreSurcosCM,
  };
}

export default function App() {
  const [language, setLanguage] = useState<Language>('es');
  const [booting, setBooting] = useState(true);
  const [authScreen, setAuthScreen] = useState<AuthScreenName>('Login');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState('');
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('Home');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [calibration, setCalibration] = useState<CalibrationValues>(DEFAULT_CALIBRATION);
  const [debugSettings, setDebugSettings] = useState<DebugSettings>(DEFAULT_DEBUG_SETTINGS);
  const [counts, setCounts] = useState<CountRecord[]>([]);

  const [isCameraPlaying, setIsCameraPlaying] = useState(false);
  const [isCounting, setIsCounting] = useState(false);
  const [lastMetrics, setLastMetrics] = useState<CountMetrics>(EMPTY_METRICS);
  const [gps, setGps] = useState<GpsCoords>({ lat: 0, lon: 0, available: false });
  const [dialog, setDialog] = useState<ActiveDialog>({ type: 'none' });

  const strings = STRINGS[language];

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [session, savedCal, history] = await Promise.all([
        loadSession(),
        loadSavedCalibration(),
        loadCountHistory(),
      ]);
      if (!mounted) return;
      setCalibration(savedCal);
      setCounts(history);
      if (session) {
        setAuthUser(session);
        setProfile(plotProfileForUser(session));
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
    setProfile(plotProfileForUser(user));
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
    setProfile(plotProfileForUser(result.user));
    setCurrentScreen('Home');
  }, [language]);

  const handleLogout = useCallback(async () => {
    stopCameraSession();
    await clearSession();
    setAuthUser(null);
    setAuthScreen('Login');
    setAuthError('');
    setProfile(DEFAULT_PROFILE);
    setDrawerOpen(false);
    setDialog({ type: 'none' });
  }, [stopCameraSession]);

  const handleDrawerSelect = useCallback(
    (action: DrawerAction) => {
      setDrawerOpen(false);
      if (action === 'Idioma') {
        setLanguage((prev) => (prev === 'es' ? 'en' : 'es'));
        return;
      }
      if (action === 'Salir') {
        handleLogout();
        return;
      }
      stopCameraSession();
      setCurrentScreen(action);
    },
    [handleLogout, stopCameraSession],
  );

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

  const persistFinishedCount = useCallback(async () => {
    if (!profile.cultivo) {
      return;
    }
    const next = await saveCountRecord({
      id: `${Date.now()}`,
      campo: profile.campo,
      lote: profile.lote,
      cultivo: profile.cultivo,
      fecha: new Date().toISOString(),
    });
    setCounts(next);
  }, [profile.campo, profile.cultivo, profile.lote]);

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
        await persistFinishedCount();
        setDialog({ type: 'confirmReport' });
      }
    },
    [isCounting, persistFinishedCount],
  );

  const handleConfirmGenerateReport = useCallback(() => {
    stopCameraSession();
    setCurrentScreen('Home');
    setDialog({ type: 'none' });
    runReportGeneration();
  }, [runReportGeneration, stopCameraSession]);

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

  const showNewCountAction = !!authUser && currentScreen === 'Home';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar backgroundColor={COLORS.primaryDark} barStyle="light-content" />

        <TopAppBar
          title={strings.appTitle}
          onMenuPress={authUser ? () => setDrawerOpen(true) : undefined}
          rightLabel={showNewCountAction ? strings.home.newCount : undefined}
          onRightPress={showNewCountAction ? handleNewCount : undefined}
        />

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
                <HomeScreen strings={strings} language={language} counts={counts} />
              )}

              {currentScreen === 'NuevoConteo' && (
                <UserScreen
                  strings={strings}
                  profile={profile}
                  onChangeProfile={setProfile}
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

        {authUser ? (
          <NavigationDrawer
            visible={drawerOpen}
            currentScreen={currentScreen}
            language={language}
            strings={strings}
            userEmail={authUser.email}
            onSelect={handleDrawerSelect}
            onClose={() => setDrawerOpen(false)}
          />
        ) : null}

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
