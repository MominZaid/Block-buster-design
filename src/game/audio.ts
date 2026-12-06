// Tiny synthesized arcade sound engine (no assets).
// Also supports external WAV files from /public/audio/ via HTMLAudioElement.

export class Sfx {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  // External WAV files (preloaded for instant playback)
  private metalPaddleHit!: HTMLAudioElement;
  private retrySounds: HTMLAudioElement[] = [];
  private currentRetrySound: HTMLAudioElement | null = null;

  // Preload is called via ensure()
  private preload() {
    if (typeof window === "undefined") return;
    this.metalPaddleHit = new Audio("/audio/metal_pipe_falling.wav");
    this.metalPaddleHit.volume = 1.0;
    // Preload retry laugh sounds
    this.retrySounds = [
      new Audio("/audio/Player_lose_life_laugh.wav"),
      new Audio("/audio/Player_lose_life_laugh2.wav"),
      new Audio("/audio/Player_lose_life_laugh3.wav"),
    ];
    this.retrySounds.forEach((a) => (a.volume = 1.0));
    // Preload by small trick
    this.retrySounds.forEach((a) => (a.preload = "auto"));
    this.metalPaddleHit.preload = "auto";
  }

  ensure() {
    if (!this.ac) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ac = new Ctor();
      this.master = this.ac.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ac.destination);
      // Preload external audio files
      this.preload();
    }
    if (this.ac.state === "suspended") void this.ac.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ac) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.42, this.ac.currentTime, 0.015);
    }
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    if (!this.ac || !this.master || this.muted) return;
    try {
      const t0 = this.ac.currentTime + delay;
      const o = this.ac.createOscillator();
      const g = this.ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(1, f0), t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    } catch {
      /* audio unavailable */
    }
  }

  private noise(dur: number, vol: number, freq: number, delay = 0) {
    if (!this.ac || !this.master || this.muted) return;
    try {
      const t0 = this.ac.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ac.sampleRate * dur));
      const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ac.createBufferSource();
      src.buffer = buf;
      const f = this.ac.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = 0.9;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
    } catch {
      /* audio unavailable */
    }
  }

  paddle(_heat?: number) {
    // Use external WAV for paddle hit; respects this.muted via volume
    if (this.metalPaddleHit && !this.muted) {
      this.metalPaddleHit.currentTime = 0;
      this.metalPaddleHit.play().catch(() => {});
    }
  }
  /** Play random retry/laugh sound when game over popup appears. */
  randomRetrySound() {
    if (!this.retrySounds.length || this.muted) return;
    const clip = this.retrySounds[Math.floor(Math.random() * this.retrySounds.length)];
    this.currentRetrySound = clip.cloneNode() as HTMLAudioElement;
    this.currentRetrySound.volume = 1.0;
    this.currentRetrySound.play().catch(() => {});
  }
  /** Cancel retry sound if player clicks Retry immediately. */
  cancelRetrySound() {
    if (this.currentRetrySound) {
      this.currentRetrySound.pause();
      this.currentRetrySound.currentTime = 0;
      this.currentRetrySound = null;
    }
  }
  brick(n: number) {
    const f = 320 + Math.min(24, n) * 38;
    this.tone(f, f * 1.5, 0.08, "triangle", 0.5);
    this.noise(0.05, 0.1, 2600);
  }
  armor() {
    this.tone(120, 85, 0.09, "square", 0.32);
    this.noise(0.04, 0.1, 900);
  }
  wall() {
    this.tone(190, 150, 0.05, "square", 0.13);
  }
  ignite() {
    this.tone(170, 940, 0.42, "sawtooth", 0.38);
    this.noise(0.38, 0.34, 1700, 0.04);
  }
  powerGood() {
    this.tone(520, 520, 0.07, "square", 0.28);
    this.tone(784, 784, 0.1, "square", 0.28, 0.07);
  }
  powerBad() {
    this.tone(330, 130, 0.32, "sawtooth", 0.36);
  }
  lifeLost() {
    this.tone(420, 68, 0.5, "sawtooth", 0.42);
    this.noise(0.3, 0.22, 500, 0.05);
  }
  explosion() {
    this.noise(0.42, 0.5, 650);
    this.tone(150, 38, 0.36, "triangle", 0.5);
  }
  burstWave() {
    this.tone(180, 920, 0.5, "sawtooth", 0.45);
    this.noise(0.45, 0.35, 900);
    this.tone(920, 1200, 0.2, "square", 0.2, 0.1);
  }
  laserWarn() {
    this.tone(900, 1100, 0.15, "square", 0.25);
  }
  laserFire() {
    this.tone(120, 40, 0.6, "sawtooth", 0.5);
    this.noise(0.5, 0.4, 300);
  }
  beam() {
    this.tone(180, 1400, 0.24, "sawtooth", 0.38);
    this.noise(0.2, 0.2, 1800, 0.02);
  }
  clear() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, f, 0.13, "square", 0.28, i * 0.09));
  }
  over() {
    // Legacy synth fallback; modern use: gameOverSound() for external WAV
    [330, 262, 196, 131].forEach((f, i) => this.tone(f, f * 0.88, 0.24, "triangle", 0.38, i * 0.15));
  }
  /** Play random retry/laugh sound when game over popup appears. */
  gameOverSound() {
    this.randomRetrySound();
  }
  shoot() {
    this.tone(880, 600, 0.05, "square", 0.1);
  }
  lock() {
    this.tone(1400, 1400, 0.06, "square", 0.09);
  }
  block() {
    this.tone(700, 980, 0.06, "triangle", 0.28);
  }
  launch() {
    this.tone(300, 640, 0.1, "square", 0.22);
  }
  warp() {
    this.tone(800, 300, 0.15, "sine", 0.3);
    this.noise(0.12, 0.15, 2000);
  }
  ui() {
    this.tone(600, 920, 0.06, "square", 0.18);
  }
}
