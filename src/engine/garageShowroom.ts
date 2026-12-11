import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { createArabicShopSignTexture, createConcreteTextures } from './textures';

export interface GarageShowroomRig {
  group: THREE.Group;
  turntable: THREE.Group;
  dispose: () => void;
}

export function createGarageShowroom(
  anisotropy: number,
  isSoftwareGl: boolean
): GarageShowroomRig {
  const group = new THREE.Group();
  const turntable = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
  }

  const concrete = createConcreteTextures(anisotropy);
  track(concrete.map);
  track(concrete.normalMap);

  // Polished dark epoxy showroom floor
  const floorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x161920,
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.75,
      clearcoatRoughness: 0.15,
      normalMap: concrete.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
    })
  );

  const floor = new THREE.Mesh(
    track(new THREE.CircleGeometry(24, 48)),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Turntable circular brushed aluminum platform
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262b35,
      roughness: 0.3,
      metalness: 0.65,
    })
  );
  const plinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.55, 3.7, 0.08, 48)),
    plinthMat
  );
  plinth.position.y = 0.04;
  plinth.receiveShadow = true;
  turntable.add(plinth);

  const plinthRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.56, 0.03, 10, 64)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 1.6,
      })
    )
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.075;
  turntable.add(plinthRing);
  group.add(turntable);

  // Enclosed architectural showroom walls + steel columns
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x11141a,
      roughness: 0.72,
      metalness: 0.12,
    })
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f3640,
      roughness: 0.35,
      metalness: 0.8,
    })
  );

  const backWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(28, 8.5, 0.5)),
    wallMat
  );
  backWall.position.set(0, 4.25, -8.5);
  group.add(backWall);

  [-11, 11].forEach((wx) => {
    const sideWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.5, 8.5, 22)),
      wallMat
    );
    sideWall.position.set(wx, 4.25, 1.5);
    group.add(sideWall);
  });

  // Ceiling + Structural Steel Ribs
  const ceiling = new THREE.Mesh(
    track(new THREE.BoxGeometry(26, 0.4, 24)),
    wallMat
  );
  ceiling.position.set(0, 8.3, 1);
  group.add(ceiling);

  for (let z = -6; z <= 8; z += 4.6) {
    const beam = new THREE.Mesh(
      track(new THREE.BoxGeometry(22, 0.35, 0.3)),
      steelMat
    );
    beam.position.set(0, 7.95, z);
    group.add(beam);
  }

  // Arabic Luxury Showroom Signboard on Back Wall
  const signTex = track(
    createArabicShopSignTexture(
      'معرض النخبة · كامري ٢٠١٩',
      'SAUDI GCC EDITION SHOWROOM',
      '#0f131a',
      '#f97316'
    )
  );
  const signMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(8.6, 2.5)),
    track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    )
  );
  signMesh.position.set(0, 4.6, -8.2);
  group.add(signMesh);

  // Garage Props: Two-Post Lift Columns + Red Tool Cabinet
  const orangeMetal = track(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.5 })
  );
  [-5.2, 5.2].forEach((lx) => {
    const post = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 3.9, 0.32)),
      orangeMetal
    );
    post.position.set(lx, 1.95, -4.5);
    group.add(post);
  });

  const toolChest = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.8, 1.15, 0.72)),
    orangeMetal
  );
  toolChest.position.set(-7.5, 0.58, -6.5);
  group.add(toolChest);

  // Overhead Softbox LED Light Panels
  const ledPanelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf8fafc,
      emissiveIntensity: 2.2,
    })
  );
  [-2.6, 0, 2.6].forEach((px) => {
    const panel = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.1, 0.08, 6.2)),
      ledPanelMat
    );
    panel.position.set(px, 7.65, 0);
    group.add(panel);
  });

  if (!isSoftwareGl) {
    const rectTop = new THREE.RectAreaLight(0xffffff, 7.5, 6.5, 6.5);
    rectTop.position.set(0, 7.4, 0);
    rectTop.lookAt(0, 0, 0);
    group.add(rectTop);

    const rectSide = new THREE.RectAreaLight(0xfff1e0, 4.0, 5.0, 3.0);
    rectSide.position.set(-8.5, 3.2, 2.5);
    rectSide.lookAt(0, 0.7, 0);
    group.add(rectSide);
  } else {
    const pt = new THREE.PointLight(0xffffff, 35, 25, 1.2);
    pt.position.set(0, 6.8, 1.5);
    group.add(pt);
  }

  group.visible = false;

  return {
    group,
    turntable,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
