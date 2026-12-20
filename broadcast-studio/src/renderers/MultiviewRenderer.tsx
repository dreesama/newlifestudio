import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  ExternalLink,
  Plus,
  Radio,
  Settings2,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useBroadcastConnection } from '../lib/socket';
import { formatClock } from '../lib/api';
import { ScaledStageFrame } from '../components/ScaledStageFrame';

function getStudioRouteForTile(tile: MultiviewTile): { tab: string; label: string; href: string } {
  if (tile.kind === 'camera') {
    return { tab: 'cameras', label: 'Cameras', href: '/?tab=cameras' };
  }
  const src = tile.source || '';
  if (src.startsWith('/lyrics')) return { tab: 'lyrics', label: 'Lyrics', href: '/?tab=lyrics' };
  if (src.startsWith('/presentation')) return { tab: 'presentations', label: 'Presentations', href: '/?tab=presentations' };
  if (src.startsWith('/graphics')) return { tab: 'graphics', label: 'Graphics', href: '/?tab=graphics' };
  if (src.startsWith('/scripture')) return { tab: 'scripture', label: 'Scripture', href: '/?tab=scripture' };
  if (src.startsWith('/countdown')) return { tab: 'countdown', label: 'Countdown', href: '/?tab=countdown' };
  if (src.startsWith('/video')) return { tab: 'media', label: 'Media & Video', href: '/?tab=media' };
  if (src.startsWith('/stage')) return { tab: 'stage', label: 'Stage & TV', href: '/?tab=stage' };
  if (src.startsWith('/camera')) return { tab: 'cameras', label: 'Cameras', href: '/?tab=cameras' };
  return { tab: 'dashboard', label: 'Control Center', href: '/?tab=dashboard' };
}

type TileKind = 'renderer' | 'camera' | 'url';

interface MultiviewTile {
  id: string;
  title: string;
  kind: TileKind;
  source: string; // renderer path, camera deviceId, or custom image/iframe URL
}

const RENDERER_SOURCES = [
  { label: 'Master Program (Cam + Slides)', path: '/program/live' },
  { label: 'Livestream Lyrics', path: '/lyrics/live' },
  { label: 'Presentation Slides', path: '/presentation/live' },
  { label: 'Graphics & Stingers', path: '/graphics/live' },
  { label: 'Scripture', path: '/scripture/live' },
  { label: 'Countdown Timer', path: '/countdown/live' },
  { label: 'Video Loop', path: '/video/live' },
  { label: 'Phone Cam — Switched', path: '/camera/live' },
  { label: 'Cam 1 — 1F Pulpit Main', path: '/camera/1/live' },
  { label: 'Cam 2 — 1F Pulpit Angle 2', path: '/camera/2/live' },
  { label: 'Cam 3 — 2F Musicians', path: '/camera/3/live' },
  { label: 'Sanctuary Lyrics', path: '/lyrics/sanctuary' },
  { label: 'Stage Confidence', path: '/stage/live' },
];

const DEFAULT_TILES: MultiviewTile[] = [
  { id: 't0', title: 'MASTER PROGRAM (CAM + SLIDES)', kind: 'renderer', source: '/program/live' },
  { id: 't1', title: 'STAGE & SANCTUARY TV', kind: 'renderer', source: '/stage/live' },
  { id: 't2', title: 'LIVESTREAM LYRICS', kind: 'renderer', source: '/lyrics/live' },
  { id: 't3', title: 'PRESENTATION SLIDES', kind: 'renderer', source: '/presentation/live' },
  { id: 't4', title: 'SCRIPTURE', kind: 'renderer', source: '/scripture/live' },
  { id: 't5', title: 'GRAPHICS & STINGERS', kind: 'renderer', source: '/graphics/live' },
  { id: 't6', title: 'CAM 1 — 1F PULPIT', kind: 'renderer', source: '/camera/1/live' },
  { id: 't7', title: 'CAM 2 — 1F ANGLE 2', kind: 'renderer', source: '/camera/2/live' },
  { id: 't8', title: 'CAM 3 — 2F MUSICIANS', kind: 'renderer', source: '/camera/3/live' },
  { id: 't9', title: 'COUNTDOWN', kind: 'renderer', source: '/countdown/live' },
];

const CameraFeedTile: React.FC<{ deviceId: string }> = ({ deviceId }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    setErr(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setErr('Camera access requires localhost or HTTPS.');
      return;
    }

    const constraints: MediaStreamConstraints = {
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
      audio: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      })
      .catch((e: unknown) => {
        setErr(e instanceof Error ? e.message : 'Camera permission denied or device unavailable');
      });

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [deviceId]);

  if (err) {
    return (
      <div className="w-full h-full bg-[#0b0b0d] flex flex-col items-center justify-center p-4 text-center gap-1.5">
        <Camera className="w-6 h-6 text-zinc-500" />
        <span className="text-xs text-zinc-400">{err}</span>
      </div>
    );
  }

  return <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-contain bg-black" />;
};

/**
 * /multiview — Configurable 4 / 6 / 9 / 12-Up Broadcast Multiviewer with Live Cameras & Renderers.
 */
export const MultiviewRenderer: React.FC = () => {
  const { state, obsStatus, socketConnected } = useBroadcastConnection('renderer');
  const [layout, setLayout] = useState<4 | 6 | 9 | 12>(() => {
    const saved = Number(localStorage.getItem('nl_mv_layout'));
    return saved === 4 || saved === 6 || saved === 9 || saved === 12 ? saved : 9;
  });
  const [tiles, setTiles] = useState<MultiviewTile[]>(() => {
    try {
      const raw = localStorage.getItem('nl_mv_tiles');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_TILES;
  });
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    localStorage.setItem('nl_mv_layout', String(layout));
  }, [layout]);

  useEffect(() => {
    localStorage.setItem('nl_mv_tiles', JSON.stringify(tiles));
  }, [tiles]);

  const refreshCameras = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      setCameras(devs.filter((d) => d.kind === 'videoinput'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void refreshCameras();
  }, []);

  const isTileLive = (tile: MultiviewTile): boolean => {
    if (!state || state.emergencyBlank) return false;
    if (tile.kind !== 'renderer') return false;
    if (tile.source === '/program/live') {
      return !state.emergencyBlank;
    }
    if (tile.source === '/lyrics/live' || tile.source === '/lyrics/sanctuary') {
      return state.lyrics.visible && !state.lyrics.blank;
    }
    if (tile.source === '/presentation/live') {
      return state.presentation.visible && !state.presentation.blackScreen;
    }
    if (tile.source === '/graphics/live') {
      return (
        !state.graphicsHidden &&
        (state.graphics.visible || state.transitionOverlay.active || state.ticker.visible || state.qrOverlay.visible)
      );
    }
    if (tile.source === '/scripture/live') {
      return state.scripture.visible && !state.graphicsHidden;
    }
    if (tile.source === '/countdown/live') {
      return state.countdown.visible;
    }
    if (tile.source === '/video/live') {
      return state.videoLoop.visible;
    }
    if (tile.source === '/stage/live') {
      return state.stageAlert.visible;
    }
    return false;
  };

  const addTile = (kind: TileKind) => {
    const nextNum = tiles.length + 1;
    const tile: MultiviewTile =
      kind === 'camera'
        ? { id: `cam-${Date.now()}`, title: `CAMERA ${nextNum}`, kind: 'camera', source: cameras[0]?.deviceId || '' }
        : kind === 'url'
          ? { id: `url-${Date.now()}`, title: `FEED ${nextNum}`, kind: 'url', source: '' }
          : { id: `ren-${Date.now()}`, title: 'GRAPHICS', kind: 'renderer', source: '/graphics/live' };
    setTiles((prev) => [...prev, tile]);
  };

  const updateTile = (id: string, patch: Partial<MultiviewTile>) => {
    setTiles((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTile = (id: string) => {
    setTiles((prev) => prev.filter((t) => t.id !== id));
  };

  const visibleTiles = tiles.slice(0, layout);
  const gridClass =
    layout === 4
      ? 'grid-cols-1 md:grid-cols-2'
      : layout === 6
        ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
        : layout === 9
          ? 'grid-cols-1 md:grid-cols-3'
          : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';

  return (
    <div className="w-screen h-screen bg-[#050507] text-zinc-100 flex items-center justify-center p-2 overflow-hidden">
      {/* Strict 16:9 (1920×1080 proportion) Master Frame — Zero Stretching, Zero Edge Cropping */}
      <div className="w-full h-full max-w-[calc(100vh*16/9)] max-h-[calc(100vw*9/16)] aspect-video bg-[#08080a] border border-white/10 flex flex-col p-2.5 gap-2.5 overflow-hidden">
      {/* Top Multiviewer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#121215] border border-white/10 rounded">
        <div className="flex items-center gap-3">
          <a
            href="/?tab=dashboard"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-[11px] font-medium text-zinc-200 transition-colors"
            title="Open Studio Control Center in new tab"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Studio
          </a>
          <img src="/brand/new-life-logo.png" alt="" className="w-6 h-6 rounded-full" />
          <span className="text-xs font-semibold uppercase tracking-wider">Broadcast Multiviewer</span>
          <div className="flex items-center gap-1 bg-black/50 p-0.5 rounded border border-white/10 text-[11px]">
            {([4, 6, 9, 12] as const).map((n) => (
              <button
                key={n}
                onClick={() => setLayout(n)}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  layout === n ? 'bg-zinc-200 text-black font-semibold' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {n}-Up
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => {
              setEditing((v) => !v);
              void refreshCameras();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer ${
              editing ? 'bg-zinc-200 text-black border-white font-semibold' : 'bg-zinc-900 border-white/15 text-zinc-200'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" /> {editing ? 'Done Editing' : 'Customize / Add Cameras'}
          </button>

          {state?.countdown.status === 'running' && (
            <span className="font-mono font-bold text-amber-300">
              {formatClock(state.countdown.remainingSeconds)}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
              obsStatus?.streaming ? 'bg-[#e53935] text-white' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            <Radio className="w-3 h-3" /> {obsStatus?.streaming ? 'ON AIR' : 'STANDBY'}
          </span>
          {socketConnected ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-400" />
          )}
        </div>
      </div>

      {/* Add Tile Toolbar when editing */}
      {editing && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#16161a] border border-white/10 rounded text-xs">
          <span className="text-zinc-400 mr-1">Add Monitor Tile:</span>
          <button
            onClick={() => addTile('camera')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-200 text-black font-semibold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> + Add Camera / Capture Card
          </button>
          <button
            onClick={() => addTile('renderer')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> + Studio Output
          </button>
          <button
            onClick={() => addTile('url')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> + IP Camera / Custom URL
          </button>
          <button
            onClick={() => setTiles(DEFAULT_TILES)}
            className="ml-auto text-zinc-400 hover:text-white underline cursor-pointer"
          >
            Reset Defaults
          </button>
        </div>
      )}

      {/* Configurable Grid */}
      <div className={`flex-1 grid ${gridClass} gap-2.5 min-h-0 overflow-y-auto content-start`}>
        {visibleTiles.map((tile) => {
          const live = isTileLive(tile);
          const route = getStudioRouteForTile(tile);
          return (
            <div
              key={tile.id}
              className={`group flex flex-col rounded bg-black overflow-hidden border-2 transition-colors ${
                live ? 'border-[#e53935]' : 'border-white/12 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-[#141417] border-b border-white/10 text-[10px]">
                {editing ? (
                  <input
                    value={tile.title}
                    onChange={(e) => updateTile(tile.id, { title: e.target.value })}
                    className="bg-black/60 border border-white/15 px-1.5 py-0.5 rounded text-white text-[10px] w-32"
                  />
                ) : (
                  <span className="font-semibold uppercase tracking-wider text-zinc-200 truncate">
                    {tile.title}
                  </span>
                )}
                <div className="flex items-center gap-1.5 shrink-0">
                  {!editing && (
                    <a
                      href={route.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-medium transition-colors"
                      title={`Open ${route.label} menu in new tab`}
                    >
                      Open <ArrowUpRight className="w-2.5 h-2.5" />
                    </a>
                  )}
                  {!editing && tile.kind === 'renderer' && (
                    <a
                      href={tile.source}
                      target="_blank"
                      rel="noreferrer"
                      className="text-zinc-400 hover:text-white p-0.5"
                      title={`Open fullscreen output (${tile.source}) in new tab`}
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <span
                    className={`px-1.5 py-0.5 rounded-xs font-bold uppercase ${
                      live ? 'bg-[#e53935] text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {tile.kind === 'camera' ? 'CAM' : live ? 'ON AIR' : 'STBY'}
                  </span>
                  {editing && (
                    <button
                      onClick={() => removeTile(tile.id)}
                      className="text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {editing && (
                <div className="px-2 py-1.5 bg-[#101013] border-b border-white/10 flex items-center gap-1.5 text-[11px]">
                  <select
                    value={tile.kind}
                    onChange={(e) =>
                      updateTile(tile.id, {
                        kind: e.target.value as TileKind,
                        source: e.target.value === 'renderer' ? '/graphics/live' : '',
                      })
                    }
                    className="bg-black border border-white/15 px-1.5 py-0.5 rounded text-white"
                  >
                    <option value="renderer">Studio</option>
                    <option value="camera">Camera</option>
                    <option value="url">URL</option>
                  </select>

                  {tile.kind === 'renderer' && (
                    <select
                      value={tile.source}
                      onChange={(e) => updateTile(tile.id, { source: e.target.value })}
                      className="flex-1 bg-black border border-white/15 px-1.5 py-0.5 rounded text-white"
                    >
                      {RENDERER_SOURCES.map((r) => (
                        <option key={r.path} value={r.path}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {tile.kind === 'camera' && (
                    <select
                      value={tile.source}
                      onChange={(e) => updateTile(tile.id, { source: e.target.value })}
                      className="flex-1 bg-black border border-white/15 px-1.5 py-0.5 rounded text-white"
                    >
                      <option value="">Default System Camera</option>
                      {cameras.map((cam, idx) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}

                  {tile.kind === 'url' && (
                    <input
                      value={tile.source}
                      onChange={(e) => updateTile(tile.id, { source: e.target.value })}
                      placeholder="http://camera-ip/mjpeg or URL"
                      className="flex-1 bg-black border border-white/15 px-1.5 py-0.5 rounded text-white"
                    />
                  )}
                </div>
              )}

              <div className="relative w-full">
                {tile.kind === 'renderer' ? (
                  <ScaledStageFrame checkerboard>
                    <iframe
                      src={`${tile.source}${tile.source.includes('?') ? '&' : '?'}mute=1`}
                      title={tile.title}
                      className="w-[1920px] h-[1080px] border-0 pointer-events-none"
                    />
                  </ScaledStageFrame>
                ) : tile.kind === 'camera' ? (
                  <div className="aspect-video w-full bg-black overflow-hidden">
                    <CameraFeedTile deviceId={tile.source} />
                  </div>
                ) : (
                  <div className="aspect-video w-full bg-black overflow-hidden flex items-center justify-center">
                    {tile.source ? (
                      /\.(jpg|jpeg|png|mjpg|mjpeg)(\?.*)?$/i.test(tile.source) || tile.source.includes('/video') ? (
                        <img src={tile.source} alt={tile.title} className="w-full h-full object-contain bg-black" />
                      ) : (
                        <iframe src={tile.source} title={tile.title} className="w-full h-full border-0 pointer-events-none" />
                      )
                    ) : (
                      <span className="text-xs text-zinc-500">Enter Camera / Feed URL in Customize mode</span>
                    )}
                  </div>
                )}

                {!editing && (
                  <a
                    href={route.href}
                    target="_blank"
                    rel="noreferrer"
                    className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-black/85 hover:bg-zinc-800 border border-white/25 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    title={`Open ${route.label} menu in new tab`}
                  >
                    Open {route.label} <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
};
