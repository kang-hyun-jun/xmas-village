/** 기능 설명서: 입장 화면과 게임 안 ❔ 도움말에서 열 수 있다. 컴퓨터 한 대로 둘이 하는 기능을 시험하는 법을 맨 앞에 둔다. */
export function GuideModal({ onClose }: { onClose(): void }) {
  return (
    <div className="modal-bg guide-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal guide">
        <div className="modal-head">
          <span className="pill">📖 스노우 카페 빌리지 기능 설명서</span>
          <button type="button" className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="guide-body">
          <p className="guide-lead">
            혼자 보내는 크리스마스, 모르는 사람과도 <b>어색하지 않게 좋은 대화</b>를 나눌 수 있게 돕는 마을이에요.
            태그로 통하는 사람을 찾고, 대화 주제를 받아 이야기를 시작해요.
          </p>

          <section className="guide-sec solo">
            <h3>🖥 컴퓨터 한 대로 시험해 보는 법</h3>
            <ol>
              <li>이 페이지를 <b>브라우저 탭(또는 창) 두 개</b>로 여세요. 탭마다 다른 사람으로 입장돼요.</li>
              <li>두 탭에서 <b>다른 닉네임</b>으로, 태그를 <b>2~3개 겹치게</b> 골라 입장하세요. (예: A는 #영화 #고양이 #음악, B는 #영화 #고양이 #여행)</li>
              <li>창 두 개를 화면 양쪽에 나란히 두면 두 사람 화면을 한눈에 볼 수 있어요. 조작하기 전에 해당 창의 게임 화면을 한 번 클릭하세요.</li>
              <li>서버가 쉬고 있었다면 첫 입장에 30초쯤 걸릴 수 있어요.</li>
            </ol>
          </section>

          <section className="guide-sec">
            <h3>🏷 1. 프로필과 태그 · 비슷한 사람은 초록색</h3>
            <p>입장할 때 한 줄 소개와 나를 표현하는 태그 3~5개를 골라요. <b>🔮 성향 테스트</b>(질문 8개)에 답하면 AI(Gemini)가 답변을 읽고 어울리는 태그와 이유를 추천해 줘요. 다른 사람의 이름 색이 나와 태그가 얼마나 겹치는지 알려 줘요.</p>
            <p><span className="guide-close2">진한 초록</span> 3개 이상 겹침 · <span className="guide-close1">연한 초록</span> 1~2개 · 흰색 겹치는 태그 없음</p>
            <p><b>다른 사람을 클릭</b>하면 그 사람의 프로필(소개, 태그, 겹치는 태그)을 보고 바로 대화를 신청할 수 있어요. 오른쪽 아래에는 내 프로필이 보여요.</p>
            <p className="guide-try">해 보기: 탭 A에서 탭 B의 캐릭터를 클릭 → 프로필 확인</p>
          </section>

          <section className="guide-sec">
            <h3>💌 2. 대화의 집 · 1:1 대화 신청 (핵심 기능)</h3>
            <ol>
              <li>오두막 문으로 나가 마을 왼쪽의 <b>초록 지붕 하트 집</b> 앞에서 <kbd>E</kbd>를 누르면 지금 접속한 사람 목록이 떠요. 태그가 많이 겹치는 사람이 위에 있어요.</li>
              <li>이름을 눌러 프로필을 보고 <b>[💌 대화 신청]</b>을 누르면, 상대 화면에 30초 동안 <b>수락 / 거절</b> 창이 떠요.</li>
              <li>수락하면 두 사람 모두에게 <b>대화의 집으로 가는 분홍 화살표</b>가 떠요.</li>
              <li>집에 들어가면 둘만의 방이에요. 채팅은 두 사람에게만 보이고, <b>두 사람이 겹치는 태그 버튼</b>을 누르면 그 태그로 만든 질문이 두 사람 화면 가운데에 똑같이 떠요.</li>
              <li>두 사람이 모두 들어왔다가 한 명이 나오면 대화가 끝나고, 새 상대를 고를 수 있어요.</li>
            </ol>
            <p className="guide-try">해 보기: 탭 A에서 신청 → 탭 B로 바꿔 30초 안에 수락 → 두 탭 모두 화살표 따라 집으로 → 태그 버튼 누르기</p>
          </section>

          <section className="guide-sec">
            <h3>☕ 3. 카페 테이블 · 방장과 대화 주제</h3>
            <ol>
              <li>마을의 카페에 들어가 테이블 앞에서 <kbd>E</kbd>로 앉아요. 테이블 채팅은 같은 테이블 사람들에게만 보여요.</li>
              <li>두 명 이상 앉으면 먼저 앉은 사람이 <b>방장 👑</b>이 되어 진행 방식을 골라요.</li>
              <li><b>밸런스 게임</b>: 30초 동안 둘 중 하나를 골라요. 누가 몇 표인지는 <b>투표가 끝난 뒤에 공개</b>돼요.</li>
              <li><b>주제 추천</b>: 가벼운 질문부터 깊은 질문까지 대화 주제 카드를 받아요.</li>
            </ol>
            <p className="guide-try">해 보기: 두 탭 모두 같은 테이블에 앉기 → 방장 탭에서 밸런스 게임 → 두 탭에서 투표 → 30초 뒤 결과</p>
          </section>

          <section className="guide-sec">
            <h3>❄ 4. 함께 노는 공간 (모두 실시간으로 함께 보여요)</h3>
            <ul>
              <li><b>마을 눈놀이</b>: <kbd>Space</kbd>를 누른 채 걸으면 눈을 굴려 눈덩이를 만들고(10초면 눈사람), <kbd>Space</kbd>를 짧게 톡 누르면 앞으로 던져요.</li>
              <li><b>아이스링크</b>: 스케이트를 빌린 뒤 얼음 위에서 <kbd>Space</kbd> 점프, <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>V</kbd> 기술. 다른 사람의 기술도 똑같이 보여요.</li>
              <li><b>음악 감상 공간</b>: 같은 채널을 고른 사람끼리 같은 노래를 동시에 들어요.</li>
              <li><b>소원 트리</b>: 마을 광장 트리에 장식과 메시지를 남겨요.</li>
            </ul>
          </section>

          <section className="guide-sec">
            <h3>⌨ 조작법</h3>
            <p>이동 <kbd>WASD</kbd>·방향키 · 달리기 <kbd>Shift</kbd> · 상호작용 <kbd>E</kbd> · 채팅 <kbd>Enter</kbd> · 감정표현 <kbd>1</kbd>~<kbd>6</kbd> · 닫기 <kbd>Esc</kbd> · 사람 클릭: 프로필</p>
          </section>
        </div>
        <button type="button" className="btn primary" onClick={onClose}>알겠어요, 시작할게요!</button>
      </div>
    </div>
  );
}
