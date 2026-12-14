package so.talktalk.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.text.style.ForegroundColorSpan;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private ApiClient api;
    private final ExecutorService io = Executors.newFixedThreadPool(4);
    private final Handler ui = new Handler(Looper.getMainLooper());

    // Canonical app state
    private JSONObject me = null;
    private JSONObject health = null;
    private final List<JSONObject> people = new ArrayList<>();
    private final List<JSONObject> rooms = new ArrayList<>();
    private final Set<String> likes = new HashSet<>();
    private String language = "한국어";
    private int currentTab = 0; // 0=Chats, 1=Discover, 2=Blind, 3=Saved, 4=MY
    private String searchQuery = "";
    private boolean unreadOnly = false;

    // Active room / profile stack
    private String activeRoomId = null;
    private JSONObject activeRoomObj = null;
    private final List<JSONObject> activeMessages = new ArrayList<>();
    private String wingmanTone = "soft";
    private String wingmanText = "";
    private JSONObject activeTrustAlert = null;
    private JSONObject activeProfile = null;

    // Root views
    private FrameLayout rootFrame;
    private FrameLayout contentSlot;
    private LinearLayout bottomNav;
    private View splashView;

    private final Runnable pollTask = new Runnable() {
        @Override
        public void run() {
            if (activeRoomId != null) {
                loadRoomMessages(activeRoomId, true);
            } else if (currentTab == 0) {
                refreshCollections(true);
            }
            ui.postDelayed(this, 4000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        System.setProperty("java.net.preferIPv4Stack", "true");
        System.setProperty("http.keepAlive", "true");
        System.setProperty("http.maxConnections", "8");
        try {
            if (android.net.http.HttpResponseCache.getInstalled() == null) {
                android.net.http.HttpResponseCache.install(
                        new java.io.File(getCacheDir(), "ttso_http_cache"),
                        32L * 1024 * 1024
                );
            }
        } catch (Exception ignored) {}
        api = new ApiClient(this);
        language = api.getSavedLang();

        rootFrame = new FrameLayout(this);
        rootFrame.setBackgroundColor(I18n.COLOR_BG);
        rootFrame.setFitsSystemWindows(true);

        LinearLayout shell = new LinearLayout(this);
        shell.setOrientation(LinearLayout.VERTICAL);

        contentSlot = new FrameLayout(this);
        LinearLayout.LayoutParams contentLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        );
        shell.addView(contentSlot, contentLp);

        bottomNav = new LinearLayout(this);
        bottomNav.setOrientation(LinearLayout.HORIZONTAL);
        bottomNav.setGravity(Gravity.CENTER_VERTICAL);
        bottomNav.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_BORDER, dp(1), dp(26)));
        bottomNav.setElevation(dp(8));
        bottomNav.setPadding(dp(8), dp(6), dp(8), dp(6));
        LinearLayout.LayoutParams navLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(62)
        );
        navLp.setMargins(dp(14), dp(4), dp(14), dp(10));
        shell.addView(bottomNav, navLp);

        rootFrame.addView(shell, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ));

        splashView = buildSplash();
        rootFrame.addView(splashView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ));

        setContentView(rootFrame);
        bootstrap();
    }

    @Override
    protected void onResume() {
        super.onResume();
        ui.removeCallbacks(pollTask);
        ui.postDelayed(pollTask, 4500);
    }

    @Override
    protected void onPause() {
        super.onPause();
        ui.removeCallbacks(pollTask);
    }

    @Override
    public void onBackPressed() {
        if (activeRoomId != null) {
            activeRoomId = null;
            activeRoomObj = null;
            activeMessages.clear();
            activeTrustAlert = null;
            renderCurrentScreen();
            refreshCollections(true);
            return;
        }
        if (activeProfile != null) {
            activeProfile = null;
            renderCurrentScreen();
            return;
        }
        super.onBackPressed();
    }

    // =========================================================================
    // Networking & State Hydration
    // =========================================================================

    private void bootstrap() {
        // 1. Instant warm-cache launch (0ms splash on returning opens!)
        boolean hadWarmCache = false;
        String cachedJson = api.loadSnapshot();
        if (cachedJson != null && !cachedJson.isEmpty()) {
            try {
                JSONObject snap = new JSONObject(cachedJson);
                hydrateInMemory(snap);
                if (!people.isEmpty() || !rooms.isEmpty()) {
                    hadWarmCache = true;
                    renderCurrentScreen();
                    hideSplash();
                }
            } catch (Exception ignored) {}
        }
        final boolean warm = hadWarmCache;

        // 2. Single-roundtrip live sync from /api/bootstrap or /api/auth/demo?includeBootstrap=true
        io.execute(() -> {
            try {
                JSONObject session;
                if (!api.getToken().isEmpty()) {
                    try {
                        session = api.bootstrap();
                    } catch (Exception e) {
                        session = api.demoLogin("male");
                    }
                } else {
                    session = api.demoLogin("male");
                }
                applySessionSync(session);
                ui.post(() -> {
                    if (activeRoomId == null && activeProfile == null) {
                        renderCurrentScreen();
                    }
                    hideSplash();
                });
            } catch (Exception e) {
                ui.post(() -> {
                    hideSplash();
                    if (!warm) {
                        toast("연결 오류: " + e.getMessage());
                        renderCurrentScreen();
                    }
                });
            }
        });
    }

    private void hydrateInMemory(JSONObject session) {
        me = session.optJSONObject("user");
        if (session.has("health")) health = session.optJSONObject("health");
        language = api.getSavedLang();

        likes.clear();
        JSONArray lk = session.optJSONArray("likes");
        if (lk != null) {
            for (int i = 0; i < lk.length(); i++) likes.add(lk.optString(i));
        }
        JSONArray pa = session.optJSONArray("people");
        if (pa != null) {
            people.clear();
            for (int i = 0; i < pa.length(); i++) {
                JSONObject item = pa.optJSONObject(i);
                if (item != null) people.add(item);
            }
        }
        JSONArray ra = session.optJSONArray("rooms");
        if (ra != null) {
            rooms.clear();
            for (int i = 0; i < ra.length(); i++) {
                JSONObject item = ra.optJSONObject(i);
                if (item != null) rooms.add(item);
            }
        }
    }

    private void applySessionSync(JSONObject session) throws Exception {
        JSONObject sObj = session.optJSONObject("settings");
        String saved = api.getSavedLang();
        if (sObj != null && !saved.equals(sObj.optString("language"))) {
            io.execute(() -> {
                try {
                    JSONObject patch = new JSONObject();
                    patch.put("language", saved);
                    patch.put("translate", true);
                    api.updateSettings(patch);
                } catch (Exception ignored) {}
            });
        }

        if (session.has("people") && session.has("rooms")) {
            hydrateInMemory(session);
            api.saveSnapshot(session.toString());
            return;
        }

        // Fallback for /auth/login or /auth/signup: fetch discovery & rooms in PARALLEL
        hydrateInMemory(session);
        java.util.concurrent.Future<JSONObject> fDisc = io.submit(api::getDiscovery);
        java.util.concurrent.Future<JSONObject> fRms = io.submit(api::listRooms);
        JSONObject disc = fDisc.get();
        JSONObject rms = fRms.get();

        people.clear();
        JSONArray pa = disc.optJSONArray("people");
        if (pa != null) for (int i = 0; i < pa.length(); i++) people.add(pa.getJSONObject(i));

        rooms.clear();
        JSONArray ra = rms.optJSONArray("rooms");
        if (ra != null) for (int i = 0; i < ra.length(); i++) rooms.add(ra.getJSONObject(i));

        try {
            session.put("people", pa != null ? pa : new JSONArray());
            session.put("rooms", ra != null ? ra : new JSONArray());
            api.saveSnapshot(session.toString());
        } catch (Exception ignored) {}
    }

    private void refreshCollections(boolean silent) {
        io.execute(() -> {
            try {
                java.util.concurrent.Future<JSONObject> fDisc = io.submit(api::getDiscovery);
                java.util.concurrent.Future<JSONObject> fRms = io.submit(api::listRooms);
                JSONObject disc = fDisc.get();
                JSONObject rms = fRms.get();
                List<JSONObject> nextPeople = new ArrayList<>();
                JSONArray pa = disc.optJSONArray("people");
                if (pa != null) for (int i = 0; i < pa.length(); i++) nextPeople.add(pa.getJSONObject(i));

                List<JSONObject> nextRooms = new ArrayList<>();
                JSONArray ra = rms.optJSONArray("rooms");
                if (ra != null) for (int i = 0; i < ra.length(); i++) nextRooms.add(ra.getJSONObject(i));

                ui.post(() -> {
                    people.clear();
                    people.addAll(nextPeople);
                    rooms.clear();
                    rooms.addAll(nextRooms);
                    if (activeRoomId == null && activeProfile == null) {
                        renderCurrentScreen();
                    }
                });
            } catch (Exception e) {
                if (!silent) ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void switchPerspective() {
        boolean currentlyFemale = me != null && "female".equals(me.optString("gender"));
        String target = currentlyFemale ? "male" : "female";
        toast("시각 전환 중...");
        io.execute(() -> {
            try {
                JSONObject session = api.demoLogin(target);
                applySessionSync(session);
                ui.post(() -> {
                    toast("female".equals(target) ? "♀ 여성 시각(서아)으로 전환했어요" : "♂ 남성 시각(민준)으로 전환했어요");
                    if (activeRoomId != null && "r-mutual-demo".equals(activeRoomId)) {
                        loadRoomMessages("r-mutual-demo", false);
                    } else {
                        activeRoomId = null;
                        activeProfile = null;
                        renderCurrentScreen();
                    }
                });
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void showLanguagePicker() {
        String[] items = new String[I18n.LANG_LABELS.length];
        for (int i = 0; i < items.length; i++) {
            items[i] = I18n.LANG_SHORTS[i] + "  ·  " + I18n.LANG_LABELS[i];
        }
        new AlertDialog.Builder(this)
                .setTitle("언어 및 실시간 AI 자동번역")
                .setItems(items, (d, which) -> {
                    String chosen = I18n.LANG_LABELS[which];
                    language = chosen;
                    api.saveLang(chosen);
                    renderCurrentScreen();
                    io.execute(() -> {
                        try {
                            JSONObject patch = new JSONObject();
                            patch.put("language", chosen);
                            patch.put("translate", true);
                            api.updateSettings(patch);
                            ui.post(() -> {
                                toast("✦ " + chosen + " · AI 자동번역 활성화");
                                if (activeRoomId != null) loadRoomMessages(activeRoomId, false);
                                else refreshCollections(true);
                            });
                        } catch (Exception e) {
                            ui.post(() -> toast(e.getMessage()));
                        }
                    });
                })
                .show();
    }

    // =========================================================================
    // Main Screen Router & Bottom Navigation
    // =========================================================================

    private void renderCurrentScreen() {
        I18n t = I18n.of(language);
        contentSlot.removeAllViews();

        if (activeRoomId != null) {
            bottomNav.setVisibility(View.GONE);
            contentSlot.addView(buildChatRoomScreen(t));
            return;
        }
        if (activeProfile != null) {
            bottomNav.setVisibility(View.GONE);
            contentSlot.addView(buildProfileDetailScreen(t, activeProfile));
            return;
        }

        bottomNav.setVisibility(View.VISIBLE);
        renderBottomNav(t);

        View screen;
        switch (currentTab) {
            case 1: screen = buildDiscoverScreen(t); break;
            case 2: screen = buildBlindScreen(t); break;
            case 3: screen = buildSavedScreen(t); break;
            case 4: screen = buildMeScreen(t); break;
            default: screen = buildInboxScreen(t); break;
        }
        contentSlot.addView(screen);
    }

    private void renderBottomNav(I18n t) {
        bottomNav.removeAllViews();
        String[] labels = {t.navChats, t.navDiscover, t.navBlind, t.navSaved, t.navMy};
        String[] icons = {"💬", "✦", "⇄", "♡", "◎"};
        for (int i = 0; i < 5; i++) {
            final int idx = i;
            boolean active = (currentTab == i);
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER);
            item.setPadding(dp(4), dp(4), dp(4), dp(4));
            if (active) {
                item.setBackground(roundedBox(I18n.COLOR_RED_SOFT, 0, 0, dp(20)));
            }
            TextView ic = new TextView(this);
            ic.setText(icons[i]);
            ic.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            ic.setTextColor(active ? I18n.COLOR_RED : I18n.COLOR_MUTED);
            ic.setGravity(Gravity.CENTER);

            TextView lb = new TextView(this);
            lb.setText(labels[i]);
            lb.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
            lb.setTypeface(null, active ? Typeface.BOLD : Typeface.NORMAL);
            lb.setTextColor(active ? I18n.COLOR_RED : I18n.COLOR_MUTED);
            lb.setGravity(Gravity.CENTER);

            item.addView(ic);
            item.addView(lb);
            item.setOnClickListener(v -> {
                currentTab = idx;
                renderCurrentScreen();
            });
            bottomNav.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        }
    }

    // =========================================================================
    // Shared Native Header Bar (Wordmark + Male/Female Pill + 5-Lang Switcher)
    // =========================================================================

    private LinearLayout buildTopBar(String subtitle) {
        I18n t = I18n.of(language);
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), dp(12), dp(16), dp(10));
        bar.setBackgroundColor(I18n.COLOR_SURFACE);

        TextView brand = new TextView(this);
        SpannableStringBuilder ssb = new SpannableStringBuilder("talktalk.so");
        ssb.setSpan(new ForegroundColorSpan(I18n.COLOR_INK), 0, 8, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        ssb.setSpan(new ForegroundColorSpan(I18n.COLOR_RED), 8, 11, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        brand.setText(ssb);
        brand.setTypeface(Typeface.SERIF, Typeface.BOLD_ITALIC);
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        bar.addView(brand);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView sub = new TextView(this);
            sub.setText("  " + subtitle);
            sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            sub.setTypeface(null, Typeface.BOLD);
            sub.setTextColor(I18n.COLOR_MUTED);
            bar.addView(sub);
        }

        View spacer = new View(this);
        bar.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));

        boolean isFemale = me != null && "female".equals(me.optString("gender"));
        TextView personaBtn = pillButton(
                isFemale ? "♀ " + t.femaleShort : "♂ " + t.maleShort,
                isFemale ? I18n.COLOR_RED_SOFT : I18n.COLOR_SURFACE,
                isFemale ? I18n.COLOR_RED : I18n.COLOR_INK,
                isFemale ? I18n.COLOR_RED_BORDER : I18n.COLOR_BORDER
        );
        personaBtn.setOnClickListener(v -> switchPerspective());
        bar.addView(personaBtn);

        View gap = new View(this);
        bar.addView(gap, new LinearLayout.LayoutParams(dp(6), 1));

        TextView langBtn = pillButton(
                "🌐 " + I18n.langShort(language) + " ▾",
                I18n.COLOR_SURFACE,
                I18n.COLOR_INK,
                I18n.COLOR_BORDER
        );
        langBtn.setOnClickListener(v -> showLanguagePicker());
        bar.addView(langBtn);

        return bar;
    }

    // =========================================================================
    // TAB 0: Chat App Main (Inbox + Online Global Members + Mutual Room)
    // =========================================================================

    private View buildInboxScreen(I18n t) {
        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        col.addView(buildTopBar(t.chatsTitle));

        if (me != null && "female".equals(me.optString("gender"))) {
            TextView safety = new TextView(this);
            safety.setText("🛡 " + t.femaleSafety);
            safety.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            safety.setTextColor(I18n.COLOR_RED);
            safety.setTypeface(null, Typeface.BOLD);
            safety.setPadding(dp(12), dp(9), dp(12), dp(9));
            safety.setBackground(roundedBox(I18n.COLOR_RED_SOFT, I18n.COLOR_RED_BORDER, dp(1), dp(12)));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            lp.setMargins(dp(16), dp(8), dp(16), dp(2));
            col.addView(safety, lp);
        }

        // Search box
        EditText searchInput = new EditText(this);
        searchInput.setHint("🔍  " + t.searchHint);
        searchInput.setText(searchQuery);
        searchInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        searchInput.setTextColor(I18n.COLOR_INK);
        searchInput.setHintTextColor(I18n.COLOR_MUTED);
        searchInput.setSingleLine(true);
        searchInput.setPadding(dp(14), dp(10), dp(14), dp(10));
        searchInput.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_BORDER, dp(1), dp(14)));
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        sLp.setMargins(dp(16), dp(10), dp(16), dp(8));
        col.addView(searchInput, sLp);

        // Quick Pills Row
        LinearLayout pillRow = new LinearLayout(this);
        pillRow.setOrientation(LinearLayout.HORIZONTAL);
        pillRow.setGravity(Gravity.CENTER_VERTICAL);
        pillRow.setPadding(dp(16), dp(2), dp(16), dp(8));

        TextView aiPill = pillButton("✦ AI · " + I18n.langShort(language), I18n.COLOR_RED_SOFT, I18n.COLOR_RED, I18n.COLOR_RED_BORDER);
        aiPill.setOnClickListener(v -> showLanguagePicker());
        pillRow.addView(aiPill);

        View gap = new View(this);
        pillRow.addView(gap, new LinearLayout.LayoutParams(dp(6), 1));

        TextView unreadBtn = pillButton(
                unreadOnly ? "☑ 안읽음" : "☐ 안읽음",
                unreadOnly ? I18n.COLOR_INK : I18n.COLOR_SURFACE,
                unreadOnly ? Color.WHITE : I18n.COLOR_INK,
                I18n.COLOR_BORDER
        );
        unreadBtn.setOnClickListener(v -> {
            unreadOnly = !unreadOnly;
            renderCurrentScreen();
        });
        pillRow.addView(unreadBtn);

        pillRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView blindChip = pillButton("⇄ " + t.blindBtn, I18n.COLOR_INK, Color.WHITE, 0);
        blindChip.setOnClickListener(v -> openBlindRoomAndEnter());
        pillRow.addView(blindChip);
        col.addView(pillRow);

        // Quick Online Global Members Strip
        if (!people.isEmpty()) {
            TextView qHead = new TextView(this);
            qHead.setText(t.quickGlobalTitle);
            qHead.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            qHead.setTypeface(null, Typeface.BOLD);
            qHead.setTextColor(I18n.COLOR_MUTED);
            qHead.setPadding(dp(16), dp(4), dp(16), dp(8));
            col.addView(qHead);

            HorizontalScrollView hsv = new HorizontalScrollView(this);
            hsv.setHorizontalScrollBarEnabled(false);
            LinearLayout strip = new LinearLayout(this);
            strip.setOrientation(LinearLayout.HORIZONTAL);
            strip.setPadding(dp(16), 0, dp(16), dp(10));

            List<JSONObject> sorted = new ArrayList<>(people);
            sorted.sort((a, b) -> Boolean.compare(b.optBoolean("isGlobal"), a.optBoolean("isGlobal")));

            for (int i = 0; i < Math.min(7, sorted.size()); i++) {
                JSONObject p = sorted.get(i);
                LinearLayout chip = new LinearLayout(this);
                chip.setOrientation(LinearLayout.VERTICAL);
                chip.setGravity(Gravity.CENTER_HORIZONTAL);
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(dp(66), ViewGroup.LayoutParams.WRAP_CONTENT);
                cLp.rightMargin = dp(8);

                FrameLayout avWrap = new FrameLayout(this);
                avWrap.setPadding(dp(2), dp(2), dp(2), dp(2));
                avWrap.setBackground(roundedBox(I18n.COLOR_RED, 0, 0, dp(30)));
                ImageView av = new ImageView(this);
                av.setScaleType(ImageView.ScaleType.CENTER_CROP);
                ImageLoader.load(av, memberImageUrl(p), true, 0);
                avWrap.addView(av, new FrameLayout.LayoutParams(dp(52), dp(52)));

                if (p.optBoolean("isGlobal")) {
                    TextView langBadge = new TextView(this);
                    langBadge.setText(p.optString("nativeLang", "en").toUpperCase());
                    langBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 8.5f);
                    langBadge.setTypeface(null, Typeface.BOLD);
                    langBadge.setTextColor(Color.WHITE);
                    langBadge.setPadding(dp(5), dp(1), dp(5), dp(1));
                    langBadge.setBackground(roundedBox(I18n.COLOR_INK, Color.WHITE, dp(1), dp(8)));
                    FrameLayout.LayoutParams bLp = new FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                            Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                    );
                    avWrap.addView(langBadge, bLp);
                }

                TextView nm = new TextView(this);
                nm.setText(p.optString("name"));
                nm.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
                nm.setTypeface(null, Typeface.BOLD);
                nm.setTextColor(I18n.COLOR_INK);
                nm.setSingleLine(true);
                nm.setEllipsize(TextUtils.TruncateAt.END);
                nm.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams nmLp = new LinearLayout.LayoutParams(dp(64), ViewGroup.LayoutParams.WRAP_CONTENT);
                nmLp.topMargin = dp(5);

                chip.addView(avWrap, new LinearLayout.LayoutParams(dp(56), dp(56)));
                chip.addView(nm, nmLp);
                chip.setOnClickListener(v -> openDirectRoomAndEnter(p.optString("id")));
                strip.addView(chip, cLp);
            }
            hsv.addView(strip);
            col.addView(hsv);
        }

        // Conversation List Container
        LinearLayout listWrap = new LinearLayout(this);
        listWrap.setOrientation(LinearLayout.VERTICAL);
        listWrap.setPadding(dp(16), dp(4), dp(16), dp(16));
        populateConversationRows(listWrap, t);
        col.addView(listWrap);

        searchInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                searchQuery = s.toString();
                populateConversationRows(listWrap, t);
            }
            @Override public void afterTextChanged(Editable s) {}
        });

        sv.addView(col);
        return sv;
    }

    private void populateConversationRows(LinearLayout listWrap, I18n t) {
        listWrap.removeAllViews();
        int count = 0;
        for (JSONObject r : rooms) {
            if ("blind".equals(r.optString("type"))) continue;
            if (unreadOnly && !r.optBoolean("unread")) continue;
            JSONObject partner = r.optJSONObject("partner");
            JSONObject lastMsg = r.optJSONObject("lastMessage");
            String name = partner != null ? partner.optString("name", "익명의 상대") : "익명의 상대";
            String region = partner != null ? partner.optString("region", "") : "";
            String preview = lastMsg != null ? lastMsg.optString("text", "첫 인사를 건네보세요.") : "첫 인사를 건네보세요.";
            if (!searchQuery.isEmpty() && !(name + " " + region + " " + preview).toLowerCase().contains(searchQuery.toLowerCase())) {
                continue;
            }
            count++;
            boolean pinned = r.optBoolean("pinned");
            boolean isMutual = "r-mutual-demo".equals(r.optString("id"));

            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(13), dp(12), dp(13), dp(12));
            row.setBackground(roundedBox(
                    pinned ? I18n.COLOR_RED_SOFT : I18n.COLOR_SURFACE,
                    pinned ? I18n.COLOR_RED_BORDER : I18n.COLOR_BORDER,
                    dp(1), dp(18)
            ));
            LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            rLp.bottomMargin = dp(10);

            ImageView av = new ImageView(this);
            av.setScaleType(ImageView.ScaleType.CENTER_CROP);
            ImageLoader.load(av, memberImageUrl(partner), true, 0);
            LinearLayout.LayoutParams avLp = new LinearLayout.LayoutParams(dp(52), dp(52));
            avLp.rightMargin = dp(12);
            row.addView(av, avLp);

            LinearLayout body = new LinearLayout(this);
            body.setOrientation(LinearLayout.VERTICAL);

            LinearLayout titleRow = new LinearLayout(this);
            titleRow.setOrientation(LinearLayout.HORIZONTAL);
            titleRow.setGravity(Gravity.CENTER_VERTICAL);
            TextView tvName = new TextView(this);
            tvName.setText(name);
            tvName.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
            tvName.setTypeface(null, Typeface.BOLD);
            tvName.setTextColor(I18n.COLOR_INK);
            titleRow.addView(tvName);

            if (isMutual) {
                TextView tag = new TextView(this);
                tag.setText(t.mutualTag);
                tag.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
                tag.setTypeface(null, Typeface.BOLD);
                tag.setTextColor(Color.WHITE);
                tag.setPadding(dp(7), dp(2), dp(7), dp(2));
                tag.setBackground(roundedBox(I18n.COLOR_RED, 0, 0, dp(10)));
                LinearLayout.LayoutParams tLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
                );
                tLp.leftMargin = dp(6);
                titleRow.addView(tag, tLp);
            }
            body.addView(titleRow);

            TextView tvMeta = new TextView(this);
            tvMeta.setText((partner != null ? partner.optInt("age", 27) + "세 · " : "") + region);
            tvMeta.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            tvMeta.setTextColor(I18n.COLOR_MUTED);
            body.addView(tvMeta);

            TextView tvPrev = new TextView(this);
            tvPrev.setText(preview);
            tvPrev.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            tvPrev.setTextColor(I18n.COLOR_INK);
            tvPrev.setSingleLine(true);
            tvPrev.setEllipsize(TextUtils.TruncateAt.END);
            body.addView(tvPrev);

            row.addView(body, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            LinearLayout rightCol = new LinearLayout(this);
            rightCol.setOrientation(LinearLayout.VERTICAL);
            rightCol.setGravity(Gravity.END);
            TextView tvTime = new TextView(this);
            tvTime.setText(lastMsg != null ? lastMsg.optString("time", "지금") : "지금");
            tvTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            tvTime.setTextColor(I18n.COLOR_MUTED);
            tvTime.setSingleLine(true);
            rightCol.addView(tvTime);

            if (r.optBoolean("unread")) {
                TextView badge = new TextView(this);
                badge.setText(String.valueOf(Math.max(1, r.optInt("unreadCount", 1))));
                badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
                badge.setTypeface(null, Typeface.BOLD);
                badge.setTextColor(Color.WHITE);
                badge.setGravity(Gravity.CENTER);
                badge.setBackground(roundedBox(I18n.COLOR_RED, 0, 0, dp(10)));
                LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(dp(20), dp(20));
                bLp.topMargin = dp(6);
                rightCol.addView(badge, bLp);
            }
            LinearLayout.LayoutParams rcLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            rcLp.leftMargin = dp(8);
            row.addView(rightCol, rcLp);

            final String rid = r.optString("id");
            row.setOnClickListener(v -> enterRoom(rid));
            listWrap.addView(row, rLp);
        }

        if (count == 0) {
            TextView empty = new TextView(this);
            empty.setText("아직 시작한 대화가 없어요.");
            empty.setTextColor(I18n.COLOR_MUTED);
            empty.setGravity(Gravity.CENTER);
            empty.setPadding(0, dp(48), 0, dp(48));
            listWrap.addView(empty);
        }
    }

    // =========================================================================
    // Native Real-Time Chat Room (Gemini Translation + Wingman + Trust Shield)
    // =========================================================================

    private void enterRoom(String roomId) {
        activeRoomId = roomId;
        activeMessages.clear();
        activeTrustAlert = null;
        wingmanText = "";
        renderCurrentScreen();
        loadRoomMessages(roomId, false);
        loadWingman(roomId);
    }

    private void loadRoomMessages(String roomId, boolean silent) {
        io.execute(() -> {
            try {
                JSONObject res = api.getRoomMessages(roomId);
                JSONObject rm = res.optJSONObject("room");
                JSONArray msgs = res.optJSONArray("messages");
                List<JSONObject> parsed = new ArrayList<>();
                JSONObject latestRisk = null;
                if (msgs != null) {
                    for (int i = 0; i < msgs.length(); i++) {
                        JSONObject m = msgs.getJSONObject(i);
                        parsed.add(m);
                        if (!m.isNull("risk")) latestRisk = m.optJSONObject("risk");
                    }
                }
                final JSONObject finalRisk = latestRisk;
                ui.post(() -> {
                    if (!roomId.equals(activeRoomId)) return;
                    boolean changed = !silent
                            || parsed.size() != activeMessages.size()
                            || (!parsed.isEmpty() && !parsed.get(parsed.size() - 1).optString("id")
                            .equals(activeMessages.isEmpty() ? "" : activeMessages.get(activeMessages.size() - 1).optString("id")));
                    activeRoomObj = rm;
                    if (changed) {
                        activeMessages.clear();
                        activeMessages.addAll(parsed);
                        if (finalRisk != null) activeTrustAlert = finalRisk;
                        renderCurrentScreen();
                    }
                });
            } catch (Exception e) {
                if (!silent) ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void loadWingman(String roomId) {
        io.execute(() -> {
            try {
                JSONObject res = api.getWingman(roomId, wingmanTone);
                String text = res.optString("text", "");
                ui.post(() -> {
                    if (!roomId.equals(activeRoomId)) return;
                    wingmanText = text;
                    renderCurrentScreen();
                });
            } catch (Exception ignored) {}
        });
    }

    private void sendChatMessage(String text) {
        String trimmed = text == null ? "" : text.trim();
        if (trimmed.isEmpty() || activeRoomId == null) return;
        final String rid = activeRoomId;
        io.execute(() -> {
            try {
                JSONObject res = api.sendMessage(rid, trimmed);
                JSONObject msg = res.optJSONObject("message");
                JSONObject alert = res.optJSONObject("trustAlert");
                ui.post(() -> {
                    if (!rid.equals(activeRoomId)) return;
                    if (msg != null) activeMessages.add(msg);
                    if (alert != null) activeTrustAlert = alert;
                    renderCurrentScreen();
                    loadWingman(rid);
                });
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private View buildChatRoomScreen(I18n t) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(I18n.COLOR_BG);

        // Chat Header
        LinearLayout hdr = new LinearLayout(this);
        hdr.setOrientation(LinearLayout.HORIZONTAL);
        hdr.setGravity(Gravity.CENTER_VERTICAL);
        hdr.setPadding(dp(12), dp(10), dp(12), dp(10));
        hdr.setBackgroundColor(I18n.COLOR_SURFACE);

        TextView backBtn = pillButton("←", I18n.COLOR_MUTED_BG, I18n.COLOR_INK, 0);
        backBtn.setOnClickListener(v -> onBackPressed());
        hdr.addView(backBtn);

        JSONObject partner = activeRoomObj != null ? activeRoomObj.optJSONObject("partner") : null;
        TextView title = new TextView(this);
        title.setText("  " + (partner != null ? partner.optString("name", "대화방") : "대화방"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        title.setTypeface(null, Typeface.BOLD);
        title.setTextColor(I18n.COLOR_INK);
        hdr.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        boolean isFemale = me != null && "female".equals(me.optString("gender"));
        TextView pBtn = pillButton(isFemale ? "♀ " + t.femaleShort : "♂ " + t.maleShort, I18n.COLOR_RED_SOFT, I18n.COLOR_RED, I18n.COLOR_RED_BORDER);
        pBtn.setOnClickListener(v -> switchPerspective());
        hdr.addView(pBtn);

        View g = new View(this);
        hdr.addView(g, new LinearLayout.LayoutParams(dp(6), 1));

        TextView lBtn = pillButton("🌐 " + I18n.langShort(language), I18n.COLOR_SURFACE, I18n.COLOR_INK, I18n.COLOR_BORDER);
        lBtn.setOnClickListener(v -> showLanguagePicker());
        hdr.addView(lBtn);
        root.addView(hdr);

        // Translation Context Strip
        JSONObject ctx = activeRoomObj != null ? activeRoomObj.optJSONObject("translationContext") : null;
        if (ctx != null) {
            TextView strip = new TextView(this);
            strip.setText("✦ AI 자동번역 · " + ctx.optString("viewerLabel") + " ↔ " + ctx.optString("partnerLabel")
                    + "  (" + (health != null ? health.optString("aiMode", "gemini").toUpperCase() : "GEMINI") + ")");
            strip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            strip.setTypeface(null, Typeface.BOLD);
            strip.setTextColor(I18n.COLOR_RED);
            strip.setPadding(dp(16), dp(7), dp(16), dp(7));
            strip.setBackgroundColor(I18n.COLOR_RED_SOFT);
            root.addView(strip);
        }

        // Blind Chat Progress Banner
        JSONObject blind = activeRoomObj != null ? activeRoomObj.optJSONObject("blind") : null;
        if (blind != null) {
            TextView bBanner = new TextView(this);
            int clarity = blind.optInt("clarity", 0);
            bBanner.setText("👁 SERVER BLUR-TO-CLEAR · 선명도 " + clarity + "% (" + blind.optInt("progress") + "/" + blind.optInt("threshold", 4) + ")");
            bBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            bBanner.setTypeface(null, Typeface.BOLD);
            bBanner.setTextColor(I18n.COLOR_INK);
            bBanner.setPadding(dp(16), dp(8), dp(16), dp(8));
            bBanner.setBackgroundColor(I18n.COLOR_SURFACE);
            root.addView(bBanner);
        }

        // Trust Shield Alert
        if (activeTrustAlert != null) {
            TextView warn = new TextView(this);
            warn.setText("⚠ AI Trust Shield · '" + activeTrustAlert.optString("keyword")
                    + "' 위험 패턴(" + activeTrustAlert.optString("category") + ") 감지 — 금전·인증번호 요청에 주의하세요.");
            warn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            warn.setTextColor(Color.WHITE);
            warn.setTypeface(null, Typeface.BOLD);
            warn.setPadding(dp(14), dp(9), dp(14), dp(9));
            warn.setBackgroundColor(I18n.COLOR_RED);
            root.addView(warn);
        }

        // Messages ScrollView
        ScrollView msgScroll = new ScrollView(this);
        LinearLayout msgCol = new LinearLayout(this);
        msgCol.setOrientation(LinearLayout.VERTICAL);
        msgCol.setPadding(dp(14), dp(12), dp(14), dp(12));

        for (JSONObject m : activeMessages) {
            boolean mine = m.optBoolean("mine");
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.VERTICAL);
            row.setGravity(mine ? Gravity.END : Gravity.START);
            LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            rLp.bottomMargin = dp(10);

            TextView bubble = new TextView(this);
            bubble.setText(m.optString("text"));
            bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f);
            bubble.setTextColor(mine ? Color.WHITE : I18n.COLOR_INK);
            bubble.setPadding(dp(13), dp(9), dp(13), dp(9));
            bubble.setMaxWidth(dp(280));
            bubble.setBackground(roundedBox(
                    mine ? I18n.COLOR_RED : I18n.COLOR_SURFACE,
                    mine ? 0 : I18n.COLOR_BORDER,
                    dp(1), dp(16)
            ));
            row.addView(bubble);

            JSONObject tr = m.optJSONObject("translation");
            if (tr != null && !tr.optString("translated").isEmpty()) {
                TextView trView = new TextView(this);
                trView.setText("[" + tr.optString("pair", "AI") + "] " + tr.optString("translated"));
                trView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
                trView.setTextColor(I18n.COLOR_MUTED);
                trView.setPadding(dp(10), dp(6), dp(10), dp(6));
                trView.setMaxWidth(dp(280));
                trView.setBackground(roundedBox(I18n.COLOR_MUTED_BG, 0, 0, dp(12)));
                LinearLayout.LayoutParams trLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
                );
                trLp.topMargin = dp(4);
                row.addView(trView, trLp);
            }

            TextView time = new TextView(this);
            time.setText(m.optString("time", ""));
            time.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
            time.setTextColor(I18n.COLOR_MUTED);
            row.addView(time);

            msgCol.addView(row, rLp);
        }
        msgScroll.addView(msgCol);
        msgScroll.post(() -> msgScroll.fullScroll(View.FOCUS_DOWN));
        root.addView(msgScroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Composer input (declared before Wingman so Apply button can fill it)
        EditText composerInput = new EditText(this);
        composerInput.setHint(t.chatHint);
        composerInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        composerInput.setTextColor(I18n.COLOR_INK);
        composerInput.setHintTextColor(I18n.COLOR_MUTED);
        composerInput.setPadding(dp(14), dp(9), dp(14), dp(9));
        composerInput.setBackground(roundedBox(I18n.COLOR_MUTED_BG, 0, 0, dp(20)));

        // AI Wingman Coach Bar
        LinearLayout wing = new LinearLayout(this);
        wing.setOrientation(LinearLayout.VERTICAL);
        wing.setPadding(dp(14), dp(9), dp(14), dp(9));
        wing.setBackgroundColor(I18n.COLOR_SURFACE);

        LinearLayout toneRow = new LinearLayout(this);
        toneRow.setOrientation(LinearLayout.HORIZONTAL);
        toneRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView wTitle = new TextView(this);
        wTitle.setText("✦ " + t.wingmanTitle);
        wTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        wTitle.setTypeface(null, Typeface.BOLD);
        wTitle.setTextColor(I18n.COLOR_RED);
        toneRow.addView(wTitle, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        String[][] tones = {{"soft", t.softTone}, {"witty", t.wittyTone}, {"date", t.dateTone}};
        for (String[] pair : tones) {
            boolean sel = pair[0].equals(wingmanTone);
            TextView tb = pillButton(pair[1], sel ? I18n.COLOR_RED : I18n.COLOR_MUTED_BG, sel ? Color.WHITE : I18n.COLOR_INK, 0);
            tb.setOnClickListener(v -> {
                wingmanTone = pair[0];
                loadWingman(activeRoomId);
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            lp.leftMargin = dp(4);
            toneRow.addView(tb, lp);
        }
        wing.addView(toneRow);

        LinearLayout sugRow = new LinearLayout(this);
        sugRow.setOrientation(LinearLayout.HORIZONTAL);
        sugRow.setGravity(Gravity.CENTER_VERTICAL);
        sugRow.setPadding(0, dp(6), 0, 0);

        TextView wText = new TextView(this);
        wText.setText(wingmanText.isEmpty() ? "AI 코치가 맥락을 분석 중..." : wingmanText);
        wText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        wText.setTextColor(I18n.COLOR_INK);
        wText.setMaxLines(2);
        sugRow.addView(wText, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView useBtn = pillButton(t.applyBtn, I18n.COLOR_MUTED_BG, I18n.COLOR_INK, 0);
        useBtn.setOnClickListener(v -> {
            if (!wingmanText.isEmpty()) composerInput.setText(wingmanText);
        });
        LinearLayout.LayoutParams uLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        uLp.leftMargin = dp(6);
        sugRow.addView(useBtn, uLp);

        TextView sendNowBtn = pillButton(t.sendBtn, I18n.COLOR_RED, Color.WHITE, 0);
        sendNowBtn.setOnClickListener(v -> {
            if (!wingmanText.isEmpty()) sendChatMessage(wingmanText);
        });
        LinearLayout.LayoutParams snLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        snLp.leftMargin = dp(5);
        sugRow.addView(sendNowBtn, snLp);

        wing.addView(sugRow);
        root.addView(wing);

        // Composer Bar
        LinearLayout comp = new LinearLayout(this);
        comp.setOrientation(LinearLayout.HORIZONTAL);
        comp.setGravity(Gravity.CENTER_VERTICAL);
        comp.setPadding(dp(12), dp(8), dp(12), dp(10));
        comp.setBackgroundColor(I18n.COLOR_SURFACE);
        comp.addView(composerInput, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView sendBtn = pillButton("↑ " + t.sendBtn, I18n.COLOR_RED, Color.WHITE, 0);
        sendBtn.setOnClickListener(v -> {
            String txt = composerInput.getText().toString();
            composerInput.setText("");
            sendChatMessage(txt);
        });
        LinearLayout.LayoutParams sbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sbLp.leftMargin = dp(8);
        comp.addView(sendBtn, sbLp);
        root.addView(comp);

        return root;
    }

    // =========================================================================
    // TAB 1: Discover & Profile Detail
    // =========================================================================

    private View buildDiscoverScreen(I18n t) {
        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(buildTopBar(t.discoverTitle));

        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(16), dp(10), dp(16), dp(16));

        for (JSONObject p : people) {
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.HORIZONTAL);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setPadding(dp(12), dp(12), dp(12), dp(12));
            card.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_BORDER, dp(1), dp(18)));
            LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            cLp.bottomMargin = dp(10);

            ImageView img = new ImageView(this);
            img.setScaleType(ImageView.ScaleType.CENTER_CROP);
            ImageLoader.load(img, memberImageUrl(p), false, dp(14));
            LinearLayout.LayoutParams iLp = new LinearLayout.LayoutParams(dp(74), dp(92));
            iLp.rightMargin = dp(12);
            card.addView(img, iLp);

            LinearLayout info = new LinearLayout(this);
            info.setOrientation(LinearLayout.VERTICAL);

            TextView badge = new TextView(this);
            badge.setText("✦ AI 궁합 " + p.optInt("matchScore", 94) + "%" + (p.optBoolean("isGlobal") ? " · GLOBAL AI" : ""));
            badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
            badge.setTypeface(null, Typeface.BOLD);
            badge.setTextColor(I18n.COLOR_RED);
            info.addView(badge);

            TextView name = new TextView(this);
            name.setText(p.optString("name") + "  " + p.optInt("age", 27));
            name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            name.setTypeface(null, Typeface.BOLD);
            name.setTextColor(I18n.COLOR_INK);
            info.addView(name);

            TextView loc = new TextView(this);
            loc.setText(p.optString("region") + " · " + p.optString("purpose", "데이트"));
            loc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            loc.setTextColor(I18n.COLOR_MUTED);
            info.addView(loc);

            TextView bio = new TextView(this);
            bio.setText(p.optString("matchReason", p.optString("bio")));
            bio.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            bio.setTextColor(I18n.COLOR_INK);
            bio.setMaxLines(2);
            bio.setEllipsize(TextUtils.TruncateAt.END);
            info.addView(bio);

            LinearLayout btns = new LinearLayout(this);
            btns.setOrientation(LinearLayout.HORIZONTAL);
            btns.setPadding(0, dp(8), 0, 0);

            TextView chatBtn = pillButton(t.startChatBtn, I18n.COLOR_RED, Color.WHITE, 0);
            chatBtn.setOnClickListener(v -> openDirectRoomAndEnter(p.optString("id")));
            btns.addView(chatBtn);

            boolean liked = likes.contains(p.optString("id"));
            TextView likeBtn = pillButton(liked ? "♥ 저장됨" : "♡ 관심", I18n.COLOR_RED_SOFT, I18n.COLOR_RED, I18n.COLOR_RED_BORDER);
            likeBtn.setOnClickListener(v -> toggleLike(p.optString("id")));
            LinearLayout.LayoutParams lkLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lkLp.leftMargin = dp(6);
            btns.addView(likeBtn, lkLp);

            info.addView(btns);
            card.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            card.setOnClickListener(v -> {
                activeProfile = p;
                renderCurrentScreen();
            });
            body.addView(card, cLp);
        }

        col.addView(body);
        sv.addView(col);
        return sv;
    }

    private View buildProfileDetailScreen(I18n t, JSONObject p) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);

        LinearLayout hdr = new LinearLayout(this);
        hdr.setOrientation(LinearLayout.HORIZONTAL);
        hdr.setGravity(Gravity.CENTER_VERTICAL);
        hdr.setPadding(dp(12), dp(10), dp(12), dp(10));
        hdr.setBackgroundColor(I18n.COLOR_SURFACE);
        TextView back = pillButton("←", I18n.COLOR_MUTED_BG, I18n.COLOR_INK, 0);
        back.setOnClickListener(v -> onBackPressed());
        hdr.addView(back);
        TextView ttl = new TextView(this);
        ttl.setText("  " + p.optString("name") + " · " + p.optInt("age", 27));
        ttl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        ttl.setTypeface(null, Typeface.BOLD);
        ttl.setTextColor(I18n.COLOR_INK);
        hdr.addView(ttl);
        root.addView(hdr);

        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(16), dp(12), dp(16), dp(24));

        ImageView hero = new ImageView(this);
        hero.setScaleType(ImageView.ScaleType.CENTER_CROP);
        ImageLoader.load(hero, memberImageUrl(p), false, dp(20));
        col.addView(hero, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(360)));

        LinearLayout aiCard = new LinearLayout(this);
        aiCard.setOrientation(LinearLayout.VERTICAL);
        aiCard.setPadding(dp(16), dp(14), dp(16), dp(14));
        aiCard.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_RED_BORDER, dp(1), dp(18)));
        LinearLayout.LayoutParams aLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        aLp.topMargin = dp(12);
        TextView aHead = new TextView(this);
        aHead.setText("✦ AI COMPATIBILITY BRIEF · " + p.optInt("matchScore", 94) + "%");
        aHead.setTextColor(I18n.COLOR_RED);
        aHead.setTypeface(null, Typeface.BOLD);
        aHead.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        aiCard.addView(aHead);

        TextView aBody = new TextView(this);
        aBody.setText(p.optString("matchReason", p.optString("bio")));
        aBody.setTextColor(I18n.COLOR_INK);
        aBody.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        aBody.setPadding(0, dp(6), 0, 0);
        aiCard.addView(aBody);
        col.addView(aiCard, aLp);

        Button startBtn = new Button(this);
        startBtn.setText("💬  " + t.startChatBtn);
        startBtn.setTextColor(Color.WHITE);
        startBtn.setTypeface(null, Typeface.BOLD);
        startBtn.setBackground(roundedBox(I18n.COLOR_RED, 0, 0, dp(24)));
        startBtn.setOnClickListener(v -> {
            activeProfile = null;
            openDirectRoomAndEnter(p.optString("id"));
        });
        LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50));
        bLp.topMargin = dp(16);
        col.addView(startBtn, bLp);

        sv.addView(col);
        root.addView(sv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        return root;
    }

    // =========================================================================
    // TAB 2: AI Blind Chat
    // =========================================================================

    private View buildBlindScreen(I18n t) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.addView(buildTopBar(t.blindTitle));

        LinearLayout center = new LinearLayout(this);
        center.setOrientation(LinearLayout.VERTICAL);
        center.setGravity(Gravity.CENTER);
        center.setPadding(dp(24), dp(28), dp(24), dp(28));
        center.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_RED_BORDER, dp(1), dp(24)));

        TextView eyebrow = new TextView(this);
        eyebrow.setText("SERVER BLUR-TO-CLEAR");
        eyebrow.setTextColor(I18n.COLOR_RED);
        eyebrow.setTypeface(null, Typeface.BOLD);
        eyebrow.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        eyebrow.setGravity(Gravity.CENTER);
        center.addView(eyebrow);

        TextView ttl = new TextView(this);
        ttl.setText(t.blindTitle);
        ttl.setTextColor(I18n.COLOR_INK);
        ttl.setTypeface(null, Typeface.BOLD);
        ttl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        ttl.setGravity(Gravity.CENTER);
        ttl.setPadding(0, dp(8), 0, dp(8));
        center.addView(ttl);

        TextView desc = new TextView(this);
        desc.setText(t.blindDesc);
        desc.setTextColor(I18n.COLOR_MUTED);
        desc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        desc.setGravity(Gravity.CENTER);
        center.addView(desc);

        Button start = new Button(this);
        start.setText("⇄  " + t.blindStart);
        start.setTextColor(Color.WHITE);
        start.setTypeface(null, Typeface.BOLD);
        start.setBackground(roundedBox(I18n.COLOR_RED, 0, 0, dp(24)));
        start.setOnClickListener(v -> openBlindRoomAndEnter());
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        sLp.topMargin = dp(20);
        center.addView(start, sLp);

        LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cLp.setMargins(dp(18), dp(48), dp(18), dp(18));
        root.addView(center, cLp);
        return root;
    }

    // =========================================================================
    // TAB 3: Saved Likes
    // =========================================================================

    private View buildSavedScreen(I18n t) {
        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(buildTopBar(t.savedTitle));

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(12), dp(16), dp(16));
        int shown = 0;
        for (JSONObject p : people) {
            if (!likes.contains(p.optString("id"))) continue;
            shown++;
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(12), dp(12), dp(12), dp(12));
            row.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_BORDER, dp(1), dp(16)));
            LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rLp.bottomMargin = dp(10);

            ImageView av = new ImageView(this);
            ImageLoader.load(av, memberImageUrl(p), true, 0);
            LinearLayout.LayoutParams avLp = new LinearLayout.LayoutParams(dp(48), dp(48));
            avLp.rightMargin = dp(12);
            row.addView(av, avLp);

            TextView info = new TextView(this);
            info.setText(p.optString("name") + " " + p.optInt("age", 27) + "\n" + p.optString("region"));
            info.setTextColor(I18n.COLOR_INK);
            info.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
            row.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            TextView btn = pillButton(t.startChatBtn, I18n.COLOR_RED, Color.WHITE, 0);
            btn.setOnClickListener(v -> openDirectRoomAndEnter(p.optString("id")));
            row.addView(btn);
            list.addView(row, rLp);
        }
        if (shown == 0) {
            TextView empty = new TextView(this);
            empty.setText("관심 멤버에게 ♡를 눌러 저장해 보세요.");
            empty.setTextColor(I18n.COLOR_MUTED);
            empty.setGravity(Gravity.CENTER);
            empty.setPadding(0, dp(48), 0, dp(48));
            list.addView(empty);
        }
        col.addView(list);
        sv.addView(col);
        return sv;
    }

    // =========================================================================
    // TAB 4: MY — Global Member Pass, Signup/Login, OTP, Store, Admin, Legal
    // =========================================================================

    private View buildMeScreen(I18n t) {
        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(buildTopBar(t.myTitle));

        LinearLayout wrap = new LinearLayout(this);
        wrap.setOrientation(LinearLayout.VERTICAL);
        wrap.setPadding(dp(16), dp(12), dp(16), dp(24));

        if (me != null) {
            LinearLayout pass = new LinearLayout(this);
            pass.setOrientation(LinearLayout.VERTICAL);
            pass.setPadding(dp(16), dp(16), dp(16), dp(16));
            pass.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_RED_BORDER, dp(1), dp(20)));

            boolean verified = me.optBoolean("emailVerified");
            TextView tier = new TextView(this);
            tier.setText("✦ " + me.optString("membershipTier", "free").toUpperCase()
                    + " · " + me.optString("countryCode", "KR")
                    + "  |  " + (verified ? "✓ 인증됨" : "미인증"));
            tier.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            tier.setTypeface(null, Typeface.BOLD);
            tier.setTextColor(I18n.COLOR_RED);
            pass.addView(tier);

            TextView nm = new TextView(this);
            String sym = "female".equals(me.optString("gender")) ? "♀" : "♂";
            nm.setText(me.optString("name") + "  (@" + me.optString("handle") + ")");
            nm.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
            nm.setTypeface(null, Typeface.BOLD);
            nm.setTextColor(I18n.COLOR_INK);
            nm.setPadding(0, dp(6), 0, dp(2));
            pass.addView(nm);

            TextView meta = new TextView(this);
            meta.setText(sym + " " + me.optInt("age", 28) + " · " + me.optString("region")
                    + "\nPIN: " + me.optInt("pinBalance", 200) + "P  ·  초대코드: " + me.optString("referralCode", "TT-SO"));
            meta.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
            meta.setTextColor(I18n.COLOR_MUTED);
            pass.addView(meta);

            wrap.addView(pass);
        }

        addActionCard(wrap, "🌐  " + t.globalSignup, "16개국 · 5개 국어 글로벌 회원 가입", v -> showSignupDialog());
        addActionCard(wrap, "🔑  " + t.globalLogin, "이메일 또는 아이디 로그인", v -> showLoginDialog());
        addActionCard(wrap, "✉  " + t.otpVerify, "6자리 이메일 인증 코드 발급 및 검증", v -> showOtpDialog());
        addActionCard(wrap, "💳  " + t.storeTitle, "LOUNGE+ 패스 · PIN 충전 (DB 실시간 반영)", v -> showStoreDialog());
        if (me != null && "admin".equals(me.optString("role"))) {
            addActionCard(wrap, "📊  " + t.adminTitle, "실시간 Supabase KPI · 모더레이션", v -> showAdminDialog());
        }
        addActionCard(wrap, "📄  " + t.legalTitle, "PIPA · GDPR · APPI · 만 19세 성인 보호", v -> showLegalDialog());

        TextView foot = new TextView(this);
        foot.setText("talktalk.so 100% Native Android · DB: "
                + (health != null ? health.optString("dbEngine", "supabase-postgres") : "supabase-postgres")
                + " · AI: " + (health != null ? health.optString("aiMode", "gemini") : "gemini"));
        foot.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        foot.setTextColor(I18n.COLOR_MUTED);
        foot.setGravity(Gravity.CENTER);
        foot.setPadding(0, dp(16), 0, 0);
        wrap.addView(foot);

        col.addView(wrap);
        sv.addView(col);
        return sv;
    }

    private void addActionCard(LinearLayout parent, String title, String sub, View.OnClickListener fn) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(13), dp(14), dp(13));
        card.setBackground(roundedBox(I18n.COLOR_SURFACE, I18n.COLOR_BORDER, dp(1), dp(16)));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);

        TextView tv1 = new TextView(this);
        tv1.setText(title);
        tv1.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        tv1.setTypeface(null, Typeface.BOLD);
        tv1.setTextColor(I18n.COLOR_INK);
        card.addView(tv1);

        TextView tv2 = new TextView(this);
        tv2.setText(sub);
        tv2.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        tv2.setTextColor(I18n.COLOR_MUTED);
        card.addView(tv2);

        card.setOnClickListener(fn);
        parent.addView(card, lp);
    }

    // =========================================================================
    // Native Dialog Flows (Signup, Login, OTP, Store, Admin, Legal)
    // =========================================================================

    private void showSignupDialog() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(12), dp(20), dp(4));

        EditText etName = formInput("닉네임 (예: Mina)");
        EditText etEmail = formInput("이메일 (name@example.com)");
        etEmail.setInputType(InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText etHandle = formInput("아이디 (영문/숫자 3~24자)");
        EditText etPass = formInput("비밀번호 (영문+숫자 8자 이상)");
        etPass.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        EditText etYear = formInput("출생연도 (예: 1998)");
        etYear.setText("1998");
        etYear.setInputType(InputType.TYPE_CLASS_NUMBER);

        box.addView(etName);
        box.addView(etEmail);
        box.addView(etHandle);
        box.addView(etPass);
        box.addView(etYear);

        new AlertDialog.Builder(this)
                .setTitle("글로벌 회원가입 (만 19세+)")
                .setView(box)
                .setPositiveButton("가입 완료", (d, w) -> io.execute(() -> {
                    try {
                        JSONObject payload = new JSONObject();
                        payload.put("name", etName.getText().toString().trim());
                        payload.put("email", etEmail.getText().toString().trim());
                        payload.put("handle", etHandle.getText().toString().trim());
                        payload.put("password", etPass.getText().toString());
                        payload.put("birthYear", Integer.parseInt(etYear.getText().toString().trim()));
                        payload.put("gender", "female");
                        payload.put("countryCode", "KR");
                        payload.put("language", language);
                        payload.put("termsAccepted", true);
                        payload.put("privacyAccepted", true);
                        JSONObject session = api.signup(payload);
                        applySessionSync(session);
                        ui.post(() -> {
                            toast("✦ 글로벌 회원가입 완료!");
                            currentTab = 0;
                            renderCurrentScreen();
                        });
                    } catch (Exception e) {
                        ui.post(() -> toast(e.getMessage()));
                    }
                }))
                .setNegativeButton("취소", null)
                .show();
    }

    private void showLoginDialog() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(12), dp(20), dp(4));

        EditText etId = formInput("이메일 또는 아이디 (예: talktalk_her)");
        EditText etPass = formInput("비밀번호 (체험: demo1234!)");
        etPass.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        box.addView(etId);
        box.addView(etPass);

        new AlertDialog.Builder(this)
                .setTitle("글로벌 로그인")
                .setView(box)
                .setPositiveButton("로그인", (d, w) -> io.execute(() -> {
                    try {
                        JSONObject session = api.login(etId.getText().toString().trim(), etPass.getText().toString());
                        applySessionSync(session);
                        ui.post(() -> {
                            toast("안전하게 로그인했어요.");
                            currentTab = 0;
                            renderCurrentScreen();
                        });
                    } catch (Exception e) {
                        ui.post(() -> toast(e.getMessage()));
                    }
                }))
                .setNegativeButton("취소", null)
                .show();
    }

    private void showOtpDialog() {
        io.execute(() -> {
            try {
                JSONObject res = api.requestEmailOtp();
                String preview = res.optString("previewCode", "");
                ui.post(() -> {
                    EditText etCode = formInput("6자리 인증 코드 입력");
                    etCode.setInputType(InputType.TYPE_CLASS_NUMBER);
                    if (!preview.isEmpty()) etCode.setText(preview);
                    new AlertDialog.Builder(this)
                            .setTitle("이메일 6자리 OTP 인증")
                            .setMessage(preview.isEmpty() ? "이메일로 발송된 6자리 코드를 입력해주세요." : "스테이징 인증 코드: " + preview)
                            .setView(etCode)
                            .setPositiveButton("인증 확인", (d, w) -> io.execute(() -> {
                                try {
                                    JSONObject conf = api.confirmEmailOtp(etCode.getText().toString().trim());
                                    if (conf.has("user")) me = conf.getJSONObject("user");
                                    ui.post(() -> {
                                        toast("✦ 이메일 인증 완료!");
                                        renderCurrentScreen();
                                    });
                                } catch (Exception e) {
                                    ui.post(() -> toast(e.getMessage()));
                                }
                            }))
                            .setNegativeButton("닫기", null)
                            .show();
                });
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void showStoreDialog() {
        String[] labels = {
                "LOUNGE+ 월간 패스 (+1,000 PIN) · ₩14,900",
                "VIP 에디토리얼 패스 (+3,000 PIN) · ₩29,900",
                "1,650 PIN 충전 · ₩5,500",
                "3,300 PIN 충전 (+40%) · ₩11,000"
        };
        String[] codes = {"lounge_plus_monthly", "vip_monthly", "pin_1650", "pin_3300"};
        new AlertDialog.Builder(this)
                .setTitle("멤버십 · PIN 스토어 (샌드박스)")
                .setItems(labels, (d, idx) -> io.execute(() -> {
                    try {
                        JSONObject res = api.checkout(codes[idx]);
                        if (res.has("user")) me = res.getJSONObject("user");
                        ui.post(() -> {
                            toast("✦ 결제가 완료되어 DB에 즉시 반영되었어요!");
                            renderCurrentScreen();
                        });
                    } catch (Exception e) {
                        ui.post(() -> toast(e.getMessage()));
                    }
                }))
                .setNegativeButton("닫기", null)
                .show();
    }

    private void showAdminDialog() {
        io.execute(() -> {
            try {
                JSONObject res = api.adminOverview();
                JSONObject c = res.getJSONObject("counts");
                String msg = "실회원 / 전체: " + c.optInt("realUsers") + " / " + c.optInt("totalUsers")
                        + "\n이메일 인증: " + c.optInt("verifiedUsers") + "명"
                        + "\n채팅방 / 누적 메시지: " + c.optInt("totalRooms") + " / " + c.optInt("totalMessages") + "건"
                        + "\nAI Trust Shield 위험탐지: " + c.optInt("flaggedMessages") + "건"
                        + "\n접수 신고 / 결제 주문: " + c.optInt("totalReports") + " / " + c.optInt("totalOrders") + "건";
                ui.post(() -> new AlertDialog.Builder(this)
                        .setTitle("운영자 실시간 KPI (Supabase)")
                        .setMessage(msg)
                        .setPositiveButton("확인", null)
                        .show());
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void showLegalDialog() {
        new AlertDialog.Builder(this)
                .setTitle("이용약관 · 개인정보처리방침 (PIPA · GDPR)")
                .setMessage("• 만 19세 이상 성인 전용 글로벌 AI 채팅 서비스입니다.\n• 비밀번호는 scrypt + 16B 솔트로 해싱되며, 업로드 사진의 EXIF 메타데이터는 자동 제거됩니다.\n• 실시간 다국어 번역 시 PII 마스킹 후 Google Gemini API로 처리되며, 모든 데이터는 Supabase 서울 리전(ap-northeast-2) RLS DB에 보관됩니다.")
                .setPositiveButton("확인", null)
                .show();
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private void openDirectRoomAndEnter(String targetId) {
        io.execute(() -> {
            try {
                JSONObject res = api.openDirectRoom(targetId);
                String rid = res.getString("roomId");
                ui.post(() -> enterRoom(rid));
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void openBlindRoomAndEnter() {
        io.execute(() -> {
            try {
                JSONObject res = api.openBlindRoom();
                String rid = res.getString("roomId");
                ui.post(() -> enterRoom(rid));
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private void toggleLike(String targetId) {
        io.execute(() -> {
            try {
                JSONObject res = api.toggleLike(targetId);
                likes.clear();
                JSONArray arr = res.optJSONArray("likes");
                if (arr != null) for (int i = 0; i < arr.length(); i++) likes.add(arr.optString(i));
                boolean liked = res.optBoolean("liked");
                ui.post(() -> {
                    toast(liked ? "관심회원에 저장했어요 ✦" : "관심회원에서 해제했어요");
                    renderCurrentScreen();
                });
            } catch (Exception e) {
                ui.post(() -> toast(e.getMessage()));
            }
        });
    }

    private String memberImageUrl(JSONObject obj) {
        if (obj == null) return ApiClient.ORIGIN + "/media/profile-1.jpg";
        String av = obj.optString("avatarUrl", "");
        if (av.startsWith("http")) return av;
        int idx = obj.optInt("image", 0);
        if (idx <= 0) idx = "female".equals(obj.optString("gender")) ? 5 : 11;
        return ApiClient.ORIGIN + "/media/profile-" + idx + ".jpg";
    }

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{I18n.COLOR_RED, I18n.COLOR_RED_DEEP}
        ));
        TextView mark = new TextView(this);
        mark.setText("tt.");
        mark.setTextColor(I18n.COLOR_BG);
        mark.setTextSize(TypedValue.COMPLEX_UNIT_SP, 68);
        mark.setTypeface(Typeface.SERIF);
        mark.setGravity(Gravity.CENTER);
        box.addView(mark);

        TextView sub = new TextView(this);
        sub.setText("TALKTALK.SO · NATIVE ANDROID");
        sub.setTextColor(Color.parseColor("#CCFFFFFF"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        sub.setLetterSpacing(0.22f);
        sub.setGravity(Gravity.CENTER);
        box.addView(sub);

        ProgressBar pb = new ProgressBar(this);
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(dp(28), dp(28));
        pbLp.topMargin = dp(18);
        box.addView(pb, pbLp);
        return box;
    }

    private void hideSplash() {
        if (splashView != null && splashView.getVisibility() == View.VISIBLE) {
            splashView.animate().alpha(0f).setDuration(300)
                    .withEndAction(() -> splashView.setVisibility(View.GONE)).start();
        }
    }

    private TextView pillButton(String text, int bg, int fg, int strokeColor) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        tv.setTypeface(null, Typeface.BOLD);
        tv.setTextColor(fg);
        tv.setPadding(dp(10), dp(6), dp(10), dp(6));
        tv.setBackground(roundedBox(bg, strokeColor, strokeColor == 0 ? 0 : dp(1), dp(18)));
        return tv;
    }

    private EditText formInput(String hint) {
        EditText et = new EditText(this);
        et.setHint(hint);
        et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        return et;
    }

    private GradientDrawable roundedBox(int fill, int stroke, int strokeW, float radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(radius);
        if (strokeW > 0) d.setStroke(strokeW, stroke);
        return d;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }
}
