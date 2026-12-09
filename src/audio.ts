export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private distortionCurve: Float32Array<ArrayBuffer> | null = null;
  public sfxEnabled = true;
  public musicEnabled = true;
  private musicStarted = false;
  private musicTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (!this.distortionCurve) {
      this.distortionCurve = this.makeDistortionCurve(65);
    }
    return this.ctx;
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && !this.musicStarted) {
      this.musicStarted = true;
      this.startMusicLoop();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.ensureContext();
      this.musicStarted = true;
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    return this.musicEnabled;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;

    // 90s Grunge / Alt-Rock progression (E5 - G5 - A5 - C5 / D5) at ~138 BPM (108ms 16th/8th drive)
    // 64-step (4-bar) rock arrangement: Bars 1-2 driving chug riff, Bars 3-4 loud chorus + lead hook
    const bassRoots = [
      // Bar 1: E5 -> G5
      82.41, 82.41, 0, 82.41, 82.41, 0, 98.0, 98.0, 98.0, 0, 98.0, 0, 98.0, 82.41, 73.42, 0,
      // Bar 2: A5 -> C5 -> B5
      110.0, 110.0, 0, 110.0, 110.0, 0, 130.81, 130.81, 130.81, 0, 123.47, 0, 123.47, 110.0, 98.0, 0,
      // Bar 3: Loud Chorus E5 -> G5
      82.41, 82.41, 82.41, 0, 82.41, 82.41, 98.0, 0, 98.0, 98.0, 98.0, 0, 146.83, 130.81, 110.0, 98.0,
      // Bar 4: A5 -> C5 -> D5 turnaround
      110.0, 110.0, 110.0, 0, 130.81, 130.81, 146.83, 0, 146.83, 146.83, 130.81, 0, 123.47, 110.0, 98.0, 0,
    ];

    // Power-chord triggers (root freq, duration in seconds, palmMute)
    const chordMap: Record<number, [number, number, boolean]> = {
      0: [164.81, 0.24, false],
      3: [164.81, 0.14, true],
      6: [196.0, 0.26, false],
      10: [196.0, 0.16, true],
      16: [220.0, 0.24, false],
      19: [220.0, 0.14, true],
      22: [261.63, 0.24, false],
      26: [246.94, 0.28, false],
      32: [164.81, 0.34, false],
      36: [164.81, 0.18, false],
      38: [196.0, 0.34, false],
      42: [196.0, 0.18, false],
      48: [220.0, 0.30, false],
      52: [261.63, 0.22, false],
      54: [293.66, 0.32, false],
      60: [246.94, 0.32, false],
    };

    // High-pitched 90s MTV alt-rock guitar bend/hook in Bars 3-4
    const leadHook: Record<number, number> = {
      32: 659.25, // E5
      35: 587.33, // D5
      38: 783.99, // G5
      42: 659.25, // E5
      44: 587.33, // D5
      46: 493.88, // B4
      48: 523.25, // C5
      51: 587.33, // D5
      54: 659.25, // E5
      58: 783.99, // G5
      60: 739.99, // F#5
      62: 587.33, // D5
    };

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const idx = this.step % 64;

      // 1. Overdriven Bass Guitar
      const bassFreq = bassRoots[idx] ?? 0;
      if (bassFreq > 0) {
        this.playRockBass(ctx, now, bassFreq);
      }

      // 2. Distorted 90s Grunge Power Chords (Root + 5th + Octave)
      const chord = chordMap[idx];
      if (chord) {
        this.playPowerChord(ctx, now, chord[0], chord[1], chord[2]);
      }

      // 3. Alt-Rock Lead Hook
      const leadFreq = leadHook[idx];
      if (leadFreq) {
        this.playLeadGuitar(ctx, now, leadFreq);
      }

      // 4. Driving 90s Rock Drums
      if (idx === 0 || idx === 32) {
        this.drumCrash(ctx, now);
      }
      if (idx % 8 === 0 || idx % 8 === 3 || (idx >= 32 && idx % 8 === 6)) {
        this.drumKick(ctx, now);
      }
      if (idx % 8 === 4 || (idx === 62)) {
        this.drumSnare(ctx, now);
      }
      if (idx % 2 === 0) {
        this.drumHat(ctx, now, idx >= 32);
      }

      this.step++;
    }, 110);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playRockBass(ctx: AudioContext, now: number, freq: number): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playPowerChord(ctx: AudioContext, now: number, rootFreq: number, dur: number, palmMute: boolean): void {
    const shaper = ctx.createWaveShaper();
    if (this.distortionCurve) {
      shaper.curve = this.distortionCurve;
    }
    shaper.oversample = '2x';

    const ampEq = ctx.createBiquadFilter();
    ampEq.type = 'bandpass';
    ampEq.frequency.setValueAtTime(palmMute ? 650 : 1250, now);
    ampEq.Q.setValueAtTime(palmMute ? 1.8 : 0.9, now);

    const gain = ctx.createGain();
    const peak = palmMute ? 0.045 : 0.068;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    shaper.connect(ampEq);
    ampEq.connect(gain);
    gain.connect(ctx.destination);

    // Root, fifth (1.498x), octave (2x) with slight detune for fat 90s wall of guitars
    const ratios = [1, 1.498, 2];
    ratios.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(rootFreq * ratio, now);
      osc.detune.setValueAtTime((i - 1) * 7, now);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  private playLeadGuitar(ctx: AudioContext, now: number, freq: number): void {
    const shaper = ctx.createWaveShaper();
    if (this.distortionCurve) {
      shaper.curve = this.distortionCurve;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq * 0.97, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.045);

    osc.connect(shaper);
    shaper.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private drumKick(ctx: AudioContext, now: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private drumSnare(ctx: AudioContext, now: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.Q.setValueAtTime(0.9, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);

    // Snare body punch
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, now);
    body.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    bGain.gain.setValueAtTime(0.06, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.08);
  }

  private drumHat(ctx: AudioContext, now: number, open: boolean): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(open ? 5200 : 7200, now);
    const gain = ctx.createGain();
    const dur = open ? 0.075 : 0.032;
    gain.gain.setValueAtTime(open ? 0.032 : 0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  private drumCrash(ctx: AudioContext, now: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(4200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.56);
  }

  public playSwipe(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.5, now);
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.06);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  public playShatter(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const shards = [2400, 3150, 4200, 5100, 3700];
    shards.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t = now + i * 0.022;
      osc.frequency.setValueAtTime(freq + Math.random() * 600, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.14);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(3200, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  public playZap(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.22);

    lfo.type = 'square';
    lfo.frequency.setValueAtTime(48, now);
    lfoGain.gain.setValueAtTime(90, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.25);
    lfo.stop(now + 0.25);
  }

  public playThud(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playShred(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(4, now);
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.linearRampToValueAtTime(1100, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playSplash(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(6, now);
    filter.frequency.setValueAtTime(450, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(600, now + 0.26);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.29);
  }

  public playBoing(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playMeow(attitude = false): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const base = attitude ? 460 : 560;
    osc.frequency.setValueAtTime(base * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.34);

    filter.type = 'bandpass';
    filter.Q.setValueAtTime(3.2, now);
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.linearRampToValueAtTime(1850, now + 0.12);
    filter.frequency.linearRampToValueAtTime(750, now + 0.35);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);
  }
}
