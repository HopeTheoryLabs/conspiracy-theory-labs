/**
 * Sound: air, water, stone and metal beds made from filtered noise, plus the Arabic
 * recitation with a light reverb built in the browser. No instruments, no narrator.
 */

type Bed = 'air' | 'water' | 'stone' | 'metal';

type BedSpec = { type: BiquadFilterType; freq: number; q: number; lfo: number; depth: number };

const BEDS: Record<Bed, BedSpec> = {
  air: { type: 'bandpass', freq: 900, q: 0.6, lfo: 0.05, depth: 260 },
  water: { type: 'lowpass', freq: 420, q: 0.9, lfo: 0.07, depth: 180 },
  stone: { type: 'lowpass', freq: 120, q: 1.4, lfo: 0.03, depth: 24 },
  metal: { type: 'highpass', freq: 2600, q: 1.8, lfo: 0.11, depth: 500 },
};

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private gains: Record<Bed, GainNode> | null = null;
  private voice: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private element: HTMLAudioElement | null = null;
  private token = 0;
  private buffers = new Map<string, AudioBuffer>();

  enabled = false;
  onEnded: (() => void) | null = null;

  get ready(): boolean {
    return this.ctx !== null;
  }

  async start(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    // the recitation: a dry centre and a short, light tail
    const voice = ctx.createGain();
    voice.gain.value = 0.92;
    const dry = ctx.createGain();
    dry.gain.value = 0.9;
    const wet = ctx.createGain();
    wet.gain.value = 0.17;
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(ctx, 1.6, 0.32);
    voice.connect(dry).connect(master);
    voice.connect(verb).connect(wet).connect(master);
    this.voice = voice;

    const buffer = this.noiseBuffer(ctx, 4);
    const gains = {} as Record<Bed, GainNode>;
    for (const bed of Object.keys(BEDS) as Bed[]) {
      const s = BEDS[bed];
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = s.type;
      filter.frequency.value = s.freq;
      filter.Q.value = s.q;

      const g = ctx.createGain();
      g.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = s.lfo;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = s.depth;
      lfo.connect(lfoGain).connect(filter.frequency);

      src.connect(filter).connect(g).connect(master);
      // the beds sit under the voice, quieter for it
      g.connect(master);
      src.start();
      lfo.start();
      gains[bed] = g;
    }
    this.gains = gains;
    await ctx.resume();
  }

  /** A short room: noise that loses its top end and dies away quickly. */
  private impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        last = last * 0.62 + white * 0.38;
        // a soft pre-delay keeps the words clear
        const pre = i < ctx.sampleRate * 0.02 ? 0 : 1;
        data[i] = last * Math.pow(1 - t, 2.1) * pre * decay;
      }
    }
    return buf;
  }

  private noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      for (let i = 0; i < 2000; i++) {
        const k = i / 2000;
        data[i] *= k;
        data[len - 1 - i] *= k;
      }
    }
    return buf;
  }

  setBed(levels: Record<Bed, number>): void {
    if (!this.ctx || !this.gains || !this.master) return;
    const now = this.ctx.currentTime;
    for (const bed of Object.keys(levels) as Bed[]) {
      const g = this.gains[bed];
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(levels[bed] * 0.16, now, 1.6);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.5 : 0, now, 0.9);
    if (!on) this.stop();
  }

  /** Load and play one ayah. Falls back to the plain element if the room cannot be made. */
  async recite(paths: { primary: string; fallback: string; direct: string }): Promise<boolean> {
    await this.start();
    if (!this.ctx) return false;
    const token = ++this.token;
    this.stopVoice();

    let buffer = await this.load(paths.primary, this.ctx);
    if (token !== this.token) return false;
    if (!buffer && paths.fallback !== paths.primary) buffer = await this.load(paths.fallback, this.ctx);
    if (token !== this.token) return false;

    if (buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.voice!);
      src.onended = () => {
        if (token === this.token) this.onEnded?.();
      };
      src.start();
      this.source = src;
      return true;
    }

    // last resort: the plain file, no reverb (also covers local development)
    const url = paths.direct || paths.primary;
    try {
      this.element?.pause();
      const el = new Audio(url);
      el.addEventListener('ended', () => this.onEnded?.());
      this.element = el;
      await el.play();
      return true;
    } catch {
      return false;
    }
  }

  private async load(path: string, ctx: AudioContext): Promise<AudioBuffer | null> {
    const hit = this.buffers.get(path);
    if (hit) return hit;
    try {
      const res = await fetch(path);
      if (!res.ok) return null;
      if (!/audio|octet-stream/.test(res.headers.get('content-type') ?? '')) return null;
      const bytes = await res.arrayBuffer();
      const buffer = await ctx.decodeAudioData(bytes);
      this.buffers.set(path, buffer);
      return buffer;
    } catch {
      return null;
    }
  }

  private stopVoice(): void {
    try {
      this.source?.stop();
    } catch {
      /* already stopped */
    }
    this.source = null;
    if (this.element) {
      this.element.pause();
      this.element = null;
    }
  }

  stop(): void {
    this.token++;
    this.stopVoice();
  }
}
