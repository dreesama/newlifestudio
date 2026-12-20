import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Network,
  Palette,
  QrCode,
  RefreshCw,
  Save,
  Shield,
  Smartphone,
  Terminal,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  AppSettings,
  LogEntry,
  NetworkInfo,
  PeerSyncStatus,
  UiThemePreset,
} from '../../shared/types';
import { apiJson, apiUpload, formatBytes } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { applyStudioTheme, STUDIO_THEMES } from '../lib/theme';

interface SettingsPageProps {
  settings: AppSettings | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ settings }) => {
  const [draft, setDraft] = useState<AppSettings | null>(settings);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [backupInfo, setBackupInfo] = useState<{ dbPath: string; sizeBytes: number; modifiedAt: string | null } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [restoreFeedback, setRestoreFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [remoteQrSvg, setRemoteQrSvg] = useState<string>('');
  const [apkInfo, setApkInfo] = useState<{ available: boolean; sizeBytes: number; updatedAt: string | null } | null>(null);
  const [syncStatus, setSyncStatus] = useState<PeerSyncStatus | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const packInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportServicePack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = await apiJson<{
        importedSongs: number;
        importedGraphics: number;
        importedScriptures: number;
        importedServices: number;
      }>('/api/service-pack/import', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      setRestoreFeedback({
        ok: true,
        text: `Service Pack imported cleanly: +${res.importedSongs} songs, +${res.importedGraphics} graphics, +${res.importedScriptures} scriptures, +${res.importedServices} services.`,
      });
    } catch (err: unknown) {
      setRestoreFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Service Pack import failed.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const loadInfo = async () => {
    try {
      const [net, bkp, logRows, apk, peerSt] = await Promise.all([
        apiJson<NetworkInfo>('/api/network'),
        apiJson<{ dbPath: string; sizeBytes: number; modifiedAt: string | null }>('/api/backup/info'),
        apiJson<LogEntry[]>('/api/logs?limit=50'),
        apiJson<{ available: boolean; sizeBytes: number; updatedAt: string | null }>('/api/apk/status').catch(() => ({
          available: false,
          sizeBytes: 0,
          updatedAt: null,
        })),
        apiJson<PeerSyncStatus>('/api/sync/status').catch(() => null),
      ]);
      setNetwork(net);
      setBackupInfo(bkp);
      setLogs(logRows);
      setApkInfo(apk);
      if (peerSt) setSyncStatus(peerSt);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    if (settings) setDraft(structuredClone(settings));
  }, [settings]);

  useEffect(() => {
    void loadInfo();
  }, []);

  useLibrarySync(['all'], () => {
    apiJson<PeerSyncStatus>('/api/sync/status').then(setSyncStatus).catch(() => {});
  });

  const handleSyncNow = async () => {
    const peerUrl = draft?.peerSync?.peerUrl?.trim() || '';
    if (!peerUrl) {
      setSyncMsg({ ok: false, text: 'Enter the other laptop LAN address (e.g. http://192.168.1.50:3000) first.' });
      return;
    }
    setSyncBusy(true);
    setSyncMsg(null);
    try {
      // Save peer URL first so auto-sync settings persist
      if (draft) {
        await apiJson('/api/settings', {
          method: 'PUT',
          body: JSON.stringify({ peerSync: draft.peerSync }),
        });
      }
      const res = await apiJson<{ ok: boolean; message: string }>('/api/sync/now', {
        method: 'POST',
        body: JSON.stringify({ peerUrl }),
      });
      setSyncMsg({ ok: Boolean(res.ok), text: res.message });
      await loadInfo();
    } catch (err: unknown) {
      setSyncMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Sync failed. Check Wi-Fi and Windows Firewall.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  useEffect(() => {
    const remoteUrl = `${network?.lanBaseUrl || `http://127.0.0.1:${network?.port || 3000}`}/remote`;
    QRCode.toString(remoteUrl, {
      type: 'svg',
      margin: 1,
      width: 152,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((svg) => setRemoteQrSvg(svg))
      .catch(() => {});
  }, [network?.lanBaseUrl, network?.port]);

  const handleSave = async (override?: AppSettings) => {
    const payload = override || draft;
    if (!payload) return;
    await apiJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setSavedNotice(true);
    await loadInfo();
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const selectTheme = async (uiTheme: UiThemePreset, customAccentColor = '') => {
    if (!draft) return;
    applyStudioTheme(uiTheme, customAccentColor);
    const next = { ...draft, uiTheme, customAccentColor };
    setDraft(next);
    await handleSave(next);
  };

  const handleRestoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiUpload<{ staged: boolean; message: string }>('/api/backup/restore', fd);
      setRestoreFeedback({ ok: true, text: res.message });
    } catch (err: unknown) {
      setRestoreFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Restore failed',
      });
    } finally {
      e.target.value = '';
    }
  };

  const port = network?.port || 3000;
  const httpsPort = network?.httpsPort || 3443;
  const baseLocal = network?.localBaseUrl || `http://127.0.0.1:${port}`;
  const firewallCmd = `New-NetFirewallRule -DisplayName "New Life Broadcast Studio (LAN)" -Direction Inbound -Protocol TCP -LocalPort ${port},${httpsPort} -Profile Private -Action Allow`;

  const copy = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const obsSources = [
    { label: 'Master Program Output (Camera + Slides + Overlays)', path: '/program/live' },
    { label: 'Livestream Lyrics', path: '/lyrics/live' },
    { label: 'Presentation Slides', path: '/presentation/live' },
    { label: 'Graphics & Stingers', path: '/graphics/live' },
    { label: 'Scripture (KJV / NKJV / Bisaya)', path: '/scripture/live' },
    { label: 'Countdown Timer', path: '/countdown/live' },
    { label: 'Video Loop Player', path: '/video/live' },
    { label: 'Phone Camera Switched Output', path: '/camera/live' },
    { label: 'Sanctuary Lyrics', path: '/lyrics/sanctuary' },
    { label: 'Stage Confidence Display', path: '/stage/live' },
    { label: 'Configurable Multiviewer (4/6/9/12-Up + Cameras)', path: '/multiview' },
    { label: 'Mobile Remote App (Phone Wi-Fi Controller)', path: '/remote' },
    { label: 'Touch Stream Deck (Tablet LAN)', path: '/deck' },
  ];

  return (
    <div className="p-5 space-y-5 max-w-[1360px] mx-auto">
      <div className="flex items-center justify-between border-b border-studio pb-3.5">
        <h1 className="text-base font-semibold text-studio-ink">Settings</h1>
        <button
          onClick={() => handleSave()}
          disabled={!draft}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded text-xs cursor-pointer"
        >
          {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {savedNotice ? 'Saved' : 'Save Settings'}
        </button>
      </div>

      {/* Dynamic Studio Color Theme Picker */}
      {draft && (
        <div className="studio-rack rounded p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold text-studio-ink flex items-center gap-2">
                <Palette className="w-4 h-4 text-studio-accent" /> Studio Color Theme
              </h2>
              <p className="text-xs text-studio-muted mt-0.5">
                Updates all menus, panels, and buttons consistently across the console.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-studio-muted">Custom Accent:</span>
              <input
                type="color"
                value={draft.customAccentColor || STUDIO_THEMES[draft.uiTheme]?.accent || '#E4E4E8'}
                onChange={(e) => selectTheme(draft.uiTheme, e.target.value)}
                className="w-8 h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
              {draft.customAccentColor && (
                <button
                  onClick={() => selectTheme(draft.uiTheme, '')}
                  className="btn-surface px-2.5 py-1 rounded text-xs cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {Object.values(STUDIO_THEMES).map((theme) => {
              const active = draft.uiTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => selectTheme(theme.id, '')}
                  className={`p-3 rounded text-left border transition-colors cursor-pointer ${
                    active ? 'bg-studio-surface' : 'bg-studio-app border-studio hover:border-white/25'
                  }`}
                  style={active ? { borderColor: 'var(--studio-accent)' } : undefined}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="w-5 h-5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.bg }}
                    />
                    <span
                      className="w-5 h-5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.accent }}
                    />
                  </div>
                  <div className="text-xs font-semibold text-studio-ink">{theme.name}</div>
                  <div className="text-[11px] text-studio-muted mt-0.5 leading-snug">
                    {theme.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Network + OBS Browser Sources */}
        <div className="lg:col-span-6 space-y-5">
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-studio-ink flex items-center gap-2">
              <Network className="w-4 h-4 text-studio-accent" /> Local Network (Laptop 2 Access)
            </h2>
            <div className="bg-studio-app border border-studio rounded p-3 space-y-1">
              <div className="text-[11px] text-studio-muted">Open on Laptop 2 (same LAN):</div>
              <div className="font-mono text-sm font-semibold text-studio-ink">
                {network?.lanBaseUrl || `http://<Laptop-1-IP>:${port}`}
              </div>
            </div>
            {draft && (
              <label className="block">
                <span className="text-[11px] text-studio-muted">Manual LAN IP Override (optional)</span>
                <input
                  value={draft.manualLanIp}
                  onChange={(e) => setDraft({ ...draft, manualLanIp: e.target.value })}
                  placeholder={network?.preferredLanIp || 'Auto-detected'}
                  className="studio-input mt-1 w-full px-3 py-2 rounded font-mono"
                />
              </label>
            )}
          </div>

          <div className="studio-rack rounded p-4 space-y-2.5 text-xs">
            <h2 className="font-semibold text-studio-ink">OBS Browser Source URLs (1920×1080)</h2>
            <div className="space-y-1.5">
              {obsSources.map((src) => {
                const full = `${baseLocal}${src.path}`;
                return (
                  <div
                    key={src.path}
                    className="flex items-center justify-between gap-2 bg-studio-app border border-studio rounded px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-studio-ink">{src.label}</div>
                      <div className="font-mono text-[11px] text-studio-muted truncate">{full}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => copy(full, full)}
                        className="btn-surface p-1.5 rounded cursor-pointer"
                      >
                        {copiedKey === full ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a href={src.path} target="_blank" rel="noreferrer" className="btn-surface p-1.5 rounded">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Firewall, Backup & Restore, Activity Logs */}
        <div className="lg:col-span-6 space-y-5">
          {/* Mobile Remote & Android APK Card */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-studio-ink flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-studio-accent" /> Mobile Remote &amp; Android APK
            </h2>
            <p className="text-[11px] text-studio-muted leading-relaxed">
              Media volunteers can control Live Layouts, Phone Cameras, Lyrics, Presentation Slides,
              Countdown, and OBS from their phone on church Wi-Fi.
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-4 bg-studio-app border border-studio rounded p-3">
              <div className="bg-white p-2 rounded shrink-0">
                {remoteQrSvg ? (
                  <div
                    className="w-[132px] h-[132px] [&>svg]:w-full [&>svg]:h-full"
                    dangerouslySetInnerHTML={{ __html: remoteQrSvg }}
                  />
                ) : (
                  <div className="w-[132px] h-[132px] flex items-center justify-center text-zinc-500">
                    <QrCode className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-2.5 min-w-0">
                <div>
                  <div className="text-[11px] text-studio-muted">Scan QR or open on phone (same Wi-Fi):</div>
                  <div className="font-mono text-xs font-semibold text-studio-ink break-all mt-0.5">
                    {`${network?.lanBaseUrl || `http://<Laptop-1-IP>:${port}`}/remote`}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {apkInfo?.available ? (
                    <a
                      href="/download/new-life-remote.apk"
                      download="new-life-remote.apk"
                      className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Android APK ({formatBytes(apkInfo.sizeBytes)})
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-studio-surface border border-studio text-[11px] text-studio-muted">
                      Android APK source ready in mobile-android/
                    </span>
                  )}
                  <a
                    href="/remote"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-surface inline-flex items-center gap-1.5 px-3 py-2 rounded"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Remote UI
                  </a>
                </div>
                <div className="text-[10px] text-studio-muted">
                  Tip: iPhone &amp; Android browsers can also tap &ldquo;Add to Home Screen&rdquo; to install as an app instantly.
                </div>
              </div>
            </div>
          </div>

          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-studio-ink flex items-center gap-2">
              <Shield className="w-4 h-4 text-studio-accent" /> Windows Firewall (Private LAN Only)
            </h2>
            <div className="bg-studio-app border border-studio rounded p-3 font-mono text-[11px] text-studio-muted break-all">
              {firewallCmd}
            </div>
            <button
              onClick={() => copy('fw', firewallCmd)}
              className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer"
            >
              {copiedKey === 'fw' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy PowerShell Rule
            </button>
          </div>

          {/* Two-Laptop Real-Time & Peer Database Sync */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-studio-ink flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-studio-accent" /> Two-Laptop Database Sync (Lyrics &amp; Library)
              </h2>
              <span className="px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-700/50 text-[10px] font-semibold text-emerald-300">
                Live Sync ON
              </span>
            </div>
            <p className="text-[11px] text-studio-muted leading-relaxed">
              <strong className="text-studio-ink">Shared Host Mode (Best for service):</strong> Open{' '}
              <span className="font-mono text-studio-ink">
                {network?.lanBaseUrl || `http://<Laptop-1-IP>:${port}`}
              </span>{' '}
              on Laptop 2. Any song, lyric edit, slide, scripture, or rundown changed on either laptop
              syncs instantly across both screens.
            </p>
            <div className="bg-studio-app border border-studio rounded p-3 space-y-2.5">
              <div className="text-[11px] font-semibold text-studio-ink">
                Dual-Server Sync (Optional — if Laptop 2 runs its own separate server)
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={draft?.peerSync?.peerUrl || ''}
                  onChange={(e) =>
                    draft &&
                    setDraft({
                      ...draft,
                      peerSync: {
                        peerUrl: e.target.value,
                        autoSync: Boolean(draft.peerSync?.autoSync),
                        intervalSec: Number(draft.peerSync?.intervalSec || 10),
                      },
                    })
                  }
                  placeholder="Other laptop URL, e.g. http://192.168.1.50:3000"
                  className="studio-input flex-1 px-2.5 py-2 rounded font-mono text-xs"
                />
                <button
                  onClick={handleSyncNow}
                  disabled={syncBusy}
                  className="btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded font-semibold cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                  {syncBusy ? 'Syncing...' : 'Sync Both Laptops Now'}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-[11px] text-studio-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft?.peerSync?.autoSync)}
                    onChange={async (e) => {
                      if (!draft) return;
                      const nextPeerSync = {
                        peerUrl: draft.peerSync?.peerUrl || '',
                        autoSync: e.target.checked,
                        intervalSec: Number(draft.peerSync?.intervalSec || 10),
                      };
                      const nextDraft = { ...draft, peerSync: nextPeerSync };
                      setDraft(nextDraft);
                      await handleSave(nextDraft);
                    }}
                  />
                  Auto-sync songs, lyrics, graphics &amp; rundowns every{' '}
                  {draft?.peerSync?.intervalSec || 10}s + on every save
                </label>
                {syncStatus?.lastSyncAt && (
                  <span
                    className={`text-[10px] font-mono ${
                      syncStatus.lastSyncOk ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    Last sync: {new Date(syncStatus.lastSyncAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
              {syncMsg && (
                <div
                  className={`p-2.5 rounded border text-[11px] ${
                    syncMsg.ok
                      ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-200'
                      : 'bg-red-950/40 border-red-700/60 text-red-200'
                  }`}
                >
                  {syncMsg.text}
                </div>
              )}
            </div>
          </div>

          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-studio-ink flex items-center gap-2">
              <Database className="w-4 h-4 text-studio-accent" /> Database Backup &amp; Restore
            </h2>
            {backupInfo && (
              <div className="text-[11px] font-mono text-studio-muted">
                {formatBytes(backupInfo.sizeBytes)} • {backupInfo.dbPath}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/backup/download"
                className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded"
              >
                <Download className="w-3.5 h-3.5" /> Download Backup
              </a>
              <button
                onClick={() => restoreInputRef.current?.click()}
                className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Validate &amp; Stage Restore
              </button>
              <a
                href="/api/service-pack/export"
                className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded"
              >
                <Download className="w-3.5 h-3.5" /> Export Service Pack
              </a>
              <button
                onClick={() => packInputRef.current?.click()}
                className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import Service Pack
              </button>
              <input
                ref={packInputRef}
                type="file"
                accept=".json,.nlpack.json"
                className="hidden"
                onChange={handleImportServicePack}
              />
              <input
                ref={restoreInputRef}
                type="file"
                accept=".sqlite,.db"
                className="hidden"
                onChange={handleRestoreUpload}
              />
            </div>
            {restoreFeedback && (
              <div
                className={`p-3 rounded border text-xs ${
                  restoreFeedback.ok
                    ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-200'
                    : 'bg-red-950/40 border-red-700/60 text-red-200'
                }`}
              >
                {restoreFeedback.text}
              </div>
            )}
          </div>

          <div className="studio-rack rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-studio text-xs font-semibold text-studio-ink flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-studio-muted" /> System Logs ({logs.length})
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-white/5 font-mono text-[11px]">
              {logs.map((entry) => (
                <div key={entry.id} className="px-3.5 py-1.5 flex items-start gap-2">
                  <span className="text-studio-muted shrink-0">{entry.createdAt.slice(11, 19)}</span>
                  <span className="text-studio-accent shrink-0">[{entry.module}]</span>
                  <span className="text-studio-ink flex-1">{entry.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
