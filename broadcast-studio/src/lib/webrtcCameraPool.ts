import { io, type Socket } from 'socket.io-client';

export type CamSlot = '1' | '2' | '3';

export interface CameraStreamSnapshot {
  stream: MediaStream | null;
  connected: boolean;
}

type StreamListener = (snap: CameraStreamSnapshot) => void;

interface SlotEntry {
  slot: CamSlot;
  listeners: Set<StreamListener>;
  pc: RTCPeerConnection | null;
  stream: MediaStream | null;
  connected: boolean;
  activeBroadcasterId: string | null;
  pendingCandidates: RTCIceCandidateInit[];
  disconnectTimer: number | null;
  lingerTimer: number | null;
  handshakeStartedAt: number;
}

let poolSocket: Socket | null = null;
let watchdogTimer: number | null = null;

const entries: Record<CamSlot, SlotEntry> = {
  '1': createEntry('1'),
  '2': createEntry('2'),
  '3': createEntry('3'),
};

function createEntry(slot: CamSlot): SlotEntry {
  return {
    slot,
    listeners: new Set(),
    pc: null,
    stream: null,
    connected: false,
    activeBroadcasterId: null,
    pendingCandidates: [],
    disconnectTimer: null,
    lingerTimer: null,
    handshakeStartedAt: 0,
  };
}

function notify(entry: SlotEntry) {
  const snap: CameraStreamSnapshot = {
    stream: entry.stream,
    connected: entry.connected,
  };
  for (const fn of entry.listeners) {
    try {
      fn(snap);
    } catch {
      // ignore listener failure
    }
  }
}

function clearDisconnectTimer(entry: SlotEntry) {
  if (entry.disconnectTimer !== null) {
    window.clearTimeout(entry.disconnectTimer);
    entry.disconnectTimer = null;
  }
}

function clearLingerTimer(entry: SlotEntry) {
  if (entry.lingerTimer !== null) {
    window.clearTimeout(entry.lingerTimer);
    entry.lingerTimer = null;
  }
}

function isHealthy(entry: SlotEntry): boolean {
  if (!entry.connected || !entry.pc || !entry.stream) return false;
  const cs = entry.pc.connectionState;
  const ics = entry.pc.iceConnectionState;
  return cs === 'connected' || ics === 'connected' || ics === 'completed';
}

function closePc(entry: SlotEntry) {
  clearDisconnectTimer(entry);
  entry.pendingCandidates = [];
  entry.handshakeStartedAt = 0;
  entry.connected = false;
  entry.stream = null;
  if (entry.pc) {
    try {
      entry.pc.ontrack = null;
      entry.pc.onicecandidate = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
    } catch {}
    entry.pc = null;
  }
  notify(entry);
}

function requestWatch(entry: SlotEntry) {
  if (!poolSocket?.connected) return;
  if (entry.listeners.size === 0) return;
  entry.handshakeStartedAt = Date.now();
  poolSocket.emit('webrtc:watch', { slot: entry.slot });
}

function scheduleReconnect(entry: SlotEntry, delayMs = 900) {
  closePc(entry);
  if (entry.listeners.size === 0) return;
  clearDisconnectTimer(entry);
  entry.disconnectTimer = window.setTimeout(() => {
    entry.disconnectTimer = null;
    if (!entry.pc && entry.listeners.size > 0 && poolSocket?.connected) {
      requestWatch(entry);
    }
  }, delayMs);
}

function ensurePoolSocket(): Socket {
  if (poolSocket) return poolSocket;

  const sock = io({
    query: { role: 'camera-viewer' },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
  poolSocket = sock;

  sock.on('connect', () => {
    for (const slot of ['1', '2', '3'] as const) {
      const entry = entries[slot];
      if (entry.listeners.size > 0 && !isHealthy(entry)) {
        requestWatch(entry);
      }
    }
  });

  sock.on('webrtc:broadcasterReady', ({ slot }: { slot: string }) => {
    if (slot !== '1' && slot !== '2' && slot !== '3') return;
    const entry = entries[slot];
    if (entry.listeners.size === 0) return;
    if (!isHealthy(entry)) {
      closePc(entry);
      requestWatch(entry);
    }
  });

  sock.on(
    'webrtc:offer',
    async ({ from, slot, sdp }: { from: string; slot: string; sdp: RTCSessionDescriptionInit }) => {
      if (slot !== '1' && slot !== '2' && slot !== '3') return;
      const entry = entries[slot];
      if (entry.listeners.size === 0) return;

      closePc(entry);
      entry.activeBroadcasterId = from;
      entry.handshakeStartedAt = Date.now();

      const pc = new RTCPeerConnection({ iceServers: [] });
      entry.pc = pc;

      pc.ontrack = (ev) => {
        if (entry.pc !== pc) return;
        clearDisconnectTimer(entry);
        const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
        entry.stream = remoteStream;
        entry.connected = true;
        notify(entry);
      };

      pc.onicecandidate = (ev) => {
        if (entry.pc !== pc) return;
        if (ev.candidate && entry.activeBroadcasterId && sock.connected) {
          sock.emit('webrtc:ice', {
            to: entry.activeBroadcasterId,
            slot,
            candidate: ev.candidate,
          });
        }
      };

      const handleState = () => {
        if (entry.pc !== pc) return;
        const cs = pc.connectionState;
        const ics = pc.iceConnectionState;
        if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
          clearDisconnectTimer(entry);
          if (entry.stream && !entry.connected) {
            entry.connected = true;
            notify(entry);
          }
          return;
        }
        if (cs === 'failed' || cs === 'closed' || ics === 'failed' || ics === 'closed') {
          scheduleReconnect(entry, 800);
          return;
        }
        if (cs === 'disconnected' || ics === 'disconnected') {
          if (entry.disconnectTimer === null) {
            entry.disconnectTimer = window.setTimeout(() => {
              entry.disconnectTimer = null;
              if (
                entry.pc === pc &&
                (pc.connectionState === 'disconnected' ||
                  pc.connectionState === 'failed' ||
                  pc.iceConnectionState === 'disconnected' ||
                  pc.iceConnectionState === 'failed')
              ) {
                scheduleReconnect(entry, 400);
              }
            }, 3500);
          }
        }
      };

      pc.onconnectionstatechange = handleState;
      pc.oniceconnectionstatechange = handleState;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        if (entry.pc !== pc) return;
        if (entry.pendingCandidates.length > 0) {
          const queued = entry.pendingCandidates;
          entry.pendingCandidates = [];
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
              // ignore stale candidate
            }
          }
        }
        if (entry.pc !== pc) return;
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sock.emit('webrtc:answer', {
          to: from,
          slot,
          sdp: pc.localDescription,
        });
      } catch {
        scheduleReconnect(entry, 1000);
      }
    }
  );

  sock.on(
    'webrtc:ice',
    async ({ from, slot, candidate }: { from: string; slot: string; candidate: RTCIceCandidateInit }) => {
      if (slot !== '1' && slot !== '2' && slot !== '3') return;
      const entry = entries[slot];
      const pc = entry.pc;
      if (!pc || !candidate || (entry.activeBroadcasterId && from !== entry.activeBroadcasterId)) return;
      if (!pc.remoteDescription) {
        entry.pendingCandidates.push(candidate);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore out-of-order candidate
      }
    }
  );

  if (watchdogTimer === null) {
    watchdogTimer = window.setInterval(() => {
      if (!poolSocket?.connected) return;
      for (const slot of ['1', '2', '3'] as const) {
        const entry = entries[slot];
        if (entry.listeners.size === 0) continue;
        if (!entry.pc) {
          requestWatch(entry);
        } else if (
          !entry.connected &&
          entry.handshakeStartedAt > 0 &&
          Date.now() - entry.handshakeStartedAt > 8000
        ) {
          scheduleReconnect(entry, 250);
        }
      }
    }, 3000);
  }

  return sock;
}

/**
 * Subscribe to a shared, hot-standby WebRTC camera stream for slot 1, 2, or 3.
 * Multiple views (Dashboard Preview, Dashboard Live, Cameras Monitor, OBS Program)
 * reuse ONE single RTCPeerConnection per camera — giving 0ms instant camera switching
 * with zero blurry bitrate ramp-up and dramatically lower phone/Wi-Fi load.
 */
export function subscribeCameraStream(slot: CamSlot, listener: StreamListener): () => void {
  const sock = ensurePoolSocket();
  const entry = entries[slot];

  clearLingerTimer(entry);
  entry.listeners.add(listener);

  // Immediately deliver already-warm stream on frame 0!
  listener({ stream: entry.stream, connected: entry.connected });

  if (!entry.pc && sock.connected) {
    requestWatch(entry);
  }

  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) {
      // Keep stream hot for 15s so fast tab/camera switches stay 0ms instant
      clearLingerTimer(entry);
      entry.lingerTimer = window.setTimeout(() => {
        entry.lingerTimer = null;
        if (entry.listeners.size === 0) {
          if (poolSocket?.connected) {
            poolSocket.emit('webrtc:unwatch', { slot });
          }
          closePc(entry);
        }
      }, 15000);
    }
  };
}
