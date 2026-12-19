import { useEffect, useRef, useState } from 'react';
import { TAG_GROUPS, TAGS_MAX, TAGS_MIN, type Accessory, type CharColor } from '../../shared/types';
import { birdSprite, CHARACTERS, loadChars } from '../game/characters';
import { GuideModal } from './Guide';
import { TagQuizModal, type QuizResult } from './TagQuiz';
import { pingServer } from '../game/net';

export function BirdPreview({ color, acc, size = 96, dir = 'down' as const }: { color: CharColor; acc: Accessory; size?: number; dir?: 'down' | 'right' | 'up' | 'left' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => { loadChars().then(() => setReady(true), () => setReady(true)); }, []);
  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % 4), 160);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const s = birdSprite(color, acc, dir, frame);
    const k = Math.max(1, Math.floor(size / Math.max(s.height, s.width)));
    ctx.drawImage(s, (c.width - s.width * k) / 2, (c.height - s.height * k) / 2 - (frame % 2 ? k : 0), s.width * k, s.height * k);
  }, [color, acc, frame, size, dir, ready]);
  return <canvas ref={ref} width={size} height={size} className="pixel" />;
}

export function JoinScreen({ onJoin, connecting, error }: { onJoin: (name: string, color: CharColor, acc: Accessory, tags: string[], bio: string) => void; connecting: boolean; error?: string | null }) {
  // wake the backend while the player is choosing a look
  useEffect(() => pingServer(), []);
  const [name, setName] = useState(() => (localStorage.getItem('name') ?? '').slice(0, 8));
  const [color, setColor] = useState<CharColor>(() => {
    const saved = localStorage.getItem('color') as CharColor;
    return CHARACTERS.some((c) => c.color === saved) ? saved : CHARACTERS[0].color;
  });
  const acc = CHARACTERS.find((c) => c.color === color)!.acc;
  const [bio, setBio] = useState(() => (localStorage.getItem('bio') ?? '').slice(0, 40));
  const [tags, setTags] = useState<string[]>(() => {
    const all = TAG_GROUPS.flatMap((g) => g.tags);
    try { return (JSON.parse(localStorage.getItem('tags') ?? '[]') as string[]).filter((t) => all.includes(t)).slice(0, TAGS_MAX); } catch { return []; }
  });
  const toggleTag = (t: string) =>
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= TAGS_MAX ? cur : [...cur, t]));
  const tagsOk = tags.length >= TAGS_MIN;
  // the guide opens by itself on the first visit
  const [guide, setGuide] = useState(() => !localStorage.getItem('guideSeen'));
  const closeGuide = () => { localStorage.setItem('guideSeen', '1'); setGuide(false); };
  const [quiz, setQuiz] = useState(false);
  const applyQuiz = (r: QuizResult) => {
    setTags(r.tags.map((t) => t.tag).slice(0, TAGS_MAX));
    if (!bio.trim() && r.summary) setBio(r.summary.slice(0, 40));
    setQuiz(false);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagsOk) return;
    localStorage.setItem('name', name);
    localStorage.setItem('color', color);
    localStorage.setItem('acc', acc);
    localStorage.setItem('bio', bio);
    localStorage.setItem('tags', JSON.stringify(tags));
    onJoin(name.trim(), color, acc, tags, bio.trim());
  };
  return (
    <div className="join-bg">
      <div className="snowfall" />
      <form className="panel join" onSubmit={submit}>
        <div className="pill">🎄 스노우 카페 빌리지</div>
        <h1>크리스마스 마을에 오신 걸 환영해요</h1>
        <p className="muted">벽난로 오두막에서 시작해 카페, DJ 라운지, 광장을 돌아다니며 친구들과 이야기해 보세요.</p>
        <button type="button" className="btn guide-btn" onClick={() => setGuide(true)}>📖 기능 설명서 보기 · 컴퓨터 한 대로 시험하는 법</button>
        <div className="join-body">
          <div className="preview">
            <BirdPreview color={color} acc={acc} size={126} />
            <div className="preview-dirs">
              <BirdPreview color={color} acc={acc} size={42} dir="right" />
              <BirdPreview color={color} acc={acc} size={42} dir="up" />
              <BirdPreview color={color} acc={acc} size={42} dir="left" />
            </div>
          </div>
          <div className="join-fields">
            <label>닉네임</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={8} placeholder="최대 8자" autoFocus />
            <label>캐릭터</label>
            <div className="char-picks">
              {CHARACTERS.map((c) => (
                <button type="button" key={c.color} className={c.color === color ? 'char-pick on' : 'char-pick'} onClick={() => setColor(c.color)}>
                  <BirdPreview color={c.color} acc={c.acc} size={64} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="join-profile">
          <label>한 줄 소개 <span className="muted small">(선택)</span></label>
          <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={40} placeholder="예) 붕어빵은 팥파, 겨울엔 귤 한 박스" />
          <label>나를 표현하는 태그 <span className={tagsOk ? 'muted small' : 'small tag-need'}>{tags.length}/{TAGS_MAX} · {TAGS_MIN}개 이상 골라 주세요</span></label>
          <button type="button" className="btn quiz-btn" onClick={() => setQuiz(true)}>🔮 성향 테스트로 AI에게 태그 추천받기 <span className="muted small">(질문 8개 · 1분)</span></button>
          <div className="tag-groups">
            {TAG_GROUPS.map((g) => (
              <div key={g.name} className="tag-group">
                <span className="tag-group-name">{g.name}</span>
                {g.tags.map((t) => (
                  <button type="button" key={t} className={tags.includes(t) ? 'tag-pick on' : 'tag-pick'} onClick={() => toggleTag(t)}
                    disabled={!tags.includes(t) && tags.length >= TAGS_MAX}>#{t}</button>
                ))}
              </div>
            ))}
          </div>
          <div className="muted small">태그가 비슷한 사람은 이름이 초록색으로 보이고, 대화의 집에서 서로 대화를 신청할 수 있어요.</div>
        </div>
        {error && <div className="join-error">{error}</div>}
        <button className="btn primary big" disabled={connecting || !tagsOk}>{connecting ? '연결 중…' : tagsOk ? '입장하기' : `태그를 ${TAGS_MIN - tags.length}개 더 골라 주세요`}</button>
        <div className="keys muted">이동 WASD·방향키 · 달리기 Shift · 상호작용 E · 채팅 Enter · 감정표현 1~6</div>
      </form>
      {guide && <GuideModal onClose={closeGuide} />}
      {quiz && <TagQuizModal onApply={applyQuiz} onClose={() => setQuiz(false)} />}
    </div>
  );
}
