# talktalk.so (tt.so) — Security-First AI + Chat Engine & Editorial Social Lounge

보안 중심의 **AI + 채팅 백엔드 엔진**(`server/`, `api/`, `supabase/`) 위에 갤러리 화이트 & 쿠튀르 레드 에디토리얼 UI/UX(`src/`)를 올린 풀스택 소셜 라운지 웹앱입니다.

## 핵심 특징

- **엔진 우선 아키텍처**: Node.js + Express + WebSocket(`ws`) + Dual Repository (**Supabase PostgreSQL** / 로컬 **SQLite `node:sqlite`**) + **Vercel Serverless (`api/index.js`)**
- **글로벌 다국어 AI 자동번역 (`국내 ↔ 해외` · `해외 ↔ 해외`)**: `한국어 · English · 日本語 · Tiếng Việt` 언어 자동 감지, 해외 상대와의 대화 시 자동 활성화 및 송수신 양방향 뉘앙스 번역(`EN → KO`, `KO → JA`, `JA → VI` 등), LLM 호출 전 PII 자동 마스킹
- **AI 컨시어지 4대 기능**: 홈 매칭 궁합·한 줄 이유, 대화방 AI 윙맨 코치(`부드럽게/재치있게/약속 제안`)·실시간 AI 안심 가드(`Trust Shield`), 블라인드챗 AI 살롱 호스트 & **서버 강제 Blur-to-Clear**, 30초 AI 취향 인터뷰 온보딩
- **Security by Design**: `scrypt` 솔트 비밀번호 해싱, `HttpOnly` 세션 쿠키 + DB 세션 폐기, 룸 참여자 IDOR 차단, 양방향 차단 서버 강제, WebSocket 쿼리 토큰 금지(쿠키/첫 프레임 인증), `zod` 입력 검증, CSP/보안 헤더, PII 마스킹 및 프롬프트 인젝션 필터
- **100% 가상 AI 사진**: `public/media/`의 인물 10장 + 배경 2장 모두 35mm 필름 에디토리얼 가상 이미지

## 문서

- 보안 중심 기획안(PRD + Security Architecture): [docs/PRD_SECURITY_PLAN.md](docs/PRD_SECURITY_PLAN.md)
- AI + 채팅 엔진 구현서: [docs/ENGINE_IMPLEMENTATION_SPEC.md](docs/ENGINE_IMPLEMENTATION_SPEC.md)
- Supabase PostgreSQL 스키마 및 RLS 마이그레이션: [supabase/migrations/001_ttso_init.sql](supabase/migrations/001_ttso_init.sql)

## 로컬 실행 및 테스트

```sh
npm install
npm test             # 보안·인증·IDOR·블라인드·다국어 자동번역·WS 통합 테스트
npm run dev:engine   # tt.so 백엔드 + WebSocket 엔진 (http://127.0.0.1:4174)
npm run dev          # 프런트엔드 Vite 개발 서버 (http://127.0.0.1:5173, /api·/ws 프록시)
```

## 환경 변수 (`.env.example`)

- `TT_TOKEN_SECRET`: 세션 서명 시크릿 (프로덕션 필수)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: Supabase PostgreSQL(`talktalk.so` DB) 연동 시 자동 전환
- `GEMINI_API_KEY`: 설정 시 Gemini API로 AI 윙맨·다국어 감성 번역 실행 (미설정 시 내장 컨텍스트 AI 엔진 자동 동작)
