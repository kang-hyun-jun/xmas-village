import { useEffect } from 'react';
import type { MapId } from '../../shared/types';

/**
 * 설명서.
 * - 입장 화면: 서비스 소개, 컴퓨터 한 대로 시험하는 법, 프로필·태그만 (짧게)
 * - 게임 안: 소리 조절 왼쪽 📖 버튼 → 지금 있는 장소의 설명만
 */

function Modal({ title, onClose, children }: { title: string; onClose(): void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-bg guide-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal guide">
        <div className="modal-head">
          <span className="pill">{title}</span>
          <button type="button" className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="guide-body">{children}</div>
        <button type="button" className="btn primary" onClick={onClose}>알겠어요!</button>
      </div>
    </div>
  );
}

const PeopleClick = () => (
  <p>다른 사람을 <b>클릭</b>하면 그 사람의 프로필(소개·태그·겹치는 태그)을 보고 바로 대화를 신청할 수 있어요. 이름이 초록색일수록 나와 태그가 많이 겹쳐요.</p>
);

/** 입장 화면용: 짧은 소개 */
export function GuideModal({ onClose }: { onClose(): void }) {
  return (
    <Modal title="📖 스노우 카페 빌리지 설명서" onClose={onClose}>
      <p className="guide-lead">
        혼자 보내는 크리스마스, 모르는 사람과도 <b>어색하지 않게 좋은 대화</b>를 나눌 수 있게 돕는 마을이에요.
        태그로 통하는 사람을 찾고, 대화 주제를 받아 이야기를 시작해요.
      </p>
      <section className="guide-sec solo">
        <h3>🖥 컴퓨터 한 대로 시험해 보는 법</h3>
        <ol>
          <li>이 페이지를 <b>브라우저 탭(또는 창) 두 개</b>로 여세요. 탭마다 다른 사람으로 입장돼요.</li>
          <li>두 탭에서 <b>다른 닉네임</b>으로, 성향 테스트에 <b>비슷하게 답해</b> 태그가 겹치게 입장하세요.</li>
          <li>창 두 개를 화면 양쪽에 나란히 두면 두 사람 화면을 한눈에 볼 수 있어요. 조작하기 전에 그 창의 게임 화면을 한 번 클릭하세요.</li>
          <li>서버가 쉬고 있었다면 첫 입장에 30초쯤 걸릴 수 있어요.</li>
        </ol>
      </section>
      <section className="guide-sec">
        <h3>🏷 프로필과 태그</h3>
        <p>입장할 때 <b>🔮 성향 테스트</b>(질문 8개)에 답하면 AI(Gemini)가 답변을 읽고 나를 표현하는 태그 3~5개와 이유를 골라 줘요. 태그는 직접 고를 수 없고, 다시 하면 새로 받을 수 있어요.</p>
        <p>마을에서 태그가 <span className="guide-close2">3개 이상 겹치면 진한 초록</span>, <span className="guide-close1">1~2개면 연한 초록</span>으로 이름이 보여요.</p>
      </section>
      <section className="guide-sec">
        <h3>🗺 장소마다 설명이 있어요</h3>
        <p>입장한 뒤 화면 오른쪽 위 <b>📖 설명서</b> 버튼을 누르면, 지금 있는 장소(오두막·마을·카페·아이스링크·음악 감상·대화의 집)에서 할 수 있는 것만 골라서 보여 줘요.</p>
        <p>조작: 이동 <kbd>WASD</kbd>·방향키 · 달리기 <kbd>Shift</kbd> · 상호작용 <kbd>E</kbd> · 채팅 <kbd>Enter</kbd> · 감정표현 <kbd>1</kbd>~<kbd>6</kbd></p>
      </section>
    </Modal>
  );
}

const PLACE_TITLE: Record<MapId, string> = {
  lodge: '🔥 벽난로 오두막', town: '❄ 눈 덮인 마을', cafe: '☕ 크리스마스 카페', dj: '🎧 음악 감상 공간', rink: '⛸ 아이스링크', house: '💌 대화의 집',
};

function PlaceBody({ map }: { map: MapId }) {
  switch (map) {
    case 'lodge':
      return (
        <>
          <section className="guide-sec">
            <h3>여기서 시작해요</h3>
            <p>아래쪽 <b>문</b>으로 나가면 눈 덮인 마을이에요. 마을에서 카페, 아이스링크, 음악 감상 공간, 대화의 집으로 갈 수 있어요.</p>
            <p>벽난로 앞에서 <kbd>E</kbd>로 불을 쬐고, 소파에서 <kbd>E</kbd>로 앉을 수 있어요.</p>
            <PeopleClick />
          </section>
          <section className="guide-sec">
            <h3>⌨ 조작법</h3>
            <p>이동 <kbd>WASD</kbd>·방향키 · 달리기 <kbd>Shift</kbd> · 상호작용 <kbd>E</kbd> · 채팅 <kbd>Enter</kbd> · 감정표현 <kbd>1</kbd>~<kbd>6</kbd> · 닫기 <kbd>Esc</kbd></p>
          </section>
          <section className="guide-sec solo">
            <h3>🖥 혼자 시험할 때</h3>
            <p>탭을 하나 더 열어 다른 닉네임으로 입장하면 두 사람으로 모든 기능을 해 볼 수 있어요.</p>
          </section>
        </>
      );
    case 'town':
      return (
        <>
          <section className="guide-sec">
            <h3>💌 대화의 집 · 1:1 대화 신청 (핵심 기능)</h3>
            <ol>
              <li>마을 왼쪽 <b>초록 지붕 하트 집</b> 앞에서 <kbd>E</kbd> → 지금 접속한 사람 목록. 태그가 많이 겹치는 사람이 위에 있어요.</li>
              <li>이름을 눌러 프로필을 보고 <b>[💌 대화 신청]</b> → 상대 화면에 30초 동안 <b>수락 / 거절</b> 창이 떠요.</li>
              <li>수락하면 두 사람 모두에게 <b>분홍 화살표</b>가 떠서 대화의 집으로 안내해요. 집 앞에서 <kbd>E</kbd>로 들어가요.</li>
            </ol>
            <p className="guide-try">해 보기: 탭 A에서 신청 → 탭 B로 바꿔 30초 안에 수락 → 두 탭 모두 화살표를 따라 집으로</p>
          </section>
          <section className="guide-sec">
            <h3>☃ 눈 놀이</h3>
            <ul>
              <li><kbd>Space</kbd>를 누른 채 걸으면 눈을 굴려요. 1초 넘게 굴리면 눈덩이 1개, 10초면 눈사람이 생겨요.</li>
              <li><kbd>Space</kbd>를 짧게 톡 누르면 보는 방향(앞사람 쪽)으로 눈덩이를 던져요.</li>
              <li>눈덩이가 없을 때 눈사람 옆에서 <kbd>Space</kbd> 10번이면 부서져요.</li>
            </ul>
          </section>
          <section className="guide-sec">
            <h3>🎄 그 밖에</h3>
            <p>광장의 소원 트리 앞에서 <kbd>E</kbd>로 장식과 메시지를 남겨요. 건물 문으로 카페·아이스링크·음악 감상 공간에 들어가요.</p>
            <PeopleClick />
          </section>
        </>
      );
    case 'cafe':
      return (
        <>
          <section className="guide-sec">
            <h3>☕ 테이블에 앉아 대화하기</h3>
            <ol>
              <li>테이블 앞에서 <kbd>E</kbd>로 앉아요. 테이블 채팅은 같은 테이블 사람들에게만 보여요.</li>
              <li>두 명 이상 앉으면 먼저 앉은 사람이 <b>방장 👑</b>이 되어 진행 방식을 골라요.</li>
              <li><b>⚖️ 밸런스 게임</b>: 30초 동안 둘 중 하나를 골라요. 누가 몇 표인지는 <b>투표가 끝난 뒤에 공개</b>돼요.</li>
              <li><b>🎁 주제 추천</b>: 가벼운 질문부터 깊은 질문까지 대화 주제 카드를 받아요.</li>
            </ol>
            <p className="guide-try">해 보기: 두 탭 모두 같은 테이블에 앉기 → 방장 탭에서 밸런스 게임 → 두 탭에서 투표 → 30초 뒤 결과</p>
          </section>
          <section className="guide-sec">
            <h3>그 밖에</h3>
            <p>카운터에서 <kbd>E</kbd>로 커피를 주문하고, 일어날 때는 <kbd>E</kbd> 또는 [일어나기]를 눌러요.</p>
          </section>
        </>
      );
    case 'dj':
      return (
        <section className="guide-sec">
          <h3>🎧 같은 노래를 함께 듣기</h3>
          <p>오른쪽 위 <b>채널 선택</b>에서 채널을 고르면, 같은 채널을 고른 사람끼리 같은 노래를 같은 순간에 들어요. 이름 앞의 ♪ 색이 그 사람의 채널이에요.</p>
          <p>소리가 안 들리면 오른쪽 위 🔊 버튼과 볼륨을 확인해 주세요.</p>
          <p className="guide-try">해 보기: 두 탭에서 같은 채널을 고르고 같은 곡이 나오는지 확인</p>
        </section>
      );
    case 'rink':
      return (
        <section className="guide-sec">
          <h3>⛸ 스케이트와 기술</h3>
          <ol>
            <li>입구의 <b>스케이트 빌리기</b>에서 <kbd>E</kbd>를 눌러 스케이트를 신어요.</li>
            <li>얼음 위에서 <kbd>Space</kbd> 점프 · <kbd>Z</kbd> 회전 · <kbd>X</kbd> 비행기 · <kbd>C</kbd> 기지개 · <kbd>V</kbd> 백조</li>
            <li>다른 사람이 쓰는 기술도 내 화면에 똑같이 보여요.</li>
          </ol>
          <p>핫초코 코너에서 <kbd>E</kbd>로 핫초코도 받을 수 있어요.</p>
          <p className="guide-try">해 보기: 두 탭에서 링크에 들어가 한쪽에서 기술 → 다른 탭에서 보이는지 확인</p>
        </section>
      );
    case 'house':
      return (
        <section className="guide-sec">
          <h3>💌 둘만의 방</h3>
          <ul>
            <li>대화 신청을 수락한 두 사람만 들어오는 방이에요. 채팅도 두 사람에게만 보여요.</li>
            <li>오른쪽 아래 패널의 <b>겹치는 태그 버튼</b>을 누르면, 그 태그로 만든 질문이 두 사람 화면 가운데에 똑같이 떠요. 겹치는 태그가 없으면 [🎲 아무 주제]를 눌러요.</li>
            <li>두 사람이 모두 들어왔다가 한 명이 문으로 나가면 대화가 끝나요. 그다음엔 새 상대에게 신청할 수 있어요.</li>
          </ul>
        </section>
      );
  }
}

/** 게임 안: 지금 있는 장소의 설명만 */
export function PlaceGuideModal({ map, onClose }: { map: MapId; onClose(): void }) {
  return (
    <Modal title={`📖 ${PLACE_TITLE[map]} 설명서`} onClose={onClose}>
      <PlaceBody map={map} />
    </Modal>
  );
}
