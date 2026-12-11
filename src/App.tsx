import { useCallback, useEffect, useRef, useState } from 'react';
import { GarageOverlay } from './components/GarageOverlay';
import { HUD } from './components/HUD';
import {
  ModeSelectModal,
  PauseModal,
  ResultsModal,
  SettingsModal,
  TitleScreen,
} from './components/Menus';
import { GameEngine } from './engine/GameEngine';
import { t } from './i18n/translations';
import {
  ChallengeResult,
  GameMode,
  GameSettings,
  SaveData,
  ScreenState,
  TelemetryState,
  VehicleConfig,
} from './types/game';
import { loadSaveData, persistSaveData } from './utils/storage';

const INITIAL_TELEMETRY: TelemetryState = {
  speedKmh: 0,
  rpm: 850,
  gear: 'N',
  steeringAngle: 0,
  driftAngleDeg: 0,
  isDrifting: false,
  currentDriftScore: 0,
  driftCombo: 1,
  driftDuration: 0,
  sessionDriftScore: 0,
  bestDriftScore: 0,
  headlightsOn: false,
  leftSignal: false,
  rightSignal: false,
  hazardsOn: false,
  braking: false,
  handbraking: false,
  surface: 'asphalt',
  districtId: 'boulevard',
  cameraMode: 'chase',
  driftAssist: true,
  playerX: 6,
  playerY: 0.04,
  playerZ: -180,
  playerYaw: 0,
  nearbyPoi: null,
  activeDriftZoneId: null,
  zoneScore: 0,
  zoneBest: 0,
  timeAttackActive: false,
  timeAttackRouteId: null,
  timeAttackElapsed: 0,
  timeAttackCheckpoint: 0,
  timeAttackTotalCheckpoints: 0,
  collisionFlash: 0,
  trafficPositions: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveDataRef = useRef<SaveData>(saveData);
  saveDataRef.current = saveData;

  const [screen, setScreen] = useState<ScreenState>('title');
  const prevScreenRef = useRef<ScreenState>('title');
  const [gameMode, setGameMode] = useState<GameMode>('free_roam');
  const lastChallengeSubIdRef = useRef<string | undefined>(undefined);

  const [showModes, setShowModes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [garageView, setGarageView] = useState<'exterior' | 'interior'>('exterior');
  const [result, setResult] = useState<ChallengeResult | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_TELEMETRY);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msgKey: string) => {
    const lang = saveDataRef.current.settings.language;
    const copy = t(lang) as unknown as Record<string, string>;
    setToastMsg(copy[msgKey] ?? msgKey);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  // Update HTML dir & lang attributes whenever language changes
  useEffect(() => {
    document.documentElement.lang = saveData.settings.language;
    document.documentElement.dir = saveData.settings.language === 'ar' ? 'rtl' : 'ltr';
  }, [saveData.settings.language]);

  // Persist saveData cleanly
  useEffect(() => {
    persistSaveData(saveData);
  }, [saveData]);

  // Mount Three.js GameEngine once in isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = saveDataRef.current;
    const engine = new GameEngine(
      container,
      initial.vehicle,
      initial.settings,
      initial.records,
      {
        onTelemetry: (nextTel) => setTelemetry(nextTel),
        onEnterGarage: () => {
          prevScreenRef.current = 'playing';
          setGarageView('exterior');
          setScreen('garage');
          engine.setScreenState('garage');
        },
        onPausePressed: () => {
          setScreen('paused');
          engine.setScreenState('paused');
        },
        onChallengeComplete: (res) => {
          setResult(res);
          setScreen('results');
          engine.setScreenState('results');
        },
        onSaveRecord: (type, key, value) => {
          setSaveData((prev) => {
            const nextRecords = { ...prev.records };
            if (type === 'free_drift') {
              nextRecords.bestFreeDrift = Math.max(nextRecords.bestFreeDrift, value);
            } else if (type === 'drift_zone') {
              nextRecords.bestZoneScores = {
                ...nextRecords.bestZoneScores,
                [key]: Math.max(nextRecords.bestZoneScores[key] ?? 0, value),
              };
            } else if (type === 'time_attack') {
              const cur = nextRecords.bestTimeAttack[key];
              nextRecords.bestTimeAttack = {
                ...nextRecords.bestTimeAttack,
                [key]: cur ? Math.min(cur, value) : value,
              };
            }
            return { ...prev, records: nextRecords };
          });
        },
        onToggleMute: () => {
          setSaveData((prev) => {
            const nextSettings: GameSettings = {
              ...prev.settings,
              muted: !prev.settings.muted,
            };
            engine.applySettings(nextSettings);
            return { ...prev, settings: nextSettings };
          });
        },
        onToggleAssist: () => {
          setSaveData((prev) => {
            const nextSettings: GameSettings = {
              ...prev.settings,
              driftAssist: !prev.settings.driftAssist,
            };
            engine.applySettings(nextSettings);
            return { ...prev, settings: nextSettings };
          });
        },
        onToast: showToast,
      }
    );

    engineRef.current = engine;
    return () => {
      window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Title Screen Enter/Space quick-start
  useEffect(() => {
    if (screen !== 'title' || showModes || showSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        e.preventDefault();
        handleStartMode('free_roam');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleStartMode = (mode: GameMode, subId?: string) => {
    setShowModes(false);
    setResult(null);
    setGameMode(mode);
    lastChallengeSubIdRef.current = subId;
    setScreen('playing');
    engineRef.current?.startMode(mode, subId);
  };

  const handleVehicleChange = (nextVehicle: VehicleConfig) => {
    setSaveData((prev) => ({ ...prev, vehicle: nextVehicle }));
    engineRef.current?.applyVehicleConfig(nextVehicle);
  };

  const handleSettingsChange = (nextSettings: GameSettings) => {
    setSaveData((prev) => ({ ...prev, settings: nextSettings }));
    engineRef.current?.applySettings(nextSettings);
  };

  const openGarage = (fromScreen: ScreenState) => {
    prevScreenRef.current = fromScreen;
    setShowModes(false);
    setShowSettings(false);
    setGarageView('exterior');
    setScreen('garage');
    engineRef.current?.setScreenState('garage');
  };

  const handleResume = () => {
    setShowModes(false);
    setShowSettings(false);
    setScreen('playing');
    engineRef.current?.setScreenState('playing');
    engineRef.current?.sound.unlock();
  };

  const lang = saveData.settings.language;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0d11]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen */}
      {screen === 'title' && !showModes && !showSettings && (
        <TitleScreen
          lang={lang}
          vehicle={saveData.vehicle}
          onPlayFreeRoam={() => handleStartMode('free_roam')}
          onOpenModes={() => {
            engineRef.current?.sound.unlock();
            setShowModes(true);
          }}
          onOpenGarage={() => openGarage('title')}
          onOpenSettings={() => {
            engineRef.current?.sound.unlock();
            setShowSettings(true);
          }}
          onToggleLanguage={() =>
            handleSettingsChange({
              ...saveData.settings,
              language: lang === 'ar' ? 'en' : 'ar',
            })
          }
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && (
        <HUD
          telemetry={telemetry}
          lang={lang}
          gameMode={gameMode}
          muted={saveData.settings.muted}
          toastText={toastMsg}
          onPause={() => {
            setScreen('paused');
            engineRef.current?.setScreenState('paused');
          }}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onResetCar={() => engineRef.current?.resetVehicle()}
          onToggleMute={() =>
            handleSettingsChange({
              ...saveData.settings,
              muted: !saveData.settings.muted,
            })
          }
          onToggleAssist={() =>
            handleSettingsChange({
              ...saveData.settings,
              driftAssist: !saveData.settings.driftAssist,
            })
          }
          onOpenGarage={() => openGarage('playing')}
        />
      )}

      {/* Interactive 3D Garage Overlay */}
      {screen === 'garage' && (
        <GarageOverlay
          config={saveData.vehicle}
          lang={lang}
          garageView={garageView}
          onToggleView={() => {
            const next = garageView === 'exterior' ? 'interior' : 'exterior';
            setGarageView(next);
            engineRef.current?.setGarageView(next);
          }}
          onChange={handleVehicleChange}
          onSaveAndDrive={() => {
            if (prevScreenRef.current === 'title') {
              handleStartMode('free_roam');
            } else {
              handleResume();
            }
          }}
          onBack={() => {
            const backTo = prevScreenRef.current;
            setScreen(backTo);
            engineRef.current?.setScreenState(backTo);
          }}
        />
      )}

      {/* Pause Menu */}
      {screen === 'paused' && !showModes && !showSettings && (
        <PauseModal
          lang={lang}
          onResume={handleResume}
          onRestartChallenge={() =>
            handleStartMode(gameMode, lastChallengeSubIdRef.current)
          }
          onOpenGarage={() => openGarage('paused')}
          onOpenModes={() => setShowModes(true)}
          onOpenSettings={() => setShowSettings(true)}
          onExitToMenu={() => {
            setScreen('title');
            engineRef.current?.setScreenState('title');
          }}
        />
      )}

      {/* Challenge Results Modal */}
      {screen === 'results' && result && (
        <ResultsModal
          lang={lang}
          result={result}
          onTryAgain={() =>
            handleStartMode(gameMode, lastChallengeSubIdRef.current)
          }
          onContinueRoam={() => {
            setResult(null);
            setGameMode('free_roam');
            setScreen('playing');
            engineRef.current?.setScreenState('playing');
          }}
        />
      )}

      {/* Mode Selector Modal */}
      {showModes && (
        <ModeSelectModal
          lang={lang}
          records={saveData.records}
          onSelectMode={handleStartMode}
          onClose={() => setShowModes(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={saveData.settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
