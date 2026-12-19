// Connection to the Spring backend (docs/api.md): REST for entry and the tree, plain WebSocket for the rest.
// Backend messages are converted here into the client's own types, so the game and UI don't change.
import type {
  Accessory, CharColor, ChatMsg, Emote, MapId, Ornament, OrnamentType, PlayerState, SeatInfo,
  Profile, TableChatMsg, TableHosts, TableMode, TablesState, TableTopic, Trick, Welcome,
} from '../../shared/types';
import { API_URL, WS_URL } from '../config';
import type { SnowEvent } from './snowplay';

export interface NetHandlers {
  welcome(w: Welcome): void;
  /** room member list (whole list, me excluded); `tables` only in the cafe */
  mapState(s: { players: PlayerState[]; tables?: TablesState; hosts?: TableHosts; snowmen?: SnowmanInfo[] }): void;
  /** town snow play events */
  snow(e: SnowEvent): void;
  tableState(d: { table: number; seats: SeatInfo[]; host: string | null }): void;
  tableChat(m: TableChatMsg): void;
  tableTopic(t: TableTopic): void;
  move(d: Partial<PlayerState> & { id: string }): void;
  update(d: Partial<PlayerState> & { id: string }): void;
  emote(id: string, e: Emote): void;
  trick(id: string, t: Trick): void;
  chat(m: ChatMsg): void;
  treeAdded(o: Ornament): void;
  online(n: number): void;
  /** someone asked me for a 1:1 talk */
  talkRequest(r: { requestId: number; from: Profile; expiresAt: number }): void;
  talkDeclined(name: string): void;
  /** a talk request was accepted: both of us got a house */
  talkMatched(m: { house: number; partner: Profile }): void;
  /** reason 'finished': both had been in the house and one walked out */
  talkEnded(name: string, reason?: string): void;
  houseTopic(t: { tag: string; text: string; by: string }): void;
  status(connected: boolean): void;
  error(message: string): void;
}

export interface SnowmanInfo { id: string; x: number; y: number; hits: number; age: number }

/** Offset (ms) to add to Date.now() to get server time. Shared music clock uses this. */
export let serverOffset = 0;
export const serverNow = () => Date.now() + serverOffset;

/** Zones the backend knows. */
const SERVER_ZONES: MapId[] = ['lodge', 'town', 'cafe', 'dj', 'rink', 'house'];
export const SERVER_ACCESSORIES: Accessory[] = ['none', 'glasses', 'scarf'];
const SPAWN = { zone: 'lodge' as MapId, x: 128, y: 136 };

// ---- backend shapes ----
interface ApiOrnament { id: number; kind: OrnamentType; text: string; nickname: string; avatar: CharColor; u: number; v: number; createdAt: string }
interface ApiSeat { userId: number; nickname: string; avatar: CharColor }
interface ApiProfile { userId: number; nickname: string; avatar: CharColor; acc: Accessory; tags?: string[]; bio?: string; zone?: MapId | null }
const toProfile = (p: ApiProfile): Profile => ({ id: String(p.userId), name: p.nickname, color: p.avatar, acc: p.acc, tags: p.tags ?? [], bio: p.bio ?? '', map: p.zone ?? null });
interface ApiSnowman { id: number; x: number; y: number; hits: number; createdAt: number }
const toSnowman = (s: ApiSnowman): SnowmanInfo => ({ id: String(s.id), x: s.x, y: s.y, hits: s.hits, age: Math.max(0, serverNow() - s.createdAt) });
interface ApiUser { userId: number; nickname: string; avatar: CharColor; acc: Accessory; x: number; y: number; dir: PlayerState['dir']; moving: boolean; sit: boolean; channel: number; tags?: string[] }
type Msg = { type: string; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export class JoinError extends Error {
  /** true when the server answered (bad nickname etc.); false when it could not be reached */
  constructor(message: string, public fromServer: boolean) { super(message); }
}

const toOrnament = (o: ApiOrnament): Ornament => ({
  id: String(o.id), type: o.kind, message: o.text, name: o.nickname, u: o.u, v: o.v, ts: Date.parse(o.createdAt) || Date.now(),
});
const toSeat = (s: ApiSeat | null): SeatInfo => (s ? { id: String(s.userId), name: s.nickname, color: s.avatar } : null);
const toSeats = (seats: (ApiSeat | null)[]) => seats.map(toSeat);

async function readError(res: Response) {
  try { const j = await res.json(); return j.message || j.error || `오류 (${res.status})`; } catch { return `오류 (${res.status})`; }
}

/** Wake the (sleeping) backend early; result ignored. */
export function pingServer() {
  fetch(`${API_URL}/api/health`).catch(() => {});
}

export class Net {
  private ws: WebSocket | null = null;
  private token = '';
  private userId = '';
  private profile = { nickname: '', avatar: 'yellow' as CharColor, acc: 'none' as Accessory };
  private zone: MapId = SPAWN.zone;
  private pos = { x: SPAWN.x, y: SPAWN.y };
  private inZone = false;
  private djChannel = 0;
  private started = false;
  private closed = false;
  private retries = 0;
  private retryTimer = 0;
  private timeT0 = 0;
  private pending = new Map<string, (m: Msg) => void>();

  constructor(private h: NetHandlers) {
    window.addEventListener('beforeunload', this.onUnload);
    window.addEventListener('pagehide', this.onUnload);
  }

  get connected() { return this.ws?.readyState === WebSocket.OPEN; }

  /** POST /api/guests → GET /api/ornaments → WebSocket. Resolves once `welcome` arrives. */
  async join(nickname: string, avatar: CharColor, acc: Accessory, tags: string[] = [], bio = ''): Promise<void> {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/guests`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, avatar, acc: SERVER_ACCESSORIES.includes(acc) ? acc : 'none', tags, bio }),
      });
    } catch {
      throw new JoinError('서버에 연결할 수 없어요', false);
    }
    if (!res.ok) throw new JoinError(await readError(res), true);
    const g = await res.json() as { userId: number; token: string; nickname: string; avatar: CharColor; acc: Accessory };
    this.token = g.token;
    this.userId = String(g.userId);
    this.profile = { nickname: g.nickname, avatar: g.avatar, acc: g.acc };
    const tree = await this.fetchTree();
    await new Promise<void>((resolve, reject) => this.connect(tree, resolve, reject));
  }

  private async fetchTree(): Promise<Ornament[]> {
    try {
      const r = await fetch(`${API_URL}/api/ornaments`);
      return r.ok ? ((await r.json()) as ApiOrnament[]).map(toOrnament) : [];
    } catch { return []; }
  }

  private connect(tree?: Ornament[], resolve?: () => void, reject?: (e: Error) => void) {
    const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(this.token)}`);
    this.ws = ws;
    let welcomed = false;
    ws.onmessage = (ev) => {
      let m: Msg;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === 'welcome') {
        welcomed = true;
        this.retries = 0;
        serverOffset = m.serverTime - Date.now();
        this.h.status(true);
        this.h.online(m.online);
        this.profile.nickname = m.nickname ?? this.profile.nickname;
        if (!this.started) {
          this.started = true;
          this.h.welcome({
            selfId: this.userId, serverTime: m.serverTime, online: m.online, chat: [], players: [], tables: {}, tree: tree ?? [],
            self: { id: this.userId, name: this.profile.nickname, color: this.profile.avatar, acc: this.profile.acc, map: SPAWN.zone, x: SPAWN.x, y: SPAWN.y, dir: 'down', moving: false, sit: false, channel: 0 },
          });
          resolve?.();
        }
        // (re)enter the current zone; after a reconnect this puts us back where we were
        this.enterZone(this.zone, this.pos.x, this.pos.y);
        if (this.zone === 'dj' && this.djChannel) this.send({ type: 'dj_channel', channel: this.djChannel });
        this.syncTime();
        return;
      }
      this.onMessage(m);
    };
    ws.onclose = (ev) => {
      this.inZone = false;
      if (this.ws !== ws) return;
      this.h.status(false);
      if (!welcomed && !this.started) { reject?.(new JoinError('서버에 연결할 수 없어요', false)); return; }
      if (this.closed) return;
      if (ev.code === 4000) { this.h.error('다른 창에서 같은 계정으로 접속해서 연결이 끊겼어요'); return; }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect() {
    clearTimeout(this.retryTimer);
    const delay = Math.min(10_000, 1000 * 2 ** this.retries++);
    this.retryTimer = window.setTimeout(() => { if (!this.closed) this.connect(); }, delay);
  }

  private send(m: Msg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  private onMessage(m: Msg) {
    const h = this.h;
    switch (m.type) {
      case 'online': h.online(m.count); break;
      case 'zone_state': {
        if (m.zone !== this.zone) break;
        const players: PlayerState[] = (m.users as ApiUser[])
          .filter((u) => String(u.userId) !== this.userId)
          .map((u) => ({ id: String(u.userId), name: u.nickname, color: u.avatar, acc: u.acc, map: m.zone, x: u.x, y: u.y, dir: u.dir, moving: u.moving, sit: u.sit, channel: u.channel, tags: u.tags ?? [] }));
        let tables: TablesState | undefined;
        if (m.tables) {
          tables = {};
          for (const [k, seats] of Object.entries(m.tables as Record<string, (ApiSeat | null)[]>)) tables[Number(k)] = toSeats(seats);
        }
        let hosts: TableHosts | undefined;
        if (m.tableHosts) {
          hosts = {};
          for (const [k, id] of Object.entries(m.tableHosts as Record<string, number | null>)) hosts[Number(k)] = id == null ? null : String(id);
        }
        const snowmen = m.snowmen ? (m.snowmen as ApiSnowman[]).map(toSnowman) : undefined;
        h.mapState({ players, tables, hosts, snowmen });
        break;
      }
      case 'player_moved': h.move({ id: String(m.userId), x: m.x, y: m.y, dir: m.dir, moving: m.moving, sit: m.sit }); break;
      case 'player_emote': h.emote(String(m.userId), m.emote); break;
      case 'player_trick': h.trick(String(m.userId), m.trick); break;
      case 'talk_request': h.talkRequest({ requestId: m.requestId, from: toProfile(m.from), expiresAt: m.expiresAt }); break;
      case 'talk_declined': h.talkDeclined(m.nickname ?? ''); break;
      case 'talk_matched': h.talkMatched({ house: m.house, partner: toProfile(m.partner) }); break;
      case 'talk_ended': h.talkEnded(m.nickname ?? '', m.reason); break;
      case 'house_topic': h.houseTopic({ tag: m.tag, text: m.text, by: m.nickname ?? '' }); break;
      case 'player_updated': h.update({ id: String(m.userId), channel: m.channel }); break;
      case 'chat':
        h.chat({ id: m.userId != null ? String(m.userId) : '', name: m.nickname ?? '', color: m.avatar ?? 'snow', text: m.text, ts: Date.parse(m.sentAt) || Date.now(), map: this.zone, system: !!m.system });
        break;
      case 'time': {
        const t1 = Date.now();
        if (this.timeT0) serverOffset = m.serverTime + (t1 - this.timeT0) / 2 - t1;
        this.timeT0 = 0;
        break;
      }
      case 'table_state': h.tableState({ table: m.table, seats: toSeats(m.seats), host: m.host == null ? null : String(m.host) }); break;
      case 'table_chat':
        h.tableChat({ table: m.table, id: m.userId != null ? String(m.userId) : '', name: m.nickname ?? '', color: m.avatar ?? 'snow', text: m.text, ts: Date.parse(m.sentAt) || Date.now(), system: !!m.system });
        break;
      case 'table_topic':
        h.tableTopic({ table: m.table, topic: m.topic, votes: m.votes, changedAt: m.changedAt, mode: m.mode ?? null, deadline: m.deadline ?? null, closed: !!m.closed });
        break;
      case 'table_sit_result':
      case 'players_result':
      case 'talk_request_result':
      case 'talk_respond_result':
      case 'table_mode_result': {
        const cb = this.pending.get(m.type);
        this.pending.delete(m.type);
        cb?.(m);
        break;
      }
      case 'player_rolling': h.snow({ type: 'rolling', id: String(m.userId), size: m.size }); break;
      case 'snowman_added': h.snow({ type: 'added', by: String(m.userId), snowman: toSnowman(m.snowman) }); break;
      case 'snowman_state': h.snow({ type: 'state', id: String(m.id), hits: m.hits }); break;
      case 'snowman_removed': h.snow({ type: 'removed', id: String(m.id), reason: m.reason }); break;
      case 'snow_thrown': h.snow({ type: 'thrown', id: String(m.userId), x: m.x, y: m.y, tx: m.tx, ty: m.ty }); break;
      case 'player_hit': h.snow({ type: 'hit', target: String(m.userId), by: String(m.by) }); break;
      case 'ornament_added': h.treeAdded(toOrnament(m.ornament)); break;
      case 'error': h.error(m.message ?? '요청을 처리하지 못했어요'); break;
    }
  }

  /** Send a request and wait for its `<type>_result` reply. */
  private request(m: Msg, resultType: string): Promise<Msg | null> {
    return new Promise((res) => {
      if (!this.connected) return res(null);
      const timer = window.setTimeout(() => { this.pending.delete(resultType); res(null); }, 5000);
      this.pending.get(resultType)?.(null as unknown as Msg); // drop an older waiter
      this.pending.set(resultType, (r) => { clearTimeout(timer); res(r); });
      this.send(m);
    });
  }

  private syncTime() {
    this.timeT0 = Date.now();
    this.send({ type: 'time' });
  }

  private enterZone(map: MapId, x: number, y: number) {
    if (SERVER_ZONES.includes(map)) {
      this.send({ type: 'join_zone', zone: map, x: Math.round(x), y: Math.round(y) });
      this.inZone = true;
    } else {
      // not a backend zone: leave the room so others don't see a frozen avatar
      if (this.inZone) this.send({ type: 'leave_zone' });
      this.inZone = false;
    }
  }

  // ---- calls used by the game / UI ----
  move(s: Partial<PlayerState>) {
    if (s.x !== undefined && s.y !== undefined) this.pos = { x: s.x, y: s.y };
    if (!this.inZone) return;
    this.send({ type: 'move', x: Math.round(s.x ?? this.pos.x), y: Math.round(s.y ?? this.pos.y), dir: s.dir, moving: s.moving, sit: s.sit });
  }
  changeMap(map: MapId, x: number, y: number) {
    this.zone = map;
    if (map !== 'dj') this.djChannel = 0;
    this.pos = { x, y };
    this.enterZone(map, x, y);
  }
  chat(text: string) { this.send({ type: 'chat', text }); }
  emote(e: Emote) { if (this.inZone) this.send({ type: 'emote', emote: e }); }
  trick(t: Trick) { if (this.inZone) this.send({ type: 'trick', trick: t }); }
  // town snow play (only while in the town room)
  private get inTown() { return this.inZone && this.zone === 'town' && this.connected; }
  get snowOnline() { return this.inTown; }
  snowRoll(size: number) { if (this.inTown) this.send({ type: 'snow_roll', size: Math.round(size * 10) / 10 }); }
  snowmanMake(x: number, y: number) { if (this.inTown) this.send({ type: 'snowman_make', x, y }); }
  snowmanHit(id: string) { if (this.inTown) this.send({ type: 'snowman_hit', id: Number(id) }); }
  snowThrow(x: number, y: number, tx: number, ty: number) { if (this.inTown) this.send({ type: 'snow_throw', x, y, tx, ty }); }
  snowHit(target: string) { if (this.inTown) this.send({ type: 'snow_hit', target: Number(target) }); }
  channel(ch: number) { this.djChannel = ch; this.send({ type: 'dj_channel', channel: ch }); }
  get inServerZone() { return this.inZone; }

  async addOrnament(type: string, message: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const r = await fetch(`${API_URL}/api/ornaments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` },
        body: JSON.stringify({ kind: type, text: message }),
      });
      // the new ornament reaches everyone (us included) as `ornament_added`
      return r.ok ? { ok: true } : { ok: false, error: await readError(r) };
    } catch {
      return { ok: false, error: '서버에 연결되어 있지 않아요' };
    }
  }
  async sitTable(table: number, seat: number): Promise<{ ok: boolean; seat?: number; error?: string }> {
    const r = await this.request({ type: 'table_sit', table, seat }, 'table_sit_result');
    if (!r) return { ok: false, error: '응답이 없어요. 다시 시도해 주세요' };
    return { ok: !!r.ok, seat: r.seat ?? undefined, error: r.error ?? undefined };
  }
  leaveTable() { this.send({ type: 'table_leave' }); }
  /** Table host only: pick balance game / topic suggestions (picking again deals a new card). */
  async chooseMode(mode: TableMode): Promise<{ ok: boolean; error?: string }> {
    const r = await this.request({ type: 'table_mode', mode }, 'table_mode_result');
    if (!r) return { ok: false, error: '응답이 없어요' };
    return { ok: !!r.ok, error: r.error ?? undefined };
  }
  vote(choice: 0 | 1) { this.send({ type: 'table_vote', choice }); }

  // ---- profiles, 1:1 talk, private house ----
  async players(): Promise<{ players: Profile[]; partner: string | null } | null> {
    const r = await this.request({ type: 'players' }, 'players_result');
    if (!r) return null;
    return { players: (r.players as ApiProfile[]).map(toProfile), partner: r.partner == null ? null : String(r.partner) };
  }
  async talkRequest(to: string): Promise<{ ok: boolean; error?: string }> {
    const r = await this.request({ type: 'talk_request', to: Number(to) }, 'talk_request_result');
    if (!r) return { ok: false, error: '응답이 없어요' };
    return { ok: !!r.ok, error: r.error ?? undefined };
  }
  async talkRespond(requestId: number, accept: boolean): Promise<{ ok: boolean; error?: string }> {
    const r = await this.request({ type: 'talk_respond', requestId, accept }, 'talk_respond_result');
    if (!r) return { ok: false, error: '응답이 없어요' };
    return { ok: !!r.ok, error: r.error ?? undefined };
  }
  houseTopic(tag: string) { this.send({ type: 'house_topic', tag }); }
  tableChat(text: string) { this.send({ type: 'table_chat', text }); }

  private onUnload = () => {
    this.send({ type: 'leave_zone' });
  };
  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.send({ type: 'leave_zone' });
    window.removeEventListener('beforeunload', this.onUnload);
    window.removeEventListener('pagehide', this.onUnload);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
