# talktalk.so (tt.so) AI + 채팅 엔진 구현서 (Implementation Specification)

작성일: 2026-12-14 (Asia/Seoul)

---

## 1. 시스템 아키텍처

```mermaid
flowchart LR
    UI["tt.so Editorial UI (React 19)"] --> SDK["Client Engine SDK (src/engine/client.js)"]
    SDK -->|"REST /api/* (HttpOnly Cookie)"| API["Express API + Security Middleware"]
    SDK -->|"WebSocket /ws (Cookie / Auth Frame)"| WS["Authenticated WS Hub (server/chat/wsHub.js)"]

    API --> VAL["Zod Validators & Sanitizer"]
    API --> AUTH["scrypt + HMAC Session Guard"]
    API --> AI["AI Concierge Engine (server/ai/engine.js)"]
    WS --> AUTH
    WS --> SHIELD["AI Trust Shield & PII Redactor"]
    API --> SHIELD

    AI -->|"GEMINI_API_KEY 설정 시 (PII Redacted)"| GEMINI["Gemini REST API"]
    AI -->|"로컬/오프라인 기본"| LOCAL["Deterministic Contextual Engine"]

    API --> DB[("SQLite ACID DB (node:sqlite)")]
    WS --> DB
```

---

## 2. 디렉터리 구조

```text
server/
├── index.js                 # HTTP + Express + WS 서버 부트스트랩 (createAppServer)
├── config.js                # 환경변수, CORS 화이트리스트, 레이트 리밋 상수
├── db.js                    # node:sqlite DDL 스키마, WAL 설정, 시드 데이터
├── security/
│   ├── crypto.js            # scrypt 비밀번호 해싱, HMAC-SHA256 토큰, SHA-256 해시
│   ├── middleware.js        # 보안 헤더(CSP 등), CORS, Rate Limiter, 인증 가드
│   ├── validators.js        # Zod 스키마 및 입력 정규화
│   └── pii.js               # PII 마스킹, 프롬프트 인젝션 방어, AI Trust Shield
├── ai/
│   └── engine.js            # 궁합 분석, 윙맨 코치, 감성 번역, 온보딩 합성, 블라인드 호스트
├── chat/
│   └── wsHub.js             # 인증된 WebSocket 허브, 룸 브로드캐스트, 타이핑, 페이로드 제한
├── routes/
│   ├── auth.js              # /api/auth/* (signup, login, demo, logout, me)
│   ├── discovery.js         # /api/discovery/*, /api/profiles/:id, /api/today
│   ├── rooms.js             # /api/rooms/*, /api/blind/match, 메시지 송수신·삭제
│   ├── social.js            # /api/likes, /api/blocks, /api/reports, /api/settings
│   └── ai.js                # /api/ai/wingman, /api/ai/translate, /api/ai/onboarding
└── test/
    └── engine.test.js       # node:test 기반 보안·인증·IDOR·WS·AI 통합 테스트

src/
├── engine/
│   └── client.js            # tt.so 프런트엔드 REST + WS 통합 SDK
├── main.jsx                 # tt.so 갤러리 화이트 & 쿠튀르 레드 UI (엔진 연동)
├── data.js                  # 정적 내비게이션·보조 상수
└── style.css                # 에디토리얼 디자인 시스템
```

---

## 3. 데이터베이스 스키마 (SQLite `node:sqlite`)

| 테이블 | 핵심 컬럼 | 보안·무결성 규칙 |
| --- | --- | --- |
| `users` | `id`, `handle`(UNIQUE), `password_hash`, `name`, `age`, `region`, `bio`, `mood`, `purpose`, `tags_json`, `interests_json`, `image_idx`, `voice_duration`, `voice_mood`, `is_persona`, `online`, `created_at` | 비밀번호는 `scrypt$salt$hash` 형식만 저장, API 응답에서 `password_hash` 절대 제외 |
| `sessions` | `id`, `user_id`, `token_hash`(UNIQUE), `expires_at`, `revoked_at`, `created_at` | 로그아웃·탈퇴 시 `revoked_at` 기록으로 즉시 무효화 |
| `rooms` | `id`, `type`(`direct`\|`blind`), `mystery_user_id`, `host_step`, `created_at` | 블라인드 방은 `type='blind'`로 구분, 서버가 선명도 계산 |
| `room_members` | `room_id`, `user_id`, `unread_count`, `pinned`, `joined_at` | `PRIMARY KEY (room_id, user_id)` — IDOR 인가 기준 테이블 |
| `messages` | `id`, `room_id`, `sender_id`, `body`, `risk_category`, `risk_severity`, `created_at` | 위험 감지 결과 메타데이터를 저장해 수신자에게만 경고 표시 |
| `likes` | `user_id`, `target_id`, `created_at` | `PRIMARY KEY (user_id, target_id)` |
| `blocks` | `blocker_id`, `blocked_id`, `created_at` | 양방향 조회로 추천·검색·채팅 전송 차단 강제 |
| `reports` | `id`, `reporter_id`, `target_id`, `reason`, `created_at` | 신고 이력 감사 저장 |
| `today_posts` | `id`, `user_id`, `body`, `created_at` | 오늘톡 저널 영속 저장 |
| `user_settings` | `user_id`, `notifications`, `voice`, `is_public`, `translate`, `font`, `translation_mode`, `language`, `blind_nickname` | 사용자별 설정 영속 저장 |
| `security_audit_logs` | `id`, `user_id`, `event_type`, `severity`, `meta_json`, `created_at` | PII 미포함 보안 감사 로그 |

---

## 4. 핵심 API 및 WebSocket 명세

### 4.1 REST API
- `GET /api/health` — 엔진 상태, AI 모드(`gemini` \| `local-contextual`), DB 상태 반환
- `POST /api/auth/signup` — 신규 계정 생성(`scrypt` 해싱) + HttpOnly 세션 쿠키 발급
- `POST /api/auth/login` — 자격증명 검증 + 세션 발급
- `POST /api/auth/demo` — 체험 계정(`talktalk_so`) 즉시 세션 연결
- `POST /api/auth/logout` — DB 세션 폐기 + 쿠키 삭제
- `GET /api/auth/me` — 현재 사용자 프로필·설정·차단·관심 ID 조회
- `PATCH /api/profile` — 내 프로필 수정
- `PATCH /api/settings` — 설정 및 블라인드 닉네임 수정
- `GET /api/discovery` — 차단 제외 + AI 궁합 점수/매칭 이유가 계산된 회원 목록 반환
- `GET /api/profiles/:id` — 단일 회원 프로필 + 3축 AI 궁합 리포트 반환(차단 시 403)
- `GET /api/today` / `POST /api/today` — 오늘톡 저널 조회 및 작성
- `POST /api/likes/:targetId` — 관심회원 토글
- `GET /api/blocks` / `POST /api/blocks/:targetId` / `DELETE /api/blocks/:targetId` — 차단 관리
- `POST /api/reports` — 신고 접수(선택적 동시 차단)
- `GET /api/rooms` — 내가 참여 중인 대화방 목록(블라인드 방은 잠금 해제 전 익명 마스킹)
- `POST /api/rooms/direct` — 1:1 대화방 생성 또는 기존 방 반환
- `POST /api/blind/match` — 블라인드 방 생성/입장(서버 측 미스터리 상대 배정)
- `GET /api/rooms/:roomId/messages` — 참여자 인가 후 메시지 + 블라인드 선명도·호스트 질문 반환
- `POST /api/rooms/:roomId/messages` — 검증·차단 체크·AI Trust Shield 분석·DB 저장·WS 브로드캐스트
- `DELETE /api/rooms/:roomId/messages` — 내 방 메시지 초기화
- `PATCH /api/rooms/:roomId/pin` — 대화방 상단 고정 토글
- `POST /api/ai/wingman` — 대화 맥락 + 톤(`soft`\|`witty`\|`date`) 기반 AI 답장 추천
- `POST /api/ai/translate` — 감성 뉘앙스 번역
- `POST /api/ai/onboarding` — AI 취향 인터뷰 기반 프로필 합성 및 저장

### 4.2 WebSocket 프로토콜 (`/ws`)
1. **인증**: 업그레이드 요청의 `HttpOnly` 쿠키 자동 검증, 또는 연결 후 5초 이내 `{ "type": "auth", "token": "..." }` 프레임 검증(미인증 시 코드 `4401` 종료).
2. **클라이언트 → 서버**:
   - `{ "type": "ping" }`
   - `{ "type": "typing", "roomId": "..." }`
   - `{ "type": "message:send", "roomId": "...", "text": "..." }`
3. **서버 → 클라이언트**:
   - `{ "type": "auth:ok", "userId": "..." }`
   - `{ "type": "message:new", "roomId": "...", "message": {...}, "blind": {...}, "trustAlert": {...} }`
   - `{ "type": "typing", "roomId": "...", "userId": "...", "active": true }`
   - `{ "type": "error", "code": "...", "message": "..." }`

---

## 5. AI 오케스트레이션 파이프라인

1. **입력 정제 (`pii.js`)**: 전화번호·계좌번호·이메일 마스킹 + 프롬프트 인젝션 문구 필터링.
2. **모델 라우팅 (`ai/engine.js`)**:
   - `process.env.GEMINI_API_KEY`가 설정된 경우: `gemini-2.5-flash` REST API 호출(타임아웃 8초, 안전 응답 실패 시 자동 폴백).
   - API 키가 없는 로컬 환경: 대화 맥락·상대 프로필·톤을 분석하는 고품질 컨텍스트 로컬 엔진으로 즉시 응답.
3. **AI Trust Shield**: 서버에서 매 메시지마다 스캠·피싱 위험 카테고리를 판별하여 수신자 전용 경고 객체를 생성하고, 비-PII 감사 로그를 저장.

---

## 6. 검증 기준

- `npm test`: 인증·세션 철회, IDOR 차단, 양방향 차단 강제, 블라인드챗 서버 마스킹(4회 전 비노출 → 4회 후 공개), AI Trust Shield & PII 마스킹, WebSocket 실시간 송수신, 보안 헤더 검증 전 항목 통과.
- `npm run build`: 프런트엔드 프로덕션 번들 무오류 생성.
- 라이브 브라우저 검증: `http://127.0.0.1:4173`에서 실제 백엔드 엔진(`/api/*`, `/ws`)과 연동된 전체 화면 및 새로고침 후 DB 영속성 확인.
