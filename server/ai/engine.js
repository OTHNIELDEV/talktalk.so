import { config } from '../config.js';
import { BLIND_HOST_QUESTIONS } from '../seedData.js';
import { sanitizeForPrompt } from '../security/pii.js';

const translationCache = new Map();

export const LANG_META = {
  ko: { code: 'KO', label: '한국어' },
  en: { code: 'EN', label: 'English' },
  ja: { code: 'JA', label: '日本語' },
  vi: { code: 'VI', label: 'Tiếng Việt' },
  zh: { code: 'ZH', label: '中文' }
};

export function languageLabelToCode(label = '한국어') {
  if (label === 'English' || label === 'en') return 'en';
  if (label === '日本語' || label === 'ja') return 'ja';
  if (label === 'Tiếng Việt' || label === 'vi') return 'vi';
  if (label === '中文' || label === 'zh') return 'zh';
  return 'ko';
}

export function inferUserNativeLang(user) {
  if (!user) return 'ko';
  const region = user.region || '';
  if (region.includes('일본') || region.toLowerCase().includes('japan')) return 'ja';
  if (region.includes('베트남') || region.toLowerCase().includes('vietnam')) return 'vi';
  if (region.includes('중국') || region.includes('대만') || region.toLowerCase().includes('china')) return 'zh';
  if (region.includes('필리핀') || region.toLowerCase().includes('philippines')) return 'en';
  if (region.includes('미국') || region.includes('영국') || region.includes('호주')) return 'en';
  return 'ko';
}

export function detectLanguage(text = '') {
  const s = String(text);
  if (/[\u3040-\u30FF]/.test(s)) return 'ja';
  if (/[\uAC00-\uD7AF]/.test(s)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
  if (/[ăâđêôơưĂÂĐÊÔƠƯàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/i.test(s)) return 'vi';
  return 'en';
}

let lastGeminiDiag = {
  ok: null,
  model: config.geminiModel,
  httpStatus: null,
  errorCode: null
};

export function getAiDiagnostics() {
  return {
    configured: Boolean(config.geminiApiKey),
    ...lastGeminiDiag
  };
}

async function invokeGeminiModel(model, systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;
    const generationConfig = {
      temperature: 0.45,
      maxOutputTokens: 1024
    };
    if (model.startsWith('gemini-2.5') || model === 'gemini-flash-latest') {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiApiKey
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig
      })
    });
    if (!res.ok) {
      let errReason = `HTTP_${res.status}`;
      try {
        const errJson = await res.json();
        const reason =
          errJson?.error?.details?.[0]?.reason ||
          errJson?.error?.status ||
          errJson?.error?.message?.slice(0, 80);
        if (reason) errReason = String(reason);
      } catch {
        // ignore body parse failure
      }
      lastGeminiDiag = { ok: false, model, httpStatus: res.status, errorCode: errReason };
      console.warn('[tt.so gemini]', model, res.status, errReason);
      return { text: null, retryable: res.status === 404 || res.status === 429 || res.status >= 500 };
    }
    const json = await res.json();
    const parts = json?.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => typeof p?.text === 'string' && !p.thought)
      .map((p) => p.text)
      .join('')
      .trim();
    if (text) {
      lastGeminiDiag = { ok: true, model, httpStatus: 200, errorCode: null };
      return { text, retryable: false };
    }
    lastGeminiDiag = { ok: false, model, httpStatus: 200, errorCode: 'EMPTY_CANDIDATE' };
    return { text: null, retryable: true };
  } catch (err) {
    const code = err?.name === 'AbortError' ? 'TIMEOUT' : err?.name || 'FETCH_ERROR';
    lastGeminiDiag = { ok: false, model, httpStatus: null, errorCode: code };
    console.warn('[tt.so gemini]', model, code);
    return { text: null, retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}

let cachedDiscoveredModel = null;

async function discoverAvailableGeminiModel() {
  if (cachedDiscoveredModel) return cachedDiscoveredModel;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=50', {
      headers: { 'x-goog-api-key': config.geminiApiKey },
      signal: controller.signal
    });
    if (!res.ok) return null;
    const json = await res.json();
    const candidates = (json?.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => name.startsWith('gemini-') && !name.includes('embedding') && !name.includes('tts') && !name.includes('image'));

    const priority = [
      (n) => /flash-latest/i.test(n),
      (n) => /gemini-2\.5-flash$/i.test(n),
      (n) => /gemini-3.*flash/i.test(n),
      (n) => /gemini-2\.5-flash/i.test(n),
      (n) => /flash/i.test(n),
      () => true
    ];
    for (const pred of priority) {
      const hit = candidates.find(pred);
      if (hit) {
        cachedDiscoveredModel = hit;
        return hit;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiText(systemPrompt, userPrompt) {
  if (!config.geminiApiKey) return null;
  const tried = new Set();
  const initialModels = [
    ...(cachedDiscoveredModel ? [cachedDiscoveredModel] : []),
    config.geminiModel,
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash'
  ];
  let sawNotFound = false;

  for (const model of initialModels) {
    if (!model || tried.has(model)) continue;
    tried.add(model);
    const result = await invokeGeminiModel(model, systemPrompt, userPrompt);
    if (result.text) {
      cachedDiscoveredModel = model;
      return result.text;
    }
    if (lastGeminiDiag.httpStatus === 404) sawNotFound = true;
    if (!result.retryable) break;
  }

  if (sawNotFound) {
    const discovered = await discoverAvailableGeminiModel();
    if (discovered && !tried.has(discovered)) {
      const result = await invokeGeminiModel(discovered, systemPrompt, userPrompt);
      if (result.text) return result.text;
    }
  }
  return null;
}

export function getAiMode() {
  return config.geminiApiKey ? 'gemini' : 'local-contextual';
}

export function scoreCompatibility(me, candidate) {
  const sameCity =
    me?.region && candidate?.region && me.region.split(' ')[0] === candidate.region.split(' ')[0];
  const myInterests = new Set(me?.interests || []);
  const shared = (candidate?.interests || []).filter((x) => myInterests.has(x));
  const samePurpose = me?.purpose && candidate?.purpose && me.purpose === candidate.purpose;

  let hash = 0;
  for (const ch of String(candidate.id || 'x')) hash = (hash * 31 + ch.charCodeAt(0)) % 97;

  const tempo = Math.min(98, 86 + (samePurpose ? 5 : 2) + (hash % 7));
  const taste = Math.min(98, 87 + Math.min(6, shared.length * 3) + ((hash + 3) % 6));
  const vibe = Math.min(98, 86 + (sameCity ? 4 : 2) + ((hash + 5) % 6));
  const matchScore = Math.round((tempo + taste + vibe) / 3);

  const nativeLang = inferUserNativeLang(candidate);
  const isGlobal = nativeLang !== 'ko';

  let matchReason = '';
  if (isGlobal) {
    matchReason = `실시간 AI 자동번역(${LANG_META[nativeLang].code} ↔ KO)으로 언어 장벽 없이 자연스럽게 대화할 수 있어요`;
  } else if (shared.length > 0) {
    matchReason = `두 분 다 ${shared.slice(0, 2).join('·')} 취향을 공유하고 대화 템포가 잘 맞아요`;
  } else if (sameCity) {
    matchReason = `${me.region.split(' ')[0]} 생활권과 ${candidate.voiceMood || '편안한'} 대화 온도가 잘 어울려요`;
  } else {
    matchReason = `${candidate.purpose} 성향과 ${candidate.interests?.[0] || '일상'} 취향이 자연스럽게 맞닿아 있어요`;
  }

  return {
    matchScore,
    matchReason,
    nativeLang,
    isGlobal,
    compat: { tempo, taste, vibe }
  };
}

export async function generateWingmanReply({ me, partner, messages = [], tone = 'soft', isBlind = false }) {
  const recent = messages
    .slice(-4)
    .map((m) => `${m.senderId === me.id ? '나' : '상대'}: ${sanitizeForPrompt(m.text, 160)}`)
    .join('\n');

  const toneLabel =
    tone === 'witty' ? '재치있고 센스 있는' : tone === 'date' ? '부담 없이 만남/약속을 제안하는' : '부드럽고 다정한';

  const geminiOut = await callGeminiText(
    'You are talktalk.so AI Wingman Concierge. Suggest ONE natural Korean reply (max 90 chars) matching the requested tone. Never include quotes or explanations.',
    `상대 정보: ${sanitizeForPrompt(partner?.name || '익명의 상대', 24)}, 관심사: ${sanitizeForPrompt(
      (partner?.interests || []).join(', '),
      60
    )}, 톤: ${toneLabel}\n최근 대화:\n${recent || '대화 시작 전'}`
  );
  if (geminiOut) {
    return { text: geminiOut.replace(/^["']|["']$/g, '').slice(0, 140), source: 'gemini' };
  }

  const lastText = (messages.at(-1)?.text || '').toLowerCase();
  if (isBlind) {
    const blindReplies = {
      soft: '저도 오늘 밤 조용히 음악 들으면서 쉬고 있었어요. 평소 어떤 분위기 좋아하세요?',
      witty: '블라인드챗이라 그런지 문장 하나하나가 더 집중되네요 ✨ 사진이 점점 선명해지는 중이에요!',
      date: '대화가 정말 잘 통하네요! 사진이 다 열리면 이번 주말에 가볍게 커피 한 잔 하실래요?'
    };
    return { text: blindReplies[tone] || blindReplies.soft, source: 'local-contextual' };
  }

  if (lastText.includes('커피') || lastText.includes('카페')) {
    const byTone = {
      soft: '저도 분위기 좋은 카페 가는 거 정말 좋아해요! 요즘 자주 가시는 곳 있으세요?',
      witty: '카페 얘기 나오면 시간 가는 줄 모르죠 ☕ 최애 메뉴가 아메리카노파세요 라떼파세요?',
      date: '좋아하시는 카페 분위기 궁금해요! 이번 주말에 같이 커피 한 잔 하실래요?'
    };
    return { text: byTone[tone] || byTone.soft, source: 'local-contextual' };
  }

  if (lastText.includes('주말') || lastText.includes('노래') || lastText.includes('음악')) {
    const byTone = {
      soft: '저는 주말에 조용히 음악 들으면서 산책하는 걸 좋아해요. 요즘 자주 들으시는 곡 있나요?',
      witty: '취향 플레이리스트 공유하면 벌써 절반은 가까워진 기분인데요 🎧 한 곡만 추천해 주세요!',
      date: '이번 주말에 음악 좋은 카페나 리스닝 바에서 잠깐 이야기 나눠볼까요?'
    };
    return { text: byTone[tone] || byTone.soft, source: 'local-contextual' };
  }

  const preset = partner?.aiReplies?.[tone];
  return {
    text:
      preset ||
      '안녕하세요! 프로필 분위기가 따뜻해서 먼저 인사드려요. 오늘 하루는 어떠셨나요?',
    source: 'local-contextual',
    ...(config.geminiApiKey && lastGeminiDiag.errorCode ? { fallbackReason: lastGeminiDiag.errorCode } : {})
  };
}

// Curated multi-language phrase bank for crisp local cross-border demo translations
const PHRASE_MAP = [
  {
    match: ['hello! how was your day', 'how was your day'],
    ko: '안녕하세요! 오늘 하루는 어떠셨어요?',
    en: 'Hello! How was your day?',
    ja: 'こんにちは！今日はどんな一日でしたか？',
    vi: 'Xin chào! Hôm nay của bạn thế nào?',
    nuance: '가볍고 다정한 안부 인사'
  },
  {
    match: ['good morning', 'relaxing day'],
    ko: '좋은 아침이에요. 편안한 하루 보내세요!',
    en: 'Good morning. Have a relaxing day!',
    ja: 'おはようございます。穏やかな一日をお過ごしください！',
    vi: 'Chào buổi sáng. Chúc bạn một ngày thật thư thái!',
    nuance: '부드럽고 온화한 아침 인사'
  },
  {
    match: ['안녕하세요', '오늘 하루는 어떠셨어요'],
    ko: '안녕하세요! 오늘 하루는 어떠셨어요?',
    en: 'Hi there! How has your day been going?',
    ja: 'こんにちは！今日一日いかがでしたか？',
    vi: 'Xin chào! Hôm nay của bạn thế nào rồi?',
    nuance: '정중하고 따뜻한 첫인사'
  },
  {
    match: ['반가워요'],
    ko: '반가워요 :)',
    en: 'So nice to meet you :)',
    ja: 'お会いできて嬉しいです :)',
    vi: 'Rất vui được làm quen với bạn :)',
    nuance: '친근하고 편안한 호감 표현'
  },
  {
    match: ['좋은 아침'],
    ko: '좋은 아침이에요!',
    en: 'Good morning!',
    ja: 'おはようございます！',
    vi: 'Chào buổi sáng nhé!',
    nuance: '산뜻한 아침 안부'
  },
  {
    match: ['주말에는 주로 뭐 하세요'],
    ko: '주말에는 주로 뭐 하세요?',
    en: 'What do you usually like to do on weekends?',
    ja: '週末は普段どんなふうに過ごされますか？',
    vi: 'Cuối tuần bạn thường thích làm gì?',
    nuance: '상대 취향을 묻는 자연스러운 질문'
  },
  {
    match: ['오늘 날씨가 정말 좋네요'],
    ko: '오늘 날씨가 정말 좋네요!',
    en: 'The weather is so lovely today!',
    ja: '今日は本当にいいお天気ですね！',
    vi: 'Thời tiết hôm nay đẹp quá!',
    nuance: '부담 없이 대화를 여는 일상 멘트'
  },
  {
    match: ['커피', '카페'],
    ko: '분위기 좋은 카페에서 커피 한 잔 함께 나누면 좋겠어요.',
    en: 'It would be lovely to share a cup of coffee at a cozy cafe.',
    ja: '雰囲気のいいカフェで一緒にコーヒーを楽しめたら素敵ですね。',
    vi: 'Thật tuyệt nếu chúng ta có thể cùng uống cà phê ở một quán thật ấm cúng.',
    nuance: '자연스러운 취향 공감·제안'
  },
  {
    match: ['만나', '주말에'],
    ko: '시간 되실 때 편하게 만나서 이야기 나눠요.',
    en: 'Let’s meet up and chat comfortably whenever you have time.',
    ja: 'お時間のあるときに、ゆっくりお会いしてお話ししましょう。',
    vi: 'Khi nào rảnh mình hẹn gặp nhau trò chuyện thoải mái nhé.',
    nuance: '부담을 덜어주는 부드러운 약속 제안'
  }
];

export async function translateWithNuance({ text, partner, targetLang = 'ko', sourceLang = 'auto' }) {
  const safeText = sanitizeForPrompt(text, 400);
  const detected = sourceLang === 'auto' ? detectLanguage(safeText) : sourceLang;
  const resolvedTarget = targetLang || 'ko';

  // If same language, pick natural reverse partner language when explicitly requested
  const effectiveTarget =
    resolvedTarget === detected
      ? inferUserNativeLang(partner) !== detected
        ? inferUserNativeLang(partner)
        : detected === 'ko'
        ? 'en'
        : 'ko'
      : resolvedTarget;

  const pair = `${LANG_META[detected]?.code || 'AUTO'} → ${LANG_META[effectiveTarget]?.code || 'KO'}`;

  const cacheKey = `${detected}|${effectiveTarget}|${safeText}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  const geminiOut = await callGeminiText(
    `You are talktalk.so Global AI Auto-Translator for international chat. Translate the user's message naturally from ${
      LANG_META[detected]?.label || 'source'
    } to ${
      LANG_META[effectiveTarget]?.label || 'Korean'
    }, preserving warmth, politeness, and nuance. Return ONLY "<translation> · <brief nuance note in Korean>" (max 150 chars).`,
    safeText
  );
  if (geminiOut) {
    const out = {
      translated: geminiOut.slice(0, 200),
      sourceLang: detected,
      targetLang: effectiveTarget,
      pair,
      source: 'gemini'
    };
    if (translationCache.size >= 500) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, out);
    return out;
  }

  const lower = safeText.toLowerCase();
  const matched = PHRASE_MAP.find((entry) => entry.match.some((kw) => lower.includes(kw)));
  if (matched && matched[effectiveTarget]) {
    return {
      translated: `${matched[effectiveTarget]} · ${matched.nuance}`,
      sourceLang: detected,
      targetLang: effectiveTarget,
      pair,
      source: 'local-contextual',
      ...(config.geminiApiKey && lastGeminiDiag.errorCode ? { fallbackReason: lastGeminiDiag.errorCode } : {})
    };
  }

  const fallbackTemplates = {
    ko: `"${safeText.slice(0, 44)}${safeText.length > 44 ? '…' : ''}"의 자연스러운 한국어 뉘앙스 번역`,
    en: `Natural English: "${safeText.slice(0, 44)}${safeText.length > 44 ? '…' : ''}" (warm & polite tone)`,
    ja: `自然な日本語訳：「${safeText.slice(0, 36)}${safeText.length > 36 ? '…' : ''}」（丁寧で温かな口調）`,
    vi: `Bản dịch tiếng Việt tự nhiên: "${safeText.slice(0, 40)}${safeText.length > 40 ? '…' : ''}" (giọng điệu thân thiện)`,
    zh: `自然中文翻译：“${safeText.slice(0, 36)}${safeText.length > 36 ? '…' : ''}”（温暖礼貌的语气）`
  };

  return {
    translated: fallbackTemplates[effectiveTarget] || fallbackTemplates.ko,
    sourceLang: detected,
    targetLang: effectiveTarget,
    pair,
    source: 'local-contextual',
    ...(config.geminiApiKey && lastGeminiDiag.errorCode ? { fallbackReason: lastGeminiDiag.errorCode } : {})
  };
}

export function synthesizeOnboarding({ purposeLabel, tempoLabel, region, name }) {
  const purposeMap = {
    '퇴근 후 가벼운 일상 대화': { purpose: '친구만들기', tag: '일상대화', part: '하루 끝 편안한 대화를 나누고' },
    '취향 맞는 설레는 데이트': { purpose: '데이트', tag: '데이트', part: '취향이 닮은 사람과 설레는 시간을 보내고' },
    '주말 전시·카페 산책 메이트': { purpose: '이성친구', tag: '카페·전시', part: '주말 오후 전시와 카페 산책을 즐기고' },
    '글로벌 언어·문화 교류': { purpose: '친구만들기', tag: '글로벌', part: '새로운 문화와 언어의 온도를 나누고' }
  };
  const tempoMap = {
    '차분하고 깊이 있는 심야 대화': { mood: '차분한 심야 톤', end: '차분한 밤 대화를 좋아해요.' },
    '밝고 유쾌한 티키타카': { mood: '밝은 카페 톤', end: '유쾌하고 따뜻한 티키타카를 좋아해요.' },
    '서두르지 않는 여유로운 템포': { mood: '여유로운 어쿠스틱 톤', end: '천천히 서로를 알아가는 속도를 좋아해요.' }
  };

  const p = purposeMap[purposeLabel] || { purpose: '데이트', tag: '일상', part: '따뜻한 대화를 나누고' };
  const t = tempoMap[tempoLabel] || { mood: '차분한 심야 톤', end: '편안한 속도로 알아가는 걸 좋아해요.' };

  return {
    name,
    region,
    purpose: p.purpose,
    mood: t.mood,
    tags: [p.tag, t.mood],
    bio: `${p.part}, ${t.end}`
  };
}

export function getBlindHostState(hostStep, myMessageCount) {
  const claritySteps = [0, 30, 60, 85, 100];
  const blurSteps = [18, 12, 7, 3, 0];
  const idx = Math.min(myMessageCount, config.blindRevealThreshold);
  return {
    clarity: claritySteps[idx],
    blurPx: blurSteps[idx],
    unlocked: idx >= config.blindRevealThreshold,
    progress: idx,
    threshold: config.blindRevealThreshold,
    hostQuestion: BLIND_HOST_QUESTIONS[hostStep] || null
  };
}
