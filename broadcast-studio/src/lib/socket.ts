import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AppSettings,
  BroadcastState,
  LibraryChangedEvent,
  LibraryEntity,
  ObsStatus,
} from '../../shared/types';

let sharedSocket: Socket | null = null;
let sharedRole = 'operator';

const DEFAULT_CLIENT_STATE: BroadcastState = {
  emergencyBlank: false,
  graphicsHidden: false,
  moodTheme: 'thanksgiving-gold',
  renderQuality: 'balanced',
  channelBug: {
    visible: false,
    label: '',
    showLiveDot: false,
    position: 'top-right',
    opacity: 0.9,
  },
  ticker: {
    visible: false,
    label: 'NEW LIFE ANNOUNCEMENTS',
    items: [
      'Welcome to New Life Church of Jesus Christ — We are glad you are worshipping with us today.',
    ],
    speed: 'normal',
  },
  qrOverlay: {
    visible: false,
    title: 'CONNECT WITH NEW LIFE',
    subtitle: 'Scan for Prayer Requests, Photos & Fellowship Info',
    url: 'https://www.facebook.com',
    position: 'bottom-right',
  },
  sparkleBurstSeq: 0,
  stageAlert: {
    visible: false,
    message: '',
    urgent: false,
  },
  videoLoop: {
    visible: false,
    assetId: null,
    title: '',
    fileUrl: null,
    loop: true,
    playing: true,
    muted: true,
    volume: 1,
    fit: 'cover',
  },
  cameras: {
    activeId: '1',
    channels: {
      '1': { id: '1', name: '1F Pulpit — Main', streamUrl: '', zoom: 1, panX: 0, panY: 0, glideMs: 850, mirror: false, rotation: 0, autoTrack: true },
      '2': { id: '2', name: '1F Pulpit — Angle 2', streamUrl: '', zoom: 1, panX: 0, panY: 0, glideMs: 850, mirror: false, rotation: 0, autoTrack: false },
      '3': { id: '3', name: '2F Musicians', streamUrl: '', zoom: 1, panX: 0, panY: 0, glideMs: 850, mirror: false, rotation: 0, autoTrack: false },
    },
    autoDirector: {
      enabled: false,
      intervalSec: 15,
      includeSplit: true,
      gentleMotion: true,
    },
  },
  programLayout: 'full-cam',
  lyrics: {
    visible: false,
    blank: false,
    songId: null,
    songTitle: '',
    artist: '',
    sectionLabel: '',
    livestreamSlideIndex: 0,
    livestreamLines: [],
    nextLivestreamLines: [],
    livestreamTotalSlides: 0,
    sanctuarySlideIndex: 0,
    sanctuaryLines: [],
    sanctuaryTotalSlides: 0,
  },
  presentation: {
    visible: false,
    presentationId: null,
    title: '',
    fileUrl: null,
    format: 'pdf',
    currentPage: 1,
    totalPages: 1,
    blackScreen: false,
    tweak: null,
    pptxSlide: null,
  },
  scripture: {
    visible: false,
    reference: '',
    book: '',
    chapter: 1,
    verseRange: '',
    translation: 'KJV',
    text: '',
    displayMode: 'lower-third',
    bilingual: false,
    secondaryTranslation: '',
    secondaryReference: '',
    secondaryText: '',
  },
  graphics: {
    visible: false,
    templateId: null,
    name: '',
    type: 'welcome',
    fields: {},
    backgroundUrl: null,
    transition: 'fade',
    transitionSeq: 0,
  },
  transitionOverlay: {
    active: false,
    type: 'none',
    title: '',
    subtitle: '',
    eyebrow: '',
    artworkUrl: null,
    accentColor: '#CFAF78',
    triggeredAt: 0,
    durationMs: 2600,
  },
  countdown: {
    visible: false,
    status: 'idle',
    durationSeconds: 600,
    remainingSeconds: 600,
    targetEndTime: null,
    heading: 'NEW LIFE CHURCH OF JESUS CHRIST',
    subheading: '',
    completionMessage: 'WELCOME TO WORSHIP',
    autoTransitionGraphicId: null,
    autoHideOnComplete: false,
    lastAutoTriggeredName: null,
    backgroundUrl: null,
    slideshowEnabled: false,
    slideshowUrls: [],
    slideshowIntervalSec: 8,
  },
  bgMusic: {
    playing: false,
    title: '',
    fileUrl: null,
    volume: 65,
    loop: true,
    autoStartWithCountdown: true,
    fadeOutOnCountdownEnd: true,
    fadeOutSeq: 0,
  },
  rundown: {
    activeServiceId: null,
    activeSegmentId: null,
  },
  updatedAt: 0,
};

export function normalizeBroadcastState(raw: Partial<BroadcastState> | null | undefined): BroadcastState {
  const s = raw || {};
  return {
    ...DEFAULT_CLIENT_STATE,
    ...s,
    channelBug: { ...DEFAULT_CLIENT_STATE.channelBug, ...(s.channelBug || {}) },
    ticker: {
      ...DEFAULT_CLIENT_STATE.ticker,
      ...(s.ticker || {}),
      items: Array.isArray(s.ticker?.items) ? s.ticker.items : DEFAULT_CLIENT_STATE.ticker.items,
    },
    qrOverlay: { ...DEFAULT_CLIENT_STATE.qrOverlay, ...(s.qrOverlay || {}) },
    stageAlert: { ...DEFAULT_CLIENT_STATE.stageAlert, ...(s.stageAlert || {}) },
    videoLoop: { ...DEFAULT_CLIENT_STATE.videoLoop, ...(s.videoLoop || {}) },
    cameras: {
      activeId: s.cameras?.activeId || '1',
      channels: {
        '1': { ...DEFAULT_CLIENT_STATE.cameras.channels['1'], ...(s.cameras?.channels?.['1'] || {}) },
        '2': { ...DEFAULT_CLIENT_STATE.cameras.channels['2'], ...(s.cameras?.channels?.['2'] || {}) },
        '3': { ...DEFAULT_CLIENT_STATE.cameras.channels['3'], ...(s.cameras?.channels?.['3'] || {}) },
      },
      autoDirector: {
        ...DEFAULT_CLIENT_STATE.cameras.autoDirector!,
        ...(s.cameras?.autoDirector || {}),
      },
    },
    lyrics: {
      ...DEFAULT_CLIENT_STATE.lyrics,
      ...(s.lyrics || {}),
      livestreamLines: Array.isArray(s.lyrics?.livestreamLines) ? s.lyrics.livestreamLines : [],
      nextLivestreamLines: Array.isArray(s.lyrics?.nextLivestreamLines) ? s.lyrics.nextLivestreamLines : [],
      sanctuaryLines: Array.isArray(s.lyrics?.sanctuaryLines) ? s.lyrics.sanctuaryLines : [],
    },
    presentation: { ...DEFAULT_CLIENT_STATE.presentation, ...(s.presentation || {}) },
    scripture: { ...DEFAULT_CLIENT_STATE.scripture, ...(s.scripture || {}) },
    graphics: {
      ...DEFAULT_CLIENT_STATE.graphics,
      ...(s.graphics || {}),
      fields: s.graphics?.fields || {},
    },
    transitionOverlay: { ...DEFAULT_CLIENT_STATE.transitionOverlay, ...(s.transitionOverlay || {}) },
    countdown: {
      ...DEFAULT_CLIENT_STATE.countdown,
      ...(s.countdown || {}),
      slideshowUrls: Array.isArray(s.countdown?.slideshowUrls) ? s.countdown.slideshowUrls : [],
    },
    bgMusic: {
      ...DEFAULT_CLIENT_STATE.bgMusic!,
      ...(s.bgMusic || {}),
    },
    rundown: { ...DEFAULT_CLIENT_STATE.rundown, ...(s.rundown || {}) },
  };
}

export function getStudioSocket(role = 'operator'): Socket {
  if (!sharedSocket) {
    sharedRole = role;
    sharedSocket = io(window.location.origin, {
      query: { role },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });
  } else if (role !== sharedRole) {
    sharedRole = role;
  }
  return sharedSocket;
}

export interface BroadcastContextValue {
  socketConnected: boolean;
  reconnecting: boolean;
  state: BroadcastState | null;
  settings: AppSettings | null;
  obsStatus: ObsStatus | null;
  emit: (event: string, payload?: unknown) => void;
}

export function useBroadcastConnection(role: 'operator' | 'renderer' = 'operator'): BroadcastContextValue {
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [state, setState] = useState<BroadcastState | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [obsStatus, setObsStatus] = useState<ObsStatus | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = getStudioSocket(role);
    socketRef.current = socket;

    const onConnect = () => {
      setSocketConnected(true);
      setReconnecting(false);
      socket.emit('state:request');
    };

    const onDisconnect = () => {
      setSocketConnected(false);
      setReconnecting(true);
    };

    const onReconnectAttempt = () => {
      setReconnecting(true);
    };

    const onState = (next: Partial<BroadcastState>) => setState(normalizeBroadcastState(next));
    const onSettings = (next: AppSettings) => setSettings(next);
    const onObs = (next: ObsStatus) => setObsStatus(next);

    let knownServerVersion: string | null = null;
    const onServerVersion = (ver: string) => {
      if (knownServerVersion && knownServerVersion !== ver && role === 'renderer') {
        window.location.reload();
        return;
      }
      knownServerVersion = ver;
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('server:version', onServerVersion);
    socket.on('broadcast:state', onState);
    socket.on('settings:updated', onSettings);
    socket.on('obs:status', onObs);

    if (socket.connected) {
      setSocketConnected(true);
      socket.emit('state:request');
    } else {
      fetch('/api/state')
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setState((prev) => prev ?? normalizeBroadcastState(s)))
        .catch(() => {});
      fetch('/api/settings')
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setSettings((prev) => prev ?? s))
        .catch(() => {});
      fetch('/api/obs/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setObsStatus((prev) => prev ?? s))
        .catch(() => {});
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('server:version', onServerVersion);
      socket.off('broadcast:state', onState);
      socket.off('settings:updated', onSettings);
      socket.off('obs:status', onObs);
    };
  }, [role]);

  const emit = useCallback(
    (event: string, payload?: unknown) => {
      const socket = socketRef.current || getStudioSocket(role);
      if (payload === undefined) {
        socket.emit(event);
      } else {
        socket.emit(event, payload);
      }
    },
    [role]
  );

  return {
    socketConnected,
    reconnecting,
    state,
    settings,
    obsStatus,
    emit,
  };
}

/**
 * Subscribe to real-time database/library updates pushed from the backend
 * whenever any connected laptop or peer sync creates, edits, or deletes items.
 */
export function useLibrarySync(
  entities: LibraryEntity[],
  onChanged: (evt: LibraryChangedEvent) => void
): void {
  const cbRef = useRef(onChanged);
  cbRef.current = onChanged;
  const entityKey = entities.join(',');

  useEffect(() => {
    const socket = getStudioSocket('operator');
    const wanted = new Set(entityKey.split(',').filter(Boolean));
    const handler = (evt: LibraryChangedEvent) => {
      if (!evt) return;
      if (evt.entity === 'all' || wanted.has('all') || wanted.has(evt.entity)) {
        cbRef.current(evt);
      }
    };
    socket.on('library:changed', handler);
    return () => {
      socket.off('library:changed', handler);
    };
  }, [entityKey]);
}
