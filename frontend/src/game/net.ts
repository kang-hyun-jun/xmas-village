import { io, type Socket } from 'socket.io-client';
import type { ChatMsg, Emote, MapId, Ornament, PlayerState, SeatInfo, TableChatMsg, TablesState, TableTopic, Trick, Welcome } from '../../shared/types';

export interface NetHandlers {
  welcome(w: Welcome): void;
  mapState(s: { players: PlayerState[]; chat: ChatMsg[]; tables: TablesState }): void;
  tableState(d: { table: number; seats: SeatInfo[] }): void;
  tableChat(m: TableChatMsg): void;
  tableTopic(t: TableTopic): void;
  join(p: PlayerState): void;
  leave(id: string): void;
  move(d: Partial<PlayerState> & { id: string }): void;
  update(d: Partial<PlayerState> & { id: string }): void;
  emote(id: string, e: Emote): void;
  trick(id: string, t: Trick): void;
  chat(m: ChatMsg): void;
  treeAdded(o: Ornament): void;
  online(n: number): void;
  status(connected: boolean): void;
}

/** Offset (ms) to add to Date.now() to get server time. Shared music clock uses this. */
export let serverOffset = 0;
export const serverNow = () => Date.now() + serverOffset;

export class Net {
  socket: Socket;
  constructor(h: NetHandlers) {
    this.socket = io({ transports: ['websocket', 'polling'] });
    const s = this.socket;
    s.on('connect', () => h.status(true));
    s.on('disconnect', () => h.status(false));
    s.on('welcome', (w: Welcome) => {
      serverOffset = w.serverTime - Date.now();
      this.syncTime();
      h.welcome(w);
    });
    s.on('mapState', h.mapState);
    s.on('player:join', h.join);
    s.on('player:leave', (d: { id: string }) => h.leave(d.id));
    s.on('player:move', h.move);
    s.on('player:update', h.update);
    s.on('player:emote', (d: { id: string; emote: Emote }) => h.emote(d.id, d.emote));
    s.on('player:trick', (d: { id: string; trick: Trick }) => h.trick(d.id, d.trick));
    s.on('chat', h.chat);
    s.on('tree:added', h.treeAdded);
    s.on('online', h.online);
    s.on('table:state', h.tableState);
    s.on('table:chat', h.tableChat);
    s.on('table:topic', h.tableTopic);
  }
  /** NTP-ish refinement of the server clock offset. */
  private syncTime() {
    const t0 = Date.now();
    this.socket.emit('time', (st: number) => {
      const t1 = Date.now();
      serverOffset = st + (t1 - t0) / 2 - t1;
    });
  }
  join(name: string, color: string, acc: string) {
    this.socket.emit('join', { name, color, acc });
  }
  move(s: Partial<PlayerState>) {
    this.socket.volatile.emit('move', s);
  }
  changeMap(map: MapId, x: number, y: number) {
    this.socket.emit('map', { map, x, y });
  }
  chat(text: string) {
    this.socket.emit('chat', text);
  }
  trick(t: Trick) {
    this.socket.emit('trick', t);
  }
  emote(e: Emote) {
    this.socket.emit('emote', e);
  }
  channel(ch: number) {
    this.socket.emit('dj:channel', ch);
  }
  addOrnament(type: string, message: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((res) => {
      if (!this.socket.connected) return res({ ok: false, error: '서버에 연결되어 있지 않아요' });
      this.socket.timeout(5000).emit('tree:add', { type, message }, (err: unknown, r: { ok: boolean; error?: string }) =>
        res(err ? { ok: false, error: '응답이 없어요. 다시 시도해 주세요' } : r),
      );
    });
  }
  sitTable(table: number, seat: number): Promise<{ ok: boolean; seat?: number; error?: string }> {
    return new Promise((res) => {
      this.socket.timeout(5000).emit('table:sit', { table, seat }, (err: unknown, r: { ok: boolean; seat?: number; error?: string }) =>
        res(err ? { ok: false, error: '응답이 없어요. 다시 시도해 주세요' } : r),
      );
    });
  }
  leaveTable() {
    this.socket.emit('table:leave');
  }
  nextTopic(): Promise<{ ok: boolean; error?: string }> {
    return new Promise((res) => {
      this.socket.timeout(5000).emit('table:nextTopic', (err: unknown, r: { ok: boolean; error?: string }) =>
        res(err ? { ok: false, error: '응답이 없어요' } : r),
      );
    });
  }
  vote(choice: 0 | 1) {
    this.socket.emit('table:vote', choice);
  }
  tableChat(text: string) {
    this.socket.emit('table:chat', text);
  }
  close() {
    this.socket.close();
  }
}
