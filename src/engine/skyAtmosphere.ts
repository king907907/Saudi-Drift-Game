import * as THREE from 'three';
import { TimeOfDay, WeatherType } from '../types/game';

export interface SkyAtmosphereRig {
  domeMesh: THREE.Mesh;
  update: (
    timeOfDay: TimeOfDay,
    weather: WeatherType,
    elapsed: number,
    playerX: number,
    playerZ: number
  ) => {
    fogColor: THREE.Color;
    sunColor: number;
    sunIntensity: number;
    sunDir: THREE.Vector3;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    exposure: number;
  };
  buildReflectionEnvMap: (
    renderer: THREE.WebGLRenderer,
    timeOfDay: TimeOfDay,
    weather: WeatherType
  ) => THREE.Texture;
  dispose: () => void;
}

export function createSkyAtmosphere(): SkyAtmosphereRig {
  const uniforms = {
    uZenithColor: { value: new THREE.Color(0x1f64b5) },
    uHorizonColor: { value: new THREE.Color(0x9bd2f5) },
    uGroundColor: { value: new THREE.Color(0xcba87d) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xfff5df) },
    uCloudCover: { value: 0.25 },
    uCloudTint: { value: new THREE.Color(0xffffff) },
    uStarIntensity: { value: 0.0 },
    uDustHaze: { value: 0.18 },
    uTime: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uCloudCover;
      uniform vec3 uCloudTint;
      uniform float uStarIntensity;
      uniform float uDustHaze;
      uniform float uTime;

      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        // Sky dome vertical gradient + desert horizon scatter
        float skyT = pow(clamp(h, 0.0, 1.0), 0.58);
        vec3 sky = mix(uHorizonColor, uZenithColor, skyT);
        if (h < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-h * 4.0, 0.0, 1.0));
        }

        // Mie scattering solar glow + crisp sun/moon disc
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunAmt, 10.0) * 0.42;
        sky += uSunColor * pow(sunAmt, 220.0) * 1.45;
        float disc = smoothstep(0.99935, 0.99975, sunAmt);
        sky = mix(sky, uSunColor * 1.8, disc);

        // Drifting layered clouds
        if (h > 0.02 && uCloudCover > 0.01) {
          vec2 uv = dir.xz / (h + 0.16) * 1.15 + vec2(uTime * 0.008, uTime * 0.004);
          float c = fbm(uv);
          float cloudMask = smoothstep(1.0 - uCloudCover * 0.82, 1.05 - uCloudCover * 0.35, c);
          float horizonFade = smoothstep(0.02, 0.18, h);
          vec3 litCloud = mix(uCloudTint * 0.72, uCloudTint * 1.08, pow(sunAmt, 3.0) * 0.6 + 0.4);
          sky = mix(sky, litCloud, cloudMask * horizonFade * 0.85);
        }

        // Night stars
        if (uStarIntensity > 0.01 && h > 0.05) {
          vec2 starUv = floor(dir.xz / (h + 0.3) * 190.0);
          float s = hash(starUv);
          if (s > 0.993) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + s * 60.0);
            sky += vec3(0.92, 0.95, 1.0) * uStarIntensity * twinkle * smoothstep(0.05, 0.35, h);
          }
        }

        // Dusty Saudi horizon atmospheric band
        float dustBand = exp(-abs(h) * 8.5) * uDustHaze;
        sky = mix(sky, uHorizonColor * 1.04, dustBand);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const domeGeo = new THREE.SphereGeometry(1450, 32, 20);
  const domeMesh = new THREE.Mesh(domeGeo, skyMat);
  domeMesh.frustumCulled = false;

  const fogColor = new THREE.Color();
  const sunDir = new THREE.Vector3();

  const update = (
    timeOfDay: TimeOfDay,
    weather: WeatherType,
    elapsed: number,
    playerX: number,
    playerZ: number
  ) => {
    domeMesh.position.set(playerX, 0, playerZ);
    uniforms.uTime.value = elapsed;

    let sunColor = 0xfff3db;
    let sunIntensity = 2.05;
    let hemiSky = 0x9bd0ff;
    let hemiGround = 0xb58f64;
    let hemiIntensity = 0.82;
    let exposure = 1.08;

    if (timeOfDay === 'day') {
      uniforms.uZenithColor.value.setHex(0x1f64b5);
      uniforms.uHorizonColor.value.setHex(0xb8dbf2);
      uniforms.uGroundColor.value.setHex(0xc9a57a);
      uniforms.uSunDir.value.set(0.42, 0.72, 0.32).normalize();
      uniforms.uSunColor.value.setHex(0xfff4de);
      uniforms.uCloudTint.value.setHex(0xffffff);
      uniforms.uStarIntensity.value = 0.0;
      uniforms.uDustHaze.value = 0.24;
      uniforms.uCloudCover.value = 0.22;
      fogColor.setHex(0xc6dcf0);
      sunColor = 0xfff5e4;
      sunIntensity = 2.15;
      hemiSky = 0xa8d4ff;
      hemiGround = 0xb89368;
      hemiIntensity = 0.86;
      exposure = 1.06;
    } else if (timeOfDay === 'sunset') {
      uniforms.uZenithColor.value.setHex(0x283663);
      uniforms.uHorizonColor.value.setHex(0xec8352);
      uniforms.uGroundColor.value.setHex(0x633c34);
      uniforms.uSunDir.value.set(-0.78, 0.16, -0.35).normalize();
      uniforms.uSunColor.value.setHex(0xffb56b);
      uniforms.uCloudTint.value.setHex(0xffb894);
      uniforms.uStarIntensity.value = 0.12;
      uniforms.uDustHaze.value = 0.34;
      uniforms.uCloudCover.value = 0.34;
      fogColor.setHex(0xd98055);
      sunColor = 0xff9f57;
      sunIntensity = 1.85;
      hemiSky = 0xffa675;
      hemiGround = 0x472c38;
      hemiIntensity = 0.74;
      exposure = 1.12;
    } else {
      uniforms.uZenithColor.value.setHex(0x040711);
      uniforms.uHorizonColor.value.setHex(0x132036);
      uniforms.uGroundColor.value.setHex(0x0a0e17);
      uniforms.uSunDir.value.set(0.32, 0.58, -0.38).normalize();
      uniforms.uSunColor.value.setHex(0xcbdcff);
      uniforms.uCloudTint.value.setHex(0x273549);
      uniforms.uStarIntensity.value = 0.95;
      uniforms.uDustHaze.value = 0.15;
      uniforms.uCloudCover.value = 0.18;
      fogColor.setHex(0x101a2c);
      sunColor = 0x94b8e8;
      sunIntensity = 0.58;
      hemiSky = 0x1e2c44;
      hemiGround = 0x121620;
      hemiIntensity = 0.65;
      exposure = 1.18;
    }

    if (weather === 'cloudy') {
      uniforms.uCloudCover.value = 0.86;
      uniforms.uDustHaze.value = 0.38;
      uniforms.uStarIntensity.value *= 0.15;
      if (timeOfDay === 'day') {
        uniforms.uZenithColor.value.setHex(0x6c7c8e);
        uniforms.uHorizonColor.value.setHex(0xa8b2bd);
        uniforms.uCloudTint.value.setHex(0xd5dbe3);
        fogColor.setHex(0xa2adb8);
      } else if (timeOfDay === 'sunset') {
        uniforms.uZenithColor.value.setHex(0x3f3a4a);
        uniforms.uHorizonColor.value.setHex(0xa36c5b);
        fogColor.setHex(0x8e6357);
      } else {
        fogColor.setHex(0x0e141f);
      }
      sunIntensity *= 0.65;
      hemiIntensity *= 0.9;
    } else if (weather === 'rain') {
      uniforms.uCloudCover.value = 0.96;
      uniforms.uDustHaze.value = 0.25;
      uniforms.uStarIntensity.value = 0.0;
      if (timeOfDay === 'night') {
        uniforms.uZenithColor.value.setHex(0x050811);
        uniforms.uHorizonColor.value.setHex(0x101826);
        fogColor.setHex(0x0e1522);
      } else {
        uniforms.uZenithColor.value.setHex(0x3b4859);
        uniforms.uHorizonColor.value.setHex(0x647282);
        uniforms.uCloudTint.value.setHex(0x8290a0);
        fogColor.setHex(0x5b6877);
      }
      sunIntensity *= 0.48;
      hemiIntensity *= 0.84;
    }

    sunDir.copy(uniforms.uSunDir.value);
    return {
      fogColor,
      sunColor,
      sunIntensity,
      sunDir,
      hemiSky,
      hemiGround,
      hemiIntensity,
      exposure,
    };
  };

  // Generate dynamic HDR-like environment reflections matching current sky & sun!
  const buildReflectionEnvMap = (
    renderer: THREE.WebGLRenderer,
    timeOfDay: TimeOfDay,
    weather: WeatherType
  ): THREE.Texture => {
    const envScene = new THREE.Scene();
    const skyCol =
      weather === 'rain'
        ? timeOfDay === 'night'
          ? 0x182336
          : 0x708090
        : timeOfDay === 'sunset'
        ? 0xdf8252
        : timeOfDay === 'night'
        ? 0x162238
        : 0x9bd2ff;
    const gndCol =
      timeOfDay === 'night' ? 0x151822 : timeOfDay === 'sunset' ? 0x5c3e35 : 0xa38562;

    envScene.background = new THREE.Color(skyCol);
    const hemi = new THREE.HemisphereLight(skyCol, gndCol, 2.2);
    envScene.add(hemi);

    // Bright softbox reflection strips overhead & horizon so car curves catch crisp automotive highlights
    const stripGeo = new THREE.PlaneGeometry(18, 4);
    const stripMat = new THREE.MeshBasicMaterial({
      color: timeOfDay === 'night' ? 0x93c5fd : timeOfDay === 'sunset' ? 0xffcba4 : 0xffffff,
      side: THREE.DoubleSide,
    });
    const topStrip = new THREE.Mesh(stripGeo, stripMat);
    topStrip.position.set(0, 10, 0);
    topStrip.rotation.x = Math.PI / 2;
    envScene.add(topStrip);

    const sideStrip = new THREE.Mesh(stripGeo, stripMat);
    sideStrip.position.set(12, 4, 0);
    sideStrip.rotation.y = Math.PI / 2;
    envScene.add(sideStrip);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(envScene, 0.035).texture;
    pmrem.dispose();
    stripGeo.dispose();
    stripMat.dispose();
    return tex;
  };

  return {
    domeMesh,
    update,
    buildReflectionEnvMap,
    dispose: () => {
      domeGeo.dispose();
      skyMat.dispose();
    },
  };
}
