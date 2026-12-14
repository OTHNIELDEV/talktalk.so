import SwiftUI

@main
struct TalkTalkApp: App {
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            TalkTalkRootView()
                .environmentObject(appState)
                .preferredColorScheme(.light)
                .tint(TTTheme.red)
        }
    }
}

struct TalkTalkRootView: View {
    @EnvironmentObject var app: AppState

    var body: some View {
        ZStack(alignment: .top) {
            if app.isBooting {
                EditorialSplashView()
            } else {
                TabView(selection: $app.selectedTab) {
                    InboxTabView()
                        .tabItem {
                            Label(app.dict.navChats, systemImage: "bubble.left.and.bubble.right.fill")
                        }
                        .badge(app.unreadCount)
                        .tag(0)

                    DiscoverTabView()
                        .tabItem {
                            Label(app.dict.navDiscover, systemImage: "sparkles")
                        }
                        .tag(1)

                    BlindTabView()
                        .tabItem {
                            Label(app.dict.navBlind, systemImage: "shuffle")
                        }
                        .tag(2)

                    SavedTabView()
                        .tabItem {
                            Label(app.dict.navSaved, systemImage: "heart.fill")
                        }
                        .tag(3)

                    MeTabView()
                        .tabItem {
                            Label(app.dict.navMy, systemImage: "person.crop.circle.fill")
                        }
                        .tag(4)
                }
                .tint(TTTheme.red)
            }

            if let msg = app.toast {
                Text(msg)
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .background(TTTheme.ink.opacity(0.92))
                    .clipShape(Capsule())
                    .shadow(color: .black.opacity(0.18), radius: 10, y: 4)
                    .padding(.top, 12)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .zIndex(99)
            }
        }
        .task {
            await app.bootstrap()
        }
    }
}

struct EditorialSplashView: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [TTTheme.red, TTTheme.redDeep],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 14) {
                Text("tt.")
                    .font(.system(size: 74, weight: .regular, design: .serif))
                    .foregroundColor(TTTheme.bg)
                    .tracking(-2)

                Text("TALKTALK.SO · NATIVE SWIFTUI")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(.white.opacity(0.8))
                    .tracking(2.4)

                ProgressView()
                    .tint(.white)
                    .padding(.top, 12)
            }
        }
    }
}
