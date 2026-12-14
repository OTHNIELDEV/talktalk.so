# talktalk.so (tt.so) 글로벌 서비스 런칭 준비 마스터 플랜

> 작성일: 2026-12-14  
> 대상 서비스: **talktalk.so (tt.so)** — AI 실시간 자동번역 기반 글로벌 프라이빗 소셜 채팅 라운지  
> 현재 프로덕션: `https://talktalk-yen.vercel.app` · `https://talktalk-bay.vercel.app` (Supabase Seoul `ap-northeast-2` + Gemini API 연동 완료)

---

## 1. 런칭 전 필수 완료 6대 영역 총괄표

| 우선순위 | 영역 | 핵심 구성 요소 | 현재 상태 | 런칭 목표 |
| :--- | :--- | :--- | :--- | :--- |
| **P0 (최우선)** | **1. 글로벌 회원제 시스템** | 다국어 가입/로그인(이메일·ID), 국가·언어·시간대, 만 19세 성인 검증, 약관·개인정보 동의 감사로그, 이메일 6자리 OTP 인증, 비밀번호 변경, 활성 세션 관리, 휴면/탈퇴(PIPA·GDPR) | **금일 100% 구현 완료 대상** | 실제 글로벌 회원 유입·인증·계정 라이프사이클 가동 |
| **P0** | **2. 법적 컴플라이언스 & 정책** | 이용약관, 개인정보처리방침(PIPA·GDPR·APPI·베트남 Decree 13), 국외 이전 고지, 만 19세 성인 확인, 신고/차단 24시간 처리 절차 | 약관·동의 흐름 구현 / 법률 검토 필요 | 정식 법률 문구 확정 및 푸터·가입 화면 상시 게시 |
| **P1** | **3. 도메인·실시간·미디어 인프라** | `talktalk.so` 커스텀 도메인 + SSL, Supabase Realtime(또는 전용 WS 서버) 실시간 푸시, 프로필 사진 업로드(Supabase Storage Signed URL + EXIF 자동 제거 + NSFW 필터) | Vercel 배포 완료, 폴링 2.8초 동기화 | 초저지연 실시간 채팅 + 실유저 안전한 사진 업로드 |
| **P1** | **4. 신뢰·안전·운영 백오피스** | AI Trust Shield(사기/피싱/금전요구 실시간 탐지), 본인인증(국내 PASS/NICE, 해외 Veriff/Stripe Identity), 관리자 신고/제재 대시보드 | AI Trust Shield·양방향 차단·감사로그 가동 중 | 어뷰징·로맨스 스캠 사전 차단 및 운영자 제재 툴 |
| **P2** | **5. 이메일·알림·모니터링** | 트랜잭션 이메일(Resend/Postmark + SPF/DKIM/DMARC), 웹/모바일 푸시(FCM), 에러 추적(Sentry), DB 자동 백업 & 장애 알림 | Resend API 훅 준비 완료 | 가입 인증메일·새 메시지 푸시·무중단 장애 감지 |
| **P2** | **6. 수익화·앱 패키징·그로스** | 글로벌 결제(국내 Toss/PortOne + 해외 Stripe + 앱스토어 IAP 서버 영수증 검증), PWA/Capacitor 모바일 앱, SEO/ASO, 초대 리퍼럴 | 서칭 패스/핀 UI 구성 완료 | 유료 멤버십 전환 및 초기 글로벌 유저 획득 |

---

## 2. 영역별 상세 체크리스트

### Phase 1. 글로벌 회원제 시스템 (금일 구현 범위)
- [x] **글로벌 프로필 스키마**: `email`(대소문자 무시 유니크), `country_code`(ISO-2), `preferred_language`(`KO/EN/VI/JA/ZH`), `timezone`, `birth_year`(만 19세 이상 서버 강제 검증), `gender`(`male`/`female`), `membership_tier`(`free`/`lounge_plus`/`vip`), `account_status`(`active`/`dormant`/`deleted`)
- [x] **동의 감사 기록(Consent Audit Trail)**: `terms_accepted_at`, `privacy_accepted_at`, `marketing_opt_in` 타임스탬프를 서버 DB와 보안 감사 로그(`tt_security_audit_logs`)에 영구 기록
- [x] **이메일 / 아이디 통합 로그인 + 강화 비밀번호 정책**: 8자 이상 영문+숫자 조합, `scrypt` + 16B 솔트 해싱, `timingSafeEqual` 검증, HttpOnly + SameSite=Lax + Secure 쿠키
- [x] **이메일 6자리 OTP 인증**: 암호학적 난수 OTP의 SHA-256 해시만 저장(평문 미보관), 10분 만료, `RESEND_API_KEY` 연결 시 실제 이메일 발송(미연결 시 스테이징 검증용 코드 안전 표시), 인증 완료 배지(`BadgeCheck`) 부여
- [x] **계정 보안 센터 (`#account`)**: 비밀번호 변경(타 기기 세션 일괄 철회), 활성 세션/기기 목록 조회 및 개별·전체 강제 로그아웃, 휴면 전환(추천 비노출), 회원 탈퇴(비밀번호 재확인 + PII 비식별화)
- [x] **5개 국어 완전 대응**: 가입·로그인·계정 보안·약관 안내까지 `한국어 / English / Tiếng Việt / 日本語 / 中文` 즉시 전환

### Phase 2. 인프라·도메인·미디어 완성 (런칭 D-14 ~ D-7)
- [ ] **도메인 연결**: Vercel Domains에 `talktalk.so` / `www.talktalk.so` 연결, DNS A/CNAME + 이메일 발신용 SPF/DKIM/DMARC 레코드 등록
- [ ] **실시간 메시징 업그레이드**: 현재 Vercel Serverless용 2.8초 폴링 → Supabase Realtime Broadcast/Postgres Changes 또는 전용 Node WebSocket 서버(Fly.io/Cloud Run)로 전환
- [ ] **안전한 사용자 사진 업로드**:
  - Supabase Storage 비공개 버킷 + 15분 만료 Signed URL
  - 업로드 시 서버/Edge에서 EXIF(GPS 위치·기기 정보) 완전 스트립 + 리사이징(WebP/JPEG)
  - AI 기반 부적절 이미지(NSFW) 자동 필터링
- [ ] **이메일 실발송 연동**: Resend(`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) 등록해 OTP 인증·비밀번호 재설정 메일 실발송 전환

### Phase 3. 신뢰·안전·법적 컴플라이언스 (런칭 D-10 ~ D-5)
- [ ] **필수 법무 문서 확정**: 서비스 이용약관, 개인정보처리방침(한국 PIPA / EU GDPR / 일본 APPI / 베트남 Decree 13), 국외 이전(Supabase/Vercel/Google Gemini) 명시, 청소년 보호정책(만 19세 미만 차단)
- [ ] **강화 본인·성인 인증(선택/단계적)**:
  - 국내: PASS / NICE 본인인증 연동
  - 해외: Stripe Identity 또는 전화번호 SMS(Twilio Verify) + 셀카 라이브니스 체크
- [ ] **운영자 모더레이션 백오피스**: `tt_reports` 및 `tt_security_audit_logs` 조회, 경고/일시정지/영구정지 처리, AI Trust Shield 고위험 탐지 Slack/Discord 실시간 알림

### Phase 4. 결제·모니터링·런칭 실행 (런칭 D-5 ~ D-Day)
- [ ] **결제 및 멤버십 티어 실연동**:
  - 국내: Toss Payments / PortOne 정기결제
  - 해외: Stripe Checkout / Billing + 웹훅 서명 검증(`stripe-signature`)으로 `membership_tier` 자동 승격
- [ ] **관측성 & 백업**: Sentry(프론트/백엔드 에러), PostHog/GA4(가입 전환·첫 대화 전환·번역 사용률 퍼널), Supabase 일일 자동 백업(PITR) 활성화
- [ ] **모바일 배포 & 런칭 마케팅**:
  - PWA 설치 지원(`manifest.json` + 아이콘 + 오프라인 안내) 및 Capacitor 기반 iOS/Android 앱 패키징
  - 초기 시드 커뮤니티(한국·일본·베트남 언어교환/글로벌 라운지) 베타 오픈 → 피드백 반영 → 정식 오픈

---

## 3. 런칭 직전 Go / No-Go 최종 점검표

1. `talktalk.so` HTTPS 도메인 정상 응답 및 보안 헤더(CSP, HSTS, X-Frame-Options) 검증 통과
2. 신규 회원 가입(한국/미국/일본/베트남) → 이메일 인증 → 로그인 → 타 회원과 실시간 다국어 자동번역 대화 → 신고/차단 → 탈퇴 전 과정 오류 0건
3. Supabase Security Advisor 경고 0건 / RLS 우회 불가 확인
4. Gemini API 일일 할당량·결제 한도(Billing Budget Alert) 및 폴백 동작 확인
5. 고객센터 이메일(`support@talktalk.so`) 및 신고 대응 매뉴얼 준비 완료
