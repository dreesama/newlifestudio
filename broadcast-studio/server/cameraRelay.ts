import type { Request, Response } from 'express';

export type CamSlot = '1' | '2' | '3';

export interface CameraRelaySlotStatus {
  slot: CamSlot;
  connected: boolean;
  mode: 'webrtc' | 'mjpeg' | 'offline';
  fps: number;
  width: number;
  height: number;
  deviceName: string;
  frameCount: number;
  lastFrameAt: number | null;
  mjpegUrl: string;
}

interface SlotInternal {
  latestFrame: Buffer | null;
  lastFrameAt: number;
  width: number;
  height: number;
  deviceName: string;
  frameCount: number;
  recentTimestamps: number[];
  listeners: Set<(frame: Buffer) => void>;
  // Hardware-accelerated WebRTC LAN broadcaster state
  webrtcSocketId: string | null;
  webrtcFps: number;
  webrtcWidth: number;
  webrtcHeight: number;
  webrtcDeviceName: string;
}

const SLOTS: Record<CamSlot, SlotInternal> = {
  '1': createSlot(),
  '2': createSlot(),
  '3': createSlot(),
};

function createSlot(): SlotInternal {
  return {
    latestFrame: null,
    lastFrameAt: 0,
    width: 0,
    height: 0,
    deviceName: '',
    frameCount: 0,
    recentTimestamps: [],
    listeners: new Set(),
    webrtcSocketId: null,
    webrtcFps: 0,
    webrtcWidth: 1920,
    webrtcHeight: 1080,
    webrtcDeviceName: '',
  };
}

export function setWebRtcBroadcaster(
  slot: CamSlot,
  socketId: string | null,
  meta?: { width?: number; height?: number; fps?: number; deviceName?: string }
): void {
  const s = SLOTS[slot];
  s.webrtcSocketId = socketId;
  if (socketId && meta) {
    if (meta.width) s.webrtcWidth = meta.width;
    if (meta.height) s.webrtcHeight = meta.height;
    if (meta.fps) s.webrtcFps = meta.fps;
    if (meta.deviceName) s.webrtcDeviceName = meta.deviceName;
  } else if (!socketId) {
    s.webrtcFps = 0;
  }
}

export function getWebRtcBroadcasterSocketId(slot: CamSlot): string | null {
  return SLOTS[slot].webrtcSocketId;
}

export function clearWebRtcBroadcasterBySocketId(socketId: string): CamSlot[] {
  const cleared: CamSlot[] = [];
  for (const slot of ['1', '2', '3'] as const) {
    if (SLOTS[slot].webrtcSocketId === socketId) {
      SLOTS[slot].webrtcSocketId = null;
      SLOTS[slot].webrtcFps = 0;
      cleared.push(slot);
    }
  }
  return cleared;
}

export function isValidCamSlot(v: string): v is CamSlot {
  return v === '1' || v === '2' || v === '3';
}

export function getCameraRelayStatus(): Record<CamSlot, CameraRelaySlotStatus> {
  const now = Date.now();
  const build = (slot: CamSlot): CameraRelaySlotStatus => {
    const s = SLOTS[slot];
    const webrtcConnected = Boolean(s.webrtcSocketId);
    const mjpegConnected = s.lastFrameAt > 0 && now - s.lastFrameAt < 4000;
    s.recentTimestamps = s.recentTimestamps.filter((t) => now - t <= 2000);
    const mjpegFps = mjpegConnected ? Math.round((s.recentTimestamps.length / 2) * 10) / 10 : 0;

    if (webrtcConnected) {
      return {
        slot,
        connected: true,
        mode: 'webrtc',
        fps: s.webrtcFps || 30,
        width: s.webrtcWidth || 1920,
        height: s.webrtcHeight || 1080,
        deviceName: s.webrtcDeviceName || `Phone HD Cam ${slot}`,
        frameCount: s.frameCount,
        lastFrameAt: now,
        mjpegUrl: `webrtc://cam/${slot}`,
      };
    }

    return {
      slot,
      connected: mjpegConnected,
      mode: mjpegConnected ? 'mjpeg' : 'offline',
      fps: mjpegFps,
      width: s.width,
      height: s.height,
      deviceName: s.deviceName || `Phone Camera ${slot}`,
      frameCount: s.frameCount,
      lastFrameAt: s.lastFrameAt || null,
      mjpegUrl: `/api/camera-stream/${slot}/mjpeg`,
    };
  };

  return {
    '1': build('1'),
    '2': build('2'),
    '3': build('3'),
  };
}

export function pushFrameBuffer(
  slot: CamSlot,
  jpeg: Buffer,
  meta: { width?: number; height?: number; deviceName?: string },
  onFirstConnect?: (slot: CamSlot, deviceName: string) => void
) {
  pushFrame(slot, jpeg, meta, onFirstConnect);
}

function pushFrame(
  slot: CamSlot,
  jpeg: Buffer,
  meta: { width?: number; height?: number; deviceName?: string },
  onFirstConnect?: (slot: CamSlot, deviceName: string) => void
) {
  if (jpeg.length < 2 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return; // validate JPEG SOI
  const s = SLOTS[slot];
  const now = Date.now();
  const wasDisconnected = !s.lastFrameAt || now - s.lastFrameAt >= 4000;

  s.latestFrame = jpeg;
  s.lastFrameAt = now;
  s.frameCount += 1;
  if (meta.width) s.width = meta.width;
  if (meta.height) s.height = meta.height;
  if (meta.deviceName) s.deviceName = meta.deviceName;
  s.recentTimestamps.push(now);
  if (s.recentTimestamps.length > 90) {
    s.recentTimestamps = s.recentTimestamps.slice(-60);
  }

  for (const listener of s.listeners) {
    listener(jpeg);
  }

  if (wasDisconnected && onFirstConnect) {
    onFirstConnect(slot, s.deviceName || `Phone Cam ${slot}`);
  }
}

/**
 * Handles persistent length-prefixed JPEG streaming from the New Life Android APK:
 *   POST /api/camera-stream/:slot/ingest
 *   Body format: repeated [4-byte UInt32BE length][JPEG payload bytes]
 * Also accepts a single raw `image/jpeg` POST for quick fallback / testing.
 */
export function handleCameraIngest(
  req: Request,
  res: Response,
  slot: CamSlot,
  onFirstConnect?: (slot: CamSlot, deviceName: string) => void
) {
  const width = Number(req.headers['x-cam-width'] || req.query.width || 1280);
  const height = Number(req.headers['x-cam-height'] || req.query.height || 720);
  const deviceName = String(req.headers['x-device-name'] || req.query.device || `Phone Cam ${slot}`).slice(0, 48);
  const contentType = String(req.headers['content-type'] || '').toLowerCase();

  // Single-frame JPEG mode
  if (contentType.includes('image/jpeg')) {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total <= 5 * 1024 * 1024) chunks.push(chunk);
    });
    req.on('end', () => {
      const buf = Buffer.concat(chunks);
      pushFrame(slot, buf, { width, height, deviceName }, onFirstConnect);
      res.status(204).end();
    });
    return;
  }

  // Persistent binary length-prefixed stream mode (zero per-frame TCP overhead!)
  let acc: Buffer = Buffer.alloc(0);
  const MAX_FRAME_BYTES = 4 * 1024 * 1024;

  req.on('data', (chunk: Buffer) => {
    acc = acc.length === 0 ? chunk : Buffer.concat([acc, chunk]);
    while (acc.length >= 4) {
      const frameLen = acc.readUInt32BE(0);
      if (frameLen === 0 || frameLen > MAX_FRAME_BYTES) {
        // Resync on corrupt length header
        acc = Buffer.alloc(0);
        break;
      }
      if (acc.length < 4 + frameLen) break;
      const jpeg = Buffer.from(acc.subarray(4, 4 + frameLen));
      acc = acc.subarray(4 + frameLen);
      pushFrame(slot, jpeg, { width, height, deviceName }, onFirstConnect);
    }
  });

  req.on('end', () => {
    if (!res.headersSent) res.json({ ok: true, frames: SLOTS[slot].frameCount });
  });

  req.on('error', () => {
    if (!res.headersSent) res.status(499).end();
  });
}

/**
 * Serves standard multipart MJPEG stream (`GET /api/camera-stream/:slot/mjpeg`)
 * Compatible directly with <img>, /camera/live, /program/live, /multiview, and OBS Browser Sources!
 */
export function handleCameraMjpeg(req: Request, res: Response, slot: CamSlot) {
  const s = SLOTS[slot];
  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=nlframe',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  });

  let busy = false;
  const sendFrame = (jpeg: Buffer) => {
    if (res.writableEnded || busy) return;
    const header = `--nlframe\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpeg.length}\r\n\r\n`;
    const ok = res.write(header);
    const ok2 = res.write(jpeg);
    res.write('\r\n');
    if (!ok || !ok2) {
      busy = true;
      res.once('drain', () => {
        busy = false;
      });
    }
  };

  if (s.latestFrame) {
    sendFrame(s.latestFrame);
  }

  s.listeners.add(sendFrame);

  req.on('close', () => {
    s.listeners.delete(sendFrame);
  });
}

export function handleCameraSnapshot(_req: Request, res: Response, slot: CamSlot) {
  const s = SLOTS[slot];
  if (!s.latestFrame) {
    return res.status(404).json({ error: `Camera ${slot} has no live phone feed yet.` });
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'no-store');
  res.send(s.latestFrame);
}
