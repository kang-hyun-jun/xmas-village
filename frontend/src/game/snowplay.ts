// Snow play in the town: roll snow with Space, a 10 s roll becomes a snowman, a shorter roll
// becomes snowballs to throw (click), Space ×10 next to a snowman breaks it.
// Local for now: everything is kept on this client. The `SnowNet` hooks are where the shared
// (server) version plugs in once the backend has snow events.
import type { Avatar } from './engine';
import type { MapDef } from './maps';
import { prop, T } from './art';

export const SNOW = {
  snowmanAfter: 10,   // s of rolling → snowman
  perBall: 2,         // s of rolling per stored snowball
  maxBalls: 5,
  hitsToBreak: 10,
  meltAfter: 600,     // s → snowman melts
  meltShrink: 60,     // last s spent shrinking
  slowFor: 1.5,       // s at half speed after being hit
  throwRange: 160,    // px
  throwSpeed: 240,    // px/s
  nearSnowman: 28,    // px
};

export interface Snowman { id: string; x: number; y: number; born: number; hits: number }
interface Flying { sx: number; sy: number; tx: number; ty: number; t0: number; dur: number; by: string }
interface Puff { x: number; y: number; t0: number; big: boolean }

/** Hooks for the shared version (no-ops while snow play is local). */
export interface SnowNet {
  rolling?(size: number): void;
  snowmanMade?(s: Snowman): void;
  snowmanHit?(id: string): void;
  thrown?(tx: number, ty: number): void;
  hit?(target: string): void;
}

export interface SnowHud { balls: number; roll: number; snowmanHits: number | null }

export class SnowPlay {
  snowmen: Snowman[] = [];
  private flying: Flying[] = [];
  private puffs: Puff[] = [];
  balls = 0;
  roll = 0;
  private needRelease = false;
  private slowUntil = 0;
  private hitUntil = new Map<string, number>(); // avatar id → splat visible until
  private lastHud = '';

  constructor(private onHud: (h: SnowHud) => void, private toast: (t: string) => void, public net: SnowNet = {}) {}

  private active(map: MapDef) { return map.id === 'town'; }
  onSnow(map: MapDef, x: number, y: number) {
    return (map.tiles[Math.floor((y - 2) / T)]?.[Math.floor(x / T)] ?? '').startsWith('snow');
  }
  nearest(me: Avatar) {
    let best: Snowman | null = null, bd: number = SNOW.nearSnowman;
    for (const s of this.snowmen) {
      const d = Math.hypot(s.x - me.x, s.y - me.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** Movement speed factor for the local player. */
  speed(time: number, spaceHeld: boolean) {
    let k = 1;
    if (spaceHeld && this.roll > 0) k *= Math.max(0.65, 1 - 0.035 * this.roll);
    if (time < this.slowUntil) k *= 0.5;
    return k;
  }

  /** Space pressed (not repeat). Returns true if it was used to hit a snowman. */
  spaceDown(map: MapDef, me: Avatar) {
    if (!this.active(map) || this.roll > 0) return false;
    const s = this.nearest(me);
    if (!s) return false;
    this.hitSnowman(s.id);
    this.net.snowmanHit?.(s.id);
    this.needRelease = true; // a tap at a snowman is not the start of a roll
    return true;
  }
  /** A snowman got hit (by us, or later by someone else via the server). */
  hitSnowman(id: string, time = 0) {
    const s = this.snowmen.find((v) => v.id === id);
    if (!s) return;
    s.hits++;
    if (s.hits >= SNOW.hitsToBreak) {
      this.snowmen = this.snowmen.filter((v) => v !== s);
      this.puffs.push({ x: s.x, y: s.y - 10, t0: time || this.now, big: true });
      this.toast('💥 눈사람이 부서졌어요');
    }
  }
  /** Space released: a short roll becomes snowballs. */
  spaceUp() {
    this.needRelease = false;
    if (this.roll <= 0) return;
    const got = Math.floor(this.roll / SNOW.perBall);
    const before = this.balls;
    this.balls = Math.min(SNOW.maxBalls, this.balls + got);
    if (got <= 0) this.toast('❄ 조금 더 굴려야 눈덩이가 생겨요 (2초에 1개)');
    else if (this.balls === before) this.toast(`❄ 눈덩이가 가득 찼어요 (${SNOW.maxBalls}/${SNOW.maxBalls})`);
    else this.toast(`❄ 눈덩이 +${this.balls - before} (${this.balls}/${SNOW.maxBalls}) · 클릭해서 던지기`);
    this.roll = 0;
    this.net.rolling?.(0);
  }

  private now = 0;
  update(dt: number, time: number, map: MapDef, me: Avatar, spaceHeld: boolean, others: Iterable<Avatar>) {
    this.now = time;
    if (!this.active(map)) {
      if (this.roll > 0) { this.roll = 0; this.net.rolling?.(0); }
      this.flying = [];
    } else {
      // rolling grows only while moving on snow with Space held
      if (spaceHeld && !this.needRelease && !me.sit && me.moving && this.onSnow(map, me.x, me.y)) {
        const prev = this.roll;
        this.roll += dt;
        if (Math.floor(prev * 2) !== Math.floor(this.roll * 2)) this.net.rolling?.(this.roll);
        if (this.roll >= SNOW.snowmanAfter) {
          const b = this.ballPos(me);
          const s: Snowman = { id: `${me.id}-${Math.round(time * 1000)}`, x: Math.round(b.x), y: Math.round(b.y + this.ballR() - 1), born: time, hits: 0 };
          this.snowmen.push(s);
          this.net.snowmanMade?.(s);
          this.toast('⛄ 눈사람을 만들었어요!');
          this.roll = 0;
          this.needRelease = true;
          this.net.rolling?.(0);
        }
      }
      // thrown snowballs
      const list = [...others];
      this.flying = this.flying.filter((f) => {
        const p = Math.min(1, (time - f.t0) / f.dur);
        const gx = f.sx + (f.tx - f.sx) * p, gy = f.sy + (f.ty - f.sy) * p;
        for (const a of list) {
          if (a.id === f.by) continue;
          if (Math.hypot(a.x - gx, a.y - 10 - (gy - 12)) < 9) {
            this.hitUntil.set(a.id, time + SNOW.slowFor);
            this.puffs.push({ x: a.x, y: a.y - 12, t0: time, big: false });
            if (f.by === me.id) this.net.hit?.(a.id);
            return false;
          }
        }
        if (p >= 1) { this.puffs.push({ x: f.tx, y: f.ty, t0: time, big: false }); return false; }
        return true;
      });
    }
    // melting
    this.snowmen = this.snowmen.filter((s) => time - s.born < SNOW.meltAfter);
    this.puffs = this.puffs.filter((p) => time - p.t0 < 0.6);

    const near = this.active(map) && this.roll === 0 ? this.nearest(me) : null;
    const hud: SnowHud = { balls: this.balls, roll: Math.round(this.roll * 10) / 10, snowmanHits: near ? near.hits : null };
    const key = JSON.stringify(hud);
    if (key !== this.lastHud) { this.lastHud = key; this.onHud(hud); }
  }

  /** Throw a stored snowball toward a world point. */
  throwAt(map: MapDef, me: Avatar, wx: number, wy: number, time: number) {
    if (!this.active(map) || me.sit) return false;
    if (this.balls <= 0) { this.toast('❄ 눈덩이가 없어요 · Space를 누른 채 눈밭을 걸어 모아요'); return false; }
    const sx = me.x, sy = me.y;
    let tx = wx, ty = wy + 12; // aim at the clicked spot as if it were a body (ground = +12)
    const d = Math.hypot(tx - sx, ty - sy);
    if (d > SNOW.throwRange) { tx = sx + ((tx - sx) / d) * SNOW.throwRange; ty = sy + ((ty - sy) / d) * SNOW.throwRange; }
    const dist = Math.max(8, Math.hypot(tx - sx, ty - sy));
    this.flying.push({ sx, sy, tx, ty, t0: time, dur: dist / SNOW.throwSpeed, by: me.id });
    this.balls--;
    this.net.thrown?.(tx, ty);
    if (Math.abs(tx - sx) > Math.abs(ty - sy)) me.dir = tx < sx ? 'left' : 'right';
    else me.dir = ty < sy ? 'up' : 'down';
    return true;
  }
  /** We got hit (from the server later). */
  hitMe(meId: string, time: number) {
    this.slowUntil = time + SNOW.slowFor;
    this.hitUntil.set(meId, time + SNOW.slowFor);
  }

  // ---------- drawing ----------
  ballR() { return 2 + this.roll * 0.55; }
  ballPos(me: Avatar) {
    const r = this.ballR();
    switch (me.dir) {
      case 'left': return { x: me.x - 7 - r, y: me.y - r };
      case 'right': return { x: me.x + 7 + r, y: me.y - r };
      case 'up': return { x: me.x, y: me.y - 5 - r };
      default: return { x: me.x, y: me.y + 2 + r };
    }
  }
  /** Y-sorted drawables: snowmen and the ball being rolled. */
  sortables(ctx: CanvasRenderingContext2D, map: MapDef, me: Avatar, time: number): { y: number; draw: () => void }[] {
    if (!this.active(map)) return [];
    const out: { y: number; draw: () => void }[] = [];
    const def = prop('snowman');
    for (const s of this.snowmen) {
      out.push({
        y: s.y,
        draw: () => {
          const age = time - s.born;
          const k = age > SNOW.meltAfter - SNOW.meltShrink ? Math.max(0.4, 1 - ((age - (SNOW.meltAfter - SNOW.meltShrink)) / SNOW.meltShrink) * 0.6) : 1;
          const w = Math.round(def.w * k), h = Math.round(def.h * k);
          ctx.fillStyle = 'rgba(30,24,60,0.22)';
          ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, 8 * k, 2.5 * k, 0, 0, Math.PI * 2); ctx.fill();
          const x0 = Math.round(s.x - w / 2), y0 = Math.round(s.y - h);
          ctx.drawImage(def.frames[0], x0, y0, w, h);
          if (s.hits > 0) this.drawCracks(ctx, s, x0, y0, w, h);
        },
      });
    }
    if (this.roll > 0) {
      const b = this.ballPos(me), r = this.ballR();
      out.push({ y: b.y + r, draw: () => this.drawBall(ctx, b.x, b.y, r, this.roll) });
    }
    return out;
  }
  private drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number) {
    ctx.fillStyle = 'rgba(30,24,60,0.22)';
    ctx.beginPath(); ctx.ellipse(x, y + r - 0.5, r, Math.max(1, r * 0.3), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24161f';
    ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r + 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dfe6f4';
    ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(Math.round(x - r * 0.25), Math.round(y - r * 0.25), r * 0.7, 0, Math.PI * 2); ctx.fill();
    // a couple of specks turning with the roll
    ctx.fillStyle = '#b8c4dc';
    for (let i = 0; i < 3; i++) {
      const a = spin * 3 + (i * Math.PI * 2) / 3;
      ctx.fillRect(Math.round(x + Math.cos(a) * r * 0.6), Math.round(y + Math.sin(a) * r * 0.45), 1, 1);
    }
  }
  private drawCracks(ctx: CanvasRenderingContext2D, s: Snowman, x0: number, y0: number, w: number, h: number) {
    const stage = Math.min(3, Math.ceil((s.hits / SNOW.hitsToBreak) * 3));
    let seed = 0;
    for (const c of s.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    ctx.fillStyle = '#5a6a8a';
    for (let n = 0; n < stage * 2; n++) {
      let cx = x0 + w * (0.3 + rnd() * 0.4), cy = y0 + h * (0.35 + rnd() * 0.5);
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
        cx += rnd() < 0.5 ? -1 : 1; cy += rnd() < 0.7 ? 1 : 0;
      }
    }
  }
  /** Flying snowballs, splats on hit players and puffs: drawn above the sorted layer. */
  drawTop(ctx: CanvasRenderingContext2D, time: number, avatars: Avatar[]) {
    for (const f of this.flying) {
      const p = Math.min(1, (time - f.t0) / f.dur);
      const gx = f.sx + (f.tx - f.sx) * p, gy = f.sy + (f.ty - f.sy) * p;
      const hgt = 12 + Math.sin(p * Math.PI) * Math.min(18, f.dur * 30);
      ctx.fillStyle = 'rgba(30,24,60,0.25)';
      ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 3, 1);
      ctx.fillStyle = '#24161f';
      ctx.fillRect(Math.round(gx) - 2, Math.round(gy - hgt) - 1, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(gx) - 1, Math.round(gy - hgt), 2, 2);
    }
    for (const a of avatars) {
      const until = this.hitUntil.get(a.id);
      if (!until || time > until) continue;
      ctx.fillStyle = '#ffffff';
      for (const [dx, dy] of [[-4, -16], [3, -20], [1, -12], [-2, -22], [5, -14]]) ctx.fillRect(Math.round(a.x + dx), Math.round(a.y + dy), 2, 2);
    }
    for (const p of this.puffs) {
      const k = (time - p.t0) / 0.6;
      const n = p.big ? 14 : 7, spread = (p.big ? 16 : 8) * k;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ctx.fillRect(Math.round(p.x + Math.cos(a) * spread), Math.round(p.y + Math.sin(a) * spread * 0.6), p.big ? 3 : 2, p.big ? 3 : 2);
      }
      ctx.globalAlpha = 1;
    }
  }
}
