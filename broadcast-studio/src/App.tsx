import React, { Suspense, lazy, memo, useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Clapperboard,
  Clock,
  Command,
  EyeOff,
  FileText,
  Film,
  Grid2x2,
  LayoutDashboard,
  Layers,
  ListOrdered,
  Lock,
  MonitorOff,
  Music,
  Radio,
  RotateCcw,
  Settings,
  Sliders,
  Smartphone,
  Tv,
  MonitorPlay,
  Unlock,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useBroadcastConnection } from './lib/socket';
import { formatClock } from './lib/api';
import { applyStudioTheme } from './lib/theme';
import { ModuleErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/ToastContext';
import { DockLayoutProvider, useDockLayout } from './components/ModularDock';

// Route-level & tab-level code splitting (keeps OBS renderers, Mobile Remote & Phone Camera ultra-fast!)
const CountdownLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.CountdownLiveRenderer }))
);
const GraphicsLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.GraphicsLiveRenderer }))
);
const LyricsLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.LyricsLiveRenderer }))
);
const LyricsSanctuaryRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.LyricsSanctuaryRenderer }))
);
const PresentationLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.PresentationLiveRenderer }))
);
const ScriptureLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.ScriptureLiveRenderer }))
);
const VideoLoopLiveRenderer = lazy(() =>
  import('./renderers/LiveRenderers').then((m) => ({ default: m.VideoLoopLiveRenderer }))
);
const StageConfidenceRenderer = lazy(() =>
  import('./renderers/StageConfidenceRenderer').then((m) => ({ default: m.StageConfidenceRenderer }))
);
const MultiviewRenderer = lazy(() =>
  import('./renderers/MultiviewRenderer').then((m) => ({ default: m.MultiviewRenderer }))
);
const StreamDeckRenderer = lazy(() =>
  import('./renderers/StreamDeckRenderer').then((m) => ({ default: m.StreamDeckRenderer }))
);
const CameraLiveRenderer = lazy(() =>
  import('./renderers/CameraLiveRenderer').then((m) => ({ default: m.CameraLiveRenderer }))
);
const ProgramLiveRenderer = lazy(() =>
  import('./renderers/ProgramLiveRenderer').then((m) => ({ default: m.ProgramLiveRenderer }))
);
const MobileRemoteRenderer = lazy(() =>
  import('./renderers/MobileRemoteRenderer').then((m) => ({ default: m.MobileRemoteRenderer }))
);
const WebCameraRenderer = lazy(() =>
  import('./renderers/WebCameraRenderer').then((m) => ({ default: m.WebCameraRenderer }))
);

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ServicePlannerPage = lazy(() =>
  import('./pages/ServicePlannerPage').then((m) => ({ default: m.ServicePlannerPage }))
);
const LyricsPage = lazy(() =>
  import('./pages/LyricsPage').then((m) => ({ default: m.LyricsPage }))
);
const PresentationsPage = lazy(() =>
  import('./pages/PresentationsPage').then((m) => ({ default: m.PresentationsPage }))
);
const ScripturePage = lazy(() =>
  import('./pages/ScripturePage').then((m) => ({ default: m.ScripturePage }))
);
const GraphicsStudioPage = lazy(() =>
  import('./pages/GraphicsStudioPage').then((m) => ({ default: m.GraphicsStudioPage }))
);
const CountdownPage = lazy(() =>
  import('./pages/CountdownPage').then((m) => ({ default: m.CountdownPage }))
);
const MediaLibraryPage = lazy(() =>
  import('./pages/MediaLibraryPage').then((m) => ({ default: m.MediaLibraryPage }))
);
const CamerasPage = lazy(() =>
  import('./pages/CamerasPage').then((m) => ({ default: m.CamerasPage }))
);
const ReelsStudioPage = lazy(() =>
  import('./pages/ReelsStudioPage').then((m) => ({ default: m.ReelsStudioPage }))
);
const StageDisplayPage = lazy(() =>
  import('./pages/StageDisplayPage').then((m) => ({ default: m.StageDisplayPage }))
);
const ObsControlPage = lazy(() =>
  import('./pages/ObsControlPage').then((m) => ({ default: m.ObsControlPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const MiniStreamDeck = lazy(() =>
  import('./components/MiniStreamDeck').then((m) => ({ default: m.MiniStreamDeck }))
);

/** Isolated clock so ticking never re-renders the entire broadcast workspace! */
const HeaderClock = memo(() => {
  const [text, setText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  useEffect(() => {
    const t = window.setInterval(() => {
      const next = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setText((prev) => (prev === next ? prev : next));
    }, 5000);
    return () => window.clearInterval(t);
  }, []);
  return <span className="font-mono text-studio-muted tabular-nums">{text}</span>;
});
HeaderClock.displayName = 'HeaderClock';

const PageLoader: React.FC = () => (
  <div className="h-full w-full flex items-center justify-center text-xs text-studio-muted">
    Loading...
  </div>
);

const NAV_GROUPS = [
  {
    label: 'Live Show',
    items: [
      { id: 'dashboard', label: 'Control Center', icon: LayoutDashboard },
      { id: 'planner', label: 'Rundown', icon: ListOrdered },
      { id: 'lyrics', label: 'Lyrics', icon: Music },
      { id: 'scripture', label: 'Scripture', icon: BookOpen },
      { id: 'presentations', label: 'Presentations', icon: FileText },
    ],
  },
  {
    label: 'Visuals & TV',
    items: [
      { id: 'stage', label: 'Stage & TV', icon: Tv },
      { id: 'graphics', label: 'Graphics', icon: Layers },
      { id: 'countdown', label: 'Countdown', icon: Clock },
      { id: 'media', label: 'Media & Video', icon: Film },
    ],
  },
  {
    label: 'Production',
    items: [
      { id: 'cameras', label: 'Cameras (3)', icon: Camera },
      { id: 'reels', label: 'Reels Studio', icon: Clapperboard },
      { id: 'obs', label: 'OBS', icon: Sliders },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
] as const;

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => [...g.items]);

const OperatorStudioInner: React.FC = () => {
  const { socketConnected, reconnecting, state, settings, obsStatus, emit } =
    useBroadcastConnection('operator');
  const { pushToast } = useToast();
  const { locked: docksLocked, setLocked: setDocksLocked, resetCounter, resetAllLayouts } = useDockLayout();
  const [activeTab, setActiveTab] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('tab') || '';
    return NAV_ITEMS.some((item) => item.id === param) ? param : 'dashboard';
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('nl_sidebar_width'));
    return saved >= 56 && saved <= 280 ? saved : 192;
  });

  useEffect(() => {
    localStorage.setItem('nl_sidebar_width', String(sidebarWidth));
  }, [sidebarWidth]);

  useEffect(() => {
    if (resetCounter > 0) setSidebarWidth(192);
  }, [resetCounter]);

  const startSidebarResize = (e: React.MouseEvent) => {
    if (docksLocked) return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    const onMove = (ev: MouseEvent) => {
      const next = Math.max(58, Math.min(260, startW + (ev.clientX - startX)));
      setSidebarWidth(next < 96 ? 58 : next);
    };
    const onUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    if (settings) {
      applyStudioTheme(settings.uiTheme || 'charcoal-neutral', settings.customAccentColor);
    }
  }, [settings?.uiTheme, settings?.customAccentColor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleEmergencyBlank = () => {
    if (!state) return;
    const next = !state.emergencyBlank;
    emit('broadcast:emergencyBlank', next);
    pushToast({
      type: next ? 'warn' : 'success',
      message: next ? 'Screen blanked.' : 'Screen restored.',
      undoLabel: next ? 'Restore' : undefined,
      onUndo: next ? () => emit('broadcast:emergencyBlank', false) : undefined,
    });
  };

  const toggleHideGraphics = () => {
    if (!state) return;
    const next = !state.graphicsHidden;
    emit('broadcast:graphicsHidden', next);
    pushToast({
      type: next ? 'warn' : 'info',
      message: next ? 'Overlays hidden.' : 'Overlays restored.',
      undoLabel: next ? 'Restore' : undefined,
      onUndo: next ? () => emit('broadcast:graphicsHidden', false) : undefined,
    });
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-studio-app text-studio-ink overflow-hidden">
      {/* Calm, Uncluttered Top Bar */}
      <header className="h-13 shrink-0 bg-studio-sidebar border-b border-studio px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/brand/new-life-logo.png"
            alt="New Life"
            className="w-7 h-7 rounded-full object-cover shrink-0"
          />
          <span className="text-sm font-semibold tracking-tight text-studio-ink truncate">
            New Life Studio
          </span>
        </div>

        {/* Essential Status Only */}
        <div className="hidden md:flex items-center gap-2.5 text-xs">
          <HeaderClock />
          <span className="text-studio-muted opacity-30">•</span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              socketConnected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {socketConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {socketConnected ? 'Connected' : reconnecting ? 'Reconnecting' : 'Offline'}
          </span>

          <button
            onClick={() => setActiveTab('obs')}
            className="px-2.5 py-1 rounded bg-studio-surface border border-studio text-studio-muted hover:text-studio-ink text-xs cursor-pointer"
          >
            OBS: {obsStatus?.connected ? obsStatus.currentScene || 'Connected' : 'Off'}
          </button>

          {obsStatus?.streaming && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#e53935] text-white font-semibold">
              <Radio className="w-3 h-3 animate-pulse" /> LIVE {obsStatus.streamTimecode}
            </span>
          )}

          {state?.countdown.status === 'running' && (
            <button
              onClick={() => setActiveTab('countdown')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-studio-surface border border-studio font-mono font-semibold text-studio-accent cursor-pointer tabular-nums"
            >
              <Clock className="w-3 h-3" /> {formatClock(state.countdown.remainingSeconds)}
            </button>
          )}
        </div>

        {/* Clean Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded btn-surface text-xs text-studio-muted cursor-pointer"
            title="Quick Jump (Ctrl+K)"
          >
            <Command className="w-3.5 h-3.5" />
            <span>K</span>
          </button>

          {!docksLocked && (
            <button
              onClick={() => {
                resetAllLayouts();
                pushToast({ type: 'info', message: 'Reset all dock positions & sizes.' });
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded btn-surface text-xs text-studio-muted cursor-pointer"
              title="Reset all dock layouts to default"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => {
              const next = !docksLocked;
              setDocksLocked(next);
              pushToast({
                type: 'info',
                message: next ? 'Docks locked (safe for live service).' : 'Docks unlocked — drag headers to move or borders to resize.',
              });
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border cursor-pointer ${
              docksLocked
                ? 'btn-primary border-transparent'
                : 'btn-surface text-studio-muted'
            }`}
            title={docksLocked ? 'Unlock Dock Layout' : 'Lock Dock Layout (like OBS Lock UI)'}
          >
            {docksLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">{docksLocked ? 'Docks Locked' : 'Edit Layout'}</span>
          </button>

          <button
            onClick={toggleHideGraphics}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
              state?.graphicsHidden
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'btn-surface text-studio-ink'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{state?.graphicsHidden ? 'Show Overlays' : 'Hide Overlays'}</span>
          </button>

          <button
            onClick={toggleEmergencyBlank}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
              state?.emergencyBlank
                ? 'bg-[#e53935] border-red-400 text-white'
                : 'bg-red-950/40 hover:bg-red-900/50 border-red-800/60 text-red-200'
            }`}
          >
            <MonitorOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{state?.emergencyBlank ? 'Unblank' : 'Blank'}</span>
          </button>
        </div>
      </header>

      {/* Resizable Sidebar + Full-Height Modular Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside
          style={{ width: `${sidebarWidth}px` }}
          className="shrink-0 bg-studio-sidebar flex flex-col justify-between overflow-y-auto py-3 px-2 select-none"
        >
          <nav className="space-y-3">
            {NAV_GROUPS.map((group) => {
              const compact = sidebarWidth <= 72;
              return (
                <div key={group.label} className="space-y-0.5">
                  {!compact && (
                    <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-studio-muted/70">
                      {group.label}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        title={item.label}
                        className={`w-full flex items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-3'} py-1.5 rounded text-[13px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-studio-surface text-studio-ink font-semibold'
                            : 'text-studio-muted hover:text-studio-ink hover:bg-white/4'
                        }`}
                        style={active ? { boxShadow: 'inset 2px 0 0 var(--studio-accent)' } : undefined}
                      >
                        <Icon
                          className="w-4 h-4 shrink-0"
                          style={{ color: active ? 'var(--studio-accent)' : undefined }}
                        />
                        {!compact && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="pt-3 mt-3 border-t border-studio space-y-0.5">
            {[
              { href: '/program/live', label: 'Program Output', icon: MonitorPlay },
              { href: '/remote', label: 'Mobile Remote', icon: Smartphone },
              { href: '/deck', label: 'Stream Deck', icon: Command },
              { href: '/multiview', label: 'Multiview', icon: Grid2x2 },
              { href: '/stage/live', label: 'Stage Display', icon: Tv },
            ].map((link) => {
              const Icon = link.icon;
              const compact = sidebarWidth <= 72;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  title={link.label}
                  className={`w-full flex items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-3'} py-2 rounded text-xs text-studio-muted hover:text-studio-ink hover:bg-white/4`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {!compact && <span className="truncate">{link.label}</span>}
                </a>
              );
            })}
          </div>
        </aside>

        {/* Draggable Sidebar Resize Divider */}
        <div
          onMouseDown={startSidebarResize}
          className={`w-1.5 shrink-0 border-l border-studio transition-colors ${
            docksLocked ? 'cursor-default' : 'hover:bg-white/15 cursor-col-resize'
          }`}
          title={docksLocked ? 'Unlock Layout to resize sidebar' : 'Drag to resize sidebar (shrinks to icon rail)'}
        />

        <main className="flex-1 min-w-0 overflow-y-auto studio-scroll bg-studio-app">
          {!state ? (
            <div className="h-full flex items-center justify-center text-sm text-studio-muted">
              Connecting...
            </div>
          ) : (
            <ModuleErrorBoundary key={activeTab} moduleName={activeTab}>
              <Suspense fallback={<PageLoader />}>
                {activeTab === 'dashboard' && (
                  <DashboardPage
                    state={state}
                    settings={settings}
                    obsStatus={obsStatus}
                    emit={emit}
                    onNavigate={setActiveTab}
                  />
                )}
                {activeTab === 'planner' && (
                  <ServicePlannerPage state={state} emit={emit} onNavigate={setActiveTab} />
                )}
                {activeTab === 'lyrics' && (
                  <LyricsPage state={state} settings={settings} emit={emit} />
                )}
                {activeTab === 'stage' && (
                  <StageDisplayPage state={state} settings={settings} emit={emit} />
                )}
                {activeTab === 'presentations' && (
                  <PresentationsPage state={state} emit={emit} />
                )}
                {activeTab === 'scripture' && (
                  <ScripturePage state={state} settings={settings} emit={emit} />
                )}
                {activeTab === 'graphics' && (
                  <GraphicsStudioPage state={state} settings={settings} emit={emit} />
                )}
                {activeTab === 'countdown' && (
                  <CountdownPage state={state} emit={emit} />
                )}
                {activeTab === 'media' && <MediaLibraryPage state={state} emit={emit} />}
                {activeTab === 'cameras' && <CamerasPage state={state} emit={emit} />}
                {activeTab === 'reels' && <ReelsStudioPage state={state} obsStatus={obsStatus} />}
                {activeTab === 'obs' && (
                  <ObsControlPage obsStatus={obsStatus} settings={settings} />
                )}
                {activeTab === 'settings' && <SettingsPage settings={settings} />}
              </Suspense>
            </ModuleErrorBoundary>
          )}
        </main>
      </div>

      {state && (
        <Suspense fallback={null}>
          <MiniStreamDeck state={state} settings={settings} obsStatus={obsStatus} emit={emit} />
        </Suspense>
      )}

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            onNavigate={setActiveTab}
            emit={emit}
          />
        </Suspense>
      )}
    </div>
  );
};

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  const wrapRenderer = (node: React.ReactNode) => (
    <Suspense fallback={<div className="w-screen h-screen bg-transparent" />}>{node}</Suspense>
  );

  if (path === '/program/live') return wrapRenderer(<ProgramLiveRenderer />);
  if (path === '/remote') return wrapRenderer(<MobileRemoteRenderer />);
  if (path === '/cam' || path === '/cam/1') return wrapRenderer(<WebCameraRenderer initialSlot="1" />);
  if (path === '/cam/2') return wrapRenderer(<WebCameraRenderer initialSlot="2" />);
  if (path === '/cam/3') return wrapRenderer(<WebCameraRenderer initialSlot="3" />);
  if (path === '/lyrics/live') return wrapRenderer(<LyricsLiveRenderer />);
  if (path === '/lyrics/sanctuary') return wrapRenderer(<LyricsSanctuaryRenderer />);
  if (path === '/presentation/live') return wrapRenderer(<PresentationLiveRenderer />);
  if (path === '/scripture/live') return wrapRenderer(<ScriptureLiveRenderer />);
  if (path === '/countdown/live') return wrapRenderer(<CountdownLiveRenderer />);
  if (path === '/graphics/live') return wrapRenderer(<GraphicsLiveRenderer />);
  if (path === '/video/live') return wrapRenderer(<VideoLoopLiveRenderer />);
  if (path === '/stage/live') return wrapRenderer(<StageConfidenceRenderer />);
  if (path === '/multiview') return wrapRenderer(<MultiviewRenderer />);
  if (path === '/deck') return wrapRenderer(<StreamDeckRenderer />);
  if (path === '/camera/live') return wrapRenderer(<CameraLiveRenderer slot="active" />);
  if (path === '/camera/1/live') return wrapRenderer(<CameraLiveRenderer slot="1" />);
  if (path === '/camera/2/live') return wrapRenderer(<CameraLiveRenderer slot="2" />);
  if (path === '/camera/3/live') return wrapRenderer(<CameraLiveRenderer slot="3" />);

  return (
    <DockLayoutProvider>
      <ToastProvider>
        <OperatorStudioInner />
      </ToastProvider>
    </DockLayoutProvider>
  );
}

export default App;
