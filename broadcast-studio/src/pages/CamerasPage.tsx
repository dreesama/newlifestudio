import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FlipHorizontal2,
  QrCode,
  Radio,
  RotateCcw,
  RotateCw,
  ScanFace,
  SlidersHorizontal,
  Sparkles,
  Wifi,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  BroadcastState,
  CameraChannelState,
  NetworkInfo,
  ProgramLayoutMode,
} from '../../shared/types';
import { apiJson } from '../lib/api';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';

interface CamerasPageProps {
  state: BroadcastState;
  emit: (event: string, payload?: unknown) => void;
}

interface RelaySlotInfo {
  slot: '1' | '2' | '3';
  connected: boolean;
  mode?: 'webrtc' | 'mjpeg' | 'offline';
  fps: number;
  width: number;
  height: number;
  deviceName: string;
  mjpegUrl: string;
}

const PULPIT_PRESETS: Array<{ label: string; zoom: number; panX: number; panY: number }> = [
  { label: 'Wide Stage', zoom: 1.0, panX: 0, panY: 0 },
  { label: 'Medium', zoom: 1.3, panX: 0, panY: 0 },
  { label: 'Pulpit', zoom: 1.65, panX: 0, panY: 6 },
  { label: 'Stage Left', zoom: 1.4, panX: 18, panY: 0 },
  { label: 'Stage Right', zoom: 1.4, panX: -18, panY: 0 },
  { label: 'Close-Up', zoom: 2.0, panX: 0, panY: 8 },
];

const BAND_PRESETS: Array<{ label: string; zoom: number; panX: number; panY: number }> = [
  { label: 'Full Band', zoom: 1.0, panX: 0, panY: 0 },
  { label: 'Center', zoom: 1.35, panX: 0, panY: 0 },
  { label: 'Keys / Guitar', zoom: 1.6, panX: 16, panY: 2 },
  { label: 'Drums', zoom: 1.65, panX: 0, panY: 4 },
  { label: 'Band Left', zoom: 1.45, panX: 20, panY: 0 },
  { label: 'Band Right', zoom: 1.45, panX: -20, panY: 0 },
];

const QUICK_LAYOUTS: Array<{ id: ProgramLayoutMode; label: string }> = [
  { id: 'full-cam', label: 'Camera Only' },
  { id: 'split-70-30', label: 'Slides + Pulpit' },
  { id: 'pip-cam-br', label: 'Slides + PiP' },
  { id: 'cam-split-worship', label: '1F + 2F Band Split' },
  { id: 'cam-pip-band', label: '1F + 2F Band PiP' },
];

export const CamerasPage: React.FC<CamerasPageProps> = ({ state, emit }) => {
  const [selectedId, setSelectedId] = useState<'1' | '2' | '3'>(state.cameras.activeId);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [relayStatus, setRelayStatus] = useState<Record<'1' | '2' | '3', RelaySlotInfo> | null>(null);
  const [qrModalSlot, setQrModalSlot] = useState<'1' | '2' | '3' | null>(null);
  const [qrPlatform, setQrPlatform] = useState<'universal' | 'android-apk'>('universal');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [showFineTune, setShowFineTune] = useState(false);
  const [showManualSetup, setShowManualSetup] = useState(false);

  const cam = state.cameras.channels[selectedId];
  const activePresets = selectedId === '3' ? BAND_PRESETS : PULPIT_PRESETS;
  const selectedRelay = relayStatus?.[selectedId];
  const hasFeed = Boolean(cam.streamUrl.trim() || selectedRelay?.connected);

  useEffect(() => {
    apiJson<NetworkInfo>('/api/network').then(setNetwork).catch(() => {});
    const fetchRelay = () => {
      apiJson<Record<'1' | '2' | '3', RelaySlotInfo>>('/api/camera-stream/status')
        .then(setRelayStatus)
        .catch(() => {});
    };
    fetchRelay();
    const timer = setInterval(fetchRelay, 2500);
    return () => clearInterval(timer);
  }, []);

  const activePairUrl = qrModalSlot
    ? qrPlatform === 'universal'
      ? `${network?.lanHttpsUrl || `https://${network?.preferredLanIp || window.location.hostname}:3443`}/cam/${qrModalSlot}`
      : `${network?.lanBaseUrl || window.location.origin}/pair-cam/${qrModalSlot}`
    : '';

  useEffect(() => {
    if (!qrModalSlot || !activePairUrl) return;
    QRCode.toString(activePairUrl, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then(setQrSvg)
      .catch(() => {});
  }, [qrModalSlot, activePairUrl]);

  const updateCam = (patch: Partial<CameraChannelState>) => {
    emit('broadcast:cameraUpdate', { id: selectedId, patch });
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Quiet, Uncluttered Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel shrink-0">
        <h1 className="text-base font-semibold text-studio-ink">Cameras</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setQrModalSlot(selectedId)}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" /> Connect Phone
          </button>
          <a
            href="/camera/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs"
          >
            Live Output <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Purposeful 2-Column Workspace: Switch & Frame (Left) | Live Monitor (Right) */}
      <ModularWorkspace
        workspaceId="cameras"
        className="flex-1 min-h-0"
        panels={[
          {
            id: 'controls',
            title: 'Camera Control',
            defaultWeight: 40,
            minWeight: 28,
            content: (
              <div className="h-full overflow-y-auto p-4 space-y-5 text-xs">
                {/* 1. Camera Switcher */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Cameras
                  </div>
                  <div className="space-y-2">
                    {(['1', '2', '3'] as const).map((id) => {
                      const ch = state.cameras.channels[id];
                      const isLive = state.cameras.activeId === id;
                      const isSelected = selectedId === id;
                      const relay = relayStatus?.[id];
                      const connected = Boolean(relay?.connected || ch.streamUrl.trim());
                      return (
                        <div
                          key={id}
                          onClick={() => setSelectedId(id)}
                          className={`rounded-lg p-3 border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            isLive
                              ? 'bg-[#e53935]/10 border-[#e53935]'
                              : isSelected
                                ? 'bg-studio-surface'
                                : 'bg-studio-app border-studio hover:border-white/20'
                          }`}
                          style={!isLive && isSelected ? { borderColor: 'var(--studio-accent)' } : undefined}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                relay?.connected
                                  ? 'bg-emerald-400'
                                  : connected
                                    ? 'bg-amber-400'
                                    : 'bg-zinc-600'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded bg-studio-panel border border-studio text-[9px] font-bold uppercase text-studio-accent shrink-0">
                                  {id === '3' ? '2F' : '1F'}
                                </span>
                                <span className="font-semibold text-studio-ink truncate">{ch.name}</span>
                              </div>
                              <div className="text-[11px] text-studio-muted mt-0.5">
                                {relay?.connected
                                  ? `${relay.deviceName} • ${relay.height || 1080}p${relay.fps}${relay.mode === 'webrtc' ? ' HD' : ''}`
                                  : connected
                                    ? 'Custom Stream'
                                    : 'Not connected'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(id);
                                setQrModalSlot(id);
                              }}
                              className="btn-surface p-1.5 rounded cursor-pointer"
                              title={`Pair phone to Camera ${id}`}
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                emit('broadcast:cameraActive', id);
                                setSelectedId(id);
                              }}
                              className={`px-3 py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                                isLive ? 'bg-[#e53935] text-white' : 'btn-surface text-studio-ink'
                              }`}
                            >
                              {isLive ? 'On Air' : 'Cut'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 1b. Worship Auto-Director (Hands-Free 3-Phone Cycling) */}
                {(() => {
                  const ad = state.cameras.autoDirector || {
                    enabled: false,
                    intervalSec: 15,
                    includeSplit: true,
                    gentleMotion: true,
                  };
                  return (
                    <div
                      className={`rounded-lg p-3 border space-y-2.5 ${
                        ad.enabled ? 'bg-[#e53935]/8 border-[#e53935]/60' : 'bg-studio-app border-studio'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Sparkles className={`w-3.5 h-3.5 shrink-0 ${ad.enabled ? 'text-[#e53935]' : 'text-studio-accent'}`} />
                          <div className="min-w-0">
                            <div className="font-semibold text-studio-ink text-xs">
                              Auto-Director (Worship)
                            </div>
                            <div className="text-[10px] text-studio-muted truncate">
                              Cycles 1F Pulpit, 2F Musicians &amp; Angle 2 hands-free
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            emit('broadcast:cameraAutoDirector', { enabled: !ad.enabled })
                          }
                          className={`px-3 py-1.5 rounded text-[11px] font-semibold cursor-pointer shrink-0 ${
                            ad.enabled ? 'bg-[#e53935] text-white' : 'btn-primary'
                          }`}
                        >
                          {ad.enabled ? 'Stop Auto' : 'Start Auto'}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-studio">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-studio-muted mr-1">Cut every:</span>
                          {[10, 15, 20, 30].map((sec) => (
                            <button
                              key={sec}
                              onClick={() =>
                                emit('broadcast:cameraAutoDirector', { intervalSec: sec })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                                ad.intervalSec === sec ? 'btn-primary' : 'btn-surface'
                              }`}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 text-[10px] text-studio-muted">
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ad.includeSplit}
                              onChange={(e) =>
                                emit('broadcast:cameraAutoDirector', { includeSplit: e.target.checked })
                              }
                            />
                            1F+2F Split
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ad.gentleMotion}
                              onChange={(e) =>
                                emit('broadcast:cameraAutoDirector', { gentleMotion: e.target.checked })
                              }
                            />
                            Gentle Drift
                          </label>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Framing Angles for Selected Camera */}
                <div className="space-y-2.5 pt-2 border-t border-studio">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                      Framing — {cam.name}
                    </span>
                    <button
                      onClick={() => updateCam({ zoom: 1, panX: 0, panY: 0, mirror: false, rotation: 0 })}
                      className="text-[11px] text-studio-muted hover:text-studio-ink inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>

                  {/* Quick Orientation & Un-Mirror Row (Fixes Portrait-Locked / Mirrored Phones in 1 Click) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => updateCam({ mirror: !cam.mirror })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        cam.mirror
                          ? 'btn-primary border-transparent'
                          : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                      }`}
                      title="Flip / Un-mirror horizontal image"
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      {cam.mirror ? 'Mirrored (Un-Flip)' : 'Flip / Un-Mirror'}
                    </button>
                    <button
                      onClick={() => {
                        const nextRot = (((cam.rotation || 0) + 90) % 360) as 0 | 90 | 180 | 270;
                        updateCam({ rotation: nextRot });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        (cam.rotation || 0) !== 0
                          ? 'btn-primary border-transparent'
                          : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                      }`}
                      title="Rotate camera 90° to fix sideways or portrait-locked phones into full 16:9 landscape"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Rotate ({cam.rotation || 0}°)
                    </button>
                    <button
                      onClick={() => updateCam({ autoTrack: !cam.autoTrack })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        cam.autoTrack
                          ? 'btn-primary border-transparent'
                          : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                      }`}
                      title="Automatically follows the pastor left & right inside Split / Corner / Zoomed shots"
                    >
                      <ScanFace className="w-3.5 h-3.5" />
                      Follow Pastor: {cam.autoTrack ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {activePresets.map((p) => {
                      const active =
                        Math.abs(cam.zoom - p.zoom) < 0.05 &&
                        cam.panX === p.panX &&
                        cam.panY === p.panY;
                      return (
                        <button
                          key={p.label}
                          onClick={() => updateCam({ zoom: p.zoom, panX: p.panX, panY: p.panY })}
                          className={`py-2.5 px-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                            active
                              ? 'btn-primary border-transparent'
                              : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Collapsible Fine-Tune Sliders */}
                  <button
                    onClick={() => setShowFineTune((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-studio-app border border-studio text-[11px] text-studio-muted hover:text-studio-ink cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Fine-Tune Zoom, Pan &amp; Motion
                    </span>
                    {showFineTune ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showFineTune && (
                    <div className="p-3 rounded-lg bg-studio-app border border-studio space-y-3">
                      <div className="grid grid-cols-3 gap-2.5">
                        <label className="block">
                          <span className="text-[10px] text-studio-muted">Zoom {cam.zoom.toFixed(2)}×</span>
                          <input
                            type="range"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={cam.zoom}
                            onChange={(e) => updateCam({ zoom: Number(e.target.value) })}
                            className="w-full mt-1"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-studio-muted">Pan X {cam.panX}%</span>
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            step={1}
                            value={cam.panX}
                            onChange={(e) => updateCam({ panX: Number(e.target.value) })}
                            className="w-full mt-1"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-studio-muted">Pan Y {cam.panY}%</span>
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            step={1}
                            value={cam.panY}
                            onChange={(e) => updateCam({ panY: Number(e.target.value) })}
                            className="w-full mt-1"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={cam.glideMs}
                          onChange={(e) => updateCam({ glideMs: Number(e.target.value) })}
                          className="studio-input flex-1 px-2.5 py-1.5 rounded text-xs"
                        >
                          <option value={0}>Instant Cut</option>
                          <option value={650}>Smooth Pan (0.6s)</option>
                          <option value={1000}>Slow Glide (1.0s)</option>
                        </select>
                        <button
                          onClick={() => updateCam({ mirror: !cam.mirror })}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded cursor-pointer ${
                            cam.mirror ? 'btn-primary' : 'btn-surface'
                          }`}
                        >
                          <FlipHorizontal2 className="w-3.5 h-3.5" /> Mirror
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Collapsible Manual Stream URL / Rename */}
                <div className="pt-2 border-t border-studio space-y-2">
                  <button
                    onClick={() => setShowManualSetup((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-studio-app border border-studio text-[11px] text-studio-muted hover:text-studio-ink cursor-pointer"
                  >
                    <span>Camera Name &amp; Manual Stream URL</span>
                    {showManualSetup ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showManualSetup && (
                    <div className="p-3 rounded-lg bg-studio-app border border-studio space-y-2.5">
                      <label className="block">
                        <span className="text-[10px] text-studio-muted">Camera Label</span>
                        <input
                          value={cam.name}
                          onChange={(e) => updateCam({ name: e.target.value })}
                          className="studio-input mt-1 w-full px-2.5 py-1.5 rounded"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-studio-muted">Custom IP / MJPEG URL (optional)</span>
                        <input
                          value={cam.streamUrl}
                          onChange={(e) => updateCam({ streamUrl: e.target.value })}
                          placeholder="Auto-filled when paired via QR"
                          className="studio-input mt-1 w-full px-2.5 py-1.5 rounded font-mono"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'monitor',
            title: 'Monitor',
            defaultWeight: 60,
            minWeight: 35,
            content: (
              <div className="h-full overflow-y-auto p-4 flex flex-col gap-3 bg-studio-panel">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Radio
                      className={`w-3.5 h-3.5 ${
                        state.cameras.activeId === selectedId ? 'text-[#e53935]' : 'text-studio-muted'
                      }`}
                    />
                    <span className="font-semibold text-studio-ink">{cam.name}</span>
                    {selectedRelay?.connected && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 text-[10px] font-semibold">
                        <Wifi className="w-2.5 h-2.5" /> {selectedRelay.fps} FPS
                      </span>
                    )}
                  </div>
                  <a
                    href={`/camera/${selectedId}/live`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-studio-muted hover:text-studio-ink"
                  >
                    Open Cam {selectedId}
                  </a>
                </div>

                {/* Large Distraction-Free 16:9 Stage */}
                {hasFeed ? (
                  <ScaledStageFrame className="rounded-lg border border-studio">
                    <iframe
                      src={`/camera/${selectedId}/live`}
                      title={cam.name}
                      className="w-[1920px] h-[1080px] border-0"
                    />
                  </ScaledStageFrame>
                ) : (
                  <div className="aspect-video w-full rounded-lg border border-studio bg-[#0a0a0c] flex flex-col items-center justify-center text-center p-6 gap-3">
                    <div className="w-12 h-12 rounded-full bg-studio-surface border border-studio flex items-center justify-center">
                      <Camera className="w-5 h-5 text-studio-muted" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-studio-ink">{cam.name} is offline</div>
                      <div className="text-xs text-studio-muted mt-1">
                        Scan a QR code with your iPhone or Android to stream wirelessly.
                      </div>
                    </div>
                    <button
                      onClick={() => setQrModalSlot(selectedId)}
                      className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" /> Pair Phone via QR
                    </button>
                  </div>
                )}

                {/* Quick Live Program Layout Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-studio-muted font-medium">Live Layout</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_LAYOUTS.map((l) => {
                      const active = state.programLayout === l.id;
                      return (
                        <button
                          key={l.id}
                          onClick={() => emit('broadcast:programLayout', l.id)}
                          className={`px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                            active
                              ? 'btn-primary border-transparent'
                              : 'bg-studio-app border-studio text-studio-muted hover:text-studio-ink'
                          }`}
                        >
                          {l.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ),
          },
        ]}
      />

      {/* Clean QR Pairing Modal (iPhone Safari + Android APK) */}
      {qrModalSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setQrModalSlot(null)}
        >
          <div
            className="studio-rack rounded-xl p-5 max-w-sm w-full space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold text-studio-ink">
              Connect Phone to Camera {qrModalSlot}
            </div>

            <div className="grid grid-cols-2 gap-1 bg-studio-app border border-studio rounded-lg p-1 text-xs">
              <button
                onClick={() => setQrPlatform('universal')}
                className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                  qrPlatform === 'universal' ? 'btn-primary' : 'text-studio-muted'
                }`}
              >
                iPhone / Web
              </button>
              <button
                onClick={() => setQrPlatform('android-apk')}
                className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                  qrPlatform === 'android-apk' ? 'btn-primary' : 'text-studio-muted'
                }`}
              >
                Android APK
              </button>
            </div>

            <div className="bg-white p-3 rounded-xl inline-block mx-auto">
              {qrSvg ? (
                <div
                  className="w-52 h-52 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-zinc-500 text-xs">
                  Generating QR...
                </div>
              )}
            </div>

            <p className="text-xs text-studio-muted leading-relaxed">
              {qrPlatform === 'universal'
                ? 'Scan with your iPhone Camera on church Wi-Fi. Tap Show Details → Visit this Website once, then Allow Camera.'
                : 'Scan with Android to open New Life Studio directly in Camera mode (or download the APK).'}
            </p>

            {relayStatus?.[qrModalSlot]?.connected ? (
              <div className="text-xs font-semibold text-emerald-400">
                Connected • {relayStatus[qrModalSlot].deviceName} ({relayStatus[qrModalSlot].fps} FPS)
              </div>
            ) : (
              <div className="font-mono text-[11px] text-studio-muted break-all">
                {activePairUrl}
              </div>
            )}

            <button
              onClick={() => setQrModalSlot(null)}
              className="btn-surface w-full py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
