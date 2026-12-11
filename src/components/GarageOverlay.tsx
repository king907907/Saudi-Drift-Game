import React, { useState } from 'react';
import { ArrowLeft, Check, Eye } from 'lucide-react';
import { t } from '../i18n/translations';
import {
  HubcapStyle,
  Language,
  VehicleColor,
  VehicleConfig,
  VehicleVariant,
} from '../types/game';

interface GarageOverlayProps {
  config: VehicleConfig;
  lang: Language;
  garageView: 'exterior' | 'interior';
  onToggleView: () => void;
  onChange: (next: VehicleConfig) => void;
  onSaveAndDrive: () => void;
  onBack: () => void;
}

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  config,
  lang,
  garageView,
  onToggleView,
  onChange,
  onSaveAndDrive,
  onBack,
}) => {
  const copy = t(lang);
  const [savedNotice, setSavedNotice] = useState(false);

  const update = (patch: Partial<VehicleConfig>) => {
    onChange({ ...config, ...patch });
  };

  const handleSave = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
    onSaveAndDrive();
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5"
    >
      {/* Top Header Strip */}
      <div className="flex items-center justify-between">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0d1016]/95 border border-white/10 rounded-xl px-4 py-2.5">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-orange-400" />
            <span>{copy.back}</span>
          </button>
          <span className="text-slate-600">|</span>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              {copy.garage}
            </h2>
            <p className="text-[11px] text-slate-400">{copy.drivetrainLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden md:block bg-[#0d1016]/85 border border-white/10 rounded-lg px-3.5 py-2 text-xs text-slate-300">
            {copy.garageOrbitHint}
          </div>
          <button
            onClick={onToggleView}
            className={`pointer-events-auto flex items-center gap-2 border rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              garageView === 'interior'
                ? 'bg-orange-500 text-slate-950 border-orange-400'
                : 'bg-[#0d1016]/95 text-white border-white/15 hover:border-orange-500/60'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>{garageView === 'interior' ? copy.exteriorView : copy.interiorPreview}</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock Customization Panel (Zero Center Viewport Occlusion!) */}
      <div className="pointer-events-auto mx-auto w-full max-w-5xl bg-[#0d1016]/95 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-stretch">
          {/* 1. Model Trim (Standard vs Grande 2019 GCC) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-400">
              {copy.variantTitle}
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(['standard', 'grande'] as VehicleVariant[]).map((variant) => {
                const active = config.variant === variant;
                return (
                  <button
                    key={variant}
                    onClick={() => update({ variant })}
                    className={`text-start px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/15 border-orange-500 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {variant === 'standard' ? copy.variantStandard : copy.variantGrande}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {variant === 'standard' ? copy.variantStandardSub : copy.variantGrandeSub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Factory Paint (White vs Black) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-400">
              {copy.paintTitle}
            </span>
            <div className="grid grid-cols-2 md:grid-cols-1 gap-2">
              {(['white', 'black'] as VehicleColor[]).map((color) => {
                const active = config.color === color;
                return (
                  <button
                    key={color}
                    onClick={() => update({ color })}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/15 border-orange-500 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/30 shrink-0"
                      style={{
                        backgroundColor: color === 'white' ? '#f3f2ed' : '#121418',
                      }}
                    />
                    <span className="text-xs font-bold">
                      {color === 'white' ? copy.colorWhite : copy.colorBlack}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Hubcaps (طيس السوح vs طيس الوكالة) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-400">
              {copy.hubcapTitle}
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(['sooh', 'wakala'] as HubcapStyle[]).map((hubcap) => {
                const active = config.hubcap === hubcap;
                return (
                  <button
                    key={hubcap}
                    onClick={() => update({ hubcap })}
                    className={`text-start px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/15 border-orange-500 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {hubcap === 'sooh' ? copy.hubcapSooh : copy.hubcapWakala}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {hubcap === 'sooh' ? copy.hubcapSoohSub : copy.hubcapWakalaSub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Window Tint & Save Action */}
          <div className="flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>{copy.tintLabel}</span>
                <span className="font-mono-num text-white">
                  {Math.round(config.windowTint * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.75}
                step={0.05}
                value={config.windowTint}
                onChange={(e) => update({ windowTint: Number(e.target.value) })}
                className="w-full camry-slider"
              />
            </div>

            <button
              onClick={handleSave}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{savedNotice ? copy.savedToast : copy.saveAndDrive}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
