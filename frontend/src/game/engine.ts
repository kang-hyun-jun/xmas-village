import type { Dir, Emote, MapId, Ornament, PlayerState, SeatInfo, TablesState, Trick } from '../../shared/types';
import { CLOSE_COLORS, EMOTES, closeness } from '../../shared/types';
import { prop, tileSprite, T, type Light, type PropDef } from './art';
import { SnowPlay, type SnowHud } from './snowplay';
import { birdSprite, emoteSprite, hasSkateArt, ornamentSprite, skateSprite, trickFrame, CHAR_W, CHAR_H, SKATE_ART, SKATE_OFF, type SkatePose } from './characters';
import { MAPS, TALK_HOUSE, sceneImage, tileSolid, type Interact, type MapDef, type PropInst } from './maps';

export interface Avatar extends PlayerState {
  tx: number;
  ty: number;
  anim: number;
  bubble?: { text: string; until: number };
  emote?: { e: Emote; until: number };
  trick?: { t: Trick; start: number };
}

/** Trick length (s), key and label. */
export const TRICK_INFO: Record<Trick, { dur: number; key: string; code: string; label: string }> = {
  jump: { dur: 0.75, key: 'Space', code: 'Space', label: '점프' },
  spin: { dur: 0.8, key: 'Z', code: 'KeyZ', label: '빙글 회전' },
  airplane: { dur: 1.2, key: 'X', code: 'KeyX', label: '비행기' },
  stretch: { dur: 0.9, key: 'C', code: 'KeyC', label: '기지개' },
  swan: { dur: 1.2, key: 'V', code: 'KeyV', label: '백조' },
};
const TRICK_BY_CODE = new Map(Object.entries(TRICK_INFO).map(([t, i]) => [i.code, t as Trick]));
const SKATE = { accel: 300, max: 125, boost: 170, drag: 0.6, coast: 1.1 };

export interface GameEvents {
  onMapChange(map: MapDef): void;
  onHint(label: string | null): void;
  onInteract(kind: 'tree' | 'dj' | 'rink' | 'house'): void;
  onHover(info: { sx: number; sy: number; o: Ornament } | null): void;
  onToast(text: string): void;
  /** player pressed E at a cafe table: ask the server for a seat (preferred index) */
  onTableSit(table: number, seat: number): void;
  onTableLeave(): void;
  /** snowball count / rolling time / hits on the snowman next to the player (town snow play) */
  onSnow?(h: SnowHud): void;
  /** clicked on another player: show their profile */
  onPlayerClick?(id: string): void;
}
export interface NetLike {
  move(s: Pick<PlayerState, 'x' | 'y' | 'dir' | 'moving' | 'sit'>): void;
  changeMap(map: MapId, x: number, y: number): void;
  emote(e: Emote): void;
  trick(t: Trick): void;
}

interface Placed { inst: PropInst; def: PropDef; solid?: [number, number, number, number] }
const SPEED = 74;
export const CHANNEL_COLORS = ['#ffffff', '#ff6b6b', '#8db8f0', '#ffd866'];

export function treeStage(n: number) {
  return n < 5 ? 0 : n < 15 ? 1 : 2;
}

export class Game {
  ctx: CanvasRenderingContext2D;
  map!: MapDef;
  me!: Avatar;
  others = new Map<string, Avatar>();
  /** cafe table the local player sits at */
  table: number | null = null;
  tables: TablesState = {};
  tree: Ornament[] = [];
  inputBlocked = false;
  S = 3;
  private keys = new Set<string>();
  private placed: Placed[] = [];
  private light = document.createElement('canvas');
  private snow: { x: number; y: number; s: number; v: number; ph: number }[] = [];
  private prints: { x: number; y: number; t: number; ice?: boolean }[] = [];
  private vel = { x: 0, y: 0 };
  private lastPrint = { x: 0, y: 0 };
  private cam = { x: 0, y: 0 };
  private time = 0;
  private raf = 0;
  private last = 0;
  private sendT = 0;
  private lastSent = '';
  private fade = { a: 1, dir: -1 as -1 | 0 | 1, pending: null as null | { to: MapId; x: number; y: number; dir: Dir } };
  private hint: Interact | null = null;
  private hintLabel: string | null = null;
  private mouse = { x: -1, y: -1 };
  private hoverId: string | null = null;
  snowplay: SnowPlay;

  constructor(public canvas: HTMLCanvasElement, private ev: GameEvents, private net: NetLike) {
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < 160; i++)
      this.snow.push({ x: Math.random() * 2000, y: Math.random() * 1200, s: Math.random() < 0.3 ? 2 : 1, v: 20 + Math.random() * 40, ph: Math.random() * 6 });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('mousemove', this.onMouse);
    canvas.addEventListener('mouseleave', this.onMouseLeave);
    canvas.addEventListener('mousedown', this.onMouseDown);
    this.snowplay = new SnowPlay((h) => this.ev.onSnow?.(h), (t) => this.ev.onToast(t));
    this.resize();
  }

  start(self: PlayerState) {
    this.me = { ...self, tx: self.x, ty: self.y, anim: 0 };
    this.loadMap(self.map);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('mousemove', this.onMouse);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
  }

  // ---------- external updates ----------
  setOthers(list: PlayerState[]) {
    this.others.clear();
    for (const p of list) this.upsertOther(p);
  }
  upsertOther(p: PlayerState) {
    if (p.id === this.me?.id) return;
    const prev = this.others.get(p.id);
    this.others.set(p.id, { ...prev, ...p, tx: p.x, ty: p.y, anim: prev?.anim ?? 0, x: prev?.x ?? p.x, y: prev?.y ?? p.y });
  }
  moveOther(d: Partial<PlayerState> & { id: string }) {
    const o = this.others.get(d.id);
    if (!o) return;
    if (d.x !== undefined) o.tx = d.x;
    if (d.y !== undefined) o.ty = d.y;
    if (d.dir) o.dir = d.dir;
    if (d.moving !== undefined) o.moving = d.moving;
    if (d.sit !== undefined) o.sit = d.sit;
    if (d.channel !== undefined) o.channel = d.channel;
  }
  removeOther(id: string) {
    this.others.delete(id);
  }
  say(id: string, text: string) {
    const a = id === this.me?.id ? this.me : this.others.get(id);
    if (a) a.bubble = { text, until: this.time + 4 + text.length * 0.06 };
  }
  showEmote(id: string, e: Emote) {
    const a = id === this.me?.id ? this.me : this.others.get(id);
    if (a) a.emote = { e, until: this.time + 2.6 };
  }
  doEmote(e: Emote) {
    this.showEmote(this.me.id, e);
    this.net.emote(e);
  }
  showTrick(id: string, t: Trick) {
    const a = id === this.me?.id ? this.me : this.others.get(id);
    if (a) a.trick = { t, start: this.time };
  }
  /** Is this avatar standing on rink ice (skating mode)? */
  onIce(a: { x: number; y: number }) {
    if (this.map?.id !== 'rink') return false;
    const tx = Math.floor(a.x / T), ty = Math.floor((a.y - 2) / T);
    return this.map.tiles[ty]?.[tx] === 'rinkice';
  }
  private trickActive(a: Avatar) {
    return !!a.trick && this.time - a.trick.start < TRICK_INFO[a.trick.t].dur;
  }
  doTrick(t: Trick) {
    const me = this.me;
    if (!this.onIce(me) || me.sit) { this.ev.onToast('⛸ 얼음 위에서만 기술을 쓸 수 있어요'); return; }
    if (this.trickActive(me)) return;
    this.showTrick(me.id, t);
    this.net.trick(t);
  }
  setChannel(ch: number) {
    this.me.channel = ch;
  }
  setTree(list: Ornament[]) {
    const before = treeStage(this.tree.length);
    this.tree = list;
    if (this.map && treeStage(list.length) !== before) this.buildPlaced();
  }

  setTables(t: TablesState) {
    this.tables = t;
  }
  setTableSeats(table: number, seats: SeatInfo[]) {
    this.tables = { ...this.tables, [table]: seats };
  }
  /** Server confirmed a seat: snap onto it. */
  sitAt(table: number, seatIdx: number) {
    const it = this.map.interacts.find((i) => i.kind === 'table' && i.table === table);
    const s = it?.seats?.[seatIdx];
    if (!s) return;
    const me = this.me;
    me.sit = true; me.moving = false;
    me.x = s.x; me.y = s.y; me.dir = s.dir;
    this.table = table;
  }
  stand() {
    const me = this.me;
    if (!me.sit) return;
    const wasTable = this.table;
    me.sit = false;
    this.table = null;
    this.unstick();
    if (wasTable) this.ev.onTableLeave();
  }
  /** Move the player to the nearest free spot (after standing up from a seat). */
  private unstick() {
    const me = this.me;
    if (!this.blocked(me.x, me.y)) return;
    for (let r = 4; r <= 48; r += 4)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + Math.PI / 2;
        const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r;
        if (!this.blocked(x, y)) { me.x = x; me.y = y; return; }
      }
  }

  // ---------- map ----------
  private loadMap(id: MapId) {
    this.map = MAPS[id];
    this.me.map = id;
    this.prints = [];
    this.buildPlaced();
    this.ev.onMapChange(this.map);
    this.snapCamera();
  }
  private buildPlaced() {
    const stage = treeStage(this.tree.length);
    this.placed = this.map.props.map((inst) => {
      const kind = inst.kind === 'bigTree' ? 'bigTree' + stage : inst.kind;
      const def = prop(kind);
      const s = def.solid;
      return { inst, def, solid: s && s[2] > 0 ? [inst.x + s[0], inst.y + s[1], s[2], s[3]] : undefined };
    });
  }
  /** Walk into our private talk house (only after a talk request was accepted). */
  enterHouse() {
    if (this.map.id !== 'house') this.goto('house', 112, 132, 'up');
  }
  /** my profile tags: other players' names turn green the closer their tags are */
  myTags: string[] = [];
  /** show an arrow that leads to the talk house */
  guideToHouse = false;

  private goto(to: MapId, x: number, y: number, dir: Dir) {
    if (this.fade.dir !== 0 || this.fade.pending) return;
    this.fade = { a: 0, dir: 1, pending: { to, x, y, dir } };
    this.me.moving = false;
  }

  // ---------- input ----------
  private onKey = (e: KeyboardEvent) => {
    const tgt = e.target as HTMLElement;
    if (this.inputBlocked || tgt?.tagName === 'INPUT' || tgt?.tagName === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    // E on any keyboard layout (Korean input gives 'ㄷ')
    if ((e.code === 'KeyE' || k === 'e' || k === 'ㄷ') && !e.repeat) this.interact();
    if (/^[1-6]$/.test(k) && !e.repeat) this.doEmote(EMOTES[Number(k) - 1]);
    if (k === ' ' && !e.repeat) this.snowplay.spaceDown(this.map, this.me);
    const trick = this.map?.id === 'rink' ? TRICK_BY_CODE.get(e.code) : undefined;
    if (trick && !e.repeat) this.doTrick(trick);
    this.keys.add(k);
  };
  private onKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === ' ') this.snowplay.spaceUp(this.map, this.me, this.others.values(), this.time);
  };
  private onBlur = () => this.keys.clear();
  clearKeys() {
    this.keys.clear();
  }
  private onMouse = (e: MouseEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    this.canvas.style.cursor = this.avatarAt(e.clientX, e.clientY) ? 'pointer' : '';
  };
  /** Click on another player (body or name tag): open their profile. Snowballs are thrown with Space only. */
  private onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0 || this.inputBlocked || this.fade.dir !== 0) return;
    const best = this.avatarAt(e.clientX, e.clientY);
    if (best) this.ev.onPlayerClick?.(best.id);
  };
  /** the other player drawn under a screen point (body or name tag) */
  private avatarAt(cx: number, cy: number): Avatar | null {
    const r = this.canvas.getBoundingClientRect();
    const wx = (cx - r.left) / this.S + this.cam.x, wy = (cy - r.top) / this.S + this.cam.y;
    let best: Avatar | null = null, bestD = Infinity;
    for (const a of this.others.values()) {
      const top = a.y - CHAR_H - 12 - (a.sit ? 4 : 0) - this.liftOf(a);
      if (Math.abs(wx - a.x) > 12 || wy < top || wy > a.y + 4) continue;
      const d = Math.abs(wx - a.x) + Math.abs(wy - (a.y - CHAR_H / 2));
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }
  private onMouseLeave = () => {
    this.mouse = { x: -1, y: -1 };
  };
  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = w;
    this.canvas.height = h;
    this.light.width = w;
    this.light.height = h;
    this.S = Math.max(2, Math.min(4, Math.round(h / 290)));
    this.ctx.imageSmoothingEnabled = false;
  };

  private interact() {
    const h = this.hint;
    if (!h) return;
    const me = this.me;
    switch (h.kind) {
      case 'sit':
        if (me.sit) this.stand();
        else if (h.seat) { me.sit = true; me.x = h.seat.x; me.y = h.seat.y; me.dir = h.seat.dir; }
        break;
      case 'table': {
        if (this.table === h.table) { this.stand(); break; }
        if (me.sit) this.stand();
        // prefer the free seat closest to where the player is standing
        const occ = this.tables[h.table!] ?? [];
        let best = -1, bd = Infinity;
        h.seats!.forEach((s, i) => {
          if (occ[i]) return;
          const d = Math.hypot(s.x - me.x, s.y - me.y);
          if (d < bd) { bd = d; best = i; }
        });
        if (best < 0) this.ev.onToast('자리가 꽉 찼어요 (4/4)');
        else this.ev.onTableSit(h.table!, best);
        break;
      }
      case 'fire':
        this.doEmote('heart');
        this.ev.onToast('🔥 따뜻한 불 앞에서 몸을 녹였어요');
        break;
      case 'coffee':
        this.doEmote('steam');
        this.ev.onToast(h.text ?? '☕ 따뜻한 바닐라 라떼를 받았어요');
        break;
      case 'sign':
        this.ev.onToast(h.text ?? '');
        break;
      case 'tree':
      case 'dj':
      case 'rink':
      case 'house':
        this.ev.onInteract(h.kind);
        break;
    }
  }

  // ---------- collision ----------
  private blocked(x: number, y: number) {
    const x0 = x - 5, x1 = x + 5, y0 = y - 4, y1 = y;
    const W = this.map.w * T, H = this.map.h * T;
    if (x0 < 0 || y0 < 0 || x1 >= W || y1 >= H) return true;
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]])
      if (tileSolid(this.map, Math.floor(cx / T), Math.floor(cy / T))) return true;
    for (const p of this.placed) {
      const s = p.solid;
      if (s && x1 > s[0] && x0 < s[0] + s[2] && y1 > s[1] && y0 < s[1] + s[3]) return true;
    }
    return false;
  }

  // ---------- loop ----------
  private loop = (now: number) => {
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const me = this.me;
    // fade transition
    if (this.fade.dir !== 0) {
      this.fade.a += this.fade.dir * dt * 3.5;
      if (this.fade.dir === 1 && this.fade.a >= 1) {
        const p = this.fade.pending!;
        this.fade.a = 1;
        me.x = p.x; me.y = p.y; me.dir = p.dir; me.sit = false;
        if (this.table) { this.table = null; this.ev.onTableLeave(); }
        this.others.clear();
        this.loadMap(p.to);
        this.net.changeMap(p.to, p.x, p.y);
        this.fade.pending = null;
        this.fade.dir = -1;
      } else if (this.fade.dir === -1 && this.fade.a <= 0) {
        this.fade.a = 0;
        this.fade.dir = 0;
      }
    }

    // movement
    let vx = 0, vy = 0;
    if (!this.inputBlocked && this.fade.dir === 0) {
      const k = this.keys;
      if (k.has('arrowleft') || k.has('a')) vx -= 1;
      if (k.has('arrowright') || k.has('d')) vx += 1;
      if (k.has('arrowup') || k.has('w')) vy -= 1;
      if (k.has('arrowdown') || k.has('s')) vy += 1;
    }
    if ((vx || vy) && me.sit) this.stand();
    if (this.onIce(me) && !me.sit) this.skate(vx, vy, dt);
    else if (vx || vy) {
      const len = Math.hypot(vx, vy);
      const sp = (SPEED * (this.keys.has('shift') ? 1.5 : 1) * this.snowplay.speed(this.time, this.keys.has(' ')) * dt) / len;
      if (Math.abs(vx) > Math.abs(vy) || (vx && !vy)) me.dir = vx < 0 ? 'left' : 'right';
      else me.dir = vy < 0 ? 'up' : 'down';
      const nx = me.x + vx * sp;
      if (!this.blocked(nx, me.y)) me.x = nx;
      const ny = me.y + vy * sp;
      if (!this.blocked(me.x, ny)) me.y = ny;
      me.moving = true;
      me.anim += dt;
      this.vel = { x: (vx / len) * SPEED, y: (vy / len) * SPEED }; // carry walking speed onto the ice
      if (this.map.outdoor && Math.hypot(me.x - this.lastPrint.x, me.y - this.lastPrint.y) > 7) {
        this.prints.push({ x: me.x, y: me.y, t: this.time });
        this.lastPrint = { x: me.x, y: me.y };
        if (this.prints.length > 120) this.prints.shift();
      }
    } else { me.moving = false; this.vel = { x: 0, y: 0 }; }
    if (me.trick && !this.trickActive(me)) me.trick = undefined;
    this.snowplay.update(dt, this.time, this.map, me, this.keys.has(' ') && !this.inputBlocked, this.others.values());

    // portals
    if (this.fade.dir === 0)
      for (const p of this.map.portals)
        if (me.x >= p.x && me.x <= p.x + p.w && me.y >= p.y && me.y <= p.y + p.h) this.goto(p.to, p.tx, p.ty, p.dir);

    // interaction hint
    let best: Interact | null = null, bd = Infinity;
    for (const it of this.map.interacts) {
      const d = Math.hypot(me.x - it.x, me.y - it.y);
      if (d < it.r && d < bd) { best = it; bd = d; }
    }
    this.hint = best;
    let label: string | null = null;
    if (best) {
      if (best.kind === 'sit') label = me.sit ? '일어나기' : best.label;
      else if (best.kind === 'table') {
        const n = (this.tables[best.table!] ?? []).filter(Boolean).length;
        label = this.table === best.table ? '일어나기' : `${best.label} (${n}/4)`;
      } else label = best.label;
    }
    if (label !== this.hintLabel) {
      this.hintLabel = label;
      this.ev.onHint(label);
    }

    // network
    this.sendT += dt;
    const sig = `${Math.round(me.x)},${Math.round(me.y)},${me.dir},${me.moving},${me.sit}`;
    if (this.sendT > 0.08 && sig !== this.lastSent) {
      this.sendT = 0;
      this.lastSent = sig;
      this.net.move({ x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, dir: me.dir, moving: me.moving, sit: me.sit });
    }

    // remote interpolation
    for (const o of this.others.values()) {
      const d = Math.hypot(o.tx - o.x, o.ty - o.y);
      if (d > 120) { o.x = o.tx; o.y = o.ty; }
      else { const f = Math.min(1, dt * 12); o.x += (o.tx - o.x) * f; o.y += (o.ty - o.y) * f; }
      if (o.moving || d > 1) o.anim += dt;
      if (o.trick && !this.trickActive(o)) o.trick = undefined;
    }

    // camera
    this.updateCamera(dt);
  }

  /** Ice movement: accelerate toward input, glide with little friction, bounce off the boards. */
  private skate(ix: number, iy: number, dt: number) {
    const me = this.me, v = this.vel;
    const trick = this.trickActive(me) ? me.trick!.t : null;
    if (ix || iy) {
      const len = Math.hypot(ix, iy);
      const a = SKATE.accel * (trick ? 0.35 : 1) * dt;
      v.x += (ix / len) * a; v.y += (iy / len) * a;
      if (!trick) {
        if (Math.abs(ix) > Math.abs(iy) || (ix && !iy)) me.dir = ix < 0 ? 'left' : 'right';
        else me.dir = iy < 0 ? 'up' : 'down';
      }
    }
    const drag = trick === 'airplane' || trick === 'swan' ? 0.25 : ix || iy ? SKATE.drag : SKATE.coast;
    const k = Math.exp(-drag * dt);
    v.x *= k; v.y *= k;
    const max = this.keys.has('shift') ? SKATE.boost : SKATE.max;
    const sp = Math.hypot(v.x, v.y);
    if (sp > max) { v.x *= max / sp; v.y *= max / sp; }
    const nx = me.x + v.x * dt;
    if (this.blocked(nx, me.y)) v.x *= -0.45; else me.x = nx;
    const ny = me.y + v.y * dt;
    if (this.blocked(me.x, ny)) v.y *= -0.45; else me.y = ny;
    const speed = Math.hypot(v.x, v.y);
    if (speed < 3 && !ix && !iy) { v.x = 0; v.y = 0; }
    me.moving = speed > 8;
    me.anim += dt;
    if (speed > 30 && Math.hypot(me.x - this.lastPrint.x, me.y - this.lastPrint.y) > 6) {
      this.prints.push({ x: me.x, y: me.y, t: this.time, ice: true });
      this.lastPrint = { x: me.x, y: me.y };
      if (this.prints.length > 160) this.prints.shift();
    }
  }

  private viewW() { return this.canvas.width / this.S; }
  private viewH() { return this.canvas.height / this.S; }
  private camTarget() {
    const W = this.map.w * T, H = this.map.h * T;
    const vw = this.viewW(), vh = this.viewH();
    const x = W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, this.me.x - vw / 2));
    const y = H <= vh ? (H - vh) / 2 : Math.max(0, Math.min(H - vh, this.me.y - 12 - vh / 2));
    return { x, y };
  }
  private snapCamera() { this.cam = this.camTarget(); }
  private updateCamera(dt: number) {
    const t = this.camTarget();
    const f = Math.min(1, dt * 8);
    this.cam.x += (t.x - this.cam.x) * f;
    this.cam.y += (t.y - this.cam.y) * f;
  }

  // ---------- render ----------
  private render() {
    const { ctx, S } = this;
    const cw = this.canvas.width, ch = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.map.outdoor ? '#2a2448' : '#1a1210';
    ctx.fillRect(0, 0, cw, ch);
    const ox = Math.round(-this.cam.x * S), oy = Math.round(-this.cam.y * S);
    ctx.setTransform(S, 0, 0, S, ox, oy);
    const m = this.map;

    // Only the rink uses the supplied full-scene illustration; other maps remain tile-rendered.
    const background = sceneImage(m.background);
    if (background) {
      ctx.drawImage(background, 0, 0, m.w * T, m.h * T);
    } else {
      const tx0 = Math.max(0, Math.floor(this.cam.x / T)), ty0 = Math.max(0, Math.floor(this.cam.y / T));
      const tx1 = Math.min(m.w - 1, Math.ceil((this.cam.x + this.viewW()) / T)), ty1 = Math.min(m.h - 1, Math.ceil((this.cam.y + this.viewH()) / T));
      for (let y = ty0; y <= ty1; y++)
        for (let x = tx0; x <= tx1; x++) ctx.drawImage(tileSprite(m.tiles[y][x], (x * 7 + y * 13) ^ (x * y)), x * T, y * T);
    }
    if (m.dance) {
      const cols = ['#ff5fd2', '#5ff4ff', '#ffd866', '#8a5cff', '#7dff8a'];
      for (let y = m.dance.y; y < m.dance.y + m.dance.h; y++)
        for (let x = m.dance.x; x < m.dance.x + m.dance.w; x++) {
          const k = Math.floor(this.time * 2 + x * 0.7 + y * 1.3) % cols.length;
          ctx.globalAlpha = 0.35 + 0.25 * Math.sin(this.time * 4 + x + y);
          ctx.fillStyle = cols[k];
          ctx.fillRect(x * T + 1, y * T + 1, T - 2, T - 2);
        }
      ctx.globalAlpha = 1;
    }
    // footprints
    for (const p of this.prints) {
      const age = this.time - p.t;
      if (age > 12) continue;
      if (p.ice) {
        ctx.globalAlpha = 0.7 * (1 - age / 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y), 4, 1);
        continue;
      }
      ctx.globalAlpha = 0.35 * (1 - age / 12);
      ctx.fillStyle = '#8f9dba';
      ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 1, 2, 1);
      ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) - 2, 2, 1);
    }
    ctx.globalAlpha = 1;

    // ground shadows under props
    ctx.fillStyle = 'rgba(30,24,60,0.22)';
    for (const p of this.placed) {
      if (background) break;
      const sh = p.def.shadow;
      if (!sh) continue;
      ctx.beginPath();
      ctx.ellipse(p.inst.x + p.def.w / 2, p.inst.y + p.def.h - 2, sh, Math.max(2, sh * 0.28), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // floor props
    const frameOf = (d: PropDef) => d.frames[d.fps ? Math.floor(this.time * d.fps) % d.frames.length : 0];
    if (!background) for (const p of this.placed) if (p.def.layer === 'floor') ctx.drawImage(frameOf(p.def), p.inst.x, p.inst.y, p.def.w, p.def.h);

    // y-sorted entities
    type D = { y: number; draw: () => void };
    const list: D[] = [];
    for (const p of this.placed) {
      if (background) break;
      if (p.def.layer === 'floor') continue;
      list.push({
        y: p.inst.y + (p.def.sortY ?? p.def.h),
        draw: () => {
          ctx.drawImage(frameOf(p.def), p.inst.x, p.inst.y, p.def.w, p.def.h);
          if (p.inst.id === 'bigTree') this.drawOrnaments(p.inst.x, p.inst.y, p.def);
        },
      });
    }
    const avatars = [this.me, ...this.others.values()];
    for (const a of avatars) list.push({ y: a.y + (a.sit ? 14 : 0), draw: () => this.drawAvatar(a) });
    list.push(...this.snowplay.sortables(ctx, m, this.me, this.time, this.others));
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();
    if (m.id === 'town') this.snowplay.drawTop(ctx, this.time, avatars);

    // lighting
    this.renderLighting(ox, oy);

    // snow
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (m.outdoor) {
      ctx.fillStyle = '#ffffff';
      for (const f of this.snow) {
        f.y += f.v * 0.016 * (f.s === 2 ? 1.4 : 1);
        f.x += Math.sin(this.time + f.ph) * 0.3 - 0.15;
        const sx = ((f.x - this.cam.x * S * (f.s === 2 ? 0.6 : 0.3)) % cw + cw) % cw;
        const sy = ((f.y - this.cam.y * S * (f.s === 2 ? 0.6 : 0.3)) % ch + ch) % ch;
        ctx.globalAlpha = f.s === 2 ? 0.9 : 0.6;
        ctx.fillRect(Math.round(sx), Math.round(sy), f.s * (S - 1), f.s * (S - 1));
      }
      ctx.globalAlpha = 1;
    }

    // screen-space overlays
    if (!background) for (const l of m.labels) this.drawBanner(l.text, ox + l.x * S, oy + l.y * S);
    for (const a of avatars) this.drawAvatarOverlay(a, ox, oy);
    if (this.guideToHouse) this.drawHouseGuide(ox, oy);
    this.updateHover(ox, oy);

    if (this.fade.a > 0) {
      ctx.fillStyle = `rgba(8,8,18,${this.fade.a})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  private ornamentPos(o: Ornament, px: number, py: number, def: PropDef) {
    const top = py + def.h * 0.14, bottom = py + def.h * 0.86;
    const y = top + o.v * (bottom - top);
    const half = def.w * 0.38 * (0.2 + 0.75 * o.v);
    return { x: px + def.w / 2 + o.u * 2 * half, y };
  }
  private drawOrnaments(px: number, py: number, def: PropDef) {
    for (const o of this.tree) {
      const { x, y } = this.ornamentPos(o, px, py, def);
      const spr = ornamentSprite(o.type);
      const big = o.id === this.hoverId;
      const k = big ? 1.5 : 1;
      const w = spr.width * k, h = spr.height * k;
      this.ctx.drawImage(spr, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    }
  }
  private updateHover(ox: number, oy: number) {
    if (this.mouse.x < 0 || !this.placed.some((p) => p.inst.id === 'bigTree')) {
      if (this.hoverId) { this.hoverId = null; this.ev.onHover(null); }
      return;
    }
    const tree = this.placed.find((p) => p.inst.id === 'bigTree');
    if (!tree) return;
    const wx = (this.mouse.x - ox) / this.S, wy = (this.mouse.y - oy) / this.S;
    let best: Ornament | null = null, bd = 7;
    for (const o of this.tree) {
      const p = this.ornamentPos(o, tree.inst.x, tree.inst.y, tree.def);
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bd) { bd = d; best = o; }
    }
    const id = best?.id ?? null;
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.ev.onHover(best ? { sx: this.mouse.x, sy: this.mouse.y, o: best } : null);
    }
    this.canvas.style.cursor = best ? 'pointer' : 'default';
  }

  /** Skating pose, frame and jump height for an avatar on the ice. */
  private skatePose(a: Avatar, moving: boolean): { pose: SkatePose; frame: number; lift: number } {
    if (this.trickActive(a)) {
      const t = a.trick!.t, el = this.time - a.trick!.start, p = el / TRICK_INFO[t].dur;
      if (t === 'jump') {
        const air = p >= 0.15 && p < 0.85;
        return { pose: 'jump', frame: p < 0.15 ? 0 : air ? 1 : 2, lift: air ? Math.sin(((p - 0.15) / 0.7) * Math.PI) * 16 : 0 };
      }
      if (t === 'spin') return { pose: 'spin', frame: Math.floor(el / 0.09) % 4, lift: 0 };
      return { pose: t, frame: Math.floor(el / 0.3) % 2, lift: 0 };
    }
    if (moving) return { pose: 'glide', frame: Math.floor(a.anim * 2.5) % 2, lift: 0 };
    return { pose: 'idle', frame: 0, lift: 0 };
  }
  /** The jump is drawn with the earlier code-drawn skating set (and its lift), not the team's frames. */
  private codeJump(a: Avatar) {
    return this.trickActive(a) && a.trick!.t === 'jump';
  }
  private liftOf(a: Avatar) {
    // the team's frames already include their height; only the jump uses the code-drawn set with lift
    if (hasSkateArt(a.color) && !this.codeJump(a)) return 0;
    return this.onIce(a) && !a.sit && this.trickActive(a) && a.trick!.t === 'jump' ? this.skatePose(a, false).lift : 0;
  }

  private drawAvatar(a: Avatar) {
    const ctx = this.ctx;
    if (this.onIce(a) && !a.sit && hasSkateArt(a.color) && !this.codeJump(a)) {
      if (this.trickActive(a)) {
        const t = a.trick!.t;
        const spr = trickFrame(a.color, t, (this.time - a.trick!.start) / TRICK_INFO[t].dur, a.dir === 'left');
        // the frame carries its own ice shadow
        ctx.drawImage(spr, Math.round(a.x - SKATE_ART.w / 2), Math.round(a.y - SKATE_ART.foot));
        return;
      }
      // no idle/glide drawings yet: the standing sprite, without the walking bob
      const spr = birdSprite(a.color, a.acc, a.dir, 0);
      ctx.fillStyle = 'rgba(40,70,120,0.25)';
      ctx.beginPath();
      ctx.ellipse(Math.round(a.x), Math.round(a.y), 6, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, Math.round(a.x - spr.width / 2), Math.round(a.y - spr.height + 1));
      return;
    }
    if (this.onIce(a) && !a.sit) {
      const moving = a.moving || Math.hypot(a.tx - a.x, a.ty - a.y) > 1.5;
      const { pose, frame, lift } = this.skatePose(a, moving);
      ctx.fillStyle = 'rgba(40,70,120,0.25)';
      ctx.beginPath();
      ctx.ellipse(Math.round(a.x), Math.round(a.y), Math.max(3, 6 - lift / 4), 2, 0, 0, Math.PI * 2);
      ctx.fill();
      const spr = skateSprite(a.color, a.acc, pose, a.dir, frame);
      ctx.drawImage(spr, Math.round(a.x - CHAR_W / 2 - SKATE_OFF.x), Math.round(a.y - CHAR_H + 1 - SKATE_OFF.y - lift));
      return;
    }
    const moving = a.moving || Math.hypot(a.tx - a.x, a.ty - a.y) > 1.5;
    const frame = moving && !a.sit ? Math.floor(a.anim * 8) % 4 : 0;
    const spr = birdSprite(a.color, a.acc, a.dir, frame, a.sit);
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    // shadow
    ctx.fillStyle = 'rgba(20,16,40,0.28)';
    ctx.beginPath();
    ctx.ellipse(Math.round(a.x), Math.round(a.y) + (a.sit ? -2 : 0), 6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // sprites can differ in height (team sheet 24×32, drawn ones 24×30): feet always land on a.y
    const sx = Math.round(a.x - spr.width / 2), sy = Math.round(a.y - spr.height + 1 + bob + (a.sit ? -4 : 0));
    ctx.drawImage(spr, sx, sy);
  }
  /** Arrow next to me pointing at the talk house door (or the way out to town), plus a marker over the door. */
  private drawHouseGuide(ox: number, oy: number) {
    const m = this.map;
    if (m.id === 'house') return;
    let tx: number, ty: number;
    if (m.id === 'town') { tx = TALK_HOUSE.x; ty = TALK_HOUSE.y; }
    else {
      const p = m.portals.find((q) => q.to === 'town');
      if (!p) return;
      tx = p.x + p.w / 2; ty = p.y + p.h / 2;
    }
    const ctx = this.ctx, S = this.S, me = this.me;
    const bob = Math.sin(this.time * 5) * 3;
    // marker over the target
    const mx = ox + tx * S, my = oy + (ty - (m.id === 'town' ? 70 : 16)) * S + bob;
    ctx.font = '14px Galmuri11, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(16,12,28,0.9)';
    const tag = m.id === 'town' ? '💌 여기!' : '💌 마을로 나가요';
    ctx.strokeText(tag, mx, my);
    ctx.fillStyle = '#ff9ab0';
    ctx.fillText(tag, mx, my);
    // arrow around me
    const dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy);
    if (d < 36) return;
    const a = Math.atan2(dy, dx);
    const k = Math.max(1.5, S * 0.75);
    const cx = ox + me.x * S + Math.cos(a) * (30 + bob) * k * 1.4;
    const cy = oy + (me.y - 14) * S + Math.sin(a) * (30 + bob) * k * 1.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.closePath();
    ctx.fillStyle = '#ff6b8a';
    ctx.strokeStyle = '#2a1020';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  private drawAvatarOverlay(a: Avatar, ox: number, oy: number) {
    const ctx = this.ctx, S = this.S;
    const hx = ox + Math.round(a.x) * S;
    const hy = oy + Math.round(a.y - CHAR_H - 2 - (a.sit ? 4 : 0) - this.liftOf(a)) * S;
    // name
    ctx.font = '12px Galmuri11, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const isMe = a === this.me;
    const label = (this.map.id === 'dj' && a.channel ? '♪ ' : '') + a.name;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(16,12,28,0.85)';
    ctx.strokeText(label, hx, hy - 2);
    ctx.fillStyle = this.map.id === 'dj' && a.channel ? CHANNEL_COLORS[a.channel] : isMe ? '#ffe98a' : CLOSE_COLORS[closeness(this.myTags, a.tags).level];
    ctx.fillText(label, hx, hy - 2);
    let top = hy - 18;
    // trick name pops above the head
    if (a.trick && this.trickActive(a) && this.onIce(a)) {
      const p = (this.time - a.trick.start) / TRICK_INFO[a.trick.t].dur;
      ctx.font = '13px Galmuri11, "Malgun Gothic", sans-serif';
      ctx.globalAlpha = Math.min(1, (1 - p) * 4);
      const ty = top - 2 - p * 10;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(16,12,28,0.9)';
      ctx.strokeText(`✨ ${TRICK_INFO[a.trick.t].label}!`, hx, ty);
      ctx.fillStyle = '#9ee8ff';
      ctx.fillText(`✨ ${TRICK_INFO[a.trick.t].label}!`, hx, ty);
      ctx.globalAlpha = 1;
      ctx.font = '12px Galmuri11, "Malgun Gothic", sans-serif';
      top -= 18;
    }
    // emote
    if (a.emote && a.emote.until > this.time) {
      const spr = emoteSprite(a.emote.e);
      const s = S * 1.5;
      const b = Math.sin(this.time * 6) * 2;
      ctx.drawImage(spr, Math.round(hx - (spr.width * s) / 2), Math.round(top - spr.height * s + b), spr.width * s, spr.height * s);
      top -= spr.height * s + 2;
    }
    // bubble
    if (a.bubble && a.bubble.until > this.time) {
      const lines = wrap(ctx, a.bubble.text, 170);
      const lh = 15;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14;
      const h = lines.length * lh + 8;
      const bx = Math.round(hx - w / 2), by = Math.round(top - h - 4);
      ctx.fillStyle = '#fffdf6';
      ctx.strokeStyle = '#3a2418';
      ctx.lineWidth = 2;
      roundRect(ctx, bx, by, w, h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - 4, by + h); ctx.lineTo(hx, by + h + 5); ctx.lineTo(hx + 4, by + h);
      ctx.fill();
      ctx.fillStyle = '#2a1a24';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, hx, by + 5 + i * lh));
    }
  }
  private drawBanner(text: string, x: number, y: number) {
    const ctx = this.ctx;
    ctx.font = '13px Galmuri11, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 22;
    const h = 22;
    ctx.fillStyle = 'rgba(58,36,24,0.92)';
    ctx.strokeStyle = '#c98a4b';
    ctx.lineWidth = 2;
    roundRect(ctx, Math.round(x - w / 2), Math.round(y), w, h, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff1d6';
    ctx.fillText(text, Math.round(x), Math.round(y + h / 2 + 1));
  }

  private renderLighting(ox: number, oy: number) {
    const m = this.map;
    if (m.darkness <= 0) return;
    const S = this.S;
    const lc = this.light.getContext('2d')!;
    const cw = this.light.width, ch = this.light.height;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, cw, ch);
    lc.fillStyle = m.tint;
    lc.globalAlpha = m.darkness;
    lc.fillRect(0, 0, cw, ch);
    lc.globalAlpha = 1;
    const lights: Light[] = [];
    for (const p of this.placed)
      for (const l of p.def.lights ?? []) lights.push({ ...l, x: p.inst.x + l.x, y: p.inst.y + l.y });
    if (m.id === 'dj') {
      const cx = (m.dance!.x + m.dance!.w / 2) * T, cy = (m.dance!.y + m.dance!.h / 2) * T;
      lights.push({ x: cx + Math.cos(this.time * 1.3) * 50, y: cy + Math.sin(this.time * 1.7) * 26, r: 50, color: '#5ff4ff' });
      lights.push({ x: cx + Math.cos(this.time * 1.1 + 2) * 50, y: cy + Math.sin(this.time * 0.9 + 1) * 26, r: 50, color: '#ff5fd2' });
    }
    // a soft glow around the player outdoors
    if (m.outdoor) lights.push({ x: this.me.x, y: this.me.y - 8, r: 30, color: '#cfe2ff' });
    lc.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const r = l.r * S * (l.flicker ? 1 + Math.sin(this.time * 9 + l.x) * 0.04 : 1);
      const x = ox + l.x * S, y = oy + l.y * S;
      if (x < -r || y < -r || x > cw + r || y > ch + r) continue;
      const g = lc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.light, 0, 0);
    // warm additive tint
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const r = l.r * S * 0.8;
      const x = ox + l.x * S, y = oy + l.y * S;
      if (x < -r || y < -r || x > cw + r || y > ch + r) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(l.color, 0.28));
      g.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

function hexA(hex: string, a: number) {
  const s = hex.replace('#', '');
  return `rgba(${parseInt(s.slice(0, 2), 16)},${parseInt(s.slice(2, 4), 16)},${parseInt(s.slice(4, 6), 16)},${a})`;
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > max && line) { out.push(line); line = ''; }
    line += ch;
  }
  if (line) out.push(line);
  return out.slice(0, 4);
}
