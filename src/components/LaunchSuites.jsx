import React, { useEffect, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Camera,
  Check,
  CreditCard,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import { ttEngine } from '../engine/client';

export function AvatarUploader({ me, setMe, showToast }) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const bitmap = await createImageBitmap(file);
      const size = 480;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(bitmap.width, bitmap.height);
      const sx = (bitmap.width - minSide) / 2;
      const sy = (bitmap.height - minSide) / 2;
      ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
      const res = await ttEngine.uploadAvatar(dataUrl);
      if (res?.user) setMe(res.user);
      showToast('✦ EXIF 위치·기기 정보를 자동 제거하고 프로필 사진을 저장했어요.');
    } catch (err) {
      showToast(err.message || '사진 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="avatar-upload-card">
      <div className="avatar-upload-preview">
        {me.avatarUrl ? (
          <img src={me.avatarUrl} alt={me.name} />
        ) : (
          <img src={`/media/profile-${me.image || (me.gender === 'female' ? 5 : 11)}.jpg`} alt={me.name} />
        )}
      </div>
      <div className="avatar-upload-body">
        <strong>프로필 사진 업로드 (EXIF 자동 제거)</strong>
        <small>GPS·카메라 메타데이터가 서버에서 자동 삭제되며 매직바이트 검증 후 저장됩니다.</small>
        <label className="mini-outline-btn upload-trigger">
          <Camera size={13} />
          <span>{uploading ? '보안 처리 중...' : '사진 선택하기'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            disabled={uploading}
            onChange={handleFile}
          />
        </label>
      </div>
    </div>
  );
}

export function LegalView({ docType = 'terms', pageHeader, go }) {
  const active = ['terms', 'privacy', 'youth'].includes(docType) ? docType : 'terms';

  return (
    <>
      {pageHeader(
        active === 'privacy'
          ? '개인정보 처리방침'
          : active === 'youth'
          ? '청소년 보호정책'
          : '글로벌 서비스 이용약관'
      )}
      <div className="legal-wrap">
        <div className="segmented legal-tabs">
          {[
            ['terms', '이용약관'],
            ['privacy', '개인정보 처리방침'],
            ['youth', '청소년 보호정책']
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={active === key ? 'chosen' : ''}
              onClick={() => go(`legal/${key}`)}
            >
              {label}
            </button>
          ))}
        </div>

        {active === 'terms' && (
          <article className="legal-doc">
            <span className="eyebrow-gold">EFFECTIVE 2026-12-14 · GLOBAL EDITION</span>
            <h2>talktalk.so (tt.so) 서비스 이용약관</h2>
            <h4>제1조 (목적 및 성인 이용 제한)</h4>
            <p>
              본 약관은 talktalk.so(이하 &ldquo;회사&rdquo;)가 제공하는 글로벌 AI 자동번역 채팅 및 소셜 라운지 서비스의 이용 조건과 절차를 규정합니다. 본 서비스는 만 19세 이상 성인만 가입 및 이용할 수 있습니다.
            </p>
            <h4>제2조 (금지행위 및 AI Trust Shield)</h4>
            <p>
              회원은 금전·계좌·암호화폐 요구, 인증번호 탈취 시도, 외부 피싱 링크 유도, 타인 사칭, 혐오·폭력·음란물 게시를 할 수 없습니다. AI Trust Shield가 고위험 패턴을 탐지하거나 신고가 접수될 경우 회사는 즉시 경고, 차단 또는 계정 이용정지 조치를 취할 수 있습니다.
            </p>
            <h4>제3조 (유료 멤버십 및 환불)</h4>
            <p>
              LOUNGE+, VIP 패스 및 PIN 상품은 결제 수단별(Stripe / Toss / App Store / Play Store) 환불 정책과 관련 법령에 따라 청약철회가 보장됩니다.
            </p>
          </article>
        )}

        {active === 'privacy' && (
          <article className="legal-doc">
            <span className="eyebrow-gold">PIPA · GDPR · APPI · VN DECREE 13 COMPLIANT</span>
            <h2>개인정보 처리방침 및 국외 이전 고지</h2>
            <h4>1. 수집 항목 및 보안 저장</h4>
            <p>
              가입 및 서비스 제공을 위해 아이디, 이메일, 국가·언어·시간대, 성별, 출생연도(만 19세 확인용), 프로필 정보를 수집합니다. 비밀번호는 scrypt + 16바이트 솔트로 단방향 해싱되며, 업로드 사진의 EXIF(GPS 위치·기기 정보)는 저장 전 자동 삭제됩니다.
            </p>
            <h4>2. 개인정보의 국외 이전 및 처리 위탁</h4>
            <p>
              글로벌 서비스 운영 및 실시간 AI 자동번역을 위해 아래와 같이 데이터가 처리됩니다:
            </p>
            <ul>
              <li>Supabase (PostgreSQL DB · 서울 리전 ap-northeast-2, RLS 암호화 보관)</li>
              <li>Vercel Inc. (글로벌 Edge 웹·API 호스팅, TLS 1.3 전송 암호화)</li>
              <li>Google Gemini API (실시간 다국어 번역·윙맨 제안 — PII 마스킹 후 최소 텍스트만 전송)</li>
              <li>Resend (이메일 OTP 인증 메일 발송)</li>
            </ul>
            <h4>3. 이용자의 권리 (열람·정정·삭제·휴면)</h4>
            <p>
              회원은 언제든지 [글로벌 계정 · 보안 센터]에서 이메일 인증, 활성 세션 종료, 휴면 전환 및 즉시 회원 탈퇴(개인정보 비식별 파기)를 직접 행사할 수 있습니다. 문의: privacy@talktalk.so
            </p>
          </article>
        )}

        {active === 'youth' && (
          <article className="legal-doc">
            <span className="eyebrow-gold">ADULT 19+ PROTECTION POLICY</span>
            <h2>청소년 보호정책</h2>
            <h4>1. 만 19세 미만 가입 원천 차단</h4>
            <p>
              talktalk.so는 서버 측 출생연도 검증을 통해 만 19세 미만 이용자의 회원가입을 차단합니다.
            </p>
            <h4>2. 24시간 신고·차단 및 안전 모니터링</h4>
            <p>
              유해 콘텐츠나 부적절한 대화가 신고될 경우 양방향 즉시 차단과 함께 운영자 모더레이션 큐에 등록되어 신속히 제재 처리됩니다. 신고 문의: safety@talktalk.so
            </p>
          </article>
        )}
      </div>
    </>
  );
}

export function AdminBackoffice({ me, pageHeader, showToast, go }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await ttEngine.getAdminOverview();
      setData(res);
    } catch (err) {
      showToast(err.message || '관리자 데이터를 불러올 수 없습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [me.id]);

  const runMod = async (userId, action, label) => {
    setBusyId(`${userId}:${action}`);
    try {
      await ttEngine.moderateUser(userId, action);
      showToast(`운영 조치 완료: ${label}`);
      await load();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <>
      {pageHeader(
        '운영자 모더레이션 · KPI',
        <button type="button" className="icon-button" aria-label="새로고침" onClick={load}>
          <RefreshCw size={17} className={loading ? 'spin' : ''} />
        </button>
      )}

      <div className="admin-wrap">
        {me.role !== 'admin' ? (
          <div className="account-card danger-card">
            <h4>
              <ShieldAlert size={16} /> 관리자 전용 화면
            </h4>
            <p className="muted-sm">
              현재 계정은 일반 회원 권한입니다. 관리자 체험 계정(남: talktalk_so / 여: talktalk_her)으로 접속하면 실시간 KPI·신고·감사로그를 관리할 수 있습니다.
            </p>
          </div>
        ) : loading && !data ? (
          <p className="muted-sm">실시간 운영 지표를 집계하고 있습니다...</p>
        ) : data ? (
          <>
            <section className="admin-kpi-grid">
              {[
                ['실회원 / 전체', `${data.counts.realUsers} / ${data.counts.totalUsers}`],
                ['이메일 인증', `${data.counts.verifiedUsers}명`],
                ['누적 메시지', `${data.counts.totalMessages}건`],
                ['AI 위험탐지', `${data.counts.flaggedMessages}건`],
                ['접수 신고', `${data.counts.totalReports}건`],
                ['결제 주문', `${data.counts.totalOrders}건`]
              ].map(([label, val]) => (
                <div key={label} className="kpi-box">
                  <small>{label}</small>
                  <strong>{val}</strong>
                </div>
              ))}
            </section>

            <section className="account-card">
              <div className="account-card-head">
                <h4>
                  <Activity size={15} /> 런칭 인프라 헬스 체크
                </h4>
              </div>
              <div className="health-pills">
                <span className="verify-pill verified">DB: {data.health.dbEngine}</span>
                <span className="verify-pill verified">AI: {data.health.aiMode}</span>
                <span className={`verify-pill ${data.health.resendConfigured ? 'verified' : 'pending'}`}>
                  Resend: {data.health.resendConfigured ? 'LIVE' : 'STAGING'}
                </span>
                <span className={`verify-pill ${data.health.stripeConfigured ? 'verified' : 'pending'}`}>
                  Stripe: {data.health.stripeConfigured ? 'LIVE' : 'SANDBOX'}
                </span>
              </div>
            </section>

            <section className="account-card">
              <div className="account-card-head">
                <h4>
                  <Users size={15} /> 가입 회원 모더레이션 ({data.users.filter((u) => !u.isPersona).length})
                </h4>
              </div>
              <div className="admin-list">
                {data.users
                  .filter((u) => !u.isPersona)
                  .slice(0, 12)
                  .map((u) => (
                    <div key={u.id} className="admin-row">
                      <div>
                        <strong>
                          {u.name} <small>@{u.handle}</small>
                          {u.emailVerified && <BadgeCheck size={13} className="verified-icon" />}
                        </strong>
                        <small>
                          {u.countryCode} · {u.gender === 'female' ? '♀' : '♂'} · {u.membershipTier.toUpperCase()} ·{' '}
                          {u.pinBalance}P · 상태: {u.accountStatus}
                        </small>
                      </div>
                      <div className="admin-actions">
                        {u.accountStatus === 'active' ? (
                          <button
                            type="button"
                            className="mini-danger-btn"
                            disabled={busyId === `${u.id}:suspend`}
                            onClick={() => runMod(u.id, 'suspend', `${u.name} 정지`)}
                          >
                            정지
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="mini-outline-btn"
                            disabled={busyId === `${u.id}:restore`}
                            onClick={() => runMod(u.id, 'restore', `${u.name} 복구`)}
                          >
                            복구
                          </button>
                        )}
                        <button
                          type="button"
                          className="mini-outline-btn"
                          disabled={busyId === `${u.id}:grant_lounge_plus`}
                          onClick={() => runMod(u.id, 'grant_lounge_plus', `${u.name} LOUNGE+`)}
                        >
                          <Sparkles size={11} /> L+
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            <section className="account-card">
              <div className="account-card-head">
                <h4>
                  <ShieldAlert size={15} /> 신고 접수 큐 ({data.reports.length})
                </h4>
              </div>
              {!data.reports.length ? (
                <p className="muted-sm">접수된 미처리 신고가 없습니다.</p>
              ) : (
                <div className="admin-list">
                  {data.reports.slice(0, 8).map((r) => (
                    <div key={r.id} className="admin-row">
                      <div>
                        <strong>
                          {r.reporterName} → {r.targetName}
                        </strong>
                        <small>사유: {r.reason}</small>
                      </div>
                      <button
                        type="button"
                        className="mini-danger-btn"
                        onClick={() => runMod(r.targetId, 'suspend', `${r.targetName} 이용정지`)}
                      >
                        즉시 정지
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="account-card">
              <div className="account-card-head">
                <h4>
                  <ShieldCheck size={15} /> 실시간 보안 감사 로그 (최근 {data.auditLogs.length}건)
                </h4>
              </div>
              <div className="audit-list">
                {data.auditLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="audit-row">
                    <span className={`audit-sev ${log.severity}`}>{log.event_type}</span>
                    <time>{new Date(log.created_at).toLocaleTimeString('ko-KR')}</time>
                  </div>
                ))}
              </div>
            </section>

            <div className="legal-quick-links">
              <button type="button" className="text-button" onClick={() => go('legal/terms')}>
                <FileText size={13} /> 이용약관
              </button>
              <button type="button" className="text-button" onClick={() => go('legal/privacy')}>
                개인정보 처리방침
              </button>
              <button type="button" className="text-button" onClick={() => go('store')}>
                <CreditCard size={13} /> 스토어/결제
              </button>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
