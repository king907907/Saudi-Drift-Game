import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from '../audio/SoundEngine';
import {
  CameraMode,
  ChallengeResult,
  GameMode,
  GameSettings,
  ScreenState,
  TelemetryState,
  VehicleConfig,
} from '../types/game';
import { buildCamry2019Model, CamryModelRig } from './camryModel';
import { createGarageShowroom, GarageShowroomRig } from './garageShowroom';
import { InputManager } from './inputManager';
import { ParticleSystem } from './particles';
import {
  buildSaudiWorld,
  DRIFT_ZONES,
  SaudiWorldHandle,
  TIME_ATTACK_ROUTES,
  WORLD_POIS,
} from './saudiWorld';
import { createSkyAtmosphere, SkyAtmosphereRig } from './skyAtmosphere';
import { TrafficSystem } from './trafficSystem';
import { CamryPhysics } from './vehiclePhysics';

export interface GameEngineCallbacks {
  onTelemetry: (t: TelemetryState) => void;
  onEnterGarage: () => void;
  onPausePressed: () => void;
  onChallengeComplete: (res: ChallengeResult) => void;
  onSaveRecord: (
    type: 'free_drift' | 'drift_zone' | 'time_attack',
    key: string,
    value: number
  ) => void;
  onToggleMute: () => void;
  onToggleAssist: () => void;
  onToast: (msgKey: string) => void;
}

const CAMERA_MODES: CameraMode[] = ['chase', 'cockpit', 'dashboard', 'front'];

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private currentEnvMap: THREE.Texture | null = null;
  private clock = new THREE.Clock();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private garageSpot: THREE.SpotLight;

  private sky: SkyAtmosphereRig;
  private showroom: GarageShowroomRig;
  private camry: CamryModelRig;
  private world: SaudiWorldHandle;
  private traffic: TrafficSystem;
  private particles: ParticleSystem;
  private physics: CamryPhysics;
  private input: InputManager;
  public sound: SoundEngine;

  private settings: GameSettings;
  private vehicleConfig: VehicleConfig;
  private screenState: ScreenState = 'title';
  private gameMode: GameMode = 'free_roam';
  private cameraMode: CameraMode = 'chase';

  // Camera smoothing state (reusable vectors for zero GC)
  private camPos = new THREE.Vector3(0, 4, -190);
  private camLook = new THREE.Vector3(0, 1, -180);
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();

  // Garage Showroom state
  private garageView: 'exterior' | 'interior' = 'exterior';
  private garageOrbitYaw = 0.72;
  private garageOrbitPitch = 0.22;
  private garageOrbitDist = 5.4;
  private garageTurntableAngle = 0;
  private isDraggingOrbit = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private savedPlayerPose: { x: number; y: number; z: number; yaw: number } | null = null;

  // Lights & Blinkers state
  private headlightsOn = false;
  private leftSignal = false;
  private rightSignal = false;

  // Drift & Challenge state
  private currentDriftScore = 0;
  private driftCombo = 1.0;
  private driftDuration = 0;
  private driftGraceTimer = 0;
  private sessionDriftScore = 0;
  private bestFreeDrift = 0;
  private bestZoneScores: Record<string, number> = {};
  private bestTimeAttack: Record<string, number> = {};

  private activeDriftZoneId: string | null = null;
  private zoneScore = 0;
  private zoneCooldown = 0;

  private timeAttackActive = false;
  private timeAttackRouteId: string | null = null;
  private timeAttackElapsed = 0;
  private timeAttackCheckpoint = 0;

  private collisionFlash = 0;
  private cameraShake = 0;

  private frameId = 0;
  private disposed = false;
  private telemetryTimer = 0;
  private lastFpsCapRender = 0;

  constructor(
    container: HTMLElement,
    initialVehicle: VehicleConfig,
    initialSettings: GameSettings,
    initialRecords: {
      bestFreeDrift: number;
      bestZoneScores: Record<string, number>;
      bestTimeAttack: Record<string, number>;
    },
    callbacks: GameEngineCallbacks
  ) {
    this.container = container;
    this.vehicleConfig = { ...initialVehicle };
    this.settings = { ...initialSettings };
    this.bestFreeDrift = initialRecords.bestFreeDrift;
    this.bestZoneScores = { ...initialRecords.bestZoneScores };
    this.bestTimeAttack = { ...initialRecords.bestTimeAttack };
    this.callbacks = callbacks;

    // 1. Software WebGL Guard (strictly for rendering cost)
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer Setup
    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.antiAliasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(initW, initH);
    container.appendChild(this.renderer.domElement);

    // WebGL Context Loss Safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.startLoop();
    });

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, initW / initH, 0.12, 1600);

    // 4. GPU Post-Processing Pipeline (skipped cleanly on Software WebGL)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        0.34,
        0.35,
        0.9
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // 5. Lights
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0x8b6b4a, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.95);
    this.sunLight.position.set(60, 90, 40);
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const d = 85;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.garageSpot = new THREE.SpotLight(0xfff7ed, 0, 35, Math.PI / 4, 0.4, 1);
    this.garageSpot.position.set(0, 8, 0);
    this.scene.add(this.garageSpot);
    this.scene.add(this.garageSpot.target);

    // 6. Sky Atmosphere, Luxury Showroom, Saudi World, Camry, Traffic, Particles, Physics, Input, Audio
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.sky = createSkyAtmosphere();
    this.scene.add(this.sky.domeMesh);

    this.showroom = createGarageShowroom(maxAniso, this.isSoftwareGl);
    this.scene.add(this.showroom.group);

    this.world = buildSaudiWorld(maxAniso, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.camry = buildCamry2019Model(this.vehicleConfig, this.isSoftwareGl);
    this.scene.add(this.camry.root);

    this.traffic = new TrafficSystem(this.isSoftwareGl);
    this.scene.add(this.traffic.group);

    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    // Spawn on King Fahd Blvd near Commercial & Showroom
    this.physics = new CamryPhysics(6, 0.04, -180, 0);
    this.input = new InputManager();
    this.sound = new SoundEngine();

    // 7. Apply initial settings & environment reflections
    this.applySettings(this.settings);
    this.applyAtmosphere();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Listeners
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });

    this.startLoop();
  }

  // --- Public Control Methods ---
  public setScreenState(screen: ScreenState): void {
    const prev = this.screenState;
    this.screenState = screen;
    this.input.setActive(screen === 'playing');

    if (screen === 'garage' && prev !== 'garage') {
      this.sound.unlock();
      const s = this.physics.state;
      this.savedPlayerPose = { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
      this.garageView = 'exterior';
      this.garageOrbitYaw = 0.72;
      this.garageOrbitPitch = 0.22;
      this.garageOrbitDist = 5.4;
      this.garageTurntableAngle = 0;

      // Switch to dedicated luxury showroom stage
      this.world.group.visible = false;
      this.traffic.group.visible = false;
      this.particles.group.visible = false;
      this.sky.domeMesh.visible = false;
      this.showroom.group.visible = true;
      this.scene.background = new THREE.Color(0x0b0e14);
      this.scene.fog = null;

      this.physics.resetAt(0, 0.08, 0, 0);
    } else if (prev === 'garage' && screen !== 'garage') {
      // Restore open world & saved player pose
      this.showroom.group.visible = false;
      this.world.group.visible = true;
      this.traffic.group.visible = true;
      this.particles.group.visible = true;
      this.sky.domeMesh.visible = true;

      if (this.savedPlayerPose) {
        const p = this.savedPlayerPose;
        this.physics.resetAt(p.x, p.y, p.z, p.yaw);
        this.savedPlayerPose = null;
      }
      this.applyAtmosphere();
      if (screen === 'playing') {
        this.snapChaseCamera();
      }
    }

    if (screen !== 'playing') {
      this.input.clearAll();
    }
  }

  public setGarageView(view: 'exterior' | 'interior'): void {
    this.garageView = view;
    this.sound.playUiBeep(view === 'interior' ? 660 : 540);
  }

  public startMode(mode: GameMode, routeOrZoneId?: string): void {
    this.sound.unlock();
    // Ensure we exit showroom cleanly if launching straight from garage
    this.savedPlayerPose = null;
    this.showroom.group.visible = false;
    this.world.group.visible = true;
    this.traffic.group.visible = true;
    this.particles.group.visible = true;
    this.sky.domeMesh.visible = true;

    this.gameMode = mode;
    this.sessionDriftScore = 0;
    this.currentDriftScore = 0;
    this.driftCombo = 1;
    this.driftDuration = 0;
    this.activeDriftZoneId = null;
    this.zoneScore = 0;
    this.timeAttackActive = false;
    this.timeAttackRouteId = null;
    this.world.setActiveCheckpoints(null, 0);

    if (mode === 'free_roam' || mode === 'free_drift') {
      this.physics.resetAt(7, 0.04, -185, 0);
    } else if (mode === 'garage_drift') {
      this.physics.resetAt(200, 0.06, 184, Math.PI);
    } else if (mode === 'drift_zones') {
      const zone =
        DRIFT_ZONES.find((z) => z.id === routeOrZoneId) ?? DRIFT_ZONES[0];
      this.activeDriftZoneId = zone.id;
      if (zone.isGarage) {
        this.physics.resetAt(zone.centerX - 18, 13.25, zone.centerZ, Math.PI / 2);
      } else {
        this.physics.resetAt(zone.centerX, 0.05, zone.centerZ - zone.radius + 14, 0);
      }
    } else if (mode === 'time_attack') {
      const route =
        TIME_ATTACK_ROUTES.find((r) => r.id === routeOrZoneId) ??
        TIME_ATTACK_ROUTES[0];
      this.timeAttackActive = true;
      this.timeAttackRouteId = route.id;
      this.timeAttackElapsed = 0;
      this.timeAttackCheckpoint = 0;
      const firstCp = route.checkpoints[0];
      this.physics.resetAt(firstCp.x, 0.05, firstCp.z - 45, 0);
      this.world.setActiveCheckpoints(route, 0);
    }

    this.applyAtmosphere();
    this.snapChaseCamera();
    this.setScreenState('playing');
    this.sound.playStartup();
  }

  public applyVehicleConfig(cfg: VehicleConfig): void {
    this.vehicleConfig = { ...cfg };
    this.camry.applyConfig(this.vehicleConfig);
  }

  public applySettings(next: GameSettings): void {
    const prev = this.settings;
    this.settings = { ...next };

    let pixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio, 2) * next.resolutionScale;
    let trafficCount = 16;
    if (next.graphicsQuality === 'low') {
      pixelRatio = Math.min(pixelRatio, 0.85);
      trafficCount = 6;
    } else if (next.graphicsQuality === 'medium') {
      pixelRatio = Math.min(pixelRatio, 1.25);
      trafficCount = 10;
    } else if (next.graphicsQuality === 'high') {
      trafficCount = 15;
    } else {
      trafficCount = 20;
    }

    const finalPr = Math.max(0.5, pixelRatio);
    this.renderer.setPixelRatio(finalPr);
    if (this.composer) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.composer.setPixelRatio(finalPr);
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }

    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadowsEnabled;
    this.sunLight.castShadow = !this.isSoftwareGl && next.shadowsEnabled;

    this.camera.far = Math.max(400, next.drawDistance + 400);
    this.camera.updateProjectionMatrix();

    this.traffic.setDensity(trafficCount);

    this.sound.setVolumes({
      master: next.masterVolume,
      engine: next.engineVolume,
      sfx: next.sfxVolume,
      ambience: next.ambienceVolume,
      ui: next.uiVolume,
      muted: next.muted,
    });

    if (
      prev.timeOfDay !== next.timeOfDay ||
      prev.weather !== next.weather ||
      prev.drawDistance !== next.drawDistance
    ) {
      this.applyAtmosphere();
    }
  }

  public cycleCamera(): void {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.sound.playUiBeep(620);
  }

  public resetVehicle(): void {
    const s = this.physics.state;
    const g = this.world.getGroundInfo(s.x, s.z, s.y);
    this.physics.resetAt(s.x, Math.max(0.05, g.height), s.z, s.yaw);
    this.currentDriftScore = 0;
    this.driftCombo = 1;
    this.sound.playUiBeep(440);
  }

  private applyAtmosphere(): void {
    const { timeOfDay, weather, drawDistance } = this.settings;

    if (timeOfDay === 'sunset' || timeOfDay === 'night' || weather === 'rain') {
      this.headlightsOn = true;
    } else {
      this.headlightsOn = false;
    }

    // Dynamic PMREM reflections matching sky/sun/weather
    const nextEnv = this.sky.buildReflectionEnvMap(this.renderer, timeOfDay, weather);
    this.scene.environment = nextEnv;
    if (this.currentEnvMap) {
      this.currentEnvMap.dispose();
    }
    this.currentEnvMap = nextEnv;

    const s = this.physics.state;
    const atmo = this.sky.update(timeOfDay, weather, 0, s.x, s.z);

    if (this.screenState !== 'garage') {
      this.scene.background = atmo.fogColor;
      this.scene.fog = new THREE.Fog(
        atmo.fogColor.getHex(),
        Math.max(95, drawDistance * 0.28),
        drawDistance
      );
    }

    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;
    this.renderer.toneMappingExposure = atmo.exposure;

    this.particles.setRain(weather === 'rain');
    this.world.updateDynamicLighting(timeOfDay === 'night', weather === 'rain', 0);
  }

  private snapChaseCamera(): void {
    const s = this.physics.state;
    const dist = this.settings.cameraDistance;
    this.camPos.set(
      s.x - Math.sin(s.yaw) * dist,
      s.y + 2.35,
      s.z - Math.cos(s.yaw) * dist
    );
    this.camLook.set(s.x, s.y + 0.9, s.z);
  }

  // --- Pointer Events for Garage Orbit ---
  private onPointerDown = (e: PointerEvent): void => {
    if (this.screenState !== 'garage') return;
    this.isDraggingOrbit = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingOrbit || this.screenState !== 'garage') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.garageOrbitYaw -= dx * 0.008;
    this.garageOrbitPitch = THREE.MathUtils.clamp(
      this.garageOrbitPitch + dy * 0.006,
      this.garageView === 'interior' ? -0.35 : 0.05,
      this.garageView === 'interior' ? 0.35 : 0.68
    );
  };

  private onPointerUp = (): void => {
    this.isDraggingOrbit = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.screenState !== 'garage' || this.garageView === 'interior') return;
    this.garageOrbitDist = THREE.MathUtils.clamp(
      this.garageOrbitDist + e.deltaY * 0.004,
      3.5,
      8.5
    );
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
  };

  // --- Main Loop ---
  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      const nowMs = performance.now();
      if (!this.isSoftwareGl && this.settings.targetFps === 30) {
        if (nowMs - this.lastFpsCapRender < 31) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
        this.lastFpsCapRender = nowMs;
      }

      this.update(dt, elapsed);

      const useBloom =
        this.composer !== null &&
        !this.isSoftwareGl &&
        (this.settings.graphicsQuality === 'high' ||
          this.settings.graphicsQuality === 'ultra');

      if (useBloom && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number): void {
    const isNight = this.settings.timeOfDay === 'night';
    const isRain = this.settings.weather === 'rain';
    const s = this.physics.state;

    // --- GARAGE SHOWROOM MODE ---
    if (this.screenState === 'garage') {
      this.garageSpot.intensity = 60;
      this.garageSpot.position.set(1.5, 7.6, 2.5);
      this.garageSpot.target.position.set(0, 0.6, 0);
      this.sunLight.intensity = 0.45;
      this.hemiLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.08;

      if (this.garageView === 'exterior' && !this.isDraggingOrbit) {
        this.garageTurntableAngle += dt * 0.22;
      }
      this.showroom.turntable.rotation.y = this.garageTurntableAngle;
      s.x = 0;
      s.y = 0.08;
      s.z = 0;
      s.yaw = this.garageTurntableAngle;
      s.steerAngle = this.garageView === 'interior' ? 0.12 : 0.22;
      s.rpm = 850;
      s.speedKmh = 0;

      if (this.garageView === 'interior') {
        this.camera.fov = 58;
        this.camera.updateProjectionMatrix();
        // Inside cabin between front seats looking forward across steering wheel & illuminated cluster
        const lookYawOffset = THREE.MathUtils.clamp(
          (this.garageOrbitYaw - 0.72) * 0.65,
          -0.9,
          0.9
        );
        const totalYaw = s.yaw + lookYawOffset;
        this._v1
          .set(-0.06, 1.15, -0.34)
          .applyAxisAngle(this._v2.set(0, 1, 0), s.yaw);
        this.camera.position.lerp(
          this._v1.set(s.x + this._v1.x, s.y + this._v1.y, s.z + this._v1.z),
          1 - Math.exp(-10 * dt)
        );
        const targetLocal = new THREE.Vector3(0.14, 0.90 + (this.garageOrbitPitch - 0.22) * 0.6, 0.55)
          .applyAxisAngle(this._v2.set(0, 1, 0), totalYaw);
        this.camera.lookAt(s.x + targetLocal.x, s.y + targetLocal.y, s.z + targetLocal.z);
      } else {
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
        const ox =
          Math.sin(this.garageOrbitYaw) *
          Math.cos(this.garageOrbitPitch) *
          this.garageOrbitDist;
        const oy =
          0.85 + Math.sin(this.garageOrbitPitch) * this.garageOrbitDist;
        const oz =
          Math.cos(this.garageOrbitYaw) *
          Math.cos(this.garageOrbitPitch) *
          this.garageOrbitDist;
        this.camera.position.lerp(
          this._v1.set(ox, oy, oz),
          1 - Math.exp(-10 * dt)
        );
        this.camera.lookAt(0, 0.72, 0);
      }

      this.syncCamryMeshes(elapsed);
      this.camry.updateLights({
        headlights: true,
        braking: false,
        reversing: false,
        leftSignalOn: false,
        rightSignalOn: false,
        blinkPhase: false,
      });
      this.sound.update({
        rpm: 850,
        gearIdx: 1,
        throttle: 0,
        variant: this.vehicleConfig.variant,
        slip: 0,
        steerAngle: 0,
        surface: 'concrete',
        speedKmh: 0,
        isRain: false,
        hornHeld: false,
        active: false,
        dt,
      });
      return;
    } else {
      this.garageSpot.intensity = 0;
    }

    // --- OPEN WORLD ATMOSPHERE & LIGHTING ---
    const atmo = this.sky.update(
      this.settings.timeOfDay,
      this.settings.weather,
      elapsed,
      s.x,
      s.z
    );
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(atmo.fogColor);
    }
    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;
    this.renderer.toneMappingExposure = atmo.exposure;

    this.world.updateDynamicLighting(isNight, isRain, elapsed);

    // Move directional shadow frustum with player car
    this.sunLight.target.position.set(s.x, s.y, s.z);
    this.sunLight.position.set(
      s.x + atmo.sunDir.x * 135,
      s.y + Math.max(24, atmo.sunDir.y * 135),
      s.z + atmo.sunDir.z * 135
    );

    // Update AI Traffic
    this.traffic.update(dt, elapsed, s.x, s.z, this.world.trafficLights);

    if (this.screenState === 'title') {
      const a = elapsed * 0.22;
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        s.x + Math.sin(a) * 6.4,
        s.y + 2.0,
        s.z + Math.cos(a) * 6.4
      );
      this.camera.lookAt(s.x, s.y + 0.85, s.z);
      this.syncCamryMeshes(elapsed);
      this.sound.update({
        rpm: 850,
        gearIdx: 1,
        throttle: 0,
        variant: this.vehicleConfig.variant,
        slip: 0,
        steerAngle: 0,
        surface: 'asphalt',
        speedKmh: 0,
        isRain,
        hornHeld: false,
        active: false,
        dt,
      });
      return;
    }

    if (this.screenState === 'paused' || this.screenState === 'results') {
      this.sound.update({
        rpm: 850,
        gearIdx: 1,
        throttle: 0,
        variant: this.vehicleConfig.variant,
        slip: 0,
        steerAngle: 0,
        surface: s.surface,
        speedKmh: 0,
        isRain,
        hornHeld: false,
        active: false,
        dt,
      });
      return;
    }

    // --- ACTIVE GAMEPLAY ---
    const snap = this.input.sample(
      this.settings.steeringSensitivity,
      this.settings.gamepadDeadzone
    );

    if (snap.justPressedPause) {
      this.callbacks.onPausePressed();
      return;
    }
    if (snap.justPressedCamera) {
      this.cycleCamera();
    }
    if (snap.justPressedReset) {
      this.resetVehicle();
    }
    if (snap.justPressedAssist) {
      this.callbacks.onToggleAssist();
    }
    if (snap.justPressedMute) {
      this.callbacks.onToggleMute();
    }
    if (snap.justPressedHeadlights) {
      this.headlightsOn = !this.headlightsOn;
      this.sound.playUiBeep(520);
    }
    if (snap.justPressedLeftSignal) {
      this.leftSignal = !this.leftSignal;
      if (this.leftSignal) this.rightSignal = false;
    }
    if (snap.justPressedRightSignal) {
      this.rightSignal = !this.rightSignal;
      if (this.rightSignal) this.leftSignal = false;
    }

    // Step Physics with stable fixed sub-steps
    this.physics.beginFrame();
    const subSteps = 2;
    const subDt = dt / subSteps;
    for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
      this.physics.step(
        subDt,
        snap,
        this.vehicleConfig.variant,
        this.settings.driftAssist,
        isRain,
        this.world.getGroundInfo,
        this.world.collidersBox,
        this.world.collidersCircle,
        this.traffic.activeCars
      );
    }

    // Suspension Bump Thud Feedback
    if (s.bumpImpulse > 0.14) {
      this.sound.playBump(s.bumpImpulse);
    }

    // Collision feedback (Audio, Camera Shake, Drift Combo Cancel)
    this.collisionFlash = Math.max(0, this.collisionFlash - dt * 2.5);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);

    if (s.collisionImpact > 2.2) {
      this.sound.playCollision(s.collisionImpact);
      this.cameraShake = Math.min(0.45, s.collisionImpact * 0.035);
      if (s.collisionImpact > 4.8 && this.currentDriftScore > 0) {
        this.currentDriftScore = 0;
        this.driftCombo = 1;
        this.driftDuration = 0;
        this.collisionFlash = 1.0;
        this.callbacks.onToast('comboLost');
      }
    }

    // POI Proximity Checks (Garage & Gas Stations)
    let nearbyPoi = null;
    for (const poi of WORLD_POIS) {
      const dist = Math.hypot(s.x - poi.x, s.z - poi.z);
      if (dist < 14) {
        nearbyPoi = poi;
        break;
      }
    }

    if (nearbyPoi?.type === 'garage' && snap.justPressedInteract) {
      this.callbacks.onEnterGarage();
      return;
    }
    if (nearbyPoi?.type === 'gas_station' && snap.justPressedRefuel) {
      this.sound.playUiBeep(720);
      this.callbacks.onToast('savedToast');
    }

    // Drift Zone Detection & Scoring
    this.zoneCooldown = Math.max(0, this.zoneCooldown - dt);
    let insideZone = null;
    for (const dz of DRIFT_ZONES) {
      const d = Math.hypot(s.x - dz.centerX, s.z - dz.centerZ);
      const heightMatch = dz.isGarage ? s.y > 10 : s.y < 3;
      if (d <= dz.radius && heightMatch) {
        insideZone = dz;
        break;
      }
    }

    if (insideZone && this.activeDriftZoneId !== insideZone.id && this.zoneCooldown <= 0) {
      this.activeDriftZoneId = insideZone.id;
      this.zoneScore = 0;
    } else if (!insideZone && this.activeDriftZoneId && this.gameMode !== 'drift_zones') {
      if (this.zoneScore > 800) {
        const dz = DRIFT_ZONES.find((z) => z.id === this.activeDriftZoneId);
        if (dz) {
          const prev = this.bestZoneScores[dz.id] ?? 0;
          const isNew = this.zoneScore > prev;
          if (isNew) {
            this.bestZoneScores[dz.id] = Math.round(this.zoneScore);
            this.callbacks.onSaveRecord('drift_zone', dz.id, Math.round(this.zoneScore));
          }
        }
      }
      this.activeDriftZoneId = null;
      this.zoneScore = 0;
    }

    // Drift Scoring Math
    if (s.isDrifting) {
      this.driftGraceTimer = 0.85;
      this.driftDuration += dt;
      this.driftCombo = Math.min(5.0, 1 + Math.floor(this.driftDuration / 2.2) * 0.5);
      const pts = s.driftAngleDeg * (s.speedKmh * 0.35) * dt * this.driftCombo;
      this.currentDriftScore += pts;
      if (this.activeDriftZoneId) {
        this.zoneScore += pts;
        const dz = DRIFT_ZONES.find((z) => z.id === this.activeDriftZoneId);
        if (dz && this.gameMode === 'drift_zones' && this.zoneScore >= dz.targetScore) {
          const finalPts = Math.round(this.zoneScore);
          const prev = this.bestZoneScores[dz.id] ?? 0;
          const isNew = finalPts > prev;
          if (isNew) {
            this.bestZoneScores[dz.id] = finalPts;
            this.callbacks.onSaveRecord('drift_zone', dz.id, finalPts);
          }
          this.zoneCooldown = 4.0;
          this.zoneScore = 0;
          this.callbacks.onChallengeComplete({
            type: dz.isGarage ? 'garage_drift' : 'drift_zone',
            titleEn: dz.nameEn,
            titleAr: dz.nameAr,
            scoreOrTime: finalPts,
            isNewBest: isNew,
            previousBest: prev,
            unit: 'pts',
          });
        }
      }
    } else if (this.currentDriftScore > 0) {
      this.driftGraceTimer -= dt;
      if (this.driftGraceTimer <= 0) {
        const banked = Math.round(this.currentDriftScore);
        this.sessionDriftScore += banked;
        if (this.sessionDriftScore > this.bestFreeDrift) {
          this.bestFreeDrift = this.sessionDriftScore;
          this.callbacks.onSaveRecord('free_drift', 'best', this.bestFreeDrift);
        }
        this.currentDriftScore = 0;
        this.driftCombo = 1;
        this.driftDuration = 0;
      }
    }

    // Time Attack Checkpoint Progression
    if (this.timeAttackActive && this.timeAttackRouteId) {
      this.timeAttackElapsed += dt;
      const route = TIME_ATTACK_ROUTES.find((r) => r.id === this.timeAttackRouteId);
      if (route && this.timeAttackCheckpoint < route.checkpoints.length) {
        const cp = route.checkpoints[this.timeAttackCheckpoint];
        const dist = Math.hypot(s.x - cp.x, s.z - cp.z);
        if (dist < 9.5) {
          this.timeAttackCheckpoint += 1;
          this.sound.playUiBeep(820);
          if (this.timeAttackCheckpoint >= route.checkpoints.length) {
            this.timeAttackActive = false;
            this.world.setActiveCheckpoints(null, 0);
            const finishTime = Number(this.timeAttackElapsed.toFixed(2));
            const prev = this.bestTimeAttack[route.id] ?? 0;
            const isNew = prev === 0 || finishTime < prev;
            if (isNew) {
              this.bestTimeAttack[route.id] = finishTime;
              this.callbacks.onSaveRecord('time_attack', route.id, finishTime);
            }
            this.callbacks.onChallengeComplete({
              type: 'time_attack',
              titleEn: route.nameEn,
              titleAr: route.nameAr,
              scoreOrTime: finishTime,
              isNewBest: isNew,
              previousBest: prev,
              unit: 'sec',
            });
          } else {
            this.world.setActiveCheckpoints(route, this.timeAttackCheckpoint);
          }
        }
      }
    }

    // Particles (Tire smoke, Desert dust, Rain)
    const densityScale =
      this.settings.graphicsQuality === 'low'
        ? 0.35
        : this.settings.graphicsQuality === 'medium'
        ? 0.65
        : 1.0;
    this.particles.emitTireEffect(
      s.x,
      s.y,
      s.z,
      s.yaw,
      Math.max(s.slipRear, s.slipFront * 0.7),
      s.surface,
      s.handbraking,
      densityScale
    );
    this.particles.update(dt, this.camera, s.x, s.y, s.z);

    // Sync Camry Mesh, Gauges & Lights
    this.syncCamryMeshes(elapsed);

    // Update Camera
    this.updateCamera(dt);

    // Update Dynamic Web Audio
    this.sound.update({
      rpm: s.rpm,
      gearIdx: s.gearIdx,
      throttle: snap.throttle,
      variant: this.vehicleConfig.variant,
      slip: Math.max(s.slipRear, s.slipFront * 0.75),
      steerAngle: s.steerAngle,
      surface: s.surface,
      speedKmh: s.speedKmh,
      isRain,
      hornHeld: snap.hornHeld,
      active: true,
      dt,
    });

    // Emit React Telemetry at ~20Hz
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.05) {
      this.telemetryTimer = 0;
      const district = this.world.getDistrictAt(s.x, s.z);
      const gearStr =
        s.gearIdx === 0 ? 'R' : s.speedKmh < 1 && snap.throttle < 0.05 ? 'N' : String(s.gearIdx);

      this.callbacks.onTelemetry({
        speedKmh: Math.round(s.speedKmh),
        rpm: Math.round(s.rpm),
        gear: gearStr,
        steeringAngle: s.steerAngle,
        driftAngleDeg: Math.round(s.driftAngleDeg),
        isDrifting: s.isDrifting,
        currentDriftScore: Math.round(this.currentDriftScore),
        driftCombo: this.driftCombo,
        driftDuration: Number(this.driftDuration.toFixed(1)),
        sessionDriftScore: Math.round(this.sessionDriftScore),
        bestDriftScore: Math.round(this.bestFreeDrift),
        headlightsOn: this.headlightsOn,
        leftSignal: this.leftSignal,
        rightSignal: this.rightSignal,
        hazardsOn: false,
        braking: s.braking,
        handbraking: s.handbraking,
        surface: s.surface,
        districtId: district.id,
        cameraMode: this.cameraMode,
        driftAssist: this.settings.driftAssist,
        playerX: s.x,
        playerY: s.y,
        playerZ: s.z,
        playerYaw: s.yaw,
        nearbyPoi,
        activeDriftZoneId: this.activeDriftZoneId,
        zoneScore: Math.round(this.zoneScore),
        zoneBest: this.activeDriftZoneId ? this.bestZoneScores[this.activeDriftZoneId] ?? 0 : 0,
        timeAttackActive: this.timeAttackActive,
        timeAttackRouteId: this.timeAttackRouteId,
        timeAttackElapsed: this.timeAttackElapsed,
        timeAttackCheckpoint: this.timeAttackCheckpoint,
        timeAttackTotalCheckpoints: this.timeAttackRouteId
          ? TIME_ATTACK_ROUTES.find((r) => r.id === this.timeAttackRouteId)?.checkpoints.length ?? 0
          : 0,
        collisionFlash: this.collisionFlash,
        trafficPositions: this.traffic.activeCars
          .filter((c) => c.mesh.visible)
          .map((c) => ({ x: c.x, z: c.z })),
      });
    }
  }

  private syncCamryMeshes(elapsed: number): void {
    const s = this.physics.state;
    this.camry.root.position.set(s.x, s.y, s.z);
    this.camry.root.rotation.set(0, s.yaw, 0);

    // Suspension pitch, roll, and vertical heave
    this.camry.chassisGroup.position.y = s.heave;
    this.camry.chassisGroup.rotation.set(s.pitch, 0, s.roll);

    // Front wheel steering & all 4 wheel rotation
    this.camry.wheelFLSteer.rotation.y = s.steerAngle;
    this.camry.wheelFRSteer.rotation.y = s.steerAngle;

    this.camry.wheelFLSpin.rotation.x = s.wheelSpinRad;
    this.camry.wheelFRSpin.rotation.x = s.wheelSpinRad;
    this.camry.wheelRLSpin.rotation.x = s.wheelSpinRad;
    this.camry.wheelRRSpin.rotation.x = s.wheelSpinRad;

    // Animated interior steering wheel & dashboard gauge needles
    this.camry.steeringWheelPivot.rotation.z = -s.steerAngle * 2.2;
    this.camry.updateGauges(s.speedKmh, s.rpm);

    const blinkPhase = Math.floor(elapsed * 2.4) % 2 === 0;
    this.camry.updateLights({
      headlights: this.headlightsOn,
      braking: s.braking,
      reversing: s.reversing,
      leftSignalOn: this.leftSignal,
      rightSignalOn: this.rightSignal,
      blinkPhase,
    });
  }

  private updateCamera(dt: number): void {
    const s = this.physics.state;
    const sinY = Math.sin(s.yaw);
    const cosY = Math.cos(s.yaw);

    // Speed-based dynamic FOV boost
    const targetFov =
      this.cameraMode === 'cockpit'
        ? 72
        : 60 + THREE.MathUtils.clamp(s.speedKmh / 220, 0, 1) * 14;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    if (this.cameraMode === 'chase') {
      // Subtle longitudinal acceleration surge pulls/pushes chase distance realistically
      const surge = THREE.MathUtils.clamp(s.longAccel * 0.036, -0.35, 0.35);
      const dist = this.settings.cameraDistance + surge;
      const velYaw = s.speedKmh > 18 ? Math.atan2(s.vx, s.vz) : s.yaw;
      const blendSin = THREE.MathUtils.lerp(sinY, Math.sin(velYaw), 0.35);
      const blendCos = THREE.MathUtils.lerp(cosY, Math.cos(velYaw), 0.35);

      const targetX = s.x - blendSin * dist;
      const targetZ = s.z - blendCos * dist;
      const groundAtCam = this.world.getGroundInfo(targetX, targetZ, s.y + 1.5);
      const minCamY = groundAtCam.height + 1.1;
      const targetY = Math.max(minCamY, s.y + 2.25);

      const followLambda = 6.5 * this.settings.cameraSensitivity;
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetX, followLambda, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, targetY, followLambda, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetZ, followLambda, dt);

      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, s.x + sinY * 3.2, 12, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, s.y + 1.05 - s.pitch * 1.4, 12, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, s.z + cosY * 3.2, 12, dt);

      this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
      this.camera.lookAt(this.camLook);
    } else if (this.cameraMode === 'cockpit') {
      // Driver eye position inside LHD Saudi Camry (x=+0.36, y=1.14, z=-0.04)
      this._v1.set(0.36, 1.14 + s.heave, -0.04).applyAxisAngle(this._v2.set(0, 1, 0), s.yaw);
      this.camera.position.set(s.x + this._v1.x + shakeX * 0.4, s.y + this._v1.y + shakeY * 0.4, s.z + this._v1.z);
      this.camera.lookAt(s.x + sinY * 14 + cosY * 0.25, s.y + 1.02 - s.pitch * 3, s.z + cosY * 14 - sinY * 0.25);
    } else if (this.cameraMode === 'dashboard') {
      this._v1.set(0, 1.18 + s.heave, 0.55).applyAxisAngle(this._v2.set(0, 1, 0), s.yaw);
      this.camera.position.set(s.x + this._v1.x, s.y + this._v1.y, s.z + this._v1.z);
      this.camera.lookAt(s.x + sinY * 16, s.y + 0.96 - s.pitch * 3, s.z + cosY * 16);
    } else {
      this._v1.set(0, 0.68 + s.heave, 2.48).applyAxisAngle(this._v2.set(0, 1, 0), s.yaw);
      this.camera.position.set(s.x + this._v1.x, s.y + this._v1.y, s.z + this._v1.z);
      this.camera.lookAt(s.x + sinY * 18, s.y + 0.65, s.z + cosY * 18);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);

    if (this.currentEnvMap) {
      this.currentEnvMap.dispose();
      this.currentEnvMap = null;
    }
    this.composer?.dispose();
    this.input.dispose();
    this.sound.dispose();
    this.sky.dispose();
    this.showroom.dispose();
    this.camry.dispose();
    this.world.dispose();
    this.traffic.dispose();
    this.particles.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
