import * as THREE from 'three';
import { SurfaceType } from '../types/game';
import { createSmokeTexture } from './textures';

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  r: number;
  g: number;
  b: number;
}

const MAX_SMOKE = 180;
const MAX_SKID_MARKS = 260;
const MAX_RAIN = 420;

export class ParticleSystem {
  public group = new THREE.Group();

  private smokeMesh: THREE.InstancedMesh;
  private smokePool: ParticleItem[] = [];
  private smokeCursor = 0;

  private skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private lastSkidLeft = new THREE.Vector3();
  private lastSkidRight = new THREE.Vector3();
  private hasLastSkid = false;

  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private rainEnabled = false;

  private dummy = new THREE.Object3D();
  private tempColor = new THREE.Color();
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    // 1. Pooled Tire Smoke / Desert Dust
    const smokeTex = createSmokeTexture();
    this.disposables.push(smokeTex);

    const smokeGeo = new THREE.PlaneGeometry(1.1, 1.1);
    const smokeMat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(smokeGeo, smokeMat);

    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_SMOKE * 3),
      3
    );

    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokePool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0.01,
        r: 1,
        g: 1,
        b: 1,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      this.smokeMesh.setColorAt(i, this.tempColor.setRGB(1, 1, 1));
    }
    this.group.add(this.smokeMesh);

    // 2. Pooled Persistent Skid Marks
    const skidGeo = new THREE.PlaneGeometry(0.28, 0.95);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0f1115,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(skidGeo, skidMat);

    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKID_MARKS);
    this.skidMesh.frustumCulled = false;
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.group.add(this.skidMesh);

    // 3. Pooled Rain Streaks
    const rainGeo = new THREE.BufferGeometry();
    this.rainPositions = new Float32Array(MAX_RAIN * 3);
    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 60;
      this.rainPositions[i * 3 + 1] = Math.random() * 28;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.22,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.disposables.push(rainGeo, rainMat);
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);
  }

  public setRain(enabled: boolean): void {
    this.rainEnabled = enabled;
    this.rainPoints.visible = enabled;
  }

  public emitTireEffect(
    x: number,
    y: number,
    z: number,
    yaw: number,
    slip: number,
    surface: SurfaceType,
    isHandbraking: boolean,
    densityScale: number
  ): void {
    if (slip < 2.2 && !(surface === 'sand' && slip > 1.0)) {
      this.hasLastSkid = false;
      return;
    }

    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    // Rear left & rear right tire contact points
    const rlX = x - sinY * 1.41 + cosY * 0.805;
    const rlZ = z - cosY * 1.41 - sinY * 0.805;
    const rrX = x - sinY * 1.41 - cosY * 0.805;
    const rrZ = z - cosY * 1.41 + sinY * 0.805;

    // Skid marks on asphalt / concrete
    if ((surface === 'asphalt' || surface === 'concrete') && (slip > 3.0 || isHandbraking)) {
      if (this.hasLastSkid) {
        const dist = Math.hypot(rlX - this.lastSkidLeft.x, rlZ - this.lastSkidLeft.z);
        if (dist > 0.65) {
          this.placeSkid(rlX, y + 0.04, rlZ, yaw);
          this.placeSkid(rrX, y + 0.04, rrZ, yaw);
          this.lastSkidLeft.set(rlX, y, rlZ);
          this.lastSkidRight.set(rrX, y, rrZ);
        }
      } else {
        this.lastSkidLeft.set(rlX, y, rlZ);
        this.lastSkidRight.set(rrX, y, rrZ);
        this.hasLastSkid = true;
      }
    } else {
      this.hasLastSkid = false;
    }

    // Smoke / Dust spawn
    if (Math.random() < Math.min(0.9, (slip * 0.14) * densityScale)) {
      const isSand = surface === 'sand' || surface === 'offroad';
      const r = isSand ? 0.84 : 0.94;
      const g = isSand ? 0.71 : 0.95;
      const b = isSand ? 0.50 : 0.97;
      this.spawnParticle(rlX, y + 0.25, rlZ, (Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4, 0.9, r, g, b);
      this.spawnParticle(rrX, y + 0.25, rrZ, (Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4, 0.9, r, g, b);
    }
  }

  private placeSkid(x: number, y: number, z: number, yaw: number): void {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = (this.skidCursor + 1) % MAX_SKID_MARKS;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    r: number,
    g: number,
    b: number
  ): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = maxLife;
    p.scale = 0.7;
    p.r = r;
    p.g = g;
    p.b = b;
  }

  public update(dt: number, camera: THREE.Camera, playerX: number, playerY: number, playerZ: number): void {
    // Update smoke/dust billboards facing camera
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const t = p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.scale = 0.65 + t * 2.5;

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.quaternion.copy(camera.quaternion);
      this.dummy.scale.setScalar(p.scale);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      const fade = 1 - t;
      this.smokeMesh.setColorAt(i, this.tempColor.setRGB(p.r * fade, p.g * fade, p.b * fade));
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;

    // Update Rain around player
    if (this.rainEnabled) {
      for (let i = 0; i < MAX_RAIN; i++) {
        let rx = this.rainPositions[i * 3];
        let ry = this.rainPositions[i * 3 + 1];
        let rz = this.rainPositions[i * 3 + 2];

        ry -= 26 * dt;
        rx -= 2.5 * dt;
        if (ry < playerY - 1) {
          rx = playerX + (Math.random() - 0.5) * 65;
          ry = playerY + 18 + Math.random() * 14;
          rz = playerZ + (Math.random() - 0.5) * 65;
        }
        this.rainPositions[i * 3] = rx;
        this.rainPositions[i * 3 + 1] = ry;
        this.rainPositions[i * 3 + 2] = rz;
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
