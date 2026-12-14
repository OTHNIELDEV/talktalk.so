package so.talktalk.app;

import android.graphics.Color;

public final class I18n {
    public static final int COLOR_BG = Color.parseColor("#FAF9F7");
    public static final int COLOR_SURFACE = Color.parseColor("#FFFFFF");
    public static final int COLOR_MUTED_BG = Color.parseColor("#F3F0EE");
    public static final int COLOR_RED = Color.parseColor("#D41C3A");
    public static final int COLOR_RED_DEEP = Color.parseColor("#A30F29");
    public static final int COLOR_RED_SOFT = Color.parseColor("#FFF0F3");
    public static final int COLOR_RED_BORDER = Color.parseColor("#F4B8C4");
    public static final int COLOR_INK = Color.parseColor("#141316");
    public static final int COLOR_MUTED = Color.parseColor("#706A70");
    public static final int COLOR_BORDER = Color.parseColor("#E8E3DF");
    public static final int COLOR_GREEN = Color.parseColor("#16A34A");

    public static final String[] LANG_LABELS = {"한국어", "English", "Tiếng Việt", "日本語", "中文"};
    public static final String[] LANG_SHORTS = {"KO", "EN", "VI", "JA", "ZH"};

    public static final String[][] COUNTRIES = {
            {"KR", "KR · South Korea (대한민국)", "한국어", "Asia/Seoul", "서울특별시 성동구"},
            {"US", "US · United States", "English", "America/New_York", "New York, US"},
            {"JP", "JP · Japan (日本)", "日本語", "Asia/Tokyo", "일본 도쿄"},
            {"VN", "VN · Vietnam (Việt Nam)", "Tiếng Việt", "Asia/Ho_Chi_Minh", "베트남 호치민"},
            {"CN", "CN · China (中国)", "中文", "Asia/Shanghai", "중국 상하이"},
            {"PH", "PH · Philippines", "English", "Asia/Manila", "필리핀 마닐라"}
    };

    public static String langShort(String label) {
        for (int i = 0; i < LANG_LABELS.length; i++) {
            if (LANG_LABELS[i].equals(label)) return LANG_SHORTS[i];
        }
        return "KO";
    }

    public final String navChats, navDiscover, navBlind, navSaved, navMy;
    public final String chatsTitle, searchHint, quickGlobalTitle, blindBtn, mutualTag;
    public final String femaleSafety, maleShort, femaleShort;
    public final String wingmanTitle, softTone, wittyTone, dateTone, applyBtn, sendBtn, chatHint;
    public final String discoverTitle, startChatBtn, savedTitle, blindTitle, blindDesc, blindStart;
    public final String myTitle, globalSignup, globalLogin, otpVerify, storeTitle, adminTitle, legalTitle;

    private I18n(
            String navChats, String navDiscover, String navBlind, String navSaved, String navMy,
            String chatsTitle, String searchHint, String quickGlobalTitle, String blindBtn, String mutualTag,
            String femaleSafety, String maleShort, String femaleShort,
            String wingmanTitle, String softTone, String wittyTone, String dateTone, String applyBtn, String sendBtn, String chatHint,
            String discoverTitle, String startChatBtn, String savedTitle, String blindTitle, String blindDesc, String blindStart,
            String myTitle, String globalSignup, String globalLogin, String otpVerify, String storeTitle, String adminTitle, String legalTitle
    ) {
        this.navChats = navChats;
        this.navDiscover = navDiscover;
        this.navBlind = navBlind;
        this.navSaved = navSaved;
        this.navMy = navMy;
        this.chatsTitle = chatsTitle;
        this.searchHint = searchHint;
        this.quickGlobalTitle = quickGlobalTitle;
        this.blindBtn = blindBtn;
        this.mutualTag = mutualTag;
        this.femaleSafety = femaleSafety;
        this.maleShort = maleShort;
        this.femaleShort = femaleShort;
        this.wingmanTitle = wingmanTitle;
        this.softTone = softTone;
        this.wittyTone = wittyTone;
        this.dateTone = dateTone;
        this.applyBtn = applyBtn;
        this.sendBtn = sendBtn;
        this.chatHint = chatHint;
        this.discoverTitle = discoverTitle;
        this.startChatBtn = startChatBtn;
        this.savedTitle = savedTitle;
        this.blindTitle = blindTitle;
        this.blindDesc = blindDesc;
        this.blindStart = blindStart;
        this.myTitle = myTitle;
        this.globalSignup = globalSignup;
        this.globalLogin = globalLogin;
        this.otpVerify = otpVerify;
        this.storeTitle = storeTitle;
        this.adminTitle = adminTitle;
        this.legalTitle = legalTitle;
    }

    public static I18n of(String lang) {
        if ("English".equals(lang)) {
            return new I18n(
                    "Chats", "Discover", "Blind", "Saved", "MY",
                    "Messages", "Search chats or messages", "Online Global Members", "AI Blind Chat", "Mutual",
                    "Women Safety Lounge · AI Trust Shield + Blur Privacy Active", "Male", "Female",
                    "AI Wingman Coach", "Warm", "Witty", "Invite", "Use", "Send", "Message (AI auto-translated)...",
                    "Curated Discovery", "Start Chat", "Saved Members", "AI Blind Chat",
                    "Photos stay server-blurred until 4 genuine exchanges unlock 100% clarity.", "Start AI Blind Match",
                    "Global Member Pass", "Global Sign Up", "Sign In (Email / ID)", "Email 6-Digit OTP Verification",
                    "Membership & PIN Store", "Admin Moderation & KPI", "Terms & Privacy Policy"
            );
        }
        if ("Tiếng Việt".equals(lang)) {
            return new I18n(
                    "Trò chuyện", "Khám phá", "Ẩn danh", "Đã lưu", "Của tôi",
                    "Trò chuyện", "Tìm cuộc trò chuyện...", "Thành viên toàn cầu trực tuyến", "Chat Ẩn danh", "Kiểm thử",
                    "Chế độ An toàn Nữ · AI Trust Shield + Làm mờ ảnh bảo vệ", "Nam", "Nữ",
                    "Trợ lý AI Wingman", "Dịu dàng", "Hài hước", "Hẹn gặp", "Chọn", "Gửi", "Nhập tin nhắn (dịch AI)...",
                    "Gợi ý AI hôm nay", "Bắt đầu trò chuyện", "Danh sách đã lưu", "Chat Ẩn danh AI",
                    "Ảnh đối phương được làm mờ trên máy chủ cho đến khi trao đổi đủ 4 tin nhắn.", "Ghép đôi Ẩn danh",
                    "Thẻ Thành viên Toàn cầu", "Đăng ký Toàn cầu", "Đăng nhập", "Xác minh Email OTP 6 số",
                    "Gói thành viên & PIN", "Quản trị & KPI", "Điều khoản & Bảo mật"
            );
        }
        if ("日本語".equals(lang)) {
            return new I18n(
                    "トーク", "おすすめ", "ブラインド", "リスト", "MY",
                    "トーク一覧", "相手・メッセージを検索", "オンライン中のグローバルメンバー", "AIブラインド", "相互検証",
                    "女性安心ラウンジ · AI Trust Shield + 4往復前の写真ぼかし保護", "男性", "女性",
                    "AIウィングマン", "やさしく", "ウィット", "お誘い", "入力", "送信", "メッセージを入力（AI自動翻訳）...",
                    "AIキュレーション", "トークを始める", "お気に入り", "AIブラインドチャット",
                    "4回の会話が完了するまでサーバー側で相手の写真がぼかされます。", "AIブラインド開始",
                    "グローバル会員パス", "グローバル会員登録", "ログイン", "メール6桁OTP認証",
                    "メンバーシップ・PIN", "管理者KPI・モデレーション", "利用規約・プライバシー"
            );
        }
        if ("中文".equals(lang)) {
            return new I18n(
                    "聊天", "推荐", "盲聊", "收藏", "我的",
                    "消息列表", "搜索联系人或消息", "在线全球成员", "AI 盲聊", "双向验证",
                    "女性安心模式 · AI 安全护盾 + 4轮对话前头像模糊保护", "男性", "女性",
                    "AI 聊天助手", "温柔", "机智", "邀约", "填入", "发送", "输入消息（AI 自动翻译）...",
                    "AI 精选推荐", "开始聊天", "我的收藏", "AI 盲聊匹配",
                    "在完成 4 轮真诚对话前，服务器将保持对方头像模糊保护。", "开始 AI 盲聊",
                    "全球会员通行证", "全球会员注册", "登录", "邮箱 6 位 OTP 验证",
                    "会员与 PIN 商店", "运营管理与 KPI", "服务条款与隐私政策"
            );
        }
        return new I18n(
                "대화", "추천", "블라인드", "내목록", "MY",
                "대화목록", "대화 상대 또는 메시지 검색", "지금 대화 가능한 글로벌 멤버", "AI 블라인드챗", "상호 검증",
                "여성 안심 라운지 · AI Trust Shield + 4회 대화 전 사진 블러 보호 활성화", "남성", "여성",
                "AI 윙맨 코치", "부드럽게", "재치있게", "약속제안", "적용", "전송", "메시지 입력 (실시간 AI 자동번역)...",
                "오늘의 AI 큐레이션", "대화 시작하기", "관심회원 목록", "AI 블라인드챗",
                "4회 대화 전까지 서버에서 상대 사진과 식별 정보를 블러 마스킹해 보호합니다.", "AI 블라인드 매칭 시작",
                "글로벌 멤버십 패스", "글로벌 회원가입", "로그인 (이메일/아이디)", "이메일 6자리 OTP 인증",
                "멤버십 · PIN 스토어", "운영자 모더레이션 · KPI", "이용약관 · 개인정보처리방침"
        );
    }
}
