import * as THREE from 'three';
import { createSaudiPlateTexture } from './textures';
import { TrafficLightNode } from './saudiWorld';

export interface TrafficCarState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetSpeed: number;
  laneAxis: 'NS' | 'EW';
  laneCoord: number;
  dir: 1 | -1;
  stunTimer: number;
  mesh: THREE.Group;
}

interface TrafficLaneDef {
  axis: 'NS' | 'EW';
  fixedCoord: number;
  dir: 1 | -1;
  minBound: number;
  maxBound: number;
  targetSpeed: number;
}

const LANES: TrafficLaneDef[] = [
  { axis: 'NS', fixedCoord: 7.5, dir: 1, minBound: -415, maxBound: 415, targetSpeed: 16 },
  { axis: 'NS', fixedCoord: -7.5, dir: -1, minBound: -415, maxBound: 415, targetSpeed: 16 },
  { axis: 'NS', fixedCoord: 430, dir: 1, minBound: -415, maxBound: 415, targetSpeed: 18 },
  { axis: 'NS', fixedCoord: 420, dir: -1, minBound: -415, maxBound: 415, targetSpeed: 18 },
  { axis: 'EW', fixedCoord: 245, dir: 1, minBound: -410, maxBound: 415, targetSpeed: 14 },
  { axis: 'EW', fixedCoord: 235, dir: -1, minBound: -410, maxBound: 415, targetSpeed: 14 },
  { axis: 'EW', fixedCoord: -235, dir: 1, minBound: -410, maxBound: 415, targetSpeed: 14 },
  { axis: 'EW', fixedCoord: -245, dir: -1, minBound: -410, maxBound: 415, targetSpeed: 14 },
];

const CAR_COLORS = [0xf1f5f9, 0x161920, 0x94a3b8, 0xc9b99f, 0x334155, 0x7c2d12, 0x1e3a5f];

export class TrafficSystem {
  public group = new THREE.Group();
  public activeCars: TrafficCarState[] = [];
  private parkedCars: THREE.Group[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private maxActiveCount = 16;

  constructor(isSoftwareGl = false) {
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.23, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.75 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.65 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b121c,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 0.9,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 1.1,
    });
    const plateTex = createSaudiPlateTexture('ا ب ج 4021');
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 });

    this.disposables.push(
      wheelGeo,
      rimGeo,
      wheelMat,
      rimMat,
      trimMat,
      glassMat,
      headMat,
      tailMat,
      plateTex,
      plateMat
    );

    const buildTrafficVehicle = (kind: 'sedan' | 'suv' | 'pickup', colorHex: number) => {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.18,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
      });
      this.disposables.push(bodyMat);

      const totalLen = kind === 'pickup' ? 4.95 : kind === 'suv' ? 4.78 : 4.65;
      const lowerH = kind === 'suv' ? 0.66 : 0.56;

      // Sculpted beveled chassis silhouette
      const shape = new THREE.Shape();
      const hl = totalLen * 0.5;
      if (kind === 'suv') {
        shape.moveTo(hl, 0.28);
        shape.lineTo(hl, 0.78);
        shape.lineTo(hl - 1.1, 0.96);
        shape.lineTo(hl - 1.75, 1.56);
        shape.lineTo(-hl + 0.35, 1.56);
        shape.lineTo(-hl + 0.08, 0.98);
        shape.lineTo(-hl, 0.32);
      } else if (kind === 'pickup') {
        shape.moveTo(hl, 0.30);
        shape.lineTo(hl, 0.76);
        shape.lineTo(hl - 1.15, 0.94);
        shape.lineTo(hl - 1.68, 1.48);
        shape.lineTo(-0.3, 1.48);
        shape.lineTo(-0.35, 0.94);
        shape.lineTo(-hl, 0.92);
        shape.lineTo(-hl, 0.32);
      } else {
        shape.moveTo(hl, 0.24);
        shape.lineTo(hl, 0.66);
        shape.lineTo(hl - 1.15, 0.88);
        shape.lineTo(hl - 1.85, 1.36);
        shape.lineTo(-hl + 1.45, 1.36);
        shape.lineTo(-hl + 0.65, 0.94);
        shape.lineTo(-hl, 0.86);
        shape.lineTo(-hl, 0.28);
      }
      shape.closePath();

      const bodyGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 1.66,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      bodyGeo.rotateY(-Math.PI / 2);
      bodyGeo.translate(0.83, 0, 0);
      this.disposables.push(bodyGeo);

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = !isSoftwareGl;
      body.receiveShadow = true;
      g.add(body);

      // Cabin greenhouse glass wrap
      const cabinLen = kind === 'suv' ? 2.45 : kind === 'pickup' ? 1.25 : 1.9;
      const cabinZ = kind === 'pickup' ? 0.35 : -0.22;
      const cabinY = kind === 'suv' ? 1.25 : 1.16;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, lowerH * 0.76, cabinLen),
        glassMat
      );
      cabin.position.set(0, cabinY, cabinZ);
      g.add(cabin);

      // Grille + Bumpers + Saudi Plates
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.22, 0.08),
        trimMat
      );
      grille.position.set(0, 0.52, hl + 0.02);
      g.add(grille);

      const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), plateMat);
      fPlate.position.set(0, 0.42, hl + 0.07);
      g.add(fPlate);

      const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), plateMat);
      rPlate.position.set(0, 0.55, -hl - 0.06);
      rPlate.rotation.y = Math.PI;
      g.add(rPlate);

      // Headlights & Taillights
      [-0.60, 0.60].forEach((lx) => {
        const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.06), headMat);
        hlMesh.position.set(lx, 0.60, hl + 0.02);
        g.add(hlMesh);

        const tlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), tailMat);
        tlMesh.position.set(lx, 0.68, -hl - 0.02);
        g.add(tlMesh);
      });

      // 4 Wheels with metallic rims
      const wheelZ = kind === 'pickup' ? 1.48 : 1.35;
      [
        [0.82, 0.33, wheelZ],
        [-0.82, 0.33, wheelZ],
        [0.82, 0.33, -wheelZ],
        [-0.82, 0.33, -wheelZ],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        g.add(w);
        const r = new THREE.Mesh(rimGeo, rimMat);
        r.position.set(wx, wy, wz);
        g.add(r);
      });

      return g;
    };

    const kinds: Array<'sedan' | 'suv' | 'pickup'> = ['sedan', 'suv', 'pickup'];
    for (let i = 0; i < 20; i++) {
      const lane = LANES[i % LANES.length];
      const posAlong = lane.minBound + ((i * 137) % (lane.maxBound - lane.minBound));
      const x = lane.axis === 'NS' ? lane.fixedCoord : posAlong;
      const z = lane.axis === 'EW' ? lane.fixedCoord : posAlong;
      const yaw =
        lane.axis === 'NS'
          ? lane.dir > 0
            ? 0
            : Math.PI
          : lane.dir > 0
          ? Math.PI / 2
          : -Math.PI / 2;

      const mesh = buildTrafficVehicle(kinds[i % 3], CAR_COLORS[i % CAR_COLORS.length]);
      mesh.position.set(x, 0.04, z);
      mesh.rotation.y = yaw;
      this.group.add(mesh);

      this.activeCars.push({
        x,
        z,
        yaw,
        speed: lane.targetSpeed,
        targetSpeed: lane.targetSpeed,
        laneAxis: lane.axis,
        laneCoord: lane.fixedCoord,
        dir: lane.dir,
        stunTimer: 0,
        mesh,
      });
    }

    const parkedSpots: Array<[number, number, number, number]> = [
      [25, 0.04, -175, 0],
      [25, 0.04, -28, 0],
      [25, 0.04, 72, 0],
      [-72, 0.04, -128, Math.PI / 2],
      [-195, 0.04, -128, Math.PI / 2],
      [176, 0.06, 111, 0],
      [192, 0.06, 111, 0],
      [184, 4.4, 111, 0],
      [216, 4.4, 111, 0],
      [440, 0.04, 65, 0],
      [440, 0.04, -155, 0],
    ];
    parkedSpots.forEach(([px, py, pz, ry], idx) => {
      const pm = buildTrafficVehicle(kinds[idx % 3], CAR_COLORS[(idx + 2) % CAR_COLORS.length]);
      pm.position.set(px, py, pz);
      pm.rotation.y = ry;
      this.group.add(pm);
      this.parkedCars.push(pm);
    });
  }

  public setDensity(count: number): void {
    this.maxActiveCount = Math.max(4, Math.min(this.activeCars.length, count));
    this.activeCars.forEach((c, idx) => {
      c.mesh.visible = idx < this.maxActiveCount;
    });
  }

  public update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    trafficLights: TrafficLightNode[]
  ): void {
    const cyclePhase = elapsed % 12;
    const nsGreen = cyclePhase < 5.2;
    const ewGreen = cyclePhase >= 6 && cyclePhase < 11.2;

    for (let i = 0; i < this.maxActiveCount; i++) {
      const car = this.activeCars[i];

      if (car.stunTimer > 0) {
        car.stunTimer -= dt;
        car.speed = THREE.MathUtils.damp(car.speed, 0, 8, dt);
        car.mesh.position.set(car.x, 0.04, car.z);
        continue;
      }

      let desiredSpeed = car.targetSpeed;

      const greenForMe = car.laneAxis === 'NS' ? nsGreen : ewGreen;
      if (!greenForMe) {
        for (let l = 0; l < trafficLights.length; l++) {
          const tl = trafficLights[l];
          if (tl.axis !== car.laneAxis) continue;
          const distAhead =
            car.laneAxis === 'NS' ? (tl.z - car.z) * car.dir : (tl.x - car.x) * car.dir;
          const lateralDist =
            car.laneAxis === 'NS' ? Math.abs(car.x - tl.x) : Math.abs(car.z - tl.z);
          if (lateralDist < 22 && distAhead > 4 && distAhead < 22) {
            desiredSpeed = 0;
            break;
          }
        }
      }

      const playerDistAlong =
        car.laneAxis === 'NS' ? (playerZ - car.z) * car.dir : (playerX - car.x) * car.dir;
      const playerLateral =
        car.laneAxis === 'NS' ? Math.abs(playerX - car.x) : Math.abs(playerZ - car.z);
      if (playerLateral < 3.4 && playerDistAlong > 2 && playerDistAlong < 18) {
        desiredSpeed = 0;
      }

      for (let j = 0; j < this.maxActiveCount; j++) {
        if (i === j) continue;
        const other = this.activeCars[j];
        if (other.laneAxis !== car.laneAxis || other.dir !== car.dir) continue;
        const sep =
          car.laneAxis === 'NS' ? (other.z - car.z) * car.dir : (other.x - car.x) * car.dir;
        const lat =
          car.laneAxis === 'NS' ? Math.abs(other.x - car.x) : Math.abs(other.z - car.z);
        if (lat < 2.2 && sep > 0 && sep < 14) {
          desiredSpeed = Math.min(desiredSpeed, other.speed * 0.8);
          if (sep < 7.5) desiredSpeed = 0;
        }
      }

      if (Math.hypot(car.x, car.z) < 28) {
        desiredSpeed = Math.min(desiredSpeed, 9);
      }

      car.speed = THREE.MathUtils.damp(car.speed, desiredSpeed, 4.5, dt);

      if (car.laneAxis === 'NS') {
        car.z += car.speed * car.dir * dt;
        if (car.z > 420) car.z = -415;
        if (car.z < -420) car.z = 415;
      } else {
        car.x += car.speed * car.dir * dt;
        if (car.x > 420) car.x = -410;
        if (car.x < -415) car.x = 415;
      }

      car.mesh.position.set(car.x, 0.04, car.z);
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
