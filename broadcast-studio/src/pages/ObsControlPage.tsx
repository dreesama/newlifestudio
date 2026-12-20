import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Disc,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  Gauge,
  Layers,
  Plug,
  Radio,
  RefreshCw,
  Sparkles,
  Unplug,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { AppSettings, NetworkInfo, ObsStatus } from '../../shared/types';
import { apiJson } from '../lib/api';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ObsControlPageProps {
  obsStatus: ObsStatus | null;
  settings: AppSettings | null;
}

export const ObsControlPage: React.FC<ObsControlPageProps> = ({ obsStatus, settings }) => {
  const [host, setHost] = useState(settings?.obsConfig.host || '127.0.0.1');
  const [port, setPort] = useState(String(settings?.obsConfig.port || 4455));
  const [password, setPassword] = useState(settings?.obsConfig.password || '');
  const [autoConnect, setAutoConnect] = useState(Boolean(settings?.obsConfig.autoConnect));
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [streamConfirm, setStreamConfirm] = useState<'start' | 'stop' | null>(null);
  const [perf, setPerf] = useState<{
    cpuUsage: number;
    activeFps: number;
    targetFps: number;
    baseResolution: string;
    outputResolution: string;
    renderSkippedFrames: number;
    renderTotalFrames: number;
    studioModeEnabled: boolean;
    mediaSourcesWithoutHwDecode: string[];
    browserSourcesAlwaysRunning: string[];
  } | null>(null);
  const [optFeedback, setOptFeedback] = useState<{ applied: string[]; skipped: string[] } | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [autoSettingUp, setAutoSettingUp] = useState(false);
  const [setupFeedback, setSetupFeedback] = useState<{
    createdScenes: string[];
    updatedScenes: string[];
    createdSources: string[];
    reusedSources: string[];
    activeScene: string;
  } | null>(null);

  const runObsAutoSetup = async (mode: 'master' | 'full') => {
    setAutoSettingUp(true);
    setActionError(null);
    try {
      const res = await apiJson<NonNullable<typeof setupFeedback>>('/api/obs/auto-setup', {
        method: 'POST',
        body: JSON.stringify({ mode, switchToMaster: true }),
      });
      setSetupFeedback(res);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'OBS auto-setup failed');
    } finally {
      setAutoSettingUp(false);
    }
  };

  const loadPerf = async () => {
    try {
      const data = await apiJson<typeof perf>('/api/obs/performance');
      setPerf(data);
    } catch {
      setPerf(null);
    }
  };

  useEffect(() => {
    if (!obsStatus?.connected) {
      setPerf(null);
      return;
    }
    void loadPerf();
    const t = setInterval(() => void loadPerf(), 4000);
    return () => clearInterval(t);
  }, [obsStatus?.connected]);

  const runObsOptimize = async (opts: {
    enableHwDecode?: boolean;
    optimizeBrowserSources?: boolean;
    disableStudioMode?: boolean;
    set30Fps?: boolean;
  }) => {
    setOptimizing(true);
    setActionError(null);
    try {
      const res = await apiJson<{
        applied: string[];
        skipped: string[];
        diagnostics: typeof perf;
      }>('/api/obs/optimize', {
        method: 'POST',
        body: JSON.stringify(opts),
      });
      setOptFeedback({ applied: res.applied, skipped: res.skipped });
      if (res.diagnostics) setPerf(res.diagnostics);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'OBS optimization failed');
    } finally {
      setOptimizing(false);
    }
  };

  useEffect(() => {
    if (settings?.obsConfig) {
      setHost(settings.obsConfig.host);
      setPort(String(settings.obsConfig.port));
      setPassword(settings.obsConfig.password);
      setAutoConnect(settings.obsConfig.autoConnect);
    }
  }, [settings?.obsConfig.host, settings?.obsConfig.port]);

  useEffect(() => {
    apiJson<NetworkInfo>('/api/network')
      .then(setNetwork)
      .catch(() => {});
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      await apiJson<ObsStatus>('/api/obs/connect', {
        method: 'POST',
        body: JSON.stringify({
          host: host.trim() || '127.0.0.1',
          port: Number(port) || 4455,
          password,
          autoConnect,
        }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Connection error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await apiJson('/api/obs/disconnect', { method: 'POST' });
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await apiJson('/api/obs/refresh', { method: 'POST' });
    } finally {
      setBusy(false);
    }
  };

  const switchScene = async (sceneName: string) => {
    setActionError(null);
    try {
      await apiJson('/api/obs/scene', {
        method: 'POST',
        body: JSON.stringify({ sceneName }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to switch scene');
    }
  };

  const toggleSource = async (sceneItemId: number, currentEnabled: boolean) => {
    if (!obsStatus?.currentScene) return;
    setActionError(null);
    try {
      await apiJson('/api/obs/source-visibility', {
        method: 'POST',
        body: JSON.stringify({
          sceneName: obsStatus.currentScene,
          sceneItemId,
          enabled: !currentEnabled,
        }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to toggle source');
    }
  };

  const toggleAudioMute = async (inputName: string, currentMuted: boolean) => {
    setActionError(null);
    try {
      await apiJson('/api/obs/audio-mute', {
        method: 'POST',
        body: JSON.stringify({ inputName, muted: !currentMuted }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to mute/unmute');
    }
  };

  const setAudioVolume = async (inputName: string, inputVolumeDb: number) => {
    setActionError(null);
    try {
      await apiJson('/api/obs/audio-volume', {
        method: 'POST',
        body: JSON.stringify({ inputName, inputVolumeDb }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to adjust audio volume');
    }
  };

  const setAudioSyncOffset = async (inputName: string, offsetMs: number, savePreset = false) => {
    setActionError(null);
    try {
      await apiJson('/api/obs/audio-sync', {
        method: 'POST',
        body: JSON.stringify({ inputName, offsetMs, savePreset }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to set audio sync offset');
    }
  };

  const confirmStreamAction = async () => {
    if (!streamConfirm) return;
    const action = streamConfirm;
    setStreamConfirm(null);
    setActionError(null);
    try {
      await apiJson('/api/obs/stream', {
        method: 'POST',
        body: JSON.stringify({ action, confirmed: true }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Stream control failed');
    }
  };

  const toggleRecord = async () => {
    setActionError(null);
    try {
      await apiJson('/api/obs/record', {
        method: 'POST',
        body: JSON.stringify({ action: obsStatus?.recording ? 'stop' : 'start' }),
      });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Recording control failed');
    }
  };

  const baseLocal = network?.localBaseUrl || 'http://127.0.0.1:3000';
  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(url);
    setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="p-5 space-y-5 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-studio pb-3.5">
        <h1 className="text-base font-semibold text-studio-ink">OBS Control</h1>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded text-xs font-medium bg-studio-panel border border-studio text-studio-ink">
            {obsStatus?.connected
              ? `Connected • OBS ${obsStatus.obsVersion || ''}`
              : obsStatus?.connecting
                ? 'Connecting...'
                : 'Disconnected'}
          </span>
          {obsStatus?.connected && (
            <button
              onClick={handleRefresh}
              disabled={busy}
              className="btn-surface p-1.5 rounded cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {(obsStatus?.error || actionError) && (
        <div className="bg-red-950/40 border border-red-700/60 p-4 flex items-start gap-3 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-red-300 uppercase tracking-wider mb-1">
              OBS Connection / Control Error
            </div>
            <div>{actionError || obsStatus?.error}</div>
          </div>
        </div>
      )}

      {/* 1-Click Automatic OBS Scene & Source Generator */}
      <div className="studio-rack rounded p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-studio-ink flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-studio-accent" />
              1-Click Automatic OBS Scene Setup (No Manual Sources Needed)
            </div>
            <p className="text-[11px] text-studio-muted mt-0.5">
              Automatically creates scenes and adds all 1920×1080 Browser Sources directly inside OBS over WebSocket — never deletes your existing scenes or Focusrite audio.
            </p>
          </div>
          <a
            href="/api/obs/scene-collection/download"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs shrink-0"
            title="Offline fallback: import via OBS → Scene Collection → Import"
          >
            <Download className="w-3.5 h-3.5" /> Export OBS .json
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-studio-app border border-studio rounded p-3.5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-studio-ink">Simple Master Program (1 Scene)</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/40 text-emerald-300 text-[10px] font-semibold">
                  Recommended
                </span>
              </div>
              <p className="text-[11px] text-studio-muted mt-1 leading-relaxed">
                Creates <strong>01 — NL Master Program</strong> with <code>/program/live</code>. Lowest CPU — switches all 3 phone cameras, slides, split/PiP layouts, lyrics, scripture, graphics &amp; stingers inside one clean OBS scene.
              </p>
            </div>
            <button
              onClick={() => void runObsAutoSetup('master')}
              disabled={!obsStatus?.connected || autoSettingUp}
              className="btn-primary w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded font-semibold cursor-pointer disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {autoSettingUp ? 'Building OBS Scene...' : 'Auto-Create Master Scene in OBS'}
            </button>
          </div>

          <div className="bg-studio-app border border-studio rounded p-3.5 flex flex-col justify-between gap-3">
            <div>
              <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-studio-accent" /> Full Modular Pack (6 Scenes)
              </div>
              <p className="text-[11px] text-studio-muted mt-1 leading-relaxed">
                Creates separate OBS scenes for <strong>Master Program</strong>, <strong>Countdown</strong>, <strong>Worship (Cam+Lyrics)</strong>, <strong>Preaching (Slides+Scripture)</strong>, <strong>Graphics/Video</strong>, and <strong>Sanctuary TV</strong> with every source layered automatically.
              </p>
            </div>
            <button
              onClick={() => void runObsAutoSetup('full')}
              disabled={!obsStatus?.connected || autoSettingUp}
              className="btn-surface w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded font-semibold cursor-pointer disabled:opacity-40"
            >
              <Layers className="w-3.5 h-3.5" />
              {autoSettingUp ? 'Building 6 OBS Scenes...' : 'Auto-Create All 6 Scenes in OBS'}
            </button>
          </div>
        </div>

        {setupFeedback && (
          <div className="bg-emerald-950/30 border border-emerald-700/40 rounded p-3 text-[11px] text-emerald-200 space-y-1">
            <div className="font-semibold text-emerald-300">
              ✓ OBS Scenes Ready! Switched OBS to “{setupFeedback.activeScene}”.
            </div>
            <div>
              Scenes created: {setupFeedback.createdScenes.length} ({setupFeedback.createdScenes.join(', ') || 'already existed'}) • Browser Sources created: {setupFeedback.createdSources.length} • Reused/synced: {setupFeedback.reusedSources.length}
            </div>
            <div className="text-emerald-200/80">
              Only 1 thing left in OBS: make sure your <strong>Focusrite Audio Input Capture</strong> is added in OBS Audio Mixer (Global Audio Devices → Settings → Audio → Mic/Auxiliary Audio).
            </div>
          </div>
        )}
      </div>

      {/* Live OBS Performance & Slow-Motion Video Fixer */}
      {obsStatus?.connected && perf && (
        <div className="studio-rack rounded p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-studio-accent" />
              <span className="font-semibold text-studio-ink">OBS Performance &amp; Smooth Video Optimizer</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() =>
                  runObsOptimize({
                    enableHwDecode: true,
                    optimizeBrowserSources: true,
                    disableStudioMode: true,
                    set30Fps: perf.targetFps > 30,
                  })
                }
                disabled={optimizing}
                className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                {optimizing ? 'Optimizing OBS...' : '1-Click Optimize OBS (Fix Slow-Motion & High CPU)'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="bg-studio-app border border-studio rounded p-2.5">
              <div className="text-[10px] text-studio-muted uppercase">OBS CPU</div>
              <div className={`text-sm font-mono font-bold mt-0.5 ${perf.cpuUsage > 35 ? 'text-red-400' : 'text-emerald-400'}`}>
                {perf.cpuUsage}%
              </div>
            </div>
            <div className="bg-studio-app border border-studio rounded p-2.5">
              <div className="text-[10px] text-studio-muted uppercase">Live / Target FPS</div>
              <div className={`text-sm font-mono font-bold mt-0.5 ${perf.activeFps < perf.targetFps - 3 ? 'text-amber-400' : 'text-studio-ink'}`}>
                {perf.activeFps} / {perf.targetFps}
              </div>
            </div>
            <div className="bg-studio-app border border-studio rounded p-2.5">
              <div className="text-[10px] text-studio-muted uppercase">Studio Mode</div>
              <div className={`text-sm font-semibold mt-0.5 ${perf.studioModeEnabled ? 'text-amber-400' : 'text-emerald-400'}`}>
                {perf.studioModeEnabled ? 'ON (2× GPU)' : 'OFF (Fast)'}
              </div>
            </div>
            <div className="bg-studio-app border border-studio rounded p-2.5">
              <div className="text-[10px] text-studio-muted uppercase">Videos No HW Decode</div>
              <div className={`text-sm font-mono font-bold mt-0.5 ${perf.mediaSourcesWithoutHwDecode.length > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {perf.mediaSourcesWithoutHwDecode.length}
              </div>
            </div>
            <div className="bg-studio-app border border-studio rounded p-2.5">
              <div className="text-[10px] text-studio-muted uppercase">Always-On Browsers</div>
              <div className={`text-sm font-mono font-bold mt-0.5 ${perf.browserSourcesAlwaysRunning.length > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {perf.browserSourcesAlwaysRunning.length}
              </div>
            </div>
          </div>

          {optFeedback && (
            <div className="bg-studio-app border border-studio rounded p-3 space-y-1 text-[11px]">
              {optFeedback.applied.map((a, i) => (
                <div key={i} className="text-emerald-400">✓ {a}</div>
              ))}
              {optFeedback.skipped.map((s, i) => (
                <div key={i} className="text-amber-300">• {s}</div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Connection Form */}
        <div className="lg:col-span-4 space-y-5">
          <form onSubmit={handleConnect} className="bg-[#12161e] border border-zinc-800 p-4 space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white border-b border-zinc-800 pb-2">
              WebSocket Connection Settings
            </h2>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                OBS Host (Laptop 1)
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                placeholder="127.0.0.1"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                WebSocket Port
              </label>
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                placeholder="4455"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                Server Password (if authentication enabled)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                placeholder="Leave blank if auth disabled"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={autoConnect}
                onChange={(e) => setAutoConnect(e.target.checked)}
                className="accent-emerald-500"
              />
              Auto-connect on server startup
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="btn-primary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded text-xs cursor-pointer disabled:opacity-50"
              >
                <Plug className="w-4 h-4" />
                {obsStatus?.connected ? 'Reconnect' : 'Connect OBS'}
              </button>
              {obsStatus?.connected && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold uppercase cursor-pointer"
                >
                  <Unplug className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="text-[11px] text-zinc-400 bg-[#0b0e13] border border-zinc-800 p-3 space-y-1">
              <div className="font-semibold text-zinc-200">OBS Setup on Laptop 1:</div>
              <div>1. Open OBS Studio on Laptop 1 ({network?.obsInstalled ? 'Detected installed' : 'Install OBS v28+'}).</div>
              <div>2. Go to <span className="text-zinc-200">Tools → WebSocket Server Settings</span>.</div>
              <div>3. Check <span className="text-zinc-200">Enable WebSocket server</span> (Port 4455).</div>
              <div>4. Copy the Server Password here and click Connect.</div>
            </div>
          </form>

          {/* Stream & Record Controls */}
          <div className="bg-[#12161e] border border-zinc-800 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white border-b border-zinc-800 pb-2">
              Broadcast Output Safety Controls
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={!obsStatus?.connected}
                onClick={() => setStreamConfirm(obsStatus?.streaming ? 'stop' : 'start')}
                className={`p-3.5 border text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  obsStatus?.streaming
                    ? 'bg-red-600/20 border-red-500 text-red-200 hover:bg-red-600/30'
                    : 'bg-[#171c26] border-zinc-700 text-white hover:border-emerald-500'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Radio className={`w-4 h-4 ${obsStatus?.streaming ? 'text-red-400 animate-pulse' : 'text-zinc-400'}`} />
                  <span className="text-[10px] font-bold uppercase">
                    {obsStatus?.streaming ? 'ON AIR' : 'OFF AIR'}
                  </span>
                </div>
                <div className="text-xs font-bold uppercase">
                  {obsStatus?.streaming ? 'Stop Stream' : 'Start Stream'}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {obsStatus?.streamTimecode || '00:00:00'}
                </div>
              </button>

              <button
                disabled={!obsStatus?.connected}
                onClick={toggleRecord}
                className={`p-3.5 border text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  obsStatus?.recording
                    ? 'bg-amber-600/20 border-amber-500 text-amber-200'
                    : 'bg-[#171c26] border-zinc-700 text-white hover:border-zinc-500'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Disc className={`w-4 h-4 ${obsStatus?.recording ? 'text-amber-400 animate-spin' : 'text-zinc-400'}`} />
                  <span className="text-[10px] font-bold uppercase">
                    {obsStatus?.recording ? 'REC' : 'IDLE'}
                  </span>
                </div>
                <div className="text-xs font-bold uppercase">
                  {obsStatus?.recording ? 'Stop Record' : 'Start Record'}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {obsStatus?.recordTimecode || '00:00:00'}
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right 8 Cols: Live Scenes, Sources, Audio, and Browser Sources Reference */}
        <div className="lg:col-span-8 space-y-5">
          {obsStatus?.connected ? (
            <>
              {/* Scene Switcher */}
              <div className="bg-[#12161e] border border-zinc-800 p-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                  Program Scenes ({obsStatus.scenes.length})
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {obsStatus.scenes.map((scene) => {
                    const active = scene === obsStatus.currentScene;
                    return (
                      <button
                        key={scene}
                        onClick={() => switchScene(scene)}
                        className={`px-3 py-3 text-xs font-semibold border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-red-600/25 border-red-500 text-white'
                            : 'bg-[#171c26] border-zinc-800 text-zinc-200 hover:border-emerald-500/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="truncate">{scene}</span>
                          {active && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 bg-red-600 text-white ml-1">
                              PGM
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sources & Audio Split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-[#12161e] border border-zinc-800 p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                    Sources in “{obsStatus.currentScene || '—'}”
                  </h2>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {obsStatus.sources.map((src) => (
                      <div
                        key={src.sceneItemId}
                        className="flex items-center justify-between bg-[#0b0e13] border border-zinc-800 px-3 py-2"
                      >
                        <span className="text-xs text-zinc-200 truncate">{src.sourceName}</span>
                        <button
                          onClick={() => toggleSource(src.sceneItemId, src.sceneItemEnabled)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold uppercase cursor-pointer ${
                            src.sceneItemEnabled
                              ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-600/40'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {src.sceneItemEnabled ? (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hidden
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                    {obsStatus.sources.length === 0 && (
                      <div className="text-xs text-zinc-500">No sources found in current scene.</div>
                    )}
                  </div>
                </div>

                <div className="bg-[#12161e] border border-zinc-800 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                      OBS Audio Mixer &amp; Camera Sync Offset
                    </h2>
                    <span className="text-[10px] text-zinc-400">
                      Phone cam lag? Add +ms on Focusrite
                    </span>
                  </div>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {obsStatus.audioInputs.map((audio) => {
                      const dbVal = Number.isFinite(audio.inputVolumeDb)
                        ? Math.max(-60, Math.min(0, audio.inputVolumeDb))
                        : -12;
                      const syncMs = Number(audio.inputSyncOffsetMs ?? 0);
                      const savedMs = settings?.obsAudioSyncOffsets?.[audio.inputName];
                      const isMicOrFocusrite = /focusrite|scarlett|mic|aux|line|audio/i.test(audio.inputName);
                      return (
                        <div
                          key={audio.inputName}
                          className="bg-[#0b0e13] border border-zinc-800 px-3 py-2.5 space-y-2 rounded"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-zinc-100 truncate">
                                  {audio.inputName}
                                </span>
                                {isMicOrFocusrite && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-300 text-[9px] font-semibold">
                                    SYNC
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-[#cfaf78]">
                                {Number.isFinite(audio.inputVolumeDb)
                                  ? `${audio.inputVolumeDb.toFixed(1)} dB`
                                  : '—'}{' '}
                                • Sync Offset: <strong>{syncMs >= 0 ? `+${syncMs}` : syncMs} ms</strong>
                              </div>
                            </div>
                            <button
                              onClick={() => toggleAudioMute(audio.inputName, audio.inputMuted)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold uppercase cursor-pointer ${
                                audio.inputMuted
                                  ? 'bg-red-950/70 text-red-300 border border-red-700/50'
                                  : 'bg-emerald-950/70 text-emerald-300 border border-emerald-600/40'
                              }`}
                            >
                              {audio.inputMuted ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" /> Muted
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" /> Live
                                </>
                              )}
                            </button>
                          </div>
                          <input
                            type="range"
                            min={-60}
                            max={0}
                            step={0.5}
                            value={dbVal}
                            onChange={(e) => setAudioVolume(audio.inputName, Number(e.target.value))}
                            className="w-full accent-[#cfaf78] cursor-pointer"
                            aria-label={`${audio.inputName} volume fader`}
                          />
                          {/* Camera <-> Focusrite Sync Offset Controls (exact OBS Advanced Audio Sync Offset) */}
                          <div className="pt-1.5 border-t border-zinc-800/80 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                              <div className="flex flex-wrap items-center gap-1">
                                {[0, 150, 250, 350, 450].map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => void setAudioSyncOffset(audio.inputName, preset)}
                                    className={`px-1.5 py-0.5 rounded font-mono cursor-pointer ${
                                      syncMs === preset ? 'btn-primary font-semibold' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                                    }`}
                                  >
                                    {preset === 0 ? '0ms' : `+${preset}ms`}
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void setAudioSyncOffset(audio.inputName, syncMs - 25)}
                                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono cursor-pointer"
                                  title="Decrease sync delay by 25ms"
                                >
                                  -25
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void setAudioSyncOffset(audio.inputName, syncMs + 25)}
                                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono cursor-pointer"
                                  title="Increase sync delay by 25ms"
                                >
                                  +25
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                              <button
                                type="button"
                                onClick={() => void setAudioSyncOffset(audio.inputName, syncMs, true)}
                                className="text-studio-accent hover:underline cursor-pointer"
                              >
                                Save {syncMs}ms as Default
                              </button>
                              {savedMs !== undefined && savedMs !== syncMs && (
                                <button
                                  type="button"
                                  onClick={() => void setAudioSyncOffset(audio.inputName, savedMs)}
                                  className="text-emerald-300 hover:underline cursor-pointer"
                                >
                                  Apply Saved ({savedMs}ms)
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {obsStatus.audioInputs.length === 0 && (
                      <div className="text-xs text-zinc-500">No audio sources reported by OBS.</div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-[#12161e] border border-zinc-800 p-6">
              <h2 className="text-sm font-bold text-white mb-2">
                Waiting for Real OBS Studio Connection
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                OBS Studio is currently disconnected. You can already add the Browser Sources below inside OBS on Laptop 1 — they will automatically render live lyrics, Canva PDF slides, KJV scripture, countdowns, and graphics over Socket.IO even without OBS WebSocket connected.
              </p>
            </div>
          )}

          {/* Browser Source Setup Sheet */}
          <div className="bg-[#12161e] border border-zinc-800 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-1">
              Recommended OBS Browser Sources (1920 × 1080)
            </h2>
            <p className="text-[11px] text-zinc-400 mb-3">
              Add each URL as a Browser Source in OBS Studio on Laptop 1. Check “Refresh browser when scene becomes active” = OFF so state stays instant and persistent.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {[
                { name: 'NL — Master Program (All-in-One Cam + Slides + Overlays)', path: '/program/live' },
                { name: 'NL — Livestream Lyrics (2-Line Transparent)', path: '/lyrics/live' },
                { name: 'NL — Preaching Presentation (PPTX / PDF)', path: '/presentation/live' },
                { name: 'NL — Scripture Overlay (KJV + Bisaya)', path: '/scripture/live' },
                { name: 'NL — Pre-Service Countdown', path: '/countdown/live' },
                { name: 'NL — Graphics & Motion Stingers', path: '/graphics/live' },
                { name: 'NL — Stage & Sanctuary TV', path: '/stage/live' },
                { name: 'NL — Video Loop', path: '/video/live' },
              ].map((src) => {
                const full = `${baseLocal}${src.path}`;
                return (
                  <div
                    key={src.path}
                    className="flex items-center justify-between gap-2 bg-[#0b0e13] border border-zinc-800 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate">{src.name}</div>
                      <div className="text-[11px] font-mono text-emerald-400 truncate">{full}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => copyUrl(full)}
                        className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                        title="Copy URL"
                      >
                        {copied === full ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={src.path}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                        title="Preview Live Renderer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={streamConfirm !== null}
        title={streamConfirm === 'stop' ? 'Confirm Stop Livestream' : 'Confirm Start Livestream'}
        description={
          streamConfirm === 'stop'
            ? 'You are about to STOP the live OBS broadcast. Viewers will be disconnected immediately. Are you sure the service has concluded?'
            : 'You are about to START streaming live from OBS Studio. Confirm audio, scenes, and camera feeds are ready.'
        }
        confirmLabel={streamConfirm === 'stop' ? 'Yes, Stop Stream' : 'Yes, Go Live'}
        danger={streamConfirm === 'stop'}
        onConfirm={confirmStreamAction}
        onCancel={() => setStreamConfirm(null)}
      />
    </div>
  );
};
