export type VehicleVariant = 'standard' | 'grande';
export type VehicleColor = 'white' | 'black';
export type HubcapStyle = 'sooh' | 'wakala';

export type GameMode =
  | 'free_roam'
  | 'free_drift'
  | 'drift_zones'
  | 'time_attack'
  | 'garage_drift';

export type ScreenState = 'title' | 'playing' | 'garage' | 'paused' | 'results';

export type CameraMode = 'chase' | 'cockpit' | 'dashboard' | 'front';

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type WeatherType = 'clear' | 'cloudy' | 'rain';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type Language = 'ar' | 'en';

export type SurfaceType = 'asphalt' | 'concrete' | 'sand' | 'offroad';

export interface VehicleConfig {
  variant: VehicleVariant;
  color: VehicleColor;
  hubcap: HubcapStyle;
  windowTint: number; // 0 (clear) to 0.75 (dark Saudi shade)
  plateNumber: string;
}

export interface GameSettings {
  language: Language;
  graphicsQuality: GraphicsQuality;
  resolutionScale: number; // 0.6 to 1.0
  shadowsEnabled: boolean;
  antiAliasing: boolean;
  drawDistance: number; // 300 to 900
  targetFps: 30 | 60 | 120;
  cameraDistance: number; // 4.8 to 8.5
  cameraSensitivity: number; // 0.4 to 2.0
  steeringSensitivity: number; // 0.5 to 1.8
  gamepadDeadzone: number; // 0.05 to 0.3
  driftAssist: boolean;
  masterVolume: number; // 0 to 1
  engineVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  ambienceVolume: number; // 0 to 1
  uiVolume: number; // 0 to 1
  muted: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
}

export interface SaveRecords {
  bestFreeDrift: number;
  bestZoneScores: Record<string, number>;
  bestTimeAttack: Record<string, number>; // seconds
  totalDistanceKm: number;
}

export interface SaveData {
  vehicle: VehicleConfig;
  settings: GameSettings;
  records: SaveRecords;
}

export interface DriftZoneDef {
  id: string;
  nameEn: string;
  nameAr: string;
  centerX: number;
  centerZ: number;
  radius: number;
  targetScore: number;
  isGarage?: boolean;
}

export interface TimeAttackRouteDef {
  id: string;
  nameEn: string;
  nameAr: string;
  checkpoints: Array<{ x: number; y: number; z: number }>;
  parTime: number;
}

export interface WorldPOI {
  id: string;
  type: 'garage' | 'gas_station' | 'drift_zone' | 'parking_garage' | 'time_attack' | 'landmark';
  nameEn: string;
  nameAr: string;
  x: number;
  z: number;
}

export interface DistrictDef {
  id: string;
  nameEn: string;
  nameAr: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
}

export interface TelemetryState {
  speedKmh: number;
  rpm: number; // 800..7000
  gear: string; // 'R', 'N', '1'..'6'
  steeringAngle: number; // radians
  driftAngleDeg: number;
  isDrifting: boolean;
  currentDriftScore: number;
  driftCombo: number;
  driftDuration: number;
  sessionDriftScore: number;
  bestDriftScore: number;
  headlightsOn: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hazardsOn: boolean;
  braking: boolean;
  handbraking: boolean;
  surface: SurfaceType;
  districtId: string;
  cameraMode: CameraMode;
  driftAssist: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  nearbyPoi: WorldPOI | null;
  activeDriftZoneId: string | null;
  zoneScore: number;
  zoneBest: number;
  timeAttackActive: boolean;
  timeAttackRouteId: string | null;
  timeAttackElapsed: number;
  timeAttackCheckpoint: number;
  timeAttackTotalCheckpoints: number;
  collisionFlash: number;
  trafficPositions: Array<{ x: number; z: number }>;
}

export interface ChallengeResult {
  type: 'drift_zone' | 'time_attack' | 'garage_drift';
  titleEn: string;
  titleAr: string;
  scoreOrTime: number;
  isNewBest: boolean;
  previousBest: number;
  unit: 'pts' | 'sec';
}
