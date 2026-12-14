package so.talktalk.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Handler;
import android.os.Looper;
import android.util.LruCache;
import android.widget.ImageView;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class ImageLoader {
    private static final LruCache<String, Bitmap> CACHE = new LruCache<String, Bitmap>(24 * 1024 * 1024) {
        @Override
        protected int sizeOf(String key, Bitmap value) {
            return value.getByteCount();
        }
    };
    private static final ExecutorService POOL = Executors.newFixedThreadPool(6);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static void load(ImageView view, String urlStr, boolean circle, float radiusPx) {
        if (urlStr == null || urlStr.isEmpty()) return;
        final String key = urlStr + (circle ? "#circle" : "#r" + (int) radiusPx);
        view.setTag(key);
        Bitmap cached = CACHE.get(key);
        if (cached != null) {
            view.setImageBitmap(cached);
            return;
        }
        POOL.execute(() -> {
            try {
                HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setUseCaches(true);
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(10000);
                try (InputStream is = conn.getInputStream()) {
                    BitmapFactory.Options opts = new BitmapFactory.Options();
                    opts.inSampleSize = circle ? 2 : 1;
                    opts.inPreferredConfig = Bitmap.Config.RGB_565;
                    Bitmap raw = BitmapFactory.decodeStream(is, null, opts);
                    if (raw == null) return;
                    Bitmap styled = circle ? toCircle(raw) : (radiusPx > 0 ? toRounded(raw, radiusPx) : raw);
                    CACHE.put(key, styled);
                    MAIN.post(() -> {
                        if (key.equals(view.getTag())) {
                            view.setImageBitmap(styled);
                        }
                    });
                }
            } catch (Exception ignored) {
            }
        });
    }

    private static Bitmap toCircle(Bitmap src) {
        int size = Math.min(src.getWidth(), src.getHeight());
        int x = (src.getWidth() - size) / 2;
        int y = Math.max(0, (src.getHeight() - size) / 5);
        Bitmap sq = Bitmap.createBitmap(src, x, y, size, size);
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(sq, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        float r = size / 2f;
        c.drawCircle(r, r, r, p);
        return out;
    }

    private static Bitmap toRounded(Bitmap src, float radius) {
        int w = src.getWidth();
        int h = src.getHeight();
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, w, h), radius, radius, p);
        return out;
    }
}
