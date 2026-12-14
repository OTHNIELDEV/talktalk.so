import SwiftUI
import UIKit

@MainActor
final class AppState: ObservableObject {
    @Published var isBooting = true
    @Published var health: TTHealth?
    @Published var me: TTUser?
    @Published var settings = TTSettings(
        notifications: true,
        voice: true,
        public: true,
        translate: true,
        font: "보통",
        translation: "자동",
        language: UserDefaults.standard.string(forKey: "ttso_lang") ?? "한국어",
        blindNickname: "가을같은편지"
    )
    @Published var people: [TTUser] = []
    @Published var rooms: [TTRoom] = []
    @Published var likes: Set<String> = []
    @Published var selectedTab: Int = 0
    @Published var toast: String?
    @Published var isSwitchingPersona = false

    private var toastTask: Task<Void, Never>?
    private let cacheKey = "ttso_bootstrap_snapshot_v1"

    init() {
        restoreSnapshot()
    }

    private func restoreSnapshot() {
        guard let data = UserDefaults.standard.data(forKey: cacheKey),
              let snap = try? JSONDecoder().decode(TTSessionPayload.self, from: data) else {
            return
        }
        me = snap.user
        settings = snap.settings
        likes = Set(snap.likes ?? [])
        if let p = snap.people, !p.isEmpty { people = p }
        if let r = snap.rooms, !r.isEmpty { rooms = r }
        if let h = snap.health { health = h }
        // Instant launch: dismiss splash immediately when warm cache is ready
        if !people.isEmpty || !rooms.isEmpty {
            isBooting = false
        }
    }

    private func saveSnapshot(_ snap: TTSessionPayload) {
        if let data = try? JSONEncoder().encode(snap) {
            UserDefaults.standard.set(data, forKey: cacheKey)
        }
    }

    var dict: TTDict { TTDict.forLanguage(settings.language) }
    var currentLang: TTLangOption {
        ttLanguages.first(where: { $0.label == settings.language }) ?? ttLanguages[0]
    }
    var unreadCount: Int { rooms.filter { $0.unread == true }.count }

    func haptic(_ style: UIImpactFeedbackGenerator.FeedbackStyle = .light) {
        UIImpactFeedbackGenerator(style: style).impactOccurred()
    }

    func showToast(_ msg: String) {
        toastTask?.cancel()
        withAnimation(.easeInOut(duration: 0.2)) { toast = msg }
        toastTask = Task {
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            if !Task.isCancelled {
                withAnimation(.easeOut(duration: 0.25)) { toast = nil }
            }
        }
    }

    func bootstrap() async {
        let hadWarmCache = !people.isEmpty || !rooms.isEmpty
        if !hadWarmCache { isBooting = true }
        defer { isBooting = false }
        do {
            let session: TTSessionPayload
            if KeychainStore.load() != nil {
                do {
                    session = try await TTApiClient.shared.bootstrap()
                } catch {
                    session = try await TTApiClient.shared.demoLogin(persona: "male", includeBootstrap: true)
                }
            } else {
                session = try await TTApiClient.shared.demoLogin(persona: "male", includeBootstrap: true)
            }
            await hydrate(session)
        } catch {
            if !hadWarmCache { showToast(error.localizedDescription) }
        }
    }

    func hydrate(_ session: TTSessionPayload) async {
        me = session.user
        if let h = session.health { health = h }
        let savedLang = UserDefaults.standard.string(forKey: "ttso_lang")
        if let savedLang, savedLang != session.settings.language {
            var s = session.settings
            s.language = savedLang
            settings = s
            Task.detached(priority: .utility) {
                _ = try? await TTApiClient.shared.updateSettings(["language": savedLang, "translate": true])
            }
        } else {
            settings = session.settings
        }
        likes = Set(session.likes ?? [])

        if let p = session.people, let r = session.rooms {
            people = p
            rooms = r
            saveSnapshot(session)
            prefetchAvatars()
        } else {
            await refreshCollections()
        }
    }

    private func prefetchAvatars() {
        var urls: [URL] = []
        for p in people.prefix(10) {
            if let u = p.imageURL { urls.append(u) }
        }
        for r in rooms.prefix(8) {
            if let u = r.partner?.imageURL { urls.append(u) }
        }
        TTImageCache.shared.prefetch(urls: urls)
    }

    func refreshCollections() async {
        async let discTask = TTApiClient.shared.getDiscovery()
        async let roomsTask = TTApiClient.shared.listRooms()
        if let list = try? await discTask { people = list }
        if let rm = try? await roomsTask { rooms = rm }
        prefetchAvatars()
        if let me {
            saveSnapshot(TTSessionPayload(
                user: me,
                settings: settings,
                likes: Array(likes),
                blocked: nil,
                token: nil,
                people: people,
                rooms: rooms,
                health: health
            ))
        }
    }

    func switchLanguage(_ option: TTLangOption) async {
        haptic(.light)
        UserDefaults.standard.set(option.label, forKey: "ttso_lang")
        settings.language = option.label
        settings.translate = true
        do {
            settings = try await TTApiClient.shared.updateSettings([
                "language": option.label,
                "translate": true
            ])
            showToast("✦ \(option.native) · AI 자동번역 활성화")
            await refreshCollections()
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func togglePerspective() async {
        guard !isSwitchingPersona else { return }
        haptic(.medium)
        isSwitchingPersona = true
        defer { isSwitchingPersona = false }
        let target = (me?.isFemale == true) ? "male" : "female"
        do {
            let session = try await TTApiClient.shared.demoLogin(persona: target)
            await hydrate(session)
            showToast(target == "female" ? "♀ 여성 시각(서아)으로 전환했어요" : "♂ 남성 시각(민준)으로 전환했어요")
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func toggleLike(_ targetId: String) async {
        haptic(.light)
        do {
            let res = try await TTApiClient.shared.toggleLike(targetId: targetId)
            likes = Set(res.likes)
            showToast(res.liked ? "관심회원에 저장했어요 ✦" : "관심회원에서 해제했어요")
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func openDirectRoom(targetId: String) async -> String? {
        do {
            let roomId = try await TTApiClient.shared.openDirectRoom(targetId: targetId)
            await refreshCollections()
            return roomId
        } catch {
            showToast(error.localizedDescription)
            return nil
        }
    }

    func openBlindRoom() async -> String? {
        do {
            let roomId = try await TTApiClient.shared.openBlindRoom()
            await refreshCollections()
            return roomId
        } catch {
            showToast(error.localizedDescription)
            return nil
        }
    }
}
