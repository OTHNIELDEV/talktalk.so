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
        isBooting = true
        defer { isBooting = false }
        health = try? await TTApiClient.shared.health()
        do {
            let session: TTSessionPayload
            if KeychainStore.load() != nil {
                do {
                    session = try await TTApiClient.shared.me()
                } catch {
                    session = try await TTApiClient.shared.demoLogin(persona: "male")
                }
            } else {
                session = try await TTApiClient.shared.demoLogin(persona: "male")
            }
            await hydrate(session)
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func hydrate(_ session: TTSessionPayload) async {
        me = session.user
        let savedLang = UserDefaults.standard.string(forKey: "ttso_lang")
        if let savedLang, savedLang != session.settings.language {
            if let synced = try? await TTApiClient.shared.updateSettings(["language": savedLang, "translate": true]) {
                settings = synced
            } else {
                var s = session.settings
                s.language = savedLang
                settings = s
            }
        } else {
            settings = session.settings
        }
        likes = Set(session.likes ?? [])
        await refreshCollections()
    }

    func refreshCollections() async {
        async let discTask = TTApiClient.shared.getDiscovery()
        async let roomsTask = TTApiClient.shared.listRooms()
        if let list = try? await discTask { people = list }
        if let rm = try? await roomsTask { rooms = rm }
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
