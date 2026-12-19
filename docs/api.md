# API 명세 (초안)

> 이 문서가 프론트/백엔드 사이의 기준이다. 바뀌면 여기부터 고친다.
> 상태: `GET /api/health` 만 구현됨. 나머지는 2단계에서 구현 예정.

- REST 기본 주소: 로컬 `http://localhost:8080`, 배포 `https://<배포 주소>`
- WebSocket 주소: 로컬 `ws://localhost:8080/ws?token=...`, 배포 `wss://<배포 주소>/ws?token=...`
- 모든 본문은 JSON (`Content-Type: application/json`)

## 공통 에러 형식

```json
{ "error": "NICKNAME_INVALID", "message": "닉네임은 1~8자여야 합니다." }
```

| HTTP | 의미 |
|---|---|
| 400 | 입력값 오류 (길이 초과, 금칙어, 잘못된 kind 등) |
| 401 | 토큰 없음 / 잘못된 토큰 |

---

## REST

### GET /api/health
서버 상태 확인 (Render 헬스 체크용).

응답 `200`
```json
{ "status": "ok" }
```

### POST /api/guests
게스트로 입장. 로그인 없음.

요청
```json
{ "nickname": "산타", "avatar": "reindeer" }
```
- `nickname`: 1~8자, 필수. 금칙어 포함 시 400
- `avatar`: 아바타 식별자 문자열, 필수 (값 목록은 프론트와 합의)

응답 `200`
```json
{
  "userId": 12,
  "token": "8f3c2a1e-....",
  "nickname": "산타#2",
  "avatar": "reindeer"
}
```
- 같은 닉네임이 이미 접속 중이면 `#2`, `#3` ... 을 붙여 돌려준다. 화면에는 응답의 `nickname` 을 쓴다.
- `token` 은 이후 REST(`Authorization: Bearer <token>`)와 WebSocket(`?token=`)에 사용한다.

### GET /api/ornaments
트리 장식 전체 목록 (방과 무관하게 전체 공유). 오래된 순.

응답 `200`
```json
[
  {
    "id": 1,
    "kind": "star",
    "text": "메리 크리스마스!",
    "nickname": "산타",
    "avatar": "reindeer",
    "createdAt": "2026-12-24T21:03:11Z"
  }
]
```

### POST /api/ornaments
트리에 장식 달기. 헤더 `Authorization: Bearer <token>` 필수.

요청
```json
{ "kind": "bell", "text": "다들 따뜻한 밤 되세요" }
```
- `kind`: `star` | `bell` | `sock` | `letter`
- `text`: 1~40자

응답 `201`
```json
{
  "id": 2,
  "kind": "bell",
  "text": "다들 따뜻한 밤 되세요",
  "nickname": "산타#2",
  "avatar": "reindeer",
  "createdAt": "2026-12-24T21:05:40Z"
}
```
성공하면 모든 WebSocket 접속자에게 `ornament_added` 이벤트가 전송된다.

---

## WebSocket

- 연결: `ws(s)://<주소>/ws?token=<token>` (순수 WebSocket, STOMP 아님)
- 토큰이 없거나 잘못되면 서버가 연결을 닫는다.
- 메시지는 모두 JSON 텍스트, `type` 필드로 구분한다.

### 구역과 방
| zone | 설명 | 방 정원(기본) |
|---|---|---|
| `plaza` | 광장 (트리 있음) | 20 |
| `cafe` | 카페 | 4 |
| `lounge` | 라운지 | 6 |

- 정원이 차도 거부하지 않는다. 같은 구역에서 번호가 가장 작은 빈자리 있는 방에 배정, 모두 차면 새 방(cafe 2, cafe 3 ...)을 만든다.
- 빈 방은 삭제하되 1번 방은 유지한다.
- 채팅과 접속자 목록은 같은 방 안에서만 공유된다. 채팅은 저장하지 않는다.
- 한 사용자는 동시에 한 방에만 있다. 다른 구역에 `join_zone` 하면 이전 방에서는 자동으로 나간다.

### 클라이언트 → 서버

#### join_zone
```json
{ "type": "join_zone", "zone": "cafe" }
```

#### leave_zone
```json
{ "type": "leave_zone" }
```

#### chat
```json
{ "type": "chat", "text": "안녕하세요" }
```
- `text`: 1~80자
- 도배 방지: 너무 빠르게 보내면 `error` 이벤트가 오고 메시지는 전달되지 않는다.
- 방에 들어가 있지 않으면 `error`.

### 서버 → 클라이언트

#### zone_state
내 방에 누가 들어오거나 나갈 때마다 그 방 전원에게 전송 (입장 직후 나에게도 전송).
```json
{
  "type": "zone_state",
  "zone": "cafe",
  "room": 2,
  "capacity": 4,
  "count": 3,
  "users": [
    { "userId": 12, "nickname": "산타#2", "avatar": "reindeer" },
    { "userId": 15, "nickname": "루돌프", "avatar": "snowman" },
    { "userId": 18, "nickname": "눈사람", "avatar": "elf" }
  ]
}
```

#### chat
같은 방 전원(보낸 사람 포함)에게 전송.
```json
{
  "type": "chat",
  "userId": 12,
  "nickname": "산타#2",
  "avatar": "reindeer",
  "text": "안녕하세요",
  "sentAt": "2026-12-24T21:10:02Z"
}
```

#### ornament_added
누군가 장식을 달면 모든 접속자에게 전송 (방과 무관).
```json
{
  "type": "ornament_added",
  "ornament": {
    "id": 2,
    "kind": "bell",
    "text": "다들 따뜻한 밤 되세요",
    "nickname": "산타#2",
    "avatar": "reindeer",
    "createdAt": "2026-12-24T21:05:40Z"
  }
}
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
| `CHAT_TOO_LONG` | 80자 초과 |
| `CHAT_TOO_FAST` | 도배 방지 |
| `BANNED_WORD` | 금칙어 |
