import { compile, type Ev } from './songs';
import { serverNow } from './net';

/**
 * Chiptune-ish synth playing playlists on the shared server clock, so everyone
 * in the same place (or DJ channel) hears the same bar at the same time.
 */
class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  private noise!: AudioBuffer;
  private current: { key: string; gain: GainNode; until: number } | null = null;
  private timer = 0;
  volume = 0.5;
  muted = false;

  init() {
    if (this.ctx) { void this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.timer = window.setInterval(() => this.tick(), 50);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  /** Switch to a playlist (null = silence). Crossfades. */
  play(key: string | null) {
    if (!this.ctx) return;
    if (this.current?.key === key) return;
    const t = this.ctx.currentTime;
    if (this.current) {
      const g = this.current.gain;
      g.gain.setTargetAtTime(0, t, 0.3);
      setTimeout(() => g.disconnect(), 2500);
      this.current = null;
    }
    if (!key) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, t, 0.4);
    gain.connect(this.master);
    this.current = { key, gain, until: serverNow() / 1000 };
  }

  private tick() {
    const ctx = this.ctx;
    const cur = this.current;
    if (!ctx || !cur) return;
    const c = compile(cur.key);
    const now = serverNow() / 1000;
    const ahead = now + 0.3;
    if (cur.until < now - 1) cur.until = now; // resumed after tab sleep
    const from = cur.until;
    if (ahead <= from) return;
    // iterate loops overlapping [from, ahead)
    const k0 = Math.floor(from / c.length), k1 = Math.floor(ahead / c.length);
    for (let k = k0; k <= k1; k++) {
      const base = k * c.length;
      for (const e of c.events) {
        const abs = base + e.t;
        if (abs < from) continue;
        if (abs >= ahead) break;
        this.note(e, ctx.currentTime + (abs - now), cur.gain);
      }
    }
    cur.until = ahead;
  }

  private note(e: Ev, when: number, out: GainNode) {
    const ctx = this.ctx!;
    when = Math.max(ctx.currentTime, when);
    const env = (g: GainNode, peak: number, attack: number, decay: number, hold = 0) => {
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + attack);
      if (hold) g.gain.setValueAtTime(peak, when + attack + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, when + attack + hold + decay);
    };
    const osc = (type: OscillatorType, f: number, g: GainNode, stop: number, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(g);
      o.start(when);
      o.stop(when + stop);
    };
    const g = ctx.createGain();
    g.connect(out);

    if (e.part === 'k') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(140, when);
      o.frequency.exponentialRampToValueAtTime(40, when + 0.18);
      o.connect(g);
      env(g, 0.55, 0.002, 0.2);
      o.start(when); o.stop(when + 0.25);
      return;
    }
    if (e.part === 'h') {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 7000;
      src.connect(hp).connect(g);
      env(g, 0.12, 0.001, 0.05);
      src.start(when); src.stop(when + 0.08);
      return;
    }
    const bass = e.part === 'b';
    const f = e.f;
    const d = Math.max(0.08, e.d);
    switch (e.style) {
      case 'bell':
        if (bass) { osc('sine', f, g, d + 0.3); env(g, 0.12, 0.01, d * 0.9); }
        else { osc('sine', f * 2, g, 1.6); osc('sine', f * 4.01, g, 0.8); env(g, 0.11, 0.005, 1.4); }
        break;
      case 'musicbox':
        if (bass) { osc('triangle', f * 2, g, 0.9); env(g, 0.05, 0.005, 0.8); }
        else { osc('sine', f * 2, g, 1.3); osc('triangle', f * 4, g, 0.4); env(g, 0.1, 0.003, 1.1); }
        break;
      case 'piano':
        if (bass) { osc('triangle', f, g, d + 0.5); env(g, 0.16, 0.01, d + 0.3); }
        else { osc('triangle', f, g, d + 0.8); osc('sine', f * 2, g, d + 0.4); env(g, 0.13, 0.008, d + 0.6); }
        break;
      case 'chip':
        if (bass) { osc('triangle', f, g, d); env(g, 0.2, 0.005, 0.05, d * 0.8); }
        else { osc('square', f, g, d); env(g, 0.06, 0.004, 0.06, d * 0.75); }
        break;
      case 'pad': {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = bass ? 600 : 1800;
        g.disconnect(); g.connect(lp).connect(out);
        if (bass) { osc('sawtooth', f, g, d + 1); env(g, 0.06, 0.3, 0.8, d * 0.6); }
        else { osc('sawtooth', f, g, d + 1, -6); osc('sawtooth', f, g, d + 1, 6); env(g, 0.045, 0.15, 0.7, d * 0.7); }
        break;
      }
      case 'party':
        if (bass) { osc('square', f / 2, g, d); env(g, 0.08, 0.005, 0.05, d * 0.5); }
        else { osc('square', f * 2, g, d, 5); osc('sawtooth', f * 2, g, d, -5); env(g, 0.04, 0.004, 0.08, d * 0.7); }
        break;
    }
  }
}

export const audio = new Audio();
