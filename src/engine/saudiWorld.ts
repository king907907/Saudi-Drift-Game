import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DistrictDef,
  DriftZoneDef,
  SurfaceType,
  TimeAttackRouteDef,
  WorldPOI,
} from '../types/game';
import {
  createArabicShopSignTexture,
  createAsphaltTextures,
  createBuildingFacadeTextures,
  createConcreteTextures,
  createLaneArrowTexture,
  createRoadSignTexture,
  createSandTextures,
  createSidewalkTexture,
} from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface ColliderCircle {
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}

export interface TrafficLightNode {
  x: number;
  z: number;
  axis: 'NS' | 'EW';
  redMesh: THREE.Mesh;
  amberMesh: THREE.Mesh;
  greenMesh: THREE.Mesh;
}

export interface GroundInfo {
  height: number;
  surface: SurfaceType;
  normalY: number;
}

export interface SaudiWorldHandle {
  group: THREE.Group;
  collidersBox: ColliderBox[];
  collidersCircle: ColliderCircle[];
  districts: DistrictDef[];
  pois: WorldPOI[];
  driftZones: DriftZoneDef[];
  timeAttackRoutes: TimeAttackRouteDef[];
  trafficLights: TrafficLightNode[];
  roadSegmentsForMinimap: Array<{ x1: number; z1: number; x2: number; z2: number; width: number }>;
  getGroundInfo: (x: number, z: number, currentY: number) => GroundInfo;
  getDistrictAt: (x: number, z: number) => DistrictDef;
  updateDynamicLighting: (isNight: boolean, isRain: boolean, elapsed: number) => void;
  setActiveCheckpoints: (
    route: TimeAttackRouteDef | null,
    currentIdx: number
  ) => void;
  dispose: () => void;
}

const PG_CENTER_X = 200;
const PG_CENTER_Z = 135;
const PG_HALF_W = 44;
const PG_HALF_D = 34;
const PG_FLOOR_H = 4.4;
const PG_LEVELS = 3;

const RAMP_MIN_X = 244;
const RAMP_MAX_X = 262;
const RAMP_MIN_Z = 103;
const RAMP_MAX_Z = 167;

const UG_CENTER_X = 200;
const UG_CENTER_Z = 25;
const UG_FLOOR_Y = -3.8;

const SPEED_BUMPS: Array<{ x: number; z: number; horizontal: boolean; width: number }> = [
  { x: 0, z: -135, horizontal: true, width: 24 },
  { x: 0, z: 135, horizontal: true, width: 24 },
  { x: 115, z: 0, horizontal: false, width: 20 },
  { x: -115, z: 0, horizontal: false, width: 20 },
];

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'boulevard',
    nameEn: 'King Fahd Boulevard',
    nameAr: 'طريق الملك فهد',
    minX: -45,
    maxX: 45,
    minZ: -440,
    maxZ: 440,
    color: '#334155',
  },
  {
    id: 'commercial',
    nameEn: 'Olaya Commercial',
    nameAr: 'حي العليا التجاري',
    minX: 45,
    maxX: 405,
    minZ: -410,
    maxZ: 240,
    color: '#475569',
  },
  {
    id: 'residential',
    nameEn: 'Al-Nakheel Villas',
    nameAr: 'حي النخيل السكني',
    minX: -405,
    maxX: -45,
    minZ: -410,
    maxZ: 230,
    color: '#92795c',
  },
  {
    id: 'industrial',
    nameEn: 'Industrial & Drift Yard',
    nameAr: 'المنطقة الصناعية وساحة التفحيط',
    minX: -405,
    maxX: -45,
    minZ: 230,
    maxZ: 425,
    color: '#52525b',
  },
  {
    id: 'parking_hub',
    nameEn: 'Multi-Floor Parking Hub',
    nameAr: 'مجمع المواقف متعددة الأدوار',
    minX: 45,
    maxX: 405,
    minZ: 230,
    maxZ: 425,
    color: '#64748b',
  },
  {
    id: 'corniche',
    nameEn: 'Coastal Corniche',
    nameAr: 'الكورنيش البحري',
    minX: 405,
    maxX: 540,
    minZ: -450,
    maxZ: 450,
    color: '#0284c7',
  },
  {
    id: 'desert',
    nameEn: 'Desert Outskirts',
    nameAr: 'البر والطرق الرملية',
    minX: -900,
    maxX: 900,
    minZ: -900,
    maxZ: 900,
    color: '#b48a5a',
  },
];

export const DRIFT_ZONES: DriftZoneDef[] = [
  {
    id: 'zone_industrial',
    nameEn: 'Industrial Drift Yard',
    nameAr: 'ساحة التفحيط الصناعية',
    centerX: -225,
    centerZ: 330,
    radius: 62,
    targetScore: 15000,
  },
  {
    id: 'zone_corniche',
    nameEn: 'Corniche Sweep',
    nameAr: 'منعطف الكورنيش',
    centerX: 445,
    centerZ: -80,
    radius: 52,
    targetScore: 12000,
  },
  {
    id: 'zone_garage_roof',
    nameEn: 'Parking Rooftop Deck',
    nameAr: 'سطح المواقف متعدد الأدوار',
    centerX: PG_CENTER_X,
    centerZ: PG_CENTER_Z,
    radius: 40,
    targetScore: 10000,
    isGarage: true,
  },
];

export const TIME_ATTACK_ROUTES: TimeAttackRouteDef[] = [
  {
    id: 'route_boulevard',
    nameEn: 'King Fahd Boulevard Sprint',
    nameAr: 'انطلاقة طريق الملك فهد',
    parTime: 38,
    checkpoints: [
      { x: 0, y: 0, z: -320 },
      { x: 0, y: 0, z: -120 },
      { x: 0, y: 0, z: 120 },
      { x: 0, y: 0, z: 320 },
      { x: 160, y: 0, z: 420 },
      { x: 425, y: 0, z: 260 },
    ],
  },
  {
    id: 'route_corniche',
    nameEn: 'Coastal Corniche Run',
    nameAr: 'جولة الكورنيش الساحلي',
    parTime: 44,
    checkpoints: [
      { x: 425, y: 0, z: 360 },
      { x: 425, y: 0, z: 120 },
      { x: 425, y: 0, z: -120 },
      { x: 425, y: 0, z: -360 },
      { x: 180, y: 0, z: -420 },
      { x: 0, y: 0, z: -240 },
    ],
  },
  {
    id: 'route_district_tour',
    nameEn: 'Al-Nakheel & Industrial Circuit',
    nameAr: 'دورة حي النخيل والصناعية',
    parTime: 52,
    checkpoints: [
      { x: -160, y: 0, z: -240 },
      { x: -320, y: 0, z: -80 },
      { x: -320, y: 0, z: 160 },
      { x: -225, y: 0, z: 330 },
      { x: -40, y: 0, z: 240 },
      { x: 0, y: 0, z: 0 },
    ],
  },
];

export const WORLD_POIS: WorldPOI[] = [
  {
    id: 'poi_garage',
    type: 'garage',
    nameEn: 'Camry Garage & Showroom',
    nameAr: 'كراج ومعرض كامري',
    x: 56,
    z: -80,
  },
  {
    id: 'poi_gas_west',
    type: 'gas_station',
    nameEn: 'Al-Drees Gas Station',
    nameAr: 'محطة وقود',
    x: -58,
    z: 145,
  },
  {
    id: 'poi_gas_east',
    type: 'gas_station',
    nameEn: 'Corniche Fuel Hub',
    nameAr: 'محطة الكورنيش',
    x: 365,
    z: -165,
  },
  {
    id: 'poi_parking',
    type: 'parking_garage',
    nameEn: 'Multi-Floor Parking',
    nameAr: 'مواقف متعددة الأدوار',
    x: PG_CENTER_X,
    z: PG_CENTER_Z,
  },
  {
    id: 'poi_drift_yard',
    type: 'drift_zone',
    nameEn: 'Industrial Drift Yard',
    nameAr: 'ساحة التفحيط الصناعية',
    x: -225,
    z: 330,
  },
  {
    id: 'poi_corniche_drift',
    type: 'drift_zone',
    nameEn: 'Corniche Drift Sweep',
    nameAr: 'منعطف الكورنيش',
    x: 445,
    z: -80,
  },
];

function desertHeight(x: number, z: number): number {
  const urbanClearX = Math.max(0, Math.abs(x) - 455);
  const urbanClearZ = Math.max(0, Math.abs(z) - 455);
  const distOut = Math.hypot(urbanClearX, urbanClearZ);
  if (distOut <= 0 || x > 495) return 0;
  const blend = THREE.MathUtils.clamp(distOut / 60, 0, 1);
  const onSandyTrack =
    (Math.abs(z + 520) < 12 && x > -680 && x < 200) ||
    (Math.abs(x + 560) < 12 && z > -530 && z < 480);
  if (onSandyTrack) return 0.05;

  const dunes =
    Math.sin(x * 0.018) * Math.cos(z * 0.016) * 4.5 +
    Math.sin(x * 0.042 + z * 0.03) * 1.4;
  return Math.max(0, dunes * blend);
}

/**
 * Builds a realistic arched 3D Saudi Date Palm canopy using 14 arched blades + inner leaflet geometry.
 */
function createPalmCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 14;
  for (let i = 0; i < frondCount; i++) {
    const yaw = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const tierPitch = i % 2 === 0 ? 0.25 : -0.05;
    const segs = 6;
    const len = i % 2 === 0 ? 3.4 : 2.9;

    const geo = new THREE.PlaneGeometry(0.92, len, 2, segs);
    geo.translate(0, len * 0.5, 0);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const lx = pos.getX(v);
      const ly = pos.getY(v);
      const t = THREE.MathUtils.clamp(ly / len, 0, 1); // 0 at trunk, 1 at tip
      // Taper width toward tip & base
      const widthScale = Math.sin(t * Math.PI) * 1.1 + 0.12;
      pos.setX(v, lx * widthScale);
      // Droop downward gracefully along frond arc + V-crease across leaf
      const droop = -Math.pow(t, 1.85) * 1.9 + Math.sin(t * Math.PI * 0.8) * 0.55;
      const vCrease = Math.abs(lx) * 0.28;
      pos.setZ(v, droop - vCrease);
    }
    geo.rotateX(Math.PI * 0.34 + tierPitch);
    geo.rotateY(yaw);
    geo.computeVertexNormals();
    parts.push(geo);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Builds a ringed tapered palm trunk using LatheGeometry.
 */
function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const rings = 14;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const y = t * 7.4;
    const baseR = THREE.MathUtils.lerp(0.42, 0.22, t);
    const stepRidge = (i % 2 === 0 ? 0.035 : -0.015) * (1 - t * 0.4);
    pts.push(new THREE.Vector2(baseR + stepRidge, y));
  }
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

export function buildSaudiWorld(
  anisotropy: number,
  isSoftwareGl: boolean
): SaudiWorldHandle {
  const group = new THREE.Group();
  const collidersBox: ColliderBox[] = [];
  const collidersCircle: ColliderCircle[] = [];
  const trafficLights: TrafficLightNode[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Textures & Normal-Mapped PBR Materials ---
  const asphaltTex = createAsphaltTextures(anisotropy);
  track(asphaltTex.map);
  track(asphaltTex.normalMap);
  track(asphaltTex.wetRoughnessMap);

  const concreteTex = createConcreteTextures(anisotropy);
  track(concreteTex.map);
  track(concreteTex.normalMap);

  const sandTex = createSandTextures(anisotropy);
  track(sandTex.map);
  track(sandTex.normalMap);

  const sidewalkTex = track(createSidewalkTexture(anisotropy));
  const laneArrowTex = track(createLaneArrowTexture());

  const asphaltMat = track(
    new THREE.MeshStandardMaterial({
      map: asphaltTex.map,
      normalMap: asphaltTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 1.0,
    })
  );

  const concreteMat = track(
    new THREE.MeshStandardMaterial({
      map: concreteTex.map,
      normalMap: concreteTex.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.74,
      metalness: 0.05,
    })
  );

  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: sandTex.map,
      normalMap: sandTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.94,
      metalness: 0.0,
    })
  );

  const sidewalkMat = track(
    new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.84,
      metalness: 0.02,
    })
  );

  const whiteLineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const yellowLineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const laneArrowMat = track(
    new THREE.MeshStandardMaterial({
      map: laneArrowTex,
      transparent: true,
      opacity: 0.85,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0a5e80,
      roughness: 0.12,
      metalness: 0.28,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    })
  );

  // --- 1. Base Desert Ground & Coastal Sea ---
  const desertGeo = track(new THREE.PlaneGeometry(2400, 2400, 96, 96));
  desertGeo.rotateX(-Math.PI / 2);
  const posAttr = desertGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, desertHeight(vx, vz));
  }
  desertGeo.computeVertexNormals();
  const desertMesh = new THREE.Mesh(desertGeo, sandMat);
  desertMesh.receiveShadow = true;
  group.add(desertMesh);

  const seaMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1100, 2400)),
    waterMat
  );
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(1055, -0.35, 0);
  group.add(seaMesh);

  const seawall = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 1.45, 960)),
    concreteMat
  );
  seawall.position.set(505, 0.45, 0);
  seawall.receiveShadow = true;
  group.add(seawall);
  collidersBox.push({
    minX: 503.4,
    maxX: 506.6,
    minZ: -480,
    maxZ: 480,
    minY: -2,
    maxY: 3,
  });

  const cityBasePad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(955, 920)),
    sidewalkMat
  );
  cityBasePad.rotation.x = -Math.PI / 2;
  cityBasePad.position.set(22, 0.01, 0);
  cityBasePad.receiveShadow = true;
  group.add(cityBasePad);

  // --- 2. Connected Road Network with Curbs, Crosswalks & Lane Arrows ---
  const roadSegmentsForMinimap: Array<{
    x1: number;
    z1: number;
    x2: number;
    z2: number;
    width: number;
  }> = [];

  const curbMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78 })
  );

  const addRoadStrip = (
    x: number,
    z: number,
    w: number,
    l: number,
    isHorizontal: boolean,
    lanes = 2,
    hasMedian = false
  ) => {
    const roadMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, l)),
      asphaltMat
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(x, 0.04, z);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    if (isHorizontal) {
      roadSegmentsForMinimap.push({ x1: x - w / 2, z1: z, x2: x + w / 2, z2: z, width: l });
    } else {
      roadSegmentsForMinimap.push({ x1: x, z1: z - l / 2, x2: x, z2: z + l / 2, width: w });
    }

    if (hasMedian) {
      const medianW = isHorizontal ? w - 40 : 2.8;
      const medianL = isHorizontal ? 2.8 : l - 40;
      const median = new THREE.Mesh(
        track(new THREE.BoxGeometry(medianW, 0.24, medianL)),
        curbMat
      );
      median.position.set(x, 0.14, z);
      median.receiveShadow = true;
      group.add(median);
    } else {
      const centerLine = new THREE.Mesh(
        track(new THREE.PlaneGeometry(isHorizontal ? w : 0.28, isHorizontal ? 0.28 : l)),
        yellowLineMat
      );
      centerLine.rotation.x = -Math.PI / 2;
      centerLine.position.set(x, 0.055, z);
      group.add(centerLine);
    }

    if (lanes >= 2) {
      const length = isHorizontal ? w : l;
      const dashCount = Math.floor(length / 14);
      const laneOffset = (isHorizontal ? l : w) * 0.24;
      [-laneOffset, laneOffset].forEach((off) => {
        for (let i = 0; i < dashCount; i++) {
          const offsetPos = -length / 2 + 7 + i * 14;
          const dash = new THREE.Mesh(
            track(
              new THREE.PlaneGeometry(
                isHorizontal ? 5.5 : 0.22,
                isHorizontal ? 0.22 : 5.5
              )
            ),
            whiteLineMat
          );
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(
            isHorizontal ? x + offsetPos : x + off,
            0.055,
            isHorizontal ? z + off : z + offsetPos
          );
          group.add(dash);
        }
      });
    }
  };

  addRoadStrip(0, 0, 28, 870, false, 4, true);
  addRoadStrip(425, 0, 24, 870, false, 4, false);
  addRoadStrip(-420, 0, 22, 870, false, 2, false);
  addRoadStrip(0, -425, 870, 22, true, 2, false);
  addRoadStrip(0, 425, 870, 22, true, 2, false);
  addRoadStrip(0, -240, 860, 22, true, 2, false);
  addRoadStrip(0, 0, 860, 24, true, 4, false);
  addRoadStrip(0, 240, 860, 22, true, 2, false);

  addRoadStrip(-165, -80, 14, 340, false, 1, false);
  addRoadStrip(-295, -80, 14, 340, false, 1, false);
  addRoadStrip(-230, -120, 350, 14, true, 1, false);
  addRoadStrip(-230, 120, 350, 14, true, 1, false);

  addRoadStrip(130, -80, 14, 340, false, 1, false);
  addRoadStrip(295, -80, 14, 340, false, 1, false);
  addRoadStrip(225, -120, 350, 14, true, 1, false);
  addRoadStrip(225, 195, 350, 16, true, 1, false);

  // Pedestrian Crosswalks & Directional Lane Arrows at Major Intersections
  const addCrosswalk = (cx: number, cz: number, width: number, horizontal: boolean) => {
    const count = Math.floor(width / 2.2);
    for (let i = 0; i < count; i++) {
      const off = -width * 0.45 + i * 2.2;
      const stripe = new THREE.Mesh(
        track(new THREE.PlaneGeometry(horizontal ? 1.1 : 3.4, horizontal ? 3.4 : 1.1)),
        whiteLineMat
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(horizontal ? cx + off : cx, 0.058, horizontal ? cz : cz + off);
      group.add(stripe);
    }
  };
  addCrosswalk(0, -226, 22, true);
  addCrosswalk(0, -254, 22, true);
  addCrosswalk(0, 226, 22, true);
  addCrosswalk(0, 254, 22, true);
  addCrosswalk(425, -15, 20, true);
  addCrosswalk(425, 15, 20, true);

  // Lane Arrows along King Fahd Blvd
  [-290, -180, -70, 70, 180, 290].forEach((az) => {
    const arrowN = new THREE.Mesh(track(new THREE.PlaneGeometry(2.2, 4.4)), laneArrowMat);
    arrowN.rotation.x = -Math.PI / 2;
    arrowN.position.set(7.5, 0.06, az);
    group.add(arrowN);

    const arrowS = new THREE.Mesh(track(new THREE.PlaneGeometry(2.2, 4.4)), laneArrowMat);
    arrowS.rotation.x = -Math.PI / 2;
    arrowS.rotation.z = Math.PI;
    arrowS.position.set(-7.5, 0.06, az);
    group.add(arrowS);
  });

  // Reflective Cat-Eye Road Studs (Instanced)
  const studPositions: Array<[number, number]> = [];
  for (let z = -400; z <= 400; z += 18) {
    if (Math.abs(z) > 35) {
      studPositions.push([1.8, z], [-1.8, z], [425, z]);
    }
  }
  const studGeo = track(new THREE.BoxGeometry(0.24, 0.04, 0.24));
  const studMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 0.4,
    })
  );
  const studsInst = new THREE.InstancedMesh(studGeo, studMat, studPositions.length);
  const dummy = new THREE.Object3D();
  studPositions.forEach(([sx, sz], i) => {
    dummy.position.set(sx, 0.055, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    studsInst.setMatrixAt(i, dummy.matrix);
  });
  studsInst.instanceMatrix.needsUpdate = true;
  studsInst.computeBoundingSphere();
  group.add(studsInst);

  // Industrial Drift Yard Tarmac Pad
  const driftYardPad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(165, 130)),
    asphaltMat
  );
  driftYardPad.rotation.x = -Math.PI / 2;
  driftYardPad.position.set(-225, 0.045, 330);
  driftYardPad.receiveShadow = true;
  group.add(driftYardPad);

  [
    { x: -255, z: 310, r: 16 },
    { x: -195, z: 350, r: 18 },
  ].forEach((c) => {
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(c.r - 0.8, c.r, 36)),
      yellowLineMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(c.x, 0.058, c.z);
    group.add(ring);
  });

  // Desert Sandy Tracks
  const desertTrackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbf9868,
      normalMap: sandTex.normalMap,
      roughness: 0.95,
    })
  );
  const desertTrackN = new THREE.Mesh(track(new THREE.PlaneGeometry(880, 16)), desertTrackMat);
  desertTrackN.rotation.x = -Math.PI / 2;
  desertTrackN.position.set(-240, 0.07, -520);
  group.add(desertTrackN);

  const desertTrackW = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 1010)), desertTrackMat);
  desertTrackW.rotation.x = -Math.PI / 2;
  desertTrackW.position.set(-560, 0.07, -25);
  group.add(desertTrackW);

  roadSegmentsForMinimap.push(
    { x1: -680, z1: -520, x2: 200, z2: -520, width: 14 },
    { x1: -560, z1: -530, x2: -560, z2: 480, width: 14 }
  );

  // --- 3. Central Saudi Monument Roundabout ---
  const roundaboutAsphalt = new THREE.Mesh(
    track(new THREE.CircleGeometry(30, 40)),
    asphaltMat
  );
  roundaboutAsphalt.rotation.x = -Math.PI / 2;
  roundaboutAsphalt.position.set(0, 0.048, 0);
  roundaboutAsphalt.receiveShadow = true;
  group.add(roundaboutAsphalt);

  const roundaboutIsland = new THREE.Mesh(
    track(new THREE.CylinderGeometry(11.5, 12.2, 0.55, 32)),
    sidewalkMat
  );
  roundaboutIsland.position.set(0, 0.27, 0);
  roundaboutIsland.receiveShadow = true;
  group.add(roundaboutIsland);
  collidersCircle.push({ x: 0, z: 0, radius: 11.8, minY: -1, maxY: 4 });

  const monumentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.38, metalness: 0.2 })
  );
  const spirePillar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.65, 2.3, 17, 12)),
    monumentMat
  );
  spirePillar.position.set(0, 8.7, 0);
  spirePillar.castShadow = !isSoftwareGl;
  group.add(spirePillar);

  const spireCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.7, 0.36, 12, 28, Math.PI * 1.4)),
    track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.18 }))
  );
  spireCrescent.position.set(0, 17.5, 0);
  spireCrescent.rotation.z = 0.5;
  group.add(spireCrescent);

  // --- 4. Speed Bumps ---
  const bumpMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 }));
  SPEED_BUMPS.forEach((sb) => {
    const geo = sb.horizontal
      ? new THREE.BoxGeometry(sb.width, 0.16, 1.8)
      : new THREE.BoxGeometry(1.8, 0.16, sb.width);
    track(geo);
    const bump = new THREE.Mesh(geo, bumpMat);
    bump.position.set(sb.x, 0.08, sb.z);
    group.add(bump);
  });

  // --- 5. Multi-Floor Parking Garage + Ramps + Underground Bay ---
  const pgGroup = new THREE.Group();
  group.add(pgGroup);

  const pillarMat = track(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78 }));
  const hazardStripeMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }));
  const parapetMat = track(new THREE.MeshStandardMaterial({ color: 0x7c828c, roughness: 0.75 }));
  const pgLightStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.5,
    })
  );

  for (let lvl = 0; lvl <= PG_LEVELS; lvl++) {
    const deckY = lvl * PG_FLOOR_H;
    if (lvl > 0) {
      const slab = new THREE.Mesh(
        track(new THREE.BoxGeometry(PG_HALF_W * 2, 0.35, PG_HALF_D * 2)),
        concreteMat
      );
      slab.position.set(PG_CENTER_X, deckY - 0.175, PG_CENTER_Z);
      slab.receiveShadow = true;
      slab.castShadow = !isSoftwareGl;
      pgGroup.add(slab);
    } else {
      const groundSlab = new THREE.Mesh(
        track(new THREE.PlaneGeometry(PG_HALF_W * 2, PG_HALF_D * 2)),
        concreteMat
      );
      groundSlab.rotation.x = -Math.PI / 2;
      groundSlab.position.set(PG_CENTER_X, 0.06, PG_CENTER_Z);
      groundSlab.receiveShadow = true;
      pgGroup.add(groundSlab);
    }

    const wWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.8, 1.1, PG_HALF_D * 2)),
      parapetMat
    );
    wWall.position.set(PG_CENTER_X - PG_HALF_W + 0.4, deckY + 0.55, PG_CENTER_Z);
    pgGroup.add(wWall);
    if (lvl > 0) {
      const nWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(PG_HALF_W * 2, 1.1, 0.8)),
        parapetMat
      );
      nWall.position.set(PG_CENTER_X, deckY + 0.55, PG_CENTER_Z - PG_HALF_D + 0.4);
      pgGroup.add(nWall);

      const sWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(PG_HALF_W * 2, 1.1, 0.8)),
        parapetMat
      );
      sWall.position.set(PG_CENTER_X, deckY + 0.55, PG_CENTER_Z + PG_HALF_D - 0.4);
      pgGroup.add(sWall);
    }

    if (lvl < PG_LEVELS) {
      for (let cx = -28; cx <= 28; cx += 28) {
        for (let cz = -18; cz <= 18; cz += 36) {
          const px = PG_CENTER_X + cx;
          const pz = PG_CENTER_Z + cz;
          const col = new THREE.Mesh(
            track(new THREE.BoxGeometry(1.4, PG_FLOOR_H, 1.4)),
            pillarMat
          );
          col.position.set(px, deckY + PG_FLOOR_H / 2, pz);
          col.castShadow = !isSoftwareGl;
          pgGroup.add(col);

          const colGuard = new THREE.Mesh(
            track(new THREE.BoxGeometry(1.52, 0.9, 1.52)),
            hazardStripeMat
          );
          colGuard.position.set(px, deckY + 0.45, pz);
          pgGroup.add(colGuard);

          if (lvl === 0) {
            collidersBox.push({
              minX: px - 0.8,
              maxX: px + 0.8,
              minZ: pz - 0.8,
              maxZ: pz + 0.8,
              minY: 0,
              maxY: PG_FLOOR_H * PG_LEVELS,
            });
          }
        }
      }

      for (let lx = -22; lx <= 22; lx += 22) {
        const strip = new THREE.Mesh(
          track(new THREE.BoxGeometry(10, 0.12, 0.5)),
          pgLightStripMat
        );
        strip.position.set(PG_CENTER_X + lx, deckY + PG_FLOOR_H - 0.42, PG_CENTER_Z);
        pgGroup.add(strip);
      }
    }

    for (let sx = -32; sx <= 32; sx += 8) {
      const stallLine = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.18, 5.2)),
        whiteLineMat
      );
      stallLine.rotation.x = -Math.PI / 2;
      stallLine.position.set(PG_CENTER_X + sx, deckY + 0.08, PG_CENTER_Z - 26);
      pgGroup.add(stallLine);
    }
  }

  collidersBox.push(
    {
      minX: PG_CENTER_X - PG_HALF_W,
      maxX: PG_CENTER_X - PG_HALF_W + 0.9,
      minZ: PG_CENTER_Z - PG_HALF_D,
      maxZ: PG_CENTER_Z + PG_HALF_D,
      minY: 2.0,
      maxY: 16,
    },
    {
      minX: PG_CENTER_X - PG_HALF_W,
      maxX: PG_CENTER_X + PG_HALF_W,
      minZ: PG_CENTER_Z - PG_HALF_D,
      maxZ: PG_CENTER_Z - PG_HALF_D + 0.9,
      minY: 2.0,
      maxY: 16,
    },
    {
      minX: PG_CENTER_X - PG_HALF_W,
      maxX: PG_CENTER_X + PG_HALF_W,
      minZ: PG_CENTER_Z + PG_HALF_D - 0.9,
      maxZ: PG_CENTER_Z + PG_HALF_D,
      minY: 2.0,
      maxY: 16,
    }
  );

  const rampLen = RAMP_MAX_Z - RAMP_MIN_Z;
  const rampSlopeAngle = Math.atan2(PG_FLOOR_H, rampLen);
  const rampHyp = Math.hypot(rampLen, PG_FLOOR_H);

  for (let lvl = 0; lvl < PG_LEVELS; lvl++) {
    const baseY = lvl * PG_FLOOR_H;
    const midY = baseY + PG_FLOOR_H * 0.5;
    const rampMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(RAMP_MAX_X - RAMP_MIN_X, 0.35, rampHyp)),
      concreteMat
    );
    rampMesh.position.set(
      (RAMP_MIN_X + RAMP_MAX_X) * 0.5,
      midY - 0.16,
      (RAMP_MIN_Z + RAMP_MAX_Z) * 0.5
    );
    rampMesh.rotation.x = rampSlopeAngle;
    rampMesh.receiveShadow = true;
    pgGroup.add(rampMesh);
  }
  const rampOuterWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.8, PG_FLOOR_H * PG_LEVELS + 1.2, rampLen + 2)),
    parapetMat
  );
  rampOuterWall.position.set(
    RAMP_MAX_X + 0.4,
    PG_FLOOR_H * PG_LEVELS * 0.5,
    (RAMP_MIN_Z + RAMP_MAX_Z) * 0.5
  );
  pgGroup.add(rampOuterWall);
  collidersBox.push({
    minX: RAMP_MAX_X,
    maxX: RAMP_MAX_X + 1.0,
    minZ: RAMP_MIN_Z - 1,
    maxZ: RAMP_MAX_Z + 1,
    minY: 0,
    maxY: 16,
  });

  // Underground Bay
  const ugFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(54, 40)), concreteMat);
  ugFloor.rotation.x = -Math.PI / 2;
  ugFloor.position.set(UG_CENTER_X, UG_FLOOR_Y, UG_CENTER_Z);
  ugFloor.receiveShadow = true;
  pgGroup.add(ugFloor);

  const ugRampLen = 25;
  const ugRampAngle = Math.atan2(3.8, ugRampLen);
  const ugRampMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(Math.hypot(ugRampLen, 3.8), 0.3, 18)),
    concreteMat
  );
  ugRampMesh.position.set(160.5, -1.9, UG_CENTER_Z);
  ugRampMesh.rotation.z = -ugRampAngle;
  pgGroup.add(ugRampMesh);

  [
    { x: UG_CENTER_X, z: UG_CENTER_Z - 20.5, w: 56, d: 1 },
    { x: UG_CENTER_X, z: UG_CENTER_Z + 20.5, w: 56, d: 1 },
    { x: UG_CENTER_X + 27.5, z: UG_CENTER_Z, w: 1, d: 42 },
  ].forEach((rw) => {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(rw.w, 4.4, rw.d)), parapetMat);
    wall.position.set(rw.x, UG_FLOOR_Y + 2.2, rw.z);
    pgGroup.add(wall);
    collidersBox.push({
      minX: rw.x - rw.w / 2,
      maxX: rw.x + rw.w / 2,
      minZ: rw.z - rw.d / 2,
      maxZ: rw.z + rw.d / 2,
      minY: -5,
      maxY: 2,
    });
  });

  // --- 6. Varied Multi-Volume Saudi Villas & Traditional Najdi Houses ---
  const villaPalettes = ['#efe4d2', '#e4d5be', '#dad1c2', '#f3eee5', '#d5c7b2'];
  const boundaryWallMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe5d8c3, roughness: 0.85 })
  );
  const mashrabiyaMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc2ab88, roughness: 0.72 })
  );
  const gateGoldMat = track(
    new THREE.MeshStandardMaterial({ color: 0x252019, metalness: 0.75, roughness: 0.32 })
  );
  const gateAccentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.22 })
  );
  const nightLitMaterials: THREE.MeshStandardMaterial[] = [];

  const buildSaudiVilla = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    facingDir: 'N' | 'S' | 'E' | 'W',
    seed: number
  ) => {
    const colHex = villaPalettes[seed % villaPalettes.length];
    const facade = createBuildingFacadeTextures(colHex, '#1e293b', 2, 3, anisotropy);
    track(facade.map);
    track(facade.emissiveMap);
    const villaMat = track(
      new THREE.MeshStandardMaterial({
        map: facade.map,
        emissiveMap: facade.emissiveMap,
        emissive: 0xffffff,
        emissiveIntensity: 0.0,
        roughness: 0.8,
      })
    );
    nightLitMaterials.push(villaMat);

    const yardW = w + 8;
    const yardD = d + 8;
    const wallH = 2.75;

    // Ground floor main mass + stepped upper Najdi volume for architectural variety
    const house = new THREE.Mesh(track(new THREE.BoxGeometry(w, h * 0.62, d)), villaMat);
    house.position.set(x, h * 0.31, z);
    house.castShadow = !isSoftwareGl;
    house.receiveShadow = true;
    group.add(house);

    const upperMass = new THREE.Mesh(
      track(new THREE.BoxGeometry(w * 0.76, h * 0.42, d * 0.82)),
      villaMat
    );
    upperMass.position.set(x + (seed % 2 === 0 ? 1.1 : -1.1), h * 0.81, z);
    upperMass.castShadow = !isSoftwareGl;
    group.add(upperMass);

    // Decorative Mashrabiya screen + shaded entry portico
    const mash = new THREE.Mesh(
      track(new THREE.BoxGeometry(w * 0.32, h * 0.38, 0.35)),
      mashrabiyaMat
    );
    mash.position.set(x, h * 0.75, z + (facingDir === 'S' ? d * 0.44 : -d * 0.44));
    group.add(mash);

    const parapet = new THREE.Mesh(
      track(new THREE.BoxGeometry(w * 0.79, 0.65, d * 0.85)),
      boundaryWallMat
    );
    parapet.position.set(x + (seed % 2 === 0 ? 1.1 : -1.1), h + 0.25, z);
    group.add(parapet);

    const acUnit = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.85, 1.0)), pillarMat);
    acUnit.position.set(x + w * 0.18, h + 0.75, z - d * 0.18);
    group.add(acUnit);

    // Perimeter Courtyard Walls + Corner Pilasters
    const wallN = new THREE.Mesh(track(new THREE.BoxGeometry(yardW, wallH, 0.48)), boundaryWallMat);
    wallN.position.set(x, wallH / 2, z - yardD / 2);
    group.add(wallN);

    const wallS = new THREE.Mesh(track(new THREE.BoxGeometry(yardW, wallH, 0.48)), boundaryWallMat);
    wallS.position.set(x, wallH / 2, z + yardD / 2);
    group.add(wallS);

    const wallE = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, wallH, yardD)), boundaryWallMat);
    wallE.position.set(x + yardW / 2, wallH / 2, z);
    group.add(wallE);

    const wallW = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, wallH, yardD)), boundaryWallMat);
    wallW.position.set(x - yardW / 2, wallH / 2, z);
    group.add(wallW);

    [
      [x - yardW / 2, z - yardD / 2],
      [x + yardW / 2, z - yardD / 2],
      [x - yardW / 2, z + yardD / 2],
      [x + yardW / 2, z + yardD / 2],
    ].forEach(([px, pz]) => {
      const pilaster = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.85, wallH + 0.45, 0.85)),
        mashrabiyaMat
      );
      pilaster.position.set(px, (wallH + 0.45) / 2, pz);
      group.add(pilaster);
    });

    // Ornate Saudi Villa Gate
    const gate = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          facingDir === 'N' || facingDir === 'S' ? 4.6 : 0.6,
          2.6,
          facingDir === 'N' || facingDir === 'S' ? 0.6 : 4.6
        )
      ),
      gateGoldMat
    );
    const gateTrim = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          facingDir === 'N' || facingDir === 'S' ? 4.7 : 0.68,
          0.25,
          facingDir === 'N' || facingDir === 'S' ? 0.68 : 4.7
        )
      ),
      gateAccentMat
    );
    const gx = facingDir === 'E' ? x + yardW / 2 : facingDir === 'W' ? x - yardW / 2 : x;
    const gz = facingDir === 'S' ? z + yardD / 2 : facingDir === 'N' ? z - yardD / 2 : z;
    gate.position.set(gx, 1.3, gz);
    gateTrim.position.set(gx, 2.45, gz);
    group.add(gate);
    group.add(gateTrim);

    collidersBox.push({
      minX: x - yardW / 2 - 0.3,
      maxX: x + yardW / 2 + 0.3,
      minZ: z - yardD / 2 - 0.3,
      maxZ: z + yardD / 2 + 0.3,
      minY: 0,
      maxY: h + 1,
    });
  };

  const villaCoords: Array<[number, number, 'N' | 'S' | 'E' | 'W']> = [
    [-95, -340, 'S'],
    [-230, -340, 'S'],
    [-355, -340, 'S'],
    [-95, -180, 'N'],
    [-230, -180, 'N'],
    [-355, -180, 'N'],
    [-95, -60, 'E'],
    [-230, -60, 'S'],
    [-355, -60, 'W'],
    [-95, 60, 'E'],
    [-230, 60, 'N'],
    [-355, 60, 'W'],
    [-110, 180, 'N'],
    [-230, 180, 'N'],
    [-355, 180, 'N'],
  ];
  villaCoords.forEach(([vx, vz, dir], idx) => {
    buildSaudiVilla(
      vx,
      vz,
      16 + (idx % 3) * 3,
      14 + (idx % 2) * 3,
      7.2 + (idx % 3) * 1.4,
      dir,
      idx
    );
  });

  // Neighborhood Mosque
  const mosqueBase = new THREE.Mesh(track(new THREE.BoxGeometry(22, 7.5, 22)), boundaryWallMat);
  mosqueBase.position.set(-100, 3.75, -280);
  mosqueBase.castShadow = !isSoftwareGl;
  group.add(mosqueBase);
  const mosqueDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(5.5, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
    track(new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.65, roughness: 0.25 }))
  );
  mosqueDome.position.set(-100, 7.5, -280);
  group.add(mosqueDome);
  const minaret = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.5, 23, 14)), boundaryWallMat);
  minaret.position.set(-88, 11.5, -270);
  minaret.castShadow = !isSoftwareGl;
  group.add(minaret);
  collidersBox.push({ minX: -112, maxX: -87, minZ: -292, maxZ: -268, minY: 0, maxY: 12 });

  // --- 7. Saudi Commercial District (Arcades, Illuminated Windows, Arabic Signage) ---
  const shopWindowMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x101c2c,
      roughness: 0.08,
      metalness: 0.2,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.22,
      clearcoat: 1.0,
    })
  );
  const commercialSignMaterials: THREE.MeshStandardMaterial[] = [];

  const buildCommercialBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    titleAr: string,
    titleEn: string,
    bgHex: string,
    accentHex: string,
    signFace: 'W' | 'S' | 'N' | 'E'
  ) => {
    const facade = createBuildingFacadeTextures(
      '#d9d5cb',
      '#1e293b',
      Math.max(2, Math.floor(h / 4.2)),
      4,
      anisotropy
    );
    track(facade.map);
    track(facade.emissiveMap);

    const bldgMat = track(
      new THREE.MeshStandardMaterial({
        map: facade.map,
        emissiveMap: facade.emissiveMap,
        emissive: 0xffffff,
        emissiveIntensity: 0.0,
        roughness: 0.72,
      })
    );
    nightLitMaterials.push(bldgMat);

    const bldg = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), bldgMat);
    bldg.position.set(x, h / 2, z);
    bldg.castShadow = !isSoftwareGl;
    bldg.receiveShadow = true;
    group.add(bldg);

    // Architectural roof crown & ground-floor commercial canopy overhang
    const cornice = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.6, 0.55, d + 0.6)),
      mashrabiyaMat
    );
    cornice.position.set(x, h + 0.25, z);
    group.add(cornice);

    const arcadeCanopy = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 1.8, 0.32, d + 1.8)),
      pillarMat
    );
    arcadeCanopy.position.set(x, 3.65, z);
    group.add(arcadeCanopy);

    const storefront = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.15, 3.3, d + 0.15)),
      shopWindowMat
    );
    storefront.position.set(x, 1.7, z);
    group.add(storefront);

    const signTex = track(createArabicShopSignTexture(titleAr, titleEn, bgHex, accentHex));
    const signMat = track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
        roughness: 0.28,
      })
    );
    commercialSignMaterials.push(signMat);

    const signW = signFace === 'N' || signFace === 'S' ? w * 0.82 : d * 0.82;
    const signMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(signW, 2.8)), signMat);
    if (signFace === 'W') {
      signMesh.position.set(x - w / 2 - 0.18, 5.1, z);
      signMesh.rotation.y = -Math.PI / 2;
    } else if (signFace === 'E') {
      signMesh.position.set(x + w / 2 + 0.18, 5.1, z);
      signMesh.rotation.y = Math.PI / 2;
    } else if (signFace === 'S') {
      signMesh.position.set(x, 5.1, z + d / 2 + 0.18);
    } else {
      signMesh.position.set(x, 5.1, z - d / 2 - 0.18);
      signMesh.rotation.y = Math.PI;
    }
    group.add(signMesh);

    collidersBox.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: 0,
      maxY: h,
    });
  };

  buildCommercialBuilding(72, -175, 22, 26, 12, 'بقالة النخيل ٢٤ ساعة', 'AL-NAKHEEL BAQALA', '#065f46', '#facc15', 'W');
  buildCommercialBuilding(72, -25, 24, 24, 15, 'مطعم البخاري والشاورما', 'BUKHARI & SHAWARMA', '#7c2d12', '#fb923c', 'W');
  buildCommercialBuilding(72, 75, 22, 24, 11, 'قهوة رشفة نجد المختصة', 'SPECIALTY COFFEE', '#1e293b', '#f59e0b', 'W');
  buildCommercialBuilding(205, -180, 28, 22, 10, 'ورشة الخليج للسيارات', 'GULF CAR WORKSHOP', '#1e3a8a', '#f97316', 'S');
  buildCommercialBuilding(255, -180, 22, 22, 9, 'بنشر وكفرات السريع', 'TIRE & ALIGNMENT', '#7f1d1d', '#fde047', 'S');
  buildCommercialBuilding(205, -60, 26, 20, 8, 'مغسلة سيارات البريق', 'EXPRESS CAR WASH', '#0369a1', '#38bdf8', 'N');
  buildCommercialBuilding(345, -60, 26, 28, 20, 'برج العليا التجاري', 'OLAYA COMMERCIAL TOWER', '#334155', '#f97316', 'W');
  buildCommercialBuilding(345, 75, 24, 26, 14, 'تموينات ومخبز السعادة', 'SUPERMARKET & BAKERY', '#14532d', '#fbbf24', 'W');
  buildCommercialBuilding(205, -310, 34, 26, 26, 'فندق قصر الرياض', 'RIYADH PALACE HOTEL', '#1e293b', '#d97706', 'S');

  buildCommercialBuilding(-140, 310, 32, 24, 10, 'مستودعات ومصنع الخليج', 'INDUSTRIAL LOGISTICS', '#3f3f46', '#f97316', 'S');
  buildCommercialBuilding(-325, 310, 30, 28, 11, 'مركز صيانة وتعديل', 'PERFORMANCE GARAGE', '#27272a', '#fb923c', 'E');

  // --- 8. Player Drive-In Garage Pad ---
  buildCommercialBuilding(80, -80, 20, 26, 9, 'معرض وكراج كامري', 'CAMRY SHOWROOM & GARAGE', '#111827', '#f97316', 'W');
  const garagePad = new THREE.Mesh(
    track(new THREE.RingGeometry(4.2, 5.3, 36)),
    track(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }))
  );
  garagePad.rotation.x = -Math.PI / 2;
  garagePad.position.set(56, 0.08, -80);
  group.add(garagePad);

  // --- 9. Gas Stations ---
  const buildGasStation = (x: number, z: number) => {
    const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 }));
    const canopyTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 0.7,
      })
    );

    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(20, 1.1, 14)), canopyMat);
    canopy.position.set(x, 5.8, z);
    canopy.castShadow = !isSoftwareGl;
    group.add(canopy);

    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(20.3, 0.45, 14.3)), canopyTrimMat);
    trim.position.set(x, 5.8, z);
    group.add(trim);

    [-7, 7].forEach((cx) => {
      [-4.5, 4.5].forEach((cz) => {
        const post = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.32, 0.32, 5.6, 12)),
          canopyMat
        );
        post.position.set(x + cx, 2.8, z + cz);
        group.add(post);
      });
    });

    [-4.5, 4.5].forEach((px) => {
      const pump = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.4, 2.1, 0.9)),
        track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4 }))
      );
      pump.position.set(x + px, 1.05, z);
      group.add(pump);
      collidersBox.push({
        minX: x + px - 0.8,
        maxX: x + px + 0.8,
        minZ: z - 0.6,
        maxZ: z + 0.6,
        minY: 0,
        maxY: 3,
      });
    });

    buildCommercialBuilding(x, z - 12, 14, 7, 4.5, 'محطة وقود وتموينات', 'FUEL STATION 24H', '#0f766e', '#fb923c', 'S');
  };

  buildGasStation(-58, 145);
  buildGasStation(365, -165);

  // --- 10. Arabic Highway Signs & Glass Bus Stops ---
  const addHighwaySign = (x: number, z: number, rotY: number, ar: string, en: string) => {
    const tex = track(createRoadSignTexture(ar, en, 'highway'));
    const mat = track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(10, 3.6, 0.25)), mat);
    board.position.set(x, 7.2, z);
    board.rotation.y = rotY;
    group.add(board);

    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.3, 7.2, 10)), pillarMat);
    post.position.set(x + Math.cos(rotY) * 5.2, 3.6, z - Math.sin(rotY) * 5.2);
    group.add(post);
  };

  addHighwaySign(16, -260, 0, 'طريق الملك فهد · العليا', 'KING FAHD BLVD · OLAYA');
  addHighwaySign(-16, 260, Math.PI, 'حي النخيل · الصناعية', 'AL-NAKHEEL · INDUSTRIAL');
  addHighwaySign(395, -210, Math.PI / 2, 'الكورنيش البحري', 'COASTAL CORNICHE');
  addHighwaySign(175, 178, 0, 'مواقف متعددة الأدوار', 'MULTI-FLOOR PARKING');

  // Bus Stop Shelters along Boulevard & Corniche
  const busGlassMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.1 })
  );
  [
    [18, -110, 0],
    [-18, 95, Math.PI],
    [440, 20, 0],
  ].forEach(([bx, bz, bry]) => {
    const shelter = new THREE.Group();
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.14, 4.6)), pillarMat);
    roof.position.y = 2.6;
    shelter.add(roof);
    const back = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 2.4, 4.4)), busGlassMat);
    back.position.set(0.75, 1.3, 0);
    shelter.add(back);
    const bench = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.45, 3.2)), mashrabiyaMat);
    bench.position.set(0.2, 0.45, 0);
    shelter.add(bench);
    shelter.position.set(bx, 0, bz);
    shelter.rotation.y = bry;
    group.add(shelter);
  });

  // --- 11. Traffic Lights ---
  const createTrafficLight = (x: number, z: number, rotY: number, axis: 'NS' | 'EW') => {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8)), pillarMat);
    pole.position.set(x, 3.1, z);
    group.add(pole);

    const box = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.6, 1.8, 0.55)),
      track(new THREE.MeshStandardMaterial({ color: 0x18181b }))
    );
    box.position.set(x, 5.5, z);
    box.rotation.y = rotY;
    group.add(box);

    const makeLamp = (dy: number, col: number) => {
      const m = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.18, 10, 10)),
        track(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2 }))
      );
      m.position.set(x + Math.sin(rotY) * 0.28, 5.5 + dy, z + Math.cos(rotY) * 0.28);
      group.add(m);
      return m;
    };

    trafficLights.push({
      x,
      z,
      axis,
      redMesh: makeLamp(0.5, 0xef4444),
      amberMesh: makeLamp(0, 0xf59e0b),
      greenMesh: makeLamp(-0.5, 0x22c55e),
    });
  };

  [
    [17, -255, 0, 'NS'],
    [-17, -225, Math.PI, 'NS'],
    [17, 225, 0, 'NS'],
    [-17, 255, Math.PI, 'NS'],
    [408, -17, -Math.PI / 2, 'EW'],
    [442, 17, Math.PI / 2, 'EW'],
  ].forEach(([lx, lz, rot, ax]) =>
    createTrafficLight(lx as number, lz as number, rot as number, ax as 'NS' | 'EW')
  );

  // --- 12. Authentic Sculpted 3D Date Palm Trees & Desert Shrubs (NO Primitive Cones!) ---
  const palmPositions: Array<[number, number]> = [];
  for (let z = -390; z <= 390; z += 36) {
    if (Math.abs(z) > 36 && Math.abs(Math.abs(z) - 240) > 22) {
      palmPositions.push([0, z]);
    }
    palmPositions.push([452, z]);
  }
  for (let x = -380; x <= -70; x += 48) {
    palmPositions.push([x, -222]);
    palmPositions.push([x, 222]);
  }

  const trunkGeo = track(createPalmTrunkGeometry());
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x6f5136, roughness: 0.92 }));
  const frondsGeo = track(createPalmCanopyGeometry());
  const frondsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2e6f33,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );

  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  const palmFronds = new THREE.InstancedMesh(frondsGeo, frondsMat, palmPositions.length);
  palmTrunks.castShadow = !isSoftwareGl;
  palmFronds.castShadow = !isSoftwareGl;

  const frondColor = new THREE.Color();
  palmPositions.forEach(([px, pz], idx) => {
    const scale = 0.88 + (idx % 5) * 0.06;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, idx * 1.15, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, 7.2 * scale, pz);
    dummy.updateMatrix();
    palmFronds.setMatrixAt(idx, dummy.matrix);

    frondColor.setHex(idx % 3 === 0 ? 0x357a38 : idx % 3 === 1 ? 0x2b6930 : 0x3f843d);
    palmFronds.setColorAt(idx, frondColor);

    collidersCircle.push({ x: px, z: pz, radius: 0.55, minY: 0, maxY: 8 });
  });
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmFronds.instanceMatrix.needsUpdate = true;
  if (palmFronds.instanceColor) palmFronds.instanceColor.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmFronds.computeBoundingSphere();
  group.add(palmTrunks);
  group.add(palmFronds);

  // Boulevard Shrubs & Desert Acacia Bushes (Instanced)
  const bushPositions: Array<[number, number]> = [];
  for (let z = -370; z <= 370; z += 18) {
    if (Math.abs(z) > 36 && Math.abs(Math.abs(z) - 240) > 22) {
      bushPositions.push([0, z]);
    }
  }
  const bushGeo = track(new THREE.DodecahedronGeometry(0.85, 1));
  const bushMat = track(new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.9 }));
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushPositions.length);
  bushPositions.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0.52, bz);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(1.2, 0.72, 1.4);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
  });
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // Double-Arm Streetlights along main avenues (Instanced)
  const polePositions: Array<[number, number, number]> = [];
  for (let z = -390; z <= 390; z += 45) {
    if (Math.abs(z) > 35) {
      polePositions.push([15.5, z, -Math.PI / 2]);
      polePositions.push([-15.5, z, Math.PI / 2]);
      polePositions.push([412, z, Math.PI / 2]);
    }
  }
  const slPoleGeo = track(new THREE.CylinderGeometry(0.11, 0.17, 8.4, 8));
  const slPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.28 }));
  const slArmGeo = track(new THREE.BoxGeometry(0.14, 0.14, 1.8));
  const slHeadGeo = track(new THREE.BoxGeometry(0.55, 0.16, 1.2));
  const slHeadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xffedd5,
      emissiveIntensity: 0.2,
    })
  );

  const slPoles = new THREE.InstancedMesh(slPoleGeo, slPoleMat, polePositions.length);
  const slArms = new THREE.InstancedMesh(slArmGeo, slPoleMat, polePositions.length);
  const slHeads = new THREE.InstancedMesh(slHeadGeo, slHeadMat, polePositions.length);
  polePositions.forEach(([px, pz, rot], idx) => {
    dummy.position.set(px, 4.2, pz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slPoles.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px + Math.sin(rot) * 0.85, 8.35, pz + Math.cos(rot) * 0.85);
    dummy.updateMatrix();
    slArms.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px + Math.sin(rot) * 1.45, 8.28, pz + Math.cos(rot) * 1.45);
    dummy.updateMatrix();
    slHeads.setMatrixAt(idx, dummy.matrix);
  });
  slPoles.instanceMatrix.needsUpdate = true;
  slArms.instanceMatrix.needsUpdate = true;
  slHeads.instanceMatrix.needsUpdate = true;
  slPoles.computeBoundingSphere();
  slArms.computeBoundingSphere();
  slHeads.computeBoundingSphere();
  group.add(slPoles);
  group.add(slArms);
  group.add(slHeads);

  // --- 13. Drift Zone Ground Rings & Time Attack Checkpoint Gates ---
  DRIFT_ZONES.forEach((dz) => {
    const zoneRing = new THREE.Mesh(
      track(new THREE.RingGeometry(dz.radius - 1.2, dz.radius, 48)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
        })
      )
    );
    zoneRing.rotation.x = -Math.PI / 2;
    zoneRing.position.set(dz.centerX, dz.isGarage ? PG_FLOOR_H * PG_LEVELS + 0.08 : 0.08, dz.centerZ);
    group.add(zoneRing);
  });

  const cpCurrentGate = new THREE.Group();
  const cpRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  const cpGroundRing = new THREE.Mesh(track(new THREE.RingGeometry(5.5, 6.8, 36)), cpRingMat);
  cpGroundRing.rotation.x = -Math.PI / 2;
  cpGroundRing.position.y = 0.12;
  cpCurrentGate.add(cpGroundRing);

  const cpBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(6.2, 6.2, 16, 28, 1, true)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  cpBeam.position.y = 8;
  cpCurrentGate.add(cpBeam);
  cpCurrentGate.visible = false;
  group.add(cpCurrentGate);

  // --- 14. Ground Height & Surface Solver ---
  const getGroundInfo = (x: number, z: number, currentY: number): GroundInfo => {
    if (x >= RAMP_MIN_X && x <= RAMP_MAX_X && z >= RAMP_MIN_Z && z <= RAMP_MAX_Z) {
      const t = (RAMP_MAX_Z - z) / rampLen;
      let bestH = 0.06;
      let bestDist = Infinity;
      for (let lvl = 0; lvl < PG_LEVELS; lvl++) {
        const h = (lvl + t) * PG_FLOOR_H;
        const d = Math.abs(currentY - h);
        if (d < bestDist && d < 3.0) {
          bestDist = d;
          bestH = h;
        }
      }
      return { height: bestH, surface: 'concrete', normalY: Math.cos(rampSlopeAngle) };
    }

    if (
      x >= PG_CENTER_X - PG_HALF_W &&
      x <= PG_CENTER_X + PG_HALF_W &&
      z >= PG_CENTER_Z - PG_HALF_D &&
      z <= PG_CENTER_Z + PG_HALF_D
    ) {
      let bestLvl = 0;
      let bestDiff = Infinity;
      for (let lvl = 0; lvl <= PG_LEVELS; lvl++) {
        const fy = lvl * PG_FLOOR_H;
        const diff = Math.abs(currentY - fy);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestLvl = lvl;
        }
      }
      return {
        height: bestLvl === 0 ? 0.06 : bestLvl * PG_FLOOR_H,
        surface: 'concrete',
        normalY: 1,
      };
    }

    if (z >= UG_CENTER_Z - 20 && z <= UG_CENTER_Z + 20) {
      if (x >= 173 && x <= 227 && currentY < 1.2) {
        return { height: UG_FLOOR_Y, surface: 'concrete', normalY: 1 };
      }
      if (x >= 148 && x < 173 && z >= 15 && z <= 35 && currentY < 1.5) {
        const t = (x - 148) / 25;
        return { height: -t * 3.8, surface: 'concrete', normalY: Math.cos(ugRampAngle) };
      }
    }

    for (let i = 0; i < SPEED_BUMPS.length; i++) {
      const sb = SPEED_BUMPS[i];
      if (sb.horizontal) {
        if (Math.abs(x - sb.x) < sb.width * 0.5 && Math.abs(z - sb.z) < 0.9) {
          return {
            height: 0.16 * Math.cos(((z - sb.z) / 0.9) * (Math.PI / 2)),
            surface: 'asphalt',
            normalY: 1,
          };
        }
      } else {
        if (Math.abs(z - sb.z) < sb.width * 0.5 && Math.abs(x - sb.x) < 0.9) {
          return {
            height: 0.16 * Math.cos(((x - sb.x) / 0.9) * (Math.PI / 2)),
            surface: 'asphalt',
            normalY: 1,
          };
        }
      }
    }

    if (Math.abs(x) > 455 || Math.abs(z) > 455) {
      return { height: desertHeight(x, z), surface: 'sand', normalY: 1 };
    }

    const onRoad =
      Math.abs(x) <= 15 ||
      Math.abs(x - 425) <= 13 ||
      Math.abs(x + 420) <= 12 ||
      Math.abs(z) <= 13 ||
      Math.abs(z - 240) <= 12 ||
      Math.abs(z + 240) <= 12 ||
      Math.abs(z - 425) <= 12 ||
      Math.abs(z + 425) <= 12 ||
      (x >= -310 && x <= -140 && z >= 260 && z <= 395) ||
      Math.hypot(x, z) <= 30 ||
      Math.abs(x + 165) <= 8 ||
      Math.abs(x + 295) <= 8 ||
      Math.abs(x - 130) <= 8 ||
      Math.abs(x - 295) <= 8 ||
      Math.abs(z + 120) <= 8 ||
      Math.abs(z - 120) <= 8 ||
      Math.abs(z - 195) <= 9;

    return {
      height: onRoad ? 0.04 : 0.02,
      surface: onRoad ? 'asphalt' : 'offroad',
      normalY: 1,
    };
  };

  const getDistrictAt = (x: number, z: number): DistrictDef => {
    for (let i = 0; i < DISTRICTS.length - 1; i++) {
      const d = DISTRICTS[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return d;
      }
    }
    return DISTRICTS[DISTRICTS.length - 1];
  };

  let prevRainFlag: boolean | null = null;
  const updateDynamicLighting = (isNight: boolean, isRain: boolean, elapsed: number) => {
    slHeadMat.emissiveIntensity = isNight ? 2.8 : 0.15;
    studMat.emissiveIntensity = isNight ? 2.2 : 0.35;
    pgLightStripMat.emissiveIntensity = isNight ? 2.4 : 1.0;
    shopWindowMat.emissiveIntensity = isNight ? 0.95 : 0.15;

    commercialSignMaterials.forEach((m) => {
      m.emissiveIntensity = isNight ? 1.15 : 0.25;
    });
    nightLitMaterials.forEach((m) => {
      m.emissiveIntensity = isNight ? 0.85 : 0.0;
    });

    if (prevRainFlag !== isRain) {
      prevRainFlag = isRain;
      asphaltMat.roughnessMap = isRain ? asphaltTex.wetRoughnessMap : null;
      asphaltMat.roughness = isRain ? 0.48 : 0.78;
      asphaltMat.metalness = isRain ? 0.28 : 0.06;
      asphaltMat.needsUpdate = true;
      concreteMat.roughness = isRain ? 0.32 : 0.74;
    }

    const phase = elapsed % 12;
    trafficLights.forEach((tl) => {
      const isNS = tl.axis === 'NS';
      const green = isNS ? phase < 5 : phase >= 6 && phase < 11;
      const amber = isNS ? phase >= 5 && phase < 6 : phase >= 11;
      const red = !green && !amber;

      (tl.greenMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = green ? 2.6 : 0.05;
      (tl.amberMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = amber ? 2.6 : 0.05;
      (tl.redMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = red ? 2.6 : 0.05;
    });
  };

  const setActiveCheckpoints = (
    route: TimeAttackRouteDef | null,
    currentIdx: number
  ) => {
    if (!route || currentIdx >= route.checkpoints.length) {
      cpCurrentGate.visible = false;
      return;
    }
    const cp = route.checkpoints[currentIdx];
    cpCurrentGate.position.set(cp.x, cp.y, cp.z);
    cpCurrentGate.visible = true;
  };

  return {
    group,
    collidersBox,
    collidersCircle,
    districts: DISTRICTS,
    pois: WORLD_POIS,
    driftZones: DRIFT_ZONES,
    timeAttackRoutes: TIME_ATTACK_ROUTES,
    trafficLights,
    roadSegmentsForMinimap,
    getGroundInfo,
    getDistrictAt,
    updateDynamicLighting,
    setActiveCheckpoints,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
