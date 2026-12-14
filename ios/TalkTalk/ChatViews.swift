import SwiftUI

struct BrandWordmark: View {
    var size: CGFloat = 22
    var body: some View {
        HStack(spacing: 0) {
            Text("talktalk")
                .font(.system(size: size, weight: .semibold, design: .serif))
                .italic()
                .foregroundColor(TTTheme.ink)
            Text(".so")
                .font(.system(size: size, weight: .semibold, design: .serif))
                .italic()
                .foregroundColor(TTTheme.red)
        }
    }
}

struct TopBarControls: View {
    @EnvironmentObject var app: AppState

    var body: some View {
        HStack(spacing: 6) {
            Button {
                Task { await app.togglePerspective() }
            } label: {
                HStack(spacing: 3) {
                    Text(app.me?.isFemale == true ? "♀ \(app.dict.femaleShort)" : "♂ \(app.dict.maleShort)")
                        .font(.system(size: 11, weight: .bold))
                }
                .padding(.horizontal, 9)
                .padding(.vertical, 6)
                .background(app.me?.isFemale == true ? TTTheme.redSoft : TTTheme.surface)
                .foregroundColor(app.me?.isFemale == true ? TTTheme.red : TTTheme.ink)
                .overlay(
                    Capsule().stroke(app.me?.isFemale == true ? TTTheme.redBorder : TTTheme.border, lineWidth: 1)
                )
                .clipShape(Capsule())
            }
            .disabled(app.isSwitchingPersona)

            Menu {
                ForEach(ttLanguages) { lang in
                    Button {
                        Task { await app.switchLanguage(lang) }
                    } label: {
                        HStack {
                            Text("\(lang.short) · \(lang.native)")
                            if lang.label == app.settings.language {
                                Image(systemName: "checkmark")
                            }
                        }
                    }
                }
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: "globe")
                        .font(.system(size: 11, weight: .semibold))
                    Text(app.currentLang.short)
                        .font(.system(size: 11, weight: .bold))
                    Circle()
                        .fill(TTTheme.red)
                        .frame(width: 5, height: 5)
                    Image(systemName: "chevron.down")
                        .font(.system(size: 9, weight: .bold))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(TTTheme.surface)
                .foregroundColor(TTTheme.ink)
                .overlay(Capsule().stroke(TTTheme.border, lineWidth: 1))
                .clipShape(Capsule())
            }
        }
    }
}

struct TTCachedImage: View {
    let url: URL?
    @State private var image: UIImage?

    var body: some View {
        Group {
            if let img = image ?? (url.flatMap { TTImageCache.shared.cached(for: $0) }) {
                Image(uiImage: img)
                    .resizable()
                    .scaledToFill()
            } else {
                TTTheme.surfaceMuted
                    .overlay(Image(systemName: "person.fill").foregroundColor(TTTheme.muted))
            }
        }
        .task(id: url) {
            guard let url else { return }
            if let hit = TTImageCache.shared.cached(for: url) {
                image = hit
                return
            }
            image = await TTImageCache.shared.load(url: url)
        }
    }
}

struct MemberAvatarView: View {
    let url: URL?
    var size: CGFloat = 52
    var online: Bool = false
    var ring: Bool = false
    var badge: String? = nil

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            TTCachedImage(url: url)
                .frame(width: size, height: size)
                .clipShape(Circle())
                .overlay(
                    Circle().stroke(
                        ring
                            ? LinearGradient(colors: [TTTheme.red, TTTheme.red.opacity(0.4)], startPoint: .topLeading, endPoint: .bottomTrailing)
                            : LinearGradient(colors: [TTTheme.border, TTTheme.border], startPoint: .top, endPoint: .bottom),
                        lineWidth: ring ? 2.2 : 1
                    )
                )

            if online {
                Circle()
                    .fill(Color.green)
                    .frame(width: 11, height: 11)
                    .overlay(Circle().stroke(Color.white, lineWidth: 2))
            }

            if let badge {
                Text(badge)
                    .font(.system(size: 8.5, weight: .heavy))
                    .foregroundColor(.white)
                    .padding(.horizontal, 5)
                    .padding(.vertical, 1.5)
                    .background(TTTheme.ink)
                    .clipShape(Capsule())
                    .overlay(Capsule().stroke(Color.white, lineWidth: 1.5))
                    .offset(x: -(size / 2) + 12, y: 4)
            }
        }
    }
}

struct InboxTabView: View {
    @EnvironmentObject var app: AppState
    @State private var query = ""
    @State private var unreadOnly = false
    @State private var activeRoomId: String?

    var filteredRooms: [TTRoom] {
        app.rooms
            .filter { $0.type != "blind" }
            .filter { !unreadOnly || ($0.unread == true) }
            .filter { r in
                guard !query.isEmpty else { return true }
                let hay = "\(r.partner?.name ?? "") \(r.partner?.region ?? "") \(r.lastMessage?.text ?? "")"
                return hay.localizedCaseInsensitiveContains(query)
            }
    }

    var quickMembers: [TTUser] {
        app.people
            .sorted { ($0.isGlobal == true ? 1 : 0) > ($1.isGlobal == true ? 1 : 0) }
            .prefix(7)
            .map { $0 }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    // Header
                    HStack {
                        HStack(alignment: .firstTextBaseline, spacing: 7) {
                            BrandWordmark(size: 22)
                            Text(app.dict.chatsTitle)
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(TTTheme.muted)
                        }
                        Spacer()
                        TopBarControls()
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    // Female Safety Lounge Banner
                    if app.me?.isFemale == true {
                        HStack(spacing: 8) {
                            Image(systemName: "checkmark.shield.fill")
                                .font(.system(size: 14))
                                .foregroundColor(TTTheme.red)
                            Text(app.dict.femaleSafety)
                                .font(.system(size: 11.5, weight: .semibold))
                                .foregroundColor(TTTheme.red)
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 9)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(TTTheme.redSoft)
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(TTTheme.redBorder, lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        .padding(.horizontal, 16)
                    }

                    // Search Bar
                    HStack(spacing: 8) {
                        Image(systemName: "magnifyingglass")
                            .foregroundColor(TTTheme.muted)
                        TextField(app.dict.searchPlaceholder, text: $query)
                            .font(.system(size: 14))
                        if !query.isEmpty {
                            Button { query = "" } label: {
                                Image(systemName: "xmark.circle.fill").foregroundColor(TTTheme.muted)
                            }
                        }
                    }
                    .padding(.horizontal, 13)
                    .padding(.vertical, 10)
                    .background(TTTheme.surface)
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(TTTheme.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .padding(.horizontal, 16)

                    // Status & Quick Blind Pill Row
                    HStack {
                        HStack(spacing: 5) {
                            Image(systemName: "character.bubble")
                                .font(.system(size: 11))
                            Text("AI · \(app.currentLang.short)")
                                .font(.system(size: 11.5, weight: .bold))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(TTTheme.redSoft)
                        .foregroundColor(TTTheme.red)
                        .overlay(Capsule().stroke(TTTheme.redBorder, lineWidth: 1))
                        .clipShape(Capsule())

                        Button {
                            unreadOnly.toggle()
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: unreadOnly ? "checkmark.square.fill" : "square")
                                    .font(.system(size: 11))
                                Text("안읽음")
                                    .font(.system(size: 11.5, weight: .semibold))
                            }
                            .padding(.horizontal, 9)
                            .padding(.vertical, 5)
                            .background(unreadOnly ? TTTheme.ink : TTTheme.surface)
                            .foregroundColor(unreadOnly ? .white : TTTheme.ink)
                            .overlay(Capsule().stroke(TTTheme.border, lineWidth: 1))
                            .clipShape(Capsule())
                        }

                        Spacer()

                        Button {
                            Task {
                                if let rid = await app.openBlindRoom() { activeRoomId = rid }
                            }
                        } label: {
                            HStack(spacing: 5) {
                                Image(systemName: "shuffle")
                                    .font(.system(size: 11))
                                Text(app.dict.blindBtn)
                                    .font(.system(size: 11.5, weight: .bold))
                            }
                            .padding(.horizontal, 11)
                            .padding(.vertical, 5)
                            .background(TTTheme.ink)
                            .foregroundColor(.white)
                            .clipShape(Capsule())
                        }
                    }
                    .padding(.horizontal, 16)

                    // Quick Online Global Members Strip
                    if !quickMembers.isEmpty {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text(app.dict.quickGlobalTitle)
                                    .font(.system(size: 11.5, weight: .bold))
                                    .foregroundColor(TTTheme.muted)
                                Spacer()
                                Button {
                                    app.selectedTab = 1
                                } label: {
                                    Text("전체 ↗")
                                        .font(.system(size: 11.5, weight: .bold))
                                        .foregroundColor(TTTheme.red)
                                }
                            }
                            .padding(.horizontal, 16)

                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 14) {
                                    ForEach(quickMembers) { person in
                                        Button {
                                            Task {
                                                if let rid = await app.openDirectRoom(targetId: person.id) {
                                                    activeRoomId = rid
                                                }
                                            }
                                        } label: {
                                            VStack(spacing: 6) {
                                                MemberAvatarView(
                                                    url: person.imageURL,
                                                    size: 56,
                                                    online: person.online == true,
                                                    ring: true,
                                                    badge: person.isGlobal == true ? (person.nativeLang ?? "EN").uppercased() : nil
                                                )
                                                Text(person.name)
                                                    .font(.system(size: 11.5, weight: .semibold))
                                                    .foregroundColor(TTTheme.ink)
                                                    .lineLimit(1)
                                                    .frame(width: 60)
                                            }
                                        }
                                    }
                                }
                                .padding(.horizontal, 16)
                                .padding(.bottom, 4)
                            }
                        }
                    }

                    // Conversation List
                    LazyVStack(spacing: 10) {
                        ForEach(filteredRooms) { room in
                            Button {
                                activeRoomId = room.id
                            } label: {
                                HStack(spacing: 12) {
                                    MemberAvatarView(
                                        url: room.partner?.imageURL,
                                        size: 54,
                                        online: room.partner?.online == true
                                    )
                                    VStack(alignment: .leading, spacing: 4) {
                                        HStack(spacing: 6) {
                                            Text(room.partner?.name ?? "익명의 상대")
                                                .font(.system(size: 15, weight: .bold))
                                                .foregroundColor(TTTheme.ink)
                                            if room.id == "r-mutual-demo" {
                                                Text(app.dict.mutualTag)
                                                    .font(.system(size: 9.5, weight: .heavy))
                                                    .foregroundColor(.white)
                                                    .padding(.horizontal, 6)
                                                    .padding(.vertical, 2)
                                                    .background(TTTheme.red)
                                                    .clipShape(Capsule())
                                            }
                                            if room.pinned == true {
                                                Image(systemName: "pin.fill")
                                                    .font(.system(size: 10))
                                                    .foregroundColor(TTTheme.red)
                                            }
                                        }
                                        Text("\(room.partner?.age ?? 27)세 · \(room.partner?.region ?? "")")
                                            .font(.system(size: 11.5))
                                            .foregroundColor(TTTheme.muted)
                                        Text(room.lastMessage?.text ?? "첫 인사를 건네보세요.")
                                            .font(.system(size: 13))
                                            .foregroundColor(TTTheme.ink.opacity(0.86))
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    VStack(alignment: .trailing, spacing: 6) {
                                        Text(room.lastMessage?.time ?? "지금")
                                            .font(.system(size: 11))
                                            .foregroundColor(TTTheme.muted)
                                        if room.unread == true {
                                            Text("\(room.unreadCount ?? 1)")
                                                .font(.system(size: 11, weight: .bold))
                                                .foregroundColor(.white)
                                                .frame(minWidth: 20, minHeight: 20)
                                                .background(TTTheme.red)
                                                .clipShape(Circle())
                                        }
                                    }
                                }
                                .padding(13)
                                .background(room.pinned == true ? TTTheme.redSoft.opacity(0.6) : TTTheme.surface)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 18)
                                        .stroke(room.pinned == true ? TTTheme.redBorder : TTTheme.border, lineWidth: 1)
                                )
                                .clipShape(RoundedRectangle(cornerRadius: 18))
                                .shadow(color: Color.black.opacity(0.03), radius: 8, y: 3)
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.bottom, 24)
                }
            }
            .background(TTTheme.bg.ignoresSafeArea())
            .refreshable { await app.refreshCollections() }
            .navigationDestination(item: $activeRoomId) { roomId in
                ChatRoomView(roomId: roomId)
            }
            .task {
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 4_500_000_000)
                    if activeRoomId == nil {
                        await app.refreshCollections()
                    }
                }
            }
        }
    }
}

struct ChatRoomView: View {
    @EnvironmentObject var app: AppState
    let roomId: String

    @State private var room: TTRoom?
    @State private var messages: [TTMessage] = []
    @State private var draft = ""
    @State private var sending = false
    @State private var wingmanOpen = true
    @State private var wingmanTone = "soft"
    @State private var wingmanText = ""
    @State private var wingmanLoading = false
    @State private var trustAlert: TTRiskAlert?

    var body: some View {
        VStack(spacing: 0) {
            // Translation Context Banner
            if let ctx = room?.translationContext {
                HStack(spacing: 6) {
                    Image(systemName: "character.bubble.fill")
                        .font(.system(size: 12))
                        .foregroundColor(TTTheme.red)
                    Text("AI 자동번역 · \(ctx.viewerLabel) ↔ \(ctx.partnerLabel)")
                        .font(.system(size: 11.5, weight: .bold))
                        .foregroundColor(TTTheme.ink)
                    Spacer()
                    if let aiMode = app.health?.aiMode {
                        Text(aiMode.uppercased())
                            .font(.system(size: 9.5, weight: .heavy))
                            .foregroundColor(TTTheme.red)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(TTTheme.redSoft)
                            .clipShape(Capsule())
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(TTTheme.surface)
                .overlay(Rectangle().frame(height: 1).foregroundColor(TTTheme.border), alignment: .bottom)
            }

            // Server-Enforced Blind Chat Blur-to-Clear Card
            if let blind = room?.blind {
                HStack(spacing: 12) {
                    AsyncImage(url: URL(string: "https://talktalk-yen.vercel.app\(blind.previewImage ?? "/media/profile-5.jpg")")) { phase in
                        if case .success(let img) = phase {
                            img.resizable().scaledToFill()
                        } else {
                            TTTheme.surfaceMuted
                        }
                    }
                    .frame(width: 56, height: 56)
                    .blur(radius: CGFloat(blind.blurPx))
                    .clipShape(RoundedRectangle(cornerRadius: 14))

                    VStack(alignment: .leading, spacing: 4) {
                        Text("SERVER BLUR-TO-CLEAR · \(blind.clarity)%")
                            .font(.system(size: 10, weight: .heavy))
                            .foregroundColor(TTTheme.red)
                        Text(
                            blind.unlocked
                                ? "\(blind.revealedPartner?.name ?? "상대")님의 프로필이 열렸어요!"
                                : "대화할수록 사진이 선명해져요 (\(blind.progress)/\(blind.threshold))"
                        )
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(TTTheme.ink)
                        ProgressView(value: Double(blind.clarity), total: 100)
                            .tint(TTTheme.red)
                    }
                }
                .padding(12)
                .background(TTTheme.surface)
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(TTTheme.redBorder, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .padding(.horizontal, 14)
                .padding(.top, 8)
            }

            // AI Trust Shield Warning Card
            if let alert = trustAlert {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Label("AI Trust Shield · 위험 패턴 감지", systemImage: "exclamationmark.shield.fill")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(TTTheme.red)
                        Spacer()
                        Button { trustAlert = nil } label: {
                            Image(systemName: "xmark").font(.system(size: 12)).foregroundColor(TTTheme.muted)
                        }
                    }
                    Text("'\(alert.keyword)' 관련 위험 패턴(\(alert.category))이 감지되었습니다. 금전·인증번호·외부 링크 요청에 주의하세요.")
                        .font(.system(size: 11.5))
                        .foregroundColor(TTTheme.ink)
                }
                .padding(12)
                .background(TTTheme.redSoft)
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(TTTheme.redBorder, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .padding(.horizontal, 14)
                .padding(.top, 8)
            }

            // Messages Stream
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(spacing: 12) {
                        ForEach(messages) { msg in
                            HStack(alignment: .bottom, spacing: 8) {
                                if msg.mine { Spacer(minLength: 42) }
                                if !msg.mine {
                                    MemberAvatarView(url: room?.partner?.imageURL, size: 32)
                                }
                                VStack(alignment: msg.mine ? .trailing : .leading, spacing: 4) {
                                    Text(msg.text)
                                        .font(.system(size: 14.5))
                                        .padding(.horizontal, 13)
                                        .padding(.vertical, 9)
                                        .background(msg.mine ? TTTheme.red : TTTheme.surface)
                                        .foregroundColor(msg.mine ? .white : TTTheme.ink)
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 16)
                                                .stroke(msg.mine ? Color.clear : TTTheme.border, lineWidth: 1)
                                        )
                                        .clipShape(RoundedRectangle(cornerRadius: 16))

                                    if let tr = msg.translation, !tr.translated.isEmpty {
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(tr.pair ?? "AI 번역")
                                                .font(.system(size: 9.5, weight: .heavy))
                                                .foregroundColor(TTTheme.red)
                                            Text(tr.translated)
                                                .font(.system(size: 12))
                                                .foregroundColor(TTTheme.ink.opacity(0.85))
                                        }
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 7)
                                        .background(TTTheme.surfaceMuted)
                                        .clipShape(RoundedRectangle(cornerRadius: 12))
                                    }

                                    Text(msg.time)
                                        .font(.system(size: 10))
                                        .foregroundColor(TTTheme.muted)
                                }
                                if !msg.mine { Spacer(minLength: 42) }
                            }
                            .id(msg.id)
                        }
                    }
                    .padding(14)
                }
                .onChange(of: messages.count) { _, _ in
                    if let last = messages.last {
                        withAnimation { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }

            // AI Wingman Coach Bar
            if wingmanOpen {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 6) {
                        Label(app.dict.wingmanTitle, systemImage: "sparkles")
                            .font(.system(size: 11.5, weight: .bold))
                            .foregroundColor(TTTheme.red)
                        Spacer()
                        ForEach([("soft", app.dict.softTone), ("witty", app.dict.wittyTone), ("date", app.dict.dateTone)], id: \.0) { tone, lbl in
                            Button {
                                wingmanTone = tone
                                Task { await fetchWingman() }
                            } label: {
                                Text(lbl)
                                    .font(.system(size: 10.5, weight: .bold))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(wingmanTone == tone ? TTTheme.red : TTTheme.surfaceMuted)
                                    .foregroundColor(wingmanTone == tone ? .white : TTTheme.ink)
                                    .clipShape(Capsule())
                            }
                        }
                        Button { wingmanOpen = false } label: {
                            Image(systemName: "xmark").font(.system(size: 11)).foregroundColor(TTTheme.muted)
                        }
                    }

                    HStack(spacing: 8) {
                        Text(wingmanLoading ? "AI 코치가 맥락을 분석 중..." : (wingmanText.isEmpty ? "대화에 어울리는 답장을 추천해 드려요." : wingmanText))
                            .font(.system(size: 12.5))
                            .foregroundColor(TTTheme.ink)
                            .lineLimit(2)
                        Spacer()
                        Button(app.dict.applyBtn) {
                            draft = wingmanText
                            app.haptic(.light)
                        }
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 6)
                        .background(TTTheme.surfaceMuted)
                        .foregroundColor(TTTheme.ink)
                        .clipShape(Capsule())
                        .disabled(wingmanText.isEmpty)

                        Button(app.dict.sendBtn) {
                            Task { await send(wingmanText) }
                        }
                        .font(.system(size: 11, weight: .bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(TTTheme.red)
                        .foregroundColor(.white)
                        .clipShape(Capsule())
                        .disabled(wingmanText.isEmpty || sending)
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(TTTheme.surface)
                .overlay(Rectangle().frame(height: 1).foregroundColor(TTTheme.border), alignment: .top)
            }

            // Composer Bar
            HStack(spacing: 8) {
                Button {
                    wingmanOpen.toggle()
                    if wingmanOpen { Task { await fetchWingman() } }
                } label: {
                    Image(systemName: "sparkles")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(wingmanOpen ? TTTheme.red : TTTheme.muted)
                        .frame(width: 36, height: 36)
                        .background(wingmanOpen ? TTTheme.redSoft : TTTheme.surfaceMuted)
                        .clipShape(Circle())
                }

                TextField(app.dict.chatPlaceholder, text: $draft)
                    .font(.system(size: 14))
                    .padding(.horizontal, 14)
                    .padding(.vertical, 9)
                    .background(TTTheme.surfaceMuted)
                    .clipShape(Capsule())
                    .onSubmit { Task { await send(draft) } }

                Button {
                    Task { await send(draft) }
                } label: {
                    Image(systemName: "arrow.up")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.white)
                        .frame(width: 36, height: 36)
                        .background(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending ? TTTheme.muted.opacity(0.4) : TTTheme.red)
                        .clipShape(Circle())
                }
                .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)
            .background(TTTheme.surface)
            .overlay(Rectangle().frame(height: 1).foregroundColor(TTTheme.border), alignment: .top)
        }
        .background(TTTheme.bg.ignoresSafeArea())
        .navigationTitle(room?.partner?.name ?? "대화방")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                TopBarControls()
            }
        }
        .task(id: "\(roomId)-\(app.me?.id ?? "")-\(app.settings.language)") {
            await loadMessages()
            await fetchWingman()
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 3_000_000_000)
                await loadMessages(silent: true)
            }
        }
    }

    private func loadMessages(silent: Bool = false) async {
        do {
            let res = try await TTApiClient.shared.getRoomMessages(roomId: roomId)
            room = res.room
            if !silent || res.messages.count != messages.count || res.messages.last?.id != messages.last?.id {
                messages = res.messages
            }
            if let risk = res.messages.reversed().compactMap({ $0.risk }).first {
                trustAlert = risk
            }
        } catch {
            if !silent { app.showToast(error.localizedDescription) }
        }
    }

    private func fetchWingman() async {
        wingmanLoading = true
        defer { wingmanLoading = false }
        if let res = try? await TTApiClient.shared.getWingman(roomId: roomId, tone: wingmanTone) {
            wingmanText = res.text
        }
    }

    private func send(_ text: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !sending else { return }
        sending = true
        draft = ""
        app.haptic(.light)
        defer { sending = false }
        do {
            let res = try await TTApiClient.shared.sendMessage(roomId: roomId, text: trimmed)
            messages.append(res.message)
            if let alert = res.trustAlert { trustAlert = alert }
            await app.refreshCollections()
            await fetchWingman()
        } catch {
            app.showToast(error.localizedDescription)
        }
    }
}
