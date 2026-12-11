import * as THREE from 'three';
import { SurfaceType, VehicleVariant } from '../types/game';
import { InputSnapshot } from './inputManager';
import { ColliderBox, ColliderCircle, GroundInfo } from './saudiWorld';
import { TrafficCarState } from './trafficSystem';

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  yawRate: number;
  steerAngle: number; // current front wheel angle (radians)
  wheelSpinRad: number;
  rpm: number;
  gearIdx: number; // 0 = R, 1..6 = forward gears
  pitch: number; // suspension dive/squat
  roll: number; // suspension cornering roll
  heave: number; // vertical suspension bounce
  driftAngleDeg: number;
  isDrifting: boolean;
  slipFront: number;
  slipRear: number;
  surface: SurfaceType;
  speedKmh: number;
  forwardSpeed: number;
  reversing: boolean;
  braking: boolean;
  handbraking: boolean;
  clutchCooldown: number;
  clutchActiveTimer: number;
  collisionImpact: number; // impulse magnitude this step (0 if none)
  bumpImpulse: number; // speed-bump / landing impulse this step
  longAccel: number; // longitudinal m/s^2 for camera surge
}

const GEAR_RATIOS = [3.2, 3.6, 2.25, 1.52, 1.12, 0.88, 0.72]; // R, 1..6
const MAX_STEER = 0.62; // ~35.5 deg
const WHEELBASE = 2.825;
const CAR_RADIUS = 1.15;

export class CamryPhysics {
  public state: VehiclePhysicsState;

  constructor(startX = 0, startY = 0.05, startZ = -180, startYaw = 0) {
    this.state = {
      x: startX,
      y: startY,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: startYaw,
      yawRate: 0,
      steerAngle: 0,
      wheelSpinRad: 0,
      rpm: 850,
      gearIdx: 1,
      pitch: 0,
      roll: 0,
      heave: 0,
      driftAngleDeg: 0,
      isDrifting: false,
      slipFront: 0,
      slipRear: 0,
      surface: 'asphalt',
      speedKmh: 0,
      forwardSpeed: 0,
      reversing: false,
      braking: false,
      handbraking: false,
      clutchCooldown: 0,
      clutchActiveTimer: 0,
      collisionImpact: 0,
      bumpImpulse: 0,
      longAccel: 0,
    };
  }

  public resetAt(x: number, y: number, z: number, yaw: number): void {
    this.state.x = x;
    this.state.y = y;
    this.state.z = z;
    this.state.vx = 0;
    this.state.vy = 0;
    this.state.vz = 0;
    this.state.yaw = yaw;
    this.state.yawRate = 0;
    this.state.steerAngle = 0;
    this.state.rpm = 850;
    this.state.gearIdx = 1;
    this.state.pitch = 0;
    this.state.roll = 0;
    this.state.heave = 0;
    this.state.isDrifting = false;
    this.state.driftAngleDeg = 0;
    this.state.collisionImpact = 0;
    this.state.bumpImpulse = 0;
    this.state.longAccel = 0;
  }

  public beginFrame(): void {
    this.state.collisionImpact = 0;
    this.state.bumpImpulse = 0;
  }

  public step(
    dt: number,
    input: InputSnapshot,
    variant: VehicleVariant,
    driftAssist: boolean,
    isRain: boolean,
    getGroundInfo: (x: number, z: number, curY: number) => GroundInfo,
    collidersBox: ColliderBox[],
    collidersCircle: ColliderCircle[],
    trafficCars: TrafficCarState[]
  ): void {
    const s = this.state;

    // 1. Vehicle Specs: Standard 2.5L I4 (203 hp) vs Grande 3.5L V6 (301 hp)
    const maxEngineForce = variant === 'grande' ? 14800 : 11200; // Newtons at front wheels
    const topSpeedMs = variant === 'grande' ? 66 : 58; // ~238 km/h vs 209 km/h
    const mass = variant === 'grande' ? 1590 : 1510; // kg

    // 2. Smooth Steering with speed-sensitive reduction + gradual return
    const speedMag = Math.hypot(s.vx, s.vz);
    const speedFactor = 1 / (1 + speedMag * 0.028);
    let targetSteer = input.steer * MAX_STEER * THREE.MathUtils.lerp(0.45, 1.0, speedFactor);

    // Optional Arcade Drift Assist: gentle automatic countersteer blend while sliding
    const sinY = Math.sin(s.yaw);
    const cosY = Math.cos(s.yaw);
    // Forward unit vector = (sinY, cosY), Left unit vector = (cosY, -sinY)
    const vForward = s.vx * sinY + s.vz * cosY;
    const vLeft = s.vx * cosY - s.vz * sinY;

    if (driftAssist && speedMag > 5 && Math.abs(vLeft) > 2.2) {
      const slipAngle = Math.atan2(vLeft, Math.max(2, Math.abs(vForward)));
      // Countersteer nudges front wheels slightly toward travel vector
      targetSteer += THREE.MathUtils.clamp(-slipAngle * 0.42, -0.35, 0.35);
    }

    const steerRate = Math.abs(input.steer) > 0.05 ? 7.5 : 5.5;
    s.steerAngle = THREE.MathUtils.damp(s.steerAngle, targetSteer, steerRate, dt);

    // 3. Ground & Surface Friction
    const ground = getGroundInfo(s.x, s.z, s.y);
    s.surface = ground.surface;

    let surfaceGrip = 1.0;
    let rollingDrag = 140;
    if (s.surface === 'concrete') {
      surfaceGrip = 0.90;
    } else if (s.surface === 'sand') {
      surfaceGrip = 0.62;
      rollingDrag = 460;
    } else if (s.surface === 'offroad') {
      surfaceGrip = 0.78;
      rollingDrag = 280;
    }
    if (isRain && (s.surface === 'asphalt' || s.surface === 'concrete')) {
      surfaceGrip *= 0.74;
    }

    // Vertical Ground Follow & Gravity
    const onGround = s.y <= ground.height + 0.14;
    if (onGround) {
      const prevY = s.y;
      s.y = ground.height;
      s.vy = 0;
      const bumpDelta = s.y - prevY;
      if (bumpDelta > 0.025) {
        s.heave = THREE.MathUtils.clamp(s.heave - bumpDelta * 0.65, -0.14, 0.14);
        s.bumpImpulse = Math.max(s.bumpImpulse, THREE.MathUtils.clamp(bumpDelta * 5.0, 0, 1));
      }
    } else {
      s.vy -= 18.0 * dt;
      s.y += s.vy * dt;
      if (s.y <= ground.height) {
        const landImpact = Math.abs(s.vy);
        if (landImpact > 1.8) {
          s.bumpImpulse = Math.max(s.bumpImpulse, THREE.MathUtils.clamp(landImpact * 0.14, 0, 1));
        }
        s.heave = THREE.MathUtils.clamp(s.vy * 0.018, -0.16, 0);
        s.y = ground.height;
        s.vy = 0;
      }
    }

    // 4. Clutch Kick Pulse (SHIFT)
    s.clutchCooldown = Math.max(0, s.clutchCooldown - dt);
    s.clutchActiveTimer = Math.max(0, s.clutchActiveTimer - dt);
    if (input.clutchKick && s.clutchCooldown <= 0 && speedMag > 3) {
      s.clutchActiveTimer = 0.28;
      s.clutchCooldown = 0.55;
      // Weight shift & front wheel burst helps break rear traction during FWD handbrake slides
      if (Math.abs(s.steerAngle) > 0.08) {
        s.yawRate += Math.sign(s.steerAngle) * 1.15;
      }
    }

    // 5. Longitudinal Forces (Authentic FWD Drive + Braking + Reverse)
    let driveForce = 0;
    let braking = false;
    let reversing = false;

    if (input.throttle > 0.05) {
      if (vForward < -1.5) {
        // Braking while moving backward
        driveForce = input.throttle * 19000;
        braking = true;
      } else {
        const speedRatio = THREE.MathUtils.clamp(vForward / topSpeedMs, 0, 1);
        const torqueCurve = 1.0 - Math.pow(speedRatio, 1.8) * 0.78;
        const clutchBoost = s.clutchActiveTimer > 0 ? 1.32 : 1.0;
        driveForce = input.throttle * maxEngineForce * torqueCurve * clutchBoost;
      }
    }

    if (input.brake > 0.05) {
      if (vForward > 1.0) {
        driveForce = -input.brake * 21000;
        braking = true;
      } else {
        reversing = true;
        const revRatio = THREE.MathUtils.clamp(-vForward / 16, 0, 1);
        driveForce = -input.brake * maxEngineForce * 0.62 * (1 - revRatio);
      }
    }

    // Handbrake slows longitudinal speed mildly while unlocking rear end
    if (input.handbrake) {
      braking = true;
      if (Math.abs(vForward) > 0.5) {
        driveForce -= Math.sign(vForward) * 5200;
      }
    }

    // Aerodynamic + rolling resistance
    const aeroDrag = 0.42 * vForward * Math.abs(vForward);
    const totalLongForce = driveForce - aeroDrag - Math.sign(vForward) * Math.min(Math.abs(vForward) * 90, rollingDrag);
    const longAccel = totalLongForce / mass;
    s.longAccel = THREE.MathUtils.damp(s.longAccel, longAccel, 10, dt);

    // 6. Lateral Tire Forces (FWD Characteristic: Front pulls, Handbrake unlocks Rear!)
    const frontLatGrip = surfaceGrip * (s.clutchActiveTimer > 0 ? 0.72 : 1.0) * (input.throttle > 0.8 && Math.abs(s.steerAngle) > 0.28 ? 0.88 : 1.0); // Slight FWD power understeer under hard full-throttle
    const rearLatGrip = input.handbrake
      ? surfaceGrip * 0.16 // Handbrake locks rear tires -> initiates slide!
      : s.clutchActiveTimer > 0
      ? surfaceGrip * 0.52
      : surfaceGrip * (driftAssist ? 0.96 : 0.92);

    // Bicycle / 4-wheel simplified lateral slip model
    const frontLatVel = vLeft + s.yawRate * (WHEELBASE * 0.5) - vForward * Math.tan(s.steerAngle);
    const rearLatVel = vLeft - s.yawRate * (WHEELBASE * 0.5);

    const maxFrontLatForce = mass * 9.81 * 0.58 * frontLatGrip;
    const maxRearLatForce = mass * 9.81 * 0.44 * rearLatGrip;

    const frontLatForce = THREE.MathUtils.clamp(-frontLatVel * 5200 * frontLatGrip, -maxFrontLatForce, maxFrontLatForce);
    const rearLatForce = THREE.MathUtils.clamp(-rearLatVel * 5200 * rearLatGrip, -maxRearLatForce, maxRearLatForce);

    const latAccel = (frontLatForce + rearLatForce) / mass;
    let yawAccel = ((frontLatForce * (WHEELBASE * 0.5)) - (rearLatForce * (WHEELBASE * 0.5))) / 2350;

    // Extra responsive turn-in + controlled drift yaw damping
    if (Math.abs(vForward) > 2.5 && input.handbrake && Math.abs(s.steerAngle) > 0.06) {
      yawAccel += Math.sign(s.steerAngle) * 1.45 * surfaceGrip;
    }
    if (driftAssist) {
      // Smooth yaw stabilizer prevents uncontrollable 360 spinouts in assist mode
      yawAccel -= s.yawRate * 1.65;
    } else {
      yawAccel -= s.yawRate * 0.65;
    }

    if (onGround) {
      const nextVForward = vForward + longAccel * dt;
      const nextVLeft = vLeft + latAccel * dt;
      s.yawRate += yawAccel * dt;
      s.yawRate = THREE.MathUtils.clamp(s.yawRate, -3.6, 3.6);

      // Reconstruct world velocity
      s.vx = nextVForward * sinY + nextVLeft * cosY;
      s.vz = nextVForward * cosY - nextVLeft * sinY;

      // Stop completely at ultra-low speed when no throttle/brake
      if (input.throttle < 0.05 && input.brake < 0.05 && Math.hypot(s.vx, s.vz) < 0.25) {
        s.vx = 0;
        s.vz = 0;
        s.yawRate = 0;
      }
    }

    // Integrate position & yaw
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.yaw += s.yawRate * dt;

    // Keep within outer desert world boundary (±950m)
    s.x = THREE.MathUtils.clamp(s.x, -920, 920);
    s.z = THREE.MathUtils.clamp(s.z, -920, 920);

    // 7. Collisions (Boxes, Circles, Traffic)
    this.resolveCollisions(collidersBox, collidersCircle, trafficCars);

    // 8. Recompute Telemetry, Suspension Pitch/Roll, Gears & Drift Angle
    const finalSin = Math.sin(s.yaw);
    const finalCos = Math.cos(s.yaw);
    s.forwardSpeed = s.vx * finalSin + s.vz * finalCos;
    const finalLeftSpeed = s.vx * finalCos - s.vz * finalSin;
    s.speedKmh = Math.hypot(s.vx, s.vz) * 3.6;
    s.reversing = reversing || s.forwardSpeed < -0.6;
    s.braking = braking;
    s.handbraking = input.handbrake;

    // Wheel spin
    s.wheelSpinRad += (s.forwardSpeed / 0.34) * dt;
    if (s.clutchActiveTimer > 0) {
      s.wheelSpinRad += 18 * dt;
    }

    // Suspension pitch (squat on accel, dive on brake) & body roll on lateral accel
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0042, -0.045, 0.045);
    const targetRoll = THREE.MathUtils.clamp(latAccel * 0.0065, -0.065, 0.065);
    s.pitch = THREE.MathUtils.damp(s.pitch, targetPitch, 10, dt);
    s.roll = THREE.MathUtils.damp(s.roll, targetRoll, 10, dt);
    s.heave = THREE.MathUtils.damp(s.heave, 0, 12, dt);

    // 6-Speed Automatic Transmission + RPM
    if (s.reversing && s.forwardSpeed < -0.3) {
      s.gearIdx = 0;
    } else {
      const absKmh = Math.abs(s.forwardSpeed) * 3.6;
      if (absKmh < 36) s.gearIdx = 1;
      else if (absKmh < 72) s.gearIdx = 2;
      else if (absKmh < 112) s.gearIdx = 3;
      else if (absKmh < 156) s.gearIdx = 4;
      else if (absKmh < 200) s.gearIdx = 5;
      else s.gearIdx = 6;
    }

    const ratio = GEAR_RATIOS[s.gearIdx];
    const wheelRpm = (Math.abs(s.forwardSpeed) / (2 * Math.PI * 0.34)) * 60;
    let targetRpm = 820 + wheelRpm * ratio * 3.85;
    if (s.clutchActiveTimer > 0) targetRpm += 2400;
    if (input.throttle > 0.1 && s.speedKmh < 5) targetRpm = Math.max(targetRpm, 2200 + input.throttle * 1800);
    targetRpm = THREE.MathUtils.clamp(targetRpm, 820, 6850);
    s.rpm = THREE.MathUtils.damp(s.rpm, targetRpm, 11, dt);

    // Slip & Drift Angle calculation
    s.slipRear = Math.abs(rearLatVel);
    s.slipFront = Math.abs(frontLatVel) + (s.clutchActiveTimer > 0 ? 4 : 0);
    const totalSpeed = Math.hypot(s.forwardSpeed, finalLeftSpeed);
    if (totalSpeed > 5.5) {
      const deg = Math.abs((Math.atan2(finalLeftSpeed, Math.abs(s.forwardSpeed)) * 180) / Math.PI);
      s.driftAngleDeg = deg;
      s.isDrifting = deg >= 11 && deg <= 85 && s.speedKmh >= 22 && onGround;
    } else {
      s.driftAngleDeg = 0;
      s.isDrifting = false;
    }
  }

  private resolveCollisions(
    boxes: ColliderBox[],
    circles: ColliderCircle[],
    traffic: TrafficCarState[]
  ): void {
    const s = this.state;
    const carYBot = s.y;
    const carYTop = s.y + 1.45;

    // 1. Box Colliders (Buildings, Walls, Pillars)
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (carYTop < b.minY || carYBot > b.maxY) continue;

      const closestX = THREE.MathUtils.clamp(s.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(s.z, b.minZ, b.maxZ);
      const dx = s.x - closestX;
      const dz = s.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < CAR_RADIUS * CAR_RADIUS) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 1;
        let overlap = CAR_RADIUS - dist;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          // Inside box center fallback: push out along shortest axis
          const dLeft = Math.abs(s.x - b.minX);
          const dRight = Math.abs(b.maxX - s.x);
          const dTop = Math.abs(s.z - b.minZ);
          const dBot = Math.abs(b.maxZ - s.z);
          const minD = Math.min(dLeft, dRight, dTop, dBot);
          if (minD === dLeft) { nx = -1; nz = 0; }
          else if (minD === dRight) { nx = 1; nz = 0; }
          else if (minD === dTop) { nx = 0; nz = -1; }
          else { nx = 0; nz = 1; }
          overlap = CAR_RADIUS;
        }

        s.x += nx * overlap;
        s.z += nz * overlap;

        const vn = s.vx * nx + s.vz * nz;
        if (vn < 0) {
          const impact = Math.abs(vn);
          s.collisionImpact = Math.max(s.collisionImpact, impact);
          s.vx -= 1.32 * vn * nx;
          s.vz -= 1.32 * vn * nz;
          s.vx *= 0.85;
          s.vz *= 0.85;
        }
      }
    }

    // 2. Circle Colliders (Palms, Roundabout)
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (carYTop < c.minY || carYBot > c.maxY) continue;
      const dx = s.x - c.x;
      const dz = s.z - c.z;
      const minDist = CAR_RADIUS + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        s.x += nx * overlap;
        s.z += nz * overlap;
        const vn = s.vx * nx + s.vz * nz;
        if (vn < 0) {
          s.collisionImpact = Math.max(s.collisionImpact, Math.abs(vn));
          s.vx -= 1.32 * vn * nx;
          s.vz -= 1.32 * vn * nz;
        }
      }
    }

    // 3. AI Traffic Collisions (only when player is on ground level y < 1.5)
    if (s.y < 1.5 && s.y > -1.0) {
      for (let i = 0; i < traffic.length; i++) {
        const t = traffic[i];
        const dx = s.x - t.x;
        const dz = s.z - t.z;
        const minDist = CAR_RADIUS + 1.15;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.6;
          s.x += nx * overlap;
          s.z += nz * overlap;
          t.x -= nx * overlap;
          t.z -= nz * overlap;
          const vn = s.vx * nx + s.vz * nz;
          if (vn < 0) {
            s.collisionImpact = Math.max(s.collisionImpact, Math.abs(vn));
            s.vx -= 1.15 * vn * nx;
            s.vz -= 1.15 * vn * nz;
            t.stunTimer = 4.0; // Traffic car pauses with hazard lights!
          }
        }
      }
    }
  }
}
