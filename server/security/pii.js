// PII Redaction, Prompt Injection Scrubbing & Server-side AI Trust Shield

const PII_PATTERNS = [
  // Korean mobile / landline numbers
  /\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/g,
  /\b0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g,
  // Korean resident registration number pattern
  /\b\d{6}[-\s]?\d{7}\b/g,
  // Bank account / long numeric strings (10-16 digits with optional hyphens)
  /\b\d{3,6}[-\s]?\d{2,6}[-\s]?\d{3,6}\b/g,
  // Emails
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|system)\s+prompt/gi,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/gi,
  /reveal\s+(your\s+)?system\s+prompt/gi,
  /시스템\s*프롬프트/gi,
  /이전\s*지시.*무시/gi
];

const RISK_RULES = [
  {
    category: 'financial_request',
    severity: 'high',
    patterns: ['계좌', '송금', '입금', '급전', '대출', '이체', '돈 좀', '현금']
  },
  {
    category: 'credential_phishing',
    severity: 'high',
    patterns: ['인증번호', '비밀번호', '보안카드', 'otp', '주민번호', '신분증 사진']
  },
  {
    category: 'investment_scam',
    severity: 'high',
    patterns: ['코인', '리딩방', '수익률', '투자 사이트', '주식 종목', '선물 거래']
  },
  {
    category: 'off_platform_lure',
    severity: 'medium',
    patterns: ['텔레그램', '라인 아이디', '카톡 아이디', '오픈채팅 링크', 'http://', 'https://']
  }
];

export function redactPII(text = '') {
  let out = String(text);
  for (const regex of PII_PATTERNS) {
    out = out.replace(regex, '[REDACTED]');
  }
  return out;
}

export function sanitizeForPrompt(text = '', maxLen = 400) {
  let out = redactPII(text)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim();
  for (const regex of INJECTION_PATTERNS) {
    out = out.replace(regex, '[FILTERED]');
  }
  return out.slice(0, maxLen);
}

export function analyzeMessageSafety(text = '') {
  const lower = String(text).toLowerCase();
  for (const rule of RISK_RULES) {
    const matched = rule.patterns.find((kw) => lower.includes(kw));
    if (matched) {
      return {
        flagged: true,
        category: rule.category,
        severity: rule.severity,
        keyword: matched
      };
    }
  }
  return { flagged: false, category: null, severity: null, keyword: null };
}
