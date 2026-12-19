# API 명세

> 이 문서가 프론트/백엔드 사이의 기준이다. 바뀌면 여기부터 고친다.
> 상태: 아래 전부 구현됨 (Spring Boot 백엔드). 프론트의 `frontend/server`(Node) 를 대체한다.

- REST 기본 주소: 로컬 `http://localhost:8080`, 배포 `https://<배포 주소>`
- WebSocket 주소: 로컬 `ws://localhost:8080/ws?token=...`, 배포 `wss://<배포 주소>/ws?token=...`
- **Socket.IO 가 아니라 순수 WebSocket** 이다. 브라우저 기본 `new WebSocket(url)` 을 쓴다.
- 모든 본문은 JSON (`Content-Type: application/json`). 시간은 ISO-8601 문자열(`createdAt`, `sentAt`) 또는 epoch ms(`serverTime`).

## 흐름 요약

1. `POST /api/guests` 로 입장 → `token` 받기
2. `GET /api/ornaments` 로 트리 장식 불러오기
3. `new WebSocket(".../ws?token=" + token)` → `welcome` 수신
4. `join_zone` (스폰 맵 `lodge`) → `zone_state` 로 같은 방 사람들 받기
5. 이동은 `move`, 맵 이동은 다시 `join_zone`, 장식 달기는 `POST /api/ornaments`

## 공통 에러 형식 (REST)

```json
{ "error": "NICKNAME_INVALID", "message": "닉네임은 1~8자여야 합니다." }
```

| HTTP | error | 의미 |
|---|---|---|
| 400 | `INVALID_REQUEST` | 본문이 JSON 이 아님 |
| 400 | `NICKNAME_INVALID` | 닉네임이 1~8자가 아니거나 `#` 포함 |
| 400 | `AVATAR_INVALID` | avatar / acc 값이 목록에 없음 |
| 400 | `BANNED_WORD` | 금칙어 포함 |
| 400 | `INVALID_KIND` | 장식 kind 가 목록에 없음 |
| 400 | `TEXT_INVALID` | 장식 메시지가 1~80자가 아님 |
| 401 | `UNAUTHORIZED` | 토큰 없음 / 잘못된 토큰 |
| 429 | `TOO_FAST` | 장식을 8초 안에 또 달려고 함 |

글자 수는 앞뒤 공백을 뺀 뒤, 이모지도 1자로 센다.

---

## REST

### GET /api/health
서버 상태 확인 (Render 헬스 체크용, 시연 전 서버 깨우기용).

응답 `200`
```json
{ "status": "ok" }
```

### POST /api/guests
게스트로 입장. 로그인 없음.

요청
```json
{ "nickname": "산타", "avatar": "blue", "acc": "scarf", "tags": ["영화", "고양이", "야행성"], "bio": "붕어빵은 팥파예요" }
```
- `nickname`: 1~8자, 필수. `#` 은 쓸 수 없다. 금칙어 포함 시 400
- `tags`: 프로필 태그, 아래 목록에서 최대 5개 (생략 가능, 화면에서는 3~5개 고르게 한다). 목록에 없으면 400 `TAG_INVALID`
  - `영화` `드라마` `음악` `게임` `독서` `운동` `여행` `요리` `사진` `그림` `카페투어` `맛집` `고양이` `강아지` `아이돌` `애니` `집콕` `야행성` `아침형` `수다쟁이` `경청러` `연말회고` `새해다짐` `크리스마스덕후`
- `bio`: 한 줄 소개, 0~40자 (생략 가능). 금칙어 포함 시 400
- `avatar`: 캐릭터 색. `blue` | `orange` | `yellow` | `pink` | `green` | `purple` | `snow` (필수)
- `acc`: 액세서리. `none` | `glasses` | `scarf` (생략하면 `none`)

응답 `200`
```json
{
  "userId": 12,
  "token": "8f3c2a1e-....",
  "nickname": "산타#2",
  "avatar": "blue",
  "acc": "scarf",
  "tags": ["영화", "고양이", "야행성"],
  "bio": "붕어빵은 팥파예요"
}
```
- 같은 닉네임이 이미 접속 중이면 `#2`, `#3` ... 을 붙여 돌려준다. 화면에는 응답의 `nickname` 을 쓴다.
  - "접속 중" = WebSocket 이 연결되어 있거나, 입장(POST) 후 2분이 지나지 않음.
- `token` 은 이후 REST(`Authorization: Bearer <token>`)와 WebSocket(`?token=`)에 사용한다.

### POST /api/profile/suggest-tags
입장 전 성향 질문(질문은 프론트에 고정)에 대한 답을 보내면 태그 3~5개를 추천한다. 토큰 불필요.
서버가 Gemini(`GEMINI_API_KEY`, 모델 `GEMINI_MODEL`, 기본 `gemini-3.5-flash-lite`)에게 답만 보내 태그 목록 안에서 고르게 한다.
키가 없거나 8초 안에 답이 없거나 이상한 답이 오면, 선택지마다 붙여 보낸 `hints` 를 세어 추천한다 (`source: "rule"`).

요청
```json
{ "answers": [
  { "question": "크리스마스 이브에 나는?", "answer": "이불 속 영화 정주행", "hints": ["영화", "집콕"] }
] }
```
- answers 1~12개, question/answer 각 1~100자. hints 는 태그 목록 밖이면 무시.

응답 200
```json
{ "tags": [ { "tag": "영화", "reason": "이불 속 영화 정주행을 골라서요" } ],
  "summary": "조용한 밤을 사랑하는 영화 애호가",
  "source": "ai" }
```
- tags 는 최대 5개 (보통 3개 이상). summary 는 AI 일 때만 있고 규칙 기반이면 null.
- 에러: 400 `ANSWERS_INVALID`

### GET /api/ornaments
트리 장식 목록 (방과 무관하게 전체 공유). 최신 400개를 오래된 순으로.

응답 `200`
```json
[
  {
    "id": 1,
    "kind": "stocking",
    "text": "메리 크리스마스!",
    "nickname": "산타",
    "avatar": "blue",
    "u": -0.21,
    "v": 0.64,
    "createdAt": "2026-12-24T21:03:11Z"
  }
]
```
- `u`: 트리 위 가로 위치 -0.5..0.5 (그 높이의 트리 폭 기준), `v`: 세로 위치 0(위)..1(아래). 서버가 정한다.

### POST /api/ornaments
트리에 장식 달기. 헤더 `Authorization: Bearer <token>` 필수. 한 사람당 8초에 1개.

요청
```json
{ "kind": "bell", "text": "다들 따뜻한 밤 되세요" }
```
- `kind`: `ball` | `gold` | `bell` | `candy` | `gift` | `bow` | `stocking` | `candle` | `wreath`
- `text`: 1~80자

응답 `201`: `GET /api/ornaments` 의 항목 하나와 같은 형식.
성공하면 모든 WebSocket 접속자(보낸 사람 포함)에게 `ornament_added` 가 전송된다.

---

## WebSocket

- 연결: `ws(s)://<주소>/ws?token=<token>`
- 토큰이 없거나 잘못되면 핸드셰이크가 401 로 거부된다 (연결 자체가 안 됨).
- 같은 토큰으로 새로 연결하면 이전 연결은 서버가 닫는다 (close code `4000`).
- 연결 직후에는 어느 방에도 없다. `join_zone` 을 보내야 방에 배정된다.
- 메시지는 모두 JSON 텍스트, `type` 필드로 구분한다.

### 구역(맵)과 방

| zone | 설명 | 방 정원(기본) |
|---|---|---|
| `lodge` | 벽난로 오두막 (스폰) | 20 |
| `town` | 눈 덮인 마을 (가운데 트리 광장) | 20 |
| `cafe` | 카페 (4인 테이블 5개) | 20 |
| `dj` | DJ 라운지 | 6 |
| `rink` | 아이스링크 | 20 |
| `house` | 둘만의 집 (대화 신청이 수락된 두 사람만) | 2 |

- 정원이 차도 거부하지 않는다. 같은 구역에서 번호가 가장 작은 빈자리 있는 방에 배정, 모두 차면 새 방(cafe 2, cafe 3 ...)을 만든다.
- 빈 방은 삭제하되 1번 방은 유지한다.
- 이동·채팅·감정표현·접속자 목록은 **같은 방 안에서만** 공유된다. 채팅은 저장하지 않는다 (들어오기 전 채팅은 볼 수 없음).
- 한 사용자는 동시에 한 방에만 있다. 다른 구역에 `join_zone` 하면 이전 방에서는 자동으로 나간다.
- 이미 들어가 있는 구역에 다시 `join_zone` 하면 방과 위치는 그대로이고 `zone_state` 만 다시 온다.
- 연결이 끊기면 자동으로 방에서 나간다. 단 배포 서버(Render)에서는 끊김이 반영되기까지 약 10초 걸린다. 창을 닫거나 연결을 끊기 직전(`beforeunload` 등)에 `leave_zone` 을 보내면 바로 반영된다.
- 정원은 `application.yml` 의 `app.zones.capacity` 로 바꿀 수 있다.

### 클라이언트 → 서버

| type | 본문 | 설명 |
|---|---|---|
| `join_zone` | `{ "type": "join_zone", "zone": "cafe", "x": 120, "y": 200 }` | 구역 입장/이동. `x`,`y` 는 도착 위치 (생략 시 100). 앉기 해제, `dj` 가 아니면 채널 0 |
| `leave_zone` | `{ "type": "leave_zone" }` | 방에서 나가기. 나에게는 응답 없음 |
| `move` | `{ "type": "move", "x": 130, "y": 205, "dir": "left", "moving": true, "sit": false }` | 위치 갱신. `x`,`y` 는 0~4000. `dir`: `down`/`up`/`left`/`right`. 방에 없으면 무시 |
| `chat` | `{ "type": "chat", "text": "안녕하세요" }` | 1~80자. 0.5초에 1개, 5초에 5개까지 |
| `emote` | `{ "type": "emote", "emote": "heart" }` | `sparkle`/`steam`/`note`/`sleep`/`heart`/`wow`. 3초에 4개까지 (넘으면 조용히 무시) |
| `trick` | `{ "type": "trick", "trick": "spin" }` | 아이스링크 기술. `jump`/`spin`/`airplane`/`stretch`/`swan`. `rink` 구역에서만, 감정표현과 같은 제한 (3초에 4개, 넘으면 조용히 무시) |
| `dj_channel` | `{ "type": "dj_channel", "channel": 2 }` | 0(없음)~3. `dj` 구역에 있을 때만 |
| `time` | `{ "type": "time" }` | 서버 시계 맞추기. `time` 으로 응답 |
| `table_sit` | `{ "type": "table_sit", "table": 2, "seat": 1 }` | 카페 테이블(1~5)에 앉기. `seat`(0~3)는 원하는 자리, 비어 있지 않거나 생략하면 빈 첫 자리. `table_sit_result` 로 응답 |
| `table_leave` | `{ "type": "table_leave" }` | 테이블에서 일어나기. 카페를 나가거나 연결이 끊겨도 자동으로 일어남 |
| `table_chat` | `{ "type": "table_chat", "text": "안녕하세요" }` | 같은 테이블 사람끼리만. 규칙은 `chat` 과 같음 (80자, 도배 방지 공유) |
| `table_mode` | `{ "type": "table_mode", "mode": "balance" }` | **방장만**. `balance`(밸런스 게임) 또는 `topic`(주제 추천)을 골라 새 카드 받기. 2명 이상일 때만. 다시 보내면 새 카드. `table_mode_result` 로 응답 |
| `table_vote` | `{ "type": "table_vote", "choice": 0 }` | 밸런스 게임 투표 (0 또는 1). 마감(`deadline`) 전까지 다시 보내면 바뀜, 마감 뒤에는 무시 |
| `snow_roll` | `{ "type": "snow_roll", "size": 3.5 }` | 눈 굴리는 중 (굴린 초, 0 = 멈춤). `town` 에서만. 0.2초에 1개까지 (넘으면 조용히 무시, 0 은 항상 받음) |
| `snowman_make` | `{ "type": "snowman_make", "x": 254, "y": 429 }` | 눈사람 만들기 (10초 굴린 자리). `town` 에서만, 한 사람 8초에 1개, 방마다 최대 40개 |
| `snowman_hit` | `{ "type": "snowman_hit", "id": 7 }` | 눈사람 치기. 10번이면 부서짐. 한 사람 0.08초에 1번까지 |
| `snow_throw` | `{ "type": "snow_throw", "x": 200, "y": 430, "tx": 320, "ty": 410 }` | 눈덩이 던지기 (출발 → 도착 지점). `town` 에서만, 0.25초에 1개까지 |
| `snow_hit` | `{ "type": "snow_hit", "target": 15 }` | 내가 던진 눈덩이가 `target` 에 맞음. 같은 방 사람만, 0.25초에 1개까지 |

### 서버 → 클라이언트

#### welcome
연결 직후 나에게.
```json
{ "type": "welcome", "userId": 12, "nickname": "산타#2", "serverTime": 1766610191000, "online": 7 }
```

#### online
누가 연결하거나 끊길 때 전원에게 (전체 접속자 수).
```json
{ "type": "online", "count": 8 }
```

#### zone_state
내 방에 누가 들어오거나 나갈 때마다 그 방 전원에게 (나 포함). 방 사람 목록 전체가 오므로 이걸로 화면의 캐릭터 목록을 다시 맞춘다.
```json
{
  "type": "zone_state",
  "zone": "cafe",
  "room": 2,
  "capacity": 4,
  "count": 2,
  "users": [
    { "userId": 12, "nickname": "산타#2", "avatar": "blue", "acc": "scarf", "tags": ["영화", "고양이"],
      "x": 120, "y": 200, "dir": "down", "moving": false, "sit": false, "channel": 0 },
    { "userId": 15, "nickname": "루돌프", "avatar": "pink", "acc": "none",
      "x": 88, "y": 140, "dir": "left", "moving": false, "sit": true, "channel": 0 }
  ]
}
```

#### player_moved
같은 방의 다른 사람이 `move` 를 보내면 (보낸 사람 제외).
```json
{ "type": "player_moved", "userId": 15, "x": 130, "y": 205, "dir": "left", "moving": true, "sit": false }
```

#### player_emote
같은 방의 다른 사람이 감정표현 (보낸 사람 제외).
```json
{ "type": "player_emote", "userId": 15, "emote": "heart" }
```

#### player_trick
아이스링크에서 같은 방의 다른 사람이 기술 사용 (보낸 사람 제외). 받으면 그 사람 아바타에 기술 동작을 재생.
```json
{ "type": "player_trick", "userId": 15, "trick": "spin" }
```
아이스링크 위치는 다른 구역과 똑같이 `move` / `player_moved` 로 맞춘다.

#### player_updated
DJ 채널 변경 (같은 방 전원, 나 포함).
```json
{ "type": "player_updated", "userId": 15, "channel": 2 }
```

#### chat
같은 방 전원(보낸 사람 포함)에게.
```json
{ "type": "chat", "userId": 12, "nickname": "산타#2", "avatar": "blue",
  "text": "안녕하세요", "system": false, "sentAt": "2026-12-24T21:10:02Z" }
```
입장/퇴장 안내는 `system: true` 로 온다 (`userId`, `nickname`, `avatar` 없음).
```json
{ "type": "chat", "system": true, "text": "루돌프님이 들어왔어요", "sentAt": "2026-12-24T21:10:05Z" }
```

#### time
`time` 요청에 대한 응답.
```json
{ "type": "time", "serverTime": 1766610191234 }
```

### 카페 테이블

- 카페 방마다 4인 테이블 5개 (방이 나뉘면 방마다 따로).
- **방장**: 테이블에 가장 먼저 앉은 사람. 방장이 일어나면 다음으로 오래 앉아 있던 사람이 방장이 된다.
- 2명 이상 앉으면 방장이 `table_mode` 로 대화 방식을 고른다. 고르기 전에는 카드가 없다.
  - `balance` 밸런스 게임: 카드가 나오고 **30초 안에** 투표. 마감되면 `closed: true` 로 결과가 오고 테이블 채팅에 결과 안내.
  - `topic` 주제 추천: 시간 제한 없음. 방장이 `table_mode` 를 다시 보내면 다음 카드.
- 1명 이하가 되면 카드와 방식이 초기화된다 (`topic: null`, `mode: null`).
- 주제는 대화가 10개 쌓일 때마다 깊어진다 (depth 1→3).
- 카페에 들어오면 `zone_state.tables` 로 모든 테이블 자리 상태를, `zone_state.tableHosts` 로 테이블별 방장을 받는다.

#### table_sit_result
`table_sit` 에 대한 응답 (나에게만).
```json
{ "type": "table_sit_result", "ok": true, "table": 2, "seat": 1, "error": null }
{ "type": "table_sit_result", "ok": false, "table": 2, "seat": null, "error": "자리가 꽉 찼어요 (4/4)" }
```
error 예: `"카페 안에서만 앉을 수 있어요"`, `"없는 테이블이에요"`, `"자리가 꽉 찼어요 (4/4)"`

#### table_state
누가 앉거나 일어나면 같은 카페 방 전원에게. `seats` 는 4칸, 빈자리는 `null`.
```json
{ "type": "table_state", "table": 2,
  "seats": [ null, { "userId": 12, "nickname": "산타#2", "avatar": "blue" }, null, null ],
  "host": 12 }
```
`host` 는 방장 `userId` (아무도 없으면 `null`).
카페의 `zone_state` 에는 전체 테이블이 들어 있다:
```json
"tables": { "1": [null, null, null, null], "2": [null, { "userId": 12, "nickname": "산타#2", "avatar": "blue" }, null, null], "3": [...], "4": [...], "5": [...] },
"tableHosts": { "1": null, "2": 12, "3": null, "4": null, "5": null }
```

#### table_chat
같은 테이블 사람들에게. 앉기/일어나기/주제 변경 안내는 `system: true`.
```json
{ "type": "table_chat", "table": 2, "userId": 12, "nickname": "산타#2", "avatar": "blue",
  "text": "저는 핫초코요", "system": false, "sentAt": "2026-12-24T21:10:02Z" }
{ "type": "table_chat", "table": 2, "system": true, "text": "🎁 대화 주제가 도착했어요", "sentAt": "2026-12-24T21:10:05Z" }
```

#### table_topic
카드가 바뀌거나, 투표가 바뀌거나, 투표가 마감되거나, 내가 카드가 있는 테이블에 앉을 때. 1명 이하가 되면 `topic: null`.
```json
{ "type": "table_topic", "table": 2, "mode": "balance",
  "topic": { "id": "t47", "cat": "balance", "depth": 1, "text": "겨울 데이트라면?", "options": ["눈사람 만들기", "썰매 타기"] },
  "votes": [1, 0], "deadline": 1766610221000, "closed": false, "changedAt": 1766610191000 }
```
- `mode`: `balance` | `topic` | `null`(아직 안 고름)
- `deadline`: 밸런스 게임 투표 마감 시각 (서버 시계 ms, `time` 으로 맞춘 시계와 비교해 남은 초 표시). 주제 추천은 `null`.
- `closed`: 투표가 마감됐으면 `true` (이후 투표는 무시).
- `cat`: `ice`(가벼운 첫인사) | `year`(연말 돌아보기) | `xmas`(크리스마스 취향) | `goal`(내년 목표) | `balance`(밸런스 게임)
- `options` 는 밸런스 게임일 때만 있다. `votes` 는 [0번 표 수, 1번 표 수].

#### table_mode_result
`table_mode` 에 대한 응답 (나에게만).
```json
{ "type": "table_mode_result", "ok": false, "error": "방장만 고를 수 있어요" }
```
error 예: `"방장만 고를 수 있어요"`, `"두 명 이상 앉으면 고를 수 있어요"`, `"테이블에 앉은 뒤 고를 수 있어요"`

### 프로필, 대화 신청, 둘만의 집

흐름: 마을의 "대화의 집" 앞에서 플레이어 목록(`players`) → 프로필과 태그를 보고 `talk_request` → 상대 화면에 수락/거절(`talk_request`) → 수락(`talk_respond`) 하면 두 사람에게 `talk_matched` (집 번호) → 각자 집으로 이동해 `join_zone {zone:"house"}` → 같은 집(방)에 둘만 들어감 → 겹치는 태그 버튼으로 `house_topic`.

- 닉네임 색: 프론트가 내 태그와 상대 태그(`zone_state.users[].tags`, `players_result`)의 유사도로 칠한다. 서버는 태그만 준다.
- 집 안의 채팅은 일반 `chat` 을 쓴다 (방이 둘만의 것이라 둘에게만 간다).
- 한 사람은 답을 기다리는 신청을 하나만 보낼 수 있고, 신청은 30초 뒤 만료된다.
- 연결이 끝나는 경우: ① 두 사람 모두 집에 들어갔다가 한 명이 나오면 (두 사람 모두에게 `talk_ended`, `reason: "finished"`) ② 둘 중 한 명이 다른 사람과 새로 이어지거나 접속이 끊기면 (남은 사람에게 `talk_ended`). 끝나면 새 상대에게 다시 신청할 수 있다.

| type | 예시 | 설명 |
|---|---|---|
| `players` | `{ "type": "players" }` | 접속 중인 다른 사람 목록 요청 → `players_result` |
| `talk_request` | `{ "type": "talk_request", "to": 15 }` | 대화 신청 → `talk_request_result` |
| `talk_respond` | `{ "type": "talk_respond", "requestId": 3, "accept": true }` | 받은 신청에 답 → `talk_respond_result` |
| `house_topic` | `{ "type": "house_topic", "tag": "고양이" }` | 집 안에서만. 그 태그의 질문을 두 사람에게. `tag` 를 비우면 두 사람 태그 중 아무거나. 2초 안에 다시 보내면 무시 |
| `join_zone` | `{ "type": "join_zone", "zone": "house", "x": 128, "y": 150 }` | 이어진 상대가 없으면 `error` `NOT_MATCHED` |

#### players_result
```json
{ "type": "players_result", "partner": 15,
  "players": [ { "userId": 15, "nickname": "루돌프", "avatar": "pink", "acc": "none",
                 "tags": ["영화", "고양이"], "bio": "붕어빵은 팥파", "zone": "cafe" } ] }
```
`partner`: 지금 이어져 있는 상대 `userId` (없으면 `null`). `zone`: 지금 있는 구역 (방 밖이면 `null`).

#### talk_request_result / talk_request / talk_declined
```json
{ "type": "talk_request_result", "ok": true, "error": null, "requestId": 3, "to": 15 }
{ "type": "talk_request", "requestId": 3, "expiresAt": 1766610221000,
  "from": { "userId": 12, "nickname": "산타#2", "avatar": "blue", "acc": "scarf", "tags": ["영화"], "bio": "" } }
{ "type": "talk_declined", "userId": 15, "nickname": "루돌프" }
```
error 예: `"답을 기다리는 신청이 있어요"`, `"상대가 먼저 신청했어요. 수락해 보세요!"`, `"이미 함께 대화하기로 했어요..."`, `"지금 접속해 있지 않은 사람이에요"`

#### talk_respond_result / talk_matched / talk_ended
```json
{ "type": "talk_respond_result", "ok": false, "error": "신청이 만료됐거나 취소됐어요" }
{ "type": "talk_matched", "house": 4, "partner": { "userId": 15, "nickname": "루돌프", "avatar": "pink", "acc": "none", "tags": ["영화", "고양이"], "bio": "" } }
{ "type": "talk_ended", "userId": 15, "nickname": "루돌프", "reason": "finished" }
```
`talk_matched` 는 두 사람 모두에게 (각자 상대 프로필).

#### house_topic
```json
{ "type": "house_topic", "tag": "고양이", "text": "고양이 이름을 짓는다면 뭐라고 할래요?", "userId": 12, "nickname": "산타#2" }
```

### 눈 놀이 (town)

- `town` 구역의 방마다 눈사람 목록을 서버가 가진다 (메모리, 재시작하면 사라짐).
- 눈사람은 만든 지 **10분** 뒤 녹아서 사라진다 (`snowman_removed`, `reason: "melted"`). 클라이언트는 마지막 1분 동안 줄어드는 모습을 그린다.
- 누구든 `snowman_hit` 10번이면 부서진다 (`reason: "broken"`).
- 눈덩이 개수(최대 5개)는 클라이언트가 센다. 서버는 던지기·맞기를 같은 방에 전달만 한다. 맞은 사람은 1.5초 동안 절반 속도 (클라이언트 처리).
- `town` 에 들어오면 `zone_state.snowmen` 으로 지금 있는 눈사람을 받는다.

`zone_state` (town 일 때 추가):
```json
{ "snowmen": [ { "id": 7, "x": 254, "y": 429, "hits": 3, "createdAt": 1766610191000 } ] }
```

#### player_rolling
같은 방의 다른 사람이 굴리는 중 (보낸 사람 제외). `size` 0 이면 멈춤.
```json
{ "type": "player_rolling", "userId": 15, "size": 3.5 }
```

#### snowman_added
눈사람이 생기면 그 방 전원에게 (만든 사람 포함).
```json
{ "type": "snowman_added", "userId": 15, "snowman": { "id": 7, "x": 254, "y": 429, "hits": 0, "createdAt": 1766610191000 } }
```

#### snowman_state
눈사람이 맞으면 그 방 전원에게 (친 사람 포함).
```json
{ "type": "snowman_state", "id": 7, "hits": 4 }
```

#### snowman_removed
부서지거나 녹으면 그 방 전원에게.
```json
{ "type": "snowman_removed", "id": 7, "reason": "broken" }
```

#### snow_thrown
같은 방의 다른 사람이 던짐 (보낸 사람 제외).
```json
{ "type": "snow_thrown", "userId": 15, "x": 200, "y": 430, "tx": 320, "ty": 410 }
```

#### player_hit
누가 눈덩이에 맞으면 그 방 전원에게. `userId` 가 맞은 사람, `by` 가 던진 사람.
```json
{ "type": "player_hit", "userId": 12, "by": 15 }
```

#### ornament_added
누군가 장식을 달면 모든 접속자에게 (방과 무관).
```json
{ "type": "ornament_added", "ornament": { "id": 2, "kind": "bell", "text": "다들 따뜻한 밤 되세요",
  "nickname": "산타#2", "avatar": "blue", "u": 0.12, "v": 0.41, "createdAt": "2026-12-24T21:05:40Z" } }
```

#### error
```json
{ "type": "error", "code": "CHAT_TOO_FAST", "message": "잠시 후 다시 보내주세요." }
```
| code | 의미 |
|---|---|
| `INVALID_MESSAGE` | JSON 형식 오류 / 알 수 없는 type |
| `INVALID_ZONE` | 없는 zone |
| `NOT_IN_ZONE` | 방에 들어가지 않은 상태에서 chat |
| `NOT_AT_TABLE` | 테이블에 앉지 않은 상태에서 table_chat |
| `CHAT_TOO_LONG` | 80자 초과 |
| `CHAT_TOO_FAST` | 도배 방지 |
| `BANNED_WORD` | 금칙어 |

---

## 프론트(기존 Socket.IO 서버)와의 대응표

`frontend/src/game/net.ts` 를 바꿀 때 참고. 왼쪽이 기존 Node 서버 이벤트.

| 기존 (Socket.IO) | 이 백엔드 |
|---|---|
| `emit('join', {name, color, acc})` | `POST /api/guests {nickname, avatar: color, acc}` → WebSocket 연결 → `join_zone {zone: "lodge"}` |
| `on('welcome')` 의 `selfId`, `serverTime`, `online` | `welcome` (`userId`, `serverTime`, `online`) |
| `on('welcome')` 의 `tree` | `GET /api/ornaments` |
| `on('welcome')` 의 `players`, `on('mapState')` | `zone_state.users` (나 포함이므로 `userId` 로 나를 빼고 쓴다) |
| `on('welcome')` / `mapState` 의 `chat` (최근 기록) | 없음 (채팅은 저장하지 않음) |
| `on('player:join')`, `on('player:leave')` | `zone_state` (목록 전체가 다시 옴) |
| `emit('move', s)` / `on('player:move')` | `move` / `player_moved` (`id` → `userId`) |
| `emit('map', {map, x, y})` | `join_zone {zone, x, y}` (`dj` 라운지는 zone `dj`) |
| `emit('chat', text)` / `on('chat')` | `chat {text}` / `chat` (`name` → `nickname`, `color` → `avatar`, `ts` → `sentAt`) |
| `emit('emote', e)` / `on('player:emote')` | `emote {emote}` / `player_emote` |
| `emit('dj:channel', ch)` / `on('player:update')` | `dj_channel {channel}` / `player_updated` |
| `emit('tree:add', {type, message}, ack)` | `POST /api/ornaments {kind: type, text: message}` (응답이 ack 역할) |
| `on('tree:added')` | `ornament_added` (`type` → `kind`, `message` → `text`, `name` → `nickname`) |
| `emit('time', ack)` | `time` → `time` |
| `on('online')` | `online` (`count`) |
| `welcome` / `mapState` 의 `tables` | 카페 `zone_state.tables` |
| `emit('table:sit', {table, seat}, ack)` | `table_sit {table, seat}` → `table_sit_result` |
| `emit('table:leave')` | `table_leave` |
| `emit('table:chat', text)` / `on('table:chat')` | `table_chat {text}` / `table_chat` |
| (새 기능) 방장 방식 선택 | `table_mode {mode}` → `table_mode_result` |
| `emit('table:vote', choice)` | `table_vote {choice}` |
| `on('table:state')` | `table_state` (seat 의 `id`/`name`/`color` → `userId`/`nickname`/`avatar`) |
| `on('table:topic')` | `table_topic` (같은 형식) |
| 닉네임 최대 12자 | **최대 8자** (입력창 maxLength 변경 필요) |
| 플레이어 `id` (문자열 소켓 id) | `userId` (숫자) |
