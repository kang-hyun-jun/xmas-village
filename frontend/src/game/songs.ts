// Public-domain carols, written as "NOTE:beats" tokens. R = rest.
export type Style = 'bell' | 'musicbox' | 'piano' | 'chip' | 'pad' | 'party';

export interface Song { title: string; melody: string; bass?: string; bpm: number }

const S = {
  jingle: {
    title: 'Jingle Bells',
    bpm: 132,
    melody: `E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2
      E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4`,
    bass: `C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 F2:2 C3:2 C3:2 G2:2 D3:2 A2:2 G2:2 D3:2
      C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 F2:2 C3:2 C3:2 G2:2 G2:2 D3:2 C3:4`,
  },
  wewish: {
    title: 'We Wish You a Merry Christmas',
    bpm: 150,
    melody: `G4:1 C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:1 A4:1 A4:1 D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5
      B4:1 G4:1 G4:1 E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:1 A4:1 G4:0.5 G4:0.5 A4:1 D5:1 B4:1 C5:3`,
    bass: `R:1 C3:3 F2:3 D3:3 G2:3 C3:3 F2:3 G2:3 C3:3`,
  },
  silent: {
    title: 'Silent Night',
    bpm: 190, // eighth notes
    melody: `G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 B4:6 C5:4 C5:2 G4:6
      A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6
      D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 C5:3 G4:1 E4:2 G4:3 F4:1 D4:2 C4:12`,
    bass: `C3:6 C3:6 C3:6 C3:6 G2:6 G2:6 C3:6 C3:6 F2:6 F2:6 C3:6 C3:6 F2:6 F2:6 C3:6 C3:6 G2:6 G2:6 C3:6 C3:6 C3:6 G2:6 C3:12`,
  },
  tannenbaum: {
    title: 'O Christmas Tree',
    bpm: 96,
    melody: `G4:1 C5:0.75 C5:0.25 C5:1.5 D5:0.5 E5:0.75 E5:0.25 E5:1.5 E5:0.5 D5:0.5 E5:0.5 F5:1 B4:1 D5:1 C5:1 R:1
      G4:1 C5:0.75 C5:0.25 C5:1.5 D5:0.5 E5:0.75 E5:0.25 E5:1.5 E5:0.5 D5:0.5 E5:0.5 F5:1 B4:1 D5:1 C5:2
      G5:0.5 G5:0.5 E5:0.5 A5:1.5 G5:0.5 G5:0.5 F5:0.5 F5:1.5 F5:0.5 F5:0.5 D5:0.5 G5:1.5 F5:0.5 F5:0.5 E5:1 R:1
      G4:1 C5:0.75 C5:0.25 C5:1.5 D5:0.5 E5:0.75 E5:0.25 E5:1.5 E5:0.5 D5:0.5 E5:0.5 F5:1 B4:1 D5:1 C5:3`,
    bass: `R:1 C3:3 C3:3 G2:3 C3:3 C3:3 C3:3 G2:3 C3:3 C3:3 F2:3 G2:3 C3:3 C3:3 C3:3 G2:3 C3:3`,
  },
  deck: {
    title: 'Deck the Halls',
    bpm: 140,
    melody: `G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2
      G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2
      D4:1.5 E4:0.5 F4:1 D4:1 E4:1.5 F4:0.5 G4:1 D4:1 E4:0.5 F4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 B4:1 A4:1 G4:2
      G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 E4:1 D4:1 C4:2`,
    bass: `C3:2 G2:2 C3:2 G2:2 G2:2 C3:2 G2:2 C3:2 C3:2 G2:2 C3:2 G2:2 G2:2 C3:2 G2:2 C3:2
      G2:2 D3:2 C3:2 G2:2 C3:2 F2:2 G2:2 D3:2 C3:2 G2:2 F2:2 C3:2 F2:2 C3:2 G2:2 C3:2`,
  },
  joy: {
    title: 'Joy to the World',
    bpm: 120,
    melody: `C5:2 B4:1.5 A4:0.5 G4:3 F4:1 E4:2 D4:2 C4:3 G4:1 A4:3 A4:1 B4:3 B4:1 C5:6 R:1
      C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:0.5 E4:1 C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:0.5 E4:1
      E4:1 E4:1 E4:1 E4:1 E4:0.5 F4:0.5 G4:3 F4:0.5 E4:0.5 D4:1 D4:1 D4:1 D4:0.5 E4:0.5 F4:3
      E4:0.5 D4:0.5 C4:1 C5:2 A4:1 G4:1.5 F4:0.5 E4:1 F4:1 E4:2 D4:2 C4:4`,
  },
} satisfies Record<string, Song>;

export interface PlaylistItem { song: Song; style: Style; tempo?: number }
export interface Playlist { name: string; items: PlaylistItem[] }

export const PLAYLISTS: Record<string, Playlist> = {
  outdoor: { name: '눈 내리는 마을', items: [{ song: S.jingle, style: 'bell', tempo: 0.8 }, { song: S.wewish, style: 'bell', tempo: 0.75 }, { song: S.tannenbaum, style: 'bell' }] },
  lodge: { name: '벽난로 오르골', items: [{ song: S.silent, style: 'musicbox', tempo: 0.85 }, { song: S.tannenbaum, style: 'musicbox', tempo: 0.85 }] },
  cafe: { name: '카페 피아노', items: [{ song: S.tannenbaum, style: 'piano', tempo: 0.8 }, { song: S.silent, style: 'piano', tempo: 0.8 }, { song: S.wewish, style: 'piano', tempo: 0.7 }] },
  ch1: { name: '클래식 캐롤', items: [{ song: S.jingle, style: 'chip' }, { song: S.wewish, style: 'chip' }, { song: S.deck, style: 'chip' }] },
  ch2: { name: '포근한 밤', items: [{ song: S.silent, style: 'pad', tempo: 0.75 }, { song: S.tannenbaum, style: 'pad', tempo: 0.75 }] },
  ch3: { name: '파티 비트', items: [{ song: S.deck, style: 'party', tempo: 1.1 }, { song: S.joy, style: 'party', tempo: 1.15 }, { song: S.jingle, style: 'party', tempo: 1.2 }] },
};
export const DJ_CHANNELS = [
  { id: 1, key: 'ch1', name: '클래식 캐롤', desc: '8비트로 신나게' },
  { id: 2, key: 'ch2', name: '포근한 밤', desc: '잔잔한 패드 사운드' },
  { id: 3, key: 'ch3', name: '파티 비트', desc: '드럼과 함께 댄스' },
];

// ---------- compile playlists to absolute event timelines ----------
const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function freq(n: string) {
  const m = /^([A-G]#?)(\d)$/.exec(n);
  if (!m) return 0;
  const midi = 12 * (Number(m[2]) + 1) + NOTE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}
export interface Ev { t: number; d: number; f: number; part: 'm' | 'b' | 'k' | 'h'; style: Style }
export interface Compiled { events: Ev[]; length: number; songs: { title: string; start: number; end: number }[] }

function parse(s: string) {
  return s.trim().split(/\s+/).map((tok) => {
    const [n, b] = tok.split(':');
    return { n, b: Number(b) };
  });
}
const GAP = 2.5;
const compiledCache = new Map<string, Compiled>();
export function compile(key: string): Compiled {
  const c = compiledCache.get(key);
  if (c) return c;
  const pl = PLAYLISTS[key];
  const events: Ev[] = [];
  const songs: Compiled['songs'] = [];
  let t = 0;
  for (const it of pl.items) {
    const beat = 60 / (it.song.bpm * (it.tempo ?? 1));
    const start = t;
    let mt = t;
    for (const { n, b } of parse(it.song.melody)) {
      if (n !== 'R') events.push({ t: mt, d: b * beat, f: freq(n), part: 'm', style: it.style });
      mt += b * beat;
    }
    if (it.song.bass) {
      let bt = t;
      for (const { n, b } of parse(it.song.bass)) {
        if (n !== 'R') events.push({ t: bt, d: b * beat, f: freq(n), part: 'b', style: it.style });
        bt += b * beat;
      }
    }
    if (it.style === 'party') {
      const quarter = beat * (it.song.bpm > 170 ? 2 : 1);
      for (let x = t; x < mt - 0.01; x += quarter) {
        events.push({ t: x, d: 0.2, f: 0, part: 'k', style: it.style });
        events.push({ t: x + quarter / 2, d: 0.05, f: 0, part: 'h', style: it.style });
      }
    }
    songs.push({ title: it.song.title, start, end: mt });
    t = mt + GAP;
  }
  events.sort((a, b) => a.t - b.t);
  const out = { events, length: t, songs };
  compiledCache.set(key, out);
  return out;
}

/** What is playing on a playlist at shared clock time `now` (seconds). */
export function nowPlaying(key: string, now: number) {
  const c = compile(key);
  const p = ((now % c.length) + c.length) % c.length;
  const s = c.songs.find((x) => p >= x.start && p < x.end + GAP) ?? c.songs[0];
  return { title: s.title, progress: Math.min(1, (p - s.start) / (s.end - s.start)) };
}
