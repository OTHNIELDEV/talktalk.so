import { z } from 'zod';

export function cleanText(value, maxLen = 2000) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export const signupSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(3, '아이디는 3자 이상이어야 합니다.')
    .max(24, '아이디는 24자 이하여야 합니다.')
    .regex(/^[a-zA-Z0-9._-]+$/, '아이디는 영문, 숫자, ., _, - 만 사용할 수 있습니다.'),
  password: z.string().min(6, '비밀번호는 6자 이상이어야 합니다.').max(128),
  name: z.string().trim().min(1).max(16).optional(),
  gender: z.enum(['male', 'female']).optional(),
  age: z.coerce.number().int().min(19).max(100).optional(),
  region: z.string().trim().min(2).max(40).optional(),
  bio: z.string().max(300).optional(),
  mood: z.string().max(40).optional()
});

export const loginSchema = z.object({
  handle: z.string().trim().min(3).max(40),
  password: z.string().min(6).max(128)
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(16),
  age: z.coerce.number().int().min(19).max(100),
  region: z.string().trim().min(2).max(40),
  bio: z.string().max(300),
  mood: z.string().max(40).optional()
});

export const settingsUpdateSchema = z.object({
  notifications: z.boolean().optional(),
  voice: z.boolean().optional(),
  public: z.boolean().optional(),
  translate: z.boolean().optional(),
  font: z.enum(['작게', '보통', '크게']).optional(),
  translation: z.enum(['끄기', '자동', '항상']).optional(),
  language: z.enum(['한국어', 'English', '日本語', 'Tiếng Việt', '中文']).optional(),
  blindNickname: z.string().trim().min(1).max(12).optional()
});

export const messageSchema = z.object({
  text: z.string().trim().min(1, '메시지를 입력해주세요.').max(2000),
  isHostAnswer: z.boolean().optional()
});

export const directRoomSchema = z.object({
  targetId: z.string().trim().min(1).max(64)
});

export const todayPostSchema = z.object({
  body: z.string().trim().min(1).max(300)
});

export const reportSchema = z.object({
  targetId: z.string().trim().min(1).max(64),
  reason: z.enum(['불쾌한 대화', '금전 요구', '부적절한 프로필', '기타']),
  alsoBlock: z.boolean().optional()
});

export const wingmanSchema = z.object({
  roomId: z.string().trim().min(1).max(64),
  tone: z.enum(['soft', 'witty', 'date']).default('soft')
});

export const translateSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  partnerId: z.string().max(64).optional(),
  targetLang: z.enum(['ko', 'en', 'ja', 'vi', 'zh']).optional(),
  sourceLang: z.enum(['ko', 'en', 'ja', 'vi', 'zh', 'auto']).optional()
});

export const onboardingSchema = z.object({
  purposeLabel: z.string().trim().min(1).max(60),
  tempoLabel: z.string().trim().min(1).max(60),
  region: z.string().trim().min(2).max(40),
  name: z.string().trim().min(1).max(16),
  applyToProfile: z.boolean().optional()
});
