import React from 'react';
import {
  Camera,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { DRIFT_ZONES } from '../engine/saudiWorld';
import { GameMode, Language, TelemetryState } from '../types/game';
import { Minimap } from './Minimap';

interface HUDProps {
  telemetry: TelemetryState;
  lang: Language;
  gameMode: GameMode;
  muted: boolean;
  toastText: string | null;
  onPause: () => void;
  onCycleCamera: () => void;
  onResetCar: () => void;
  onToggleMute: () => void;
  onToggleAssist: () => void;
  onOpenGarage: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  telemetry,
  lang,
  gameMode,
  muted,
  toastText,
  onPause,
  onCycleCamera,
  onResetCar,
  onToggleMute,
  onToggleAssist,
  onOpenGarage,
}) => {
  const copy = t(lang);
  const rpmPct = Math.min(100, Math.max(0, ((telemetry.rpm - 700) / 6200) * 100));
  const activeZone = telemetry.activeDriftZoneId
    ? DRIFT_ZONES.find((z) => z.id === telemetry.activeDriftZoneId)
    : null;

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5"
    >
      {/* Collision Red Flash Edge */}
      {telemetry.collisionFlash > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none border-4 border-red-500/70"
          style={{ opacity: telemetry.collisionFlash * 0.6 }}
        />
      )}

      {/* TOP ROW: Left Action Strip | Center Drift / Timer | Right Minimap */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Start Utility Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onPause}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1016]/90 border border-white/10 text-xs font-semibold text-slate-100 hover:border-orange-500/70 transition-colors cursor-pointer"
            title="Esc"
          >
            <Pause className="w-3.5 h-3.5 text-orange-400" />
            <span>{copy.paused}</span>
          </button>

          <button
            onClick={onOpenGarage}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1016]/90 border border-white/10 text-xs font-semibold text-slate-100 hover:border-orange-500/70 transition-colors cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-orange-400" />
            <span>{copy.garage}</span>
          </button>

          <button
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1016]/90 border border-white/10 text-xs font-medium text-slate-200 hover:border-orange-500/70 transition-colors cursor-pointer"
            title="C"
          >
            <Camera className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden md:inline">{copy.cameraNames[telemetry.cameraMode]}</span>
          </button>

          <button
            onClick={onResetCar}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0d1016]/90 border border-white/10 text-xs font-medium text-slate-200 hover:border-orange-500/70 transition-colors cursor-pointer"
            title={copy.resetCar}
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-300" />
          </button>

          <button
            onClick={onToggleMute}
            className="flex items-center justify-center p-2 rounded-lg bg-[#0d1016]/90 border border-white/10 text-slate-200 hover:border-orange-500/70 transition-colors cursor-pointer"
            title="M"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-red-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-slate-200" />
            )}
          </button>
        </div>

        {/* Top-Center: Active Drift Scoring / Time Attack Timer / Zone Status */}
        <div className="flex flex-col items-center gap-2">
          {telemetry.timeAttackActive && (
            <div className="bg-[#0d1016]/92 border border-orange-500/40 rounded-lg px-5 py-2 flex items-center gap-5 shadow-lg">
              <div className="text-center">
                <div className="text-[10px] text-slate-400 font-semibold">{copy.time}</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {telemetry.timeAttackElapsed.toFixed(2)}s
                </div>
              </div>
              <div className="h-6 w-px bg-white/10" />
              <div className="text-center">
                <div className="text-[10px] text-slate-400 font-semibold">{copy.checkpoint}</div>
                <div className="font-mono-num text-xl font-bold text-orange-400">
                  {telemetry.timeAttackCheckpoint} / {telemetry.timeAttackTotalCheckpoints}
                </div>
              </div>
            </div>
          )}

          {activeZone && (
            <div className="bg-[#0d1016]/92 border border-orange-500/40 rounded-lg px-4 py-1.5 flex items-center gap-4">
              <span className="text-xs font-semibold text-orange-400">
                {lang === 'ar' ? activeZone.nameAr : activeZone.nameEn}
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-sm font-bold text-white">
                {telemetry.zoneScore.toLocaleString()} / {activeZone.targetScore.toLocaleString()}
              </span>
            </div>
          )}

          {(telemetry.currentDriftScore > 0 || gameMode === 'free_drift') && (
            <div className="bg-[#0d1016]/90 border border-white/10 rounded-lg px-5 py-2 flex items-center gap-5">
              {telemetry.currentDriftScore > 0 ? (
                <>
                  <div className="text-center">
                    <div className="text-[10px] text-orange-400 font-semibold">{copy.driftPts}</div>
                    <div className="font-mono-num text-2xl font-bold text-white">
                      +{telemetry.currentDriftScore.toLocaleString()}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-white/10" />
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400">{copy.combo}</div>
                    <div className="font-mono-num text-lg font-bold text-orange-400">
                      x{telemetry.driftCombo.toFixed(1)}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-white/10" />
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400">{copy.angle}</div>
                    <div className="font-mono-num text-lg font-semibold text-slate-200">
                      {telemetry.driftAngleDeg}°
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-slate-400">
                    {copy.sessionScore}:{' '}
                    <strong className="font-mono-num text-white">
                      {telemetry.sessionDriftScore.toLocaleString()}
                    </strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400">
                    {copy.bestScore}:{' '}
                    <strong className="font-mono-num text-orange-400">
                      {telemetry.bestDriftScore.toLocaleString()}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {toastText && (
            <div className="bg-orange-600/95 text-white text-xs font-semibold px-4 py-1.5 rounded-md shadow-md">
              {toastText}
            </div>
          )}
        </div>

        {/* Top-End: Minimap */}
        <Minimap telemetry={telemetry} lang={lang} />
      </div>

      {/* BOTTOM ROW: Context Prompt & Minimal Controls Hint | Speedometer & Gear Cluster */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Start: Assist Toggle, Surface, & Proximity Prompt */}
        <div className="flex flex-col items-start gap-2">
          {telemetry.nearbyPoi?.type === 'garage' && (
            <button
              onClick={onOpenGarage}
              className="pointer-events-auto bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-lg shadow-lg transition-colors cursor-pointer"
            >
              {copy.enterGaragePrompt}
            </button>
          )}
          {telemetry.nearbyPoi?.type === 'gas_station' && (
            <div className="bg-[#0d1016]/92 border border-emerald-500/40 text-emerald-300 text-xs font-semibold px-3.5 py-2 rounded-lg">
              {copy.refuelPrompt}
            </div>
          )}

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={onToggleAssist}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                telemetry.driftAssist
                  ? 'bg-[#0d1016]/90 border-orange-500/60 text-orange-400'
                  : 'bg-[#0d1016]/90 border-white/10 text-slate-300'
              }`}
              title="T"
            >
              {telemetry.driftAssist ? copy.assistOn : copy.assistOff} (T)
            </button>

            <div className="px-3 py-1.5 rounded-md bg-[#0d1016]/85 border border-white/10 text-xs text-slate-300">
              {copy.surfaces[telemetry.surface]}
            </div>
          </div>

          <div className="hidden lg:block text-[11px] text-slate-400 bg-[#0d1016]/75 px-2.5 py-1 rounded border border-white/5">
            {copy.controlsHint}
          </div>
        </div>

        {/* Bottom-End: Digital Speedometer, RPM Bar & Gear Cluster */}
        <div className="bg-[#0d1016]/92 border border-white/10 rounded-xl px-5 py-3.5 min-w-[230px] shadow-xl">
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-4xl font-bold text-white tracking-tight">
                {telemetry.speedKmh}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">{copy.kmh}</span>
            </div>

            <div className="flex flex-col items-end">
              <span className="text-[10px] text-slate-400 font-semibold">{copy.gear}</span>
              <span className="font-mono-num text-2xl font-bold text-orange-400">
                {telemetry.gear}
              </span>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2.5 h-2 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-75 rounded-full"
              style={{
                width: `${rpmPct}%`,
                backgroundColor: rpmPct > 84 ? '#ef4444' : '#f97316',
              }}
            />
          </div>

          {/* Vehicle Indicators Row (Headlights, Signals, Handbrake, Drift Session Best) */}
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <div className="flex items-center gap-2 font-mono-num">
              <span className={telemetry.leftSignal ? 'text-amber-400 font-bold' : 'text-slate-600'}>
                ◀ Q
              </span>
              <span className={telemetry.headlightsOn ? 'text-sky-300 font-semibold' : 'text-slate-600'}>
                L
              </span>
              <span className={telemetry.rightSignal ? 'text-amber-400 font-bold' : 'text-slate-600'}>
                E ▶
              </span>
            </div>
            <div className="font-mono-num text-slate-300">
              {telemetry.rpm} RPM
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
