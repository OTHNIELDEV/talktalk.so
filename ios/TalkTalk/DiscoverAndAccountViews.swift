import SwiftUI

struct DiscoverTabView: View {
    @EnvironmentObject var app: AppState
    @State private var selectedProfile: TTUser?
    @State private var openRoomId: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("TODAY'S CURATION")
                                .font(.system(size: 10, weight: .heavy))
                                .tracking(1.6)
                                .foregroundColor(TTTheme.red)
                            Text(app.dict.discoverTitle)
                                .font(.system(size: 22, weight: .bold))
                                .foregroundColor(TTTheme.ink)
                        }
                        Spacer()
                        TopBarControls()
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    // Editorial Spotlight Hero Card
                    if let hero = app.people.first {
                        ZStack(alignment: .bottomLeading) {
                            AsyncImage(url: hero.imageURL) { phase in
                                if case .success(let img) = phase {
                                    img.resizable().scaledToFill()
                                } else {
                                    TTTheme.surfaceMuted
                                }
                            }
                            .frame(height: 390)
                            .frame(maxWidth: .infinity)
                            .clipped()

                            LinearGradient(
                                colors: [.clear, Color.black.opacity(0.25), Color.black.opacity(0.86)],
                                startPoint: .top,
                                endPoint: .bottom
                            )

                            VStack(alignment: .leading, spacing: 8) {
                                HStack(spacing: 6) {
                                    Text("✦ AI 궁합 \(hero.matchScore ?? 95)%")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundColor(.white)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 4)
                                        .background(TTTheme.red)
                                        .clipShape(Capsule())
                                    if hero.isGlobal == true {
                                        Text("GLOBAL AI")
                                            .font(.system(size: 10, weight: .heavy))
                                            .foregroundColor(.white)
                                            .padding(.horizontal, 8)
                                            .padding(.vertical, 4)
                                            .background(Color.white.opacity(0.22))
                                            .clipShape(Capsule())
                                    }
                                }
                                Text("\(hero.name)  \(hero.age)")
                                    .font(.system(size: 28, weight: .bold))
                                    .foregroundColor(.white)
                                Text(hero.matchReason ?? hero.bio ?? "")
                                    .font(.system(size: 13))
                                    .foregroundColor(.white.opacity(0.9))
                                    .lineLimit(2)

                                HStack(spacing: 10) {
                                    Button {
                                        Task {
                                            if let rid = await app.openDirectRoom(targetId: hero.id) {
                                                openRoomId = rid
                                            }
                                        }
                                    } label: {
                                        Label(app.dict.startChatBtn, systemImage: "arrow.up.right")
                                            .font(.system(size: 13.5, weight: .bold))
                                            .foregroundColor(.white)
                                            .frame(maxWidth: .infinity)
                                            .padding(.vertical, 12)
                                            .background(TTTheme.red)
                                            .clipShape(Capsule())
                                    }
                                    Button {
                                        selectedProfile = hero
                                    } label: {
                                        Text("프로필")
                                            .font(.system(size: 13.5, weight: .bold))
                                            .foregroundColor(.white)
                                            .padding(.horizontal, 18)
                                            .padding(.vertical, 12)
                                            .background(Color.white.opacity(0.2))
                                            .clipShape(Capsule())
                                    }
                                }
                            }
                            .padding(18)
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 24))
                        .shadow(color: .black.opacity(0.1), radius: 14, y: 6)
                        .padding(.horizontal, 16)
                    }

                    // 2-Column Editorial Member Grid
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                        ForEach(app.people) { person in
                            let liked = app.likes.contains(person.id)
                            ZStack(alignment: .bottomLeading) {
                                AsyncImage(url: person.imageURL) { phase in
                                    if case .success(let img) = phase {
                                        img.resizable().scaledToFill()
                                    } else {
                                        TTTheme.surfaceMuted
                                    }
                                }
                                .frame(height: 220)
                                .frame(maxWidth: .infinity)
                                .clipped()

                                LinearGradient(
                                    colors: [.clear, Color.black.opacity(0.78)],
                                    startPoint: .center,
                                    endPoint: .bottom
                                )

                                VStack(alignment: .leading, spacing: 2) {
                                    HStack {
                                        Text("✦ \(person.matchScore ?? 92)%")
                                            .font(.system(size: 10, weight: .heavy))
                                            .foregroundColor(.white)
                                            .padding(.horizontal, 7)
                                            .padding(.vertical, 3)
                                            .background(TTTheme.red)
                                            .clipShape(Capsule())
                                        Spacer()
                                        Button {
                                            Task { await app.toggleLike(person.id) }
                                        } label: {
                                            Image(systemName: liked ? "heart.fill" : "heart")
                                                .font(.system(size: 14, weight: .bold))
                                                .foregroundColor(liked ? TTTheme.red : .white)
                                                .padding(7)
                                                .background(Color.black.opacity(0.35))
                                                .clipShape(Circle())
                                        }
                                    }
                                    Spacer()
                                    Text("\(person.name) \(person.age)")
                                        .font(.system(size: 15, weight: .bold))
                                        .foregroundColor(.white)
                                    Text(person.region)
                                        .font(.system(size: 11))
                                        .foregroundColor(.white.opacity(0.84))
                                        .lineLimit(1)
                                }
                                .padding(10)
                            }
                            .frame(height: 220)
                            .clipShape(RoundedRectangle(cornerRadius: 18))
                            .onTapGesture { selectedProfile = person }
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.bottom, 24)
                }
            }
            .background(TTTheme.bg.ignoresSafeArea())
            .refreshable { await app.refreshCollections() }
            .navigationDestination(item: $selectedProfile) { person in
                ProfileDetailView(person: person)
            }
            .navigationDestination(item: $openRoomId) { rid in
                ChatRoomView(roomId: rid)
            }
        }
    }
}

struct ProfileDetailView: View {
    @EnvironmentObject var app: AppState
    let person: TTUser
    @State private var openRoomId: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ZStack(alignment: .bottomLeading) {
                    AsyncImage(url: person.imageURL) { phase in
                        if case .success(let img) = phase {
                            img.resizable().scaledToFill()
                        } else {
                            TTTheme.surfaceMuted
                        }
                    }
                    .frame(height: 410)
                    .frame(maxWidth: .infinity)
                    .clipped()

                    LinearGradient(colors: [.clear, Color.black.opacity(0.82)], startPoint: .center, endPoint: .bottom)

                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 8) {
                            Text(person.purpose ?? "데이트")
                                .font(.system(size: 11, weight: .bold))
                                .padding(.horizontal, 10)
                                .padding(.vertical, 4)
                                .background(TTTheme.red)
                                .foregroundColor(.white)
                                .clipShape(Capsule())
                            Text("✦ AI 궁합 \(person.matchScore ?? 94)%")
                                .font(.system(size: 11, weight: .bold))
                                .padding(.horizontal, 10)
                                .padding(.vertical, 4)
                                .background(Color.white.opacity(0.22))
                                .foregroundColor(.white)
                                .clipShape(Capsule())
                        }
                        Text("\(person.name)  \(person.age)")
                            .font(.system(size: 30, weight: .bold))
                            .foregroundColor(.white)
                        Text("\(person.region) · \(person.distance ?? "")")
                            .font(.system(size: 13))
                            .foregroundColor(.white.opacity(0.85))
                    }
                    .padding(18)
                }
                .clipShape(RoundedRectangle(cornerRadius: 24))
                .padding(.horizontal, 16)

                // AI Compatibility Brief Card
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("✦ AI COMPATIBILITY BRIEF")
                            .font(.system(size: 11, weight: .heavy))
                            .foregroundColor(TTTheme.red)
                        Spacer()
                        Text("\(person.matchScore ?? 94)%")
                            .font(.system(size: 22, weight: .semibold, design: .serif))
                            .foregroundColor(TTTheme.red)
                    }
                    Text(person.matchReason ?? person.bio ?? "")
                        .font(.system(size: 13.5))
                        .foregroundColor(TTTheme.ink)
                    if let c = person.compat {
                        meterRow("대화 템포", c.tempo)
                        meterRow("취향 일치", c.taste)
                        meterRow("분위기 온도", c.vibe)
                    }
                }
                .padding(16)
                .background(TTTheme.surface)
                .overlay(RoundedRectangle(cornerRadius: 18).stroke(TTTheme.redBorder, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 18))
                .padding(.horizontal, 16)

                if let bio = person.bio, !bio.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("ABOUT")
                            .font(.system(size: 10.5, weight: .heavy))
                            .foregroundColor(TTTheme.red)
                        Text(bio)
                            .font(.system(size: 14))
                            .foregroundColor(TTTheme.ink)
                    }
                    .padding(16)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(TTTheme.surface)
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(TTTheme.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .padding(.horizontal, 16)
                }
            }
            .padding(.bottom, 90)
        }
        .background(TTTheme.bg.ignoresSafeArea())
        .safeAreaInset(edge: .bottom) {
            HStack(spacing: 10) {
                let liked = app.likes.contains(person.id)
                Button {
                    Task { await app.toggleLike(person.id) }
                } label: {
                    Image(systemName: liked ? "heart.fill" : "heart")
                        .font(.system(size: 18, weight: .bold))
                        .foregroundColor(liked ? TTTheme.red : TTTheme.ink)
                        .frame(width: 48, height: 48)
                        .background(TTTheme.surface)
                        .overlay(Circle().stroke(TTTheme.border, lineWidth: 1))
                        .clipShape(Circle())
                }

                Button {
                    Task {
                        if let rid = await app.openDirectRoom(targetId: person.id) {
                            openRoomId = rid
                        }
                    }
                } label: {
                    Label(app.dict.startChatBtn, systemImage: "bubble.left.fill")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .frame(height: 48)
                        .background(TTTheme.red)
                        .clipShape(Capsule())
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(.ultraThinMaterial)
        }
        .navigationDestination(item: $openRoomId) { rid in
            ChatRoomView(roomId: rid)
        }
    }

    private func meterRow(_ label: String, _ val: Int) -> some View {
        HStack {
            Text(label).font(.system(size: 12)).foregroundColor(TTTheme.muted).frame(width: 74, alignment: .leading)
            ProgressView(value: Double(val), total: 100).tint(TTTheme.red)
            Text("\(val)%").font(.system(size: 12, weight: .bold)).foregroundColor(TTTheme.ink).frame(width: 36, alignment: .trailing)
        }
    }
}

struct BlindTabView: View {
    @EnvironmentObject var app: AppState
    @State private var blindRoomId: String?
    @State private var matching = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                HStack {
                    BrandWordmark(size: 20)
                    Spacer()
                    TopBarControls()
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)

                Spacer()

                VStack(spacing: 16) {
                    ZStack {
                        Circle()
                            .fill(TTTheme.redSoft)
                            .frame(width: 96, height: 96)
                        Image(systemName: "eye.slash.fill")
                            .font(.system(size: 36))
                            .foregroundColor(TTTheme.red)
                    }
                    Text("SERVER BLUR-TO-CLEAR")
                        .font(.system(size: 11, weight: .heavy))
                        .tracking(2)
                        .foregroundColor(TTTheme.red)
                    Text(app.dict.blindTitle)
                        .font(.system(size: 28, weight: .bold))
                        .foregroundColor(TTTheme.ink)
                    Text(app.dict.blindDesc)
                        .font(.system(size: 14))
                        .foregroundColor(TTTheme.muted)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 20)

                    Button {
                        Task {
                            matching = true
                            defer { matching = false }
                            if let rid = await app.openBlindRoom() { blindRoomId = rid }
                        }
                    } label: {
                        HStack(spacing: 8) {
                            if matching { ProgressView().tint(.white) }
                            Image(systemName: "shuffle")
                            Text(app.dict.blindStartBtn)
                        }
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 15)
                        .background(TTTheme.red)
                        .clipShape(Capsule())
                    }
                    .padding(.horizontal, 24)
                    .disabled(matching)
                }
                .padding(24)
                .background(TTTheme.surface)
                .overlay(RoundedRectangle(cornerRadius: 26).stroke(TTTheme.redBorder, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 26))
                .padding(.horizontal, 18)

                Spacer()
            }
            .background(TTTheme.bg.ignoresSafeArea())
            .navigationDestination(item: $blindRoomId) { rid in
                ChatRoomView(roomId: rid)
            }
        }
    }
}

struct SavedTabView: View {
    @EnvironmentObject var app: AppState
    @State private var openRoomId: String?

    var savedPeople: [TTUser] {
        app.people.filter { app.likes.contains($0.id) }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    HStack {
                        Text(app.dict.savedTitle)
                            .font(.system(size: 22, weight: .bold))
                            .foregroundColor(TTTheme.ink)
                        Spacer()
                        TopBarControls()
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    if savedPeople.isEmpty {
                        VStack(spacing: 12) {
                            Image(systemName: "heart")
                                .font(.system(size: 32))
                                .foregroundColor(TTTheme.red)
                            Text("마음에 드는 멤버에게 하트를 눌러 저장해 보세요.")
                                .font(.system(size: 14))
                                .foregroundColor(TTTheme.muted)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.top, 80)
                    } else {
                        LazyVStack(spacing: 10) {
                            ForEach(savedPeople) { p in
                                HStack(spacing: 12) {
                                    MemberAvatarView(url: p.imageURL, size: 54, online: p.online == true, ring: true)
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text("\(p.name) \(p.age)")
                                            .font(.system(size: 15, weight: .bold))
                                            .foregroundColor(TTTheme.ink)
                                        Text("\(p.region) · ✦ \(p.matchScore ?? 93)%")
                                            .font(.system(size: 12))
                                            .foregroundColor(TTTheme.muted)
                                    }
                                    Spacer()
                                    Button(app.dict.startChatBtn) {
                                        Task {
                                            if let rid = await app.openDirectRoom(targetId: p.id) { openRoomId = rid }
                                        }
                                    }
                                    .font(.system(size: 12, weight: .bold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(TTTheme.red)
                                    .foregroundColor(.white)
                                    .clipShape(Capsule())
                                }
                                .padding(12)
                                .background(TTTheme.surface)
                                .overlay(RoundedRectangle(cornerRadius: 16).stroke(TTTheme.border, lineWidth: 1))
                                .clipShape(RoundedRectangle(cornerRadius: 16))
                            }
                        }
                        .padding(.horizontal, 16)
                    }
                }
            }
            .background(TTTheme.bg.ignoresSafeArea())
            .navigationDestination(item: $openRoomId) { rid in
                ChatRoomView(roomId: rid)
            }
        }
    }
}

struct MeTabView: View {
    @EnvironmentObject var app: AppState
    @State private var showAuthSheet = false
    @State private var authModeSignup = true
    @State private var showAccountCenter = false
    @State private var showStore = false
    @State private var showAdmin = false
    @State private var showLegal = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    HStack {
                        Text(app.dict.myTitle)
                            .font(.system(size: 20, weight: .bold))
                            .foregroundColor(TTTheme.ink)
                        Spacer()
                        TopBarControls()
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    // Luxury Global Member Pass Card
                    if let me = app.me {
                        VStack(alignment: .leading, spacing: 14) {
                            HStack {
                                Text("✦ \((me.membershipTier ?? "free").uppercased()) · \(me.countryCode ?? "KR")")
                                    .font(.system(size: 10.5, weight: .heavy))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 4)
                                    .background(TTTheme.red)
                                    .clipShape(Capsule())
                                Spacer()
                                Label(
                                    me.emailVerified == true ? app.dict.verified : app.dict.unverified,
                                    systemImage: me.emailVerified == true ? "checkmark.seal.fill" : "exclamationmark.shield"
                                )
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(me.emailVerified == true ? .green : TTTheme.red)
                            }

                            HStack(spacing: 12) {
                                MemberAvatarView(url: me.imageURL, size: 58, online: true, ring: true)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(me.name)
                                        .font(.system(size: 20, weight: .bold))
                                        .foregroundColor(TTTheme.ink)
                                    Text("\(me.isFemale ? "♀" : "♂") \(me.age) · \(me.region)")
                                        .font(.system(size: 12.5))
                                        .foregroundColor(TTTheme.muted)
                                    Text("@\(me.handle) · \(me.email ?? "")")
                                        .font(.system(size: 11.5))
                                        .foregroundColor(TTTheme.muted)
                                }
                            }

                            HStack {
                                statCell("PIN", "\(me.pinBalance ?? 200)")
                                Divider().frame(height: 28)
                                statCell("TIER", (me.membershipTier ?? "free").uppercased())
                                Divider().frame(height: 28)
                                statCell("REFERRAL", me.referralCode ?? "TT-SO")
                            }
                            .padding(.top, 4)
                        }
                        .padding(16)
                        .background(TTTheme.surface)
                        .overlay(RoundedRectangle(cornerRadius: 22).stroke(TTTheme.redBorder, lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 22))
                        .shadow(color: .black.opacity(0.04), radius: 10, y: 4)
                        .padding(.horizontal, 16)
                    }

                    // Menu List
                    VStack(spacing: 0) {
                        menuRow("checkmark.shield.fill", app.dict.accountSecurity, app.me?.emailVerified == true ? "인증됨" : "OTP") {
                            showAccountCenter = true
                        }
                        Divider().padding(.leading, 46)
                        menuRow("globe", app.dict.globalSignup, "16+ Countries") {
                            authModeSignup = true
                            showAuthSheet = true
                        }
                        Divider().padding(.leading, 46)
                        menuRow("person.badge.key.fill", app.dict.globalLogin, "Email / ID") {
                            authModeSignup = false
                            showAuthSheet = true
                        }
                        Divider().padding(.leading, 46)
                        menuRow("creditcard.fill", app.dict.storeTitle, "LOUNGE+ · PIN") {
                            showStore = true
                        }
                        if app.me?.role == "admin" {
                            Divider().padding(.leading, 46)
                            menuRow("chart.bar.xaxis", app.dict.adminTitle, "ADMIN") {
                                showAdmin = true
                            }
                        }
                        Divider().padding(.leading, 46)
                        menuRow("doc.text.fill", app.dict.legalTitle, "PIPA · GDPR") {
                            showLegal = true
                        }
                    }
                    .background(TTTheme.surface)
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(TTTheme.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .padding(.horizontal, 16)

                    // Engine Info Footer
                    Text("talktalk.so Native SwiftUI · DB: \(app.health?.dbEngine ?? "supabase-postgres") · AI: \(app.health?.aiMode ?? "gemini")")
                        .font(.system(size: 11))
                        .foregroundColor(TTTheme.muted)
                        .padding(.top, 8)
                }
                .padding(.bottom, 24)
            }
            .background(TTTheme.bg.ignoresSafeArea())
            .sheet(isPresented: $showAuthSheet) {
                GlobalAuthSheet(initialSignup: authModeSignup)
            }
            .navigationDestination(isPresented: $showAccountCenter) {
                AccountSecurityNativeView()
            }
            .navigationDestination(isPresented: $showStore) {
                StoreNativeView()
            }
            .navigationDestination(isPresented: $showAdmin) {
                AdminNativeView()
            }
            .navigationDestination(isPresented: $showLegal) {
                LegalNativeView()
            }
        }
    }

    private func statCell(_ title: String, _ value: String) -> some View {
        VStack(spacing: 2) {
            Text(title).font(.system(size: 10, weight: .bold)).foregroundColor(TTTheme.muted)
            Text(value).font(.system(size: 14, weight: .heavy)).foregroundColor(TTTheme.ink)
        }
        .frame(maxWidth: .infinity)
    }

    private func menuRow(_ icon: String, _ title: String, _ badge: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.system(size: 15))
                    .foregroundColor(TTTheme.red)
                    .frame(width: 24)
                Text(title)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(TTTheme.ink)
                Spacer()
                Text(badge)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(TTTheme.muted)
                Image(systemName: "chevron.right")
                    .font(.system(size: 12))
                    .foregroundColor(TTTheme.muted.opacity(0.6))
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 14)
        }
    }
}

struct GlobalAuthSheet: View {
    @EnvironmentObject var app: AppState
    @Environment(\.dismiss) var dismiss
    let initialSignup: Bool

    @State private var isSignup: Bool = true
    @State private var gender = "female"
    @State private var countryIdx = 0
    @State private var name = ""
    @State private var email = ""
    @State private var handle = ""
    @State private var password = ""
    @State private var birthYear = "1998"
    @State private var agreed = true
    @State private var busy = false

    var body: some View {
        NavigationStack {
            Form {
                Picker("모드", selection: $isSignup) {
                    Text(app.dict.globalSignup).tag(true)
                    Text(app.dict.globalLogin).tag(false)
                }
                .pickerStyle(.segmented)

                if isSignup {
                    Section("글로벌 회원 정보") {
                        Picker("성별", selection: $gender) {
                            Text("♀ \(app.dict.femaleShort)").tag("female")
                            Text("♂ \(app.dict.maleShort)").tag("male")
                        }
                        .pickerStyle(.segmented)
                        Picker("국가", selection: $countryIdx) {
                            ForEach(ttCountries.indices, id: \.self) { i in
                                Text(ttCountries[i].label).tag(i)
                            }
                        }
                        TextField("닉네임", text: $name)
                        TextField("출생연도 (만 19세+)", text: $birthYear).keyboardType(.numberPad)
                        TextField("이메일", text: $email).keyboardType(.emailAddress).textInputAutocapitalization(.never)
                        TextField("아이디 (영문/숫자)", text: $handle).textInputAutocapitalization(.never)
                        SecureField("비밀번호 (영문+숫자 8자+)", text: $password)
                        Toggle("만 19세 이상 · 이용약관 및 개인정보 국외이전 동의", isOn: $agreed)
                            .font(.system(size: 12))
                    }
                } else {
                    Section("이메일 또는 아이디 로그인") {
                        TextField("이메일 또는 아이디", text: $handle).textInputAutocapitalization(.never)
                        SecureField("비밀번호", text: $password)
                    }
                }

                Section {
                    Button {
                        Task { await submit() }
                    } label: {
                        HStack {
                            Spacer()
                            if busy { ProgressView() }
                            Text(isSignup ? app.dict.globalSignup : app.dict.globalLogin)
                                .fontWeight(.bold)
                            Spacer()
                        }
                    }
                    .foregroundColor(TTTheme.red)
                    .disabled(busy)
                }
            }
            .navigationTitle(isSignup ? app.dict.globalSignup : app.dict.globalLogin)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("닫기") { dismiss() }
                }
            }
            .onAppear { isSignup = initialSignup }
        }
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        do {
            let session: TTSessionPayload
            if isSignup {
                let c = ttCountries[countryIdx]
                session = try await TTApiClient.shared.signup(payload: [
                    "handle": handle.trimmingCharacters(in: .whitespaces),
                    "email": email.trimmingCharacters(in: .whitespaces),
                    "password": password,
                    "name": name.isEmpty ? handle : name,
                    "gender": gender,
                    "countryCode": c.id,
                    "language": c.defaultLang,
                    "timezone": c.tz,
                    "region": c.city,
                    "birthYear": Int(birthYear) ?? 1998,
                    "termsAccepted": agreed,
                    "privacyAccepted": agreed
                ])
            } else {
                session = try await TTApiClient.shared.login(
                    identifier: handle.trimmingCharacters(in: .whitespaces),
                    password: password
                )
            }
            await app.hydrate(session)
            app.showToast(isSignup ? "✦ 글로벌 회원가입이 완료되었어요!" : "안전하게 로그인했어요.")
            dismiss()
        } catch {
            app.showToast(error.localizedDescription)
        }
    }
}

struct AccountSecurityNativeView: View {
    @EnvironmentObject var app: AppState
    @State private var sessions: [TTSessionItem] = []
    @State private var otpPreview = ""
    @State private var otpCode = ""
    @State private var curPw = ""
    @State private var newPw = ""

    var body: some View {
        List {
            Section("이메일 6자리 OTP 인증") {
                HStack {
                    Text(app.me?.email ?? "이메일 없음")
                    Spacer()
                    Text(app.me?.emailVerified == true ? "인증 완료 ✓" : "미인증")
                        .font(.caption.bold())
                        .foregroundColor(app.me?.emailVerified == true ? .green : TTTheme.red)
                }
                if app.me?.emailVerified != true {
                    Button("6자리 인증코드 발송") {
                        Task {
                            do {
                                let res = try await TTApiClient.shared.requestEmailOtp()
                                otpPreview = res.previewCode ?? ""
                                app.showToast(otpPreview.isEmpty ? "인증코드를 발송했어요." : "테스트 코드: \(otpPreview)")
                            } catch { app.showToast(error.localizedDescription) }
                        }
                    }
                    .foregroundColor(TTTheme.red)
                    if !otpPreview.isEmpty {
                        Text("스테이징 코드: \(otpPreview)").font(.caption).foregroundColor(TTTheme.red)
                    }
                    HStack {
                        TextField("6자리 코드 입력", text: $otpCode).keyboardType(.numberPad)
                        Button("확인") {
                            Task {
                                do {
                                    let res = try await TTApiClient.shared.confirmEmailOtp(code: otpCode)
                                    if let u = res.user { app.me = u }
                                    app.showToast("✦ 이메일 인증이 완료되었어요!")
                                } catch { app.showToast(error.localizedDescription) }
                            }
                        }
                        .foregroundColor(TTTheme.red)
                    }
                }
            }

            Section("활성 기기 · 세션 (\(sessions.count))") {
                ForEach(sessions) { s in
                    HStack {
                        VStack(alignment: .leading) {
                            Text(s.deviceLabel).font(.subheadline.bold())
                            Text(s.createdAt.prefix(19)).font(.caption).foregroundColor(TTTheme.muted)
                        }
                        Spacer()
                        if s.isCurrent {
                            Text("현재 기기").font(.caption2.bold()).foregroundColor(TTTheme.red)
                        }
                    }
                }
                Button("다른 기기 모두 로그아웃") {
                    Task {
                        try? await TTApiClient.shared.revokeOtherSessions()
                        sessions = (try? await TTApiClient.shared.listSessions()) ?? []
                        app.showToast("다른 기기 세션을 모두 종료했어요.")
                    }
                }
                .foregroundColor(TTTheme.red)
            }

            Section("비밀번호 변경 (scrypt)") {
                SecureField("현재 비밀번호", text: $curPw)
                SecureField("새 비밀번호 (영문+숫자 8자+)", text: $newPw)
                Button("비밀번호 변경하기") {
                    Task {
                        do {
                            try await TTApiClient.shared.changePassword(current: curPw, next: newPw)
                            curPw = ""
                            newPw = ""
                            app.showToast("비밀번호가 변경되었습니다.")
                        } catch { app.showToast(error.localizedDescription) }
                    }
                }
                .foregroundColor(TTTheme.red)
            }
        }
        .navigationTitle(app.dict.accountSecurity)
        .task {
            sessions = (try? await TTApiClient.shared.listSessions()) ?? []
        }
    }
}

struct StoreNativeView: View {
    @EnvironmentObject var app: AppState
    let plans: [(String, String, String)] = [
        ("lounge_plus_monthly", "LOUNGE+ 월간 패스 (+1,000 PIN)", "₩14,900"),
        ("vip_monthly", "VIP 에디토리얼 패스 (+3,000 PIN)", "₩29,900"),
        ("pin_1650", "1,650 PIN 충전", "₩5,500"),
        ("pin_3300", "3,300 PIN (+40%)", "₩11,000")
    ]

    var body: some View {
        List {
            Section("현재 잔액") {
                HStack {
                    Text("보유 PIN")
                    Spacer()
                    Text("\((app.me?.pinBalance ?? 200)) P").bold().foregroundColor(TTTheme.red)
                }
                HStack {
                    Text("멤버십 등급")
                    Spacer()
                    Text((app.me?.membershipTier ?? "free").uppercased()).bold()
                }
            }
            Section("글로벌 멤버십 · PIN (샌드박스 즉시 반영)") {
                ForEach(plans, id: \.0) { code, title, price in
                    Button {
                        Task {
                            do {
                                let res = try await TTApiClient.shared.checkout(planCode: code)
                                if let u = res.user { app.me = u }
                                app.showToast("✦ \(title) 결제가 DB에 반영되었어요!")
                            } catch { app.showToast(error.localizedDescription) }
                        }
                    } label: {
                        HStack {
                            Text(title).foregroundColor(TTTheme.ink)
                            Spacer()
                            Text(price).bold().foregroundColor(TTTheme.red)
                        }
                    }
                }
            }
        }
        .navigationTitle(app.dict.storeTitle)
    }
}

struct AdminNativeView: View {
    @EnvironmentObject var app: AppState
    @State private var counts: TTAdminCounts?

    var body: some View {
        List {
            if let c = counts {
                Section("실시간 운영 KPI (Supabase)") {
                    row("실회원 / 전체", "\(c.realUsers) / \(c.totalUsers)")
                    row("이메일 인증 회원", "\(c.verifiedUsers)명")
                    row("대화방 / 누적 메시지", "\(c.totalRooms) / \(c.totalMessages)건")
                    row("AI Trust Shield 탐지", "\(c.flaggedMessages)건")
                    row("접수 신고 / 결제 주문", "\(c.totalReports) / \(c.totalOrders)건")
                }
            } else {
                ProgressView("실시간 운영 지표 불러오는 중...")
            }
        }
        .navigationTitle(app.dict.adminTitle)
        .task {
            counts = try? await TTApiClient.shared.adminOverview().counts
        }
    }

    private func row(_ k: String, _ v: String) -> some View {
        HStack {
            Text(k)
            Spacer()
            Text(v).bold().foregroundColor(TTTheme.red)
        }
    }
}

struct LegalNativeView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text("PIPA · GDPR · APPI · VN DECREE 13")
                    .font(.caption.bold())
                    .foregroundColor(TTTheme.red)
                Text("talktalk.so 글로벌 이용약관 및 개인정보처리방침")
                    .font(.title3.bold())
                Text("• 만 19세 이상 성인 전용 글로벌 AI 채팅 서비스입니다.\n• 비밀번호는 scrypt + 16B 솔트로 해싱되며, 업로드 사진의 EXIF 위치·기기 메타데이터는 자동 제거됩니다.\n• 실시간 다국어 번역 시 개인정보를 마스킹한 최소 텍스트만 Google Gemini API로 전송되며, 모든 데이터는 Supabase 서울 리전(ap-northeast-2) RLS 보안 DB에 보관됩니다.\n• 언제든지 계정 보안 센터에서 이메일 인증, 세션 종료, 휴면 전환, 즉시 회원 탈퇴(비식별 파기)를 실행할 수 있습니다.")
                    .font(.subheadline)
                    .foregroundColor(TTTheme.muted)
            }
            .padding(18)
        }
        .background(TTTheme.bg.ignoresSafeArea())
        .navigationTitle("이용약관 · 개인정보")
    }
}
