import { SimEvent } from './types';

export class RacingSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private tireNoise: AudioBufferSourceNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.36;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Soft-clip waveshaper for raw gritty V8 street-engine growl
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        curve[i] = ((3 + 12) * x * 20 * (Math.PI / 180)) / (Math.PI + 12 * Math.abs(x));
      }
      shaper.curve = curve;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      filter.Q.value = 2.6;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.0001;
      shaper.connect(filter);
      filter.connect(engGain);
      engGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 68;
      osc1.connect(shaper);
      osc1.start();

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 34;
      osc2.connect(shaper);
      osc2.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineFilter = filter;
      this.engineGain = engGain;

      // Tire screech white-noise bandpass layer for realistic drift & hard-braking grip audio
      const sampleRate = ctx.sampleRate || 44100;
      const noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const tFilter = ctx.createBiquadFilter();
      tFilter.type = 'bandpass';
      tFilter.frequency.value = 1180;
      tFilter.Q.value = 4.2;

      const tGain = ctx.createGain();
      tGain.gain.value = 0.0001;
      noiseSrc.connect(tFilter);
      tFilter.connect(tGain);
      tGain.connect(master);
      noiseSrc.start();

      this.tireNoise = noiseSrc;
      this.tireFilter = tFilter;
      this.tireGain = tGain;

      // Subtle GT turbocharger spool harmonic
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 620;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0.0001;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();

      this.turboOsc = turboOsc;
      this.turboGain = turboGain;
      this.initialized = true;
    } catch {
      // Ignore Web Audio errors in headless environments
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(
    speedKmh: number,
    rpm: number,
    gear: number,
    isBoosting: boolean,
    isDrifting: boolean,
    active: boolean,
    tireSlip = 0,
    turboSpool = 0,
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this.tireGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      this.turboGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }
    const normSpeed = Math.min(1.6, speedKmh / 210);
    // Authentic gear-stepped RPM sweep + Burnout boost turbine howl
    const baseFreq = 58 + rpm * 135 + gear * 12 + (isBoosting ? 46 : 0) + (isDrifting ? 14 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(
      isBoosting ? 1650 : isDrifting ? 1040 : 340 + rpm * 650,
      now,
      0.06,
    );
    this.engineGain.gain.setTargetAtTime(0.075 + Math.min(0.12, normSpeed * 0.065 + rpm * 0.025), now, 0.06);

    // Tire screech intensity from real lateral/braking slip
    if (this.tireGain && this.tireFilter) {
      const clampedSlip = Math.max(0, Math.min(1, tireSlip));
      const screechLevel = clampedSlip > 0.22 && speedKmh > 35 ? (clampedSlip - 0.22) * 0.095 : 0.0001;
      this.tireGain.gain.setTargetAtTime(screechLevel, now, 0.05);
      this.tireFilter.frequency.setTargetAtTime(1020 + clampedSlip * 520 + normSpeed * 180, now, 0.06);
    }

    // Turbo spool whine under hard acceleration or Nitro
    if (this.turboOsc && this.turboGain) {
      const spool = Math.max(0, Math.min(1, turboSpool));
      const turbineGain = isBoosting ? 0.036 : spool > 0.55 ? (spool - 0.55) * 0.042 : 0.0001;
      this.turboOsc.frequency.setTargetAtTime(
        680 + spool * 760 + (isBoosting ? 420 : 0) + rpm * 240,
        now,
        0.07,
      );
      this.turboGain.gain.setTargetAtTime(turbineGain, now, 0.06);
    }
  }

  public handleEvent(evt: SimEvent): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (evt.type) {
      case 'hop':
        this.playTone(220, 340, 0.09, 'triangle', 0.14, now);
        break;
      case 'miniturbo':
        this.playTone(320, 740, 0.24, 'sawtooth', 0.22, now);
        this.playTone(480, 960, 0.18, 'triangle', 0.16, now + 0.04);
        break;
      case 'boost_pad':
        this.playTone(400, 920, 0.22, 'sawtooth', 0.2, now);
        break;
      case 'near_miss':
        this.playTone(580, 360, 0.14, 'sine', 0.16, now);
        break;
      case 'item_pickup':
        // Sparkling prismatic crystal shatter + upward glassy chime
        this.playTone(1760, 2640, 0.08, 'sine', 0.16, now);
        this.playTone(2349, 1180, 0.11, 'triangle', 0.15, now + 0.02);
        this.playTone(1318, 2093, 0.12, 'sine', 0.14, now + 0.05);
        this.playTone(659.25, 1046.5, 0.16, 'triangle', 0.16, now + 0.08);
        break;
      case 'item_ready':
        // Mario Kart roulette lock-in triumphant chime
        this.playTone(783.99, 1046.5, 0.11, 'triangle', 0.2, now);
        this.playTone(1046.5, 1567.98, 0.18, 'sine', 0.2, now + 0.08);
        break;
      case 'item_fire':
        this.playTone(640, 210, 0.2, 'square', 0.18, now);
        break;
      case 'takedown':
        // Heavy Burnout 3 metallic smash + glass shatter + sub bass drop
        this.playCrashNoise(0.38, 1250, 0.36, now);
        this.playTone(135, 32, 0.45, 'sawtooth', 0.42, now);
        this.playTone(540, 95, 0.26, 'square', 0.24, now);
        this.playTone(880, 1320, 0.22, 'triangle', 0.18, now + 0.14);
        break;
      case 'wreck':
        this.playCrashNoise(0.42, 920, 0.32, now);
        this.playTone(180, 38, 0.38, 'sawtooth', 0.36, now);
        break;
      case 'wall_scrape':
        this.playCrashNoise(0.14, 1800, 0.14, now);
        this.playTone(260, 140, 0.12, 'sawtooth', 0.15, now);
        break;
      case 'kart_bump':
        this.playCrashNoise(0.12, 1100, 0.22, now);
        this.playTone(170, 72, 0.14, 'square', 0.24, now);
        this.playTone(420, 190, 0.09, 'sawtooth', 0.16, now);
        break;
      case 'traffic_check':
        // Burnout 3 Traffic Check metallic smash + power whoosh
        this.playCrashNoise(0.28, 1400, 0.30, now);
        this.playTone(155, 52, 0.24, 'sawtooth', 0.32, now);
        this.playTone(480, 780, 0.16, 'triangle', 0.18, now + 0.04);
        break;
      case 'gear_shift':
        // Crisp exhaust backfire pop on upshift
        this.playTone(145, 78, 0.065, 'triangle', 0.13, now);
        break;
      case 'lap_complete':
      case 'race_finish':
        this.playTone(523.25, 523.25, 0.12, 'triangle', 0.22, now);
        this.playTone(659.25, 659.25, 0.12, 'triangle', 0.22, now + 0.11);
        this.playTone(783.99, 1046.5, 0.28, 'triangle', 0.26, now + 0.22);
        break;
    }
  }

  private playCrashNoise(
    duration: number,
    centerFreq: number,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(220, startTime + duration);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(startFreq * jitter, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * jitter), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.tireNoise?.stop();
      this.turboOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
