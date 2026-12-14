import Foundation

struct TTUser: Codable, Identifiable, Equatable, Hashable {
    let id: String
    let handle: String
    let email: String?
    let name: String
    let gender: String?
    let age: Int
    let birthYear: Int?
    let countryCode: String?
    let preferredLanguage: String?
    let timezone: String?
    let membershipTier: String?
    let emailVerified: Bool?
    let accountStatus: String?
    let avatarUrl: String?
    let role: String?
    let pinBalance: Int?
    let referralCode: String?
    let region: String
    let distance: String?
    let bio: String?
    let mood: String?
    let purpose: String?
    let tags: [String]?
    let interests: [String]?
    let image: Int?
    let online: Bool?
    let activeText: String?
    let matchScore: Int?
    let matchReason: String?
    let nativeLang: String?
    let isGlobal: Bool?
    let compat: TTCompat?

    var isFemale: Bool { (gender ?? "male") == "female" }
    var imageURL: URL? {
        if let av = avatarUrl, !av.isEmpty, av.hasPrefix("http") {
            return URL(string: av)
        }
        let idx = (image ?? 0) > 0 ? (image ?? 1) : (isFemale ? 5 : 11)
        return URL(string: "https://talktalk-yen.vercel.app/media/profile-\(idx).jpg")
    }
}

struct TTCompat: Codable, Equatable, Hashable {
    let tempo: Int
    let taste: Int
    let vibe: Int
}

struct TTSettings: Codable, Equatable {
    var notifications: Bool
    var voice: Bool
    var `public`: Bool
    var translate: Bool
    var font: String
    var translation: String
    var language: String
    var blindNickname: String
}

struct TTSessionPayload: Codable {
    let user: TTUser
    let settings: TTSettings
    let likes: [String]?
    let blocked: [String]?
    let token: String?
    let people: [TTUser]?
    let rooms: [TTRoom]?
    let health: TTHealth?
}

struct TTHealth: Codable {
    let ok: Bool
    let dbEngine: String?
    let aiMode: String?
}

struct TTDiscoveryResponse: Codable {
    let people: [TTUser]
}

struct TTRoomPartner: Codable, Equatable {
    let id: String
    let name: String
    let age: Int?
    let region: String?
    let image: Int?
    let avatarUrl: String?
    let online: Bool?
    let activeText: String?
    let gender: String?

    var imageURL: URL? {
        if let av = avatarUrl, !av.isEmpty, av.hasPrefix("http") {
            return URL(string: av)
        }
        let idx = (image ?? 0) > 0 ? (image ?? 1) : 1
        return URL(string: "https://talktalk-yen.vercel.app/media/profile-\(idx).jpg")
    }
}

struct TTLastMessage: Codable, Equatable {
    let text: String
    let time: String?
}

struct TTBlindState: Codable, Equatable {
    let clarity: Int
    let blurPx: Int
    let unlocked: Bool
    let progress: Int
    let threshold: Int
    let previewImage: String?
    let revealedPartner: TTRoomPartner?
    let hostQuestion: TTBlindQuestion?
}

struct TTBlindQuestion: Codable, Equatable {
    let id: String
    let step: String
    let question: String
    let options: [String]
}

struct TTTranslationContext: Codable, Equatable {
    let viewerLang: String
    let partnerLang: String
    let viewerLabel: String
    let partnerLabel: String
    let isCrossBorder: Bool
    let autoTranslateActive: Bool
}

struct TTRoom: Codable, Identifiable, Equatable {
    let id: String
    let type: String
    let unread: Bool?
    let unreadCount: Int?
    let pinned: Bool?
    let partner: TTRoomPartner?
    let lastMessage: TTLastMessage?
    let blind: TTBlindState?
    let translationContext: TTTranslationContext?
}

struct TTRoomsResponse: Codable {
    let rooms: [TTRoom]
}

struct TTTranslation: Codable, Equatable {
    let translated: String
    let sourceLang: String?
    let targetLang: String?
    let pair: String?
    let source: String?
}

struct TTRiskAlert: Codable, Equatable {
    let category: String
    let severity: String
    let keyword: String
}

struct TTMessage: Codable, Identifiable, Equatable {
    let id: String
    let text: String
    let mine: Bool
    let time: String
    let risk: TTRiskAlert?
    let translation: TTTranslation?
}

struct TTRoomMessagesResponse: Codable {
    let room: TTRoom
    let messages: [TTMessage]
}

struct TTSendMessageResponse: Codable {
    let message: TTMessage
    let blind: TTBlindState?
    let trustAlert: TTRiskAlert?
}

struct TTRoomIdResponse: Codable {
    let roomId: String
}

struct TTWingmanResponse: Codable {
    let text: String
    let source: String?
}

struct TTLikeResponse: Codable {
    let liked: Bool
    let likes: [String]
}

struct TTOtpRequestResponse: Codable {
    let ok: Bool
    let deliveryMode: String?
    let previewCode: String?
}

struct TTOtpConfirmResponse: Codable {
    let ok: Bool
    let user: TTUser?
}

struct TTSessionItem: Codable, Identifiable {
    let id: String
    let deviceLabel: String
    let createdAt: String
    let isCurrent: Bool
}

struct TTSessionsResponse: Codable {
    let sessions: [TTSessionItem]
}

struct TTCheckoutResponse: Codable {
    let ok: Bool
    let mode: String?
    let user: TTUser?
}

struct TTAdminCounts: Codable {
    let totalUsers: Int
    let realUsers: Int
    let verifiedUsers: Int
    let totalRooms: Int
    let totalMessages: Int
    let flaggedMessages: Int
    let totalReports: Int
    let totalOrders: Int
}

struct TTAdminOverviewResponse: Codable {
    let counts: TTAdminCounts
}

struct TTErrorResponse: Codable {
    let error: String?
    let code: String?
}
