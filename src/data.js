export const people = [
  {
    id: 1,
    name: '나니!',
    age: 28,
    region: '서울특별시 용산구',
    distance: '1.8km',
    bio: '쫑쫑 ~ o3o 🦋 한남동 카페 투어와 전시 보는 걸 좋아해요',
    tags: ['한국어', '영어'],
    interests: ['카페투어', '전시회', '필름사진'],
    image: 1,
    online: true,
    activeText: '방금 접속',
    voiceDuration: '0:14',
    voiceMood: '따뜻한 카페 톤',
    matchScore: 95,
    matchReason: '늦은 오후 카페·전시 취향과 편안한 대화 템포가 잘 맞아요',
    compat: { tempo: 94, taste: 96, vibe: 93 },
    hello: '안녕하세요! 오늘 하루는 어떠셨어요?',
    helloTranslated: 'Hi there! How has your day been going? · 다정하고 여유로운 인사 톤',
    purpose: '데이트',
    todayCaption: '오후 햇살 좋은 창가 자리에서 아이스 아메리카노 한 잔 ☕ 오늘 유난히 여유롭네요.',
    aiReplies: {
      soft: '한남동 쪽 전시 자주 가시나 봐요! 요즘 인상 깊었던 전시 있으셨나요?',
      witty: '창가 자리 햇살까지 완벽하네요 ☕ 혹시 나니님만의 단골 카페 1순위 궁금해요!',
      date: '이번 주말에 용산 근처 전시 보고 커피 한 잔 하실래요?'
    }
  },
  {
    id: 2,
    name: '빵하나♡',
    age: 23,
    region: '부산광역시 금정구',
    distance: '3.2km',
    bio: '소소한 일상을 함께 나눠요 ☕ 바다 근처 베이커리 좋아해요',
    tags: ['이성친구', '영어'],
    interests: ['베이킹', '바다산책', '브런치'],
    image: 2,
    online: true,
    activeText: '방금 접속',
    voiceDuration: null,
    voiceMood: '밝고 경쾌한 톤',
    matchScore: 92,
    matchReason: '소소한 일상을 자주 공유하는 밝은 대화 리듬이 잘 어울려요',
    compat: { tempo: 91, taste: 93, vibe: 92 },
    hello: '반가워요 :)',
    helloTranslated: 'Nice to meet you :) · 친근하고 가벼운 첫인사',
    purpose: '이성친구',
    todayCaption: '갓 구운 소금빵이랑 따뜻한 라떼! 주말에 같이 빵지순례 갈 사람 있나요?',
    aiReplies: {
      soft: '반가워요! 소금빵 좋아하시는군요, 요즘 제일 맛있었던 베이커리가 어디예요?',
      witty: '빵지순례 멤버 모집 마감 전인가요? 저 소금빵 감별사입니다 🥐',
      date: '날 좋은 날 바다 근처 브런치 카페에서 같이 라떼 한 잔 해요!'
    }
  },
  {
    id: 3,
    name: '서수진♥',
    age: 30,
    region: '서울특별시 용산구',
    distance: '2.4km',
    bio: '좋은 사람과 좋은 이야기, 노을 질 때 한강 산책 좋아해요',
    tags: ['한국어', '여행'],
    interests: ['한강산책', '여행', '와인'],
    image: 3,
    online: false,
    activeText: '1시간 전',
    voiceDuration: '0:19',
    voiceMood: '차분한 심야 라디오',
    matchScore: 94,
    matchReason: '노을 산책·와인처럼 차분한 취향과 깊이 있는 대화 결이 비슷해요',
    compat: { tempo: 96, taste: 92, vibe: 95 },
    hello: '주말에는 주로 뭐 하세요?',
    helloTranslated: 'What do you usually like to do on weekends? · 차분한 관심 표현',
    purpose: '친구만들기',
    todayCaption: '노을 빛이 너무 예뻤던 강변 산책길. 선선한 바람 맞으니 기분이 좋아지네요.',
    aiReplies: {
      soft: '저는 주말 오후에 한강 걷거나 조용한 카페 가는 걸 좋아해요. 수진님은요?',
      witty: '노을 맛집 산책 코스를 이미 알고 계신 것 같은데요! 저도 슬쩍 추천받아도 될까요?',
      date: '선선한 저녁에 한강 노을 보면서 가볍게 산책하고 와인 한 잔 어때요?'
    }
  },
  {
    id: 4,
    name: '다행당',
    age: 28,
    region: '경상남도 거제시',
    distance: '6.1km',
    bio: '산책하고 커피 마시는 걸 좋아해요.',
    tags: ['이성친구', '친구만들기'],
    interests: ['해안산책', '드라이브', '핸드드립'],
    image: 4,
    online: true,
    activeText: '방금 접속',
    voiceDuration: null,
    voiceMood: '편안한 오후 톤',
    matchScore: 89,
    matchReason: '부담 없는 일상 대화와 자연·커피 취향이 자연스럽게 맞닿아 있어요',
    compat: { tempo: 88, taste: 90, vibe: 89 },
    hello: '오늘 날씨가 정말 좋네요!',
    helloTranslated: 'The weather is so lovely today! · 산뜻하게 대화 여는 톤',
    purpose: '이성친구',
    todayCaption: '바다 바람 쐬며 가볍게 산책 중 🌊 오늘 날씨 정말 완벽해요.',
    aiReplies: {
      soft: '정말 산책하기 딱 좋은 날씨네요! 오늘은 어디쯤 걸으셨어요?',
      witty: '거제 바다 바람이면 커피 맛이 두 배는 더 좋을 것 같아요 ☕',
      date: '핸드드립 맛있는 곳 아시면 나중에 같이 드라이브 겸 다녀와요!'
    }
  },
  {
    id: 5,
    name: '은하당',
    age: 27,
    region: '서울특별시 강남구',
    distance: '4.0km',
    bio: '천천히 알아가요 🌷 꽃과 향기 있는 공간을 사랑해요',
    tags: ['데이트', '고민상담'],
    interests: ['플라워', '독서', '전시'],
    image: 5,
    online: true,
    activeText: '방금 접속',
    voiceDuration: '0:12',
    voiceMood: '포근한 어쿠스틱 톤',
    matchScore: 96,
    matchReason: '천천히 신뢰를 쌓는 성향과 섬세한 공간 취향이 가장 높게 일치해요',
    compat: { tempo: 97, taste: 95, vibe: 96 },
    hello: '안녕하세요, 반가워요!',
    helloTranslated: 'Hello, so nice to meet you! · 예의 바르고 따뜻한 인사',
    purpose: '데이트',
    todayCaption: '집에 둘 튤립 한 다발 골랐어요 🌷 작은 꽃 하나로 방 분위기가 확 달라지네요.',
    aiReplies: {
      soft: '반가워요 은하당님! 튤립 색감이 너무 예쁘네요, 꽃은 자주 사시는 편인가요?',
      witty: '향기 좋은 공간 좋아하시면 분명 숨겨둔 최애 전시나 서점이 있으실 것 같아요 🌷',
      date: '조용한 북카페나 갤러리에서 천천히 이야기 나눠보고 싶어요.'
    }
  },
  {
    id: 6,
    name: 'am eray233',
    age: 33,
    region: '필리핀',
    distance: '해외',
    bio: 'A little hello can start a great story.',
    tags: ['영어', '친구만들기'],
    interests: ['언어교환', '야경카페', '여행'],
    image: 6,
    online: true,
    activeText: '방금 접속',
    voiceDuration: null,
    voiceMood: '다정한 글로벌 톤',
    matchScore: 90,
    matchReason: '실시간 감성 번역으로 언어 부담 없이 글로벌 대화를 즐기기 좋아요',
    compat: { tempo: 89, taste: 91, vibe: 90 },
    hello: 'Hello! How was your day?',
    helloTranslated: '안녕하세요! 오늘 하루는 어떠셨어요? · 가볍고 따뜻한 영어 인사',
    purpose: '친구만들기',
    todayCaption: 'Warm twilight breeze and fairy lights — would love to chat with someone new tonight.',
    aiReplies: {
      soft: 'Hello! My day was peaceful and warm. How is your evening going?',
      witty: 'Love your bio! Consider this my official little hello to start a great story ✨',
      date: 'If you ever visit Seoul, I would love to show you a great rooftop night view!'
    }
  },
  {
    id: 7,
    name: '마롱이',
    age: 24,
    region: '서울특별시 중구',
    distance: '2.9km',
    bio: '또래랑 대화하고 싶어요 ☀️ 돌담길 걷기 좋아해요',
    tags: ['한국어', '산책'],
    interests: ['산책', '사진찍기', '맛집탐방'],
    image: 7,
    online: false,
    activeText: '3시간 전',
    voiceDuration: '0:11',
    voiceMood: '산뜻한 햇살 톤',
    matchScore: 91,
    matchReason: '서울 도심 산책과 사진 기록이라는 공통 키워드가 돋보여요',
    compat: { tempo: 92, taste: 90, vibe: 91 },
    hello: '안녕! 이야기 나눌까요?',
    helloTranslated: 'Hey! Want to chat for a bit? · 밝고 스스럼없는 톤',
    purpose: '친구만들기',
    todayCaption: '햇살 좋은 오후에 덕수궁 돌담길 산책! 같이 걸을 동네 친구 구해요.',
    aiReplies: {
      soft: '안녕하세요! 덕수궁 돌담길 저도 정말 좋아해요, 사진 찍으러 자주 가시나요?',
      witty: '돌담길 산책 + 근처 맛집 코스면 완벽한 오후네요 ☀️ 추천 메뉴 있으세요?',
      date: '날씨 좋은 오후에 정동길 걸으면서 필름 사진 찍으러 가요!'
    }
  },
  {
    id: 8,
    name: 'bluebird11',
    age: 38,
    region: '서울특별시 양천구',
    distance: '5.5km',
    bio: '음악과 함께하는 매일 🎧 LP바에서 재즈 듣는 걸 좋아해요',
    tags: ['이성친구', '음악'],
    interests: ['바이닐LP', '재즈', '위스키'],
    image: 8,
    online: true,
    activeText: '방금 접속',
    voiceDuration: '0:22',
    voiceMood: '잔잔한 재즈 톤',
    matchScore: 95,
    matchReason: '심야 LP 음악과 깊이 있는 취향 대화를 선호하는 무드가 일치해요',
    compat: { tempo: 95, taste: 97, vibe: 94 },
    hello: '요즘 즐겨 듣는 노래 있어요?',
    helloTranslated: 'Any songs you have been playing on repeat lately? · 취향을 묻는 여유로운 톤',
    purpose: '이성친구',
    todayCaption: '오랜만에 단골 LP바에서 좋아하는 앨범 틀어놓고 쉬는 중 🎧 추천곡 있으신가요?',
    aiReplies: {
      soft: '요즘 밤에 쳇 베이커 앨범 자주 들어요. bluebird11님 최애 LP는 뭔가요?',
      witty: 'LP바 단골이시라니 벌써 선곡이 믿음직스러운데요 🎧 오늘 밤 추천곡 하나만요!',
      date: '분위기 좋은 리스닝 바에서 좋아하는 앨범 들으며 가볍게 한 잔 어때요?'
    }
  },
  {
    id: 9,
    name: 'kir oku',
    age: 31,
    region: '일본',
    distance: '해외',
    bio: '한국어를 공부하고 있어요. 조용한 북카페 좋아해요',
    tags: ['일본어', '한국어'],
    interests: ['북카페', '말차라떼', '언어교환'],
    image: 9,
    online: false,
    activeText: '5시간 전',
    voiceDuration: '0:16',
    voiceMood: '고요한 서점 톤',
    matchScore: 88,
    matchReason: '조용한 북카페 취향과 서로 언어를 도와주는 따뜻한 교류에 어울려요',
    compat: { tempo: 90, taste: 88, vibe: 87 },
    hello: '좋은 아침이에요!',
    helloTranslated: 'おはようございます！ · 정중하고 따뜻한 아침 인사',
    purpose: '친구만들기',
    todayCaption: '오늘도 한국어 단어장 정리하면서 말차 라떼 한 잔 🍵 천천히 대화해요.',
    aiReplies: {
      soft: '좋은 하루예요! 한국어 정말 자연스럽게 쓰시네요. 요즘 어떤 책 읽고 계세요?',
      witty: '말차 라떼 + 북카페 조합은 반칙 아닌가요 🍵 한국어 표현 궁금한 거 언제든 물어보세요!',
      date: '서로 좋아하는 카페 사진 공유하면서 천천히 언어 교환해요!'
    }
  },
  {
    id: 10,
    name: 'h imit',
    age: 29,
    region: '베트남',
    distance: '해외',
    bio: '일상의 작은 행복을 찾아요.',
    tags: ['영어', '여행'],
    interests: ['정원카페', '사진', '브런치'],
    image: 10,
    online: true,
    activeText: '방금 접속',
    voiceDuration: '0:15',
    voiceMood: '온화한 오후 톤',
    matchScore: 91,
    matchReason: '따뜻한 여행 감성과 여유로운 일상 기록 스타일이 닮아 있어요',
    compat: { tempo: 90, taste: 92, vibe: 91 },
    hello: 'Good morning. Have a relaxing day!',
    helloTranslated: '좋은 아침이에요. 편안한 하루 보내세요! · 부드럽고 온화한 안부 인사',
    purpose: '데이트',
    todayCaption: 'Afternoon sunlight in my favorite garden cafe 🌿 Hoping your day is bright too!',
    aiReplies: {
      soft: 'Good morning! Your garden cafe looks so peaceful. Wishing you a lovely day too 🌿',
      witty: 'That afternoon sunlight looks straight out of a film magazine! What drink did you order?',
      date: 'Let’s trade our favorite travel spots and brunch cafes!'
    }
  }
];

export const photo = (p) => p?.avatarUrl || `/media/profile-${p?.image || 1}.jpg`;

export const initialChats = people.slice(0, 7).map((p, i) => ({
  id: p.id,
  unread: i === 0 || i === 2,
  messages: [{ id: `initial-${i}`, text: p.hello, mine: false, time: '오후 2:31' }]
}));

export const icebreakers = [
  '안녕하세요! 프로필 보고 반가워서 먼저 인사드려요 😊',
  '오늘 하루는 어떠셨어요?',
  '요즘 자주 가시는 카페나 산책 코스 있으신가요?'
];

export const blindHostQuestions = [
  {
    id: 'q1',
    step: 'ICEBREAKER 01',
    question: '금요일 밤 10시, 지금 더 끌리는 순간은 어느 쪽인가요?',
    options: ['조용한 LP바에서 음악 듣기', '야경 보이는 루프탑에서 커피 한 잔']
  },
  {
    id: 'q2',
    step: 'ICEBREAKER 02',
    question: '처음 대화할 때 가장 먼저 호감이 가는 포인트는 무엇인가요?',
    options: ['차분하고 다정한 말투', '티키타카가 잘 맞는 유머 감각']
  },
  {
    id: 'q3',
    step: 'ICEBREAKER 03',
    question: '가까워진 사람과 주말에 가장 하고 싶은 첫 일정은?',
    options: ['전시회 보고 느긋한 브런치', '노을 질 때 강변 산책과 야경']
  }
];

export const aiInterviewSteps = [
  {
    id: 'purpose',
    prompt: '반가워요, talktalk.so AI 컨시어지예요. 주로 어떤 순간에 새로운 대화가 떠오르시나요?',
    options: [
      { label: '퇴근 후 가벼운 일상 대화', purpose: '친구만들기', tag: '일상대화', bioPart: '하루 끝 편안한 대화를 나누고' },
      { label: '취향 맞는 설레는 데이트', purpose: '데이트', tag: '데이트', bioPart: '취향이 닮은 사람과 설레는 시간을 보내고' },
      { label: '주말 전시·카페 산책 메이트', purpose: '이성친구', tag: '카페·전시', bioPart: '주말 오후 전시와 카페 산책을 즐기고' },
      { label: '글로벌 언어·문화 교류', purpose: '친구만들기', tag: '글로벌', bioPart: '새로운 문화와 언어의 온도를 나누고' }
    ]
  },
  {
    id: 'tempo',
    prompt: '대화할 때 가장 편안한 온도와 속도는 어떤 쪽인가요?',
    options: [
      { label: '차분하고 깊이 있는 심야 대화', mood: '차분한 심야 톤', bioEnd: '차분한 밤 대화를 좋아해요.' },
      { label: '밝고 유쾌한 티키타카', mood: '밝은 카페 톤', bioEnd: '유쾌하고 따뜻한 티키타카를 좋아해요.' },
      { label: '서두르지 않는 여유로운 템포', mood: '여유로운 어쿠스틱 톤', bioEnd: '천천히 서로를 알아가는 속도를 좋아해요.' }
    ]
  }
];

export const RISK_KEYWORDS = [
  '계좌',
  '송금',
  '입금',
  '인증번호',
  '급전',
  '대출',
  '투자',
  '코인',
  '텔레그램',
  '라인 아이디',
  '카톡 아이디',
  'http://',
  'https://'
];

export function detectRiskMessage(text = '') {
  const lower = text.toLowerCase();
  return RISK_KEYWORDS.find((kw) => lower.includes(kw)) || null;
}

export function translatePreview(text, person) {
  if (!text) return '';
  if (person && text === person.hello && person.helloTranslated) {
    return person.helloTranslated;
  }
  const hasKorean = /[가-힣]/.test(text);
  if (hasKorean) {
    return `EN 뉘앙스 미리보기 · "${text.slice(0, 36)}${text.length > 36 ? '…' : ''}" (자연스럽고 정중한 어조 유지)`;
  }
  if (text.toLowerCase().includes('good morning')) {
    return '좋은 아침이에요! 편안하고 기분 좋은 하루 보내세요 · 부드러운 안부 톤';
  }
  if (text.toLowerCase().includes('hello')) {
    return '안녕하세요! 반가워요 · 친근하고 열린 첫인사 톤';
  }
  return '한국어 뉘앙스 번역 · 상대의 감성과 어조를 유지한 자연스러운 번역 (로컬 체험 미리보기)';
}

export const navItems = [
  ['inbox', '대화목록', 'MessageCircle'],
  ['home', '추천회원', 'Home'],
  ['blind', '블라인드챗', 'Shuffle'],
  ['mine', '내 목록', 'Heart'],
  ['me', '내 정보', 'UserRound']
];
