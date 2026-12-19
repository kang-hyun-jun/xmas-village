// Snow play in the town: roll snow with Space, a 10 s roll becomes a snowman, a shorter roll
// becomes one snowball. A short Space tap throws a snowball the way you face (or click to aim);
// with no snowball, Space taps next to a snowman break it (10 hits).
// Online, snowmen live on the server (docs/api.md "눈 놀이"); offline everything stays local.
import type { Avatar } from './engine';
import type { MapDef } from './maps';
import { prop, T } from './art';

export const SNOW = {
  snowmanAfter: 10,   // s of rolling → snowman
  minBall: 1,         // s of rolling needed for a snowball (always just one per roll)
  maxBalls: 5,
  hitsToBreak: 10,
  meltAfter: 600,     // s → snowman melts
  meltShrink: 60,     // last s spent shrinking
  slowFor: 1.5,       // s at half speed after being hit
  throwRange: 160,    // px
  tap: 0.25,          // s: Space released faster than this is a tap (throw), not a roll
  tapRange: 128,      // px a tap throw flies with nobody to aim at
  aimCone: 0.7,       // rad (~40°) around the facing direction where a tap auto-aims at a player
  throwSpeed: 240,    // px/s
  nearSnowman: 28,    // px
};

export interface Snowman { id: string; x: number; y: number; born: number; hits: number }
interface Flying { sx: number; sy: number; tx: number; ty: number; t0: number; dur: number; by: string }
interface Puff { x: number; y: number; t0: number; big: boolean }

/** Server hooks. When `online()` is true the server owns snowmen (make/hit wait for its events). */
export interface SnowNet {
  online?(): boolean;
  rolling?(size: number): void;
  snowmanMade?(x: number, y: number): void;
  snowmanHit?(id: string): void;
  thrown?(x: number, y: number, tx: number, ty: number): void;
  hit?(target: string): void;
}

/** Snow events from the server, already converted (ids as strings, times in ms of server clock). */
export type SnowEvent =
  | { type: 'rolling'; id: string; size: number }
  | { type: 'added'; by: string; snowman: { id: string; x: number; y: number; hits: number; age: number } }
  | { type: 'state'; id: string; hits: number }
  | { type: 'removed'; id: string; reason: 'broken' | 'melted' }
  | { type: 'thrown'; id: string; x: number; y: number; tx: number; ty: number }
  | { type: 'hit'; target: string; by: string };

export interface SnowHud { balls: number; roll: number; snowmanHits: number | null }

export class SnowPlay {
  snowmen: Snowman[] = [];
  private flying: Flying[] = [];
  private puffs: Puff[] = [];
  balls = 0;
  roll = 0;
  private needRelease = false;
  private downAt = -1;     // performance time (s) of the current Space press
  private usedPress = false; // this press already hit a snowman
  private slowUntil = 0;
  private hitUntil = new Map<string, number>(); // avatar id → splat visible until
  private rollingOf = new Map<string, number>(); // other players' ball sizes (s rolled)
  private lastHud = '';
  private meId = '';

  constructor(private onHud: (h: SnowHud) => void, private toast: (t: string) => void, public net: SnowNet = {}) {}

  private active(map: MapDef) { return map.id === 'town'; }
  private get online() { return !!this.net.online?.(); }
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

  /** Space pressed (not repeat). With no snowball, next to a snowman it is a hit right away. */
  spaceDown(map: MapDef, me: Avatar) {
    this.downAt = performance.now() / 1000;
    this.usedPress = false;
    if (!this.active(map) || this.roll > 0 || this.balls > 0) return false; // with snowballs a tap throws
    const s = this.nearest(me);
    if (!s) return false;
    this.usedPress = true;
    if (this.online) {
      // the server counts hits; show this one right away but leave the break to its event
      s.hits = Math.min(SNOW.hitsToBreak - 1, s.hits + 1);
      this.net.snowmanHit?.(s.id);
    } else this.hitSnowman(s.id);
    this.needRelease = true; // a tap at a snowman is not the start of a roll
    return true;
  }
  /** Offline: a snowman got hit. */
  private hitSnowman(id: string, time = 0) {
    const s = this.snowmen.find((v) => v.id === id);
    if (!s) return;
    s.hits++;
    if (s.hits >= SNOW.hitsToBreak) {
      this.snowmen = this.snowmen.filter((v) => v !== s);
      this.puffs.push({ x: s.x, y: s.y - 10, t0: time || this.now, big: true });
      this.toast('💥 눈사람이 부서졌어요');
    }
  }
  /** Space released: a tap throws; a longer roll (shorter than a snowman) becomes one snowball. */
  spaceUp(map: MapDef, me: Avatar, others: Iterable<Avatar>, time: number) {
    this.needRelease = false;
    const held = this.downAt < 0 ? Infinity : performance.now() / 1000 - this.downAt;
    this.downAt = -1;
    if (held < SNOW.tap && !this.usedPress && this.active(map)) {
      if (this.roll > 0) { this.roll = 0; this.net.rolling?.(0); }
      this.throwForward(map, me, others, time);
      return;
    }
    if (this.roll <= 0) return;
    if (this.roll < SNOW.minBall) this.toast('❄ 조금 더 굴려야 눈덩이가 생겨요 (1초 이상)');
    else if (this.balls >= SNOW.maxBalls) this.toast(`❄ 눈덩이가 가득 찼어요 (${SNOW.maxBalls}/${SNOW.maxBalls})`);
    else {
      this.balls++;
      this.toast(`❄ 눈덩이 +1 (${this.balls}/${SNOW.maxBalls}) · Space 톡/클릭으로 던지기`);
    }
    this.roll = 0;
    this.net.rolling?.(0);
  }

  private now = 0;
  update(dt: number, time: number, map: MapDef, me: Avatar, spaceHeld: boolean, others: Iterable<Avatar>) {
    this.now = time;
    this.meId = me.id;
    if (!this.active(map)) {
      if (this.roll > 0) { this.roll = 0; this.net.rolling?.(0); }
      this.flying = [];
      this.rollingOf.clear();
    } else {
      // rolling grows only while moving on snow with Space held
      if (spaceHeld && !this.needRelease && !me.sit && me.moving && this.onSnow(map, me.x, me.y)) {
        const prev = this.roll;
        this.roll += dt;
        if (Math.floor(prev * 2) !== Math.floor(this.roll * 2)) this.net.rolling?.(this.roll);
        if (this.roll >= SNOW.snowmanAfter) {
          const b = this.ballPos(me, this.ballR());
          const x = Math.round(b.x), y = Math.round(b.y + this.ballR() - 1);
          if (this.online) this.net.snowmanMade?.(x, y); // appears with the server's snowman_added
          else {
            this.snowmen.push({ id: `${me.id}-${Math.round(time * 1000)}`, x, y, born: time, hits: 0 });
            this.toast('⛄ 눈사람을 만들었어요!');
          }
          this.roll = 0;
          this.needRelease = true;
          this.net.rolling?.(0);
        }
      }
      // thrown snowballs
      const list = [...others, me];
      this.flying = this.flying.filter((f) => {
        const p = Math.min(1, (time - f.t0) / f.dur);
        const gx = f.sx + (f.tx - f.sx) * p, gy = f.sy + (f.ty - f.sy) * p;
        for (const a of list) {
          if (a.id === f.by) continue;
          if (Math.hypot(a.x - gx, a.y - 10 - (gy - 12)) < 9) {
            this.puffs.push({ x: a.x, y: a.y - 12, t0: time, big: false });
            // only the thrower decides hits; everyone (us too) hears it back as player_hit
            if (f.by === me.id) {
              if (this.online) this.net.hit?.(a.id);
              else this.hitUntil.set(a.id, time + SNOW.slowFor);
            }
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

    const near = this.active(map) && this.roll === 0 && this.balls === 0 ? this.nearest(me) : null;
    const hud: SnowHud = { balls: this.balls, roll: Math.round(this.roll * 10) / 10, snowmanHits: near ? near.hits : null };
    const key = JSON.stringify(hud);
    if (key !== this.lastHud) { this.lastHud = key; this.onHud(hud); }
  }

  /** Space tap: throw the way we face, bending toward the nearest player in front. */
  throwForward(map: MapDef, me: Avatar, others: Iterable<Avatar>, time: number) {
    if (me.sit) return false;
    const [dx, dy] = me.dir === 'left' ? [-1, 0] : me.dir === 'right' ? [1, 0] : me.dir === 'up' ? [0, -1] : [0, 1];
    const face = Math.atan2(dy, dx);
    let best: Avatar | null = null, bd: number = SNOW.throwRange;
    for (const a of others) {
      if (a.id === me.id) continue;
      const d = Math.hypot(a.x - me.x, a.y - me.y);
      if (d < 6 || d > bd) continue;
      let off = Math.abs(Math.atan2(a.y - me.y, a.x - me.x) - face);
      if (off > Math.PI) off = Math.PI * 2 - off;
      if (off <= SNOW.aimCone) { bd = d; best = a; }
    }
    // throwAt aims at a body point 12 px above the feet
    if (best) return this.throwAt(map, me, best.x, best.y - 12, time, true);
    return this.throwAt(map, me, me.x + dx * SNOW.tapRange, me.y + dy * SNOW.tapRange - 12, time, true);
  }
  /** Throw a stored snowball toward a world point. */
  throwAt(map: MapDef, me: Avatar, wx: number, wy: number, time: number, keepDir = false) {
    if (!this.active(map) || me.sit) return false;
    if (this.balls <= 0) { this.toast('❄ 눈덩이가 없어요 · Space를 누른 채 눈밭을 1초 넘게 걸어 만들어요'); return false; }
    const sx = me.x, sy = me.y;
    let tx = wx, ty = wy + 12; // aim at the clicked spot as if it were a body (ground = +12)
    const d = Math.hypot(tx - sx, ty - sy);
    if (d > SNOW.throwRange) { tx = sx + ((tx - sx) / d) * SNOW.throwRange; ty = sy + ((ty - sy) / d) * SNOW.throwRange; }
    const dist = Math.max(8, Math.hypot(tx - sx, ty - sy));
    this.flying.push({ sx, sy, tx, ty, t0: time, dur: dist / SNOW.throwSpeed, by: me.id });
    this.balls--;
    this.net.thrown?.(Math.round(sx), Math.round(sy), Math.round(tx), Math.round(ty));
    if (keepDir) { /* tap throw: keep facing */ } else if (Math.abs(tx - sx) > Math.abs(ty - sy)) me.dir = tx < sx ? 'left' : 'right';
    else me.dir = ty < sy ? 'up' : 'down';
    return true;
  }
  /** Event from the server. */
  onServer(e: SnowEvent) {
    const time = this.now;
    switch (e.type) {
      case 'rolling':
        if (e.size > 0) this.rollingOf.set(e.id, e.size); else this.rollingOf.delete(e.id);
        break;
      case 'added': {
        const s = e.snowman;
        if (this.snowmen.some((v) => v.id === s.id)) break;
        this.snowmen.push({ id: s.id, x: s.x, y: s.y, hits: s.hits, born: time - s.age / 1000 });
        if (e.by === this.meId) this.toast('⛄ 눈사람을 만들었어요!');
        break;
      }
      case 'state': {
        const s = this.snowmen.find((v) => v.id === e.id);
        if (s) s.hits = e.hits;
        break;
      }
      case 'removed': {
        const s = this.snowmen.find((v) => v.id === e.id);
        if (!s) break;
        this.snowmen = this.snowmen.filter((v) => v !== s);
        if (e.reason === 'broken') this.puffs.push({ x: s.x, y: s.y - 10, t0: time, big: true });
        break;
      }
      case 'thrown': {
        const dist = Math.max(8, Math.hypot(e.tx - e.x, e.ty - e.y));
        this.flying.push({ sx: e.x, sy: e.y, tx: e.tx, ty: e.ty, t0: time, dur: dist / SNOW.throwSpeed, by: e.id });
        break;
      }
      case 'hit':
        this.hitUntil.set(e.target, time + SNOW.slowFor);
        if (e.target === this.meId) {
          this.slowUntil = time + SNOW.slowFor;
          this.toast('☃ 눈덩이에 맞았어요! 잠깐 느려져요');
        }
        break;
    }
  }
  /** Whole snowman list of the town room (zone_state). `age` in ms. */
  setSnowmen(list: { id: string; x: number; y: number; hits: number; age: number }[]) {
    this.snowmen = list.map((s) => ({ id: s.id, x: s.x, y: s.y, hits: s.hits, born: this.now - s.age / 1000 }));
  }

  // ---------- drawing ----------
  ballR(roll = this.roll) { return 2 + roll * 0.55; }
  ballPos(me: Avatar, r: number) {
    switch (me.dir) {
      case 'left': return { x: me.x - 7 - r, y: me.y - r };
      case 'right': return { x: me.x + 7 + r, y: me.y - r };
      case 'up': return { x: me.x, y: me.y - 5 - r };
      default: return { x: me.x, y: me.y + 2 + r };
    }
  }
  /** Y-sorted drawables: snowmen and the ball being rolled. */
  sortables(ctx: CanvasRenderingContext2D, map: MapDef, me: Avatar, time: number, others: Map<string, Avatar>): { y: number; draw: () => void }[] {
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
    const balls: [Avatar, number][] = this.roll >= SNOW.tap ? [[me, this.roll]] : [];
    for (const [id, size] of this.rollingOf) {
      const a = others.get(id);
      if (a) balls.push([a, size]);
    }
    for (const [a, size] of balls) {
      const r = this.ballR(size), b = this.ballPos(a, r);
      const spin = a === me ? this.roll : size + time; // others: keep it turning between updates
      out.push({ y: b.y + r, draw: () => this.drawBall(ctx, b.x, b.y, r, spin) });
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
