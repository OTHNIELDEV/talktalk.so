import SwiftUI

enum TTTheme {
    static let bg = Color(red: 0.980, green: 0.976, blue: 0.969) // #FAF9F7 Gallery White
    static let surface = Color.white
    static let surfaceMuted = Color(red: 0.953, green: 0.945, blue: 0.937)
    static let red = Color(red: 0.831, green: 0.110, blue: 0.227) // #D41C3A Couture Red
    static let redDeep = Color(red: 0.640, green: 0.060, blue: 0.160)
    static let redSoft = Color(red: 0.831, green: 0.110, blue: 0.227).opacity(0.09)
    static let redBorder = Color(red: 0.831, green: 0.110, blue: 0.227).opacity(0.24)
    static let ink = Color(red: 0.078, green: 0.075, blue: 0.086) // #141316 Ink Black
    static let muted = Color(red: 0.435, green: 0.416, blue: 0.435)
    static let border = Color(red: 0.078, green: 0.075, blue: 0.086).opacity(0.09)
}

struct TTLangOption: Identifiable, Hashable {
    let id: String
    let label: String
    let short: String
    let native: String
}

let ttLanguages: [TTLangOption] = [
    .init(id: "ko", label: "한국어", short: "KO", native: "한국어"),
    .init(id: "en", label: "English", short: "EN", native: "English"),
    .init(id: "vi", label: "Tiếng Việt", short: "VI", native: "Tiếng Việt"),
    .init(id: "ja", label: "日本語", short: "JA", native: "日本語"),
    .init(id: "zh", label: "中文", short: "ZH", native: "中文")
]

struct TTCountryOption: Identifiable, Hashable {
    let id: String
    let label: String
    let defaultLang: String
    let tz: String
    let city: String
}

let ttCountries: [TTCountryOption] = [
    .init(id: "KR", label: "KR · South Korea (대한민국)", defaultLang: "한국어", tz: "Asia/Seoul", city: "서울특별시 성동구"),
    .init(id: "US", label: "US · United States", defaultLang: "English", tz: "America/New_York", city: "New York, US"),
    .init(id: "JP", label: "JP · Japan (日本)", defaultLang: "日本語", tz: "Asia/Tokyo", city: "일본 도쿄"),
    .init(id: "VN", label: "VN · Vietnam (Việt Nam)", defaultLang: "Tiếng Việt", tz: "Asia/Ho_Chi_Minh", city: "베트남 호치민"),
    .init(id: "CN", label: "CN · China (中国)", defaultLang: "中文", tz: "Asia/Shanghai", city: "중국 상하이"),
    .init(id: "PH", label: "PH · Philippines", defaultLang: "English", tz: "Asia/Manila", city: "필리핀 마닐라"),
    .init(id: "SG", label: "SG · Singapore", defaultLang: "English", tz: "Asia/Singapore", city: "Singapore"),
    .init(id: "GB", label: "GB · United Kingdom", defaultLang: "English", tz: "Europe/London", city: "London, UK")
]

struct TTDict {
    let navChats: String
    let navDiscover: String
    let navBlind: String
    let navSaved: String
    let navMy: String
    let chatsTitle: String
    let searchPlaceholder: String
    let quickGlobalTitle: String
    let blindBtn: String
    let mutualTag: String
    let femaleSafety: String
    let maleShort: String
    let femaleShort: String
    let wingmanTitle: String
    let softTone: String
    let wittyTone: String
    let dateTone: String
    let applyBtn: String
    let sendBtn: String
    let chatPlaceholder: String
    let startChatBtn: String
    let discoverTitle: String
    let savedTitle: String
    let blindTitle: String
    let blindDesc: String
    let blindStartBtn: String
    let myTitle: String
    let globalSignup: String
    let globalLogin: String
    let accountSecurity: String
    let storeTitle: String
    let adminTitle: String
    let legalTitle: String
    let verified: String
    let unverified: String

    static func forLanguage(_ label: String) -> TTDict {
        switch label {
        case "English":
            return TTDict(
                navChats: "Chats", navDiscover: "Discover", navBlind: "Blind", navSaved: "Saved", navMy: "MY",
                chatsTitle: "Messages", searchPlaceholder: "Search chats or messages",
                quickGlobalTitle: "Online Global Members", blindBtn: "AI Blind Chat",
                mutualTag: "Mutual", femaleSafety: "Women Safety Lounge · AI Trust Shield + Blur Privacy Active",
                maleShort: "Male", femaleShort: "Female",
                wingmanTitle: "AI Wingman Coach", softTone: "Warm", wittyTone: "Witty", dateTone: "Invite",
                applyBtn: "Use", sendBtn: "Send", chatPlaceholder: "Message (AI auto-translated)...",
                startChatBtn: "Start Chat", discoverTitle: "Curated Discovery", savedTitle: "Saved Members",
                blindTitle: "AI Blind Chat", blindDesc: "Photos stay server-blurred until 4 genuine exchanges unlock 100% clarity.",
                blindStartBtn: "Start AI Blind Match", myTitle: "Global Member Pass",
                globalSignup: "Global Sign Up", globalLogin: "Sign In", accountSecurity: "Account & Security Center",
                storeTitle: "Membership & PIN Store", adminTitle: "Admin Moderation & KPI", legalTitle: "Terms & Privacy Policy",
                verified: "Email Verified", unverified: "Unverified"
            )
        case "Tiếng Việt":
            return TTDict(
                navChats: "Trò chuyện", navDiscover: "Khám phá", navBlind: "Ẩn danh", navSaved: "Đã lưu", navMy: "Của tôi",
                chatsTitle: "Trò chuyện", searchPlaceholder: "Tìm cuộc trò chuyện hoặc tin nhắn",
                quickGlobalTitle: "Thành viên toàn cầu trực tuyến", blindBtn: "Chat Ẩn danh",
                mutualTag: "Kiểm thử", femaleSafety: "Chế độ An toàn Nữ · AI Trust Shield + Làm mờ ảnh bảo vệ",
                maleShort: "Nam", femaleShort: "Nữ",
                wingmanTitle: "Trợ lý AI Wingman", softTone: "Dịu dàng", wittyTone: "Hài hước", dateTone: "Hẹn gặp",
                applyBtn: "Chọn", sendBtn: "Gửi", chatPlaceholder: "Nhập tin nhắn (dịch tự động AI)...",
                startChatBtn: "Bắt đầu trò chuyện", discoverTitle: "Gợi ý AI hôm nay", savedTitle: "Danh sách đã lưu",
                blindTitle: "Chat Ẩn danh AI", blindDesc: "Ảnh đối phương được làm mờ trên máy chủ cho đến khi trao đổi đủ 4 tin nhắn.",
                blindStartBtn: "Ghép đôi Ẩn danh ngay", myTitle: "Thẻ Thành viên Toàn cầu",
                globalSignup: "Đăng ký Toàn cầu", globalLogin: "Đăng nhập", accountSecurity: "Tài khoản & Bảo mật",
                storeTitle: "Gói thành viên & PIN", adminTitle: "Quản trị & KPI", legalTitle: "Điều khoản & Bảo mật",
                verified: "Đã xác minh", unverified: "Chưa xác minh"
            )
        case "日本語":
            return TTDict(
                navChats: "トーク", navDiscover: "おすすめ", navBlind: "ブラインド", navSaved: "リスト", navMy: "MY",
                chatsTitle: "トーク一覧", searchPlaceholder: "相手・メッセージを検索",
                quickGlobalTitle: "オンライン中のグローバルメンバー", blindBtn: "AIブラインド",
                mutualTag: "相互検証", femaleSafety: "女性安心ラウンジ · AI Trust Shield + 4往復前の写真ぼかし保護",
                maleShort: "男性", femaleShort: "女性",
                wingmanTitle: "AIウィングマン", softTone: "やさしく", wittyTone: "ウィット", dateTone: "お誘い",
                applyBtn: "入力", sendBtn: "送信", chatPlaceholder: "メッセージを入力（AI自動翻訳）...",
                startChatBtn: "トークを始める", discoverTitle: "AIキュレーション", savedTitle: "お気に入り",
                blindTitle: "AIブラインドチャット", blindDesc: "4回の会話が完了するまでサーバー側で相手の写真がぼかされます。",
                blindStartBtn: "AIブラインドマッチング開始", myTitle: "グローバル会員パス",
                globalSignup: "グローバル会員登録", globalLogin: "ログイン", accountSecurity: "アカウント・セキュリティ",
                storeTitle: "メンバーシップ・PIN", adminTitle: "管理者KPI・モデレーション", legalTitle: "利用規約・プライバシー",
                verified: "認証済み", unverified: "未認証"
            )
        case "中文":
            return TTDict(
                navChats: "聊天", navDiscover: "推荐", navBlind: "盲聊", navSaved: "收藏", navMy: "我的",
                chatsTitle: "消息列表", searchPlaceholder: "搜索联系人或消息",
                quickGlobalTitle: "在线全球成员", blindBtn: "AI 盲聊",
                mutualTag: "双向验证", femaleSafety: "女性安心模式 · AI 安全护盾 + 4轮对话前头像模糊保护",
                maleShort: "男性", femaleShort: "女性",
                wingmanTitle: "AI 聊天助手", softTone: "温柔", wittyTone: "机智", dateTone: "邀约",
                applyBtn: "填入", sendBtn: "发送", chatPlaceholder: "输入消息（AI 自动翻译）...",
                startChatBtn: "开始聊天", discoverTitle: "AI 精选推荐", savedTitle: "我的收藏",
                blindTitle: "AI 盲聊匹配", blindDesc: "在完成 4 轮真诚对话前，服务器将保持对方头像模糊保护。",
                blindStartBtn: "开始 AI 盲聊匹配", myTitle: "全球会员通行证",
                globalSignup: "全球会员注册", globalLogin: "登录", accountSecurity: "账号与安全中心",
                storeTitle: "会员与 PIN 商店", adminTitle: "运营管理与 KPI", legalTitle: "服务条款与隐私政策",
                verified: "已验证", unverified: "未验证"
            )
        default:
            return TTDict(
                navChats: "대화", navDiscover: "추천", navBlind: "블라인드", navSaved: "내목록", navMy: "MY",
                chatsTitle: "대화목록", searchPlaceholder: "대화 상대 또는 메시지 검색",
                quickGlobalTitle: "지금 대화 가능한 글로벌 멤버", blindBtn: "AI 블라인드챗",
                mutualTag: "상호 검증", femaleSafety: "여성 안심 라운지 · AI Trust Shield + 4회 대화 전 사진 블러 보호 활성화",
                maleShort: "남성", femaleShort: "여성",
                wingmanTitle: "AI 윙맨 코치", softTone: "부드럽게", wittyTone: "재치있게", dateTone: "약속제안",
                applyBtn: "적용", sendBtn: "전송", chatPlaceholder: "메시지 입력 (실시간 AI 자동번역)...",
                startChatBtn: "대화 시작하기", discoverTitle: "오늘의 AI 큐레이션", savedTitle: "관심회원 목록",
                blindTitle: "AI 블라인드챗", blindDesc: "4회 대화 전까지 서버에서 상대 사진과 식별 정보를 블러 마스킹해 보호합니다.",
                blindStartBtn: "AI 블라인드 매칭 시작", myTitle: "글로벌 멤버십 패스",
                globalSignup: "글로벌 회원가입", globalLogin: "로그인", accountSecurity: "글로벌 계정 · 보안 센터",
                storeTitle: "멤버십 · PIN 스토어", adminTitle: "운영자 모더레이션 · KPI", legalTitle: "이용약관 · 개인정보처리방침",
                verified: "이메일 인증 완료", unverified: "이메일 미인증"
            )
        }
    }
}
