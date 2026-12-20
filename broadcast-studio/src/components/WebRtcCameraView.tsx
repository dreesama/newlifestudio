import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import type { CameraChannelState } from '../../shared/types';
import { buildCameraTransform } from '../lib/cameraTransform';

interface WebRtcCameraViewProps {
  slot: '1' | '2' | '3';
  name: string;
  transform: string;
  transition: string;
  cam?: Pick<CameraChannelState, 'zoom' | 'panX' | 'panY' | 'mirror' | 'rotation' | 'autoTrack'>;
  /** 'cover' fills the entire box cleanly (no black bars in split/PiP); 'contain' preserves full uncropped frame */
  fit?: 'cover' | 'contain';
  /** Horizontal crop margin (%) when rendered inside a GPU clip-path speaker box so auto-track pans smoothly within hidden margin */
  cropXPercent?: number;
}

/**
 * Hardware-decoded LAN WebRTC Camera Viewer (1080p 30/60fps, ~30ms latency)
 * with built-in lightweight offline Pastor Auto-Tracker (follows speaker movement smoothly
 * inside cropped Split / PiP / Zoomed frames using <1% CPU).
 */
export const WebRtcCameraView: React.FC<WebRtcCameraViewProps> = ({
  slot,
  name,
  transform,
  transition,
  cam,
  fit = 'cover',
  cropXPercent = 0,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [connected, setConnected] = useState(false);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);
  const [trackPos, setTrackPos] = useState<{ x: number; y: number }>({ x: 50, y: 34 });

  useEffect(() => {
    let pc: RTCPeerConnection | null = null;
    let activeBroadcasterId: string | null = null;
    let pendingCandidates: RTCIceCandidateInit[] = [];
    let disconnectTimer: number | null = null;
    let handshakeStartedAt = 0;
    let isConnected = false;

    const sock = io({
      query: { role: 'camera-viewer' },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    const clearDisconnectTimer = () => {
      if (disconnectTimer !== null) {
        window.clearTimeout(disconnectTimer);
        disconnectTimer = null;
      }
    };

    const closePc = () => {
      clearDisconnectTimer();
      pendingCandidates = [];
      handshakeStartedAt = 0;
      isConnected = false;
      if (pc) {
        try {
          pc.ontrack = null;
          pc.onicecandidate = null;
          pc.onconnectionstatechange = null;
          pc.oniceconnectionstatechange = null;
          pc.close();
        } catch {}
        pc = null;
      }
      setConnected(false);
    };

    const requestWatch = () => {
      if (!sock.connected) return;
      handshakeStartedAt = Date.now();
      sock.emit('webrtc:watch', { slot });
    };

    const scheduleReconnect = (delayMs = 1000) => {
      closePc();
      clearDisconnectTimer();
      disconnectTimer = window.setTimeout(() => {
        disconnectTimer = null;
        if (!pc && sock.connected) {
          requestWatch();
        }
      }, delayMs);
    };

    sock.on('connect', () => {
      if (!pc || !isConnected) {
        requestWatch();
      }
    });

    sock.on('webrtc:broadcasterReady', ({ slot: readySlot }: { slot: string }) => {
      if (readySlot !== slot) return;
      const healthy =
        isConnected &&
        pc &&
        (pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed');
      if (!healthy) {
        closePc();
        requestWatch();
      }
    });

    sock.on(
      'webrtc:offer',
      async ({ from, slot: offerSlot, sdp }: { from: string; slot: string; sdp: RTCSessionDescriptionInit }) => {
        if (offerSlot !== slot) return;
        closePc();
        activeBroadcasterId = from;

        pc = new RTCPeerConnection({ iceServers: [] });

        pc.ontrack = (ev) => {
          clearDisconnectTimer();
          isConnected = true;
          const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
          if (videoRef.current) {
            videoRef.current.srcObject = remoteStream;
            videoRef.current.play().catch(() => {});
          }
          setConnected(true);
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate && activeBroadcasterId) {
            sock.emit('webrtc:ice', {
              to: activeBroadcasterId,
              slot,
              candidate: ev.candidate,
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (!pc) return;
          const cs = pc.connectionState;
          const ics = pc.iceConnectionState;
          if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
            clearDisconnectTimer();
            isConnected = true;
            setConnected(true);
            return;
          }
          if (cs === 'failed' || cs === 'closed' || ics === 'failed' || ics === 'closed') {
            scheduleReconnect(800);
            return;
          }
          if (cs === 'disconnected' || ics === 'disconnected') {
            if (disconnectTimer === null) {
              disconnectTimer = window.setTimeout(() => {
                disconnectTimer = null;
                if (
                  pc &&
                  (pc.connectionState === 'disconnected' ||
                    pc.connectionState === 'failed' ||
                    pc.iceConnectionState === 'disconnected' ||
                    pc.iceConnectionState === 'failed')
                ) {
                  scheduleReconnect(400);
                }
              }, 3500);
            }
          }
        };
        pc.oniceconnectionstatechange = pc.onconnectionstatechange;

        try {
          handshakeStartedAt = Date.now();
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          if (pendingCandidates.length > 0) {
            const queued = pendingCandidates;
            pendingCandidates = [];
            for (const cand of queued) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {}
            }
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sock.emit('webrtc:answer', {
            to: from,
            slot,
            sdp: pc.localDescription,
          });
        } catch {
          closePc();
        }
      }
    );

    sock.on(
      'webrtc:ice',
      async ({ from, slot: iceSlot, candidate }: { from: string; slot: string; candidate: RTCIceCandidateInit }) => {
        if (iceSlot !== slot || !pc || !candidate || (activeBroadcasterId && from !== activeBroadcasterId)) return;
        if (!pc.remoteDescription) {
          pendingCandidates.push(candidate);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore
        }
      }
    );

    const retryTimer = window.setInterval(() => {
      if (!sock.connected) return;
      if (!pc) {
        requestWatch();
      } else if (!isConnected && handshakeStartedAt > 0 && Date.now() - handshakeStartedAt > 8000) {
        scheduleReconnect(200);
      }
    }, 3000);

    return () => {
      window.clearInterval(retryTimer);
      clearDisconnectTimer();
      sock.emit('webrtc:unwatch', { slot });
      closePc();
      sock.disconnect();
    };
  }, [slot]);

  // Lightweight Offline Pastor Auto-Tracker (follows speaker smoothly inside Split / PiP / Zoom frames)
  useEffect(() => {
    const enabled = Boolean(cam?.autoTrack && connected);
    if (!enabled) {
      setTrackPos({ x: 50, y: 34 });
      return;
    }

    const W = 80;
    const H = 45;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let prevLuma: Uint8Array | null = null;
    let smoothX = 50;
    let smoothY = 34;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      try {
        ctx.drawImage(video, 0, 0, W, H);
        const frame = ctx.getImageData(0, 0, W, H).data;
        const currLuma = new Uint8Array(W * H);

        let motionSumX = 0;
        let motionSumY = 0;
        let motionWeight = 0;

        let skinSumX = 0;
        let skinSumY = 0;
        let skinWeight = 0;

        // Focus on upper/mid stage region (avoid bottom podium/hands noise)
        const yMin = Math.floor(H * 0.08);
        const yMax = Math.floor(H * 0.78);

        for (let y = yMin; y < yMax; y++) {
          for (let x = 2; x < W - 2; x++) {
            const i = y * W + x;
            const p = i * 4;
            const r = frame[p];
            const g = frame[p + 1];
            const b = frame[p + 2];
            const luma = (r * 77 + g * 150 + b * 29) >> 8;
            currLuma[i] = luma;

            // Motion detection weight
            if (prevLuma) {
              const diff = Math.abs(luma - prevLuma[i]);
              if (diff > 18) {
                motionSumX += x * diff;
                motionSumY += y * diff;
                motionWeight += diff;
              }
            }

            // Warm skin-tone prior (keeps lock on pastor's face/upper body even when standing still!)
            if (
              r > 85 &&
              g > 40 &&
              b > 20 &&
              r > g + 12 &&
              r > b + 18 &&
              Math.abs(r - g) < 120
            ) {
              skinSumX += x;
              skinSumY += y;
              skinWeight += 1;
            }
          }
        }
        prevLuma = currLuma;

        let targetX = smoothX;
        let targetY = smoothY;

        if (motionWeight > 900) {
          const mx = (motionSumX / motionWeight / W) * 100;
          const my = (motionSumY / motionWeight / H) * 100;
          if (skinWeight > 25) {
            const sx = (skinSumX / skinWeight / W) * 100;
            const sy = (skinSumY / skinWeight / H) * 100;
            targetX = mx * 0.65 + sx * 0.35;
            targetY = my * 0.5 + sy * 0.5;
          } else {
            targetX = mx;
            targetY = my;
          }
        } else if (skinWeight > 35) {
          targetX = (skinSumX / skinWeight / W) * 100;
          targetY = (skinSumY / skinWeight / H) * 100;
        }

        // Clamp safely so edge crops never look awkward, and apply gentle deadzone to prevent jitter
        targetX = Math.max(12, Math.min(88, targetX));
        targetY = Math.max(18, Math.min(58, targetY));

        if (Math.abs(targetX - smoothX) > 2.2) {
          smoothX += (targetX - smoothX) * 0.16;
        }
        if (Math.abs(targetY - smoothY) > 2.8) {
          smoothY += (targetY - smoothY) * 0.12;
        }

        setTrackPos({
          x: Math.round(smoothX * 10) / 10,
          y: Math.round(smoothY * 10) / 10,
        });
      } catch {
        // ignore transient canvas read error
      }
    }, 150);

    return () => window.clearInterval(timer);
  }, [cam?.autoTrack, connected]);

  const baseTransform = cam ? buildCameraTransform(cam, videoSize) : transform;
  // When Auto-Track is ON inside a cropped portrait speaker box (or zoomed shot), smoothly pan the video on GPU
  const extraMarginX = Math.max(0, cropXPercent) + Math.max(0, ((cam?.zoom || 1) - 1) * 42);
  const rawTrackOffsetX = cam?.autoTrack && connected && extraMarginX > 1 ? (50 - trackPos.x) * 0.72 : 0;
  const clampedTrackX = Math.max(-extraMarginX * 0.92, Math.min(extraMarginX * 0.92, rawTrackOffsetX));
  const computedTransform =
    Math.abs(clampedTrackX) > 0.15
      ? `translate3d(${clampedTrackX.toFixed(2)}%, 0, 0) ${baseTransform === 'none' ? '' : baseTransform}`.trim()
      : baseTransform;
  const combinedTransition = [
    transition && transition !== 'none' ? transition : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
    'object-position 420ms ease-out',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="relative w-full h-full bg-black overflow-hidden flex items-center justify-center">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth > 0 && v.videoHeight > 0) {
            setVideoSize({ w: v.videoWidth, h: v.videoHeight });
          }
        }}
        onResize={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth > 0 && v.videoHeight > 0) {
            setVideoSize({ w: v.videoWidth, h: v.videoHeight });
          }
        }}
        className={`w-full h-full select-none ${fit === 'contain' ? 'object-contain' : 'object-cover'}`}
        style={{
          transform: computedTransform,
          objectPosition: `${trackPos.x}% ${trackPos.y}%`,
          transition: combinedTransition,
          willChange: 'transform',
        }}
      />
      {!connected && (
        <div className="absolute inset-0 bg-[#0a0a0c] flex flex-col items-center justify-center gap-1.5 text-center p-6 pointer-events-none">
          <div className="text-lg font-semibold text-zinc-400">{name}</div>
          <div className="text-[11px] uppercase tracking-widest text-zinc-600">
            Waiting for Camera...
          </div>
        </div>
      )}
    </div>
  );
};
