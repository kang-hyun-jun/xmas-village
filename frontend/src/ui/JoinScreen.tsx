import { useEffect, useRef, useState } from 'react';
import { ACCESSORIES, CHAR_COLORS, type Accessory, type CharColor } from '../../shared/types';
import { birdSprite, CHAR_H, COLOR_LABEL, PALETTES } from '../game/characters';
import { pingServer } from '../game/net';

const ACC_LABEL: Record<Accessory, string> = { none: '없음', glasses: '안경', scarf: '목도리', book: '책' };

export function BirdPreview({ color, acc, size = 96, dir = 'down' as const }: { color: CharColor; acc: Accessory; size?: number; dir?: 'down' | 'right' | 'up' | 'left' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState(0);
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
    const k = Math.max(1, Math.floor(size / CHAR_H));
    ctx.drawImage(s, (c.width - s.width * k) / 2, (c.height - s.height * k) / 2 - (frame % 2 ? k : 0), s.width * k, s.height * k);
  }, [color, acc, frame, size, dir]);
  return <canvas ref={ref} width={size} height={size} className="pixel" />;
}

export function JoinScreen({ onJoin, connecting, error }: { onJoin: (name: string, color: CharColor, acc: Accessory) => void; connecting: boolean; error?: string | null }) {
  // wake the backend while the player is choosing a look
  useEffect(() => pingServer(), []);
  const [name, setName] = useState(() => (localStorage.getItem('name') ?? '').slice(0, 8));
  const [color, setColor] = useState<CharColor>(() => (localStorage.getItem('color') as CharColor) || 'yellow');
  const [acc, setAcc] = useState<Accessory>(() => (localStorage.getItem('acc') as Accessory) || 'none');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('name', name);
    localStorage.setItem('color', color);
    localStorage.setItem('acc', acc);
    onJoin(name.trim(), color, acc);
  };
  return (
    <div className="join-bg">
      <div className="snowfall" />
      <form className="panel join" onSubmit={submit}>
        <div className="pill">🎄 스노우 카페 빌리지</div>
        <h1>크리스마스 마을에 오신 걸 환영해요</h1>
        <p className="muted">벽난로 오두막에서 시작해 카페, DJ 라운지, 광장을 돌아다니며 친구들과 이야기해 보세요.</p>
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
            <label>캐릭터 색</label>
            <div className="swatches">
              {CHAR_COLORS.map((c) => (
                <button type="button" key={c} title={COLOR_LABEL[c]} className={c === color ? 'sw on' : 'sw'} style={{ background: PALETTES[c].base }} onClick={() => setColor(c)} />
              ))}
            </div>
            <label>소품</label>
            <div className="seg">
              {ACCESSORIES.map((a) => (
                <button type="button" key={a} className={a === acc ? 'on' : ''} onClick={() => setAcc(a)}>{ACC_LABEL[a]}</button>
              ))}
            </div>
          </div>
        </div>
        {error && <div className="join-error">{error}</div>}
        <button className="btn primary big" disabled={connecting}>{connecting ? '연결 중…' : '입장하기'}</button>
        <div className="keys muted">이동 WASD·방향키 · 달리기 Shift · 상호작용 E · 채팅 Enter · 감정표현 1~6</div>
      </form>
    </div>
  );
}
