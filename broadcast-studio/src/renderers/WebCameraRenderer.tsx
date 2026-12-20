import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Grid2x2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { io, type Socket } from 'socket.io-client';

interface WebCameraRendererProps {
  initialSlot: '1' | '2' | '3';
}

type QualityPresetId = '1080p60' | '1080p30' | '720p60';

const QUALITY_PRESETS: Record<
  QualityPresetId,
  { label: string; width: number; height: number; fps: number; maxBitrate: number }
> = {
  '1080p60': { label: '1080p 60', width: 1920, height: 1080, fps: 60, maxBitrate: 6_000_000 },
  '1080p30': { label: '1080p 30', width: 1920, height: 1080, fps: 30, maxBitrate: 4_000_000 },
  '720p60': { label: '720p 60', width: 1280, height: 720, fps: 60, maxBitrate: 3_500_000 },
};

function preferHardwareH264(pc: RTCPeerConnection) {
  try {
    const caps = RTCRtpSender.getCapabilities?.('video');
    if (!caps?.codecs) return;
    const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === 'video/h264');
    const others = caps.codecs.filter((c) => c.mimeType.toLowerCase() !== 'video/h264');
    if (h264.length === 0) return;
    for (const trans of pc.getTransceivers()) {
      if (trans.sender.track?.kind === 'video' && typeof trans.setCodecPreferences === 'function') {
        trans.setCodecPreferences([...h264, ...others]);
      }
    }
  } catch {
    // browser ignores codec preference gracefully
  }
}

/**
 * /cam/1, /cam/2, /cam/3 — Hardware-Accelerated 1080p 30/60fps LAN WebRTC Wireless Camera.
 * Zero watermarks, zero App Store, ~30ms glass-to-glass latency over church Wi-Fi.
 * Works natively on iPhone Safari (Apple VideoToolbox H.264) and Android Chrome.
 */
export const WebCameraRenderer: React.FC<WebCameraRendererProps> = ({ initialSlot }) => {
  const [slot, setSlot] = useState<'1' | '2' | '3'>(initialSlot);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [qualityId, setQualityId] = useState<QualityPresetId>('1080p30');
  const [streaming, setStreaming] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [actualRes, setActualRes] = useState<{ w: number; h: number; fps: number }>({
    w: 1920,
    h: 1080,
    fps: 60,
  });
  const [viewerCount, setViewerCount] = useState(0);
  const [dimmed, setDimmed] = useState(false);
  const [mirrorOut, setMirrorOut] = useState(false);
  const [rotationOut, setRotationOut] = useState<0 | 90 | 180 | 270>(0);
  const [orientTick, setOrientTick] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const slotRef = useRef<'1' | '2' | '3'>(initialSlot);
  const qualityRef = useRef<QualityPresetId>(qualityId);

  slotRef.current = slot;
  qualityRef.current = qualityId;

  const isSecureEnough =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const httpsUrl = `https://${window.location.hostname}:3443/cam/${slot}`;

  const deviceLabel = /iPhone/i.test(navigator.userAgent)
    ? `iPhone Cam ${slot}`
    : /iPad/i.test(navigator.userAgent)
      ? `iPad Cam ${slot}`
      : /Android/i.test(navigator.userAgent)
        ? `Android Cam ${slot}`
        : `Web HD Cam ${slot}`;

  const closeAllPeers = () => {
    for (const pc of peersRef.current.values()) {
      try {
        pc.close();
      } catch {}
    }
    peersRef.current.clear();
    pendingIceRef.current.clear();
    setViewerCount(0);
  };

  const createOfferForWatcher = async (watcherId: string) => {
    const stream = streamRef.current;
    const sock = socketRef.current;
    if (!stream || !sock || !sock.connected) return;

    // Close existing peer for same watcher if reconnecting
    const old = peersRef.current.get(watcherId);
    if (old) {
      try {
        old.close();
      } catch {}
      peersRef.current.delete(watcherId);
    }

    // Pure LAN peer-to-peer: empty iceServers gives fastest local host candidate (~20-40ms!)
    const pc = new RTCPeerConnection({ iceServers: [] });
    peersRef.current.set(watcherId, pc);
    setViewerCount(peersRef.current.size);

    const preset = QUALITY_PRESETS[qualityRef.current];
    for (const track of stream.getVideoTracks()) {
      const sender = pc.addTrack(track, stream);
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        const peerCount = Math.max(1, peersRef.current.size);
        const scaledBitrate =
          peerCount > 1
            ? Math.max(1_800_000, Math.round(preset.maxBitrate / Math.sqrt(peerCount)))
            : preset.maxBitrate;
        params.encodings[0].maxBitrate = scaledBitrate;
        params.encodings[0].maxFramerate = preset.fps;
        (params as unknown as { degradationPreference?: string }).degradationPreference =
          'maintain-framerate';
        await sender.setParameters(params);
      } catch {
        // some Safari versions ignore maxFramerate; still negotiates cleanly
      }
    }

    preferHardwareH264(pc);

    pc.onicecandidate = (ev) => {
      if (ev.candidate && sock.connected) {
        sock.emit('webrtc:ice', {
          to: watcherId,
          slot: slotRef.current,
          candidate: ev.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed' ||
        pc.iceConnectionState === 'failed' ||
        pc.iceConnectionState === 'closed'
      ) {
        try {
          pc.close();
        } catch {}
        if (peersRef.current.get(watcherId) === pc) {
          peersRef.current.delete(watcherId);
          pendingIceRef.current.delete(watcherId);
          setViewerCount(peersRef.current.size);
        }
      }
    };
    pc.oniceconnectionstatechange = pc.onconnectionstatechange;

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sock.emit('webrtc:offer', {
        to: watcherId,
        slot: slotRef.current,
        sdp: pc.localDescription,
      });
    } catch {
      pc.close();
      peersRef.current.delete(watcherId);
      setViewerCount(peersRef.current.size);
    }
  };

  // Connect Socket.IO WebRTC Signaling
  useEffect(() => {
    const sock = io({
      query: { role: 'camera' },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = sock;

    sock.on('connect', () => {
      setSocketConnected(true);
      if (streamRef.current) {
        const track = streamRef.current.getVideoTracks()[0];
        const s = track?.getSettings?.();
        sock.emit('webrtc:broadcasterJoin', {
          slot: slotRef.current,
          width: s?.width || QUALITY_PRESETS[qualityRef.current].width,
          height: s?.height || QUALITY_PRESETS[qualityRef.current].height,
          fps: Math.round(s?.frameRate || QUALITY_PRESETS[qualityRef.current].fps),
          deviceName: deviceLabel,
        });
      }
    });

    sock.on('disconnect', () => {
      setSocketConnected(false);
      // Do NOT kill active peer-to-peer WebRTC streams on brief signaling Wi-Fi blips!
      // Live video keeps flowing to OBS/Studio while Socket.IO reconnects in the background.
    });

    sock.on('webrtc:watcherJoined', ({ watcherId, slot: reqSlot }: { watcherId: string; slot: string }) => {
      if (reqSlot === slotRef.current) {
        void createOfferForWatcher(watcherId);
      }
    });

    sock.on('webrtc:watcherLeft', ({ watcherId }: { watcherId: string }) => {
      const pc = peersRef.current.get(watcherId);
      if (pc) {
        try {
          pc.close();
        } catch {}
        peersRef.current.delete(watcherId);
        setViewerCount(peersRef.current.size);
      }
    });

    sock.on('webrtc:answer', async ({ from, sdp }: { from: string; sdp: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(from);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const queued = pendingIceRef.current.get(from);
        if (queued && queued.length > 0) {
          pendingIceRef.current.delete(from);
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }
        }
      } catch {
        // ignore stale answer
      }
    });

    sock.on('webrtc:ice', async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(from);
      if (!pc || !candidate) return;
      if (!pc.remoteDescription) {
        const list = pendingIceRef.current.get(from) || [];
        list.push(candidate);
        pendingIceRef.current.set(from, list);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore out-of-order candidate
      }
    });

    return () => {
      closeAllPeers();
      sock.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Screen Wake Lock
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    const requestWakeLock = () => {
      if (nav.wakeLock && document.visibilityState === 'visible') {
        nav.wakeLock
          .request('screen')
          .then((wl) => {
            lock = wl;
          })
          .catch(() => {});
      }
    };
    requestWakeLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
        const track = streamRef.current?.getVideoTracks()[0];
        if (!track || track.readyState === 'ended') {
          setOrientTick((n) => n + 1);
        } else if (socketRef.current?.connected) {
          const s = track.getSettings?.();
          socketRef.current.emit('webrtc:broadcasterJoin', {
            slot: slotRef.current,
            width: s?.width || QUALITY_PRESETS[qualityRef.current].width,
            height: s?.height || QUALITY_PRESETS[qualityRef.current].height,
            fps: Math.round(s?.frameRate || QUALITY_PRESETS[qualityRef.current].fps),
            deviceName: deviceLabel,
          });
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Re-lock landscape camera resolution automatically whenever the phone is turned sideways
    let lastLandscape = window.innerWidth >= window.innerHeight;
    const onOrientChange = () => {
      window.setTimeout(() => {
        const nowLandscape = window.innerWidth >= window.innerHeight;
        if (nowLandscape !== lastLandscape) {
          lastLandscape = nowLandscape;
          setOrientTick((n) => n + 1);
        }
      }, 450);
    };
    window.addEventListener('orientationchange', onOrientChange);
    try {
      const ori = screen.orientation as unknown as { lock?: (m: string) => Promise<void> };
      ori?.lock?.('landscape')?.catch(() => {});
    } catch {}
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('orientationchange', onOrientChange);
      lock?.release().catch(() => {});
    };
  }, []);

  // Periodic keepalive stats heartbeat so server & monitors stay synced
  useEffect(() => {
    const hb = window.setInterval(() => {
      const sock = socketRef.current;
      const track = streamRef.current?.getVideoTracks()[0];
      if (!sock?.connected || !track || track.readyState === 'ended') return;
      const s = track.getSettings?.();
      sock.emit('webrtc:broadcasterStats', {
        slot: slotRef.current,
        width: s?.width || QUALITY_PRESETS[qualityRef.current].width,
        height: s?.height || QUALITY_PRESETS[qualityRef.current].height,
        fps: Math.round(s?.frameRate || QUALITY_PRESETS[qualityRef.current].fps),
      });
    }, 15000);
    return () => window.clearInterval(hb);
  }, []);

  // Acquire hardware 1080p 30/60fps camera stream
  useEffect(() => {
    if (!isSecureEnough) {
      setCameraReady(false);
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setCameraReady(false);
    closeAllPeers();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser camera access requires Safari (iOS) or Chrome (Android) over HTTPS.');
      return;
    }

    const preset = QUALITY_PRESETS[qualityId];
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: preset.width },
          height: { ideal: preset.height },
          aspectRatio: { ideal: 16 / 9 },
          frameRate: { ideal: preset.fps, max: preset.fps },
        },
        audio: false,
      })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = mediaStream;
        const track = mediaStream.getVideoTracks()[0];
        if (track) {
          // Auto-recover if Android/iOS temporarily reclaims the camera sensor
          track.onended = () => {
            if (!cancelled) {
              window.setTimeout(() => {
                setOrientTick((n) => n + 1);
              }, 1000);
            }
          };
          // Optimize encoder for motion smoothness / sharpness
          if ('contentHint' in track) {
            (track as MediaStreamTrack & { contentHint: string }).contentHint = 'motion';
          }
          const st = track.getSettings?.();
          const w = st?.width || preset.width;
          const h = st?.height || preset.height;
          const fps = Math.round(st?.frameRate || preset.fps);
          setActualRes({ w, h, fps });

          if (socketRef.current?.connected) {
            socketRef.current.emit('webrtc:broadcasterJoin', {
              slot: slotRef.current,
              width: w,
              height: h,
              fps,
              deviceName: deviceLabel,
            });
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCameraError(
          err instanceof Error
            ? err.message
            : 'Camera permission denied. Tap Allow Camera in Safari / Chrome.'
        );
      });

    return () => {
      cancelled = true;
      closeAllPeers();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [facingMode, qualityId, isSecureEnough, orientTick]);

  const syncOrientationToStudio = (nextMirror: boolean, nextRot: 0 | 90 | 180 | 270) => {
    setMirrorOut(nextMirror);
    setRotationOut(nextRot);
    if (socketRef.current?.connected) {
      socketRef.current.emit('broadcast:cameraUpdate', {
        id: slotRef.current,
        patch: { mirror: nextMirror, rotation: nextRot },
      });
    }
  };

  const isPortraitFeed = actualRes.h > actualRes.w && rotationOut === 0;

  // Re-announce broadcaster when switching camera slot (1 / 2 / 3)
  useEffect(() => {
    if (!cameraReady || !socketRef.current?.connected) return;
    closeAllPeers();
    socketRef.current.emit('webrtc:broadcasterJoin', {
      slot,
      width: actualRes.w,
      height: actualRes.h,
      fps: actualRes.fps,
      deviceName: deviceLabel,
    });
  }, [slot]);

  // Pause / resume video track cleanly without tearing down WebRTC peers
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = streaming;
    }
  }, [streaming]);

  return (
    <div className="h-[100dvh] w-screen bg-[#0a0a0c] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* Clean Docked Top Bar */}
      <header className="shrink-0 bg-[#111114] border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              !socketConnected
                ? 'bg-amber-600/90 text-white'
                : streaming && cameraReady
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {!socketConnected
              ? 'RECONNECTING'
              : streaming && cameraReady
                ? `CAM ${slot} • ${actualRes.h}p${actualRes.fps}`
                : `CAM ${slot} PAUSED`}
          </span>

          {/* Slot Switcher */}
          <div className="flex items-center bg-[#1a1a1f] border border-white/10 rounded-lg p-0.5 text-[11px] font-semibold">
            {(['1', '2', '3'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSlot(s)}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  slot === s ? 'bg-[#E5C78E] text-[#0e0e10]' : 'text-zinc-400'
                }`}
              >
                {s === '3' ? '2F' : `1F-${s}`}
              </button>
            ))}
          </div>

          {viewerCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1c1c22] border border-white/10 text-[10px] font-semibold text-[#E5C78E]">
              <Zap className="w-2.5 h-2.5" /> WebRTC HD ({viewerCount})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-semibold shrink-0">
          <a
            href="/remote"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1c1c22] border border-white/10 text-zinc-200"
          >
            <Smartphone className="w-3 h-3" /> Remote
          </a>
          <a
            href="/deck"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1c1c22] border border-white/10 text-[#E5C78E]"
          >
            <Grid2x2 className="w-3 h-3" /> Deck
          </a>
        </div>
      </header>

      {/* Main Live Camera Preview */}
      <main className="flex-1 min-h-0 relative bg-black flex items-center justify-center overflow-hidden">
        {!isSecureEnough ? (
          <div className="max-w-sm mx-auto p-6 rounded-2xl bg-[#16161a] border border-white/10 text-center space-y-3">
            <ShieldAlert className="w-9 h-9 text-[#E5C78E] mx-auto" />
            <div className="text-base font-semibold text-white">Secure HTTPS Required for Camera</div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              iOS Safari requires local HTTPS to unlock your camera. Tap below, then tap{' '}
              <strong className="text-zinc-200">Show Details → Visit this Website</strong> once.
            </p>
            <a
              href={httpsUrl}
              className="block w-full py-3 rounded-xl bg-[#E5C78E] text-[#0e0e10] font-bold text-sm"
            >
              Open Hardware HD Camera (HTTPS)
            </a>
          </div>
        ) : cameraError ? (
          <div className="max-w-sm mx-auto p-6 rounded-2xl bg-[#16161a] border border-white/10 text-center space-y-3">
            <Camera className="w-9 h-9 text-red-400 mx-auto" />
            <div className="text-sm font-semibold text-white">Camera Permission Needed</div>
            <p className="text-xs text-zinc-400">{cameraError}</p>
            <button
              onClick={() => setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))}
              className="w-full py-2.5 rounded-xl bg-[#E5C78E] text-[#0e0e10] font-bold text-xs"
            >
              Retry Camera
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain bg-black"
              style={{
                transform: `${mirrorOut ? 'scaleX(-1) ' : ''}${rotationOut ? `rotate(${rotationOut}deg)` : ''}`.trim() || undefined,
              }}
            />
            {isPortraitFeed && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-500/60 text-amber-200 text-[11px] font-medium text-center max-w-[92%] shadow-lg">
                Portrait feed ({actualRes.w}×{actualRes.h}) — unlock phone Rotation Lock &amp; turn sideways, or tap <strong>Rotate 90°</strong>
              </div>
            )}
          </>
        )}
      </main>

      {/* Clean Docked Bottom Controls */}
      <footer className="shrink-0 bg-[#111114] border-t border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
        <button
          onClick={() => setStreaming((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl active:scale-95 ${
            streaming ? 'bg-[#e53935] text-white' : 'bg-zinc-800 text-zinc-200'
          }`}
        >
          {streaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {streaming ? 'Live HD' : 'Paused'}
        </button>

        <button
          onClick={() => setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1c1c22] border border-white/10 text-zinc-200 active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {facingMode === 'environment' ? 'Back' : 'Front'}
        </button>

        <button
          onClick={() => {
            const nextRot = ((rotationOut + 90) % 360) as 0 | 90 | 180 | 270;
            syncOrientationToStudio(mirrorOut, nextRot);
          }}
          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border active:scale-95 ${
            rotationOut !== 0
              ? 'bg-[#E5C78E] border-transparent text-[#0e0e10]'
              : 'bg-[#1c1c22] border-white/10 text-zinc-200'
          }`}
          title="Rotate live camera orientation by 90° (fixes portrait-locked phones)"
        >
          <RotateCw className="w-3.5 h-3.5" /> {rotationOut}°
        </button>

        <button
          onClick={() => syncOrientationToStudio(!mirrorOut, rotationOut)}
          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border active:scale-95 ${
            mirrorOut
              ? 'bg-[#E5C78E] border-transparent text-[#0e0e10]'
              : 'bg-[#1c1c22] border-white/10 text-zinc-200'
          }`}
          title="Flip / Un-mirror horizontal image"
        >
          <FlipHorizontal2 className="w-3.5 h-3.5" /> {mirrorOut ? 'Flipped' : 'Flip'}
        </button>

        <div className="flex items-center bg-[#1a1a1f] border border-white/10 rounded-xl p-0.5 text-[11px]">
          {(['1080p60', '1080p30', '720p60'] as const).map((qid) => (
            <button
              key={qid}
              onClick={() => setQualityId(qid)}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                qualityId === qid ? 'bg-[#E5C78E] text-[#0e0e10]' : 'text-zinc-400'
              }`}
            >
              {QUALITY_PRESETS[qid].label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setDimmed(true)}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#1c1c22] border border-white/10 text-zinc-400 active:scale-95"
        >
          <Moon className="w-3.5 h-3.5" /> Dim
        </button>
      </footer>

      {dimmed && (
        <div
          onClick={() => setDimmed(false)}
          className="fixed inset-0 z-50 bg-black/98 flex flex-col items-center justify-center text-center p-6"
        >
          <div className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">
            Battery Saver — Cam {slot} Streaming {actualRes.h}p{actualRes.fps} (WebRTC HD)
          </div>
          <div className="text-[11px] text-zinc-600 mt-1">Tap anywhere to wake controls</div>
        </div>
      )}
    </div>
  );
};
