import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  MonitorSmartphone,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound
} from 'lucide-react';
import { aiInterviewSteps, photo } from '../data';
import { ttEngine } from '../engine/client';
import { GLOBAL_COUNTRIES, SUPPORTED_LANGUAGES } from '../i18n';

function getPasswordStrength(pw = '') {
  if (!pw) return { score: 0, label: '', cls: '' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;
  if (score <= 1) return { score: 1, label: '약함 (영문+숫자 8자 이상 권장)', cls: 'weak' };
  if (score === 2) return { score: 2, label: '적정 (scrypt 솔트 암호화)', cls: 'ok' };
  return { score: 3, label: '강함 (글로벌 보안 기준 충족)', cls: 'strong' };
}

export function GlobalAuth({
  view,
  t,
  settings,
  selectLanguage,
  pageHeader,
  showUnavailable,
  showToast,
  go,
  me,
  setMe,
  hydrateSession,
  Wordmark
}) {
  const signup = view === 'signup';
  const recover = view === 'recover';

  const [step, setStep] = useState(0);
  const [signupMode, setSignupMode] = useState('manual');
  const [submitting, setSubmitting] = useState(false);

  // Global signup / login fields
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('female');
  const [countryCode, setCountryCode] = useState('KR');
  const [language, setLanguage] = useState(settings.language || '한국어');
  const [birthYear, setBirthYear] = useState(String(new Date().getFullYear() - 26));
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [referralCode, setReferralCode] = useState(
    () => new URLSearchParams(window.location.search).get('ref') || ''
  );

  // AI Taste Onboarding fields
  const [pick1, setPick1] = useState(null);
  const [pick2, setPick2] = useState(null);
  const [aiName, setAiName] = useState(me.name || '민준');
  const [aiRegion, setAiRegion] = useState(me.region || '서울특별시 성동구');
  const [aiResult, setAiResult] = useState(null);

  const selectedCountry = GLOBAL_COUNTRIES.find((c) => c.code === countryCode) || GLOBAL_COUNTRIES[0];
  const pwStrength = getPasswordStrength(password);
  const maxBirthYear = new Date().getFullYear() - 19;

  const handleCountryChange = (nextCode) => {
    setCountryCode(nextCode);
    const meta = GLOBAL_COUNTRIES.find((c) => c.code === nextCode);
    if (meta?.defaultLang) {
      setLanguage(meta.defaultLang);
    }
  };

  return (
    <>
      {pageHeader(recover ? '아이디 / 비밀번호 찾기' : signup ? t.signupTitle : t.loginTitle)}

      {signup && (
        <div className="signup-mode-bar">
          <button
            type="button"
            className={signupMode === 'manual' ? 'active' : ''}
            onClick={() => setSignupMode('manual')}
          >
            <Globe size={13} /> {t.globalSignupTab}
          </button>
          <button
            type="button"
            className={signupMode === 'ai' ? 'active' : ''}
            onClick={() => setSignupMode('ai')}
          >
            <Sparkles size={13} /> {t.aiInterviewTab}
          </button>
        </div>
      )}

      {signup && signupMode === 'ai' ? (
        <div className="ai-onboarding">
          <div className="ai-bubble-row">
            <span className="ai-avatar-dot">✦</span>
            <div className="ai-bubble">
              <strong>AI 컨시어지</strong>
              <p>{aiInterviewSteps[0].prompt}</p>
            </div>
          </div>

          <div className="ai-choice-grid">
            {aiInterviewSteps[0].options.map((opt) => (
              <button
                type="button"
                key={opt.label}
                className={pick1?.label === opt.label ? 'selected' : ''}
                onClick={() => setPick1(opt)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {pick1 && (
            <>
              <div className="ai-user-echo">{pick1.label}</div>
              <div className="ai-bubble-row">
                <span className="ai-avatar-dot">✦</span>
                <div className="ai-bubble">
                  <strong>AI 컨시어지</strong>
                  <p>{aiInterviewSteps[1].prompt}</p>
                </div>
              </div>
              <div className="ai-choice-grid">
                {aiInterviewSteps[1].options.map((opt) => (
                  <button
                    type="button"
                    key={opt.label}
                    className={pick2?.label === opt.label ? 'selected' : ''}
                    onClick={() => setPick2(opt)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {pick1 && pick2 && !aiResult && (
            <>
              <div className="ai-user-echo">{pick2.label}</div>
              <div className="ai-bubble-row">
                <span className="ai-avatar-dot">✦</span>
                <div className="ai-bubble">
                  <strong>AI 컨시어지</strong>
                  <p>활동 지역과 닉네임을 알려주시면 서버 AI 엔진이 프로필을 완성해 드릴게요.</p>
                </div>
              </div>
              <div className="ai-step3-card">
                <div className="chips">
                  {[
                    '서울특별시 성동구',
                    '서울특별시 강남구',
                    '일본 도쿄',
                    '베트남 호치민'
                  ].map((reg) => (
                    <button
                      type="button"
                      key={reg}
                      className={aiRegion === reg ? 'selected' : ''}
                      onClick={() => setAiRegion(reg)}
                    >
                      {reg.split(' ').at(-1)}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="온보딩 닉네임"
                  value={aiName}
                  maxLength={14}
                  placeholder="닉네임 입력"
                  onChange={(e) => setAiName(e.target.value)}
                />
                <button
                  type="button"
                  className="primary"
                  disabled={!aiName.trim() || submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      const res = await ttEngine.synthesizeOnboarding({
                        purposeLabel: pick1.label,
                        tempoLabel: pick2.label,
                        region: aiRegion,
                        name: aiName.trim(),
                        applyToProfile: false
                      });
                      setAiResult(res);
                    } catch (err) {
                      showToast(err.message);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  <Sparkles size={16} />{' '}
                  {submitting ? 'AI 프로필 생성 중...' : 'AI 프로필 완성하기'}
                </button>
              </div>
            </>
          )}

          {aiResult && (
            <div className="ai-result-card">
              <span className="eyebrow-gold">✦ AI PROFILE SYNTHESIS</span>
              <h3>{aiResult.synthesized.name}님의 에디토리얼 프로필</h3>
              <p className="ai-result-bio">&ldquo;{aiResult.synthesized.bio}&rdquo;</p>
              <div className="ai-result-tags">
                {(aiResult.synthesized.tags || []).map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
                <span>{aiResult.synthesized.region}</span>
              </div>
              <div className="ai-result-matches">
                <small>AI 엔진이 선별한 상위 궁합 추천 멤버</small>
                <div>
                  {(aiResult.topMatches || []).map((p) => (
                    <span key={p.id}>
                      <img src={photo(p)} alt={p.name} />
                      <b>{p.matchScore}%</b>
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  try {
                    const saved = await ttEngine.synthesizeOnboarding({
                      purposeLabel: pick1.label,
                      tempoLabel: pick2.label,
                      region: aiRegion,
                      name: aiName.trim(),
                      applyToProfile: true
                    });
                    if (saved.user) setMe(saved.user);
                    showToast('✦ AI 프로필을 서버에 저장하고 입장했어요!');
                    go('inbox');
                  } catch (err) {
                    showToast(err.message);
                  }
                }}
              >
                이 프로필로 채팅 시작하기 →
              </button>
            </div>
          )}
        </div>
      ) : (
        <form
          className="auth-form global-auth-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (recover) {
              showUnavailable(
                '이메일 복구 링크',
                'Resend API 키 연결 시 등록된 이메일로 비밀번호 재설정 링크가 자동 발송됩니다.'
              );
              return;
            }
            if (signup && (!termsAccepted || !privacyAccepted)) {
              showToast('필수 약관 및 개인정보 처리방침에 동의해주세요.');
              return;
            }
            setSubmitting(true);
            try {
              const session = signup
                ? await ttEngine.signup({
                    handle: handle.trim(),
                    email: email.trim(),
                    password,
                    name: displayName.trim() || handle.trim(),
                    gender,
                    countryCode,
                    language,
                    timezone: selectedCountry.tz,
                    region: selectedCountry.city,
                    birthYear: Number(birthYear),
                    termsAccepted,
                    privacyAccepted,
                    marketingOptIn,
                    ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {})
                  })
                : await ttEngine.login({ identifier: identifier.trim(), password });

              if (signup && language && language !== settings.language) {
                try {
                  localStorage.setItem('ttso_lang', language);
                } catch {
                  // ignore
                }
              }
              await hydrateSession(session);
              showToast(
                signup
                  ? '✦ 글로벌 회원가입 완료! 이메일 인증 센터에서 인증 배지를 받아보세요.'
                  : '안전하게 로그인했어요.'
              );
              go(signup ? 'account' : 'inbox');
            } catch (err) {
              showToast(err.message);
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {recover ? (
            <div className="segmented">
              {['아이디 찾기', '비밀번호 찾기'].map((lbl, i) => (
                <button
                  key={lbl}
                  type="button"
                  className={step === i ? 'chosen' : ''}
                  onClick={() => setStep(i)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          ) : (
            <div className="auth-brand">
              <Wordmark />
              <p className="auth-subline">
                {signup
                  ? '16+ Countries · 5-Language Real-time AI Auto-Translation'
                  : 'Email or Handle · scrypt + HttpOnly Security'}
              </p>
            </div>
          )}

          {signup && (
            <>
              <div className="segmented" role="group" aria-label="성별 선택">
                {[
                  ['female', `♀ ${t.femaleShort}`],
                  ['male', `♂ ${t.maleShort}`]
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={gender === val ? 'chosen' : ''}
                    onClick={() => setGender(val)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="form-grid-2">
                <label>
                  {t.countryLabel}
                  <select
                    aria-label={t.countryLabel}
                    value={countryCode}
                    onChange={(e) => handleCountryChange(e.target.value)}
                  >
                    {GLOBAL_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  AI Language
                  <select
                    aria-label="AI Language"
                    value={language}
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      selectLanguage?.(e.target.value);
                    }}
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.label}>
                        {l.short} · {l.native}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  {t.displayNameLabel}
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="예: Mina / 민아"
                    maxLength={16}
                    required
                  />
                </label>
                <label>
                  {t.birthYearLabel}
                  <input
                    type="number"
                    min={1930}
                    max={maxBirthYear}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    required
                  />
                </label>
              </div>

              <label>
                {t.emailLabel}
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </label>

              <label>
                {t.handleLabel}
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="영문/숫자 3~24자 (예: mina_seoul)"
                  pattern="^[a-zA-Z0-9._-]{3,24}$"
                  required
                  minLength={3}
                  maxLength={24}
                />
              </label>
            </>
          )}

          {!signup && (!recover || step === 1) && (
            <label>
              {t.loginIdentifierLabel}
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@domain.com 또는 talktalk_so / talktalk_her"
                required
                minLength={3}
              />
            </label>
          )}

          <label>
            {recover ? t.emailLabel : t.passwordLabel}
            <input
              type={recover ? 'email' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                recover
                  ? '가입한 이메일 주소를 입력해주세요.'
                  : signup
                  ? '영문+숫자 포함 8자 이상'
                  : '비밀번호 입력 (체험: demo1234!)'
              }
              required
              minLength={signup ? 8 : 6}
            />
            {signup && password && (
              <div className={`pw-meter ${pwStrength.cls}`}>
                <div className="pw-bars">
                  <i className={pwStrength.score >= 1 ? 'on' : ''} />
                  <i className={pwStrength.score >= 2 ? 'on' : ''} />
                  <i className={pwStrength.score >= 3 ? 'on' : ''} />
                </div>
                <small>{pwStrength.label}</small>
              </div>
            )}
          </label>

          {signup && (
            <div className="consent-box">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  required
                />
                <span>{t.termsRequired}</span>
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  required
                />
                <span>{t.privacyRequired}</span>
              </label>
              <label className="check-label optional">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                />
                <span>{t.marketingOptional}</span>
              </label>
              <div className="legal-quick-links">
                <button type="button" className="inline-link" onClick={() => go('legal/terms')}>
                  이용약관 보기
                </button>
                <button type="button" className="inline-link" onClick={() => go('legal/privacy')}>
                  개인정보처리방침
                </button>
                <button type="button" className="inline-link" onClick={() => go('legal/youth')}>
                  청소년보호정책
                </button>
              </div>
              <input
                aria-label="초대 리퍼럴 코드 (선택)"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="초대 코드 (선택 · 입력 시 양측 +500 PIN)"
                maxLength={24}
              />
            </div>
          )}

          <button type="submit" className="primary" disabled={submitting}>
            {submitting
              ? '처리 중...'
              : recover
              ? '복구 메일 발송'
              : signup
              ? t.submitSignupBtn
              : t.submitLoginBtn}
          </button>

          {!signup && !recover && (
            <div className="auth-alt-links">
              <button type="button" className="text-button" onClick={() => go('signup')}>
                {t.globalSignupTab} →
              </button>
              <button type="button" className="text-button" onClick={() => go('recover')}>
                아이디 / 비밀번호 찾기
              </button>
            </div>
          )}

          {signup && (
            <button type="button" className="text-button" onClick={() => go('login')}>
              이미 회원이신가요? {t.loginTitle} →
            </button>
          )}

          <p className="demo-caption">
            PIPA · GDPR · APPI 대응 · 비밀번호는 scrypt + 16B 솔트로 해싱되며 HttpOnly 쿠키로 보호됩니다.
          </p>
        </form>
      )}
    </>
  );
}

export function AccountCenter({
  me,
  setMe,
  t,
  pageHeader,
  showToast,
  go
}) {
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Email OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpPreview, setOtpPreview] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // Lifecycle state
  const [lifecycleAction, setLifecycleAction] = useState(null);
  const [lifecyclePassword, setLifecyclePassword] = useState('');
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  const isDemoAccount = me.id === 'u-demo' || me.id === 'u-female';
  const countryMeta =
    GLOBAL_COUNTRIES.find((c) => c.code === me.countryCode) || GLOBAL_COUNTRIES[0];

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await ttEngine.listSessions();
      setSessions(res.sessions || []);
    } catch {
      // ignore
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [me.id]);

  const requestOtp = async () => {
    setOtpBusy(true);
    try {
      const res = await ttEngine.requestEmailOtp();
      setOtpSent(true);
      setOtpPreview(res.previewCode || '');
      showToast(
        res.deliveryMode === 'resend-email'
          ? '이메일로 6자리 인증 코드를 발송했어요.'
          : `스테이징 미리보기 코드가 발급되었어요: ${res.previewCode}`
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const confirmOtp = async (e) => {
    e.preventDefault();
    if (otpCode.trim().length !== 6) return;
    setOtpBusy(true);
    try {
      const res = await ttEngine.confirmEmailOtp(otpCode.trim());
      if (res.user) setMe(res.user);
      setOtpSent(false);
      setOtpPreview('');
      setOtpCode('');
      showToast('✦ 이메일 인증이 완료되어 글로벌 신뢰 배지가 부여되었어요!');
    } catch (err) {
      showToast(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      await ttEngine.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('비밀번호를 변경하고 다른 기기 세션을 모두 로그아웃했어요.');
      loadSessions();
    } catch (err) {
      showToast(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  const handleLifecycleSubmit = async (e) => {
    e.preventDefault();
    if (!lifecycleAction) return;
    setLifecycleBusy(true);
    try {
      await ttEngine.updateAccountStatus({ action: lifecycleAction, password: lifecyclePassword });
      showToast(
        lifecycleAction === 'delete'
          ? '회원 탈퇴 및 개인정보 비식별 처리가 완료되었어요.'
          : '계정이 휴면 전환되었어요. 다시 로그인하면 즉시 복구됩니다.'
      );
      setLifecycleAction(null);
      setLifecyclePassword('');
      go('login');
    } catch (err) {
      showToast(err.message);
    } finally {
      setLifecycleBusy(false);
    }
  };

  return (
    <>
      {pageHeader(t.accountCenterTitle)}

      <div className="account-center">
        {/* Global Membership Identity Card */}
        <section className="account-card highlight">
          <div className="account-card-head">
            <span className="eyebrow-gold">
              <Globe size={12} /> GLOBAL MEMBERSHIP ID
            </span>
            <span className={`verify-pill ${me.emailVerified ? 'verified' : 'pending'}`}>
              {me.emailVerified ? (
                <>
                  <BadgeCheck size={13} /> {t.emailVerifiedBadge}
                </>
              ) : (
                <>
                  <ShieldAlert size={13} /> {t.emailUnverifiedBadge}
                </>
              )}
            </span>
          </div>

          <div className="account-identity-row">
            <div className="account-avatar-badge">
              <UserRound size={22} />
            </div>
            <div>
              <h3>
                {me.name} <small>@{me.handle}</small>
              </h3>
              <p>
                {me.gender === 'female' ? '♀' : '♂'} {me.age} · {countryMeta.code} ({me.timezone || countryMeta.tz})
              </p>
              <span className="tier-mini-tag">
                TIER: {(me.membershipTier || 'free').toUpperCase()} · {me.preferredLanguage || '한국어'}
              </span>
            </div>
          </div>

          <div className="account-email-box">
            <div className="account-email-meta">
              <Mail size={15} />
              <span>{me.email || '등록된 이메일 없음 (프로필 편집에서 추가)'}</span>
            </div>

            {!me.emailVerified && me.email && (
              <div className="otp-panel">
                {!otpSent ? (
                  <button
                    type="button"
                    className="primary sm"
                    disabled={otpBusy}
                    onClick={requestOtp}
                  >
                    {otpBusy ? '발송 중...' : t.sendOtpBtn}
                  </button>
                ) : (
                  <form className="otp-form" onSubmit={confirmOtp}>
                    {otpPreview && (
                      <div className="otp-preview-banner">
                        <ShieldCheck size={13} />
                        <span>
                          스테이징 테스트 코드: <strong>{otpPreview}</strong> (Resend 연동 시 실제 이메일 발송)
                        </span>
                      </div>
                    )}
                    <div className="otp-input-row">
                      <input
                        aria-label="6자리 인증코드"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6자리 숫자 입력"
                        required
                      />
                      <button type="submit" className="primary sm" disabled={otpBusy || otpCode.length !== 6}>
                        <Check size={14} /> {t.confirmOtpBtn}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Active Devices & Sessions */}
        <section className="account-card">
          <div className="account-card-head">
            <h4>
              <MonitorSmartphone size={15} /> {t.activeSessionsTitle}
            </h4>
            <button
              type="button"
              className="mini-outline-btn"
              onClick={async () => {
                await ttEngine.revokeOtherSessions();
                showToast('현재 기기 외 모든 세션을 로그아웃했어요.');
                loadSessions();
              }}
            >
              {t.revokeOthersBtn}
            </button>
          </div>
          {loadingSessions ? (
            <p className="muted-sm">세션 목록을 불러오는 중...</p>
          ) : (
            <div className="session-list">
              {sessions.map((s) => (
                <div key={s.id} className="session-row">
                  <div>
                    <strong>
                      {s.deviceLabel}
                      {s.isCurrent && <em className="current-pill">현재 기기</em>}
                    </strong>
                    <small>{new Date(s.createdAt).toLocaleString('ko-KR')}</small>
                  </div>
                  {!s.isCurrent && (
                    <button
                      type="button"
                      className="session-revoke-btn"
                      onClick={async () => {
                        await ttEngine.revokeSession(s.id);
                        showToast('선택한 기기 세션을 종료했어요.');
                        loadSessions();
                      }}
                    >
                      <LogOut size={13} /> 종료
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Password Change */}
        <section className="account-card">
          <div className="account-card-head">
            <h4>
              <KeyRound size={15} /> {t.changePasswordTitle}
            </h4>
          </div>
          {isDemoAccount ? (
            <p className="muted-sm">
              공용 체험 계정(@{me.handle})은 비밀번호가 고정되어 있습니다.{' '}
              <button type="button" className="inline-link" onClick={() => go('signup')}>
                신규 글로벌 회원 가입 →
              </button>
            </p>
          ) : (
            <form className="compact-form" onSubmit={handlePasswordChange}>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="현재 비밀번호"
                required
                minLength={6}
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="새 비밀번호 (영문+숫자 8자 이상)"
                required
                minLength={8}
              />
              <button type="submit" className="primary sm" disabled={pwBusy}>
                {pwBusy ? '변경 중...' : t.changePasswordTitle}
              </button>
            </form>
          )}
        </section>

        {/* Account Lifecycle (Dormant / Delete) */}
        <section className="account-card danger-card">
          <div className="account-card-head">
            <h4>
              <ShieldAlert size={15} /> {t.lifecycleTitle}
            </h4>
          </div>
          {isDemoAccount ? (
            <p className="muted-sm">
              체험 계정은 보호 모드입니다. 신규 가입한 계정에서 휴면 전환·회원 탈퇴(PII 비식별 파기)를 직접 테스트할 수 있어요.
            </p>
          ) : (
            <>
              <div className="lifecycle-btns">
                <button
                  type="button"
                  className={`mini-outline-btn ${lifecycleAction === 'dormant' ? 'active' : ''}`}
                  onClick={() => setLifecycleAction(lifecycleAction === 'dormant' ? null : 'dormant')}
                >
                  <Moon size={13} /> {t.dormantBtn}
                </button>
                <button
                  type="button"
                  className={`mini-danger-btn ${lifecycleAction === 'delete' ? 'active' : ''}`}
                  onClick={() => setLifecycleAction(lifecycleAction === 'delete' ? null : 'delete')}
                >
                  <Trash2 size={13} /> {t.deleteAccountBtn}
                </button>
              </div>
              {lifecycleAction && (
                <form className="compact-form" onSubmit={handleLifecycleSubmit}>
                  <p className="muted-sm">
                    {lifecycleAction === 'delete'
                      ? '탈퇴 시 아이디·이메일·프로필이 즉시 비식별화되고 모든 세션이 폐기됩니다.'
                      : '휴면 전환 시 추천 목록에서 비노출되며, 다시 로그인하면 즉시 복구됩니다.'}
                  </p>
                  <input
                    type="password"
                    value={lifecyclePassword}
                    onChange={(e) => setLifecyclePassword(e.target.value)}
                    placeholder="본인 확인 비밀번호 입력"
                    required
                    minLength={6}
                  />
                  <button type="submit" className="primary sm" disabled={lifecycleBusy}>
                    {lifecycleBusy
                      ? '처리 중...'
                      : lifecycleAction === 'delete'
                      ? '영구 탈퇴 확인'
                      : '휴면 전환 확인'}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
