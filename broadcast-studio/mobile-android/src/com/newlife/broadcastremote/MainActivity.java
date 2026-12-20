package com.newlife.broadcastremote;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * New Life Broadcast Studio — All-in-One Android App
 * Clean, zero-overlap docked mode switcher:
 *   1. Remote  (/remote) — Thumb-friendly wireless controller for church TV/projector/livestream
 *   2. Deck    (/deck)   — Hardware-style tactile Stream Deck pad grid
 *   3. Camera  (Native)  — Watermark-free wireless phone camera paired via QR
 */
public class MainActivity extends Activity {
    public static final String PREFS_NAME = "nl_studio_remote";
    public static final String KEY_SERVER_URL = "server_url";
    public static final String KEY_STUDIO_HOST = "studio_host";
    public static final String KEY_LAST_MODE = "last_mode";
    public static final String DEFAULT_HOST = "192.168.1.55:3000";

    private WebView webView;
    private LinearLayout errorOverlay;
    private TextView errorDetails;
    private TextView ipBadge;
    private TextView tabRemote;
    private TextView tabDeck;
    private TextView tabCamera;

    private String studioHost = DEFAULT_HOST;
    private String currentMode = "remote"; // "remote" or "deck"

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Window w = getWindow();
            w.setStatusBarColor(Color.parseColor("#111114"));
            w.setNavigationBarColor(Color.parseColor("#0E0E10"));
        }

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        studioHost = prefs.getString(KEY_STUDIO_HOST, DEFAULT_HOST);
        currentMode = prefs.getString(KEY_LAST_MODE, "remote");

        String extraMode = getIntent() != null ? getIntent().getStringExtra("mode") : null;
        if ("deck".equals(extraMode) || "remote".equals(extraMode)) {
            currentMode = extraMode;
        }

        buildLayout();
        loadActiveMode();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null) {
            String extraMode = intent.getStringExtra("mode");
            if ("deck".equals(extraMode) || "remote".equals(extraMode)) {
                currentMode = extraMode;
                loadActiveMode();
            }
        }
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private GradientDrawable roundedBg(String fillHex, String strokeHex, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(Color.parseColor(fillHex));
        gd.setCornerRadius(dp(radiusDp));
        if (strokeHex != null) {
            gd.setStroke(dp(1), Color.parseColor(strokeHex));
        }
        return gd;
    }

    private void buildLayout() {
        // Vertical root guarantees ZERO overlap between native mode bar and WebView!
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#0E0E10"));
        root.setFitsSystemWindows(true);

        // --- Docked Studio Mode Header Bar ---
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setBackgroundColor(Color.parseColor("#111114"));
        header.setPadding(dp(12), dp(8), dp(12), dp(8));

        // Left: Studio Host IP pill (tap to configure Laptop 1 LAN IP)
        ipBadge = new TextView(this);
        ipBadge.setTextColor(Color.parseColor("#D4D4D8"));
        ipBadge.setTextSize(11f);
        ipBadge.setTypeface(Typeface.MONOSPACE);
        ipBadge.setBackground(roundedBg("#1B1B20", "#2E2E36", 10));
        ipBadge.setPadding(dp(10), dp(7), dp(10), dp(7));
        ipBadge.setSingleLine(true);
        ipBadge.setOnClickListener(v -> openServerDialog());
        refreshIpBadge();
        header.addView(ipBadge);

        View spacer = new View(this);
        header.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));

        // Right: Segmented 3-Mode Pill Switcher [ Remote | Deck | Camera ]
        LinearLayout segTrack = new LinearLayout(this);
        segTrack.setOrientation(LinearLayout.HORIZONTAL);
        segTrack.setGravity(Gravity.CENTER_VERTICAL);
        segTrack.setBackground(roundedBg("#1A1A1F", "#2B2B33", 12));
        segTrack.setPadding(dp(3), dp(3), dp(3), dp(3));

        tabRemote = makeModeTab("Remote", v -> switchMode("remote"));
        tabDeck = makeModeTab("Deck", v -> switchMode("deck"));
        tabCamera = makeModeTab("Camera", v -> openCameraMode());

        segTrack.addView(tabRemote);
        segTrack.addView(tabDeck);
        segTrack.addView(tabCamera);

        header.addView(segTrack);
        root.addView(header, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        // Subtle 1dp bottom border under docked header
        View divider = new View(this);
        divider.setBackgroundColor(Color.parseColor("#24242B"));
        root.addView(divider, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(1)));

        // --- Content Container (WebView + Clean Offline Card) ---
        FrameLayout contentWrap = new FrameLayout(this);
        contentWrap.setBackgroundColor(Color.parseColor("#0E0E10"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0E0E10"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (errorOverlay != null && url != null && !url.startsWith("about:")) {
                    errorOverlay.setVisibility(View.GONE);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    showErrorState("Cannot reach Studio PC at:\n" + studioHost + "\n\nCheck that your phone is on church Wi-Fi and start-studio.bat is running on Laptop 1.");
                }
            }
        });

        contentWrap.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Clean Offline / Setup Card
        errorOverlay = new LinearLayout(this);
        errorOverlay.setOrientation(LinearLayout.VERTICAL);
        errorOverlay.setGravity(Gravity.CENTER);
        errorOverlay.setBackgroundColor(Color.parseColor("#FA0E0E10"));
        errorOverlay.setPadding(dp(28), dp(28), dp(28), dp(28));
        errorOverlay.setVisibility(View.GONE);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setBackground(roundedBg("#16161A", "#2C2C34", 16));
        card.setPadding(dp(22), dp(24), dp(22), dp(24));

        TextView title = new TextView(this);
        title.setText("New Life Broadcast Studio");
        title.setTextColor(Color.parseColor("#F4F4F6"));
        title.setTextSize(17f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        card.addView(title);

        errorDetails = new TextView(this);
        errorDetails.setTextColor(Color.parseColor("#A1A1AA"));
        errorDetails.setTextSize(13f);
        errorDetails.setGravity(Gravity.CENTER);
        errorDetails.setPadding(0, dp(10), 0, dp(20));
        card.addView(errorDetails);

        card.addView(makeActionButton("Retry Connection", "#E5C78E", "#0E0E10", v -> {
            errorOverlay.setVisibility(View.GONE);
            loadActiveMode();
        }));
        card.addView(makeActionButton("Change Studio LAN IP", "#222228", "#F4F4F6", v -> openServerDialog()));
        card.addView(makeActionButton("Open Wireless Camera Mode", "#222228", "#E5C78E", v -> openCameraMode()));

        errorOverlay.addView(card, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        contentWrap.addView(errorOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        root.addView(contentWrap, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
        refreshModeTabs();
    }

    private TextView makeModeTab(String label, View.OnClickListener onClick) {
        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextSize(12f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(dp(11), dp(6), dp(11), dp(6));
        tv.setGravity(Gravity.CENTER);
        tv.setOnClickListener(onClick);
        return tv;
    }

    private TextView makeActionButton(String label, String bgHex, String fgHex, View.OnClickListener onClick) {
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setTextSize(13f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setTextColor(Color.parseColor(fgHex));
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(roundedBg(bgHex, "#32323C", 10));
        btn.setPadding(dp(16), dp(12), dp(16), dp(12));
        btn.setOnClickListener(onClick);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        lp.topMargin = dp(8);
        btn.setLayoutParams(lp);
        return btn;
    }

    private void refreshIpBadge() {
        if (ipBadge == null) return;
        String shortHost = studioHost.replace(":3000", "");
        ipBadge.setText("IP " + shortHost);
    }

    private void refreshModeTabs() {
        if (tabRemote == null || tabDeck == null || tabCamera == null) return;
        boolean isRemote = "remote".equals(currentMode);
        boolean isDeck = "deck".equals(currentMode);

        tabRemote.setBackground(isRemote ? roundedBg("#E5C78E", null, 9) : null);
        tabRemote.setTextColor(Color.parseColor(isRemote ? "#0E0E10" : "#A1A1AA"));

        tabDeck.setBackground(isDeck ? roundedBg("#E5C78E", null, 9) : null);
        tabDeck.setTextColor(Color.parseColor(isDeck ? "#0E0E10" : "#A1A1AA"));

        tabCamera.setBackground(null);
        tabCamera.setTextColor(Color.parseColor("#D4D4D8"));
    }

    private void switchMode(String mode) {
        currentMode = mode;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(KEY_LAST_MODE, currentMode)
                .apply();
        loadActiveMode();
    }

    private void loadActiveMode() {
        refreshModeTabs();
        refreshIpBadge();
        if (errorOverlay != null) errorOverlay.setVisibility(View.GONE);
        String targetUrl = "http://" + studioHost + ("deck".equals(currentMode) ? "/deck" : "/remote");
        if (webView != null) {
            webView.loadUrl(targetUrl);
        }
    }

    private void openCameraMode() {
        Intent intent = new Intent(this, CameraStreamActivity.class);
        intent.putExtra("host", studioHost);
        startActivity(intent);
    }

    private void showErrorState(String message) {
        runOnUiThread(() -> {
            if (errorDetails != null) errorDetails.setText(message);
            if (errorOverlay != null) errorOverlay.setVisibility(View.VISIBLE);
        });
    }

    private String normalizeHost(String raw) {
        String s = raw == null ? "" : raw.trim().replaceFirst("^https?://", "");
        int slash = s.indexOf('/');
        if (slash > 0) s = s.substring(0, slash);
        if (s.isEmpty()) return DEFAULT_HOST;
        if (!s.contains(":")) s = s + ":3000";
        return s;
    }

    private void openServerDialog() {
        AlertDialog.Builder builder = new AlertDialog.Builder(this);
        builder.setTitle("Studio PC Address");
        builder.setMessage("Enter Laptop 1 LAN IP & Port (e.g. 192.168.1.55:3000)");

        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(studioHost);
        input.setSelection(input.getText().length());
        builder.setView(input);

        builder.setPositiveButton("Connect", (dialog, which) -> {
            studioHost = normalizeHost(input.getText().toString());
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(KEY_STUDIO_HOST, studioHost)
                    .putString(KEY_SERVER_URL, "http://" + studioHost + "/remote")
                    .apply();
            loadActiveMode();
        });

        builder.setNeutralButton("Full Studio UI", (dialog, which) -> {
            if (errorOverlay != null) errorOverlay.setVisibility(View.GONE);
            webView.loadUrl("http://" + studioHost + "/");
        });

        builder.setNegativeButton("Cancel", (dialog, which) -> dialog.cancel());
        builder.show();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
