import Foundation
import Security
import UIKit

enum KeychainStore {
    private static let service = "so.talktalk.app.session"
    private static let account = "bearer_token"
    private static let fallbackKey = "ttso_bearer_token_fallback"
    private static var memoryToken: String?

    static func save(token: String) {
        memoryToken = token
        let data = Data(token.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
        var addQuery = query
        addQuery[kSecValueData as String] = data
        addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        let status = SecItemAdd(addQuery as CFDictionary, nil)
        if status != errSecSuccess {
            // Fallback for unsigned simulator builds lacking keychain-access-groups entitlement (-34018)
            UserDefaults.standard.set(token, forKey: fallbackKey)
        } else {
            UserDefaults.standard.removeObject(forKey: fallbackKey)
        }
    }

    static func load() -> String? {
        if let memoryToken, !memoryToken.isEmpty { return memoryToken }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecSuccess, let data = item as? Data, let str = String(data: data, encoding: .utf8), !str.isEmpty {
            memoryToken = str
            return str
        }
        if let fb = UserDefaults.standard.string(forKey: fallbackKey), !fb.isEmpty {
            memoryToken = fb
            return fb
        }
        return nil
    }

    static func clear() {
        memoryToken = nil
        UserDefaults.standard.removeObject(forKey: fallbackKey)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }
}

enum ApiError: LocalizedError {
    case message(String)
    var errorDescription: String? {
        switch self {
        case .message(let m): return m
        }
    }
}

final class TTApiClient {
    static let shared = TTApiClient()
    private let baseURL = "https://talktalk-yen.vercel.app/api"
    private let session: URLSession

    private init() {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 15
        cfg.waitsForConnectivity = true
        cfg.httpMaximumConnectionsPerHost = 8
        cfg.urlCache = URLCache(
            memoryCapacity: 64 * 1024 * 1024,
            diskCapacity: 256 * 1024 * 1024,
            diskPath: "ttso_http_cache"
        )
        session = URLSession(configuration: cfg)
    }

    private func request<T: Decodable>(
        _ path: String,
        method: String = "GET",
        body: [String: Any]? = nil
    ) async throws -> T {
        guard let url = URL(string: "\(baseURL)\(path)") else {
            throw ApiError.message("잘못된 서버 주소입니다.")
        }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("https://talktalk-yen.vercel.app", forHTTPHeaderField: "Origin")
        if let token = KeychainStore.load(), !token.isEmpty {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }

        let (data, response) = try await session.data(for: req)
        guard let http = response as? HTTPURLResponse else {
            throw ApiError.message("서버 응답을 확인할 수 없습니다.")
        }
        if !(200..<300).contains(http.statusCode) {
            if let err = try? JSONDecoder().decode(TTErrorResponse.self, from: data), let msg = err.error {
                throw ApiError.message(msg)
            }
            throw ApiError.message("요청 실패 (\(http.statusCode))")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    func health() async throws -> TTHealth {
        try await request("/health")
    }

    func me() async throws -> TTSessionPayload {
        try await request("/auth/me")
    }

    func bootstrap() async throws -> TTSessionPayload {
        try await request("/bootstrap")
    }

    func demoLogin(persona: String, includeBootstrap: Bool = true) async throws -> TTSessionPayload {
        let res: TTSessionPayload = try await request(
            "/auth/demo",
            method: "POST",
            body: ["persona": persona, "tabScoped": true, "includeBootstrap": includeBootstrap]
        )
        if let tok = res.token { KeychainStore.save(token: tok) }
        return res
    }

    func login(identifier: String, password: String) async throws -> TTSessionPayload {
        let res: TTSessionPayload = try await request(
            "/auth/login",
            method: "POST",
            body: ["identifier": identifier, "password": password]
        )
        if let tok = res.token { KeychainStore.save(token: tok) }
        return res
    }

    func signup(payload: [String: Any]) async throws -> TTSessionPayload {
        let res: TTSessionPayload = try await request("/auth/signup", method: "POST", body: payload)
        if let tok = res.token { KeychainStore.save(token: tok) }
        return res
    }

    func logout() async {
        struct OkRes: Codable { let ok: Bool? }
        let _: OkRes? = try? await request("/auth/logout", method: "POST")
        KeychainStore.clear()
    }

    func getDiscovery() async throws -> [TTUser] {
        let res: TTDiscoveryResponse = try await request("/discovery")
        return res.people
    }

    func listRooms() async throws -> [TTRoom] {
        let res: TTRoomsResponse = try await request("/rooms")
        return res.rooms
    }

    func openDirectRoom(targetId: String) async throws -> String {
        let res: TTRoomIdResponse = try await request("/rooms/direct", method: "POST", body: ["targetId": targetId])
        return res.roomId
    }

    func openBlindRoom() async throws -> String {
        let res: TTRoomIdResponse = try await request("/blind/match", method: "POST")
        return res.roomId
    }

    func getRoomMessages(roomId: String) async throws -> TTRoomMessagesResponse {
        let enc = roomId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? roomId
        return try await request("/rooms/\(enc)/messages")
    }

    func sendMessage(roomId: String, text: String, isHostAnswer: Bool = false) async throws -> TTSendMessageResponse {
        let enc = roomId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? roomId
        return try await request(
            "/rooms/\(enc)/messages",
            method: "POST",
            body: ["text": text, "isHostAnswer": isHostAnswer]
        )
    }

    func getWingman(roomId: String, tone: String) async throws -> TTWingmanResponse {
        try await request("/ai/wingman", method: "POST", body: ["roomId": roomId, "tone": tone])
    }

    func updateSettings(_ patch: [String: Any]) async throws -> TTSettings {
        struct SettingsRes: Codable { let settings: TTSettings }
        let res: SettingsRes = try await request("/settings", method: "PATCH", body: patch)
        return res.settings
    }

    func toggleLike(targetId: String) async throws -> TTLikeResponse {
        let enc = targetId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? targetId
        return try await request("/likes/\(enc)", method: "POST")
    }

    func blockUser(targetId: String) async throws {
        struct BlockRes: Codable { let blocked: [String]? }
        let enc = targetId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? targetId
        let _: BlockRes = try await request("/blocks/\(enc)", method: "POST")
    }

    func requestEmailOtp() async throws -> TTOtpRequestResponse {
        try await request("/auth/verify-email/request", method: "POST")
    }

    func confirmEmailOtp(code: String) async throws -> TTOtpConfirmResponse {
        try await request("/auth/verify-email/confirm", method: "POST", body: ["code": code])
    }

    func changePassword(current: String, next: String) async throws {
        struct OkRes: Codable { let ok: Bool }
        let _: OkRes = try await request(
            "/auth/password/change",
            method: "POST",
            body: ["currentPassword": current, "newPassword": next]
        )
    }

    func listSessions() async throws -> [TTSessionItem] {
        let res: TTSessionsResponse = try await request("/account/sessions")
        return res.sessions
    }

    func revokeOtherSessions() async throws {
        struct OkRes: Codable { let ok: Bool }
        let _: OkRes = try await request("/account/sessions/revoke-others", method: "POST")
    }

    func checkout(planCode: String) async throws -> TTCheckoutResponse {
        try await request("/billing/checkout", method: "POST", body: ["planCode": planCode])
    }

    func adminOverview() async throws -> TTAdminOverviewResponse {
        try await request("/admin/overview")
    }
}

final class TTImageCache {
    static let shared = TTImageCache()
    private let cache = NSCache<NSURL, UIImage>()
    private let session: URLSession

    private init() {
        cache.countLimit = 120
        cache.totalCostLimit = 48 * 1024 * 1024
        let cfg = URLSessionConfiguration.default
        cfg.urlCache = URLCache(
            memoryCapacity: 48 * 1024 * 1024,
            diskCapacity: 160 * 1024 * 1024,
            diskPath: "ttso_img_cache"
        )
        cfg.requestCachePolicy = .returnCacheDataElseLoad
        cfg.httpMaximumConnectionsPerHost = 8
        session = URLSession(configuration: cfg)
    }

    func cached(for url: URL) -> UIImage? {
        cache.object(forKey: url as NSURL)
    }

    func load(url: URL) async -> UIImage? {
        if let hit = cache.object(forKey: url as NSURL) { return hit }
        var req = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 15)
        req.setValue("image/*", forHTTPHeaderField: "Accept")
        guard let (data, _) = try? await session.data(for: req), let img = UIImage(data: data) else {
            return nil
        }
        cache.setObject(img, forKey: url as NSURL, cost: data.count)
        return img
    }

    func prefetch(urls: [URL]) {
        for u in urls.prefix(16) {
            if cache.object(forKey: u as NSURL) != nil { continue }
            Task.detached(priority: .utility) {
                _ = await TTImageCache.shared.load(url: u)
            }
        }
    }
}
