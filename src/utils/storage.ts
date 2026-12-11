import { SaveData } from '../types/game';

const STORAGE_KEY = 'camry_drift_saudi_save_v1';

export const DEFAULT_SAVE_DATA: SaveData = {
  vehicle: {
    variant: 'standard',
    color: 'white',
    hubcap: 'wakala',
    windowTint: 0.35,
    plateNumber: 'ح د س 2019',
  },
  settings: {
    language: 'ar',
    graphicsQuality: 'high',
    resolutionScale: 1.0,
    shadowsEnabled: true,
    antiAliasing: true,
    drawDistance: 720,
    targetFps: 60,
    cameraDistance: 6.0,
    cameraSensitivity: 1.0,
    steeringSensitivity: 1.0,
    gamepadDeadzone: 0.12,
    driftAssist: true,
    masterVolume: 0.8,
    engineVolume: 0.85,
    sfxVolume: 0.85,
    ambienceVolume: 0.55,
    uiVolume: 0.7,
    muted: false,
    timeOfDay: 'sunset',
    weather: 'clear',
  },
  records: {
    bestFreeDrift: 0,
    bestZoneScores: {},
    bestTimeAttack: {},
    totalDistanceKm: 0,
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      vehicle: { ...DEFAULT_SAVE_DATA.vehicle, ...(parsed.vehicle ?? {}) },
      settings: { ...DEFAULT_SAVE_DATA.settings, ...(parsed.settings ?? {}) },
      records: {
        ...DEFAULT_SAVE_DATA.records,
        ...(parsed.records ?? {}),
        bestZoneScores: { ...(parsed.records?.bestZoneScores ?? {}) },
        bestTimeAttack: { ...(parsed.records?.bestTimeAttack ?? {}) },
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private browsing failures gracefully
  }
}
