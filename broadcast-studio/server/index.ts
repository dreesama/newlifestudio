import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import selfsigned from 'selfsigned';
import { Server as SocketIOServer } from 'socket.io';
import {
  addLog,
  addRundownSegment,
  checkpointDatabase,
  clearReelHighlights,
  createDatabaseBackupFile,
  createGraphicTemplate,
  createMediaAsset,
  createPresentation,
  createReelHighlight,
  createReelProject,
  createSavedScripture,
  createService,
  createSong,
  DB_PATH,
  deleteGraphicTemplate,
  deleteMediaAsset,
  deletePresentation,
  deleteReelHighlight,
  deleteReelProject,
  deleteRundownSegment,
  deleteSavedScripture,
  deleteService,
  deleteSlideTweak,
  deleteSong,
  getAppSettings,
  getGraphicTemplateById,
  getLogs,
  getPptxSlide,
  getPptxSlides,
  getPresentationById,
  getScriptureChapters,
  getScriptureStats,
  getScriptureVerses,
  getServiceById,
  getSlideTweaks,
  getSongById,
  getSyncSnapshot,
  importScriptureVerses,
  listGraphicsTemplates,
  listMediaAssets,
  listPresentations,
  listReelHighlights,
  listReelProjects,
  listSavedScriptures,
  listServices,
  listSongs,
  MEDIA_DIR,
  mergeSyncSnapshot,
  PRESENTATIONS_DIR,
  REELS_DIR,
  reorderRundownSegments,
  saveAppSettings,
  savePptxSlide,
  savePptxSlidesBulk,
  saveSlideTweak,
  searchScripture,
  updateGraphicTemplate,
  updateMediaAsset,
  updatePresentation,
  updateRundownSegment,
  updateService,
  updateSong,
} from './db.js';
import type { LibraryEntity, PeerSyncStatus } from '../shared/types.js';
import { seedInitialData } from './seed.js';
import { BroadcastEngine } from './broadcastEngine.js';
import { buildObsSceneCollectionJson, ObsService } from './obsService.js';
import { parsePptxFile } from './pptxParser.js';
import { lookupParallelVerses, lookupQuickScripture } from './bibleLookup.js';
import { extractLyricsFromYouTubeUrl, smartSearchLyrics } from './lyricsEngine.js';
import {
  analyzeMediaHighlights,
  getReelEngineStatus,
  probeMediaFile,
  renderReelMp4,
  resolveStudioVideoPath,
  trackPersonInClip,
  transcribeClipSpeech,
} from './reelsEngine.js';
import {
  clearWebRtcBroadcasterBySocketId,
  getCameraRelayStatus,
  getWebRtcBroadcasterSocketId,
  handleCameraIngest,
  handleCameraMjpeg,
  handleCameraSnapshot,
  isValidCamSlot,
  pushFrameBuffer,
  setWebRtcBroadcaster,
} from './cameraRelay.js';
import type {
  AppSettings,
  MediaCategory,
  NetworkInfo,
  ReelAudioPreset,
  ReelCameraMode,
  ReelColorGrade,
  ReelIntroStyle,
  ReelOrientation,
  ReelOutroStyle,
  ReelSubtitleCue,
  ReelSubtitleStyle,
} from '../shared/types.js';

const PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const HOST = process.env.HOST || '0.0.0.0';

// Seed Year-End Thanksgiving 2026 initial content if DB is fresh
seedInitialData();

const app = express();
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
  pingInterval: 15000,
  pingTimeout: 45000,
  perMessageDeflate: false,
  httpCompression: false,
});

const engine = new BroadcastEngine();
const obsService = new ObsService();

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Safe static media routes (strictly inside data/media, data/presentations, data/reels)
app.use('/media/files', express.static(MEDIA_DIR, { dotfiles: 'deny', index: false, maxAge: '7d' }));
app.use('/media/presentations', express.static(PRESENTATIONS_DIR, { dotfiles: 'deny', index: false, maxAge: '7d' }));
app.use('/media/reels', express.static(REELS_DIR, { dotfiles: 'deny', index: false, maxAge: '7d' }));
// Never fall through missing /media/* files to SPA index.html (prevents PDF.js "Invalid PDF structure")
app.use('/media', (_req, res) => {
  res.status(404).json({ error: 'Media or presentation file not found on disk.' });
});

const publicDir = path.resolve(process.cwd(), 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, { dotfiles: 'deny', maxAge: '1d' }));
}

// --- Multer Upload Configurations with Strict Validation ---
const ALLOWED_MEDIA_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg',
  '.mp4', '.webm', '.mov', '.mkv',
  '.mp3', '.wav', '.ogg', '.m4a',
  '.pdf',
]);

function safeBasename(name: string): string {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
}

const pdfUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRESENTATIONS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() === '.pptx' ? '.pptx' : '.pdf';
      const safe = safeBasename(file.originalname).replace(/\.(pdf|pptx)$/i, '');
      cb(null, `${Date.now()}-${safe}${ext}`);
    },
  }),
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ext === '.pdf' ||
      ext === '.pptx' ||
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ) {
      cb(null, true);
    } else if (ext === '.ppt') {
      cb(new Error('Legacy .ppt format is not supported. Please re-save as .pptx (PowerPoint / Canva) or .pdf.'));
    } else {
      cb(new Error('Only PowerPoint (.pptx) and PDF (.pdf) presentation files are supported.'));
    }
  },
});

const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, MEDIA_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = safeBasename(path.basename(file.originalname, ext));
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MEDIA_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file extension: ${ext}`));
    }
  },
});

function detectMediaCategory(mime: string, ext: string, requested?: string): MediaCategory {
  if (
    requested &&
    ['image', 'video', 'audio', 'pdf', 'background', 'graphic'].includes(requested)
  ) {
    return requested as MediaCategory;
  }
  if (ext === '.pdf' || mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('video/') || ['.mp4', '.webm', '.mov'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.m4a'].includes(ext)) return 'audio';
  return 'image';
}

function getNetworkInfo(): NetworkInfo {
  const settings = getAppSettings();
  const nets = os.networkInterfaces();
  const lanAddresses: Array<{ name: string; address: string }> = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.')) {
        lanAddresses.push({ name, address: entry.address });
      }
    }
  }

  const manualLanIp = settings.manualLanIp.trim();
  const preferredLanIp = manualLanIp || lanAddresses[0]?.address || '127.0.0.1';
  const obsInstalled =
    fs.existsSync('C:\\Program Files\\obs-studio\\bin\\64bit\\obs64.exe') ||
    fs.existsSync('C:\\Program Files (x86)\\obs-studio\\bin\\64bit\\obs64.exe');

  return {
    port: PORT,
    httpsPort: HTTPS_PORT,
    hostname: os.hostname(),
    lanAddresses,
    manualLanIp,
    preferredLanIp,
    localBaseUrl: `http://127.0.0.1:${PORT}`,
    lanBaseUrl: `http://${preferredLanIp}:${PORT}`,
    lanHttpsUrl: `https://${preferredLanIp}:${HTTPS_PORT}`,
    obsInstalled,
  };
}

// --- Real-Time Broadcast Push ---
engine.subscribe((state) => {
  io.emit('broadcast:state', state);
});

obsService.onStatusChange((status) => {
  io.emit('obs:status', status);
});

const SERVER_BOOT_VERSION = String(Date.now());

io.on('connection', (socket) => {
  const role = String(socket.handshake.query.role || 'operator');
  socket.emit('server:version', SERVER_BOOT_VERSION);
  socket.emit('broadcast:state', engine.getState());
  socket.emit('settings:updated', getAppSettings());
  socket.emit('obs:status', obsService.getStatus());

  // Allow clients to request a fresh state snapshot at any time
  socket.on('state:request', () => {
    socket.emit('broadcast:state', engine.getState());
    socket.emit('settings:updated', getAppSettings());
    socket.emit('obs:status', obsService.getStatus());
  });

  // Direct Socket.IO broadcast commands for ultra-low-latency live control
  socket.on('broadcast:emergencyBlank', (blank: boolean) => {
    engine.setEmergencyBlank(Boolean(blank));
  });

  socket.on('broadcast:graphicsHidden', (hidden: boolean) => {
    engine.setGraphicsHidden(Boolean(hidden));
  });

  socket.on('broadcast:lyrics', (patch: Record<string, unknown>) => {
    engine.updateLyrics(patch);
  });

  socket.on('broadcast:lyricsClear', () => {
    engine.clearLyrics();
  });

  socket.on('broadcast:presentation', (patch: Record<string, unknown>) => {
    engine.updatePresentation(patch);
  });

  socket.on('broadcast:scripture', (patch: Record<string, unknown>) => {
    engine.updateScripture(patch);
  });

  socket.on('broadcast:graphicLive', (payload: Record<string, unknown>) => {
    engine.takeGraphicLive({
      id: typeof payload.id === 'number' ? payload.id : null,
      name: String(payload.name || payload.type || 'Graphic'),
      type: String(payload.type || 'welcome') as Parameters<typeof engine.takeGraphicLive>[0]['type'],
      fields: (payload.fields as Record<string, string>) || {},
      backgroundUrl: typeof payload.backgroundUrl === 'string' ? payload.backgroundUrl : null,
      transition: (payload.transition as Parameters<typeof engine.takeGraphicLive>[0]['transition']) || 'fade',
    });
  });

  socket.on('broadcast:graphicHide', () => {
    engine.hideGraphics();
  });

  socket.on('broadcast:transition', (payload: Record<string, unknown>) => {
    engine.triggerTransition({
      type: String(payload.type || 'fade') as Parameters<typeof engine.triggerTransition>[0]['type'],
      title: typeof payload.title === 'string' ? payload.title : undefined,
      subtitle: typeof payload.subtitle === 'string' ? payload.subtitle : undefined,
      eyebrow: typeof payload.eyebrow === 'string' ? payload.eyebrow : undefined,
      artworkUrl: typeof payload.artworkUrl === 'string' ? payload.artworkUrl : null,
      accentColor: typeof payload.accentColor === 'string' ? payload.accentColor : undefined,
      durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : undefined,
    });
  });

  socket.on('broadcast:videoLoop', (patch: Record<string, unknown>) => {
    engine.updateVideoLoop(patch);
  });

  socket.on('broadcast:bgMusic', (patch: Record<string, unknown>) => {
    engine.updateBgMusic(patch);
  });

  socket.on('broadcast:bgMusicFadeOut', () => {
    engine.fadeOutBgMusic();
  });

  socket.on('broadcast:cameraActive', (id: string) => {
    if (id === '1' || id === '2' || id === '3') {
      engine.setActiveCamera(id);
    }
  });

  socket.on('broadcast:cameraUpdate', (payload: { id: '1' | '2' | '3'; patch: Record<string, unknown> }) => {
    if (payload?.id === '1' || payload?.id === '2' || payload?.id === '3') {
      engine.updateCameraChannel(payload.id, payload.patch || {});
    }
  });

  socket.on('broadcast:cameraAutoDirector', (patch: Record<string, unknown>) => {
    engine.setAutoDirector((patch || {}) as Parameters<typeof engine.setAutoDirector>[0]);
  });

  socket.on('broadcast:programLayout', (layout: string) => {
    if (
      [
        'full-cam',
        'full-slides',
        'pip-cam-br',
        'pip-cam-bl',
        'split-70-30',
        'split-50-50',
        'pip-slides-tr',
        'cam-split-worship',
        'cam-pip-band',
      ].includes(layout)
    ) {
      engine.setProgramLayout(layout as Parameters<typeof engine.setProgramLayout>[0]);
    }
  });

  socket.on('broadcast:programTake', (payload: Record<string, unknown>) => {
    const layout = String(payload?.layout || '');
    if (
      ![
        'full-cam',
        'full-slides',
        'pip-cam-br',
        'pip-cam-bl',
        'split-70-30',
        'split-50-50',
        'pip-slides-tr',
        'cam-split-worship',
        'cam-pip-band',
      ].includes(layout)
    ) {
      return;
    }
    const camRaw = String(payload?.camId || '');
    const camId = camRaw === '1' || camRaw === '2' || camRaw === '3' ? camRaw : undefined;
    const transitionRaw = String(payload?.transition || 'morph');
    const transition: 'morph' | 'fade' | 'stinger' =
      transitionRaw === 'fade' || transitionRaw === 'stinger' ? transitionRaw : 'morph';

    engine.executeProgramTake({
      layout: layout as Parameters<typeof engine.executeProgramTake>[0]['layout'],
      camId,
      autoTrack: typeof payload?.autoTrack === 'boolean' ? payload.autoTrack : undefined,
      transition,
      stingerType:
        typeof payload?.stingerType === 'string'
          ? (payload.stingerType as Parameters<typeof engine.executeProgramTake>[0]['stingerType'])
          : undefined,
      stingerTitle: typeof payload?.stingerTitle === 'string' ? payload.stingerTitle : undefined,
      stingerSubtitle: typeof payload?.stingerSubtitle === 'string' ? payload.stingerSubtitle : undefined,
      stingerEyebrow: typeof payload?.stingerEyebrow === 'string' ? payload.stingerEyebrow : undefined,
      accentColor: typeof payload?.accentColor === 'string' ? payload.accentColor : undefined,
      durationMs: typeof payload?.durationMs === 'number' ? payload.durationMs : undefined,
    });
  });

  socket.on('broadcast:mood', (mood: string) => {
    if (
      ['thanksgiving-gold', 'sanctuary-emerald', 'prayer-amber', 'celebration-party', 'minimal-clean'].includes(mood)
    ) {
      engine.setMoodTheme(mood as Parameters<typeof engine.setMoodTheme>[0]);
    }
  });

  socket.on('broadcast:quality', (quality: string) => {
    if (['ultra', 'balanced', 'lite'].includes(quality)) {
      engine.setRenderQuality(quality as Parameters<typeof engine.setRenderQuality>[0]);
    }
  });

  socket.on('broadcast:bug', (patch: Record<string, unknown>) => {
    engine.updateChannelBug(patch);
  });

  socket.on('broadcast:ticker', (patch: Record<string, unknown>) => {
    engine.updateTicker(patch);
  });

  socket.on('broadcast:qr', (patch: Record<string, unknown>) => {
    engine.updateQrOverlay(patch);
  });

  socket.on('broadcast:sparkle', () => {
    engine.triggerSparkleBurst();
  });

  socket.on('broadcast:stageAlert', (patch: Record<string, unknown>) => {
    engine.updateStageAlert(patch);
  });

  socket.on('broadcast:countdownConfig', (patch: Record<string, unknown>) => {
    engine.configureCountdown(patch);
  });

  socket.on('broadcast:countdownStart', (durationSeconds?: number) => {
    engine.startCountdown(typeof durationSeconds === 'number' ? durationSeconds : undefined);
  });

  socket.on('broadcast:countdownPause', () => {
    engine.pauseCountdown();
  });

  socket.on('broadcast:countdownResume', () => {
    engine.resumeCountdown();
  });

  socket.on('broadcast:countdownReset', (durationSeconds?: number) => {
    engine.resetCountdown(typeof durationSeconds === 'number' ? durationSeconds : undefined);
  });

  socket.on('broadcast:rundownActive', (payload: { serviceId: number | null; segmentId: number | null }) => {
    engine.setActiveRundown(payload.serviceId ?? null, payload.segmentId ?? null);
  });

  // Cross-Platform iPhone (Safari HTTPS) & Android Chrome Wireless Camera Stream
  socket.on(
    'camera:pushFrame',
    (
      payload: {
        slot?: string;
        width?: number;
        height?: number;
        deviceName?: string;
        jpeg?: ArrayBuffer | Buffer | Uint8Array;
      },
      ack?: () => void
    ) => {
      const slot = String(payload?.slot || '');
      if (isValidCamSlot(slot) && payload?.jpeg) {
        const buf = Buffer.isBuffer(payload.jpeg)
          ? payload.jpeg
          : Buffer.from(payload.jpeg as ArrayBuffer);
        pushFrameBuffer(
          slot,
          buf,
          {
            width: Number(payload.width || 1280),
            height: Number(payload.height || 720),
            deviceName: String(payload.deviceName || `Phone Cam ${slot}`).slice(0, 48),
          },
          (connectedSlot, deviceName) => {
            const mjpegUrl = `/api/camera-stream/${connectedSlot}/mjpeg`;
            const cur = engine.getState().cameras.channels[connectedSlot];
            if (!cur || cur.streamUrl !== mjpegUrl) {
              engine.updateCameraChannel(connectedSlot, {
                streamUrl: mjpegUrl,
                name: cur?.name || deviceName,
              });
            }
            io.emit('camera:relayStatus', getCameraRelayStatus());
            addLog('info', 'cameras', `${deviceName} paired wirelessly to Camera ${connectedSlot} (HTTPS Web Camera)`);
          }
        );
      }
      if (typeof ack === 'function') ack();
    }
  );

  // === HARDWARE-ACCELERATED LAN WEBRTC CAMERA SIGNALING (1080p 30/60fps, ~30ms latency) ===
  socket.on(
    'webrtc:broadcasterJoin',
    (payload: { slot?: string; width?: number; height?: number; fps?: number; deviceName?: string }) => {
      const slot = String(payload?.slot || '');
      if (!isValidCamSlot(slot)) return;
      clearWebRtcBroadcasterBySocketId(socket.id);
      const deviceName = String(payload?.deviceName || `Phone HD Cam ${slot}`).slice(0, 48);
      setWebRtcBroadcaster(slot, socket.id, {
        width: Number(payload?.width || 1920),
        height: Number(payload?.height || 1080),
        fps: Number(payload?.fps || 30),
        deviceName,
      });

      const webrtcUrl = `webrtc://cam/${slot}`;
      const cur = engine.getState().cameras.channels[slot];
      if (!cur || cur.streamUrl !== webrtcUrl) {
        engine.updateCameraChannel(slot, { streamUrl: webrtcUrl });
      }
      io.emit('camera:relayStatus', getCameraRelayStatus());
      // Notify any viewers already waiting on this slot to connect immediately
      io.emit('webrtc:broadcasterReady', { slot, broadcasterId: socket.id });
      addLog(
        'info',
        'cameras',
        `${deviceName} streaming WebRTC HD (${payload?.width || 1920}×${payload?.height || 1080} @ ${payload?.fps || 30}fps) on Cam ${slot}`
      );
    }
  );

  socket.on('webrtc:broadcasterStats', (payload: { slot?: string; width?: number; height?: number; fps?: number }) => {
    const slot = String(payload?.slot || '');
    if (!isValidCamSlot(slot)) return;
    if (getWebRtcBroadcasterSocketId(slot) === socket.id) {
      setWebRtcBroadcaster(slot, socket.id, {
        width: Number(payload?.width || 1920),
        height: Number(payload?.height || 1080),
        fps: Number(payload?.fps || 30),
      });
    }
  });

  socket.on('webrtc:watch', (payload: { slot?: string }) => {
    const slot = String(payload?.slot || '');
    if (!isValidCamSlot(slot)) return;
    const broadcasterId = getWebRtcBroadcasterSocketId(slot);
    if (broadcasterId) {
      io.to(broadcasterId).emit('webrtc:watcherJoined', { watcherId: socket.id, slot });
    }
  });

  socket.on('webrtc:unwatch', (payload: { slot?: string }) => {
    const slot = String(payload?.slot || '');
    if (!isValidCamSlot(slot)) return;
    const broadcasterId = getWebRtcBroadcasterSocketId(slot);
    if (broadcasterId) {
      io.to(broadcasterId).emit('webrtc:watcherLeft', { watcherId: socket.id, slot });
    }
  });

  socket.on('webrtc:offer', (payload: { to: string; slot: string; sdp: unknown }) => {
    if (payload?.to) {
      io.to(payload.to).emit('webrtc:offer', { from: socket.id, slot: payload.slot, sdp: payload.sdp });
    }
  });

  socket.on('webrtc:answer', (payload: { to: string; slot: string; sdp: unknown }) => {
    if (payload?.to) {
      io.to(payload.to).emit('webrtc:answer', { from: socket.id, slot: payload.slot, sdp: payload.sdp });
    }
  });

  socket.on('webrtc:ice', (payload: { to: string; slot: string; candidate: unknown }) => {
    if (payload?.to) {
      io.to(payload.to).emit('webrtc:ice', {
        from: socket.id,
        slot: payload.slot,
        candidate: payload.candidate,
      });
    }
  });

  socket.on('disconnect', () => {
    // Clean up if a WebRTC camera broadcaster disconnected
    const cleared = clearWebRtcBroadcasterBySocketId(socket.id);
    if (cleared.length > 0) {
      io.emit('camera:relayStatus', getCameraRelayStatus());
    }
    // Notify active camera broadcasters in case a viewer left
    for (const s of ['1', '2', '3'] as const) {
      const bId = getWebRtcBroadcasterSocketId(s);
      if (bId && bId !== socket.id) {
        io.to(bId).emit('webrtc:watcherLeft', { watcherId: socket.id, slot: s });
      }
    }
    // Disconnecting an operator dashboard NEVER clears or alters live renderer state.
    void role;
  });
});

// ================= REST API ROUTES =================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    connectedClients: io.engine.clientsCount,
    obsConnected: obsService.getStatus().connected,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/state', (_req, res) => {
  res.json(engine.getState());
});

app.get('/api/network', (_req, res) => {
  res.json(getNetworkInfo());
});

app.get('/api/logs', (req, res) => {
  const limit = Math.min(300, Math.max(10, Number(req.query.limit || 100)));
  res.json(getLogs(limit));
});

// --- Settings ---
app.get('/api/settings', (_req, res) => {
  res.json(getAppSettings());
});

app.put('/api/settings', (req, res) => {
  const current = getAppSettings();
  const incoming = req.body as Partial<AppSettings>;
  const merged: AppSettings = {
    ...current,
    ...incoming,
    lowerThirdStyle: {
      ...current.lowerThirdStyle,
      ...(incoming.lowerThirdStyle || {}),
    },
    scriptureStyle: {
      ...current.scriptureStyle,
      ...(incoming.scriptureStyle || {}),
    },
    livestreamLyricsStyle: {
      ...current.livestreamLyricsStyle,
      ...(incoming.livestreamLyricsStyle || {}),
    },
    sanctuaryLyricsStyle: {
      ...current.sanctuaryLyricsStyle,
      ...(incoming.sanctuaryLyricsStyle || {}),
    },
    stageDisplayStyle: {
      ...current.stageDisplayStyle,
      ...(incoming.stageDisplayStyle || {}),
    },
    programBackdropStyle: {
      ...(current.programBackdropStyle || {
        type: 'live-matte',
        baseColor: '#0d0b09',
        accentColor: '#CFAF78',
        mediaUrl: '/media/files/thanksgiving-sunrise.jpg',
        mediaOpacity: 42,
        mediaBlur: 8,
        motif: 'silk-waves',
        motifOpacity: 24,
        accentBorders: true,
      }),
      ...(incoming.programBackdropStyle || {}),
    },
    obsConfig: {
      ...current.obsConfig,
      ...(incoming.obsConfig || {}),
    },
  };
  saveAppSettings(merged);
  io.emit('settings:updated', merged);
  addLog('info', 'settings', 'Updated broadcast studio settings');
  res.json(merged);
});

// --- Real-Time Multi-Laptop Library Sync & Peer-to-Peer SQLite Merge ---
let peerSyncInProgress = false;
let peerSyncLastAt: string | null = null;
let peerSyncLastOk: boolean | null = null;
let peerSyncLastMessage = 'Ready';
let peerPushTimer: NodeJS.Timeout | null = null;

function normalizePeerBaseUrl(raw?: string): string {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `http://${s}`;
}

async function fetchJsonWithTimeout(url: string, init?: RequestInit, timeoutMs = 4500): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...init, signal: ctrl.signal });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`HTTP ${resp.status}${txt ? `: ${txt.slice(0, 120)}` : ''}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function summarizeSyncCounts(res: {
  addedSongs: number;
  updatedSongs: number;
  deletedSongs: number;
  addedGraphics: number;
  updatedGraphics: number;
  addedScriptures: number;
  addedServices: number;
  updatedServices: number;
}): string {
  const parts: string[] = [];
  if (res.addedSongs) parts.push(`+${res.addedSongs} songs`);
  if (res.updatedSongs) parts.push(`~${res.updatedSongs} songs updated`);
  if (res.deletedSongs) parts.push(`-${res.deletedSongs} songs`);
  if (res.addedGraphics || res.updatedGraphics) {
    parts.push(`${res.addedGraphics + res.updatedGraphics} graphics`);
  }
  if (res.addedScriptures) parts.push(`+${res.addedScriptures} scriptures`);
  if (res.addedServices || res.updatedServices) {
    parts.push(`${res.addedServices + res.updatedServices} rundowns`);
  }
  return parts.length > 0 ? parts.join(', ') : 'Already up to date';
}

async function runTwoWayPeerSync(overridePeerUrl?: string, silent = false): Promise<{
  ok: boolean;
  message: string;
  pulled?: ReturnType<typeof mergeSyncSnapshot>;
  pushed?: ReturnType<typeof mergeSyncSnapshot>;
}> {
  const cfg = getAppSettings().peerSync;
  const peerBase = normalizePeerBaseUrl(overridePeerUrl ?? cfg?.peerUrl);
  if (!peerBase) {
    return { ok: false, message: 'Enter the other laptop address (e.g. http://192.168.1.50:3000) first.' };
  }
  if (peerSyncInProgress) {
    return { ok: true, message: 'Sync already in progress...' };
  }
  peerSyncInProgress = true;
  try {
    // 1. Pull snapshot from peer laptop & merge locally
    const remoteSnap = await fetchJsonWithTimeout(`${peerBase}/api/sync/snapshot`);
    const pulled = mergeSyncSnapshot(remoteSnap);
    if (pulled.changed) {
      io.emit('library:changed', { entity: 'all', action: 'peer-pull', ts: Date.now() });
    }

    // 2. Push our updated snapshot to peer laptop so BOTH laptops are 100% identical
    const localSnap = getSyncSnapshot();
    const pushed = await fetchJsonWithTimeout(`${peerBase}/api/sync/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(localSnap),
    });

    const msg = `Synced with ${peerBase} • Pulled: ${summarizeSyncCounts(pulled)} • Pushed: ${summarizeSyncCounts(pushed)}`;
    peerSyncLastAt = new Date().toISOString();
    peerSyncLastOk = true;
    peerSyncLastMessage = msg;
    if (!silent || pulled.changed || pushed?.changed) {
      addLog('info', 'sync', msg);
    }
    return { ok: true, message: msg, pulled, pushed };
  } catch (err: unknown) {
    const errMsg = `Could not reach ${peerBase}: ${err instanceof Error ? err.message : String(err)}`;
    peerSyncLastAt = new Date().toISOString();
    peerSyncLastOk = false;
    peerSyncLastMessage = errMsg;
    if (!silent) addLog('warn', 'sync', errMsg);
    return { ok: false, message: errMsg };
  } finally {
    peerSyncInProgress = false;
  }
}

function schedulePeerPush() {
  const cfg = getAppSettings().peerSync;
  if (!cfg?.autoSync || !normalizePeerBaseUrl(cfg.peerUrl)) return;
  if (peerPushTimer) clearTimeout(peerPushTimer);
  peerPushTimer = setTimeout(() => {
    void runTwoWayPeerSync(undefined, true);
  }, 1200);
}

function notifyLibraryChanged(
  entity: LibraryEntity,
  action: string,
  id?: number,
  skipPeerPush = false
) {
  io.emit('library:changed', { entity, action, id, ts: Date.now() });
  if (!skipPeerPush) {
    schedulePeerPush();
  }
}

// Background peer auto-sync polling loop (when Dual-Server Auto-Sync is enabled in Settings)
let lastAutoPollAt = 0;
setInterval(() => {
  const cfg = getAppSettings().peerSync;
  if (!cfg?.autoSync) return;
  const peerBase = normalizePeerBaseUrl(cfg.peerUrl);
  if (!peerBase) return;
  const intervalMs = Math.max(5, Number(cfg.intervalSec || 10)) * 1000;
  if (Date.now() - lastAutoPollAt < intervalMs) return;
  lastAutoPollAt = Date.now();
  void runTwoWayPeerSync(peerBase, true);
}, 3000);

app.get('/api/sync/snapshot', (_req, res) => {
  res.json(getSyncSnapshot());
});

app.post('/api/sync/merge', (req, res) => {
  try {
    const merged = mergeSyncSnapshot(req.body || {});
    if (merged.changed) {
      notifyLibraryChanged('all', 'peer-merge', undefined, true);
      addLog('info', 'sync', `Received peer sync: ${summarizeSyncCounts(merged)}`);
    }
    res.json(merged);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Sync merge failed' });
  }
});

app.post('/api/sync/now', async (req, res) => {
  const overrideUrl = typeof req.body?.peerUrl === 'string' ? req.body.peerUrl : undefined;
  const result = await runTwoWayPeerSync(overrideUrl, false);
  res.status(result.ok ? 200 : 502).json(result);
});

app.get('/api/sync/status', (_req, res) => {
  const cfg = getAppSettings().peerSync || { peerUrl: '', autoSync: false, intervalSec: 10 };
  const status: PeerSyncStatus = {
    peerUrl: cfg.peerUrl || '',
    autoSync: Boolean(cfg.autoSync),
    intervalSec: Number(cfg.intervalSec || 10),
    syncing: peerSyncInProgress,
    lastSyncAt: peerSyncLastAt,
    lastSyncOk: peerSyncLastOk,
    lastSyncMessage: peerSyncLastMessage,
  };
  res.json(status);
});

// --- Songs / Lyrics ---
app.get('/api/songs', (req, res) => {
  res.json(listSongs(String(req.query.q || '')));
});

app.get('/api/songs/:id', (req, res) => {
  const song = getSongById(Number(req.params.id));
  if (!song) return res.status(404).json({ error: 'Song not found' });
  res.json(song);
});

app.post('/api/songs', (req, res) => {
  const { title, artist, keySignature, tempo, tags, sections } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Song title is required' });
  }
  const created = createSong({
    title: String(title),
    artist: String(artist || ''),
    keySignature: String(keySignature || ''),
    tempo: String(tempo || ''),
    tags: String(tags || ''),
    sections: Array.isArray(sections) ? sections : [],
  });
  addLog('info', 'lyrics', `Created song "${created.title}"`);
  notifyLibraryChanged('songs', 'created', created.id);
  res.status(201).json(created);
});

app.put('/api/songs/:id', (req, res) => {
  const updated = updateSong(Number(req.params.id), req.body);
  if (!updated) return res.status(404).json({ error: 'Song not found' });
  addLog('info', 'lyrics', `Updated song "${updated.title}"`);
  notifyLibraryChanged('songs', 'updated', updated.id);
  res.json(updated);
});

app.delete('/api/songs/:id', (req, res) => {
  const id = Number(req.params.id);
  const ok = deleteSong(id);
  if (!ok) return res.status(404).json({ error: 'Song not found' });
  addLog('warn', 'lyrics', `Deleted song #${id}`);
  notifyLibraryChanged('songs', 'deleted', id);
  res.json({ deleted: true });
});

// --- Smart Online Lyrics Search & YouTube URL Extractor ---
app.get('/api/lyrics/search-online', async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (!query || query.length < 2) {
    return res.status(400).json({ error: 'Enter a song title, artist, or paste a YouTube link.' });
  }
  try {
    const data = await smartSearchLyrics(query);
    res.json(data);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lyrics search failed.' });
  }
});

app.post('/api/lyrics/from-youtube', async (req, res) => {
  const url = String(req.body?.url || req.body?.videoId || '').trim();
  if (!url) {
    return res.status(400).json({ error: 'Paste a YouTube song link first.' });
  }
  try {
    const data = await extractLyricsFromYouTubeUrl(url);
    addLog(
      'info',
      'lyrics',
      `YouTube lyrics scan: "${data.youtubeMeta?.title || url}" (${data.results.length} sources found)`
    );
    res.json(data);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not extract lyrics from YouTube.' });
  }
});

// --- Presentations (PDF) ---
app.get('/api/presentations', (_req, res) => {
  res.json(listPresentations());
});

app.post('/api/presentations/upload', pdfUpload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'PowerPoint (.pptx) or PDF (.pdf) file is required' });
  }
  try {
    const ext = path.extname(req.file.filename).toLowerCase();
    const isPptx = ext === '.pptx';
    const title =
      String(req.body.title || '').trim() ||
      path.basename(req.file.originalname, path.extname(req.file.originalname));

    if (isPptx) {
      const folderSlug = `pptx-${path.basename(req.file.filename, '.pptx')}`;
      const parsed = await parsePptxFile(req.file.path, folderSlug);
      const pres = createPresentation({
        title,
        filename: req.file.filename,
        fileUrl: `/media/presentations/${req.file.filename}`,
        format: 'pptx',
        pageCount: parsed.slideCount,
        fileSize: req.file.size,
      });
      savePptxSlidesBulk(pres.id, parsed.slides);
      addLog('info', 'presentations', `Imported editable PPTX "${pres.title}" (${parsed.slideCount} slides)`);
      notifyLibraryChanged('presentations', 'created', pres.id);
      return res.status(201).json({ ...pres, slides: parsed.slides });
    }

    const pageCount = Math.max(1, Number(req.body.pageCount || 1));
    const pres = createPresentation({
      title,
      filename: req.file.filename,
      fileUrl: `/media/presentations/${req.file.filename}`,
      format: 'pdf',
      pageCount,
      fileSize: req.file.size,
    });
    addLog('info', 'presentations', `Uploaded PDF presentation "${pres.title}"`);
    notifyLibraryChanged('presentations', 'created', pres.id);
    res.status(201).json(pres);
  } catch (err: unknown) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to import presentation file.',
    });
  }
});

app.put('/api/presentations/:id', (req, res) => {
  const updated = updatePresentation(Number(req.params.id), {
    title: req.body.title,
    pageCount: req.body.pageCount !== undefined ? Number(req.body.pageCount) : undefined,
  });
  if (!updated) return res.status(404).json({ error: 'Presentation not found' });
  notifyLibraryChanged('presentations', 'updated', updated.id);
  res.json(updated);
});

app.delete('/api/presentations/:id', (req, res) => {
  const existing = deletePresentation(Number(req.params.id));
  if (!existing) return res.status(404).json({ error: 'Presentation not found' });
  const filePath = path.join(PRESENTATIONS_DIR, path.basename(existing.filename));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore disk cleanup failure
    }
  }
  if (existing.format === 'pptx') {
    const assetDir = path.join(
      PRESENTATIONS_DIR,
      `pptx-${path.basename(existing.filename, '.pptx')}`
    );
    if (fs.existsSync(assetDir)) {
      try {
        fs.rmSync(assetDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup failure
      }
    }
  }
  const cur = engine.getState();
  if (cur.presentation.presentationId === existing.id) {
    engine.updatePresentation({
      visible: false,
      presentationId: null,
      title: '',
      fileUrl: null,
      currentPage: 1,
      totalPages: 1,
      blackScreen: false,
      tweak: null,
    });
  }
  addLog('warn', 'presentations', `Deleted presentation "${existing.title}"`);
  notifyLibraryChanged('presentations', 'deleted', existing.id);
  res.json({ deleted: true });
});

app.get('/api/presentations/:id/tweaks', (req, res) => {
  res.json(getSlideTweaks(Number(req.params.id)));
});

app.put('/api/presentations/:id/tweaks/:page', (req, res) => {
  const presentationId = Number(req.params.id);
  const pageNumber = Math.max(1, Number(req.params.page));
  const saved = saveSlideTweak({
    presentationId,
    pageNumber,
    overlayText: String(req.body.overlayText || ''),
    overlaySubtext: String(req.body.overlaySubtext || ''),
    position: req.body.position === 'top' || req.body.position === 'center' ? req.body.position : 'bottom',
    textColor: String(req.body.textColor || '#FFFFFF'),
    backgroundColor: String(req.body.backgroundColor || '#0D0D10'),
    backgroundOpacity: Math.max(0, Math.min(100, Number(req.body.backgroundOpacity ?? 88))),
    fontSize: Math.max(20, Math.min(72, Number(req.body.fontSize ?? 38))),
    zoom: Math.max(1, Math.min(1.4, Number(req.body.zoom ?? 1))),
    replaceMode: Boolean(req.body.replaceMode),
  });
  // If this exact slide is currently live, push the tweak live immediately!
  const cur = engine.getState();
  if (
    cur.presentation.visible &&
    cur.presentation.presentationId === presentationId &&
    cur.presentation.currentPage === pageNumber
  ) {
    engine.updatePresentation({ tweak: saved });
  }
  notifyLibraryChanged('presentations', 'updated', presentationId);
  res.json(saved);
});

app.delete('/api/presentations/:id/tweaks/:page', (req, res) => {
  const presentationId = Number(req.params.id);
  const pageNumber = Number(req.params.page);
  deleteSlideTweak(presentationId, pageNumber);
  const cur = engine.getState();
  if (
    cur.presentation.presentationId === presentationId &&
    cur.presentation.currentPage === pageNumber
  ) {
    engine.updatePresentation({ tweak: null });
  }
  res.json({ deleted: true });
});

// --- Editable PPTX Slides Endpoints ---
app.get('/api/presentations/:id/slides', (req, res) => {
  res.json(getPptxSlides(Number(req.params.id)));
});

app.put('/api/presentations/:id/slides/:page', (req, res) => {
  const presentationId = Number(req.params.id);
  const pageNumber = Math.max(1, Number(req.params.page));
  const slidePayload = {
    pageNumber,
    backgroundColor: String(req.body.backgroundColor || '#111114'),
    backgroundImageUrl: req.body.backgroundImageUrl ? String(req.body.backgroundImageUrl) : null,
    elements: Array.isArray(req.body.elements) ? req.body.elements : [],
  };
  const saved = savePptxSlide(presentationId, slidePayload);
  const cur = engine.getState();
  if (
    cur.presentation.visible &&
    cur.presentation.presentationId === presentationId &&
    cur.presentation.currentPage === pageNumber
  ) {
    engine.updatePresentation({ pptxSlide: saved });
  }
  notifyLibraryChanged('presentations', 'updated', presentationId);
  res.json(saved);
});

app.post('/api/presentations/:id/slides', (req, res) => {
  const presentationId = Number(req.params.id);
  const existing = getPptxSlides(presentationId);
  const nextPage = existing.length + 1;
  const newSlide = {
    pageNumber: nextPage,
    backgroundColor: String(req.body?.backgroundColor || '#111114'),
    backgroundImageUrl: req.body?.backgroundImageUrl ? String(req.body.backgroundImageUrl) : null,
    elements: Array.isArray(req.body?.elements)
      ? req.body.elements
      : [
          {
            id: `s${nextPage}-txt-${Date.now()}`,
            type: 'text' as const,
            x: 10,
            y: 32,
            w: 80,
            h: 32,
            text: 'New Slide Title',
            fontSize: 68,
            fontWeight: 'bold' as const,
            fontStyle: 'normal' as const,
            color: '#FFFFFF',
            align: 'center' as const,
          },
        ],
  };
  const all = [...existing, newSlide];
  savePptxSlidesBulk(presentationId, all);
  notifyLibraryChanged('presentations', 'updated', presentationId);
  res.status(201).json({ slide: newSlide, slides: all });
});

app.delete('/api/presentations/:id/slides/:page', (req, res) => {
  const presentationId = Number(req.params.id);
  const pageNumber = Number(req.params.page);
  const existing = getPptxSlides(presentationId);
  const remaining = existing.filter((s) => s.pageNumber !== pageNumber);
  if (remaining.length === 0) {
    return res.status(400).json({ error: 'Cannot delete the last slide in a deck.' });
  }
  savePptxSlidesBulk(presentationId, remaining);
  const updated = getPptxSlides(presentationId);
  notifyLibraryChanged('presentations', 'updated', presentationId);
  res.json({ slides: updated });
});

app.post('/api/presentations/:id/reparse', async (req, res) => {
  const pres = getPresentationById(Number(req.params.id));
  if (!pres || pres.format !== 'pptx') {
    return res.status(404).json({ error: 'PPTX presentation not found.' });
  }
  const filePath = path.join(PRESENTATIONS_DIR, path.basename(pres.filename));
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Original .pptx file is no longer on disk.' });
  }
  try {
    const folderSlug = `pptx-${path.basename(pres.filename, '.pptx')}`;
    const parsed = await parsePptxFile(filePath, folderSlug);
    savePptxSlidesBulk(pres.id, parsed.slides);
    const cur = engine.getState();
    if (cur.presentation.presentationId === pres.id) {
      const liveSlide =
        parsed.slides.find((s) => s.pageNumber === cur.presentation.currentPage) ||
        parsed.slides[0] ||
        null;
      engine.updatePresentation({ pptxSlide: liveSlide, totalPages: parsed.slideCount });
    }
    addLog('info', 'presentations', `Re-synced original PPTX artwork & text for "${pres.title}"`);
    notifyLibraryChanged('presentations', 'updated', pres.id);
    res.json({ slides: parsed.slides });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to re-parse PPTX.' });
  }
});

// --- Scripture ---
app.get('/api/scripture/stats', (req, res) => {
  const translation = req.query.translation ? String(req.query.translation) : undefined;
  res.json(getScriptureStats(translation));
});

app.get('/api/scripture/quick', (req, res) => {
  const ref = String(req.query.ref || req.query.q || '').trim();
  const translation = String(req.query.translation || 'KJV');
  const bilingual = req.query.bilingual === '1' || req.query.bilingual === 'true';
  const result = lookupQuickScripture(ref, translation, bilingual);
  if ('error' in result) {
    return res.status(404).json(result);
  }
  res.json(result);
});

app.get('/api/scripture/parallel', (req, res) => {
  const book = String(req.query.book || '').trim();
  const chapter = Number(req.query.chapter || 1);
  const startVerse = Number(req.query.start || 1);
  const endVerse = Number(req.query.end || startVerse);
  const toTranslation = String(req.query.to || 'Bisaya');
  if (!book) return res.status(400).json({ error: 'book is required' });
  const result = lookupParallelVerses({ book, chapter, startVerse, endVerse, toTranslation });
  if (!result) return res.status(404).json({ error: 'Parallel passage not found' });
  res.json(result);
});

app.get('/api/scripture/chapters', (req, res) => {
  const translation = String(req.query.translation || 'KJV');
  const book = String(req.query.book || '');
  res.json(getScriptureChapters(translation, book));
});

app.get('/api/scripture/verses', (req, res) => {
  const translation = String(req.query.translation || 'KJV');
  const book = String(req.query.book || '');
  const chapter = Number(req.query.chapter || 1);
  res.json(getScriptureVerses(translation, book, chapter));
});

app.get('/api/scripture/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  const translation = String(req.query.translation || 'KJV');
  if (!q) return res.json([]);
  res.json(searchScripture(q, translation));
});

app.post('/api/scripture/import', (req, res) => {
  const { verses } = req.body;
  if (!Array.isArray(verses) || verses.length === 0) {
    return res.status(400).json({ error: 'Provide an array of { translation, book, chapter, verse, text } entries.' });
  }
  const count = importScriptureVerses(verses);
  addLog('info', 'scripture', `Imported ${count} scripture verses into local SQLite database`);
  res.json({ imported: count, stats: getScriptureStats() });
});

app.get('/api/scripture/saved', (_req, res) => {
  res.json(listSavedScriptures());
});

app.post('/api/scripture/saved', (req, res) => {
  const { reference, book, chapter, verseRange, translation, text, displayMode } = req.body;
  if (!reference || !text) {
    return res.status(400).json({ error: 'Reference and text are required' });
  }
  const saved = createSavedScripture({
    reference: String(reference),
    book: String(book || ''),
    chapter: Number(chapter || 1),
    verseRange: String(verseRange || '1'),
    translation: String(translation || 'KJV'),
    text: String(text),
    displayMode: displayMode === 'fullscreen' ? 'fullscreen' : 'lower-third',
  });
  notifyLibraryChanged('scriptures', 'created', saved.id);
  res.status(201).json(saved);
});

app.delete('/api/scripture/saved/:id', (req, res) => {
  const id = Number(req.params.id);
  const ok = deleteSavedScripture(id);
  if (!ok) return res.status(404).json({ error: 'Saved scripture not found' });
  notifyLibraryChanged('scriptures', 'deleted', id);
  res.json({ deleted: true });
});

// --- Graphics Templates ---
app.get('/api/graphics', (_req, res) => {
  res.json(listGraphicsTemplates());
});

app.post('/api/graphics', (req, res) => {
  const { name, type, fields, backgroundUrl, transition } = req.body;
  if (!name || !type) {
    return res.status(400).json({ error: 'Name and graphic type are required' });
  }
  const created = createGraphicTemplate({
    name: String(name),
    type,
    fields: fields || {},
    backgroundUrl: backgroundUrl || null,
    transition: transition || 'fade',
  });
  addLog('info', 'graphics', `Created graphic template "${created.name}"`);
  notifyLibraryChanged('graphics', 'created', created.id);
  res.status(201).json(created);
});

app.put('/api/graphics/:id', (req, res) => {
  const updated = updateGraphicTemplate(Number(req.params.id), req.body);
  if (!updated) return res.status(404).json({ error: 'Graphic template not found' });
  notifyLibraryChanged('graphics', 'updated', updated.id);
  res.json(updated);
});

app.delete('/api/graphics/:id', (req, res) => {
  const id = Number(req.params.id);
  const ok = deleteGraphicTemplate(id);
  if (!ok) return res.status(404).json({ error: 'Graphic template not found' });
  notifyLibraryChanged('graphics', 'deleted', id);
  res.json({ deleted: true });
});

// --- Media Library ---
app.get('/api/media', (req, res) => {
  const category = req.query.category ? String(req.query.category) : undefined;
  const search = req.query.q ? String(req.query.q) : undefined;
  res.json(listMediaAssets(category, search));
});

app.post('/api/media/upload', mediaUpload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'File upload is required' });
  }
  const ext = path.extname(req.file.originalname).toLowerCase();
  const category = detectMediaCategory(req.file.mimetype, ext, req.body.category);
  const name =
    String(req.body.name || '').trim() ||
    path.basename(req.file.originalname, ext);
  const folder = String(req.body.folder || 'General').trim() || 'General';

  const asset = createMediaAsset({
    name,
    originalName: req.file.originalname,
    filename: req.file.filename,
    fileUrl: `/media/files/${req.file.filename}`,
    mimeType: req.file.mimetype,
    category,
    folder,
    fileSize: req.file.size,
  });
  addLog('info', 'media', `Uploaded media "${asset.name}" (${asset.category})`);
  notifyLibraryChanged('media', 'created', asset.id);
  res.status(201).json(asset);
});

app.put('/api/media/:id', (req, res) => {
  const updated = updateMediaAsset(Number(req.params.id), req.body);
  if (!updated) return res.status(404).json({ error: 'Media asset not found' });
  notifyLibraryChanged('media', 'updated', updated.id);
  res.json(updated);
});

app.delete('/api/media/:id', (req, res) => {
  const existing = deleteMediaAsset(Number(req.params.id));
  if (!existing) return res.status(404).json({ error: 'Media asset not found' });
  const filePath = path.join(MEDIA_DIR, path.basename(existing.filename));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
  addLog('warn', 'media', `Deleted media "${existing.name}"`);
  notifyLibraryChanged('media', 'deleted', existing.id);
  res.json({ deleted: true });
});

// --- Service Rundowns ---
app.get('/api/services', (_req, res) => {
  res.json(listServices());
});

app.post('/api/services', (req, res) => {
  if (!req.body.title || !String(req.body.title).trim()) {
    return res.status(400).json({ error: 'Service title is required' });
  }
  const svc = createService(req.body);
  addLog('info', 'planner', `Created service "${svc.title}"`);
  notifyLibraryChanged('services', 'created', svc.id);
  res.status(201).json(svc);
});

app.put('/api/services/:id', (req, res) => {
  const updated = updateService(Number(req.params.id), req.body);
  if (!updated) return res.status(404).json({ error: 'Service not found' });
  notifyLibraryChanged('services', 'updated', updated.id);
  res.json(updated);
});

app.delete('/api/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const ok = deleteService(id);
  if (!ok) return res.status(404).json({ error: 'Service not found' });
  notifyLibraryChanged('services', 'deleted', id);
  res.json({ deleted: true });
});

app.post('/api/services/:id/segments', (req, res) => {
  const svc = getServiceById(Number(req.params.id));
  if (!svc) return res.status(404).json({ error: 'Service not found' });
  const seg = addRundownSegment(svc.id, {
    title: String(req.body.title || 'New Segment'),
    segmentType: req.body.segmentType || 'note',
    durationMinutes: Number(req.body.durationMinutes || 5),
    notes: String(req.body.notes || ''),
    linkedId: req.body.linkedId ?? null,
    linkedMeta: req.body.linkedMeta ?? null,
  });
  notifyLibraryChanged('services', 'updated', svc.id);
  res.status(201).json(seg);
});

app.put('/api/segments/:segmentId', (req, res) => {
  const updated = updateRundownSegment(Number(req.params.segmentId), req.body);
  if (!updated) return res.status(404).json({ error: 'Segment not found' });
  notifyLibraryChanged('services', 'updated');
  res.json(updated);
});

app.post('/api/services/:id/reorder', (req, res) => {
  const { segmentIds } = req.body;
  if (!Array.isArray(segmentIds)) {
    return res.status(400).json({ error: 'segmentIds array required' });
  }
  const segments = reorderRundownSegments(Number(req.params.id), segmentIds.map(Number));
  notifyLibraryChanged('services', 'updated', Number(req.params.id));
  res.json(segments);
});

app.delete('/api/segments/:segmentId', (req, res) => {
  const ok = deleteRundownSegment(Number(req.params.segmentId));
  if (!ok) return res.status(404).json({ error: 'Segment not found' });
  notifyLibraryChanged('services', 'updated');
  res.json({ deleted: true });
});

// --- OBS WebSocket Control (REAL OBS ONLY — NEVER SIMULATED) ---
app.get('/api/obs/status', (_req, res) => {
  res.json(obsService.getStatus());
});

app.post('/api/obs/connect', async (req, res) => {
  const settings = getAppSettings();
  const cfg = {
    host: String(req.body.host ?? settings.obsConfig.host ?? '127.0.0.1'),
    port: Number(req.body.port ?? settings.obsConfig.port ?? 4455),
    password: String(req.body.password ?? settings.obsConfig.password ?? ''),
    autoConnect: Boolean(req.body.autoConnect ?? settings.obsConfig.autoConnect),
  };
  saveAppSettings({ ...settings, obsConfig: cfg });
  io.emit('settings:updated', getAppSettings());
  const status = await obsService.connect(cfg);
  res.json(status);
});

app.post('/api/obs/disconnect', async (_req, res) => {
  const status = await obsService.disconnect();
  res.json(status);
});

app.post('/api/obs/refresh', async (_req, res) => {
  const status = await obsService.refreshFullState();
  res.json(status);
});

app.post('/api/obs/scene', async (req, res) => {
  try {
    await obsService.setScene(String(req.body.sceneName));
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/source-visibility', async (req, res) => {
  try {
    await obsService.setSourceVisibility(
      String(req.body.sceneName),
      Number(req.body.sceneItemId),
      Boolean(req.body.enabled)
    );
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/audio-mute', async (req, res) => {
  try {
    await obsService.setInputMute(String(req.body.inputName), Boolean(req.body.muted));
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/audio-volume', async (req, res) => {
  try {
    const dbVal = Number(req.body.inputVolumeDb);
    if (!Number.isFinite(dbVal)) {
      return res.status(400).json({ error: 'Valid numeric dB volume is required.' });
    }
    await obsService.setInputVolumeDb(String(req.body.inputName), dbVal);
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/audio-sync', async (req, res) => {
  try {
    const inputName = String(req.body.inputName || '').trim();
    const offsetMs = Number(req.body.offsetMs);
    if (!inputName || !Number.isFinite(offsetMs)) {
      return res.status(400).json({ error: 'inputName and numeric offsetMs are required.' });
    }
    const applied = await obsService.setInputSyncOffsetMs(inputName, offsetMs);
    if (req.body.savePreset) {
      const curSettings = getAppSettings();
      const nextOffsets = { ...(curSettings.obsAudioSyncOffsets || {}), [inputName]: applied };
      const merged = saveAppSettings({ ...curSettings, obsAudioSyncOffsets: nextOffsets });
      io.emit('settings:updated', merged);
    }
    res.json({ ok: true, inputName, offsetMs: applied });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/stream', async (req, res) => {
  if (!req.body.confirmed) {
    return res.status(400).json({ error: 'Explicit operator confirmation is required to start or stop streaming.' });
  }
  try {
    if (req.body.action === 'start') {
      await obsService.startStream();
    } else if (req.body.action === 'stop') {
      await obsService.stopStream();
    } else {
      return res.status(400).json({ error: 'Invalid stream action' });
    }
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/record', async (req, res) => {
  try {
    if (req.body.action === 'start') {
      await obsService.startRecord();
    } else if (req.body.action === 'stop') {
      await obsService.stopRecord();
    } else {
      return res.status(400).json({ error: 'Invalid record action' });
    }
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/obs/performance', async (_req, res) => {
  try {
    res.json(await obsService.getPerformanceDiagnostics());
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/optimize', async (req, res) => {
  try {
    const result = await obsService.optimizeForSmoothPlayback({
      enableHwDecode: req.body?.enableHwDecode !== false,
      optimizeBrowserSources: req.body?.optimizeBrowserSources !== false,
      disableStudioMode: Boolean(req.body?.disableStudioMode),
      set30Fps: Boolean(req.body?.set30Fps),
    });
    const diagnostics = await obsService.getPerformanceDiagnostics();
    res.json({ ...result, diagnostics });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/auto-setup', async (req, res) => {
  try {
    const net = getNetworkInfo();
    const mode = req.body?.mode === 'full' ? 'full' : 'master';
    const result = await obsService.autoSetupScenes({
      baseUrl: net.localBaseUrl,
      mode,
      switchToMaster: req.body?.switchToMaster !== false,
    });
    res.json(result);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/obs/scene-collection/download', (_req, res) => {
  const net = getNetworkInfo();
  const payload = buildObsSceneCollectionJson(net.localBaseUrl);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="New-Life-Broadcast-Studio-OBS.json"');
  res.send(JSON.stringify(payload, null, 2));
});

// --- Church Reels & Highlight Studio ---
const reelVideoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, MEDIA_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.webm';
      const base = safeBasename(path.basename(file.originalname, ext));
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // up to 2 GB for full church service OBS recordings
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.mp4', '.mkv', '.mov', '.webm'].includes(ext) || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only video recordings (.mp4, .mkv, .mov, .webm) are supported.'));
    }
  },
});

app.get('/api/reels/status', async (req, res) => {
  try {
    const refresh = req.query.refresh === '1';
    res.json(await getReelEngineStatus(refresh));
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/reels/highlights', (req, res) => {
  const sourceFileUrl = req.query.source ? String(req.query.source) : undefined;
  res.json(listReelHighlights(sourceFileUrl));
});

app.post('/api/reels/highlights', (req, res) => {
  const cur = engine.getState();
  const autoQuote =
    String(req.body.quote || '').trim() ||
    (cur.lyrics.visible && !cur.lyrics.blank
      ? cur.lyrics.livestreamLines.join(' / ')
      : cur.scripture.visible
        ? `${cur.scripture.reference}: ${cur.scripture.text}`
        : '');
  const autoLabel =
    String(req.body.label || '').trim() ||
    (cur.lyrics.visible && !cur.lyrics.blank
      ? `Worship: ${cur.lyrics.songTitle}`
      : cur.scripture.visible
        ? `Scripture: ${cur.scripture.reference}`
        : 'Live Highlight Moment');
  const created = createReelHighlight({
    sourceFileUrl: String(req.body.sourceFileUrl || ''),
    timestampSec: Number(req.body.timestampSec || 0),
    durationSec: Number(req.body.durationSec || 30),
    kind: ['sermon-wisdom', 'worship-peak', 'manual', 'scripture'].includes(String(req.body.kind))
      ? req.body.kind
      : cur.lyrics.visible && !cur.lyrics.blank
        ? 'worship-peak'
        : cur.scripture.visible
          ? 'scripture'
          : 'manual',
    label: autoLabel,
    quote: autoQuote,
    score: Number(req.body.score ?? 88),
  });
  addLog('info', 'reels', `Bookmarked highlight "${created.label}"`);
  res.status(201).json(created);
});

app.delete('/api/reels/highlights/:id', (req, res) => {
  const ok = deleteReelHighlight(Number(req.params.id));
  if (!ok) return res.status(404).json({ error: 'Highlight not found' });
  res.json({ deleted: true });
});

app.post('/api/reels/highlights/clear', (req, res) => {
  clearReelHighlights(req.body?.sourceFileUrl ? String(req.body.sourceFileUrl) : undefined);
  res.json({ cleared: true });
});

app.post('/api/reels/upload-recording', reelVideoUpload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Video file upload is required.' });
  }
  try {
    const ext = path.extname(req.file.originalname).toLowerCase() || '.mp4';
    const name =
      String(req.body.name || '').trim() ||
      path.basename(req.file.originalname, ext);
    const asset = createMediaAsset({
      name,
      originalName: req.file.originalname,
      filename: req.file.filename,
      fileUrl: `/media/files/${req.file.filename}`,
      mimeType: req.file.mimetype || 'video/mp4',
      category: 'video',
      folder: 'Service Recordings',
      fileSize: req.file.size,
    });
    let probe = null;
    try {
      probe = await probeMediaFile(req.file.path);
    } catch {
      // probe optional
    }
    addLog('info', 'reels', `Imported service recording "${asset.name}" for Reels Studio`);
    res.status(201).json({ asset, probe });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/reels/analyze', async (req, res) => {
  try {
    const fileUrl = String(req.body.fileUrl || '').trim();
    const maxClips = Math.max(1, Math.min(8, Number(req.body.maxClips || 5)));
    const filePath = resolveStudioVideoPath(fileUrl);
    const result = await analyzeMediaHighlights(filePath, maxClips);
    // Persist only genuine, validated peaks (never fabricate highlights on quiet/empty clips)
    clearReelHighlights(fileUrl);
    const saved =
      result.highlights.length > 0
        ? result.highlights.map((h) =>
            createReelHighlight({
              sourceFileUrl: fileUrl,
              timestampSec: h.startSec,
              durationSec: Math.max(4, Number((h.endSec - h.startSec).toFixed(1))),
              kind: h.kind,
              label: h.label,
              quote: `Measured ${h.avgLufs} LUFS • ${h.kind === 'worship-peak' ? 'Sustained music / choir audio energy' : 'Vocal / speech audio energy peak'}`,
              score: h.score,
            })
          )
        : [];
    addLog(
      saved.length > 0 ? 'info' : 'warn',
      'reels',
      saved.length > 0
        ? `Analyzed recording (${Math.round(result.durationSec)}s) — found ${saved.length} audio energy peaks`
        : `Analyzed recording (${Math.round(result.durationSec)}s) — ${result.warning || '0 strong audio peaks detected'}`
    );
    res.json({ ...result, savedHighlights: saved });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/reels/track', async (req, res) => {
  try {
    const fileUrl = String(req.body.fileUrl || '').trim();
    const filePath = resolveStudioVideoPath(fileUrl);
    const startSec = Math.max(0, Number(req.body.startSec || 0));
    const endSec = Math.max(startSec + 1, Number(req.body.endSec || startSec + 25));
    const tracked = await trackPersonInClip(filePath, startSec, endSec);
    res.json(tracked);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/reels/transcribe', async (req, res) => {
  try {
    const fileUrl = String(req.body.fileUrl || '').trim();
    const filePath = resolveStudioVideoPath(fileUrl);
    const startSec = Math.max(0, Number(req.body.startSec || 0));
    const endSec = Math.max(startSec + 1, Number(req.body.endSec || startSec + 25));
    const language = typeof req.body.language === 'string' ? req.body.language : '';
    const result = await transcribeClipSpeech(filePath, startSec, endSec, language);
    addLog(
      'info',
      'reels',
      `Transcribed speech (${result.cues.length} subtitle cues via offline ${result.model})`
    );
    res.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog('error', 'reels', `Speech transcription failed: ${msg}`);
    res.status(400).json({ error: msg });
  }
});

app.get('/api/reels/projects', (_req, res) => {
  res.json(listReelProjects());
});

app.post('/api/reels/render', async (req, res) => {
  try {
    const sourceFileUrl = String(req.body.sourceFileUrl || '').trim();
    const secondAngleUrl = req.body.secondAngleUrl ? String(req.body.secondAngleUrl).trim() : '';
    const thirdAngleUrl = req.body.thirdAngleUrl ? String(req.body.thirdAngleUrl).trim() : '';
    const sourceFilePath = resolveStudioVideoPath(sourceFileUrl);
    const secondAngleFilePath = secondAngleUrl ? resolveStudioVideoPath(secondAngleUrl) : null;
    const thirdAngleFilePath = thirdAngleUrl ? resolveStudioVideoPath(thirdAngleUrl) : null;
    const motionTrack = req.body.motionTrack !== false;

    const orientation: ReelOrientation = ['9:16', '4:5', '1:1', '16:9'].includes(req.body.orientation)
      ? req.body.orientation
      : '9:16';
    const audioPreset: ReelAudioPreset = ['sermon-clarity', 'worship-full', 'raw'].includes(req.body.audioPreset)
      ? req.body.audioPreset
      : 'sermon-clarity';
    const cameraMode: ReelCameraMode = [
      'square-letterbox',
      'dynamic-3-angle',
      'dual-stack',
      'center-tight',
      'center-medium',
      'full-fit',
    ].includes(req.body.cameraMode)
      ? req.body.cameraMode
      : 'square-letterbox';
    const subtitleStyle: ReelSubtitleStyle = [
      'cinema-small-caps',
      'bold-modern',
      'editorial-serif',
      'minimal-pill',
      'worship-center',
    ].includes(req.body.subtitleStyle)
      ? req.body.subtitleStyle
      : 'cinema-small-caps';
    const introStyle: ReelIntroStyle = ['church-crest', 'editorial-title', 'none'].includes(req.body.introStyle)
      ? req.body.introStyle
      : 'none';
    const outroStyle: ReelOutroStyle = ['church-invite', 'scripture-card', 'none'].includes(req.body.outroStyle)
      ? req.body.outroStyle
      : 'none';
    const colorGrade: ReelColorGrade = ['moody-sermon', 'warm-sanctuary', 'clean-broadcast', 'natural'].includes(req.body.colorGrade)
      ? req.body.colorGrade
      : 'moody-sermon';

    const subtitles: ReelSubtitleCue[] = Array.isArray(req.body.subtitles)
      ? req.body.subtitles.map((c: Record<string, unknown>, idx: number) => ({
          id: String(c.id || `cue-${idx}`),
          startSec: Number(c.startSec || 0),
          endSec: Number(c.endSec || 3),
          text: String(c.text || ''),
        }))
      : [];

    const title = String(req.body.title || 'Church Highlight Reel').trim() || 'Church Highlight Reel';
    const startSec = Number(req.body.startSec || 0);
    const endSec = Number(req.body.endSec || startSec + 30);

    const rendered = await renderReelMp4({
      title,
      sourceFilePath,
      secondAngleFilePath,
      thirdAngleFilePath,
      motionTrack,
      orientation,
      startSec,
      endSec,
      audioPreset,
      cameraMode,
      subtitleStyle,
      subtitles,
      introStyle,
      outroStyle,
      outroCta: typeof req.body.outroCta === 'string' ? req.body.outroCta : '',
      colorGrade,
      headerBadge: typeof req.body.headerBadge === 'string' ? req.body.headerBadge : '',
      scriptureBadge: typeof req.body.scriptureBadge === 'string' ? req.body.scriptureBadge : '',
      branding: req.body.branding && typeof req.body.branding === 'object' ? req.body.branding : undefined,
    });

    const project = createReelProject({
      title,
      sourceFileUrl,
      outputUrl: rendered.outputUrl,
      filename: rendered.filename,
      orientation,
      startSec,
      endSec,
      audioPreset,
      cameraMode,
      subtitleStyle,
      fileSize: rendered.fileSize,
    });

    addLog('info', 'reels', `Rendered reel "${project.title}" (${orientation}, ${Math.round(rendered.fileSize / 1024)} KB)`);
    res.status(201).json(project);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog('error', 'reels', `Reel render failed: ${msg}`);
    res.status(400).json({ error: msg });
  }
});

// One-Click Automatic Multi-Reel Batch Generator
app.post('/api/reels/auto-generate', async (req, res) => {
  try {
    const sourceFileUrl = String(req.body.sourceFileUrl || '').trim();
    const secondAngleUrl = req.body.secondAngleUrl ? String(req.body.secondAngleUrl).trim() : '';
    const thirdAngleUrl = req.body.thirdAngleUrl ? String(req.body.thirdAngleUrl).trim() : '';
    const sourceFilePath = resolveStudioVideoPath(sourceFileUrl);
    const secondAngleFilePath = secondAngleUrl ? resolveStudioVideoPath(secondAngleUrl) : null;
    const thirdAngleFilePath = thirdAngleUrl ? resolveStudioVideoPath(thirdAngleUrl) : null;
    const motionTrack = req.body.motionTrack !== false;
    const count = Math.max(1, Math.min(4, Number(req.body.count || 3)));
    const orientation: ReelOrientation = ['9:16', '4:5', '1:1', '16:9'].includes(req.body.orientation)
      ? req.body.orientation
      : '9:16';
    const cameraMode: ReelCameraMode = [
      'square-letterbox',
      'dynamic-3-angle',
      'dual-stack',
      'center-tight',
      'center-medium',
      'full-fit',
    ].includes(req.body.cameraMode)
      ? req.body.cameraMode
      : 'square-letterbox';
    const requestedSubStyle: ReelSubtitleStyle | null = [
      'cinema-small-caps',
      'bold-modern',
      'editorial-serif',
      'minimal-pill',
      'worship-center',
    ].includes(req.body.subtitleStyle)
      ? req.body.subtitleStyle
      : null;
    const introStyle: ReelIntroStyle = ['church-crest', 'editorial-title', 'none'].includes(req.body.introStyle)
      ? req.body.introStyle
      : 'none';
    const outroStyle: ReelOutroStyle = ['church-invite', 'scripture-card', 'none'].includes(req.body.outroStyle)
      ? req.body.outroStyle
      : 'none';
    const colorGrade: ReelColorGrade = ['moody-sermon', 'warm-sanctuary', 'clean-broadcast', 'natural'].includes(req.body.colorGrade)
      ? req.body.colorGrade
      : 'moody-sermon';

    const analysis = await analyzeMediaHighlights(sourceFilePath, count);
    if (analysis.highlights.length === 0) {
      return res.status(400).json({
        error:
          analysis.warning ||
          'No strong vocal or worship audio peaks were found in this recording. Record with mic/Focusrite audio or render a manual clip below.',
      });
    }
    const createdProjects = [];
    for (let i = 0; i < analysis.highlights.length; i++) {
      const h = analysis.highlights[i];
      const audioPreset: ReelAudioPreset = h.kind === 'worship-peak' ? 'worship-full' : 'sermon-clarity';
      const subtitleStyle: ReelSubtitleStyle =
        requestedSubStyle || (h.kind === 'worship-peak' ? 'worship-center' : 'cinema-small-caps');
      const reelTitle =
        String(req.body.baseTitle || '').trim()
          ? `${String(req.body.baseTitle).trim()} — Part ${i + 1}`
          : h.label;

      let autoSubtitles: ReelSubtitleCue[] = [];
      try {
        const stt = await transcribeClipSpeech(sourceFilePath, h.startSec, h.endSec);
        autoSubtitles = stt.cues;
      } catch {
        // continue cleanly even if transcription yields no speech
      }

      const rendered = await renderReelMp4({
        title: reelTitle,
        sourceFilePath,
        secondAngleFilePath,
        thirdAngleFilePath,
        motionTrack,
        orientation,
        startSec: h.startSec,
        endSec: h.endSec,
        audioPreset,
        cameraMode,
        subtitleStyle,
        subtitles: autoSubtitles,
        introStyle,
        outroStyle,
        outroCta: typeof req.body.outroCta === 'string' ? req.body.outroCta : 'Join Us This Sunday • Worship With Us',
        colorGrade,
        headerBadge: typeof req.body.headerBadge === 'string' ? req.body.headerBadge : 'New Life Church',
        scriptureBadge: typeof req.body.scriptureBadge === 'string' ? req.body.scriptureBadge : '',
        branding: req.body.branding && typeof req.body.branding === 'object' ? req.body.branding : undefined,
      });

      const proj = createReelProject({
        title: reelTitle,
        sourceFileUrl,
        outputUrl: rendered.outputUrl,
        filename: rendered.filename,
        orientation,
        startSec: h.startSec,
        endSec: h.endSec,
        audioPreset,
        cameraMode,
        subtitleStyle,
        fileSize: rendered.fileSize,
      });
      createdProjects.push(proj);
    }
    addLog('info', 'reels', `Auto-generated ${createdProjects.length} church highlight reels (${orientation})`);
    res.status(201).json({ projects: createdProjects, highlights: analysis.highlights });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog('error', 'reels', `Auto-generate reels failed: ${msg}`);
    res.status(400).json({ error: msg });
  }
});

app.delete('/api/reels/projects/:id', (req, res) => {
  const existing = deleteReelProject(Number(req.params.id));
  if (!existing) return res.status(404).json({ error: 'Reel project not found' });
  const filePath = path.join(REELS_DIR, path.basename(existing.filename));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
  res.json({ deleted: true });
});

// --- Wireless Phone Camera Relay (Native Android APK -> Laptop 1, Zero Watermark) ---
app.get('/api/camera-stream/status', (_req, res) => {
  res.json(getCameraRelayStatus());
});

app.post('/api/camera-stream/:slot/ingest', (req, res) => {
  const slot = String(req.params.slot || '');
  if (!isValidCamSlot(slot)) {
    return res.status(400).json({ error: 'Camera slot must be 1, 2, or 3.' });
  }
  handleCameraIngest(req, res, slot, (connectedSlot, deviceName) => {
    const mjpegUrl = `/api/camera-stream/${connectedSlot}/mjpeg`;
    const cur = engine.getState().cameras.channels[connectedSlot];
    // Auto-assign the watermark-free native relay URL to this camera slot
    if (!cur || cur.streamUrl !== mjpegUrl) {
      engine.updateCameraChannel(connectedSlot, {
        streamUrl: mjpegUrl,
        name: cur?.name || deviceName,
      });
    }
    io.emit('camera:relayStatus', getCameraRelayStatus());
    addLog('info', 'cameras', `Phone "${deviceName}" paired wirelessly to Camera ${connectedSlot} (QR Relay)`);
  });
});

app.get('/api/camera-stream/:slot/mjpeg', (req, res) => {
  const slot = String(req.params.slot || '');
  if (!isValidCamSlot(slot)) return res.status(400).end();
  handleCameraMjpeg(req, res, slot);
});

app.get('/api/camera-stream/:slot/snapshot.jpg', (req, res) => {
  const slot = String(req.params.slot || '');
  if (!isValidCamSlot(slot)) return res.status(400).end();
  handleCameraSnapshot(req, res, slot);
});

// QR Pairing Landing Page — scanned by any iPhone or Android camera (like PRISM Lens)
app.get('/pair-cam/:slot', (req, res) => {
  const slot = isValidCamSlot(String(req.params.slot || '')) ? String(req.params.slot) : '1';
  const net = getNetworkInfo();
  const hostHeader = req.get('host') || `${net.preferredLanIp}:${net.port}`;
  const hostOnly = hostHeader.split(':')[0] || net.preferredLanIp;
  const iosHttpsCamUrl = `https://${hostOnly}:${HTTPS_PORT}/cam/${slot}`;
  const deepLink = `nlstudio://pair?host=${encodeURIComponent(hostHeader)}&cam=${slot}`;
  const intentLink = `intent://pair?host=${encodeURIComponent(hostHeader)}&cam=${slot}#Intent;scheme=nlstudio;package=com.newlife.broadcastremote;end`;
  const apkAvailable = fs.existsSync(APK_FILE_PATH);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pair Wireless Camera ${slot} — New Life Studio</title>
  <style>
    body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#0e0e10; color:#f4f4f6; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px; box-sizing:border-box; }
    .card { width:100%; max-width:390px; background:#161619; border:1px solid rgba(255,255,255,0.1); border-radius:18px; padding:26px 22px; text-align:center; }
    img { width:54px; height:54px; border-radius:50%; margin-bottom:12px; }
    h1 { margin:0 0 6px; font-size:18px; }
    p { margin:0 0 18px; font-size:13px; color:#a1a1aa; line-height:1.45; }
    .pill { display:inline-block; background:#232329; border:1px solid rgba(255,255,255,0.12); padding:6px 12px; border-radius:999px; font-family:monospace; font-size:12px; color:#e5c78e; margin-bottom:18px; }
    a.btn { display:block; text-decoration:none; padding:14px 16px; border-radius:12px; font-weight:700; font-size:14px; margin-bottom:10px; }
    a.primary { background:#e5c78e; color:#0e0e10; }
    a.secondary { background:#232329; color:#f4f4f6; border:1px solid rgba(255,255,255,0.12); font-weight:600; }
    .hint { font-size:11px; color:#71717a; margin-top:12px; line-height:1.45; }
  </style>
</head>
<body>
  <div class="card">
    <img src="/brand/new-life-logo.png" alt="New Life" />
    <h1>Pair as Wireless Camera ${slot}</h1>
    <p>Works on both <strong>iPhone (Safari)</strong> and <strong>Android</strong> with zero watermark and no App Store needed.</p>
    <div class="pill">${hostOnly} • CAM ${slot}</div>
    <a class="btn primary" href="${iosHttpsCamUrl}">Open iPhone / Web Camera (CAM ${slot})</a>
    <a class="btn secondary" href="${intentLink}">Open Android Native Camera App</a>
    ${apkAvailable ? `<a class="btn secondary" href="/download/new-life-remote.apk">Download Android Studio APK</a>` : ''}
    <div class="hint">iPhone tip: On first open, Safari shows a local security notice — tap <strong>Show Details → Visit this Website</strong>, then tap <strong>Allow Camera</strong>.</div>
  </div>
</body>
</html>`);
});

// --- Mobile Android APK Download ---
const APK_FILE_PATH = path.resolve(process.cwd(), 'data', 'apk', 'new-life-remote.apk');

app.get('/api/apk/status', (_req, res) => {
  if (fs.existsSync(APK_FILE_PATH)) {
    const stat = fs.statSync(APK_FILE_PATH);
    return res.json({
      available: true,
      filename: 'new-life-remote.apk',
      sizeBytes: stat.size,
      updatedAt: stat.mtime.toISOString(),
    });
  }
  res.json({ available: false, filename: 'new-life-remote.apk', sizeBytes: 0, updatedAt: null });
});

app.get('/download/new-life-remote.apk', (_req, res) => {
  if (!fs.existsSync(APK_FILE_PATH)) {
    return res.status(404).json({ error: 'Android APK has not been compiled yet.' });
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="new-life-remote.apk"');
  res.sendFile(APK_FILE_PATH);
});

// --- One-Click Service Pack Export / Import (.nlpack.json) ---
app.get('/api/service-pack/export', (_req, res) => {
  try {
    const pack = {
      version: 1,
      app: 'New Life Broadcast Studio',
      exportedAt: new Date().toISOString(),
      songs: listSongs(),
      graphics: listGraphicsTemplates(),
      savedScriptures: listSavedScriptures(),
      services: listServices(),
      settings: getAppSettings(),
    };
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="new-life-service-pack-${stamp}.nlpack.json"`
    );
    res.send(JSON.stringify(pack, null, 2));
    addLog('info', 'backup', `Exported Service Pack (${pack.songs.length} songs, ${pack.graphics.length} graphics, ${pack.services.length} services)`);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Service Pack export failed' });
  }
});

app.post('/api/service-pack/import', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : null;
    if (!body || (body.version !== 1 && !Array.isArray(body.songs) && !Array.isArray(body.services))) {
      return res.status(400).json({
        error: 'Invalid Service Pack file. Please select a .nlpack.json exported from New Life Broadcast Studio.',
      });
    }

    let importedSongs = 0;
    let importedGraphics = 0;
    let importedScriptures = 0;
    let importedServices = 0;

    if (Array.isArray(body.songs)) {
      const existingTitles = new Set(listSongs().map((s) => s.title.trim().toLowerCase()));
      for (const s of body.songs) {
        const title = String(s?.title || '').trim();
        if (!title || existingTitles.has(title.toLowerCase())) continue;
        createSong({
          title,
          artist: String(s.artist || ''),
          keySignature: String(s.keySignature || ''),
          tempo: String(s.tempo || ''),
          tags: String(s.tags || ''),
          sections: Array.isArray(s.sections) ? s.sections : [],
        });
        existingTitles.add(title.toLowerCase());
        importedSongs++;
      }
    }

    if (Array.isArray(body.graphics)) {
      const existingNames = new Set(listGraphicsTemplates().map((g) => g.name.trim().toLowerCase()));
      for (const g of body.graphics) {
        const name = String(g?.name || '').trim();
        if (!name || existingNames.has(name.toLowerCase())) continue;
        createGraphicTemplate({
          name,
          type: g.type || 'announcement',
          fields: g.fields && typeof g.fields === 'object' ? g.fields : {},
          backgroundUrl: typeof g.backgroundUrl === 'string' ? g.backgroundUrl : null,
          transition: g.transition || 'fade',
        });
        existingNames.add(name.toLowerCase());
        importedGraphics++;
      }
    }

    if (Array.isArray(body.savedScriptures)) {
      const existingRefs = new Set(
        listSavedScriptures().map((sc) => `${sc.reference.trim().toLowerCase()}|${sc.translation.toLowerCase()}`)
      );
      for (const sc of body.savedScriptures) {
        const reference = String(sc?.reference || '').trim();
        const text = String(sc?.text || '').trim();
        const translation = String(sc?.translation || 'KJV');
        const key = `${reference.toLowerCase()}|${translation.toLowerCase()}`;
        if (!reference || !text || existingRefs.has(key)) continue;
        createSavedScripture({
          reference,
          book: String(sc.book || reference),
          chapter: Number(sc.chapter || 1),
          verseRange: String(sc.verseRange || '1'),
          translation,
          text,
          displayMode: sc.displayMode === 'fullscreen' ? 'fullscreen' : 'lower-third',
        });
        existingRefs.add(key);
        importedScriptures++;
      }
    }

    if (Array.isArray(body.services)) {
      const existingSvc = new Set(
        listServices().map((sv) => `${sv.title.trim().toLowerCase()}|${sv.serviceDate || ''}`)
      );
      for (const sv of body.services) {
        const title = String(sv?.title || '').trim();
        const serviceDate = String(sv?.serviceDate || '');
        const key = `${title.toLowerCase()}|${serviceDate}`;
        if (!title || existingSvc.has(key)) continue;
        const created = createService({
          title,
          subtitle: String(sv.subtitle || ''),
          serviceDate,
          theme: String(sv.theme || ''),
          scripture: String(sv.scripture || ''),
        });
        if (Array.isArray(sv.segments)) {
          for (const seg of sv.segments) {
            addRundownSegment(created.id, {
              title: String(seg?.title || 'Segment'),
              segmentType: seg?.segmentType || 'note',
              durationMinutes: Math.max(1, Number(seg?.durationMinutes || 5)),
              notes: String(seg?.notes || ''),
              linkedId: null,
              linkedMeta: typeof seg?.linkedMeta === 'string' ? seg.linkedMeta : null,
            });
          }
        }
        existingSvc.add(key);
        importedServices++;
      }
    }

    if (body.applySettings && body.settings && typeof body.settings === 'object') {
      const merged = saveAppSettings(body.settings);
      io.emit('settings:updated', merged);
    }

    addLog(
      'info',
      'backup',
      `Imported Service Pack: +${importedSongs} songs, +${importedGraphics} graphics, +${importedScriptures} scriptures, +${importedServices} services`
    );
    notifyLibraryChanged('all', 'import');
    res.json({
      imported: true,
      importedSongs,
      importedGraphics,
      importedScriptures,
      importedServices,
    });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Service Pack import failed' });
  }
});

// --- SQLite Backup Download ---
app.get('/api/backup/download', (_req, res) => {
  try {
    const backupFile = createDatabaseBackupFile();
    addLog('info', 'backup', `Created SQLite backup ${path.basename(backupFile)}`);
    res.download(backupFile, path.basename(backupFile));
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/backup/info', (_req, res) => {
  const stat = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH) : null;
  res.json({
    dbPath: DB_PATH,
    sizeBytes: stat?.size ?? 0,
    modifiedAt: stat?.mtime.toISOString() ?? null,
  });
});

const restoreUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

app.post('/api/backup/restore', restoreUpload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a .sqlite backup file to restore.' });
  }
  const header = req.file.buffer.subarray(0, 15).toString('ascii');
  if (header !== 'SQLite format 3') {
    return res.status(400).json({
      error: 'Invalid backup file: header does not match SQLite format 3. Restore aborted safely.',
    });
  }
  try {
    const safetyBackup = createDatabaseBackupFile();
    const stagedPath = `${DB_PATH}.pending-restore`;
    fs.writeFileSync(stagedPath, req.file.buffer);
    addLog('warn', 'backup', `Validated backup staged (${req.file.size} bytes). Safety snapshot saved at ${path.basename(safetyBackup)}.`);
    res.json({
      staged: true,
      safetyBackup: path.basename(safetyBackup),
      message:
        'Backup validated cleanly! Safety snapshot created. To finish applying the restore safely without SQLite lock corruption, stop the server, replace data/studio.sqlite with data/studio.sqlite.pending-restore, and restart.',
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Backup staging failed' });
  }
});

// Helper endpoint to take a graphic template by ID live via REST too
app.post('/api/broadcast/graphic/:id/live', (req, res) => {
  const tpl = getGraphicTemplateById(Number(req.params.id));
  if (!tpl) return res.status(404).json({ error: 'Graphic template not found' });
  res.json(engine.takeGraphicLive(tpl));
});

app.post('/api/broadcast/presentation/:id/live', (req, res) => {
  const pres = getPresentationById(Number(req.params.id));
  if (!pres) return res.status(404).json({ error: 'Presentation not found' });
  const page = Math.max(1, Number(req.body.page || 1));
  res.json(
    engine.updatePresentation({
      visible: true,
      blackScreen: false,
      presentationId: pres.id,
      title: pres.title,
      fileUrl: pres.fileUrl,
      currentPage: page,
      totalPages: pres.pageCount,
    })
  );
});

// Global error handler (drains request body on multer rejection so Chrome receives JSON instead of "Failed to fetch")
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  addLog('error', 'http', msg);
  const respond = () => {
    if (!res.headersSent) res.status(400).json({ error: msg });
  };
  if (req.readable && !req.complete) {
    req.resume();
    req.once('end', respond);
    req.once('close', respond);
  } else {
    respond();
  }
});

// Never fall through missing /api/* routes to SPA index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found. Restart start-studio.bat if you recently updated.' });
});

// Serve built React frontend in production (immutable cache on hashed /assets/*, no-store on index.html so OBS always loads latest!)
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      etag: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

async function startLocalHttpsServer() {
  if (HTTPS_PORT <= 0) return;
  try {
    const net = getNetworkInfo();
    const certDir = path.resolve(process.cwd(), 'data', 'certs');
    fs.mkdirSync(certDir, { recursive: true });
    const certFile = path.join(certDir, 'lan-cert.pem');
    const keyFile = path.join(certDir, 'lan-key.pem');
    const ipStampFile = path.join(certDir, 'lan-ip.txt');

    const altIps = Array.from(
      new Set(['127.0.0.1', net.preferredLanIp, ...net.lanAddresses.map((a) => a.address)])
    );
    const stampKey = altIps.sort().join(',');

    let certPem = '';
    let keyPem = '';
    if (
      fs.existsSync(certFile) &&
      fs.existsSync(keyFile) &&
      fs.existsSync(ipStampFile) &&
      fs.readFileSync(ipStampFile, 'utf8').trim() === stampKey
    ) {
      certPem = fs.readFileSync(certFile, 'utf8');
      keyPem = fs.readFileSync(keyFile, 'utf8');
    } else {
      const pems = await selfsigned.generate(
        [{ name: 'commonName', value: net.preferredLanIp || 'localhost' }],
        {
          algorithm: 'sha256',
          notAfterDate: new Date(Date.now() + 820 * 24 * 60 * 60 * 1000),
          extensions: [
            {
              name: 'subjectAltName',
              altNames: [
                { type: 2 as const, value: 'localhost' },
                ...altIps.map((ip) => ({ type: 7 as const, ip })),
              ],
            },
          ],
        }
      );
      certPem = pems.cert;
      keyPem = pems.private;
      fs.writeFileSync(certFile, certPem, 'utf8');
      fs.writeFileSync(keyFile, keyPem, 'utf8');
      fs.writeFileSync(ipStampFile, stampKey, 'utf8');
    }

    const httpsServer = https.createServer({ key: keyPem, cert: certPem }, app);
    io.attach(httpsServer);
    httpsServer.listen(HTTPS_PORT, HOST, () => {
      console.log(`  iOS / Cross-Platform HTTPS Camera: ${net.lanHttpsUrl}/cam/1`);
      addLog('info', 'system', `Local HTTPS server ready for iPhone/Android wireless cameras on ${net.lanHttpsUrl}`);
    });
    httpsServer.on('error', (err) => {
      addLog('warn', 'system', `Optional HTTPS listener on port ${HTTPS_PORT} skipped: ${err.message}`);
    });
  } catch (err: unknown) {
    addLog('warn', 'system', `Could not initialize local HTTPS cert: ${err instanceof Error ? err.message : String(err)}`);
  }
}

httpServer.listen(PORT, HOST, () => {
  const net = getNetworkInfo();
  addLog('info', 'system', `New Life Broadcast Studio server running on ${net.localBaseUrl} and LAN ${net.lanBaseUrl}`);
  console.log(`\n=============================================================`);
  console.log(`  NEW LIFE BROADCAST STUDIO — LIVE SERVER READY`);
  console.log(`=============================================================`);
  console.log(`  Local (Laptop 1 / OBS):   ${net.localBaseUrl}`);
  console.log(`  LAN   (Laptop 2 Access):  ${net.lanBaseUrl}`);
  console.log(`  iPhone / Android Camera:  ${net.lanHttpsUrl}/cam/1`);
  console.log(`  OBS Browser Sources:`);
  console.log(`    Master Program:         ${net.localBaseUrl}/program/live`);
  console.log(`    Lyrics (Livestream):    ${net.localBaseUrl}/lyrics/live`);
  console.log(`    Lyrics (Sanctuary):     ${net.localBaseUrl}/lyrics/sanctuary`);
  console.log(`    Presentation Slides:    ${net.localBaseUrl}/presentation/live`);
  console.log(`    Scripture:              ${net.localBaseUrl}/scripture/live`);
  console.log(`    Countdown:              ${net.localBaseUrl}/countdown/live`);
  console.log(`    Graphics & Motion:      ${net.localBaseUrl}/graphics/live`);
  console.log(`=============================================================\n`);

  void startLocalHttpsServer();

  // Auto-upgrade any previously imported Canva/PowerPoint .pptx decks that lacked grouped background extraction
  void (async () => {
    try {
      const allPres = listPresentations().filter((p) => p.format === 'pptx');
      for (const pres of allPres) {
        const slides = getPptxSlides(pres.id);
        const missingArtwork =
          slides.length > 0 &&
          slides.every(
            (s) => !s.backgroundImageUrl && !s.elements.some((e) => e.type === 'image')
          );
        if (!missingArtwork) continue;
        const filePath = path.join(PRESENTATIONS_DIR, path.basename(pres.filename));
        if (!fs.existsSync(filePath)) continue;
        const folderSlug = `pptx-${path.basename(pres.filename, '.pptx')}`;
        const parsed = await parsePptxFile(filePath, folderSlug);
        const restoredCount = parsed.slides.filter(
          (s) => Boolean(s.backgroundImageUrl) || s.elements.some((e) => e.type === 'image')
        ).length;
        if (restoredCount > 0) {
          savePptxSlidesBulk(pres.id, parsed.slides);
          addLog(
            'info',
            'presentations',
            `Restored original Canva/PPTX backgrounds on ${restoredCount}/${parsed.slideCount} slides for "${pres.title}"`
          );
        }
      }
    } catch {
      // non-fatal startup migration
    }
  })();

  const settings = getAppSettings();
  if (settings.obsConfig.autoConnect) {
    void obsService.connect(settings.obsConfig);
  }
});

const shutdown = () => {
  engine.dispose();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
