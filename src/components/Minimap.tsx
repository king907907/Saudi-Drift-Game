import React, { useEffect, useRef } from 'react';
import {
  DISTRICTS,
  DRIFT_ZONES,
  TIME_ATTACK_ROUTES,
  WORLD_POIS,
} from '../engine/saudiWorld';
import { Language, TelemetryState } from '../types/game';

interface MinimapProps {
  telemetry: TelemetryState;
  lang: Language;
}

const ROAD_LINES: Array<[number, number, number, number]> = [
  [0, -435, 0, 435], // King Fahd Blvd
  [425, -435, 425, 435], // Corniche
  [-420, -435, -420, 435], // West Ring
  [-435, -425, 435, -425], // North Ring
  [-435, 425, 435, 425], // South Ring
  [-430, -240, 430, -240],
  [-430, 0, 430, 0],
  [-430, 240, 430, 240],
  [-165, -240, -165, 240],
  [-295, -240, -295, 240],
  [130, -240, 130, 240],
  [295, -240, 295, 240],
  [-405, -120, -45, -120],
  [-405, 120, -45, 120],
  [45, -120, 405, -120],
  [45, 195, 405, 195],
  [-680, -520, 200, -520], // Desert Track N
  [-560, -530, -560, 480], // Desert Track W
];

export const Minimap: React.FC<MinimapProps> = ({ telemetry, lang }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 180;
    const half = size / 2;
    const zoom = 0.28; // pixels per world meter (~640m visible diameter)

    ctx.clearRect(0, 0, size, size);

    // Background (Desert base)
    ctx.fillStyle = '#1f1b16';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Translate world around player (North-up radar for easy city orientation)
    const toMapX = (wx: number) => half + (wx - telemetry.playerX) * zoom;
    const toMapY = (wz: number) => half + (wz - telemetry.playerZ) * zoom;

    // Urban Pad
    ctx.fillStyle = '#181c24';
    ctx.fillRect(
      toMapX(-455),
      toMapY(-455),
      910 * zoom,
      910 * zoom
    );

    // Coastal Sea (East x > 505)
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(toMapX(505), 0, size, size);

    // Industrial Drift Yard
    ctx.fillStyle = '#27272a';
    ctx.fillRect(toMapX(-307), toMapY(265), 165 * zoom, 130 * zoom);

    // Multi-Floor Parking Garage footprint
    ctx.fillStyle = '#334155';
    ctx.fillRect(toMapX(156), toMapY(101), 106 * zoom, 68 * zoom);

    // Road Network
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ROAD_LINES.forEach(([x1, z1, x2, z2]) => {
      ctx.beginPath();
      ctx.moveTo(toMapX(x1), toMapY(z1));
      ctx.lineTo(toMapX(x2), toMapY(z2));
      ctx.stroke();
    });

    // Central Roundabout
    ctx.beginPath();
    ctx.arc(toMapX(0), toMapY(0), 28 * zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toMapX(0), toMapY(0), 11 * zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Drift Zones
    DRIFT_ZONES.forEach((dz) => {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toMapX(dz.centerX), toMapY(dz.centerZ), dz.radius * zoom, 0, Math.PI * 2);
      ctx.stroke();
    });

    // POIs (Garage, Gas Stations, Parking)
    WORLD_POIS.forEach((poi) => {
      const px = toMapX(poi.x);
      const py = toMapY(poi.z);
      if (px < -10 || px > size + 10 || py < -10 || py > size + 10) return;

      ctx.fillStyle =
        poi.type === 'garage'
          ? '#f97316'
          : poi.type === 'gas_station'
          ? '#10b981'
          : poi.type === 'parking_garage'
          ? '#38bdf8'
          : '#facc15';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Active Time Attack Checkpoint
    if (telemetry.timeAttackActive && telemetry.timeAttackRouteId) {
      const route = TIME_ATTACK_ROUTES.find((r) => r.id === telemetry.timeAttackRouteId);
      const cp = route?.checkpoints[telemetry.timeAttackCheckpoint];
      if (cp) {
        const cx = toMapX(cp.x);
        const cy = toMapY(cp.z);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // AI Traffic Cars
    ctx.fillStyle = '#94a3b8';
    telemetry.trafficPositions.forEach((tp) => {
      ctx.fillRect(toMapX(tp.x) - 1.5, toMapY(tp.z) - 1.5, 3, 3);
    });

    // Player Arrow at Center
    ctx.save();
    ctx.translate(half, half);
    // In world, yaw=0 is +Z (South on screen +Y). Rotate so arrow points along (sin(yaw), cos(yaw))
    ctx.rotate(-telemetry.playerYaw + Math.PI);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer Radar Bezel
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [telemetry]);

  const district = DISTRICTS.find((d) => d.id === telemetry.districtId) ?? DISTRICTS[0];

  return (
    <div className="flex flex-col items-center gap-1.5 pointer-events-none">
      <div className="relative rounded-full bg-[#0d1016]/90 p-1 border border-white/10 shadow-xl">
        <canvas ref={canvasRef} width={180} height={180} className="block rounded-full" />
      </div>
      <div className="px-2.5 py-1 rounded bg-[#0d1016]/90 border border-white/10 text-[11px] font-medium text-slate-200 tracking-wide">
        {lang === 'ar' ? district.nameAr : district.nameEn}
      </div>
    </div>
  );
};
