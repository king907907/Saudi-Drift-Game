import React, { useState } from 'react';
import {
  Car,
  Compass,
  Flag,
  Flame,
  Gamepad2,
  Globe,
  Maximize2,
  Play,
  Settings,
  Sliders,
  Trophy,
  Volume2,
  Warehouse,
  X,
} from 'lucide-react';
import { DRIFT_ZONES, TIME_ATTACK_ROUTES } from '../engine/saudiWorld';
import { t } from '../i18n/translations';
import {
  ChallengeResult,
  GameMode,
  GameSettings,
  GraphicsQuality,
  Language,
  SaveRecords,
  TimeOfDay,
  VehicleConfig,
  WeatherType,
} from '../types/game';

interface TitleScreenProps {
  lang: Language;
  vehicle: VehicleConfig;
  onPlayFreeRoam: () => void;
  onOpenModes: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  vehicle,
  onPlayFreeRoam,
  onOpenModes,
  onOpenGarage,
  onOpenSettings,
  onToggleLanguage,
}) => {
  const copy = t(lang);
  const trimName =
    vehicle.variant === 'grande' ? copy.variantGrande : copy.variantStandard;
  const hubName =
    vehicle.hubcap === 'sooh' ? copy.hubcapSooh : copy.hubcapWakala;

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none"
    >
      {/* Top Bar: Language Toggle */}
      <div className="flex items-center justify-between">
        <div className="bg-[#0d1016]/90 border border-white/10 rounded-lg px-3.5 py-2 text-xs text-slate-300">
          <span>{trimName}</span>
          <span className="mx-2 text-slate-600">·</span>
          <span className="text-orange-400 font-semibold">{hubName}</span>
        </div>

        <button
          onClick={onToggleLanguage}
          className="pointer-events-auto flex items-center gap-2 bg-[#0d1016]/90 hover:border-orange-500/60 border border-white/15 rounded-lg px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
        >
          <Globe className="w-4 h-4 text-orange-400" />
          <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
        </button>
      </div>

      {/* Side-Aligned Title Lockup leaving center 3D Camry unobstructed */}
      <div className="my-auto max-w-md bg-[#0d1016]/92 border border-white/10 rounded-2xl p-6 sm:p-7 pointer-events-auto shadow-2xl">
        <div className="flex items-center gap-2.5 text-orange-400 text-xs font-semibold mb-2">
          <Car className="w-4 h-4" />
          <span>{copy.gameSubtitle}</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
          {copy.gameTitle}
        </h1>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onPlayFreeRoam}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-base transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{copy.play}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onOpenModes}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4 text-orange-400" />
              <span>{copy.gameModes}</span>
            </button>

            <button
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-orange-400" />
              <span>{copy.garage}</span>
            </button>
          </div>

          <button
            onClick={onOpenSettings}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-transparent hover:bg-white/[0.05] border border-white/10 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-400" />
            <span>{copy.settings}</span>
          </button>
        </div>
      </div>

      {/* Bottom Control Hint */}
      <div className="flex justify-center">
        <div className="bg-[#0d1016]/85 border border-white/10 rounded-lg px-4 py-2 text-xs text-slate-300 text-center">
          {copy.controlsHint}
        </div>
      </div>
    </div>
  );
};

interface ModeSelectModalProps {
  lang: Language;
  records: SaveRecords;
  onSelectMode: (mode: GameMode, subId?: string) => void;
  onClose: () => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  lang,
  records,
  onSelectMode,
  onClose,
}) => {
  const copy = t(lang);
  const [selectedZone, setSelectedZone] = useState(DRIFT_ZONES[0].id);
  const [selectedRoute, setSelectedRoute] = useState(TIME_ATTACK_ROUTES[0].id);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl bg-[#0d1016] border border-white/15 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-2xl font-bold text-white">
            {copy.gameModes}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Free Roam */}
          <button
            onClick={() => onSelectMode('free_roam')}
            className="text-start p-4 rounded-xl bg-white/[0.04] hover:border-orange-500 border border-white/10 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-orange-400 font-bold text-sm mb-1">
              <Compass className="w-4 h-4" />
              <span>{copy.freeRoam}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {copy.modeFreeRoamDesc}
            </p>
          </button>

          {/* Free Drift */}
          <button
            onClick={() => onSelectMode('free_drift')}
            className="text-start p-4 rounded-xl bg-white/[0.04] hover:border-orange-500 border border-white/10 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-orange-400 font-bold text-sm">
                <Flame className="w-4 h-4" />
                <span>{copy.modeFreeDrift}</span>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400">
                {copy.bestRecord}: {records.bestFreeDrift.toLocaleString()}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {copy.modeFreeDriftDesc}
            </p>
          </button>

          {/* Garage Drift */}
          <button
            onClick={() => onSelectMode('garage_drift')}
            className="text-start p-4 rounded-xl bg-white/[0.04] hover:border-orange-500 border border-white/10 transition-colors cursor-pointer md:col-span-2"
          >
            <div className="flex items-center gap-2 text-orange-400 font-bold text-sm mb-1">
              <Warehouse className="w-4 h-4" />
              <span>{copy.modeGarageDrift}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {copy.modeGarageDriftDesc}
            </p>
          </button>

          {/* Drift Zones */}
          <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-orange-400 font-bold text-sm mb-1">
                <Trophy className="w-4 h-4" />
                <span>{copy.modeDriftZones}</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">{copy.modeDriftZonesDesc}</p>
              <select
                value={selectedZone}
                onChange={(e) => setSelectedZone(e.target.value)}
                className="w-full bg-[#161b24] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                {DRIFT_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {lang === 'ar' ? z.nameAr : z.nameEn} ({copy.bestRecord}:{' '}
                    {(records.bestZoneScores[z.id] ?? 0).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => onSelectMode('drift_zones', selectedZone)}
              className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {copy.play}
            </button>
          </div>

          {/* Time Attack */}
          <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-orange-400 font-bold text-sm mb-1">
                <Flag className="w-4 h-4" />
                <span>{copy.modeTimeAttack}</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">{copy.modeTimeAttackDesc}</p>
              <select
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
                className="w-full bg-[#161b24] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                {TIME_ATTACK_ROUTES.map((r) => {
                  const best = records.bestTimeAttack[r.id];
                  return (
                    <option key={r.id} value={r.id}>
                      {lang === 'ar' ? r.nameAr : r.nameEn} ({copy.bestRecord}:{' '}
                      {best ? `${best.toFixed(2)}s` : copy.noRecord})
                    </option>
                  );
                })}
              </select>
            </div>
            <button
              onClick={() => onSelectMode('time_attack', selectedRoute)}
              className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {copy.play}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  lang: Language;
  onResume: () => void;
  onOpenGarage: () => void;
  onOpenModes: () => void;
  onOpenSettings: () => void;
  onRestartChallenge: () => void;
  onExitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  lang,
  onResume,
  onOpenGarage,
  onOpenModes,
  onOpenSettings,
  onRestartChallenge,
  onExitToMenu,
}) => {
  const copy = t(lang);
  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-[#0d1016] border border-white/15 rounded-2xl p-6 shadow-2xl flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold text-white text-center mb-2">
          {copy.paused}
        </h2>
        <button
          onClick={onResume}
          className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm cursor-pointer"
        >
          {copy.resume}
        </button>
        <button
          onClick={onRestartChallenge}
          className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white cursor-pointer"
        >
          {copy.restartChallenge}
        </button>
        <button
          onClick={onOpenGarage}
          className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white cursor-pointer"
        >
          {copy.garage}
        </button>
        <button
          onClick={onOpenModes}
          className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white cursor-pointer"
        >
          {copy.gameModes}
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white cursor-pointer"
        >
          {copy.settings}
        </button>
        <button
          onClick={onExitToMenu}
          className="w-full py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-sm font-semibold text-red-300 cursor-pointer"
        >
          {copy.exitToMenu}
        </button>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const copy = t(settings.language);
  const [tab, setTab] = useState<'graphics' | 'controls' | 'audio' | 'world'>('graphics');

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const applyQualityPreset = (q: GraphicsQuality) => {
    if (q === 'low') {
      update({
        graphicsQuality: 'low',
        resolutionScale: 0.75,
        shadowsEnabled: false,
        antiAliasing: false,
        drawDistance: 360,
      });
    } else if (q === 'medium') {
      update({
        graphicsQuality: 'medium',
        resolutionScale: 0.88,
        shadowsEnabled: true,
        antiAliasing: false,
        drawDistance: 500,
      });
    } else if (q === 'high') {
      update({
        graphicsQuality: 'high',
        resolutionScale: 1.0,
        shadowsEnabled: true,
        antiAliasing: true,
        drawDistance: 680,
      });
    } else {
      update({
        graphicsQuality: 'ultra',
        resolutionScale: 1.0,
        shadowsEnabled: true,
        antiAliasing: true,
        drawDistance: 900,
      });
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  return (
    <div
      dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-[#0d1016] border border-white/15 rounded-2xl p-6 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-bold text-white">
            {copy.settings}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 p-1 bg-white/5 rounded-xl mb-5">
          {[
            { id: 'graphics', label: copy.graphicsTab, icon: Maximize2 },
            { id: 'controls', label: copy.controlsTab, icon: Gamepad2 },
            { id: 'audio', label: copy.audioTab, icon: Volume2 },
            { id: 'world', label: copy.worldTab, icon: Globe },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="overflow-y-auto flex-1 space-y-4 pe-1">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  {copy.qualityPreset}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => applyQualityPreset(q)}
                      className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {copy[q]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.resolutionScale}</span>
                  <span className="font-mono-num text-orange-400">
                    {Math.round(settings.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.0}
                  step={0.05}
                  value={settings.resolutionScale}
                  onChange={(e) => update({ resolutionScale: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.drawDistance}</span>
                  <span className="font-mono-num text-orange-400">
                    {settings.drawDistance}m
                  </span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={900}
                  step={50}
                  value={settings.drawDistance}
                  onChange={(e) => update({ drawDistance: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => update({ shadowsEnabled: !settings.shadowsEnabled })}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    settings.shadowsEnabled
                      ? 'border-orange-500/60 bg-orange-500/10 text-white'
                      : 'border-white/10 bg-white/5 text-slate-400'
                  }`}
                >
                  <span>{copy.shadows}</span>
                  <span>{settings.shadowsEnabled ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={() => update({ antiAliasing: !settings.antiAliasing })}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    settings.antiAliasing
                      ? 'border-orange-500/60 bg-orange-500/10 text-white'
                      : 'border-white/10 bg-white/5 text-slate-400'
                  }`}
                >
                  <span>{copy.antiAliasing}</span>
                  <span>{settings.antiAliasing ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-300">{copy.targetFps}</span>
                <div className="flex gap-2">
                  {([30, 60, 120] as const).map((fps) => (
                    <button
                      key={fps}
                      onClick={() => update({ targetFps: fps })}
                      className={`px-3 py-1.5 rounded-lg border font-mono-num text-xs font-bold cursor-pointer ${
                        settings.targetFps === fps
                          ? 'bg-orange-500 text-slate-950 border-orange-500'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {fps}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={toggleFullscreen}
                className="w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                {copy.toggleFullscreen}
              </button>
            </>
          )}

          {tab === 'controls' && (
            <>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.steeringSensitivity}</span>
                  <span className="font-mono-num text-orange-400">
                    {settings.steeringSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={settings.steeringSensitivity}
                  onChange={(e) => update({ steeringSensitivity: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.cameraDistance}</span>
                  <span className="font-mono-num text-orange-400">
                    {settings.cameraDistance.toFixed(1)}m
                  </span>
                </div>
                <input
                  type="range"
                  min={4.6}
                  max={8.5}
                  step={0.2}
                  value={settings.cameraDistance}
                  onChange={(e) => update({ cameraDistance: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.cameraSensitivity}</span>
                  <span className="font-mono-num text-orange-400">
                    {settings.cameraSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(e) => update({ cameraSensitivity: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">{copy.gamepadDeadzone}</span>
                  <span className="font-mono-num text-orange-400">
                    {Math.round(settings.gamepadDeadzone * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.3}
                  step={0.01}
                  value={settings.gamepadDeadzone}
                  onChange={(e) => update({ gamepadDeadzone: Number(e.target.value) })}
                  className="w-full camry-slider"
                />
              </div>

              <button
                onClick={() => update({ driftAssist: !settings.driftAssist })}
                className={`w-full py-2.5 px-4 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  settings.driftAssist
                    ? 'border-orange-500 bg-orange-500/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                <span>{copy.driftAssistToggle}</span>
                <span>{settings.driftAssist ? 'ON' : 'OFF'}</span>
              </button>

              <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10 text-[11px] text-slate-300 leading-relaxed">
                <div className="font-bold text-white mb-1">{copy.keyBindingsTitle}</div>
                <div>{copy.controlsHint}</div>
                <div className="mt-1 text-slate-400">
                  L: Headlights · Q/E: Signals · H: Horn · R: Reset · T: Assist · M: Mute
                </div>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              {[
                { key: 'masterVolume', label: copy.masterVolume },
                { key: 'engineVolume', label: copy.engineVolume },
                { key: 'sfxVolume', label: copy.sfxVolume },
                { key: 'ambienceVolume', label: copy.ambienceVolume },
                { key: 'uiVolume', label: copy.uiVolume },
              ].map((item) => {
                const val = settings[item.key as keyof GameSettings] as number;
                return (
                  <div key={item.key}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300">{item.label}</span>
                      <span className="font-mono-num text-orange-400">
                        {Math.round(val * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={val}
                      onChange={(e) => update({ [item.key]: Number(e.target.value) })}
                      className="w-full camry-slider"
                    />
                  </div>
                );
              })}

              <button
                onClick={() => update({ muted: !settings.muted })}
                className={`w-full py-2.5 px-4 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  settings.muted
                    ? 'border-red-500 bg-red-500/15 text-red-300'
                    : 'border-white/10 bg-white/5 text-slate-200'
                }`}
              >
                <span>{copy.muteAll}</span>
                <span>{settings.muted ? 'MUTED' : 'ACTIVE'}</span>
              </button>
            </>
          )}

          {tab === 'world' && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  {copy.timeOfDay}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['day', 'sunset', 'night'] as TimeOfDay[]).map((tod) => (
                    <button
                      key={tod}
                      onClick={() => update({ timeOfDay: tod })}
                      className={`py-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        settings.timeOfDay === tod
                          ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {copy[tod]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  {copy.weather}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['clear', 'cloudy', 'rain'] as WeatherType[]).map((w) => (
                    <button
                      key={w}
                      onClick={() => update({ weather: w })}
                      className={`py-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        settings.weather === w
                          ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {copy[w]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-400 mb-2">
                  {copy.languageLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'ar' as Language, label: 'العربية (RTL)' },
                    { id: 'en' as Language, label: 'English (LTR)' },
                  ].map((l) => (
                    <button
                      key={l.id}
                      onClick={() => update({ language: l.id })}
                      className={`py-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        settings.language === l.id
                          ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface ResultsModalProps {
  lang: Language;
  result: ChallengeResult;
  onTryAgain: () => void;
  onContinueRoam: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  lang,
  result,
  onTryAgain,
  onContinueRoam,
}) => {
  const copy = t(lang);
  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#0d1016] border border-orange-500/40 rounded-2xl p-6 text-center shadow-2xl">
        <div className="text-xs font-bold text-orange-400 mb-1">
          {copy.challengeComplete}
        </div>
        <h2 className="font-display text-2xl font-bold text-white mb-4">
          {lang === 'ar' ? result.titleAr : result.titleEn}
        </h2>

        {result.isNewBest && (
          <div className="mb-4 py-1.5 px-3 rounded-lg bg-orange-500/20 border border-orange-500 text-orange-300 text-xs font-bold inline-block">
            {copy.newBest}
          </div>
        )}

        <div className="bg-white/[0.04] border border-white/10 rounded-xl p-4 mb-5">
          <div className="text-xs text-slate-400 mb-1">
            {result.unit === 'sec' ? copy.finalTime : copy.finalScore}
          </div>
          <div className="font-mono-num text-4xl font-bold text-white">
            {result.unit === 'sec'
              ? `${result.scoreOrTime.toFixed(2)}s`
              : result.scoreOrTime.toLocaleString()}
          </div>
          {result.previousBest > 0 && (
            <div className="text-xs text-slate-400 mt-2 font-mono-num">
              {copy.previousBest}:{' '}
              {result.unit === 'sec'
                ? `${result.previousBest.toFixed(2)}s`
                : result.previousBest.toLocaleString()}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onTryAgain}
            className="py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            {copy.tryAgain}
          </button>
          <button
            onClick={onContinueRoam}
            className="py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold text-sm cursor-pointer"
          >
            {copy.continueRoam}
          </button>
        </div>
      </div>
    </div>
  );
};
