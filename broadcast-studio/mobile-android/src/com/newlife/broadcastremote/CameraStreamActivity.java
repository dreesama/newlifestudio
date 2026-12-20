package com.newlife.broadcastremote;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.SurfaceTexture;
import android.graphics.Typeface;
import android.graphics.YuvImage;
import android.graphics.drawable.GradientDrawable;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.media.Image;
import android.media.ImageReader;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.Surface;
import android.view.TextureView;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Native Camera2 Wireless Church Camera (PRISM Lens Replacement — Zero Watermark)
 * Clean, non-overlapping docked top & bottom broadcast control bars + crisp live preview.
 */
public class CameraStreamActivity extends Activity {
    private static final int REQ_CAMERA = 1001;

    private String studioHost = MainActivity.DEFAULT_HOST;
    private String camSlot = "1";
    private boolean useFrontCamera = false;
    private boolean highRes1080p = false;
    private boolean torchOn = false;
    private float digitalZoom = 1.0f;

    private TextureView textureView;
    private TextView statusBadge;
    private TextView streamBtn;
    private TextView resBtn;
    private TextView zoomBtn;
    private TextView torchBtn;
    private TextView[] slotBtns = new TextView[3];
    private View dimOverlay;

    private CameraDevice cameraDevice;
    private CameraCaptureSession captureSession;
    private CaptureRequest.Builder previewRequestBuilder;
    private ImageReader imageReader;
    private HandlerThread cameraThread;
    private Handler cameraHandler;
    private Rect sensorArrayRect;

    private final AtomicBoolean streaming = new AtomicBoolean(true);
    private final AtomicBoolean destroyed = new AtomicBoolean(false);
    private final ArrayBlockingQueue<byte[]> frameQueue = new ArrayBlockingQueue<>(2);
    private Thread uploaderThread;
    private volatile boolean socketConnected = false;
    private volatile int sentFramesCount = 0;
    private volatile int currentFps = 0;
    private long lastFpsTick = System.currentTimeMillis();
    private long lastEncodeMs = 0;
    // Reusable zero-GC frame buffers for silky 30-60fps LAN streaming
    private byte[] nv21Buffer = null;
    private final ByteArrayOutputStream jpegOut = new ByteArrayOutputStream(262144);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Window w = getWindow();
            w.setStatusBarColor(Color.parseColor("#0D0D10"));
            w.setNavigationBarColor(Color.parseColor("#0D0D10"));
        }

        SharedPreferences prefs = getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE);
        studioHost = prefs.getString(MainActivity.KEY_STUDIO_HOST, MainActivity.DEFAULT_HOST);
        camSlot = prefs.getString("last_cam_slot", "1");

        applyIntentData(getIntent());
        buildUi();
        startUploaderLoop();

        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA);
        } else if (textureView.isAvailable()) {
            openCamera();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        applyIntentData(intent);
        refreshSlotButtons();
        socketConnected = false;
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private GradientDrawable pillBg(String fillHex, String strokeHex, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(Color.parseColor(fillHex));
        gd.setCornerRadius(dp(radiusDp));
        if (strokeHex != null) gd.setStroke(dp(1), Color.parseColor(strokeHex));
        return gd;
    }

    private void applyIntentData(Intent intent) {
        if (intent == null) return;
        String extraHost = intent.getStringExtra("host");
        if (extraHost != null && !extraHost.trim().isEmpty()) {
            studioHost = extraHost.trim();
        }
        Uri data = intent.getData();
        if (data != null) {
            if ("nlstudio".equals(data.getScheme())) {
                String h = data.getQueryParameter("host");
                String c = data.getQueryParameter("cam");
                if (h != null && !h.trim().isEmpty()) studioHost = h.trim();
                if ("1".equals(c) || "2".equals(c) || "3".equals(c)) camSlot = c;
            } else if ("http".equals(data.getScheme()) && data.getHost() != null) {
                int port = data.getPort() > 0 ? data.getPort() : 3000;
                studioHost = data.getHost() + ":" + port;
                String p = data.getPath();
                if (p != null) {
                    if (p.endsWith("/2")) camSlot = "2";
                    else if (p.endsWith("/3")) camSlot = "3";
                    else camSlot = "1";
                }
            }
        }
        getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(MainActivity.KEY_STUDIO_HOST, studioHost)
                .putString(MainActivity.KEY_SERVER_URL, "http://" + studioHost + "/remote")
                .putString("last_cam_slot", camSlot)
                .apply();
    }

    private void buildUi() {
        FrameLayout outer = new FrameLayout(this);
        outer.setBackgroundColor(Color.parseColor("#0A0A0C"));
        outer.setFitsSystemWindows(true);

        // Clean Vertical Dock Layout: [Top Bar] -> [Live Camera Preview] -> [Bottom Controls]
        LinearLayout mainCol = new LinearLayout(this);
        mainCol.setOrientation(LinearLayout.VERTICAL);

        // --- Top Broadcast Status & Mode Bar (Zero Overlap) ---
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.parseColor("#111114"));
        topBar.setPadding(dp(12), dp(8), dp(12), dp(8));

        statusBadge = makePill("CONNECTING...", "#B45309", "#FFFFFF", null);
        topBar.addView(statusBadge);

        // Slot switcher (CAM 1 / 2 / 3)
        LinearLayout slotGroup = new LinearLayout(this);
        slotGroup.setOrientation(LinearLayout.HORIZONTAL);
        slotGroup.setBackground(pillBg("#1A1A1F", "#2C2C34", 10));
        slotGroup.setPadding(dp(2), dp(2), dp(2), dp(2));
        LinearLayout.LayoutParams sgLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        sgLp.leftMargin = dp(10);
        for (int i = 0; i < 3; i++) {
            final String slotNum = String.valueOf(i + 1);
            TextView btn = makePill("CAM " + slotNum, "#1A1A1F", "#A1A1AA", null);
            btn.setOnClickListener(v -> {
                camSlot = slotNum;
                getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE)
                        .edit()
                        .putString("last_cam_slot", camSlot)
                        .apply();
                refreshSlotButtons();
                socketConnected = false;
            });
            slotGroup.addView(btn);
            slotBtns[i] = btn;
        }
        topBar.addView(slotGroup, sgLp);
        refreshSlotButtons();

        View flexGap = new View(this);
        topBar.addView(flexGap, new LinearLayout.LayoutParams(0, 1, 1f));

        TextView hostBtn = makePill("IP", "#1C1C22", "#D4D4D8", "#2E2E36");
        hostBtn.setOnClickListener(v -> showHostDialog());
        topBar.addView(hostBtn);

        TextView deckBtn = makePill("DECK", "#1C1C22", "#E5C78E", "#2E2E36");
        deckBtn.setOnClickListener(v -> {
            Intent i = new Intent(this, MainActivity.class);
            i.putExtra("mode", "deck");
            startActivity(i);
            finish();
        });
        addSpaced(topBar, deckBtn, 6);

        TextView remoteBtn = makePill("REMOTE", "#1C1C22", "#E4E4E7", "#2E2E36");
        remoteBtn.setOnClickListener(v -> {
            Intent i = new Intent(this, MainActivity.class);
            i.putExtra("mode", "remote");
            startActivity(i);
            finish();
        });
        addSpaced(topBar, remoteBtn, 6);

        mainCol.addView(topBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // --- Center Live Camera Preview ---
        FrameLayout previewWrap = new FrameLayout(this);
        previewWrap.setBackgroundColor(Color.BLACK);
        textureView = new TextureView(this);
        textureView.setSurfaceTextureListener(new TextureView.SurfaceTextureListener() {
            @Override
            public void onSurfaceTextureAvailable(SurfaceTexture surface, int width, int height) {
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    openCamera();
                }
            }
            @Override
            public void onSurfaceTextureSizeChanged(SurfaceTexture surface, int width, int height) {}
            @Override
            public boolean onSurfaceTextureDestroyed(SurfaceTexture surface) {
                closeCamera();
                return true;
            }
            @Override
            public void onSurfaceTextureUpdated(SurfaceTexture surface) {}
        });
        previewWrap.addView(textureView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        mainCol.addView(previewWrap, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        // --- Bottom Camera Control Dock ---
        LinearLayout bottomBar = new LinearLayout(this);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER);
        bottomBar.setBackgroundColor(Color.parseColor("#111114"));
        bottomBar.setPadding(dp(12), dp(8), dp(12), dp(10));

        streamBtn = makePill("● STREAMING", "#DC2626", "#FFFFFF", null);
        streamBtn.setOnClickListener(v -> {
            boolean next = !streaming.get();
            streaming.set(next);
            streamBtn.setText(next ? "● STREAMING" : "PAUSED");
            streamBtn.setBackground(pillBg(next ? "#DC2626" : "#27272A", null, 10));
        });
        bottomBar.addView(streamBtn);

        TextView flipBtn = makePill("Flip Lens", "#1C1C22", "#F4F4F5", "#2E2E36");
        flipBtn.setOnClickListener(v -> {
            useFrontCamera = !useFrontCamera;
            torchOn = false;
            closeCamera();
            openCamera();
        });
        addSpaced(bottomBar, flipBtn, 8);

        resBtn = makePill("720p HD", "#1C1C22", "#F4F4F5", "#2E2E36");
        resBtn.setOnClickListener(v -> {
            highRes1080p = !highRes1080p;
            resBtn.setText(highRes1080p ? "1080p FHD" : "720p HD");
            closeCamera();
            openCamera();
        });
        addSpaced(bottomBar, resBtn, 8);

        zoomBtn = makePill("1.0x", "#1C1C22", "#F4F4F5", "#2E2E36");
        zoomBtn.setOnClickListener(v -> {
            digitalZoom = digitalZoom < 1.4f ? 1.5f : digitalZoom < 1.9f ? 2.0f : 1.0f;
            zoomBtn.setText(String.format("%.1fx", digitalZoom));
            applyZoomAndTorch();
        });
        addSpaced(bottomBar, zoomBtn, 8);

        torchBtn = makePill("Torch", "#1C1C22", "#F4F4F5", "#2E2E36");
        torchBtn.setOnClickListener(v -> {
            torchOn = !torchOn;
            torchBtn.setBackground(pillBg(torchOn ? "#E5C78E" : "#1C1C22", torchOn ? null : "#2E2E36", 10));
            torchBtn.setTextColor(Color.parseColor(torchOn ? "#0E0E10" : "#F4F4F5"));
            applyZoomAndTorch();
        });
        addSpaced(bottomBar, torchBtn, 8);

        TextView dimBtn = makePill("Dim Screen", "#1C1C22", "#A1A1AA", "#2E2E36");
        dimBtn.setOnClickListener(v -> dimOverlay.setVisibility(View.VISIBLE));
        addSpaced(bottomBar, dimBtn, 8);

        mainCol.addView(bottomBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        outer.addView(mainCol, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // Battery-Saver Dim Overlay for Static Church Tripods
        dimOverlay = new FrameLayout(this);
        dimOverlay.setBackgroundColor(Color.parseColor("#FC000000"));
        dimOverlay.setVisibility(View.GONE);
        TextView dimHint = new TextView(this);
        dimHint.setText("BATTERY SAVER — CAMERA STREAMING LIVE\nTap anywhere to wake controls");
        dimHint.setTextColor(Color.parseColor("#52525B"));
        dimHint.setTextSize(12f);
        dimHint.setGravity(Gravity.CENTER);
        ((FrameLayout) dimOverlay).addView(dimHint, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        dimOverlay.setOnClickListener(v -> dimOverlay.setVisibility(View.GONE));
        outer.addView(dimOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(outer);
    }

    private TextView makePill(String text, String bgHex, String fgHex, String strokeHex) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(11f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setTextColor(Color.parseColor(fgHex));
        tv.setBackground(pillBg(bgHex, strokeHex, 9));
        tv.setPadding(dp(11), dp(6), dp(11), dp(6));
        return tv;
    }

    private void addSpaced(LinearLayout row, View child, int leftDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(leftDp);
        row.addView(child, lp);
    }

    private void refreshSlotButtons() {
        for (int i = 0; i < 3; i++) {
            if (slotBtns[i] == null) continue;
            boolean active = String.valueOf(i + 1).equals(camSlot);
            slotBtns[i].setBackground(active ? pillBg("#E5C78E", null, 8) : null);
            slotBtns[i].setTextColor(Color.parseColor(active ? "#0E0E10" : "#A1A1AA"));
        }
    }

    private void showHostDialog() {
        AlertDialog.Builder b = new AlertDialog.Builder(this);
        b.setTitle("Studio PC Address");
        b.setMessage("Enter Laptop 1 LAN IP & Port (e.g. 192.168.1.55:3000)");
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(studioHost);
        b.setView(input);
        b.setPositiveButton("Connect", (d, w) -> {
            String val = input.getText().toString().trim().replaceFirst("^https?://", "");
            int slash = val.indexOf('/');
            if (slash > 0) val = val.substring(0, slash);
            if (!val.contains(":")) val = val + ":3000";
            studioHost = val;
            getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(MainActivity.KEY_STUDIO_HOST, studioHost)
                    .putString(MainActivity.KEY_SERVER_URL, "http://" + studioHost + "/remote")
                    .apply();
            socketConnected = false;
        });
        b.setNegativeButton("Cancel", (d, w) -> d.cancel());
        b.show();
    }

    private void updateStatusUi(final String text, final String colorHex) {
        runOnUiThread(() -> {
            if (statusBadge != null) {
                statusBadge.setText(text);
                statusBadge.setBackground(pillBg(colorHex, null, 9));
            }
        });
    }

    private void startCameraThread() {
        if (cameraThread == null) {
            cameraThread = new HandlerThread("NLCamera2");
            cameraThread.start();
            cameraHandler = new Handler(cameraThread.getLooper());
        }
    }

    private void openCamera() {
        startCameraThread();
        CameraManager mgr = (CameraManager) getSystemService(CAMERA_SERVICE);
        try {
            String chosenId = null;
            int desiredFacing = useFrontCamera
                    ? CameraCharacteristics.LENS_FACING_FRONT
                    : CameraCharacteristics.LENS_FACING_BACK;

            for (String id : mgr.getCameraIdList()) {
                CameraCharacteristics chars = mgr.getCameraCharacteristics(id);
                Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
                if (facing != null && facing == desiredFacing) {
                    chosenId = id;
                    sensorArrayRect = chars.get(CameraCharacteristics.SENSOR_INFO_ACTIVE_ARRAY_SIZE);
                    break;
                }
            }
            if (chosenId == null && mgr.getCameraIdList().length > 0) {
                chosenId = mgr.getCameraIdList()[0];
                sensorArrayRect = mgr.getCameraCharacteristics(chosenId)
                        .get(CameraCharacteristics.SENSOR_INFO_ACTIVE_ARRAY_SIZE);
            }
            if (chosenId == null) {
                updateStatusUi("NO CAMERA", "#DC2626");
                return;
            }

            final int w = highRes1080p ? 1920 : 1280;
            final int h = highRes1080p ? 1080 : 720;

            if (imageReader != null) imageReader.close();
            imageReader = ImageReader.newInstance(w, h, ImageFormat.YUV_420_888, 2);
            imageReader.setOnImageAvailableListener(reader -> {
                Image img = null;
                try {
                    img = reader.acquireLatestImage();
                    if (img == null || !streaming.get()) return;
                    long now = System.currentTimeMillis();
                    if (now - lastEncodeMs < (highRes1080p ? 28 : 16)) return;
                    lastEncodeMs = now;

                    byte[] jpeg = yuv420ToJpeg(img, highRes1080p ? 84 : 88);
                    if (jpeg != null) {
                        if (!frameQueue.offer(jpeg)) {
                            frameQueue.poll();
                            frameQueue.offer(jpeg);
                        }
                    }
                } catch (Throwable ignored) {
                } finally {
                    if (img != null) img.close();
                }
            }, cameraHandler);

            mgr.openCamera(chosenId, new CameraDevice.StateCallback() {
                @Override
                public void onOpened(CameraDevice device) {
                    cameraDevice = device;
                    createPreviewSession(w, h);
                }

                @Override
                public void onDisconnected(CameraDevice device) {
                    device.close();
                    cameraDevice = null;
                }

                @Override
                public void onError(CameraDevice device, int error) {
                    device.close();
                    cameraDevice = null;
                    updateStatusUi("CAM ERR " + error, "#DC2626");
                }
            }, cameraHandler);
        } catch (CameraAccessException | SecurityException e) {
            updateStatusUi("ALLOW CAMERA", "#DC2626");
        }
    }

    private void createPreviewSession(int w, int h) {
        if (cameraDevice == null || !textureView.isAvailable() || imageReader == null) return;
        try {
            SurfaceTexture st = textureView.getSurfaceTexture();
            st.setDefaultBufferSize(w, h);
            Surface previewSurface = new Surface(st);
            Surface readerSurface = imageReader.getSurface();

            previewRequestBuilder = cameraDevice.createCaptureRequest(CameraDevice.TEMPLATE_RECORD);
            previewRequestBuilder.addTarget(previewSurface);
            previewRequestBuilder.addTarget(readerSurface);
            previewRequestBuilder.set(CaptureRequest.CONTROL_AF_MODE,
                    CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_VIDEO);
            previewRequestBuilder.set(CaptureRequest.CONTROL_AE_MODE,
                    CaptureRequest.CONTROL_AE_MODE_ON);

            cameraDevice.createCaptureSession(
                    Arrays.asList(previewSurface, readerSurface),
                    new CameraCaptureSession.StateCallback() {
                        @Override
                        public void onConfigured(CameraCaptureSession session) {
                            captureSession = session;
                            applyZoomAndTorch();
                        }

                        @Override
                        public void onConfigureFailed(CameraCaptureSession session) {
                            updateStatusUi("SESSION ERR", "#DC2626");
                        }
                    },
                    cameraHandler
            );
        } catch (CameraAccessException e) {
            updateStatusUi("CAPTURE ERR", "#DC2626");
        }
    }

    private void applyZoomAndTorch() {
        if (captureSession == null || previewRequestBuilder == null) return;
        try {
            previewRequestBuilder.set(CaptureRequest.FLASH_MODE,
                    torchOn && !useFrontCamera ? CaptureRequest.FLASH_MODE_TORCH : CaptureRequest.FLASH_MODE_OFF);
            if (sensorArrayRect != null && digitalZoom > 1.01f) {
                int cropW = (int) (sensorArrayRect.width() / digitalZoom);
                int cropH = (int) (sensorArrayRect.height() / digitalZoom);
                int left = (sensorArrayRect.width() - cropW) / 2;
                int top = (sensorArrayRect.height() - cropH) / 2;
                previewRequestBuilder.set(CaptureRequest.SCALER_CROP_REGION,
                        new Rect(left, top, left + cropW, top + cropH));
            } else if (sensorArrayRect != null) {
                previewRequestBuilder.set(CaptureRequest.SCALER_CROP_REGION, sensorArrayRect);
            }
            captureSession.setRepeatingRequest(previewRequestBuilder.build(), null, cameraHandler);
        } catch (Exception ignored) {
        }
    }

    private byte[] yuv420ToJpeg(Image image, int quality) {
        int width = image.getWidth();
        int height = image.getHeight();
        Image.Plane[] planes = image.getPlanes();
        ByteBuffer yBuf = planes[0].getBuffer();
        ByteBuffer uBuf = planes[1].getBuffer();
        ByteBuffer vBuf = planes[2].getBuffer();

        int yRowStride = planes[0].getRowStride();
        int uvRowStride = planes[1].getRowStride();
        int uvPixelStride = planes[1].getPixelStride();

        int needed = width * height * 3 / 2;
        if (nv21Buffer == null || nv21Buffer.length != needed) {
            nv21Buffer = new byte[needed];
        }
        byte[] nv21 = nv21Buffer;
        int pos = 0;
        if (yRowStride == width) {
            yBuf.get(nv21, 0, width * height);
            pos = width * height;
        } else {
            for (int row = 0; row < height; row++) {
                yBuf.position(row * yRowStride);
                yBuf.get(nv21, pos, width);
                pos += width;
            }
        }

        int halfH = height / 2;
        int halfW = width / 2;
        // Fast-path bulk copy on standard semi-planar Android Camera2 NV21/VU sensors (10x faster, zero per-pixel JNI!)
        if (uvPixelStride == 2 && uvRowStride == width && vBuf.remaining() >= width * halfH - 1) {
            int bulkLen = Math.min(vBuf.remaining(), width * halfH);
            vBuf.get(nv21, pos, bulkLen);
            if (bulkLen < width * halfH && uBuf.remaining() > 0) {
                nv21[pos + width * halfH - 1] = uBuf.get(uBuf.limit() - 1);
            }
        } else {
            for (int row = 0; row < halfH; row++) {
                int rowStart = row * uvRowStride;
                for (int col = 0; col < halfW; col++) {
                    int idx = rowStart + col * uvPixelStride;
                    nv21[pos++] = vBuf.get(idx);
                    nv21[pos++] = uBuf.get(idx);
                }
            }
        }

        YuvImage yuvImage = new YuvImage(nv21, ImageFormat.NV21, width, height, null);
        jpegOut.reset();
        yuvImage.compressToJpeg(new Rect(0, 0, width, height), quality, jpegOut);
        return jpegOut.toByteArray();
    }

    private void startUploaderLoop() {
        uploaderThread = new Thread(() -> {
            byte[] lenHdr = new byte[4];
            String deviceModel = Build.MODEL != null ? Build.MODEL : "Android Phone";
            while (!destroyed.get()) {
                HttpURLConnection conn = null;
                OutputStream os = null;
                try {
                    String activeHost = studioHost;
                    String activeSlot = camSlot;
                    int w = highRes1080p ? 1920 : 1280;
                    int h = highRes1080p ? 1080 : 720;

                    updateStatusUi("PAIRING CAM " + activeSlot + "...", "#B45309");
                    URL url = new URL("http://" + activeHost + "/api/camera-stream/" + activeSlot + "/ingest");
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setDoOutput(true);
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(4000);
                    conn.setReadTimeout(0);
                    conn.setChunkedStreamingMode(0);
                    conn.setRequestProperty("Content-Type", "application/octet-stream");
                    conn.setRequestProperty("X-Cam-Width", String.valueOf(w));
                    conn.setRequestProperty("X-Cam-Height", String.valueOf(h));
                    conn.setRequestProperty("X-Device-Name", deviceModel);

                    os = conn.getOutputStream();
                    socketConnected = true;
                    sentFramesCount = 0;
                    lastFpsTick = System.currentTimeMillis();
                    updateStatusUi("CAM " + activeSlot + " LIVE", "#15803D");

                    while (!destroyed.get() && socketConnected && activeHost.equals(studioHost) && activeSlot.equals(camSlot)) {
                        byte[] jpeg = frameQueue.poll(500, TimeUnit.MILLISECONDS);
                        if (jpeg == null) continue;
                        int len = jpeg.length;
                        lenHdr[0] = (byte) ((len >>> 24) & 0xFF);
                        lenHdr[1] = (byte) ((len >>> 16) & 0xFF);
                        lenHdr[2] = (byte) ((len >>> 8) & 0xFF);
                        lenHdr[3] = (byte) (len & 0xFF);
                        os.write(lenHdr);
                        os.write(jpeg);
                        os.flush();

                        sentFramesCount++;
                        long now = System.currentTimeMillis();
                        if (now - lastFpsTick >= 1500) {
                            currentFps = (int) Math.round((sentFramesCount * 1000.0) / (now - lastFpsTick));
                            sentFramesCount = 0;
                            lastFpsTick = now;
                            updateStatusUi("CAM " + activeSlot + " • " + currentFps + " FPS", "#15803D");
                        }
                    }
                } catch (Exception e) {
                    socketConnected = false;
                    updateStatusUi("RETRYING...", "#DC2626");
                    try {
                        Thread.sleep(1500);
                    } catch (InterruptedException ignored) {}
                } finally {
                    try { if (os != null) os.close(); } catch (Exception ignored) {}
                    if (conn != null) conn.disconnect();
                }
            }
        }, "NLStreamUploader");
        uploaderThread.start();
    }

    private void closeCamera() {
        try {
            if (captureSession != null) {
                captureSession.close();
                captureSession = null;
            }
            if (cameraDevice != null) {
                cameraDevice.close();
                cameraDevice = null;
            }
            if (imageReader != null) {
                imageReader.close();
                imageReader = null;
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CAMERA && grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            if (textureView.isAvailable()) openCamera();
        } else {
            updateStatusUi("ALLOW CAMERA", "#DC2626");
        }
    }

    @Override
    protected void onDestroy() {
        destroyed.set(true);
        socketConnected = false;
        closeCamera();
        if (cameraThread != null) {
            cameraThread.quitSafely();
            cameraThread = null;
        }
        super.onDestroy();
    }
}
