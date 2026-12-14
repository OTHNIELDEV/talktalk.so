import SwiftUI
import WebKit

@main
struct TalkTalkApp: App {
    var body: some Scene {
        WindowGroup {
            TalkTalkRootView()
                .preferredColorScheme(.light)
        }
    }
}

struct TalkTalkRootView: View {
    @State private var isLoaded = false
    private let appURL = URL(string: "https://talktalk-yen.vercel.app/#inbox")!

    var body: some View {
        ZStack {
            Color(red: 0.980, green: 0.976, blue: 0.969)
                .ignoresSafeArea()

            TalkTalkWebView(url: appURL, isLoaded: $isLoaded)
                .ignoresSafeArea()

            if !isLoaded {
                EditorialSplashView()
                    .transition(.opacity.animation(.easeOut(duration: 0.35)))
            }
        }
    }
}

struct EditorialSplashView: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color(red: 0.82, green: 0.10, blue: 0.22),
                    Color(red: 0.64, green: 0.06, blue: 0.16)
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 14) {
                Text("tt.")
                    .font(.system(size: 74, weight: .regular, design: .serif))
                    .foregroundColor(Color(red: 0.98, green: 0.976, blue: 0.969))
                    .tracking(-2)

                Text("TALKTALK.SO · GLOBAL AI LOUNGE")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(Color.white.opacity(0.78))
                    .tracking(2.4)
            }
        }
    }
}

struct TalkTalkWebView: UIViewRepresentable {
    let url: URL
    @Binding var isLoaded: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(isLoaded: $isLoaded)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.980, green: 0.976, blue: 0.969, alpha: 1.0)
        webView.scrollView.backgroundColor = UIColor(red: 0.980, green: 0.976, blue: 0.969, alpha: 1.0)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = true

        let refresh = UIRefreshControl()
        refresh.tintColor = UIColor(red: 0.831, green: 0.110, blue: 0.227, alpha: 1.0)
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.handleRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh
        context.coordinator.webView = webView

        let req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        WKWebsiteDataStore.default().removeData(
            ofTypes: [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache, WKWebsiteDataTypeServiceWorkerRegistrations],
            modifiedSince: Date(timeIntervalSince1970: 0)
        ) {
            webView.load(req)
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        @Binding var isLoaded: Bool
        weak var webView: WKWebView?

        init(isLoaded: Binding<Bool>) {
            _isLoaded = isLoaded
        }

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            webView?.reload()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
                sender.endRefreshing()
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                withAnimation(.easeOut(duration: 0.35)) {
                    self.isLoaded = true
                }
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            self.isLoaded = true
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let targetUrl = navigationAction.request.url {
                webView.load(URLRequest(url: targetUrl))
            }
            return nil
        }
    }
}
