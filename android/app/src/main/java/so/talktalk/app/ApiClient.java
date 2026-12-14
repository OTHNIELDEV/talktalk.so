package so.talktalk.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

public final class ApiClient {
    public static final String ORIGIN = "https://talktalk-yen.vercel.app";
    private static final String BASE = ORIGIN + "/api";
    private static final String PREFS = "ttso_native_prefs";
    private static final String KEY_TOKEN = "bearer_token";
    private static final String KEY_LANG = "preferred_lang";

    private final SharedPreferences prefs;

    public ApiClient(Context ctx) {
        this.prefs = ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public String getToken() {
        return prefs.getString(KEY_TOKEN, "");
    }

    public void saveToken(String token) {
        prefs.edit().putString(KEY_TOKEN, token == null ? "" : token).apply();
    }

    public String getSavedLang() {
        return prefs.getString(KEY_LANG, "한국어");
    }

    public void saveLang(String lang) {
        prefs.edit().putString(KEY_LANG, lang).apply();
    }

    public JSONObject request(String path, String method, JSONObject body) throws Exception {
        URL url = new URL(BASE + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(20000);
        conn.setRequestMethod(method);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("Origin", ORIGIN);
        String token = getToken();
        if (token != null && !token.isEmpty()) {
            conn.setRequestProperty("Authorization", "Bearer " + token);
        }
        if (body != null) {
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            conn.setDoOutput(true);
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }
        }
        int code = conn.getResponseCode();
        InputStream stream = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (stream != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
        }
        conn.disconnect();
        JSONObject json = sb.length() > 0 ? new JSONObject(sb.toString()) : new JSONObject();
        if (code < 200 || code >= 300) {
            throw new Exception(json.optString("error", "요청 실패 (" + code + ")"));
        }
        return json;
    }

    public void saveSnapshot(String json) {
        prefs.edit().putString("bootstrap_snapshot_v1", json).apply();
    }

    public String loadSnapshot() {
        return prefs.getString("bootstrap_snapshot_v1", "");
    }

    public JSONObject health() throws Exception {
        return request("/health", "GET", null);
    }

    public JSONObject me() throws Exception {
        return request("/auth/me", "GET", null);
    }

    public JSONObject bootstrap() throws Exception {
        return request("/bootstrap", "GET", null);
    }

    public JSONObject demoLogin(String persona) throws Exception {
        JSONObject body = new JSONObject();
        body.put("persona", persona);
        body.put("tabScoped", true);
        body.put("includeBootstrap", true);
        JSONObject res = request("/auth/demo", "POST", body);
        if (res.has("token")) saveToken(res.optString("token"));
        return res;
    }

    public JSONObject login(String identifier, String password) throws Exception {
        JSONObject body = new JSONObject();
        body.put("identifier", identifier);
        body.put("password", password);
        JSONObject res = request("/auth/login", "POST", body);
        if (res.has("token")) saveToken(res.optString("token"));
        return res;
    }

    public JSONObject signup(JSONObject payload) throws Exception {
        JSONObject res = request("/auth/signup", "POST", payload);
        if (res.has("token")) saveToken(res.optString("token"));
        return res;
    }

    public JSONObject getDiscovery() throws Exception {
        return request("/discovery", "GET", null);
    }

    public JSONObject listRooms() throws Exception {
        return request("/rooms", "GET", null);
    }

    public JSONObject openDirectRoom(String targetId) throws Exception {
        JSONObject body = new JSONObject();
        body.put("targetId", targetId);
        return request("/rooms/direct", "POST", body);
    }

    public JSONObject openBlindRoom() throws Exception {
        return request("/blind/match", "POST", new JSONObject());
    }

    public JSONObject getRoomMessages(String roomId) throws Exception {
        return request("/rooms/" + URLEncoder.encode(roomId, "UTF-8") + "/messages", "GET", null);
    }

    public JSONObject sendMessage(String roomId, String text) throws Exception {
        JSONObject body = new JSONObject();
        body.put("text", text);
        return request("/rooms/" + URLEncoder.encode(roomId, "UTF-8") + "/messages", "POST", body);
    }

    public JSONObject getWingman(String roomId, String tone) throws Exception {
        JSONObject body = new JSONObject();
        body.put("roomId", roomId);
        body.put("tone", tone);
        return request("/ai/wingman", "POST", body);
    }

    public JSONObject updateSettings(JSONObject patch) throws Exception {
        return request("/settings", "PATCH", patch);
    }

    public JSONObject toggleLike(String targetId) throws Exception {
        return request("/likes/" + URLEncoder.encode(targetId, "UTF-8"), "POST", new JSONObject());
    }

    public JSONObject requestEmailOtp() throws Exception {
        return request("/auth/verify-email/request", "POST", new JSONObject());
    }

    public JSONObject confirmEmailOtp(String code) throws Exception {
        JSONObject body = new JSONObject();
        body.put("code", code);
        return request("/auth/verify-email/confirm", "POST", body);
    }

    public JSONObject checkout(String planCode) throws Exception {
        JSONObject body = new JSONObject();
        body.put("planCode", planCode);
        return request("/billing/checkout", "POST", body);
    }

    public JSONObject adminOverview() throws Exception {
        return request("/admin/overview", "GET", null);
    }
}
