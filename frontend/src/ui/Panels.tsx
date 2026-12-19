import { useEffect, useMemo, useState } from 'react';
import { ORNAMENTS, type Ornament, type OrnamentType } from '../../shared/types';
import { ORNAMENT_LABEL, ornamentSprite } from '../game/characters';
import { treeStage, CHANNEL_COLORS } from '../game/engine';
import { DJ_CHANNELS, nowPlaying } from '../game/songs';
import { serverNow } from '../game/net';

function useDataUrl(make: () => HTMLCanvasElement, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => make().toDataURL(), deps);
}
function OrnIcon({ t, size = 28 }: { t: OrnamentType; size?: number }) {
  const url = useDataUrl(() => ornamentSprite(t), [t]);
  return <img src={url} width={size} height={size} style={{ objectFit: 'contain' }} className="pixel" alt={ORNAMENT_LABEL[t]} />;
}

const STAGE_NAME = ['눈 덮인 트리', '반짝이는 트리', '완성된 트리 ⭐'];
const STAGE_AT = [5, 15];

export function TreePanel({ tree, onClose, onSubmit }: { tree: Ornament[]; onClose(): void; onSubmit(t: OrnamentType, msg: string): Promise<string | null> }) {
  const [type, setType] = useState<OrnamentType>('ball');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stage = treeStage(tree.length);
  const next = STAGE_AT[stage];
  const recent = [...tree].sort((a, b) => b.ts - a.ts).slice(0, 30);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return setErr('메시지를 적어 주세요');
    setBusy(true);
    const r = await onSubmit(type, msg.trim());
    setBusy(false);
    if (r) setErr(r);
    else { setMsg(''); setErr(null); }
  };

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal tree-panel">
        <div className="modal-head">
          <span className="pill">🎄 모두의 소원 트리</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="stage">
          <div className="stage-steps">
            {STAGE_NAME.map((n, i) => <span key={n} className={i <= stage ? 'on' : ''}>{n}</span>)}
          </div>
          <div className="muted small">
            장식 {tree.length}개{next ? ` · 다음 단계까지 ${next - tree.length}개` : ' · 모두 함께 완성했어요!'}
          </div>
        </div>
        <form onSubmit={submit}>
          <label>장식 고르기</label>
          <div className="orn-grid">
            {ORNAMENTS.map((o) => (
              <button type="button" key={o} className={o === type ? 'orn on' : 'orn'} onClick={() => setType(o)} title={ORNAMENT_LABEL[o]}>
                <OrnIcon t={o} />
                <span>{ORNAMENT_LABEL[o]}</span>
              </button>
            ))}
          </div>
          <label>메시지 (최대 80자)</label>
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={80} rows={2} placeholder="크리스마스 소원이나 친구들에게 전하고 싶은 말을 적어 주세요" />
          {err && <div className="err">{err}</div>}
          <button className="btn primary" disabled={busy}>{busy ? '다는 중…' : '트리에 달기'}</button>
        </form>
        <label>최근 메시지 <span className="muted small">(트리 위 장식에 마우스를 올려도 볼 수 있어요)</span></label>
        <div className="msg-list">
          {recent.length === 0 && <div className="muted small">첫 번째 장식을 달아 주세요!</div>}
          {recent.map((o) => (
            <div key={o.id} className="msg-item">
              <OrnIcon t={o.type} size={22} />
              <div><b>{o.name}</b> <span>{o.message}</span></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OrnamentTip({ info }: { info: { sx: number; sy: number; o: Ornament } }) {
  return (
    <div className="tip" style={{ left: info.sx + 14, top: info.sy - 10 }}>
      <b>{info.o.name}</b>
      <div>{info.o.message}</div>
    </div>
  );
}

export function DjPanel({ channel, counts, onChannel }: { channel: number; counts: number[]; onChannel(c: number): void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(id);
  }, []);
  const now = serverNow() / 1000;
  return (
    <div className="panel dj-panel">
      <div className="pill">🎧 채널 선택</div>
      <p className="muted small">같은 채널을 고른 사람끼리 같은 노래를 동시에 들어요.</p>
      {DJ_CHANNELS.map((c) => {
        const np = nowPlaying(c.key, now);
        const on = channel === c.id;
        return (
          <button key={c.id} className={on ? 'ch on' : 'ch'} onClick={() => onChannel(on ? 0 : c.id)} style={{ borderColor: on ? CHANNEL_COLORS[c.id] : undefined }}>
            <div className="ch-top">
              <span className="ch-dot" style={{ background: CHANNEL_COLORS[c.id] }} />
              <b>CH {c.id} · {c.name}</b>
              <span className="ch-count">👥 {counts[c.id] ?? 0}</span>
            </div>
            <div className="muted small">{c.desc}</div>
            <div className="np">♪ {np.title}</div>
            <div className="bar"><div style={{ width: `${np.progress * 100}%`, background: CHANNEL_COLORS[c.id] }} /></div>
            {on && <div className="listening">듣는 중 · 다시 누르면 끄기</div>}
          </button>
        );
      })}
    </div>
  );
}

export function RinkModal({ onClose }: { onClose(): void }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal small-modal">
        <div className="modal-head">
          <span className="pill">⛸ 아이스링크</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <p>아이스링크는 지금 얼음을 얼리는 중이에요.</p>
        <p className="muted small">곧 친구들과 함께 스케이트를 타고 기술을 뽐낼 수 있어요!</p>
        <button className="btn primary" onClick={onClose}>확인</button>
      </div>
    </div>
  );
}
