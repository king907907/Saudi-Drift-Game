import * as THREE from 'three';
import { VehicleConfig } from '../types/game';
import {
  createDashboardClusterTexture,
  createSaudiPlateTexture,
  createTireTreadTexture,
} from './textures';

export interface CamryModelRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheelFLSteer: THREE.Group;
  wheelFRSteer: THREE.Group;
  wheelFLSpin: THREE.Group;
  wheelFRSpin: THREE.Group;
  wheelRLSpin: THREE.Group;
  wheelRRSpin: THREE.Group;
  steeringWheelPivot: THREE.Group;
  headlightLeftSpot: THREE.SpotLight;
  headlightRightSpot: THREE.SpotLight;
  applyConfig: (cfg: VehicleConfig) => void;
  updateLights: (opts: {
    headlights: boolean;
    braking: boolean;
    reversing: boolean;
    leftSignalOn: boolean;
    rightSignalOn: boolean;
    blinkPhase: boolean;
  }) => void;
  updateGauges: (speedKmh: number, rpm: number) => void;
  dispose: () => void;
}

const WHEEL_RADIUS = 0.34;
const WHEEL_WIDTH = 0.235;
const FRONT_AXLE_Z = 1.41;
const REAR_AXLE_Z = -1.41;
const TRACK_HALF_X = 0.805;

/**
 * Generates a sculpted 3D automotive lower body shell (front bumper -> hood -> fenders -> doors -> rear quarter -> rear bumper)
 * using cross-sectional lofting so panels curve organically in 3D with real clearcoat highlights.
 */
function createSculptedLowerBodyGeometry(): THREE.BufferGeometry {
  // Stations along Z from rear (-2.42) to front (+2.44)
  // [z, halfWidthBottom, halfWidthShoulder, halfWidthTop, bottomY, shoulderY, topY, hoodDomeAdd]
  const stations: Array<[number, number, number, number, number, number, number, number]> = [
    [-2.42, 0.72, 0.76, 0.62, 0.28, 0.78, 0.96, 0.0], // Rear bumper center face
    [-2.30, 0.83, 0.87, 0.71, 0.24, 0.86, 0.99, 0.0], // Rear bumper corners
    [-2.02, 0.88, 0.91, 0.75, 0.23, 0.92, 1.01, 0.0], // Trunk deck mid
    [-1.72, 0.90, 0.93, 0.76, 0.23, 0.94, 1.00, 0.0], // Rear wheel arch behind
    [-1.41, 0.89, 0.95, 0.77, 0.44, 0.95, 0.98, 0.0], // Rear axle (arch raised)
    [-1.08, 0.88, 0.92, 0.76, 0.22, 0.94, 0.96, 0.0], // Rear door rear
    [-0.45, 0.87, 0.91, 0.76, 0.21, 0.93, 0.95, 0.0], // B-pillar waist
    [0.25, 0.87, 0.91, 0.76, 0.21, 0.93, 0.95, 0.0], // Front door mid
    [0.95, 0.88, 0.92, 0.75, 0.22, 0.94, 0.96, 0.02], // Base of windshield / cowl
    [1.12, 0.88, 0.93, 0.75, 0.23, 0.93, 0.93, 0.03], // Front wheel arch rear
    [1.41, 0.89, 0.95, 0.74, 0.44, 0.90, 0.90, 0.035], // Front axle (arch raised)
    [1.72, 0.87, 0.92, 0.72, 0.23, 0.84, 0.85, 0.03], // Front wheel arch front
    [2.12, 0.83, 0.87, 0.67, 0.22, 0.75, 0.78, 0.025], // Nose taper
    [2.36, 0.74, 0.77, 0.56, 0.22, 0.66, 0.70, 0.015], // Front bumper corner
    [2.45, 0.52, 0.56, 0.38, 0.23, 0.60, 0.64, 0.0], // Front bumper nose tip
  ];

  // Cross-section U points from right-bottom -> right-shoulder -> center-top -> left-shoulder -> left-bottom
  const ringSegs = 14;
  const cols = ringSegs + 1;
  const rows = stations.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const [z, wBot, wSh, wTop, yBot, ySh, yTop, dome] = stations[r];
    for (let c = 0; c <= ringSegs; c++) {
      // s from -1 (right) to +1 (left)
      const t = c / ringSegs;
      const s = t * 2 - 1;
      const absS = Math.abs(s);

      let x = 0;
      let y = 0;

      if (absS >= 0.72) {
        // Lower side skirt / wheel flare curvature
        const k = THREE.MathUtils.clamp((1 - absS) / 0.28, 0, 1); // 0 at bottom edge, 1 at shoulder
        x = Math.sign(s) * THREE.MathUtils.lerp(wBot, wSh, Math.pow(k, 0.65));
        y = THREE.MathUtils.lerp(yBot, ySh, k);
      } else if (absS >= 0.42) {
        // Upper shoulder bevel inward toward beltline/hood edge
        const k = THREE.MathUtils.clamp((0.72 - absS) / 0.30, 0, 1); // 0 at shoulder, 1 at top edge
        x = Math.sign(s) * THREE.MathUtils.lerp(wSh, wTop, k);
        y = THREE.MathUtils.lerp(ySh, yTop, Math.pow(k, 0.8));
      } else {
        // Hood / trunk top deck with subtle central Camry dome & fender creases
        const u = absS / 0.42; // 0 at center, 1 at top edge
        x = s * (wTop / 0.42);
        const crease = Math.cos(u * Math.PI * 0.5) * dome;
        y = yTop + crease;
      }

      positions.push(x, y, z);
      uvs.push(t, r / (rows - 1));
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < ringSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved automotive roof & pillar cap mesh connecting smoothly from windshield header to C-pillar.
 */
function createSculptedRoofGeometry(): THREE.BufferGeometry {
  const stations: Array<[number, number, number]> = [
    [-1.62, 0.72, 1.02], // C-pillar trunk junction
    [-1.18, 0.69, 1.27], // Rear glass upper
    [-0.65, 0.67, 1.40], // Rear roof crown
    [0.0, 0.67, 1.43], // Roof peak
    [0.45, 0.66, 1.39], // Windshield header
  ];

  const cols = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < stations.length; r++) {
    const [z, halfW, yCenter] = stations[r];
    for (let c = 0; c < cols; c++) {
      const t = c / (cols - 1);
      const s = t * 2 - 1;
      const x = s * halfW;
      const crownDrop = (s * s) * 0.045;
      positions.push(x, yCenter - crownDrop, z);
      uvs.push(t, r / (stations.length - 1));
    }
  }

  for (let r = 0; r < stations.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved automotive windshield / rear glass plane.
 */
function createCurvedGlassGeometry(
  width: number,
  height: number,
  curveDepth: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 12, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    // Gentle convex bow outward along local +Z
    const bulge = (1 - nx * nx * 0.75) * (1 - ny * ny * 0.25) * curveDepth;
    pos.setZ(i, bulge);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildCamry2019Model(
  initialConfig: VehicleConfig,
  isSoftwareGl = false
): CamryModelRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Shared Textures ---
  const plateTex = track(createSaudiPlateTexture(initialConfig.plateNumber));
  const dashTex = track(createDashboardClusterTexture());
  const tireTex = track(createTireTreadTexture());

  // --- Automotive Materials ---
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: initialConfig.color === 'white' ? 0xf3f2ed : 0x101216,
      metalness: initialConfig.color === 'white' ? 0.22 : 0.52,
      roughness: initialConfig.color === 'white' ? 0.14 : 0.11,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    })
  );

  const blackTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14161b,
      roughness: 0.58,
      metalness: 0.14,
    })
  );

  const grilleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181b21,
      roughness: 0.36,
      metalness: 0.42,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xedf1f6,
      metalness: 0.96,
      roughness: 0.09,
      envMapIntensity: 1.7,
    })
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1520,
      metalness: 0.08,
      roughness: 0.04,
      transparent: true,
      opacity: 0.46 + initialConfig.windowTint * 0.44,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const windshieldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x152230,
      metalness: 0.08,
      roughness: 0.04,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const panoGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x070b12,
      metalness: 0.18,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.75,
    })
  );

  const interiorDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d24,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const seatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262a32,
      roughness: 0.86,
      metalness: 0.03,
    })
  );

  const grandeWoodTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x452b1c,
      roughness: 0.22,
      metalness: 0.25,
    })
  );

  // Light Emissive Materials
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      emissive: 0xffffff,
      emissiveIntensity: 0.6,
      roughness: 0.08,
      metalness: 0.3,
    })
  );

  const drlMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.6,
      roughness: 0.08,
    })
  );

  const fogLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfff7ed,
      emissiveIntensity: 0.5,
      roughness: 0.08,
    })
  );

  const brakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
      roughness: 0.15,
    })
  );

  const reverseLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.15,
    })
  );

  const leftSignalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      roughness: 0.15,
    })
  );

  const rightSignalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      roughness: 0.15,
    })
  );

  // --- 1. Ground Contact Shadow ---
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.74)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 256);
  const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
  const contactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.38, 5.28)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

  // --- 2. Sculpted Lofted Body Shell + Inner Wheel Arch Tubs ---
  const bodyGeo = track(createSculptedLowerBodyGeometry());
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Sculpted Roof Cap
  const roofGeo = track(createSculptedRoofGeometry());
  const roofMesh = new THREE.Mesh(roofGeo, paintMat);
  roofMesh.castShadow = !isSoftwareGl;
  chassisGroup.add(roofMesh);

  // Underbody chassis pan + dark wheel-well arch liners (prevents any see-through)
  const underbody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.52, 0.12, 4.45)),
    blackTrimMat
  );
  underbody.position.set(0, 0.25, 0.02);
  chassisGroup.add(underbody);

  const archLinerGeo = track(
    new THREE.CylinderGeometry(0.41, 0.41, 0.28, 18, 1, false, 0, Math.PI)
  );
  archLinerGeo.rotateZ(Math.PI / 2);
  [
    [0.74, 0.34, FRONT_AXLE_Z],
    [-0.74, 0.34, FRONT_AXLE_Z],
    [0.74, 0.34, REAR_AXLE_Z],
    [-0.74, 0.34, REAR_AXLE_Z],
  ].forEach(([ax, ay, az]) => {
    const liner = new THREE.Mesh(archLinerGeo, blackTrimMat);
    liner.position.set(ax, ay, az);
    chassisGroup.add(liner);
  });

  // Rocker side sills & subtle door shutline moldings
  [-0.87, 0.87].forEach((sx) => {
    const sill = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.09, 2.04)),
      blackTrimMat
    );
    sill.position.set(sx, 0.23, 0);
    chassisGroup.add(sill);
  });

  // --- 3. Pillars, Curved Windshield, Curved Rear Glass, Side Windows & Mirrors ---
  // A-pillars & C-pillars (painted outer strips framing the glasshouse)
  [-0.68, 0.68].forEach((px) => {
    const aPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.075, 0.065, 0.72)),
      paintMat
    );
    aPillar.position.set(px, 1.18, 0.74);
    aPillar.rotation.x = 0.64;
    aPillar.rotation.y = Math.sign(px) * -0.06;
    chassisGroup.add(aPillar);

    const cPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.075, 0.98)),
      paintMat
    );
    cPillar.position.set(px, 1.22, -1.16);
    cPillar.rotation.x = -0.38;
    cPillar.rotation.y = Math.sign(px) * 0.04;
    chassisGroup.add(cPillar);
  });

  // Curved Front Windshield + Wipers
  const windshieldGeo = track(createCurvedGlassGeometry(1.36, 0.86, 0.09));
  const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  windshield.position.set(0, 1.17, 0.75);
  windshield.rotation.x = -Math.PI / 2 + 0.54;
  chassisGroup.add(windshield);

  [-0.28, 0.24].forEach((wx) => {
    const wiper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.015, 0.025)),
      blackTrimMat
    );
    wiper.position.set(wx, 0.96, 1.02);
    wiper.rotation.y = 0.14;
    chassisGroup.add(wiper);
  });

  // Curved Rear Glass
  const rearGlassGeo = track(createCurvedGlassGeometry(1.34, 0.92, 0.07));
  const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
  rearGlass.position.set(0, 1.21, -1.24);
  rearGlass.rotation.x = Math.PI / 2 + 0.39;
  chassisGroup.add(rearGlass);

  // Side windows + B-pillar blackouts + Sculpted Side Mirrors + Door Handles
  [-0.785, 0.785].forEach((sx) => {
    const sideWinShape = new THREE.Shape();
    sideWinShape.moveTo(0.84, 0.94);
    sideWinShape.lineTo(0.42, 1.35);
    sideWinShape.lineTo(-0.58, 1.37);
    sideWinShape.lineTo(-1.35, 1.13);
    sideWinShape.lineTo(-1.44, 0.96);
    sideWinShape.lineTo(0.84, 0.94);

    const sideWinGeo = track(new THREE.ShapeGeometry(sideWinShape));
    sideWinGeo.rotateY(-Math.PI / 2);
    const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
    sideWin.position.x = sx;
    chassisGroup.add(sideWin);

    // Gloss black B-pillar applique
    const bPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.42, 0.14)),
      blackTrimMat
    );
    bPillar.position.set(sx * 1.01, 1.15, -0.14);
    bPillar.rotation.z = Math.sign(sx) * 0.18;
    chassisGroup.add(bPillar);

    // Sculpted Side Mirror with integrated amber turn signal strip
    const mirrorArm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.04, 0.065)),
      blackTrimMat
    );
    mirrorArm.position.set(sx + Math.sign(sx) * 0.14, 0.91, 0.68);
    chassisGroup.add(mirrorArm);

    const mirrorCap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.095, 0.12)),
      paintMat
    );
    mirrorCap.position.set(sx + Math.sign(sx) * 0.21, 0.94, 0.66);
    mirrorCap.castShadow = !isSoftwareGl;
    chassisGroup.add(mirrorCap);

    const mirrorSignal = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.09, 0.018, 0.02)),
      sx > 0 ? leftSignalMat : rightSignalMat
    );
    mirrorSignal.position.set(sx + Math.sign(sx) * 0.22, 0.94, 0.725);
    chassisGroup.add(mirrorSignal);

    // Door handles (Standard = body paint)
    [0.20, -0.66].forEach((hz) => {
      const handleBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.04, 0.034, 0.18)),
        paintMat
      );
      handleBody.position.set(Math.sign(sx) * 0.915, 0.80, hz);
      chassisGroup.add(handleBody);
    });
  });

  // --- 4. Authentic 2019 Saudi/GCC Front Fascia ---
  // Curved Upper V-bar Grille + Toyota Oval Emblem
  const upperGrilleBg = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.88, 0.11, 0.08)),
    grilleMat
  );
  upperGrilleBg.position.set(0, 0.63, 2.38);
  chassisGroup.add(upperGrilleBg);

  const upperChromeWing = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.026, 0.05)),
    chromeMat
  );
  upperChromeWing.position.set(0, 0.67, 2.42);
  chassisGroup.add(upperChromeWing);

  const emblemRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.048, 0.01, 10, 20)),
    chromeMat
  );
  emblemRing.position.set(0, 0.64, 2.445);
  emblemRing.scale.set(1.32, 0.92, 1);
  chassisGroup.add(emblemRing);

  // Lower GCC Wide Horizontal-Slat Grille (5 curved horizontal blades)
  const lowerGrilleBg = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.26, 0.24, 0.08)),
    grilleMat
  );
  lowerGrilleBg.position.set(0, 0.38, 2.39);
  chassisGroup.add(lowerGrilleBg);

  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.22 - i * 0.035, 0.018, 0.045)),
      blackTrimMat
    );
    slat.position.set(0, 0.29 + i * 0.046, 2.432);
    chassisGroup.add(slat);
  }

  // Front Saudi License Plate
  const frontPlate = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.48, 0.12)),
    track(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.3 }))
  );
  frontPlate.position.set(0, 0.44, 2.46);
  chassisGroup.add(frontPlate);

  // Headlight Assemblies (Swept XV70 projector pods + L-shaped DRLs + corner turn indicators)
  [-0.58, 0.58].forEach((hx) => {
    const isLeft = hx > 0;
    const housing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.40, 0.13, 0.20)),
      blackTrimMat
    );
    housing.position.set(hx, 0.65, 2.26);
    housing.rotation.y = isLeft ? 0.32 : -0.32;
    chassisGroup.add(housing);

    // Projector lens ring
    const lens = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 14)),
      headlightMat
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(hx - Math.sign(hx) * 0.04, 0.66, 2.36);
    chassisGroup.add(lens);

    const drl = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.022, 0.04)),
      drlMat
    );
    drl.position.set(hx, 0.60, 2.36);
    drl.rotation.y = isLeft ? 0.32 : -0.32;
    chassisGroup.add(drl);

    const frontTurn = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.038, 0.05)),
      isLeft ? leftSignalMat : rightSignalMat
    );
    frontTurn.position.set(hx + Math.sign(hx) * 0.14, 0.64, 2.28);
    frontTurn.rotation.y = isLeft ? 0.40 : -0.40;
    chassisGroup.add(frontTurn);
  });

  // Real Headlight SpotLights
  const headlightLeftSpot = new THREE.SpotLight(0xf6f9ff, 0, 75, Math.PI / 5, 0.55, 1.3);
  headlightLeftSpot.position.set(0.58, 0.66, 2.42);
  headlightLeftSpot.target.position.set(0.45, 0.1, 24);
  chassisGroup.add(headlightLeftSpot);
  chassisGroup.add(headlightLeftSpot.target);

  const headlightRightSpot = new THREE.SpotLight(0xf6f9ff, 0, 75, Math.PI / 5, 0.55, 1.3);
  headlightRightSpot.position.set(-0.58, 0.66, 2.42);
  headlightRightSpot.target.position.set(-0.45, 0.1, 24);
  chassisGroup.add(headlightRightSpot);
  chassisGroup.add(headlightRightSpot.target);

  // --- 5. Rear Fascia (2019 Camry Taillights, Chrome Trunk Garnish, Plate, Valance) ---
  const rearChromeBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.06, 0.03, 0.04)),
    chromeMat
  );
  rearChromeBar.position.set(0, 0.80, -2.385);
  chassisGroup.add(rearChromeBar);

  const rearEmblem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.044, 0.009, 10, 18)),
    chromeMat
  );
  rearEmblem.position.set(0, 0.835, -2.395);
  rearEmblem.scale.set(1.3, 0.92, 1);
  chassisGroup.add(rearEmblem);

  const rearPlate = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.48, 0.12)),
    track(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.3 }))
  );
  rearPlate.position.set(0, 0.66, -2.425);
  rearPlate.rotation.y = Math.PI;
  chassisGroup.add(rearPlate);

  [-0.58, 0.58].forEach((tx) => {
    const isLeft = tx > 0;
    const tailMain = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.12, 0.08)),
      brakeLightMat
    );
    tailMain.position.set(tx, 0.80, -2.36);
    tailMain.rotation.y = isLeft ? -0.24 : 0.24;
    chassisGroup.add(tailMain);

    const revBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.15, 0.038, 0.05)),
      reverseLightMat
    );
    revBar.position.set(tx - Math.sign(tx) * 0.09, 0.77, -2.385);
    chassisGroup.add(revBar);

    const rearTurn = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.038, 0.05)),
      isLeft ? leftSignalMat : rightSignalMat
    );
    rearTurn.position.set(tx + Math.sign(tx) * 0.13, 0.76, -2.36);
    chassisGroup.add(rearTurn);
  });

  const chmsl = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.03, 0.04)),
    brakeLightMat
  );
  chmsl.position.set(0, 1.03, -1.65);
  chassisGroup.add(chmsl);

  const rearValance = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.13, 0.08)),
    blackTrimMat
  );
  rearValance.position.set(0, 0.31, -2.39);
  chassisGroup.add(rearValance);

  // --- 6. Trim-Specific Sub-Assemblies (Standard vs Grande 2019 GCC) ---
  const standardGroup = new THREE.Group();
  const grandeGroup = new THREE.Group();
  chassisGroup.add(standardGroup);
  chassisGroup.add(grandeGroup);

  // Standard (ستاندر): Single right chrome exhaust tip + matte bumper side vents
  const stdExhaust = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 16)),
    chromeMat
  );
  stdExhaust.rotation.x = Math.PI / 2;
  stdExhaust.position.set(-0.54, 0.25, -2.41);
  standardGroup.add(stdExhaust);

  [-0.68, 0.68].forEach((fx) => {
    const stdCornerVent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.11, 0.05)),
      blackTrimMat
    );
    stdCornerVent.position.set(fx, 0.39, 2.38);
    stdCornerVent.rotation.y = Math.sign(fx) * 0.28;
    standardGroup.add(stdCornerVent);
  });

  // Grande (جراندي):
  // 1) Panoramic gloss-black glass roof + shark-fin antenna
  const panoRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.18, 0.032, 1.32)),
    panoGlassMat
  );
  panoRoof.position.set(0, 1.415, -0.22);
  grandeGroup.add(panoRoof);

  const sharkFin = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.042, 0.15, 4)),
    paintMat
  );
  sharkFin.rotation.x = -Math.PI / 2.6;
  sharkFin.position.set(0, 1.43, -0.88);
  grandeGroup.add(sharkFin);

  // 2) Chrome lower grille U-trim + LED fog lights with chrome bezels + Tri-beam DRL accent
  const grandeGrilleTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.30, 0.024, 0.05)),
    chromeMat
  );
  grandeGrilleTrim.position.set(0, 0.268, 2.43);
  grandeGroup.add(grandeGrilleTrim);

  [-0.68, 0.68].forEach((fx) => {
    const fogBezel = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.052, 0.013, 10, 18)),
      chromeMat
    );
    fogBezel.position.set(fx, 0.38, 2.39);
    fogBezel.rotation.y = Math.sign(fx) * 0.28;
    grandeGroup.add(fogBezel);

    const fogBulb = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.042, 14)),
      fogLightMat
    );
    fogBulb.position.set(fx, 0.38, 2.395);
    fogBulb.rotation.y = Math.sign(fx) * 0.28;
    grandeGroup.add(fogBulb);

    // Chrome door handles & chrome window beltline trim
    [0.20, -0.66].forEach((hz) => {
      const chromeHandle = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.044, 0.032, 0.17)),
        chromeMat
      );
      chromeHandle.position.set(Math.sign(fx) * 0.918, 0.80, hz);
      grandeGroup.add(chromeHandle);
    });

    const beltChrome = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.025, 0.022, 2.15)),
      chromeMat
    );
    beltChrome.position.set(Math.sign(fx) * 0.81, 0.945, -0.25);
    grandeGroup.add(beltChrome);
  });

  // 3) Subtle OEM trunk lip spoiler + dual chrome exhaust tips + silver rear valance bar
  const lipSpoiler = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.32, 0.042, 0.11)),
    paintMat
  );
  lipSpoiler.position.set(0, 1.005, -2.28);
  grandeGroup.add(lipSpoiler);

  [-0.54, 0.54].forEach((ex) => {
    const tip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.046, 0.046, 0.18, 16)),
      chromeMat
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.25, -2.41);
    grandeGroup.add(tip);
  });

  const rearChromeDiffuser = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.12, 0.024, 0.04)),
    chromeMat
  );
  rearChromeDiffuser.position.set(0, 0.265, -2.425);
  grandeGroup.add(rearChromeDiffuser);

  // --- 7. Detailed Interior + Live Rotating Gauge Needles + Interior Rearview Mirror ---
  const interiorGroup = new THREE.Group();
  chassisGroup.add(interiorGroup);

  const dashBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.44, 0.28, 0.46)),
    interiorDarkMat
  );
  dashBase.position.set(0, 0.82, 0.62);
  interiorGroup.add(dashBase);

  const clusterHood = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.42, 0.16, 0.18)),
    interiorDarkMat
  );
  clusterHood.position.set(0.36, 0.94, 0.54);
  interiorGroup.add(clusterHood);

  const clusterScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.36, 0.13)),
    track(
      new THREE.MeshStandardMaterial({
        map: dashTex,
        emissiveMap: dashTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      })
    )
  );
  clusterScreen.position.set(0.36, 0.93, 0.448);
  clusterScreen.rotation.y = Math.PI;
  interiorGroup.add(clusterScreen);

  // Live RPM & Speedometer Needles
  const needleMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide })
  );
  const needleGeo = track(new THREE.PlaneGeometry(0.008, 0.042));
  needleGeo.translate(0, 0.018, 0);

  const rpmNeedlePivot = new THREE.Group();
  rpmNeedlePivot.position.set(0.455, 0.93, 0.444);
  const rpmNeedleMesh = new THREE.Mesh(needleGeo, needleMat);
  rpmNeedleMesh.rotation.y = Math.PI;
  rpmNeedlePivot.add(rpmNeedleMesh);
  interiorGroup.add(rpmNeedlePivot);

  const speedNeedlePivot = new THREE.Group();
  speedNeedlePivot.position.set(0.265, 0.93, 0.444);
  const speedNeedleMesh = new THREE.Mesh(needleGeo, needleMat);
  speedNeedleMesh.rotation.y = Math.PI;
  speedNeedlePivot.add(speedNeedleMesh);
  interiorGroup.add(speedNeedlePivot);

  // Center Infotainment Screen & Console Tunnel
  const centerConsole = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.34, 1.15)),
    interiorDarkMat
  );
  centerConsole.position.set(0, 0.54, 0.18);
  interiorGroup.add(centerConsole);

  const infoScreen = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.15, 0.04)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        emissive: 0x1e3a5f,
        emissiveIntensity: 0.65,
        roughness: 0.15,
      })
    )
  );
  infoScreen.position.set(0, 0.86, 0.41);
  interiorGroup.add(infoScreen);

  // Interior Rearview Mirror
  const rearViewMirror = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.055, 0.04)),
    interiorDarkMat
  );
  rearViewMirror.position.set(0, 1.31, 0.42);
  interiorGroup.add(rearViewMirror);

  // Grande Woodgrain/Metallic Dash Inlay
  const grandeDashAccent = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.40, 0.032, 0.045)),
    grandeWoodTrimMat
  );
  grandeDashAccent.position.set(0, 0.80, 0.382);
  grandeGroup.add(grandeDashAccent);

  // Gear shifter
  const shifterStalk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.022, 0.14, 10)),
    chromeMat
  );
  shifterStalk.position.set(0, 0.74, 0.22);
  interiorGroup.add(shifterStalk);

  // Animated Steering Wheel (LHD Saudi spec X = +0.36)
  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0.36, 0.89, 0.36);
  steeringWheelPivot.rotation.x = -0.35;
  interiorGroup.add(steeringWheelPivot);

  const swRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.165, 0.019, 12, 28)),
    interiorDarkMat
  );
  steeringWheelPivot.add(swRim);

  const swHub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16)),
    interiorDarkMat
  );
  swHub.rotation.x = Math.PI / 2;
  steeringWheelPivot.add(swHub);

  const spokeH = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.30, 0.03, 0.02)),
    chromeMat
  );
  steeringWheelPivot.add(spokeH);

  const spokeV = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.15, 0.02)),
    chromeMat
  );
  spokeV.position.y = -0.075;
  steeringWheelPivot.add(spokeV);

  // Front Bucket Seats + Rear Bench
  [-0.36, 0.36].forEach((seatX) => {
    const cushion = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.12, 0.48)),
      seatMat
    );
    cushion.position.set(seatX, 0.44, -0.08);
    interiorGroup.add(cushion);

    const backrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.44, 0.56, 0.13)),
      seatMat
    );
    backrest.position.set(seatX, 0.72, -0.32);
    backrest.rotation.x = -0.18;
    interiorGroup.add(backrest);

    const headrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.22, 0.16, 0.09)),
      seatMat
    );
    headrest.position.set(seatX, 1.06, -0.38);
    interiorGroup.add(headrest);
  });

  const rearBench = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.38, 0.16, 0.48)),
    seatMat
  );
  rearBench.position.set(0, 0.46, -0.92);
  interiorGroup.add(rearBench);

  // --- 8. Lathe-Profiled Tires, Calipers, and Both 3D Hubcap Styles (طيس السوح & طيس الوكالة) ---
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      map: tireTex,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const steelRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.5,
      metalness: 0.6,
    })
  );

  const soohCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc0c6ce,
      roughness: 0.32,
      metalness: 0.65,
      envMapIntensity: 1.35,
    })
  );

  const wakalaCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e7ee,
      roughness: 0.18,
      metalness: 0.86,
      envMapIntensity: 1.55,
    })
  );

  const brakeDiscMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa2ab,
      roughness: 0.32,
      metalness: 0.88,
    })
  );

  const caliperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.35,
      metalness: 0.55,
    })
  );

  const soohGroups: THREE.Group[] = [];
  const wakalaGroups: THREE.Group[] = [];

  // Lathe tire cross-section profile around Y axis, then rotated so axle is X!
  const hw = WHEEL_WIDTH * 0.5;
  const tireProfile = [
    new THREE.Vector2(0.22, -hw * 0.9),
    new THREE.Vector2(0.31, -hw),
    new THREE.Vector2(WHEEL_RADIUS, -hw * 0.82),
    new THREE.Vector2(WHEEL_RADIUS, hw * 0.82),
    new THREE.Vector2(0.31, hw),
    new THREE.Vector2(0.22, hw * 0.9),
  ];
  const tireGeo = track(new THREE.LatheGeometry(tireProfile, 28));
  tireGeo.rotateZ(Math.PI / 2);

  // Lathe convex dish profile for طيس السوح
  const soohDishProfile = [
    new THREE.Vector2(0.0, 0.025),
    new THREE.Vector2(0.055, 0.025),
    new THREE.Vector2(0.075, 0.012),
    new THREE.Vector2(0.165, 0.016),
    new THREE.Vector2(0.222, -0.006),
  ];
  const soohDishGeo = track(new THREE.LatheGeometry(soohDishProfile, 24));

  const barrelGeo = track(
    new THREE.CylinderGeometry(0.225, 0.225, WHEEL_WIDTH * 0.88, 24)
  );
  barrelGeo.rotateZ(Math.PI / 2);

  const discGeo = track(new THREE.CylinderGeometry(0.168, 0.168, 0.028, 20));
  discGeo.rotateZ(Math.PI / 2);

  const createWheelAssembly = (isLeftSide: boolean) => {
    const steerGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    steerGroup.add(spinGroup);

    const outSign = isLeftSide ? 1 : -1;

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    spinGroup.add(tire);

    const barrel = new THREE.Mesh(barrelGeo, steelRimMat);
    spinGroup.add(barrel);

    const rotor = new THREE.Mesh(discGeo, brakeDiscMat);
    rotor.position.x = outSign * 0.015;
    spinGroup.add(rotor);

    // Non-spinning brake caliper attached to steerGroup
    const caliper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.055, 0.11, 0.075)),
      caliperMat
    );
    caliper.position.set(outSign * 0.02, 0.06, -0.11);
    steerGroup.add(caliper);

    // --- Hubcap Option A: طيس السوح (Convex Lathe Dish Steelie Cover) ---
    const soohGroup = new THREE.Group();
    soohGroup.position.x = outSign * (WHEEL_WIDTH * 0.44);
    spinGroup.add(soohGroup);
    soohGroups.push(soohGroup);

    const soohDish = new THREE.Mesh(soohDishGeo, soohCapMat);
    soohDish.rotation.z = outSign * (-Math.PI / 2);
    soohGroup.add(soohDish);

    // 12 radial steelie ventilation slots
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const vent = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.012, 0.028, 0.020)),
        steelRimMat
      );
      vent.position.set(outSign * 0.014, Math.cos(a) * 0.175, Math.sin(a) * 0.175);
      vent.rotation.x = a;
      soohGroup.add(vent);
    }

    // --- Hubcap Option B: طيس الوكالة (2019 GCC Camry 10-Spoke Machined Cover) ---
    const wakalaGroup = new THREE.Group();
    wakalaGroup.position.x = outSign * (WHEEL_WIDTH * 0.46);
    spinGroup.add(wakalaGroup);
    wakalaGroups.push(wakalaGroup);

    const wakalaOuterRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.218, 0.017, 10, 28)),
      wakalaCapMat
    );
    wakalaOuterRing.rotation.y = Math.PI / 2;
    wakalaGroup.add(wakalaOuterRing);

    const wakalaBack = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.208, 0.208, 0.012, 24)),
      steelRimMat
    );
    wakalaBack.rotation.z = outSign * (Math.PI / 2);
    wakalaBack.position.x = -outSign * 0.015;
    wakalaGroup.add(wakalaBack);

    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.19, 0.19].forEach((offset) => {
        const a = baseAngle + offset;
        const spoke = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.022, 0.168, 0.027)),
          wakalaCapMat
        );
        spoke.position.set(
          outSign * 0.005,
          Math.cos(a) * 0.125,
          Math.sin(a) * 0.125
        );
        spoke.rotation.x = -a;
        wakalaGroup.add(spoke);
      });
    }

    const wakalaCenter = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.052, 0.058, 0.034, 18)),
      wakalaCapMat
    );
    wakalaCenter.rotation.z = outSign * (Math.PI / 2);
    wakalaCenter.position.x = outSign * 0.01;
    wakalaGroup.add(wakalaCenter);

    const wakalaEmblem = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.026, 0.006, 8, 16)),
      chromeMat
    );
    wakalaEmblem.rotation.y = Math.PI / 2;
    wakalaEmblem.position.x = outSign * 0.028;
    wakalaGroup.add(wakalaEmblem);

    return { steerGroup, spinGroup };
  };

  const fl = createWheelAssembly(true);
  fl.steerGroup.position.set(TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z);
  root.add(fl.steerGroup);

  const fr = createWheelAssembly(false);
  fr.steerGroup.position.set(-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z);
  root.add(fr.steerGroup);

  const rl = createWheelAssembly(true);
  rl.steerGroup.position.set(TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z);
  root.add(rl.steerGroup);

  const rr = createWheelAssembly(false);
  rr.steerGroup.position.set(-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z);
  root.add(rr.steerGroup);

  // --- 9. Apply Configuration, Light State & Live Gauge Needles ---
  const applyConfig = (cfg: VehicleConfig) => {
    const isGrande = cfg.variant === 'grande';
    standardGroup.visible = !isGrande;
    grandeGroup.visible = isGrande;

    if (cfg.color === 'white') {
      paintMat.color.setHex(0xf3f2ed);
      paintMat.metalness = 0.22;
      paintMat.roughness = 0.14;
    } else {
      paintMat.color.setHex(0x101216);
      paintMat.metalness = 0.52;
      paintMat.roughness = 0.11;
    }

    const useSooh = cfg.hubcap === 'sooh';
    soohGroups.forEach((g) => (g.visible = useSooh));
    wakalaGroups.forEach((g) => (g.visible = !useSooh));

    glassMat.opacity = 0.42 + THREE.MathUtils.clamp(cfg.windowTint, 0, 0.75) * 0.55;
  };

  const updateLights: CamryModelRig['updateLights'] = ({
    headlights,
    braking,
    reversing,
    leftSignalOn,
    rightSignalOn,
    blinkPhase,
  }) => {
    headlightMat.emissiveIntensity = headlights ? 3.2 : 0.25;
    drlMat.emissiveIntensity = headlights ? 2.5 : 1.1;
    fogLightMat.emissiveIntensity = headlights ? 2.2 : 0.1;
    headlightLeftSpot.intensity = headlights ? 16 : 0;
    headlightRightSpot.intensity = headlights ? 16 : 0;

    brakeLightMat.emissiveIntensity = braking ? 3.4 : headlights ? 0.95 : 0.18;
    reverseLightMat.emissiveIntensity = reversing ? 2.8 : 0.0;

    leftSignalMat.emissiveIntensity = leftSignalOn && blinkPhase ? 3.2 : 0.0;
    rightSignalMat.emissiveIntensity = rightSignalOn && blinkPhase ? 3.2 : 0.0;
  };

  const updateGauges = (speedKmh: number, rpm: number) => {
    // Sweep needles clockwise from bottom-left (-127 deg) to bottom-right (+127 deg) from driver POV
    const rpmFrac = THREE.MathUtils.clamp((rpm - 600) / 7400, 0, 1);
    const spdFrac = THREE.MathUtils.clamp(speedKmh / 240, 0, 1);
    rpmNeedlePivot.rotation.z = THREE.MathUtils.lerp(-2.22, 2.22, rpmFrac);
    speedNeedlePivot.rotation.z = THREE.MathUtils.lerp(-2.22, 2.22, spdFrac);
  };

  applyConfig(initialConfig);

  return {
    root,
    chassisGroup,
    wheelFLSteer: fl.steerGroup,
    wheelFRSteer: fr.steerGroup,
    wheelFLSpin: fl.spinGroup,
    wheelFRSpin: fr.spinGroup,
    wheelRLSpin: rl.spinGroup,
    wheelRRSpin: rr.spinGroup,
    steeringWheelPivot,
    headlightLeftSpot,
    headlightRightSpot,
    applyConfig,
    updateLights,
    updateGauges,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
