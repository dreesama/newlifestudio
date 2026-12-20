import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  Bookmark,
  Camera,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Mic,
  MicOff,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Scissors,
  Sliders,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import QRCode from 'qrcode';
import { io, type Socket } from 'socket.io-client';
import type {
  AnalyzedMediaResult,
  BroadcastState,
  MediaAsset,
  NetworkInfo,
  ObsStatus,
  ReelAudioPreset,
  ReelBrandingStyle,
  ReelCameraMode,
  ReelColorGrade,
  ReelEngineStatus,
  ReelHighlightMarker,
  ReelIntroStyle,
  ReelOrientation,
  ReelOutroStyle,
  ReelProject,
  ReelSubtitleCue,
  ReelSubtitleStyle,
} from '../../shared/types';
import { apiJson, apiUpload, formatBytes, formatClock } from '../lib/api';
import { useToast } from '../components/ToastContext';

interface ReelsStudioPageProps {
  state: BroadcastState;
  obsStatus?: ObsStatus | null;
}

interface StudioRelaySlotInfo {
  slot: '1' | '2' | '3';
  connected: boolean;
  mode?: 'webrtc' | 'mjpeg' | 'offline';
  fps: number;
  width: number;
  height: number;
  deviceName: string;
  mjpegUrl: string;
}

type ReelsTab = 'create' | 'live-capture' | 'library';
type PreviewStageMode = 'clip' | 'intro' | 'outro';

const WISDOM_KEYWORDS = [
  'god is',
  'jesus',
  'grace',
  'faith',
  'thanksgiving',
  'grateful',
  'thankful',
  'remember this',
  'hear me',
  'church',
  'scripture',
  'promise',
  'salvation',
  'miracle',
  'blessing',
  'hallelujah',
  'amen',
  'love of god',
  'ginoo',
  'grasya',
  'pasalamat',
  'kalipay',
  'gugma',
  'pagtuo',
  'panginoon',
  'biyaya',
  'salamat',
];

function scoreWisdomSentence(text: string): number {
  const lower = text.toLowerCase();
  let score = 55;
  for (const kw of WISDOM_KEYWORDS) {
    if (lower.includes(kw)) score += 12;
  }
  const wordCount = lower.split(/\s+/).filter(Boolean).length;
  if (wordCount >= 6 && wordCount <= 26) score += 8;
  return Math.min(99, score);
}

function splitTextIntoSubtitleCues(text: string, totalDurationSec: number): ReelSubtitleCue[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const chunks: string[] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= 6 || /[.!?]$/.test(w)) {
      chunks.push(cur.join(' '));
      cur = [];
    }
  }
  if (cur.length > 0) chunks.push(cur.join(' '));
  const dur = Math.max(2, totalDurationSec);
  const seg = dur / Math.max(1, chunks.length);
  return chunks.map((line, i) => ({
    id: `auto-${Date.now()}-${i}`,
    startSec: Number((i * seg).toFixed(1)),
    endSec: Number(Math.min(dur, (i + 1) * seg).toFixed(1)),
    text: line,
  }));
}

interface TranscriptEntry {
  id: string;
  sec: number;
  text: string;
  score: number;
}

export const ReelsStudioPage: React.FC<ReelsStudioPageProps> = ({ state, obsStatus }) => {
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<ReelsTab>('create');
  const [engineStatus, setEngineStatus] = useState<ReelEngineStatus | null>(null);
  const [videos, setVideos] = useState<MediaAsset[]>([]);
  const [logoAssets, setLogoAssets] = useState<MediaAsset[]>([]);
  const [highlights, setHighlights] = useState<ReelHighlightMarker[]>([]);
  const [projects, setProjects] = useState<ReelProject[]>([]);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [analyzeWarning, setAnalyzeWarning] = useState<string | null>(null);

  // Reel composer state
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [secondAngleUrl, setSecondAngleUrl] = useState<string>('');
  const [thirdAngleUrl, setThirdAngleUrl] = useState<string>('');
  const [motionTrack, setMotionTrack] = useState<boolean>(true);
  const [trackKeyframes, setTrackKeyframes] = useState<Array<{ t: number; x: number; y: number }>>([]);
  const [transcribing, setTranscribing] = useState<boolean>(false);
  const [videoDuration, setVideoDuration] = useState<number>(30);
  const [currentPlaySec, setCurrentPlaySec] = useState<number>(0);
  const [title, setTitle] = useState<string>('Trust Him, Not Understand Him');
  const [startSec, setStartSec] = useState<number>(0);
  const [endSec, setEndSec] = useState<number>(25);
  const [orientation, setOrientation] = useState<ReelOrientation>('9:16');
  const [cameraMode, setCameraMode] = useState<ReelCameraMode>('square-letterbox');
  const [audioPreset, setAudioPreset] = useState<ReelAudioPreset>('sermon-clarity');
  const [subtitleStyle, setSubtitleStyle] = useState<ReelSubtitleStyle>('cinema-small-caps');
  const [introStyle, setIntroStyle] = useState<ReelIntroStyle>('none');
  const [outroStyle, setOutroStyle] = useState<ReelOutroStyle>('none');
  const [outroCta, setOutroCta] = useState<string>('Join Us This Sunday • Worship With Us');
  const [colorGrade, setColorGrade] = useState<ReelColorGrade>('moody-sermon');
  const [headerBadge, setHeaderBadge] = useState<string>('');
  const [scriptureBadge, setScriptureBadge] = useState<string>('');
  const [subtitles, setSubtitles] = useState<ReelSubtitleCue[]>([
    { id: 'c1', startSec: 0, endSec: 4, text: 'Foundational belief and understanding\nthat God is not a problem to be solved.' },
  ]);
  const [pasteScript, setPasteScript] = useState<string>('');
  const [previewStage, setPreviewStage] = useState<PreviewStageMode>('clip');
  const [showSafeGuide, setShowSafeGuide] = useState<boolean>(false);
  const [branding, setBranding] = useState<ReelBrandingStyle>({
    showLogoWatermark: false,
    logoUrl: '/brand/new-life-logo.png',
    logoPosition: 'top-right',
    logoSize: 88,
    logoOpacity: 85,
    logoMargin: 36,
    headerTextColor: '#CFAF78',
    headerBgColor: '#0E0E10',
    headerBgOpacity: 0,
    headerFontSize: 32,
    subtitleTextColor: '#FFFFFF',
    subtitleBgColor: '#0E0E10',
    subtitleBgOpacity: 0,
    subtitleFontSize: 44,
    subtitlePosition: 'center',
    showProgressBar: false,
    accentColor: '#CFAF78',
  });

  const applyReelStylePreset = (preset: 'simple-impactful' | 'worship-clean' | 'dynamic-multi') => {
    if (preset === 'simple-impactful') {
      setOrientation('9:16');
      setCameraMode('square-letterbox');
      setSubtitleStyle('cinema-small-caps');
      setColorGrade('moody-sermon');
      setIntroStyle('none');
      setOutroStyle('none');
      setHeaderBadge('');
      setScriptureBadge('');
      setBranding((prev) => ({
        ...prev,
        showLogoWatermark: false,
        showProgressBar: false,
        subtitlePosition: 'center',
        subtitleFontSize: 44,
        subtitleBgOpacity: 0,
        subtitleTextColor: '#FFFFFF',
      }));
      pushToast({ type: 'success', message: 'Applied "Simple & Impactful" classic sermon reel style.' });
    } else if (preset === 'worship-clean') {
      setOrientation('9:16');
      setCameraMode('center-medium');
      setSubtitleStyle('worship-center');
      setColorGrade('warm-sanctuary');
      setIntroStyle('none');
      setOutroStyle('none');
      setHeaderBadge('');
      setScriptureBadge('');
      setBranding((prev) => ({
        ...prev,
        showLogoWatermark: true,
        logoOpacity: 75,
        showProgressBar: false,
        subtitlePosition: 'center',
        subtitleFontSize: 64,
        subtitleBgOpacity: 0,
        subtitleTextColor: '#FFFFFF',
      }));
      pushToast({ type: 'success', message: 'Applied "Full-Screen Worship" clean reel style.' });
    } else {
      setOrientation('9:16');
      setCameraMode('dynamic-3-angle');
      setSubtitleStyle('bold-modern');
      setColorGrade('clean-broadcast');
      setIntroStyle('church-crest');
      setOutroStyle('church-invite');
      setHeaderBadge('New Life Church');
      setBranding((prev) => ({
        ...prev,
        showLogoWatermark: true,
        showProgressBar: true,
        subtitlePosition: 'bottom',
        subtitleFontSize: 64,
        subtitleBgOpacity: 0,
        subtitleTextColor: '#FFFFFF',
      }));
      pushToast({ type: 'success', message: 'Applied "Dynamic Multi-Angle" highlight style.' });
    }
  };
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [autoGenerating, setAutoGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [qrModalReel, setQrModalReel] = useState<{ reel: ReelProject; svg: string } | null>(null);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const logoUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Live Capture (Studio Camera / Local Camera + Focusrite Audio + Web Speech Wisdom Detector)
  const [studioRelay, setStudioRelay] = useState<Record<'1' | '2' | '3', StudioRelaySlotInfo> | null>(null);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [selectedAudioId, setSelectedAudioId] = useState<string>('');
  const [scanningDevices, setScanningDevices] = useState(false);
  const [captureActive, setCaptureActive] = useState(false);
  const [captureHasAudio, setCaptureHasAudio] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [vuLevel, setVuLevel] = useState(0);
  const [speechLang, setSpeechLang] = useState<'en-US' | 'fil-PH'>('en-US');
  const [speechListening, setSpeechListening] = useState(false);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureAudioStreamRef = useRef<MediaStream | null>(null);
  const studioSocketRef = useRef<Socket | null>(null);
  const studioPcRef = useRef<RTCPeerConnection | null>(null);
  const studioCanvasRafRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recStartMsRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const lastAutoLoggedLyricRef = useRef<string>('');

  const isSecureMediaContext =
    typeof window !== 'undefined' &&
    Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia);

  const httpsReelsUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const port = network?.httpsPort || 3443;
    const host = window.location.hostname || network?.preferredLanIp || '127.0.0.1';
    return `https://${host}:${port}/?tab=reels`;
  }, [network?.httpsPort, network?.preferredLanIp]);

  const connectedStudioSlots = useMemo(() => {
    return (['1', '2', '3'] as const)
      .map((slot) => {
        const ch = state.cameras.channels[slot];
        const relay = studioRelay?.[slot];
        const connected = Boolean(relay?.connected || ch?.streamUrl?.trim());
        return { slot, ch, relay, connected };
      })
      .filter((item) => item.connected);
  }, [state.cameras.channels, studioRelay]);

  const detectedFocusriteDevice = useMemo(
    () =>
      audioInputs.find((d) => /focusrite|scarlett/i.test(d.label)) ||
      audioInputs.find((d) => /usb audio/i.test(d.label)) ||
      null,
    [audioInputs]
  );

  const detectedObsAudio = useMemo(() => {
    if (!obsStatus?.connected || !obsStatus.audioInputs.length) return null;
    return (
      obsStatus.audioInputs.find((a) => /focusrite|scarlett|usb audio|mic|aux/i.test(a.inputName)) ||
      obsStatus.audioInputs[0] ||
      null
    );
  }, [obsStatus]);

  const refreshCaptureDevices = async (requestPermission = false) => {
    setScanningDevices(true);
    try {
      const relay = await apiJson<Record<'1' | '2' | '3', StudioRelaySlotInfo>>(
        '/api/camera-stream/status'
      ).catch(() => null);
      if (relay) setStudioRelay(relay);

      if (navigator.mediaDevices?.enumerateDevices) {
        if (requestPermission && navigator.mediaDevices.getUserMedia) {
          // Request audio permission first so Focusrite USB labels unlock even when no local webcam is attached
          try {
            const tempAud = await navigator.mediaDevices.getUserMedia({ audio: true });
            tempAud.getTracks().forEach((t) => t.stop());
          } catch {
            // non-fatal
          }
          try {
            const tempVid = await navigator.mediaDevices.getUserMedia({ video: true });
            tempVid.getTracks().forEach((t) => t.stop());
          } catch {
            // non-fatal when only using Studio Phone Cameras
          }
        }

        const devs = await navigator.mediaDevices.enumerateDevices();
        const vids = devs.filter((d) => d.kind === 'videoinput');
        const auds = devs.filter((d) => d.kind === 'audioinput');
        setVideoInputs(vids);
        setAudioInputs(auds);

        const focusrite =
          auds.find((d) => /focusrite|scarlett/i.test(d.label)) ||
          auds.find((d) => /usb audio/i.test(d.label));
        if (focusrite) {
          setSelectedAudioId((prev) => prev || focusrite.deviceId);
        }

        const obsVirtual = vids.find((d) => /obs virtual/i.test(d.label));
        if (obsVirtual && !relay?.['1']?.connected && !relay?.['2']?.connected && !relay?.['3']?.connected) {
          setSelectedVideoId((prev) => prev || obsVirtual.deviceId);
        }
      }
    } finally {
      setScanningDevices(false);
    }
  };

  const loadAll = async (refreshEngine = false) => {
    try {
      const [status, mediaRows, imgRows, gfxRows, hlRows, projRows, net] = await Promise.all([
        apiJson<ReelEngineStatus>(`/api/reels/status${refreshEngine ? '?refresh=1' : ''}`).catch(() => null),
        apiJson<MediaAsset[]>('/api/media?category=video').catch(() => []),
        apiJson<MediaAsset[]>('/api/media?category=image').catch(() => []),
        apiJson<MediaAsset[]>('/api/media?category=graphic').catch(() => []),
        apiJson<ReelHighlightMarker[]>('/api/reels/highlights').catch(() => []),
        apiJson<ReelProject[]>('/api/reels/projects').catch(() => []),
        apiJson<NetworkInfo>('/api/network').catch(() => null),
      ]);
      if (status) setEngineStatus(status);
      if (Array.isArray(mediaRows)) {
        setVideos(mediaRows);
        if (!sourceUrl && mediaRows.length > 0) {
          setSourceUrl(mediaRows[0].fileUrl);
        }
      }
      const combinedLogos = [...(Array.isArray(imgRows) ? imgRows : []), ...(Array.isArray(gfxRows) ? gfxRows : [])].filter(
        (m) => m.mimeType.startsWith('image/') || /\.(png|jpe?g|webp|svg)$/i.test(m.filename)
      );
      setLogoAssets(combinedLogos);
      if (Array.isArray(hlRows)) setHighlights(hlRows);
      if (Array.isArray(projRows)) setProjects(projRows);
      if (net) setNetwork(net);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadAll();
    void refreshCaptureDevices(false);

    const onDeviceChange = () => {
      void refreshCaptureDevices(false);
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    const relayTimer = window.setInterval(() => {
      apiJson<Record<'1' | '2' | '3', StudioRelaySlotInfo>>('/api/camera-stream/status')
        .then(setStudioRelay)
        .catch(() => {});
    }, 3000);

    return () => {
      window.clearInterval(relayTimer);
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      stopLiveCapture();
    };
  }, []);

  // Auto-select the live connected Studio Phone Camera when no video source is chosen yet
  useEffect(() => {
    if (selectedVideoId) return;
    if (connectedStudioSlots.length > 0) {
      const activeMatch = connectedStudioSlots.find((s) => s.slot === state.cameras.activeId);
      setSelectedVideoId(`studio-cam:${(activeMatch || connectedStudioSlots[0]).slot}`);
    }
  }, [connectedStudioSlots, selectedVideoId, state.cameras.activeId]);

  // Keep <video> srcObject attached reliably when capture becomes active
  useEffect(() => {
    if (captureActive && liveVideoRef.current && mediaStreamRef.current) {
      liveVideoRef.current.srcObject = mediaStreamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [captureActive, activeTab]);

  useEffect(() => {
    if (!recording) return;
    const elapsed = Math.max(0, Math.round((Date.now() - recStartMsRef.current) / 1000));
    if (state.lyrics.visible && !state.lyrics.blank && state.lyrics.livestreamLines.length > 0) {
      const lyricText = state.lyrics.livestreamLines.join(' ');
      if (lyricText && lyricText !== lastAutoLoggedLyricRef.current) {
        lastAutoLoggedLyricRef.current = lyricText;
        setTranscripts((prev) => [
          { id: `lyr-${Date.now()}`, sec: elapsed, text: `[Choir] ${lyricText}`, score: 86 },
          ...prev.slice(0, 79),
        ]);
      }
    }
  }, [recording, state.lyrics.visible, state.lyrics.blank, state.lyrics.livestreamSlideIndex]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => {
      setRecordingSec(Math.floor((Date.now() - recStartMsRef.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, [recording]);

  const activeSubtitlePreview = useMemo(() => {
    const rel = currentPlaySec - startSec;
    return subtitles.find((c) => rel >= c.startSec && rel <= c.endSec)?.text || '';
  }, [subtitles, currentPlaySec, startSec]);

  const acquireStudioCameraStream = (slot: '1' | '2' | '3'): Promise<MediaStream> => {
    const ch = state.cameras.channels[slot];
    const relay = studioRelay?.[slot];

    const isMjpeg =
      relay?.mode === 'mjpeg' ||
      Boolean(
        ch?.streamUrl &&
          !ch.streamUrl.startsWith('webrtc://cam/') &&
          !/\.(mp4|webm|mov|m3u8)(\?.*)?$/i.test(ch.streamUrl)
      );

    if (isMjpeg) {
      const url = relay?.mjpegUrl || ch?.streamUrl;
      return new Promise<MediaStream>((resolve, reject) => {
        if (!url) {
          reject(new Error(`Camera ${slot} has no stream URL.`));
          return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const canvas = document.createElement('canvas');
        canvas.width = relay?.width || 1920;
        canvas.height = relay?.height || 1080;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize canvas capture context.'));
          return;
        }
        let settled = false;
        const draw = () => {
          if (img.naturalWidth > 0) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
          studioCanvasRafRef.current = requestAnimationFrame(draw);
        };
        img.onload = () => {
          if (settled) return;
          settled = true;
          draw();
          resolve(canvas.captureStream(30));
        };
        img.onerror = () => {
          if (settled) return;
          settled = true;
          reject(new Error(`Could not load MJPEG camera feed for slot ${slot}.`));
        };
        img.src = url;
      });
    }

    return new Promise<MediaStream>((resolve, reject) => {
      let settled = false;
      let activeBroadcasterId: string | null = null;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timed out waiting for Studio Camera ${slot} WebRTC feed.`));
        }
      }, 9000);

      const sock = io({
        query: { role: 'camera-viewer' },
        transports: ['websocket', 'polling'],
        reconnection: true,
      });
      studioSocketRef.current = sock;

      const closePc = () => {
        if (studioPcRef.current) {
          try {
            studioPcRef.current.close();
          } catch {}
          studioPcRef.current = null;
        }
      };

      const requestWatch = () => {
        sock.emit('webrtc:watch', { slot });
      };

      sock.on('connect', requestWatch);

      sock.on('webrtc:broadcasterReady', ({ slot: readySlot }: { slot: string }) => {
        if (readySlot === slot) {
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

          const pc = new RTCPeerConnection({ iceServers: [] });
          studioPcRef.current = pc;

          pc.ontrack = (ev) => {
            const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
            if (!settled) {
              settled = true;
              window.clearTimeout(timeout);
              resolve(remoteStream);
            }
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

          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sock.emit('webrtc:answer', {
              to: from,
              slot,
              sdp: pc.localDescription,
            });
          } catch (err) {
            closePc();
            if (!settled) {
              settled = true;
              window.clearTimeout(timeout);
              reject(err instanceof Error ? err : new Error('WebRTC handshake failed.'));
            }
          }
        }
      );

      sock.on(
        'webrtc:ice',
        async ({ from, slot: iceSlot, candidate }: { from: string; slot: string; candidate: RTCIceCandidateInit }) => {
          const pc = studioPcRef.current;
          if (iceSlot !== slot || !pc || !candidate || (activeBroadcasterId && from !== activeBroadcasterId)) return;
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch {
            // ignore
          }
        }
      );
    });
  };

  const attachVuMeter = (stream: MediaStream) => {
    const audioTracks = stream.getAudioTracks();
    setCaptureHasAudio(audioTracks.length > 0);
    if (audioTracks.length === 0) {
      setVuLevel(0);
      return;
    }
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    const tickVu = () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      setVuLevel(Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 280)));
      rafRef.current = requestAnimationFrame(tickVu);
    };
    tickVu();
  };

  const startLiveCapture = async () => {
    stopLiveCapture();

    // PATH A: Capture directly from a Connected Studio Camera (Phone Cam 1/2/3) + Focusrite Audio
    if (selectedVideoId.startsWith('studio-cam:')) {
      const slot = selectedVideoId.replace('studio-cam:', '') as '1' | '2' | '3';
      try {
        const videoStream = await acquireStudioCameraStream(slot);
        let audioTracks: MediaStreamTrack[] = [];
        let audioWarning = '';

        if (navigator.mediaDevices?.getUserMedia) {
          try {
            const audStream = await navigator.mediaDevices.getUserMedia({
              audio: selectedAudioId
                ? {
                    deviceId: { exact: selectedAudioId },
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    sampleRate: 48000,
                  }
                : {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    sampleRate: 48000,
                  },
            });
            captureAudioStreamRef.current = audStream;
            audioTracks = audStream.getAudioTracks();
            void refreshCaptureDevices(false);
          } catch (audErr) {
            audioWarning =
              audErr instanceof Error
                ? `Audio input unavailable (${audErr.message}).`
                : 'Audio input unavailable.';
          }
        } else {
          audioWarning =
            'Open HTTPS (:3443) to unlock Focusrite USB audio capture in this browser.';
        }

        const combined = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
        mediaStreamRef.current = combined;
        setCaptureActive(true);
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = combined;
          liveVideoRef.current.play().catch(() => {});
        }
        attachVuMeter(combined);

        const camName = state.cameras.channels[slot]?.name || `Camera ${slot}`;
        if (audioTracks.length > 0) {
          pushToast({
            type: 'success',
            message: `${camName} + ${audioTracks[0].label || 'Focusrite audio'} connected!`,
          });
        } else {
          pushToast({
            type: 'warn',
            message: `${camName} video connected (no browser audio). ${audioWarning}`,
          });
        }
      } catch (err: unknown) {
        stopLiveCapture();
        pushToast({
          type: 'error',
          message: err instanceof Error ? err.message : 'Could not connect Studio Camera feed.',
        });
      }
      return;
    }

    // PATH B: Local USB Camera / OBS Virtual Camera + Focusrite Audio
    if (!navigator.mediaDevices?.getUserMedia) {
      pushToast({
        type: 'error',
        message: 'Local camera & Focusrite capture requires HTTPS (:3443) or localhost. Click "Open HTTPS (:3443)" above.',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedVideoId
          ? { deviceId: { exact: selectedVideoId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: selectedAudioId
          ? {
              deviceId: { exact: selectedAudioId },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
              sampleRate: 48000,
            }
          : { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      mediaStreamRef.current = stream;
      setCaptureActive(true);
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => {});
      }

      await refreshCaptureDevices(false);
      attachVuMeter(stream);
      pushToast({ type: 'success', message: 'Camera & Focusrite input connected.' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not open camera/audio input.',
      });
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setSpeechListening(false);
  };

  const startSpeechRecognition = () => {
    const win = window as unknown as Record<string, unknown>;
    const SpeechRec = (win.SpeechRecognition || win.webkitSpeechRecognition) as
      | (new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: (ev: {
            resultIndex: number;
            results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
          }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        })
      | undefined;
    if (!SpeechRec) {
      pushToast({
        type: 'warn',
        message: 'Live Speech-to-Text requires Chrome or Edge. You can still use FFmpeg Auto-Detect & Manual Markers.',
      });
      return;
    }

    stopSpeechRecognition();
    const rec = new SpeechRec();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) {
          const text = ev.results[i][0].transcript.trim();
          if (!text) continue;
          const elapsed = recording
            ? Math.max(0, Math.round((Date.now() - recStartMsRef.current) / 1000))
            : 0;
          const score = scoreWisdomSentence(text);
          setTranscripts((prev) => [{ id: `sp-${Date.now()}-${i}`, sec: elapsed, text, score }, ...prev.slice(0, 79)]);

          if (score >= 78) {
            apiJson<ReelHighlightMarker>('/api/reels/highlights', {
              method: 'POST',
              body: JSON.stringify({
                sourceFileUrl: '',
                timestampSec: Math.max(0, elapsed - 12),
                durationSec: 28,
                kind: 'sermon-wisdom',
                label: 'Auto-Detected Pastor Wisdom',
                quote: text,
                score,
              }),
            })
              .then((saved) => setHighlights((prev) => [saved, ...prev]))
              .catch(() => {});
          }
        }
      }
    };
    rec.onerror = () => setSpeechListening(false);
    rec.onend = () => setSpeechListening(false);
    rec.start();
    recognitionRef.current = rec;
    setSpeechListening(true);
    pushToast({ type: 'info', message: `Listening for Pastor wisdom & subtitles (${speechLang}).` });
  };

  const stopLiveCapture = () => {
    stopSpeechRecognition();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    cancelAnimationFrame(rafRef.current);
    cancelAnimationFrame(studioCanvasRafRef.current);
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (studioPcRef.current) {
      try {
        studioPcRef.current.close();
      } catch {}
      studioPcRef.current = null;
    }
    if (studioSocketRef.current) {
      try {
        studioSocketRef.current.disconnect();
      } catch {}
      studioSocketRef.current = null;
    }
    captureAudioStreamRef.current?.getTracks().forEach((t) => t.stop());
    captureAudioStreamRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setCaptureActive(false);
    setCaptureHasAudio(false);
    setRecording(false);
    setVuLevel(0);
  };

  const toggleRecording = () => {
    if (!mediaStreamRef.current) {
      pushToast({ type: 'warn', message: 'Connect Camera & Focusrite first.' });
      return;
    }
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    recordedChunksRef.current = [];
    const hasAudio = mediaStreamRef.current.getAudioTracks().length > 0;
    const preferredTypes = hasAudio
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';
    const mr = new MediaRecorder(mediaStreamRef.current, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
      ...(hasAudio ? { audioBitsPerSecond: 192_000 } : {}),
    });
    mr.ondataavailable = (ev) => {
      if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
    };
    mr.onstop = async () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      if (blob.size < 2000) return;
      const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
      const fd = new FormData();
      fd.append('file', blob, `service-capture-${stamp}.webm`);
      fd.append('name', `Live Service Capture ${stamp}`);
      setUploading(true);
      try {
        const res = await apiUpload<{ asset: MediaAsset }>('/api/reels/upload-recording', fd);
        await loadAll();
        setSourceUrl(res.asset.fileUrl);
        setActiveTab('create');
        if (transcripts.length > 0) {
          const ordered = [...transcripts].reverse();
          const cues: ReelSubtitleCue[] = ordered.slice(0, 12).map((tr) => ({
            id: tr.id,
            startSec: Math.max(0, tr.sec),
            endSec: Math.max(2, tr.sec + 4),
            text: tr.text.replace(/^\[Choir\]\s*/, ''),
          }));
          if (cues.length > 0) setSubtitles(cues);
        }
        pushToast({ type: 'success', message: 'Live recording saved! Ready for Auto-Generate Reels.' });
      } catch (err: unknown) {
        pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Save recording failed.' });
      } finally {
        setUploading(false);
      }
    };
    recStartMsRef.current = Date.now();
    setRecordingSec(0);
    mr.start(1000);
    recorderRef.current = mr;
    setRecording(true);
    pushToast({ type: 'success', message: 'Recording live camera + Focusrite audio...' });
  };

  const bookmarkLiveMoment = async (kind: 'sermon-wisdom' | 'worship-peak' | 'manual') => {
    const elapsed = recording ? Math.max(0, Math.round((Date.now() - recStartMsRef.current) / 1000)) : 0;
    const recentQuote = transcripts[0]?.text || '';
    try {
      const saved = await apiJson<ReelHighlightMarker>('/api/reels/highlights', {
        method: 'POST',
        body: JSON.stringify({
          sourceFileUrl: '',
          timestampSec: Math.max(0, elapsed - 20),
          durationSec: 30,
          kind,
          label:
            kind === 'worship-peak'
              ? 'Marked Choir / Worship Highlight'
              : kind === 'sermon-wisdom'
                ? 'Marked Pastor Wisdom Moment'
                : 'Marked Service Highlight',
          quote: recentQuote,
          score: 95,
        }),
      });
      setHighlights((prev) => [saved, ...prev]);
      pushToast({ type: 'success', message: `Bookmarked at ${formatClock(elapsed)}!` });
    } catch {
      pushToast({ type: 'error', message: 'Could not save highlight marker.' });
    }
  };

  const handleUploadVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiUpload<{ asset: MediaAsset; probe: { durationSec: number } | null }>(
        '/api/reels/upload-recording',
        fd
      );
      await loadAll();
      setSourceUrl(res.asset.fileUrl);
      setTitle(res.asset.name);
      if (res.probe?.durationSec) {
        setVideoDuration(res.probe.durationSec);
        setStartSec(0);
        setEndSec(Math.min(30, Number(res.probe.durationSec.toFixed(1))));
      }
      pushToast({ type: 'success', message: `Imported "${res.asset.name}". Ready to Auto-Generate Reels!` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'graphic');
      fd.append('folder', 'Logos');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      await loadAll();
      setBranding((prev) => ({ ...prev, showLogoWatermark: true, logoUrl: asset.fileUrl }));
      pushToast({ type: 'success', message: `Logo "${asset.name}" uploaded & applied as watermark!` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Logo upload failed.' });
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const runAutoDetect = async () => {
    if (!sourceUrl) {
      pushToast({ type: 'warn', message: 'Select or upload a service recording first.' });
      return;
    }
    setAnalyzing(true);
    setAnalyzeWarning(null);
    try {
      const res = await apiJson<AnalyzedMediaResult & { savedHighlights: ReelHighlightMarker[] }>(
        '/api/reels/analyze',
        {
          method: 'POST',
          body: JSON.stringify({ fileUrl: sourceUrl, maxClips: 6 }),
        }
      );
      setVideoDuration(res.durationSec);
      await loadAll();
      if (res.warning || !res.savedHighlights?.length) {
        const msg =
          res.warning ||
          'No strong vocal or worship audio peaks were found in this recording. You can still set Start / End manually below.';
        setAnalyzeWarning(msg);
        pushToast({ type: 'warn', message: msg });
      } else {
        applyHighlight(res.savedHighlights[0]);
        pushToast({
          type: 'success',
          message: `Found ${res.savedHighlights.length} validated audio energy peak${res.savedHighlights.length === 1 ? '' : 's'} (peak ${res.peakLufs ?? ''} LUFS).`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Analysis failed.';
      setAnalyzeWarning(msg);
      pushToast({ type: 'error', message: msg });
    } finally {
      setAnalyzing(false);
    }
  };

  const runAutoGenerateBatch = async () => {
    if (!sourceUrl) {
      pushToast({ type: 'warn', message: 'Select or upload a service recording first.' });
      return;
    }
    setAutoGenerating(true);
    setAnalyzeWarning(null);
    try {
      const res = await apiJson<{ projects: ReelProject[] }>('/api/reels/auto-generate', {
        method: 'POST',
        body: JSON.stringify({
          sourceFileUrl: sourceUrl,
          secondAngleUrl: secondAngleUrl || null,
          thirdAngleUrl: thirdAngleUrl || null,
          motionTrack,
          count: 3,
          baseTitle: title,
          orientation,
          cameraMode,
          subtitleStyle,
          introStyle,
          outroStyle,
          outroCta,
          colorGrade,
          headerBadge,
          scriptureBadge,
          branding,
        }),
      });
      await loadAll();
      setActiveTab('library');
      pushToast({
        type: 'success',
        message: `Auto-generated ${res.projects.length} finished church reels with Intro, Outro & Focusrite mastering!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Auto-generate failed.';
      setAnalyzeWarning(msg);
      pushToast({
        type: 'error',
        message: msg,
      });
    } finally {
      setAutoGenerating(false);
    }
  };

  const applyHighlight = (hl: ReelHighlightMarker) => {
    const s = Math.max(0, Number(hl.timestampSec.toFixed(1)));
    const e = Math.min(videoDuration || s + hl.durationSec, Number((s + hl.durationSec).toFixed(1)));
    setStartSec(s);
    setEndSec(Math.max(s + 2, e));
    setTitle(hl.label || 'Church Highlight');
    setAudioPreset(hl.kind === 'worship-peak' ? 'worship-full' : 'sermon-clarity');
    setSubtitleStyle(hl.kind === 'worship-peak' ? 'worship-center' : 'bold-modern');
    if (hl.quote && !hl.quote.startsWith('Peak ') && !hl.quote.startsWith('Measured ')) {
      setSubtitles(splitTextIntoSubtitleCues(hl.quote, Math.max(4, e - s)));
    }
    setPreviewStage('clip');
    if (previewVideoRef.current) previewVideoRef.current.currentTime = s;
  };

  // Automatically compute person-tracking keyframes for the live clip preview whenever source/range changes
  useEffect(() => {
    if (!sourceUrl || !motionTrack) {
      setTrackKeyframes([]);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      apiJson<{ keyframes: Array<{ t: number; x: number; y: number }>; detectedPerson: boolean }>(
        '/api/reels/track',
        {
          method: 'POST',
          body: JSON.stringify({ fileUrl: sourceUrl, startSec, endSec }),
        }
      )
        .then((res) => {
          if (!cancelled && res.detectedPerson && Array.isArray(res.keyframes)) {
            setTrackKeyframes(res.keyframes);
          } else if (!cancelled) {
            setTrackKeyframes([]);
          }
        })
        .catch(() => {
          if (!cancelled) setTrackKeyframes([]);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [sourceUrl, startSec, endSec, motionTrack]);

  // Interpolated focal point (0..100%) for the live phone preview player
  const previewTrackPosition = useMemo(() => {
    if (!motionTrack || trackKeyframes.length === 0) return { x: 50, y: 34 };
    const relT = Math.max(0, currentPlaySec - startSec);
    if (relT <= trackKeyframes[0].t) {
      return { x: trackKeyframes[0].x * 100, y: trackKeyframes[0].y * 100 };
    }
    const last = trackKeyframes[trackKeyframes.length - 1];
    if (relT >= last.t) {
      return { x: last.x * 100, y: last.y * 100 };
    }
    for (let i = 0; i < trackKeyframes.length - 1; i++) {
      const a = trackKeyframes[i];
      const b = trackKeyframes[i + 1];
      if (relT >= a.t && relT <= b.t) {
        const frac = (relT - a.t) / Math.max(0.01, b.t - a.t);
        return {
          x: (a.x + (b.x - a.x) * frac) * 100,
          y: (a.y + (b.y - a.y) * frac) * 100,
        };
      }
    }
    return { x: last.x * 100, y: last.y * 100 };
  }, [motionTrack, trackKeyframes, currentPlaySec, startSec]);

  const transcribeClipAudio = async () => {
    if (!sourceUrl) {
      pushToast({ type: 'warn', message: 'Select or upload a video clip first.' });
      return;
    }
    setTranscribing(true);
    try {
      const res = await apiJson<{
        cues: ReelSubtitleCue[];
        fullText: string;
        model: string;
        offline: boolean;
      }>('/api/reels/transcribe', {
        method: 'POST',
        body: JSON.stringify({ fileUrl: sourceUrl, startSec, endSec }),
      });
      if (!res.cues || res.cues.length === 0) {
        pushToast({
          type: 'warn',
          message: 'No clear speech was detected in this clip range. Try adjusting Start / End or check audio.',
        });
      } else {
        setSubtitles(res.cues);
        pushToast({
          type: 'success',
          message: `Transcribed ${res.cues.length} subtitle lines from speech (${res.offline ? 'offline ' : ''}${res.model})!`,
        });
      }
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Speech transcription failed.',
      });
    } finally {
      setTranscribing(false);
    }
  };

  const pullLiveLyricsOrScripture = () => {
    const clipLen = Math.max(4, endSec - startSec);
    if (state.scripture.visible && state.scripture.text) {
      const cleanScripture = state.scripture.text.replace(/\[v:\d+\]\s*/g, '').trim();
      setScriptureBadge(`${state.scripture.reference} (${state.scripture.translation})`);
      setSubtitles(splitTextIntoSubtitleCues(cleanScripture, clipLen));
      pushToast({ type: 'success', message: `Loaded live Scripture (${state.scripture.reference}) as subtitles.` });
      return;
    }
    if (state.lyrics.visible && state.lyrics.livestreamLines.length > 0) {
      setHeaderBadge(state.lyrics.songTitle || 'New Life Worship');
      setSubtitles(splitTextIntoSubtitleCues(state.lyrics.livestreamLines.join(' '), clipLen));
      pushToast({ type: 'success', message: `Loaded live lyrics ("${state.lyrics.songTitle}") as subtitles.` });
      return;
    }
    pushToast({ type: 'info', message: 'No live lyrics or scripture active — click Transcribe Speech or paste text below.' });
  };

  const handleRenderReel = async () => {
    if (!sourceUrl) {
      pushToast({ type: 'warn', message: 'Please pick or upload a video first.' });
      return;
    }
    setRendering(true);
    try {
      const created = await apiJson<ReelProject>('/api/reels/render', {
        method: 'POST',
        body: JSON.stringify({
          title,
          sourceFileUrl: sourceUrl,
          secondAngleUrl: secondAngleUrl || null,
          thirdAngleUrl: thirdAngleUrl || null,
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
          outroCta,
          colorGrade,
          headerBadge,
          scriptureBadge,
          branding,
        }),
      });
      await loadAll();
      setActiveTab('library');
      pushToast({
        type: 'success',
        message: `Reel "${created.title}" rendered (${created.orientation}, ${formatBytes(created.fileSize)})!`,
      });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Reel render failed.' });
    } finally {
      setRendering(false);
    }
  };

  const openReelQr = async (reel: ReelProject) => {
    const url = `${network?.lanBaseUrl || window.location.origin}${reel.outputUrl}`;
    const svg = await QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      width: 200,
      color: { dark: '#111111', light: '#FFFFFF' },
    });
    setQrModalReel({ reel, svg });
  };

  // True aspect-ratio phone/canvas sizing (fixes stretched 9:16 preview!)
  const previewFrameStyle: React.CSSProperties =
    orientation === '9:16'
      ? { height: '460px', width: '259px' }
      : orientation === '4:5'
        ? { height: '430px', width: '344px' }
        : orientation === '1:1'
          ? { height: '380px', width: '380px' }
          : { width: '100%', aspectRatio: '16 / 9' };

  const previewColorFilter =
    colorGrade === 'moody-sermon'
      ? 'contrast(1.06) saturate(0.88) brightness(0.95)'
      : colorGrade === 'warm-sanctuary'
        ? 'contrast(1.06) saturate(1.08) sepia(0.08)'
        : colorGrade === 'clean-broadcast'
          ? 'contrast(1.05) saturate(1.04)'
          : undefined;

  const totalFinalSec =
    Math.max(1, endSec - startSec) +
    (introStyle !== 'none' ? 1.55 : 0) +
    (outroStyle !== 'none' ? 1.95 : 0);

  return (
    <div className="p-5 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio pb-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base font-semibold text-studio-ink flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-studio-accent" /> Reels Studio
          </h1>
          <div className="flex items-center gap-1 bg-studio-surface p-0.5 rounded border border-studio text-xs">
            {(
              [
                { id: 'create', label: 'Auto-Clip & Reel Maker' },
                { id: 'live-capture', label: 'Live Capture & Focusrite' },
                { id: 'library', label: `Exported Reels (${projects.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1 rounded cursor-pointer transition-colors ${
                  activeTab === t.id
                    ? 'btn-primary font-semibold'
                    : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => void loadAll(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer ${
              engineStatus?.ffmpegAvailable
                ? 'bg-emerald-950/30 border-emerald-700/40 text-emerald-300'
                : 'bg-red-950/40 border-red-800/60 text-red-200'
            }`}
            title="Click to re-check local FFmpeg engine"
          >
            <RefreshCw className="w-3 h-3" />
            {engineStatus?.ffmpegAvailable ? 'FFmpeg Ready' : 'Restart start-studio.bat'}
          </button>
          <button
            onClick={() => uploadInputRef.current?.click()}
            disabled={uploading}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Importing...' : 'Import Video'}
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept=".mp4,.mkv,.mov,.webm,video/*"
            className="hidden"
            onChange={handleUploadVideo}
          />
        </div>
      </div>

      {/* TAB 1: AUTO-CLIP & REEL MAKER */}
      {activeTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Clean 3-Card Production Controls */}
          <div className="lg:col-span-7 space-y-4">
            {/* 1. Source Video + Automatic Highlight Discovery */}
            <div className="studio-rack rounded-lg p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-studio-accent" /> 1. Source Recording &amp; Auto-Highlights
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={runAutoDetect}
                    disabled={!sourceUrl || analyzing || autoGenerating}
                    className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-studio-accent" />
                    {analyzing ? 'Scanning...' : 'Scan Peaks'}
                  </button>
                  <button
                    onClick={runAutoGenerateBatch}
                    disabled={!sourceUrl || autoGenerating || rendering || !engineStatus?.ffmpegAvailable}
                    className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold cursor-pointer disabled:opacity-50"
                    title="Automatically detects top 3 sermon/worship peaks and renders 3 complete reels with Intro, Outro & Focusrite voice mastering"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {autoGenerating ? 'Generating 3 Reels...' : 'Auto-Generate Top 3 Reels'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Primary Camera / OBS Recording (1F Pulpit)</span>
                  <select
                    value={sourceUrl}
                    onChange={(e) => {
                      setSourceUrl(e.target.value);
                      setAnalyzeWarning(null);
                    }}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="">-- Select uploaded or captured video --</option>
                    {videos.map((v) => (
                      <option key={v.id} value={v.fileUrl}>
                        {v.name} ({formatBytes(v.fileSize)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">2nd Camera (Optional — Angle 2)</span>
                  <select
                    value={secondAngleUrl}
                    onChange={(e) => setSecondAngleUrl(e.target.value)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="">None (Auto Close-Up of Cam 1)</option>
                    {videos
                      .filter((v) => v.fileUrl !== sourceUrl)
                      .map((v) => (
                        <option key={v.id} value={v.fileUrl}>
                          {v.name}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-[11px] text-studio-muted">
                    3rd Camera (Optional — Audience / 2F Musicians for Dynamic Multi-Angle)
                  </span>
                  <select
                    value={thirdAngleUrl}
                    onChange={(e) => setThirdAngleUrl(e.target.value)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="">None (Wide Shot of Cam 1)</option>
                    {videos
                      .filter((v) => v.fileUrl !== sourceUrl && v.fileUrl !== secondAngleUrl)
                      .map((v) => (
                        <option key={v.id} value={v.fileUrl}>
                          {v.name}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {/* Visual Highlight Peak Timeline Bar */}
              {videoDuration > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[10px] text-studio-muted font-mono">
                    <span>0:00</span>
                    <span>
                      Selected Clip: {formatClock(Math.round(startSec))} – {formatClock(Math.round(endSec))} (
                      {Math.max(0, endSec - startSec).toFixed(1)}s)
                    </span>
                    <span>{formatClock(Math.round(videoDuration))}</span>
                  </div>
                  <div className="relative h-5 rounded bg-studio-app border border-studio overflow-hidden">
                    <div
                      className="absolute inset-y-0 bg-emerald-500/25 border-x border-emerald-400"
                      style={{
                        left: `${Math.min(100, (startSec / videoDuration) * 100)}%`,
                        width: `${Math.max(2, Math.min(100, ((endSec - startSec) / videoDuration) * 100))}%`,
                      }}
                    />
                    {highlights.map((hl) => (
                      <button
                        key={hl.id}
                        onClick={() => applyHighlight(hl)}
                        title={`${hl.label} (${formatClock(Math.round(hl.timestampSec))})`}
                        className="absolute top-1 bottom-1 w-2 rounded-full bg-[#CFAF78] hover:scale-125 transition-transform cursor-pointer"
                        style={{
                          left: `${Math.min(97, (hl.timestampSec / Math.max(1, videoDuration)) * 100)}%`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {analyzeWarning && (
                <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-amber-950/40 border border-amber-600/50 text-amber-200 text-[11px] leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1">{analyzeWarning}</div>
                  <button
                    onClick={() => setAnalyzeWarning(null)}
                    className="text-amber-300/70 hover:text-amber-100 text-[10px] px-1 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {highlights.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1 pt-1">
                  {highlights.map((hl) => {
                    const isAudioScan = hl.quote?.startsWith('Measured ') || hl.quote?.startsWith('Peak ');
                    const badgeLabel =
                      hl.kind === 'worship-peak'
                        ? isAudioScan
                          ? 'Music Peak'
                          : 'Worship'
                        : isAudioScan
                          ? 'Audio Peak'
                          : 'Wisdom';
                    return (
                      <div
                        key={hl.id}
                        onClick={() => applyHighlight(hl)}
                        className="bg-studio-app border border-studio hover:border-white/25 rounded p-2 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
                                hl.kind === 'worship-peak'
                                  ? 'bg-amber-950/60 text-amber-300'
                                  : 'bg-emerald-950/60 text-emerald-300'
                              }`}
                            >
                              {badgeLabel} • {hl.score}%
                            </span>
                            <span className="font-mono text-[10px] text-studio-muted">
                              {formatClock(Math.round(hl.timestampSec))}
                            </span>
                          </div>
                          <div className="font-medium text-studio-ink truncate mt-0.5">{hl.label}</div>
                          {hl.quote && (
                            <div className="text-[10px] text-studio-muted truncate">{hl.quote}</div>
                          )}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            apiJson(`/api/reels/highlights/${hl.id}`, { method: 'DELETE' })
                              .then(() => setHighlights((prev) => prev.filter((x) => x.id !== hl.id)))
                              .catch(() => {});
                          }}
                          className="text-studio-muted hover:text-red-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Framing, Angles, Cinema Intro/Outro & Focusrite Mastering */}
            <div className="studio-rack rounded-lg p-4 space-y-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-studio-accent" /> 2. Look Preset, Framing &amp; Voice
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyReelStylePreset('simple-impactful')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      cameraMode === 'square-letterbox' && subtitleStyle === 'cinema-small-caps'
                        ? 'btn-primary'
                        : 'btn-surface'
                    }`}
                  >
                    Simple &amp; Impactful
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReelStylePreset('worship-clean')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      cameraMode === 'center-medium' && subtitleStyle === 'worship-center'
                        ? 'btn-primary'
                        : 'btn-surface'
                    }`}
                  >
                    Full-Screen Worship
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReelStylePreset('dynamic-multi')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      cameraMode === 'dynamic-3-angle' ? 'btn-primary' : 'btn-surface'
                    }`}
                  >
                    Dynamic Multi-Angle
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Reel Title (shown on Intro)</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Start (sec)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={startSec}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value));
                      setStartSec(v);
                      if (previewVideoRef.current) previewVideoRef.current.currentTime = v;
                    }}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded font-mono"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-studio-muted">End (sec)</span>
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    value={endSec}
                    onChange={(e) => setEndSec(Math.max(startSec + 1, Number(e.target.value)))}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded font-mono"
                  />
                </label>
              </div>

              {/* Any Orientation */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: '9:16', label: '9:16 Vertical', sub: 'Reels / TikTok / Shorts' },
                    { id: '4:5', label: '4:5 Portrait', sub: 'IG & FB Feed' },
                    { id: '1:1', label: '1:1 Square', sub: 'Social Post' },
                    { id: '16:9', label: '16:9 Landscape', sub: 'YouTube Recap' },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setOrientation(o.id)}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      orientation === o.id
                        ? 'btn-primary border-transparent'
                        : 'bg-studio-app border-studio text-studio-ink'
                    }`}
                  >
                    <div className="font-semibold">{o.label}</div>
                    <div className={`text-[10px] ${orientation === o.id ? 'opacity-80' : 'text-studio-muted'}`}>
                      {o.sub}
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Camera Handling</span>
                  <select
                    value={cameraMode}
                    onChange={(e) => setCameraMode(e.target.value as ReelCameraMode)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="square-letterbox">Square Cinema (1:1 on Black Bars)</option>
                    <option value="dynamic-3-angle">Dynamic 3-Angle Auto-Cut</option>
                    <option value="dual-stack">1F + 2F Dual-Cam Stack</option>
                    <option value="center-tight">Close-Up Pulpit (1.36×)</option>
                    <option value="center-medium">Medium Stage (1.12×)</option>
                    <option value="full-fit">Full Fit + Blurred BG</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">Focusrite Voice Mastering</span>
                  <select
                    value={audioPreset}
                    onChange={(e) => setAudioPreset(e.target.value as ReelAudioPreset)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="sermon-clarity">Pastor Voice Clarity (-14 LUFS)</option>
                    <option value="worship-full">Choir &amp; Band Full (-14 LUFS)</option>
                    <option value="raw">Original Raw Audio</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">Cinema Color Look</span>
                  <select
                    value={colorGrade}
                    onChange={(e) => setColorGrade(e.target.value as ReelColorGrade)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="moody-sermon">Dark Moody Stage (Classic)</option>
                    <option value="warm-sanctuary">Warm Sanctuary (Cinema)</option>
                    <option value="clean-broadcast">Clean Broadcast Crisp</option>
                    <option value="natural">Natural Camera Color</option>
                  </select>
                </label>
              </div>

              {/* Person Motion Tracking & Multi-Angle Info Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-studio-app border border-studio">
                <label className="inline-flex items-center gap-2 text-[11px] font-medium text-studio-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={motionTrack}
                    onChange={(e) => setMotionTrack(e.target.checked)}
                  />
                  <span>Person Motion Tracking (keeps speaker centered automatically)</span>
                </label>
                {cameraMode === 'dynamic-3-angle' && (
                  <span className="text-[10px] text-studio-muted">
                    {secondAngleUrl || thirdAngleUrl
                      ? `Cutting: Cam 1${secondAngleUrl ? ' → Cam 2' : ' → Close-Up'}${thirdAngleUrl ? ' → Cam 3 (Audience/2F)' : ' → Wide'}`
                      : '1 camera loaded (Wide / Medium / Close-Up) — pick Cam 2 or Cam 3 above for Audience / 2F cuts'}
                  </span>
                )}
              </div>

              {/* Creative Cinema Intro & Branded Outro */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-studio">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Cinema Intro (2.1s Crossfade)</span>
                  <select
                    value={introStyle}
                    onChange={(e) => setIntroStyle(e.target.value as ReelIntroStyle)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="church-crest">Church Crest Cinema</option>
                    <option value="editorial-title">Editorial Title Card</option>
                    <option value="none">Cold Open Hook (No Intro)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">Branded Outro (2.5s Crossfade)</span>
                  <select
                    value={outroStyle}
                    onChange={(e) => setOutroStyle(e.target.value as ReelOutroStyle)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="church-invite">New Life Invitation Card</option>
                    <option value="scripture-card">Scripture Blessing Card</option>
                    <option value="none">Soft Fade Out Only</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">Outro Call-to-Action</span>
                  <input
                    value={outroCta}
                    onChange={(e) => setOutroCta(e.target.value)}
                    placeholder="Join Us This Sunday"
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  />
                </label>
              </div>
            </div>

            {/* 3. Burn-in Subtitles & Badges */}
            <div className="studio-rack rounded-lg p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Subtitles className="w-4 h-4 text-studio-accent" /> 3. Burn-In Subtitles &amp; Tags
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => void transcribeClipAudio()}
                    disabled={transcribing || !sourceUrl}
                    className="btn-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    title="Listen to the video audio offline and auto-generate timestamped subtitles of what the speaker said"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {transcribing ? 'Listening & Transcribing...' : 'Transcribe Speech'}
                  </button>
                  <button
                    onClick={pullLiveLyricsOrScripture}
                    className="btn-surface px-2.5 py-1 rounded text-[11px] cursor-pointer"
                  >
                    Pull Live Lyrics / Scripture
                  </button>
                  <button
                    onClick={() => {
                      const lastEnd = subtitles[subtitles.length - 1]?.endSec ?? 0;
                      setSubtitles((prev) => [
                        ...prev,
                        {
                          id: `c-${Date.now()}`,
                          startSec: Number(lastEnd.toFixed(1)),
                          endSec: Number((lastEnd + 3).toFixed(1)),
                          text: '',
                        },
                      ]);
                    }}
                    className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Line
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Subtitle Style</span>
                  <select
                    value={subtitleStyle}
                    onChange={(e) => setSubtitleStyle(e.target.value as ReelSubtitleStyle)}
                    className="studio-input mt-1 w-full px-2.5 py-1.5 rounded"
                  >
                    <option value="cinema-small-caps">Small-Caps Serif (Simple &amp; Impactful)</option>
                    <option value="bold-modern">Bold Modern (Reels)</option>
                    <option value="editorial-serif">Editorial Serif (Gold)</option>
                    <option value="minimal-pill">Minimal Dark Pill</option>
                    <option value="worship-center">Worship Choir Centered</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Top Tag</span>
                  <input
                    value={headerBadge}
                    onChange={(e) => setHeaderBadge(e.target.value)}
                    placeholder="New Life Church"
                    className="studio-input mt-1 w-full px-2.5 py-1.5 rounded"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Scripture Tag</span>
                  <input
                    value={scriptureBadge}
                    onChange={(e) => setScriptureBadge(e.target.value)}
                    placeholder="2 Corinthians 9:15"
                    className="studio-input mt-1 w-full px-2.5 py-1.5 rounded"
                  />
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  value={pasteScript}
                  onChange={(e) => setPasteScript(e.target.value)}
                  placeholder="Paste sermon quote or chorus lyrics to auto-time subtitles..."
                  className="studio-input flex-1 px-2.5 py-1.5 rounded"
                />
                <button
                  onClick={() => {
                    if (!pasteScript.trim()) return;
                    setSubtitles(splitTextIntoSubtitleCues(pasteScript, Math.max(4, endSec - startSec)));
                    setPasteScript('');
                    pushToast({ type: 'success', message: 'Auto-timed subtitle cues across clip.' });
                  }}
                  className="btn-surface px-3 py-1.5 rounded shrink-0 cursor-pointer"
                >
                  Auto-Time
                </button>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {subtitles.map((cue, idx) => (
                  <div key={cue.id} className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={0.5}
                      value={cue.startSec}
                      onChange={(e) =>
                        setSubtitles((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, startSec: Number(e.target.value) } : c))
                        )
                      }
                      className="studio-input w-14 px-2 py-1 rounded font-mono text-[11px]"
                    />
                    <span className="text-studio-muted">–</span>
                    <input
                      type="number"
                      step={0.5}
                      value={cue.endSec}
                      onChange={(e) =>
                        setSubtitles((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, endSec: Number(e.target.value) } : c))
                        )
                      }
                      className="studio-input w-14 px-2 py-1 rounded font-mono text-[11px]"
                    />
                    <input
                      value={cue.text}
                      onChange={(e) =>
                        setSubtitles((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, text: e.target.value } : c))
                        )
                      }
                      placeholder="Subtitle text..."
                      className="studio-input flex-1 px-2.5 py-1 rounded"
                    />
                    <button
                      onClick={() => setSubtitles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-studio-muted hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Editable Church Logo Watermark, Subtitle Styling & Highlight Additives */}
            <div className="studio-rack rounded-lg p-4 space-y-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-studio-accent" /> 4. Logo Watermark, Subtitle Style &amp; Additives
                </h2>
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      {
                        label: 'Sanctuary Gold',
                        patch: {
                          accentColor: '#CFAF78',
                          headerTextColor: '#CFAF78',
                          headerBgColor: '#0E0E10',
                          headerBgOpacity: 75,
                          subtitleTextColor: '#FFFFFF',
                          subtitleBgColor: '#0E0E10',
                          subtitleBgOpacity: 0,
                          showProgressBar: true,
                        },
                      },
                      {
                        label: 'Dark Pill Box',
                        patch: {
                          accentColor: '#E5E7EB',
                          headerTextColor: '#FFFFFF',
                          headerBgColor: '#0B0B0D',
                          headerBgOpacity: 85,
                          subtitleTextColor: '#FFFFFF',
                          subtitleBgColor: '#0B0B0D',
                          subtitleBgOpacity: 80,
                          showProgressBar: true,
                        },
                      },
                      {
                        label: 'Clean Minimal',
                        patch: {
                          accentColor: '#5BA984',
                          headerTextColor: '#FFFFFF',
                          headerBgOpacity: 0,
                          subtitleTextColor: '#FFFFFF',
                          subtitleBgOpacity: 0,
                          showProgressBar: false,
                        },
                      },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => setBranding((prev) => ({ ...prev, ...preset.patch }))}
                      className="btn-surface px-2 py-0.5 rounded text-[10px] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Church Logo Watermark Controls */}
              <div className="p-3 rounded-lg bg-studio-app border border-studio space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-medium text-studio-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={branding.showLogoWatermark}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, showLogoWatermark: e.target.checked }))
                      }
                    />
                    <ImageIcon className="w-3.5 h-3.5 text-studio-accent" />
                    Show Church Logo Watermark on Reel
                  </label>
                  <button
                    onClick={() => logoUploadInputRef.current?.click()}
                    disabled={uploadingLogo}
                    className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    {uploadingLogo ? 'Uploading...' : 'Upload Logo PNG'}
                  </button>
                  <input
                    ref={logoUploadInputRef}
                    type="file"
                    accept="image/png,image/webp,image/jpeg,image/svg+xml"
                    className="hidden"
                    onChange={handleUploadLogo}
                  />
                </div>

                {branding.showLogoWatermark && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                    <label className="block sm:col-span-2">
                      <span className="text-[11px] text-studio-muted">Logo Image</span>
                      <select
                        value={branding.logoUrl}
                        onChange={(e) => setBranding((prev) => ({ ...prev, logoUrl: e.target.value }))}
                        className="studio-input mt-1 w-full px-2 py-1.5 rounded"
                      >
                        <option value="/brand/new-life-logo.png">New Life Church Crest (Default)</option>
                        {logoAssets.map((a) => (
                          <option key={a.id} value={a.fileUrl}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="text-[11px] text-studio-muted">Watermark Corner</span>
                      <select
                        value={branding.logoPosition}
                        onChange={(e) =>
                          setBranding((prev) => ({
                            ...prev,
                            logoPosition: e.target.value as ReelBrandingStyle['logoPosition'],
                          }))
                        }
                        className="studio-input mt-1 w-full px-2 py-1.5 rounded"
                      >
                        <option value="top-right">Top Right</option>
                        <option value="top-left">Top Left</option>
                        <option value="top-center">Top Center</option>
                        <option value="bottom-right">Bottom Right</option>
                        <option value="bottom-left">Bottom Left</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[10px] text-studio-muted flex justify-between">
                        <span>Size</span>
                        <span className="font-mono">{branding.logoSize}px</span>
                      </span>
                      <input
                        type="range"
                        min={48}
                        max={200}
                        step={4}
                        value={branding.logoSize}
                        onChange={(e) => setBranding((prev) => ({ ...prev, logoSize: Number(e.target.value) }))}
                        className="w-full mt-1"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[10px] text-studio-muted flex justify-between">
                        <span>Opacity</span>
                        <span className="font-mono">{branding.logoOpacity}%</span>
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        step={5}
                        value={branding.logoOpacity}
                        onChange={(e) => setBranding((prev) => ({ ...prev, logoOpacity: Number(e.target.value) }))}
                        className="w-full mt-1"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="text-[10px] text-studio-muted flex justify-between">
                        <span>Edge Margin</span>
                        <span className="font-mono">{branding.logoMargin}px</span>
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={120}
                        step={4}
                        value={branding.logoMargin}
                        onChange={(e) => setBranding((prev) => ({ ...prev, logoMargin: Number(e.target.value) }))}
                        className="w-full mt-1"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Editable Subtitle & Header Tag Styling (Just like Lyrics / Scripture) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-studio-app border border-studio space-y-2">
                  <div className="text-[11px] font-semibold text-studio-ink">Subtitle Appearance</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Text Color</span>
                      <input
                        type="color"
                        value={branding.subtitleTextColor}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, subtitleTextColor: e.target.value }))
                        }
                        className="mt-1 h-7 w-full rounded bg-transparent border border-studio cursor-pointer"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Box BG Color</span>
                      <input
                        type="color"
                        value={branding.subtitleBgColor}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, subtitleBgColor: e.target.value }))
                        }
                        className="mt-1 h-7 w-full rounded bg-transparent border border-studio cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-[10px] text-studio-muted flex justify-between">
                      <span>Box Background Opacity</span>
                      <span className="font-mono">
                        {branding.subtitleBgOpacity === 0 ? 'None' : `${branding.subtitleBgOpacity}%`}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={branding.subtitleBgOpacity}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, subtitleBgOpacity: Number(e.target.value) }))
                      }
                      className="w-full mt-1"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-studio-muted flex justify-between">
                        <span>Font Size</span>
                        <span className="font-mono">{branding.subtitleFontSize}px</span>
                      </span>
                      <input
                        type="range"
                        min={26}
                        max={90}
                        step={2}
                        value={branding.subtitleFontSize}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, subtitleFontSize: Number(e.target.value) }))
                        }
                        className="w-full mt-1"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Placement</span>
                      <select
                        value={branding.subtitlePosition}
                        onChange={(e) =>
                          setBranding((prev) => ({
                            ...prev,
                            subtitlePosition: e.target.value as ReelBrandingStyle['subtitlePosition'],
                          }))
                        }
                        className="studio-input mt-1 w-full px-2 py-1 rounded text-[11px]"
                      >
                        <option value="bottom">Bottom</option>
                        <option value="center">Center</option>
                        <option value="top">Top</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-studio-app border border-studio space-y-2">
                  <div className="text-[11px] font-semibold text-studio-ink">Top Tag &amp; Highlight Additives</div>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Tag Text</span>
                      <input
                        type="color"
                        value={branding.headerTextColor}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, headerTextColor: e.target.value }))
                        }
                        className="mt-1 h-7 w-full rounded bg-transparent border border-studio cursor-pointer"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Tag BG</span>
                      <input
                        type="color"
                        value={branding.headerBgColor}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, headerBgColor: e.target.value }))
                        }
                        className="mt-1 h-7 w-full rounded bg-transparent border border-studio cursor-pointer"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-studio-muted">Accent</span>
                      <input
                        type="color"
                        value={branding.accentColor}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                        className="mt-1 h-7 w-full rounded bg-transparent border border-studio cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-[10px] text-studio-muted flex justify-between">
                      <span>Top Tag BG Opacity</span>
                      <span className="font-mono">
                        {branding.headerBgOpacity === 0 ? 'None' : `${branding.headerBgOpacity}%`}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={branding.headerBgOpacity}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, headerBgOpacity: Number(e.target.value) }))
                      }
                      className="w-full mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-studio-muted flex justify-between">
                      <span>Top Tag Size</span>
                      <span className="font-mono">{branding.headerFontSize}px</span>
                    </span>
                    <input
                      type="range"
                      min={22}
                      max={48}
                      step={2}
                      value={branding.headerFontSize}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, headerFontSize: Number(e.target.value) }))
                      }
                      className="w-full mt-1"
                    />
                  </label>
                  <label className="inline-flex items-center gap-2 pt-1 text-[11px] text-studio-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={branding.showProgressBar}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, showProgressBar: e.target.checked }))
                      }
                    />
                    Animated Bottom Accent Progress Bar
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Right: True Aspect-Ratio Phone Preview (Intro | Clip | Outro) + Render */}
          <div className="lg:col-span-5 space-y-4">
            <div className="studio-rack rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
                  {(
                    [
                      ['intro', 'Intro'],
                      ['clip', 'Live Clip'],
                      ['outro', 'Outro'],
                    ] as Array<[PreviewStageMode, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setPreviewStage(id)}
                      className={`px-2.5 py-0.5 rounded cursor-pointer ${
                        previewStage === id ? 'btn-primary font-semibold' : 'text-studio-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1 text-[11px] text-studio-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSafeGuide}
                      onChange={(e) => setShowSafeGuide(e.target.checked)}
                    />
                    Safe Zone
                  </label>
                  <span className="font-mono text-[11px] text-studio-muted">
                    ~{totalFinalSec.toFixed(1)}s
                  </span>
                </div>
              </div>

              {/* Exact Proportional Frame */}
              <div className="flex justify-center items-center bg-[#070709] rounded-lg p-4 border border-studio min-h-[480px]">
                <div
                  style={previewFrameStyle}
                  className="relative bg-black overflow-hidden rounded-2xl border-2 border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] shrink-0"
                >
                  {previewStage === 'intro' ? (
                    <div className="w-full h-full bg-[#0d0c0b] flex flex-col items-center justify-center text-center px-6 gap-3">
                      {introStyle === 'none' ? (
                        <div className="text-xs text-studio-muted">Cold Open — Starts straight on footage</div>
                      ) : (
                        <>
                          {introStyle === 'church-crest' && (
                            <img
                              src={branding.logoUrl || '/brand/new-life-logo.png'}
                              alt="New Life"
                              className="w-16 h-16 rounded-full object-contain border"
                              style={{ borderColor: `${branding.accentColor}66` }}
                            />
                          )}
                          <div
                            className="text-[10px] font-semibold uppercase tracking-[0.28em]"
                            style={{ color: branding.accentColor }}
                          >
                            {headerBadge || 'NEW LIFE CHURCH'}
                          </div>
                          <div className="font-serif-broadcast text-xl text-[#FAF5EB] leading-snug">
                            {title || 'The Unspeakable Gift'}
                          </div>
                          {scriptureBadge && (
                            <div className="text-[11px] text-zinc-400 italic">{scriptureBadge}</div>
                          )}
                        </>
                      )}
                    </div>
                  ) : previewStage === 'outro' ? (
                    <div className="w-full h-full bg-[#0d0c0b] flex flex-col items-center justify-center text-center px-6 gap-3">
                      {outroStyle === 'none' ? (
                        <div className="text-xs text-studio-muted">Soft Fade to Black</div>
                      ) : (
                        <>
                          <img
                            src={branding.logoUrl || '/brand/new-life-logo.png'}
                            alt="New Life"
                            className="w-16 h-16 rounded-full object-contain border"
                            style={{ borderColor: `${branding.accentColor}66` }}
                          />
                          <div className="font-serif-broadcast text-lg text-[#FAF5EB] leading-snug">
                            {outroStyle === 'scripture-card' && scriptureBadge
                              ? scriptureBadge
                              : 'New Life Church of Jesus Christ'}
                          </div>
                          <div className="w-14 h-[1px]" style={{ backgroundColor: `${branding.accentColor}99` }} />
                          <div className="text-[11px] text-zinc-300">
                            {outroCta || 'Join Us This Sunday • Worship With Us'}
                          </div>
                        </>
                      )}
                    </div>
                  ) : sourceUrl ? (
                    <>
                      <div
                        className={`w-full h-full flex items-center justify-center bg-black ${
                          cameraMode === 'square-letterbox' ? '' : ''
                        }`}
                      >
                        <video
                          ref={previewVideoRef}
                          src={sourceUrl}
                          controls
                          onLoadedMetadata={(e) => {
                            const dur = e.currentTarget.duration;
                            if (Number.isFinite(dur) && dur > 0) {
                              setVideoDuration(dur);
                              if (endSec > dur) setEndSec(Number(dur.toFixed(1)));
                            }
                          }}
                          onTimeUpdate={(e) => {
                            const cur = e.currentTarget.currentTime;
                            setCurrentPlaySec(cur);
                            if (cur > endSec && !e.currentTarget.paused) {
                              e.currentTarget.currentTime = startSec;
                            }
                          }}
                          style={{
                            filter: previewColorFilter,
                            objectPosition:
                              motionTrack && cameraMode !== 'full-fit'
                                ? `${previewTrackPosition.x.toFixed(1)}% ${previewTrackPosition.y.toFixed(1)}%`
                                : undefined,
                            transition: 'object-position 320ms ease-out',
                          }}
                          className={
                            cameraMode === 'square-letterbox'
                              ? 'w-full aspect-square object-cover'
                              : `w-full h-full ${cameraMode === 'full-fit' ? 'object-contain' : 'object-cover'}`
                          }
                        />
                      </div>

                      {/* Live Editable Church Logo Watermark Preview */}
                      {branding.showLogoWatermark && (
                        <img
                          src={branding.logoUrl || '/brand/new-life-logo.png'}
                          alt="Church Watermark"
                          className="pointer-events-none absolute object-contain"
                          style={{
                            width: `${Math.max(18, Math.round(branding.logoSize * 0.28))}px`,
                            opacity: branding.logoOpacity / 100,
                            ...(branding.logoPosition === 'top-left'
                              ? { top: `${Math.round(branding.logoMargin * 0.28)}px`, left: `${Math.round(branding.logoMargin * 0.28)}px` }
                              : branding.logoPosition === 'top-center'
                                ? { top: `${Math.round(branding.logoMargin * 0.28)}px`, left: '50%', transform: 'translateX(-50%)' }
                                : branding.logoPosition === 'bottom-left'
                                  ? { bottom: `${Math.round(branding.logoMargin * 0.28) + 28}px`, left: `${Math.round(branding.logoMargin * 0.28)}px` }
                                  : branding.logoPosition === 'bottom-right'
                                    ? { bottom: `${Math.round(branding.logoMargin * 0.28) + 28}px`, right: `${Math.round(branding.logoMargin * 0.28)}px` }
                                    : { top: `${Math.round(branding.logoMargin * 0.28)}px`, right: `${Math.round(branding.logoMargin * 0.28)}px` }),
                          }}
                        />
                      )}

                      {headerBadge.trim() && (
                        <div
                          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded font-semibold uppercase tracking-widest whitespace-nowrap"
                          style={{
                            color: branding.headerTextColor,
                            fontSize: `${Math.max(8, Math.round(branding.headerFontSize * 0.29))}px`,
                            backgroundColor:
                              branding.headerBgOpacity > 0
                                ? `${branding.headerBgColor}${Math.round((branding.headerBgOpacity / 100) * 255)
                                    .toString(16)
                                    .padStart(2, '0')}`
                                : 'transparent',
                          }}
                        >
                          {headerBadge}
                        </div>
                      )}

                      {activeSubtitlePreview && (
                        <div
                          className={`pointer-events-none absolute left-3 right-3 text-center px-2.5 py-1.5 rounded whitespace-pre-line ${
                            branding.subtitlePosition === 'top'
                              ? 'top-12'
                              : branding.subtitlePosition === 'center'
                                ? 'top-1/2 -translate-y-1/2'
                                : 'bottom-16'
                          } ${
                            subtitleStyle === 'cinema-small-caps'
                              ? 'font-serif font-normal leading-snug'
                              : subtitleStyle === 'editorial-serif' || subtitleStyle === 'worship-center'
                                ? 'font-serif font-bold'
                                : 'font-bold'
                          }`}
                          style={{
                            color: branding.subtitleTextColor,
                            fontSize: `${Math.max(9, Math.round(branding.subtitleFontSize * (subtitleStyle === 'cinema-small-caps' ? 0.24 : 0.22)))}px`,
                            fontVariant: subtitleStyle === 'cinema-small-caps' ? 'small-caps' : undefined,
                            letterSpacing: subtitleStyle === 'cinema-small-caps' ? '0.07em' : undefined,
                            backgroundColor:
                              branding.subtitleBgOpacity > 0
                                ? `${branding.subtitleBgColor}${Math.round((branding.subtitleBgOpacity / 100) * 255)
                                    .toString(16)
                                    .padStart(2, '0')}`
                                : 'transparent',
                            textShadow:
                              branding.subtitleBgOpacity === 0
                                ? subtitleStyle === 'cinema-small-caps'
                                  ? '0 1px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.9)'
                                  : '0 2px 4px rgba(0,0,0,0.95)'
                                : undefined,
                          }}
                        >
                          {activeSubtitlePreview}
                        </div>
                      )}

                      {scriptureBadge.trim() && (
                        <div
                          className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 text-[9px] italic whitespace-nowrap drop-shadow"
                          style={{ color: branding.accentColor }}
                        >
                          {scriptureBadge}
                        </div>
                      )}

                      {/* Live Animated Accent Progress Bar Additive Preview */}
                      {branding.showProgressBar && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/15">
                          <div
                            className="h-full transition-all duration-150"
                            style={{
                              backgroundColor: branding.accentColor,
                              width: `${Math.max(
                                12,
                                Math.min(
                                  100,
                                  ((Math.max(0, currentPlaySec - startSec) / Math.max(1, endSec - startSec)) * 100) || 42
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      )}

                      {/* Social UI Safe Zone Guide */}
                      {showSafeGuide && orientation === '9:16' && (
                        <div className="pointer-events-none absolute inset-0">
                          <div className="absolute right-1.5 bottom-16 w-7 h-36 border border-dashed border-amber-400/60 rounded bg-amber-400/10" />
                          <div className="absolute inset-x-2 bottom-2 h-12 border border-dashed border-amber-400/60 rounded bg-amber-400/10" />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-xs text-studio-muted gap-2">
                      <Clapperboard className="w-8 h-8 opacity-40" />
                      <span>Import an OBS recording or capture live with Focusrite</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setPreviewStage('clip');
                    setTimeout(() => {
                      if (!previewVideoRef.current) return;
                      previewVideoRef.current.currentTime = startSec;
                      void previewVideoRef.current.play();
                    }, 30);
                  }}
                  disabled={!sourceUrl}
                  className="btn-surface flex-1 py-2.5 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Play className="w-3.5 h-3.5" /> Play Clip
                </button>
                <button
                  onClick={handleRenderReel}
                  disabled={!sourceUrl || rendering || autoGenerating || !engineStatus?.ffmpegAvailable}
                  className="btn-primary flex-1 py-2.5 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {rendering ? 'Rendering MP4...' : `Render ${orientation} MP4`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE CAPTURE WITH FOCUSRITE + SPEECH WISDOM DETECTOR */}
      {activeTab === 'live-capture' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="studio-rack rounded-lg p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-studio-accent" /> Direct Camera + Focusrite Recording
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshCaptureDevices(true)}
                    disabled={scanningDevices}
                    className="btn-surface inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] cursor-pointer disabled:opacity-50"
                    title="Scan for connected Studio Cameras, OBS Virtual Cam & Focusrite USB Audio"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanningDevices ? 'animate-spin' : ''}`} />
                    {scanningDevices ? 'Scanning...' : 'Scan Devices'}
                  </button>
                  {!captureActive ? (
                    <button onClick={startLiveCapture} className="btn-primary px-3.5 py-1.5 rounded cursor-pointer">
                      Connect Camera &amp; Focusrite
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={toggleRecording}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold cursor-pointer ${
                          recording ? 'bg-[#e53935] text-white' : 'btn-primary'
                        }`}
                      >
                        {recording ? (
                          <>
                            <Square className="w-3.5 h-3.5" /> Stop &amp; Save ({formatClock(recordingSec)})
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" /> Record Service
                          </>
                        )}
                      </button>
                      <button onClick={stopLiveCapture} className="btn-surface px-3 py-1.5 rounded cursor-pointer">
                        Disconnect
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Auto-Detected Studio Hardware Status */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {connectedStudioSlots.length > 0 ? (
                  connectedStudioSlots.map(({ slot, ch, relay }) => (
                    <span
                      key={slot}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-700/50 text-emerald-300"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Studio Cam: {ch.name}
                      {relay?.connected ? ` (${relay.height || 1080}p${relay.fps})` : ''}
                    </span>
                  ))
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-studio-app border border-studio text-studio-muted">
                    No Phone Studio Camera online
                  </span>
                )}

                {detectedFocusriteDevice ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-700/50 text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Audio: {detectedFocusriteDevice.label}
                  </span>
                ) : detectedObsAudio ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-950/40 border border-sky-700/50 text-sky-200">
                    OBS Audio Active: {detectedObsAudio.inputName}
                  </span>
                ) : null}
              </div>

              {/* Actionable HTTPS Notice when opened on http://LAN_IP:3000 */}
              {!isSecureMediaContext && (
                <div className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-700/50 text-amber-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-amber-100">
                        Browser blocked USB Focusrite / local cameras on HTTP
                      </div>
                      <div className="text-amber-200/80 mt-0.5">
                        Chrome hides Focusrite Scarlett USB &amp; local capture devices on <code>http://</code> LAN links. Connected Studio Phone Cameras still work for video, or switch to HTTPS to capture Focusrite audio directly.
                      </div>
                    </div>
                  </div>
                  {httpsReelsUrl && (
                    <a
                      href={httpsReelsUrl}
                      className="btn-primary px-3 py-1.5 rounded text-[11px] font-semibold shrink-0"
                    >
                      Open HTTPS (:{network?.httpsPort || 3443})
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] text-studio-muted">Video Source (Studio Cam / OBS Virtual Cam / USB)</span>
                  <select
                    value={selectedVideoId}
                    onChange={(e) => setSelectedVideoId(e.target.value)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    {connectedStudioSlots.length > 0 && (
                      <optgroup label="Connected Studio Cameras (Live)">
                        {connectedStudioSlots.map(({ slot, ch, relay }) => (
                          <option key={`studio-cam:${slot}`} value={`studio-cam:${slot}`}>
                            {ch.name} — {relay?.deviceName || `Cam ${slot}`}
                            {relay?.connected ? ` (${relay.height || 1080}p${relay.fps} HD)` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Local Cameras & OBS Virtual Cam">
                      <option value="">Default System Camera</option>
                      {videoInputs.map((d, i) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || `Camera ${i + 1}`}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-studio-muted">Audio Interface (Focusrite Scarlett USB)</span>
                  <select
                    value={selectedAudioId}
                    onChange={(e) => setSelectedAudioId(e.target.value)}
                    className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                  >
                    <option value="">
                      {detectedFocusriteDevice
                        ? `Auto (${detectedFocusriteDevice.label})`
                        : 'Default Audio Input'}
                    </option>
                    {audioInputs.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Microphone / Interface ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="aspect-video w-full bg-black rounded border border-studio overflow-hidden relative">
                <video ref={liveVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                {recording && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#e53935] text-white font-mono text-xs font-bold">
                    ● REC {formatClock(recordingSec)}
                  </div>
                )}
                {captureActive && !captureHasAudio && (
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-amber-950/90 border border-amber-600/60 text-amber-200 text-[10px]">
                    Video Only — open HTTPS (:{network?.httpsPort || 3443}) to capture Focusrite audio
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-studio-muted flex items-center gap-1.5">
                    <AudioWaveform className="w-3.5 h-3.5 text-studio-accent" /> Focusrite Input Level
                  </span>
                  <span className="font-mono text-studio-ink">{vuLevel}%</span>
                </div>
                <div className="h-2.5 bg-studio-app rounded overflow-hidden border border-studio">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${vuLevel}%`,
                      backgroundColor: vuLevel > 85 ? '#ef4444' : vuLevel > 60 ? '#f59e0b' : '#22c55e',
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => bookmarkLiveMoment('sermon-wisdom')}
                  className="py-3 rounded btn-primary font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" /> Mark Pastor Wisdom (Last 30s)
                </button>
                <button
                  onClick={() => bookmarkLiveMoment('worship-peak')}
                  className="py-3 rounded btn-surface font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-studio-accent" /> Mark Choir / Worship Peak
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="studio-rack rounded-lg p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-studio-accent" /> Live Wisdom &amp; Subtitle Listener
                </h2>
                <div className="flex items-center gap-1.5">
                  <select
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value as 'en-US' | 'fil-PH')}
                    className="studio-input px-2 py-1 rounded text-[11px]"
                  >
                    <option value="en-US">English</option>
                    <option value="fil-PH">Filipino / Bisaya</option>
                  </select>
                  <button
                    onClick={speechListening ? stopSpeechRecognition : startSpeechRecognition}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded font-semibold cursor-pointer ${
                      speechListening ? 'bg-[#e53935] text-white' : 'btn-primary'
                    }`}
                  >
                    {speechListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {speechListening ? 'Stop' : 'Listen'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                {transcripts.length === 0 ? (
                  <div className="py-10 text-center text-studio-muted">
                    Click &ldquo;Listen&rdquo; during preaching or worship to auto-capture timestamped quotes &amp; subtitles.
                  </div>
                ) : (
                  transcripts.map((tr) => (
                    <div
                      key={tr.id}
                      className={`p-2.5 rounded border ${
                        tr.score >= 78 ? 'bg-emerald-950/25 border-emerald-700/40' : 'bg-studio-app border-studio'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] mb-1">
                        <span className="font-mono text-studio-muted">{formatClock(tr.sec)}</span>
                        <span className={`font-semibold ${tr.score >= 78 ? 'text-emerald-400' : 'text-studio-muted'}`}>
                          {tr.score >= 78 ? `HIGHLIGHT (${tr.score}%)` : `${tr.score}%`}
                        </span>
                      </div>
                      <div className="text-studio-ink leading-snug">{tr.text}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXPORTED REELS LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          {projects.length === 0 ? (
            <div className="studio-rack rounded-lg p-10 text-center text-xs text-studio-muted">
              No reels exported yet. Pick a recording in &ldquo;Auto-Clip &amp; Reel Maker&rdquo; and click Render or Auto-Generate Top 3 Reels.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((reel) => (
                <div key={reel.id} className="studio-rack rounded-lg overflow-hidden flex flex-col">
                  <div className="bg-black flex items-center justify-center max-h-80 overflow-hidden">
                    <video src={reel.outputUrl} controls className="max-h-80 w-full object-contain" />
                  </div>
                  <div className="p-3.5 space-y-2.5 text-xs flex-1 flex flex-col justify-between">
                    <div>
                      <div className="font-semibold text-studio-ink truncate">{reel.title}</div>
                      <div className="text-[11px] text-studio-muted mt-0.5">
                        {reel.orientation} • {(reel.endSec - reel.startSec).toFixed(1)}s • {formatBytes(reel.fileSize)} • {reel.audioPreset}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={reel.outputUrl}
                        download={reel.filename}
                        className="btn-primary flex-1 py-1.5 rounded inline-flex items-center justify-center gap-1.5 font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Download MP4
                      </a>
                      <button
                        onClick={() => openReelQr(reel)}
                        className="btn-surface px-2.5 py-1.5 rounded inline-flex items-center gap-1 cursor-pointer"
                        title="Scan QR to download directly to phone for posting"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Phone
                      </button>
                      <button
                        onClick={async () => {
                          await apiJson(`/api/reels/projects/${reel.id}`, { method: 'DELETE' });
                          setProjects((prev) => prev.filter((p) => p.id !== reel.id));
                        }}
                        className="btn-surface p-1.5 rounded text-studio-muted hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* QR Code Modal for Instant Phone Download over Wi-Fi */}
      {qrModalReel && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setQrModalReel(null)}
        >
          <div
            className="studio-rack rounded-xl p-5 max-w-sm w-full space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold text-studio-ink">{qrModalReel.reel.title}</div>
            <p className="text-xs text-studio-muted">
              Scan with your phone on church Wi-Fi to download this MP4 reel and post straight to Facebook Reels, Instagram, or TikTok.
            </p>
            <div className="bg-white p-3 rounded-lg inline-block mx-auto">
              <div
                className="w-48 h-48 [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: qrModalReel.svg }}
              />
            </div>
            <button
              onClick={() => setQrModalReel(null)}
              className="btn-surface w-full py-2 rounded text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
