import { SurfaceType, VehicleVariant } from '../types/game';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private uiGain: GainNode | null = null;

  // Multi-order engine synthesis (3 harmonics + sub rumble + burble)
  private oscPrimary: OscillatorNode | null = null;
  private oscOrder2: OscillatorNode | null = null;
  private oscOrder3: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private engPrimaryGain: GainNode | null = null;
  private engOrder2Gain: GainNode | null = null;
  private engOrder3Gain: GainNode | null = null;
  private engSubGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private enginePostGain: GainNode | null = null;

  // Tire squeal / gravel with stereo panning
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tirePanner: StereoPannerNode | null = null;

  // Continuous rolling tire-on-asphalt hum + wind rush + rain patter
  private roadHumGain: GainNode | null = null;
  private roadHumFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  // Dual-tone Japanese sedan horn
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private initialized = false;
  private lastGear = 1;
  private lastImpactTime = 0;
  private lastBumpTime = 0;
  private prevThrottle = 0;
  private burbleCooldown = 0;
  private startupFlareTimer = 0;

  private volumes = {
    master: 0.8,
    engine: 0.85,
    sfx: 0.85,
    ambience: 0.55,
    ui: 0.7,
    muted: false,
  };

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.engineGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();

      this.engineGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // 1. Multi-order Engine Synthesis
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.1;

      this.enginePostGain = this.ctx.createGain();
      this.enginePostGain.gain.value = 0.24;

      this.oscPrimary = this.ctx.createOscillator();
      this.oscPrimary.type = 'sawtooth';
      this.oscPrimary.frequency.value = 46;
      this.engPrimaryGain = this.ctx.createGain();
      this.engPrimaryGain.gain.value = 0.55;

      this.oscOrder2 = this.ctx.createOscillator();
      this.oscOrder2.type = 'triangle';
      this.oscOrder2.frequency.value = 92;
      this.engOrder2Gain = this.ctx.createGain();
      this.engOrder2Gain.gain.value = 0.38;

      this.oscOrder3 = this.ctx.createOscillator();
      this.oscOrder3.type = 'sawtooth';
      this.oscOrder3.frequency.value = 138;
      this.engOrder3Gain = this.ctx.createGain();
      this.engOrder3Gain.gain.value = 0.16;

      this.oscSub = this.ctx.createOscillator();
      this.oscSub.type = 'sine';
      this.oscSub.frequency.value = 23;
      this.engSubGain = this.ctx.createGain();
      this.engSubGain.gain.value = 0.42;

      this.oscPrimary.connect(this.engPrimaryGain);
      this.oscOrder2.connect(this.engOrder2Gain);
      this.oscOrder3.connect(this.engOrder3Gain);
      this.oscSub.connect(this.engSubGain);

      this.engPrimaryGain.connect(this.engineFilter);
      this.engOrder2Gain.connect(this.engineFilter);
      this.engOrder3Gain.connect(this.engineFilter);
      this.engSubGain.connect(this.engineFilter);

      this.engineFilter.connect(this.enginePostGain);
      this.enginePostGain.connect(this.engineGain);

      this.oscPrimary.start();
      this.oscOrder2.start();
      this.oscOrder3.start();
      this.oscSub.start();

      // Shared Noise Buffer (3 seconds) for tires, road hum, wind, rain, city
      const bufSize = this.ctx.sampleRate * 3;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // 2. Stereo-Panned Tire Squeal & Sand/Gravel Slip
      const tireSrc = this.ctx.createBufferSource();
      tireSrc.buffer = noiseBuf;
      tireSrc.loop = true;

      this.tireFilter = this.ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 1350;
      this.tireFilter.Q.value = 6.5;

      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;

      this.tirePanner = this.ctx.createStereoPanner();
      this.tirePanner.pan.value = 0;

      tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.tirePanner);
      this.tirePanner.connect(this.sfxGain);
      tireSrc.start();

      // 3. Continuous Asphalt Rolling Tire Hum
      const roadSrc = this.ctx.createBufferSource();
      roadSrc.buffer = noiseBuf;
      roadSrc.loop = true;

      this.roadHumFilter = this.ctx.createBiquadFilter();
      this.roadHumFilter.type = 'bandpass';
      this.roadHumFilter.frequency.value = 140;
      this.roadHumFilter.Q.value = 1.4;

      this.roadHumGain = this.ctx.createGain();
      this.roadHumGain.gain.value = 0;

      roadSrc.connect(this.roadHumFilter);
      this.roadHumFilter.connect(this.roadHumGain);
      this.roadHumGain.connect(this.sfxGain);
      roadSrc.start();

      // 4. High-Speed Wind Rush (>75 km/h)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 480;
      this.windFilter.Q.value = 0.9;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambienceGain);
      windSrc.start();

      // 5. Weather Rain Patter + Subtle Urban Ambience
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1800;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;

      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ambienceGain);
      rainSrc.start();

      const ambSrc = this.ctx.createBufferSource();
      ambSrc.buffer = noiseBuf;
      ambSrc.loop = true;
      const ambFilter = this.ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 280;
      const ambLevel = this.ctx.createGain();
      ambLevel.gain.value = 0.032;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambLevel);
      ambLevel.connect(this.ambienceGain);
      ambSrc.start();

      // 6. Dual-Tone Camry Horn (410Hz + 515Hz)
      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.value = 410;

      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.value = 515;

      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1800;

      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;

      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.sfxGain);
      this.hornOscA.start();
      this.hornOscB.start();

      this.initialized = true;
      this.applyVolumes();
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public setVolumes(opts: {
    master: number;
    engine: number;
    sfx: number;
    ambience: number;
    ui: number;
    muted: boolean;
  }): void {
    this.volumes = { ...opts };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const m = this.volumes.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(m, now, 0.03);
    this.engineGain?.gain.setTargetAtTime(this.volumes.engine, now, 0.03);
    this.sfxGain?.gain.setTargetAtTime(this.volumes.sfx, now, 0.03);
    this.ambienceGain?.gain.setTargetAtTime(this.volumes.ambience, now, 0.03);
    this.uiGain?.gain.setTargetAtTime(this.volumes.ui, now, 0.03);
  }

  public playStartup(): void {
    this.unlock();
    if (!this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    this.startupFlareTimer = 0.65;

    // Brief starter motor crank chirps (3 quick pulses)
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165 + i * 18, t0);
      osc.frequency.linearRampToValueAtTime(125, t0 + 0.075);
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.002, t0 + 0.085);
      osc.connect(g);
      g.connect(this.engineGain);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    }
  }

  public update(opts: {
    rpm: number;
    gearIdx: number;
    throttle: number;
    variant: VehicleVariant;
    slip: number;
    steerAngle: number;
    surface: SurfaceType;
    speedKmh: number;
    isRain: boolean;
    hornHeld: boolean;
    active: boolean;
    dt: number;
  }): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.oscPrimary ||
      !this.oscOrder2 ||
      !this.oscOrder3 ||
      !this.oscSub ||
      !this.engineFilter ||
      !this.enginePostGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!opts.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.tireGain?.gain.setTargetAtTime(0, now, 0.05);
      this.roadHumGain?.gain.setTargetAtTime(0, now, 0.05);
      this.windGain?.gain.setTargetAtTime(0, now, 0.05);
      this.rainGain?.gain.setTargetAtTime(opts.isRain ? 0.045 : 0, now, 0.12);
      this.hornGain?.gain.setTargetAtTime(0, now, 0.03);
      return;
    }

    this.engineGain?.gain.setTargetAtTime(this.volumes.engine, now, 0.05);
    this.startupFlareTimer = Math.max(0, this.startupFlareTimer - opts.dt);
    this.burbleCooldown = Math.max(0, this.burbleCooldown - opts.dt);

    // Subtle idle micro-variation + startup rev flare
    const idleWobble = opts.rpm < 1100 ? Math.sin(now * 9.5) * 14 + Math.sin(now * 3.7) * 9 : 0;
    const flareAdd = this.startupFlareTimer > 0 ? this.startupFlareTimer * 1700 : 0;
    const effRpm = Math.max(760, opts.rpm + idleWobble + flareAdd);

    // Firing order harmonics:
    // Standard 2.5L I4: crisp 2x / 4x / 6x firing pulses
    // Grande 3.5L V6: rich 1.5x / 3.0x / 4.5x / 6.0x harmonic growl
    const baseHz = effRpm / 60;
    if (opts.variant === 'grande') {
      const f1 = Math.max(26, baseHz * 1.5);
      this.oscPrimary.frequency.setTargetAtTime(f1, now, 0.035);
      this.oscOrder2.frequency.setTargetAtTime(f1 * 2.0, now, 0.035);
      this.oscOrder3.frequency.setTargetAtTime(f1 * 3.0, now, 0.035);
      this.oscSub.frequency.setTargetAtTime(f1 * 0.5, now, 0.035);
      this.engOrder2Gain?.gain.setTargetAtTime(0.46, now, 0.05);
      this.engOrder3Gain?.gain.setTargetAtTime(0.24, now, 0.05);
      this.engSubGain?.gain.setTargetAtTime(0.48, now, 0.05);
    } else {
      const f1 = Math.max(28, baseHz * 2.0);
      this.oscPrimary.frequency.setTargetAtTime(f1, now, 0.035);
      this.oscOrder2.frequency.setTargetAtTime(f1 * 2.0, now, 0.035);
      this.oscOrder3.frequency.setTargetAtTime(f1 * 1.5, now, 0.035);
      this.oscSub.frequency.setTargetAtTime(f1 * 0.5, now, 0.035);
      this.engOrder2Gain?.gain.setTargetAtTime(0.32, now, 0.05);
      this.engOrder3Gain?.gain.setTargetAtTime(0.14, now, 0.05);
      this.engSubGain?.gain.setTargetAtTime(0.35, now, 0.05);
    }

    // Load-based intake filter cutoff + volume swell
    const rpmNorm = Math.min(1, effRpm / 6800);
    const cutoff = 170 + rpmNorm * 1150 + opts.throttle * 580;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.045);
    this.enginePostGain.gain.setTargetAtTime(
      0.16 + rpmNorm * 0.12 + opts.throttle * 0.09,
      now,
      0.045
    );

    // Lift-off overrun exhaust burble when dropping throttle from high RPM
    if (this.prevThrottle > 0.55 && opts.throttle < 0.12 && opts.rpm > 3400 && this.burbleCooldown <= 0) {
      this.playDecelBurble();
      this.burbleCooldown = 0.8;
    }
    this.prevThrottle = opts.throttle;

    // Gear shift transient
    if (opts.gearIdx !== this.lastGear && opts.speedKmh > 10) {
      this.playGearShift();
      this.lastGear = opts.gearIdx;
    }

    // Stereo-panned Tire Squeal / Wet Spray / Sand Gravel
    if (this.tireGain && this.tireFilter && this.tirePanner) {
      const pan = Math.max(-0.75, Math.min(0.75, -opts.steerAngle * 1.2));
      this.tirePanner.pan.setTargetAtTime(pan, now, 0.05);

      const isSand = opts.surface === 'sand' || opts.surface === 'offroad';
      if (isSand && opts.speedKmh > 6) {
        this.tireFilter.frequency.setTargetAtTime(420, now, 0.05);
        this.tireFilter.Q.value = 1.25;
        const sandVol = Math.min(0.24, (opts.speedKmh / 90) * 0.22);
        this.tireGain.gain.setTargetAtTime(sandVol, now, 0.05);
      } else if (opts.slip > 2.4 && opts.speedKmh > 12) {
        const squealFreq = opts.isRain ? 960 : opts.surface === 'concrete' ? 1680 : 1320;
        this.tireFilter.frequency.setTargetAtTime(squealFreq, now, 0.04);
        this.tireFilter.Q.value = opts.isRain ? 2.4 : 7.5;
        const squealVol = Math.min(0.32, (opts.slip - 2.2) * (opts.isRain ? 0.032 : 0.045));
        this.tireGain.gain.setTargetAtTime(squealVol, now, 0.04);
      } else {
        this.tireGain.gain.setTargetAtTime(0, now, 0.06);
      }
    }

    // Continuous Asphalt Rolling Hum
    if (this.roadHumGain && this.roadHumFilter) {
      const speedRatio = Math.min(1, opts.speedKmh / 160);
      const onPaved = opts.surface === 'asphalt' || opts.surface === 'concrete';
      const humVol = onPaved && opts.speedKmh > 6 ? speedRatio * (opts.isRain ? 0.14 : 0.09) : 0;
      this.roadHumFilter.frequency.setTargetAtTime(115 + speedRatio * 145, now, 0.08);
      this.roadHumGain.gain.setTargetAtTime(humVol, now, 0.08);
    }

    // High-Speed Wind Rush (>75 km/h)
    if (this.windGain && this.windFilter) {
      const windRatio = Math.max(0, (opts.speedKmh - 75) / 145);
      this.windFilter.frequency.setTargetAtTime(380 + windRatio * 680, now, 0.1);
      this.windGain.gain.setTargetAtTime(windRatio * windRatio * 0.16, now, 0.1);
    }

    // Weather Rain Patter
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(opts.isRain ? 0.085 : 0, now, 0.15);
    }

    // Dual-Tone Horn
    if (this.hornGain) {
      this.hornGain.gain.setTargetAtTime(opts.hornHeld ? 0.14 : 0, now, 0.02);
    }
  }

  private playDecelBurble(): void {
    if (!this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(92 - i * 12, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.06);
      g.gain.setValueAtTime(0.055, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
      osc.connect(g);
      g.connect(this.engineGain);
      osc.start(t0);
      osc.stop(t0 + 0.075);
    }
  }

  private playGearShift(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playBump(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBumpTime < 0.14) return;
    this.lastBumpTime = now;

    const gainVal = Math.min(0.26, intensity * 0.18);
    if (gainVal < 0.02) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpactTime < 0.18) return;
    this.lastImpactTime = now;

    const gainVal = Math.min(0.45, intensity * 0.035);
    if (gainVal < 0.03) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playUiBeep(freq = 540): void {
    if (!this.ctx || !this.uiGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
