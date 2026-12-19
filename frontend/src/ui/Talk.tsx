import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CLOSE_COLORS, closeness, type MapId, type Profile } from '../../shared/types';
import { serverNow } from '../game/net';
import { BirdPreview } from './JoinScreen';

const PLACE: Record<MapId, string> = { lodge: '오두막', town: '마을', cafe: '카페', dj: '음악 감상', rink: '아이스링크', house: '대화의 집' };
const CLOSE_LABEL = ['', '🌱 통하는 게 있어요', '💚 취향이 아주 비슷해요'];

/** Tag chips; tags shared with me are highlighted. */
export function TagChips({ tags, mine }: { tags: string[]; mine: string[] }) {
  if (!tags.length) return <div className="muted small">태그 없음</div>;
  return (
    <div className="tag-chips">
      {tags.map((t) => <span key={t} className={mine.includes(t) ? 'tag-chip common' : 'tag-chip'}>#{t}</span>)}
    </div>
  );
}

/** "대화의 집": every online player's profile, sorted by how close their tags are to mine. */
export function PlayersPanel({ players, myTags, partner, pendingTo, loading, onRequest, onRefresh, onEnterHouse, onClose }: {
  players: Profile[]; myTags: string[]; partner: Profile | null; pendingTo: string | null; loading: boolean;
  onRequest(p: Profile): void; onRefresh(): void; onEnterHouse(): void; onClose(): void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...players]
    .map((p) => ({ p, c: closeness(myTags, p.tags) }))
    .sort((a, b) => b.c.common.length - a.c.common.length || a.p.name.localeCompare(b.p.name));
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal players-panel">
        <div className="modal-head">
          <span className="pill">💌 대화의 집 · 지금 마을에 있는 사람들</span>
          <div className="row-gap">
            <button className="btn small" onClick={onRefresh} disabled={loading}>↻</button>
            <button className="icon-btn" onClick={onClose}>✕</button>
          </div>
        </div>
        {partner && (
          <div className="matched-banner">
            <span>💌 <b>{partner.name}</b>님과 대화하기로 했어요!</span>
            <button className="btn small primary" onClick={onEnterHouse}>집으로 들어가기</button>
          </div>
        )}
        <p className="muted small">태그가 겹칠수록 이름이 <span style={{ color: CLOSE_COLORS[2] }}>초록색</span>이에요. 프로필을 눌러 보고 대화를 신청해 보세요.</p>
        {loading && !players.length && <div className="muted">불러오는 중…</div>}
        {!loading && !players.length && <div className="muted">지금은 다른 사람이 없어요. 조금 뒤에 다시 와 보세요 ☃️</div>}
        <div className="player-list">
          {sorted.map(({ p, c }) => (
            <div key={p.id} className={open === p.id ? 'player-row open' : 'player-row'}>
              <button className="player-head" onClick={() => setOpen(open === p.id ? null : p.id)}>
                <BirdPreview color={p.color} acc={p.acc} size={36} />
                <span className="player-name" style={{ color: CLOSE_COLORS[c.level] }}>{p.name}</span>
                {c.common.length > 0 && <span className="common-count">겹치는 태그 {c.common.length}</span>}
                <span className="muted small player-place">{p.map ? PLACE[p.map] : ''}</span>
              </button>
              {open === p.id && (
                <div className="player-profile">
                  {c.level > 0 && <div className="close-label">{CLOSE_LABEL[c.level]}</div>}
                  <div className="player-bio">{p.bio ? `“${p.bio}”` : <span className="muted">한 줄 소개가 없어요</span>}</div>
                  <TagChips tags={p.tags} mine={myTags} />
                  {partner?.id === p.id ? (
                    <button className="btn primary" onClick={onEnterHouse}>💌 집으로 들어가기</button>
                  ) : (
                    <button className="btn primary" disabled={!!pendingTo} onClick={() => onRequest(p)}>
                      {pendingTo === p.id ? '답을 기다리는 중…' : '💌 대화 신청'}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Someone asked me for a 1:1 talk: accept / decline before it expires. */
export function TalkRequestModal({ from, expiresAt, myTags, onAnswer }: { from: Profile; expiresAt: number; myTags: string[]; onAnswer(accept: boolean): void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((expiresAt - serverNow()) / 1000));
  useEffect(() => { if (left === 0) onAnswer(false); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = closeness(myTags, from.tags);
  return (
    <div className="modal-bg">
      <div className="panel modal talk-request">
        <div className="pill">💌 대화 신청이 왔어요 · {left}초</div>
        <div className="talk-from">
          <BirdPreview color={from.color} acc={from.acc} size={64} />
          <div>
            <div className="player-name big" style={{ color: CLOSE_COLORS[c.level] }}>{from.name}</div>
            {c.level > 0 && <div className="close-label">{CLOSE_LABEL[c.level]}</div>}
            <div className="player-bio">{from.bio ? `“${from.bio}”` : ''}</div>
          </div>
        </div>
        <TagChips tags={from.tags} mine={myTags} />
        <div className="talk-actions">
          <button className="btn" onClick={() => onAnswer(false)}>거절</button>
          <button className="btn primary" onClick={() => onAnswer(true)}>수락하고 대화의 집으로</button>
        </div>
      </div>
    </div>
  );
}

/** Inside the private house: the partner's profile, our shared tags as topic buttons, and the current question. */
export function HousePanel({ partner, myTags, topic, onTopic }: {
  partner: Profile | null; myTags: string[]; topic: { tag: string; text: string; by: string } | null; onTopic(tag: string): void;
}) {
  if (!partner) {
    return (
      <div className="panel house-panel">
        <div className="pill">💌 대화의 집</div>
        <div className="muted small">대화 상대가 떠났어요. 아래 문으로 나가 다른 사람에게 신청해 보세요.</div>
      </div>
    );
  }
  const common = partner.tags.filter((t) => myTags.includes(t));
  return (
    <div className="panel house-panel">
      <div className="pill">💌 {partner.name}님과 둘만의 대화</div>
      {partner.bio && <div className="player-bio">“{partner.bio}”</div>}
      <TagChips tags={partner.tags} mine={myTags} />
      <div className="house-label">{common.length ? '✨ 우리가 겹치는 태그 · 눌러서 대화 주제 받기' : '겹치는 태그가 없어요. 서로의 태그로 이야기해 볼까요?'}</div>
      <div className="house-tags">
        {common.map((t) => <button key={t} className="btn small tag-btn" onClick={() => onTopic(t)}>#{t}</button>)}
        <button className="btn small" onClick={() => onTopic('')}>🎲 아무 주제</button>
      </div>
      {createPortal(
        <div className="topic-stage">
          {topic ? (
            <div className="topic house-topic" key={topic.text}>
              <div className="topic-head"><span className="topic-cat">#{topic.tag}</span><span className="muted small">{topic.by}님이 골랐어요</span></div>
              <div className="topic-text">{topic.text}</div>
            </div>
          ) : (
            <div className="topic empty">☕ 오른쪽의 태그 버튼을 누르면 두 사람에게 같은 질문이 떠요</div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Another player's profile, opened by clicking them in the world. */
export function ProfileModal({ profile, myTags, partner, pendingTo, onRequest, onEnterHouse, onClose }: {
  profile: Profile | null; myTags: string[]; partner: Profile | null; pendingTo: string | null;
  onRequest(p: Profile): void; onEnterHouse(): void; onClose(): void;
}) {
  const c = profile ? closeness(myTags, profile.tags) : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal profile-modal">
        <div className="modal-head">
          <span className="pill">🪪 프로필</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        {!profile || !c ? (
          <div className="muted">불러오는 중…</div>
        ) : (
          <>
            <div className="profile-top">
              <BirdPreview color={profile.color} acc={profile.acc} size={56} />
              <div>
                <div className="player-name big" style={{ color: CLOSE_COLORS[c.level] === '#ffffff' ? undefined : CLOSE_COLORS[c.level] }}>{profile.name}</div>
                <div className="muted small">{profile.map ? `지금 ${PLACE[profile.map]}에 있어요` : ''}</div>
              </div>
            </div>
            <div className="close-label">{c.level > 0 ? `${CLOSE_LABEL[c.level]} · 겹치는 태그 ${c.common.length}개` : '겹치는 태그가 없어요 · 새로운 취향을 들어 볼 기회!'}</div>
            <div className="player-bio">{profile.bio ? `“${profile.bio}”` : <span className="muted">한 줄 소개가 없어요</span>}</div>
            <TagChips tags={profile.tags} mine={myTags} />
            {partner?.id === profile.id ? (
              <button className="btn primary" onClick={onEnterHouse}>💌 대화의 집으로 들어가기</button>
            ) : (
              <button className="btn primary" disabled={!!pendingTo || !!partner} onClick={() => onRequest(profile)}>
                {pendingTo === profile.id ? '답을 기다리는 중…' : partner ? `${partner.name}님과 대화 중이에요` : '💌 대화 신청'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** My own profile, bottom right (hidden while a panel uses that corner). */
export function MyProfileCard({ me }: { me: Profile }) {
  return (
    <div className="panel my-profile">
      <div className="profile-top">
        <BirdPreview color={me.color} acc={me.acc} size={36} />
        <div className="my-profile-text">
          <div className="player-name">{me.name} <span className="muted small">· 내 프로필</span></div>
          {me.bio && <div className="player-bio small">“{me.bio}”</div>}
        </div>
      </div>
      <TagChips tags={me.tags} mine={me.tags} />
    </div>
  );
}
