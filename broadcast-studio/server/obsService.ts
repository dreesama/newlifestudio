import OBSWebSocket from 'obs-websocket-js';
import type { ObsAudioInput, ObsConfig, ObsSceneSource, ObsStatus } from '../shared/types.js';
import { addLog } from './db.js';

type StatusListener = (status: ObsStatus) => void;

export class ObsService {
  private obs = new OBSWebSocket();
  private listeners = new Set<StatusListener>();
  private pollTimer: NodeJS.Timeout | null = null;
  private status: ObsStatus = {
    connected: false,
    connecting: false,
    error: null,
    obsVersion: null,
    obsWebSocketVersion: null,
    currentScene: null,
    scenes: [],
    sources: [],
    audioInputs: [],
    streaming: false,
    streamTimecode: '00:00:00',
    recording: false,
    recordTimecode: '00:00:00',
    lastCheckedAt: Date.now(),
  };

  constructor() {
    this.obs.on('ConnectionClosed', (err) => {
      const wasConnected = this.status.connected;
      this.stopPolling();
      this.status = {
        ...this.status,
        connected: false,
        connecting: false,
        error: err?.message ? `OBS disconnected: ${err.message}` : wasConnected ? 'OBS connection closed' : this.status.error,
        lastCheckedAt: Date.now(),
      };
      if (wasConnected) {
        addLog('warn', 'obs', this.status.error || 'OBS WebSocket disconnected');
      }
      this.emit();
    });

    this.obs.on('CurrentProgramSceneChanged', async ({ sceneName }) => {
      this.status.currentScene = sceneName;
      await this.refreshSceneSources(sceneName);
      this.emit();
    });

    this.obs.on('SceneListChanged', async () => {
      await this.refreshFullState();
    });

    this.obs.on('SceneItemEnableStateChanged', ({ sceneItemId, sceneItemEnabled }) => {
      this.status.sources = this.status.sources.map((s) =>
        s.sceneItemId === sceneItemId ? { ...s, sceneItemEnabled } : s
      );
      this.emit();
    });

    this.obs.on('InputMuteStateChanged', ({ inputName, inputMuted }) => {
      this.status.audioInputs = this.status.audioInputs.map((a) =>
        a.inputName === inputName ? { ...a, inputMuted } : a
      );
      this.emit();
    });

    this.obs.on('InputAudioSyncOffsetChanged', ({ inputName, inputAudioSyncOffset }) => {
      this.status.audioInputs = this.status.audioInputs.map((a) =>
        a.inputName === inputName ? { ...a, inputSyncOffsetMs: Number(inputAudioSyncOffset ?? 0) } : a
      );
      this.emit();
    });

    this.obs.on('StreamStateChanged', ({ outputActive }) => {
      this.status.streaming = outputActive;
      addLog('info', 'obs', outputActive ? 'OBS livestream started (ON AIR)' : 'OBS livestream stopped (OFF AIR)');
      this.emit();
    });

    this.obs.on('RecordStateChanged', ({ outputActive }) => {
      this.status.recording = outputActive;
      this.emit();
    });
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getStatus(): ObsStatus {
    return { ...this.status };
  }

  private emit(): void {
    const snapshot = this.getStatus();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // ignore listener failure
      }
    }
  }

  public async connect(config: ObsConfig): Promise<ObsStatus> {
    if (this.status.connecting) return this.getStatus();
    await this.disconnect(true);

    const url = `ws://${config.host || '127.0.0.1'}:${config.port || 4455}`;
    this.status = {
      ...this.status,
      connecting: true,
      error: null,
      lastCheckedAt: Date.now(),
    };
    this.emit();

    try {
      await this.obs.connect(url, config.password || undefined, { rpcVersion: 1 });
      const version = await this.obs.call('GetVersion');
      this.status.connected = true;
      this.status.connecting = false;
      this.status.error = null;
      this.status.obsVersion = version.obsVersion;
      this.status.obsWebSocketVersion = version.obsWebSocketVersion;
      await this.refreshFullState();
      this.startPolling();
      // Auto-refresh NL Browser Sources in OBS so OBS always matches the latest Studio UI with zero stale cache
      void (async () => {
        try {
          const inpList = await this.obs.call('GetInputList', { inputKind: 'browser_source' });
          for (const inp of inpList.inputs as Array<{ inputName: string }>) {
            if (inp.inputName.startsWith('NL —') || inp.inputName.startsWith('NL -')) {
              await this.obs
                .call('PressInputPropertiesButton', {
                  inputName: inp.inputName,
                  propertyName: 'refreshnocache',
                })
                .catch(() => {});
            }
          }
        } catch {
          // non-fatal
        }
      })();
      addLog('info', 'obs', `Connected to OBS ${version.obsVersion} at ${url}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.status = {
        ...this.status,
        connected: false,
        connecting: false,
        error: `Unable to connect to OBS at ${url}: ${msg}. Verify OBS Studio is running and Tools → WebSocket Server Settings is enabled.`,
        lastCheckedAt: Date.now(),
      };
      addLog('error', 'obs', `Connection failed (${url}): ${msg}`);
      this.emit();
    }
    return this.getStatus();
  }

  public async disconnect(silent = false): Promise<ObsStatus> {
    this.stopPolling();
    try {
      await this.obs.disconnect();
    } catch {
      // already closed
    }
    this.status = {
      connected: false,
      connecting: false,
      error: silent ? this.status.error : null,
      obsVersion: null,
      obsWebSocketVersion: null,
      currentScene: null,
      scenes: [],
      sources: [],
      audioInputs: [],
      streaming: false,
      streamTimecode: '00:00:00',
      recording: false,
      recordTimecode: '00:00:00',
      lastCheckedAt: Date.now(),
    };
    if (!silent) {
      addLog('info', 'obs', 'Disconnected from OBS WebSocket');
    }
    this.emit();
    return this.getStatus();
  }

  public async refreshFullState(): Promise<ObsStatus> {
    if (!this.status.connected) return this.getStatus();
    try {
      const [sceneList, streamStatus, recordStatus, inputList] = await Promise.all([
        this.obs.call('GetSceneList'),
        this.obs.call('GetStreamStatus'),
        this.obs.call('GetRecordStatus'),
        this.obs.call('GetInputList'),
      ]);

      const scenes = (sceneList.scenes as Array<{ sceneName: string }>)
        .map((s) => s.sceneName)
        .reverse();
      const currentScene = sceneList.currentProgramSceneName || null;

      this.status.scenes = scenes;
      this.status.currentScene = currentScene;
      this.status.streaming = Boolean(streamStatus.outputActive);
      this.status.streamTimecode = String(streamStatus.outputTimecode || '00:00:00').split('.')[0];
      this.status.recording = Boolean(recordStatus.outputActive);
      this.status.recordTimecode = String(recordStatus.outputTimecode || '00:00:00').split('.')[0];
      this.status.lastCheckedAt = Date.now();

      if (currentScene) {
        await this.refreshSceneSources(currentScene);
      }

      const audioInputs: ObsAudioInput[] = [];
      for (const input of inputList.inputs as Array<{ inputName: string }>) {
        try {
          const [muteRes, volRes, syncRes] = await Promise.all([
            this.obs.call('GetInputMute', { inputName: input.inputName }),
            this.obs.call('GetInputVolume', { inputName: input.inputName }),
            this.obs.call('GetInputAudioSyncOffset', { inputName: input.inputName }).catch(() => ({
              inputAudioSyncOffset: 0,
            })),
          ]);
          audioInputs.push({
            inputName: input.inputName,
            inputMuted: Boolean(muteRes.inputMuted),
            inputVolumeDb: Number(volRes.inputVolumeDb ?? 0),
            inputSyncOffsetMs: Number(syncRes.inputAudioSyncOffset ?? 0),
          });
        } catch {
          // Input does not support audio (e.g. image/color source)
        }
      }
      this.status.audioInputs = audioInputs;
      this.emit();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.status.error = `OBS refresh error: ${msg}`;
      this.emit();
    }
    return this.getStatus();
  }

  private async refreshSceneSources(sceneName: string): Promise<void> {
    try {
      const items = await this.obs.call('GetSceneItemList', { sceneName });
      const sources: ObsSceneSource[] = (
        items.sceneItems as Array<{
          sceneItemId: number;
          sourceName: string;
          sceneItemEnabled: boolean;
          inputKind?: string | null;
        }>
      )
        .map((i) => ({
          sceneItemId: Number(i.sceneItemId),
          sourceName: String(i.sourceName),
          sceneItemEnabled: Boolean(i.sceneItemEnabled),
          inputKind: i.inputKind || null,
        }))
        .reverse();
      this.status.sources = sources;
    } catch {
      this.status.sources = [];
    }
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollTimer = setInterval(async () => {
      if (!this.status.connected) return;
      try {
        const [streamStatus, recordStatus] = await Promise.all([
          this.obs.call('GetStreamStatus'),
          this.obs.call('GetRecordStatus'),
        ]);
        const nextStreaming = Boolean(streamStatus.outputActive);
        const nextStreamTc = String(streamStatus.outputTimecode || '00:00:00').split('.')[0];
        const nextRecording = Boolean(recordStatus.outputActive);
        const nextRecTc = String(recordStatus.outputTimecode || '00:00:00').split('.')[0];

        if (
          nextStreaming !== this.status.streaming ||
          nextStreamTc !== this.status.streamTimecode ||
          nextRecording !== this.status.recording ||
          nextRecTc !== this.status.recordTimecode
        ) {
          this.status.streaming = nextStreaming;
          this.status.streamTimecode = nextStreamTc;
          this.status.recording = nextRecording;
          this.status.recordTimecode = nextRecTc;
          this.emit();
        }
      } catch {
        // handled by ConnectionClosed if disconnected
      }
    }, 3500);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private ensureConnected(): void {
    if (!this.status.connected) {
      throw new Error('OBS Studio is not connected.');
    }
  }

  public async setScene(sceneName: string): Promise<void> {
    this.ensureConnected();
    await this.obs.call('SetCurrentProgramScene', { sceneName });
    addLog('info', 'obs', `Switched OBS scene to "${sceneName}"`);
  }

  public async setSourceVisibility(sceneName: string, sceneItemId: number, enabled: boolean): Promise<void> {
    this.ensureConnected();
    await this.obs.call('SetSceneItemEnabled', {
      sceneName,
      sceneItemId,
      sceneItemEnabled: enabled,
    });
    this.status.sources = this.status.sources.map((s) =>
      s.sceneItemId === sceneItemId ? { ...s, sceneItemEnabled: enabled } : s
    );
    this.emit();
  }

  public async setInputMute(inputName: string, muted: boolean): Promise<void> {
    this.ensureConnected();
    await this.obs.call('SetInputMute', { inputName, inputMuted: muted });
    this.status.audioInputs = this.status.audioInputs.map((a) =>
      a.inputName === inputName ? { ...a, inputMuted: muted } : a
    );
    this.emit();
  }

  public async setInputVolumeDb(inputName: string, inputVolumeDb: number): Promise<void> {
    this.ensureConnected();
    const clamped = Math.max(-60, Math.min(0, Number(inputVolumeDb)));
    await this.obs.call('SetInputVolume', { inputName, inputVolumeDb: clamped });
    this.status.audioInputs = this.status.audioInputs.map((a) =>
      a.inputName === inputName ? { ...a, inputVolumeDb: clamped } : a
    );
    this.emit();
  }

  public async setInputSyncOffsetMs(inputName: string, offsetMs: number): Promise<number> {
    this.ensureConnected();
    const clamped = Math.max(-500, Math.min(2000, Math.round(Number(offsetMs))));
    await this.obs.call('SetInputAudioSyncOffset', {
      inputName,
      inputAudioSyncOffset: clamped,
    });
    this.status.audioInputs = this.status.audioInputs.map((a) =>
      a.inputName === inputName ? { ...a, inputSyncOffsetMs: clamped } : a
    );
    addLog('info', 'obs', `Set OBS audio sync offset for "${inputName}" to ${clamped} ms`);
    this.emit();
    return clamped;
  }

  public async startStream(): Promise<void> {
    this.ensureConnected();
    await this.obs.call('StartStream');
    addLog('info', 'obs', 'Operator confirmed StartStream');
  }

  public async stopStream(): Promise<void> {
    this.ensureConnected();
    await this.obs.call('StopStream');
    addLog('warn', 'obs', 'Operator confirmed StopStream');
  }

  public async startRecord(): Promise<void> {
    this.ensureConnected();
    await this.obs.call('StartRecord');
    addLog('info', 'obs', 'Operator started OBS recording');
  }

  public async stopRecord(): Promise<void> {
    this.ensureConnected();
    await this.obs.call('StopRecord');
    addLog('info', 'obs', 'Operator stopped OBS recording');
  }

  public async getPerformanceDiagnostics(): Promise<{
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
  }> {
    this.ensureConnected();
    const [stats, video, studioMode, inputList] = await Promise.all([
      this.obs.call('GetStats'),
      this.obs.call('GetVideoSettings'),
      this.obs.call('GetStudioModeEnabled'),
      this.obs.call('GetInputList'),
    ]);

    const mediaSourcesWithoutHwDecode: string[] = [];
    const browserSourcesAlwaysRunning: string[] = [];

    for (const inp of inputList.inputs as Array<{ inputName: string; inputKind: string }>) {
      if (inp.inputKind === 'ffmpeg_source') {
        try {
          const { inputSettings } = await this.obs.call('GetInputSettings', { inputName: inp.inputName });
          if (!inputSettings?.hw_decode) {
            mediaSourcesWithoutHwDecode.push(inp.inputName);
          }
        } catch {
          // ignore
        }
      } else if (inp.inputKind === 'browser_source') {
        try {
          const { inputSettings } = await this.obs.call('GetInputSettings', { inputName: inp.inputName });
          if (!inputSettings?.shutdown) {
            browserSourcesAlwaysRunning.push(inp.inputName);
          }
        } catch {
          // ignore
        }
      }
    }

    const targetFps =
      video.fpsDenominator > 0 ? Math.round((video.fpsNumerator / video.fpsDenominator) * 10) / 10 : 30;

    return {
      cpuUsage: Math.round(Number(stats.cpuUsage || 0) * 10) / 10,
      activeFps: Math.round(Number(stats.activeFps || 0) * 10) / 10,
      targetFps,
      baseResolution: `${video.baseWidth}×${video.baseHeight}`,
      outputResolution: `${video.outputWidth}×${video.outputHeight}`,
      renderSkippedFrames: Number(stats.renderSkippedFrames || 0),
      renderTotalFrames: Number(stats.renderTotalFrames || 0),
      studioModeEnabled: Boolean(studioMode.studioModeEnabled),
      mediaSourcesWithoutHwDecode,
      browserSourcesAlwaysRunning,
    };
  }

  public async optimizeForSmoothPlayback(opts: {
    enableHwDecode?: boolean;
    optimizeBrowserSources?: boolean;
    disableStudioMode?: boolean;
    set30Fps?: boolean;
  }): Promise<{ applied: string[]; skipped: string[] }> {
    this.ensureConnected();
    const applied: string[] = [];
    const skipped: string[] = [];

    const inputList = await this.obs.call('GetInputList');
    const inputs = inputList.inputs as Array<{ inputName: string; inputKind: string }>;

    if (opts.enableHwDecode !== false) {
      let updatedMedia = 0;
      for (const inp of inputs) {
        if (inp.inputKind === 'ffmpeg_source') {
          try {
            await this.obs.call('SetInputSettings', {
              inputName: inp.inputName,
              inputSettings: { hw_decode: true, buffering_mb: 2 },
              overlay: true,
            });
            updatedMedia++;
          } catch {
            // ignore
          }
        }
      }
      if (updatedMedia > 0) {
        applied.push(`Enabled GPU hardware decoding on ${updatedMedia} OBS video source(s)`);
      }
    }

    if (opts.optimizeBrowserSources !== false) {
      let updatedBrowser = 0;
      for (const inp of inputs) {
        if (inp.inputKind === 'browser_source') {
          try {
            await this.obs.call('SetInputSettings', {
              inputName: inp.inputName,
              inputSettings: { shutdown: true, fps_custom: true, fps: 30 },
              overlay: true,
            });
            updatedBrowser++;
          } catch {
            // ignore
          }
        }
      }
      if (updatedBrowser > 0) {
        applied.push(`Set ${updatedBrowser} Browser Source(s) to 30 FPS & auto-shutdown when hidden`);
      }
    }

    if (opts.disableStudioMode) {
      try {
        await this.obs.call('SetStudioModeEnabled', { studioModeEnabled: false });
        applied.push('Disabled Studio Mode dual-canvas rendering (~25% GPU savings)');
      } catch {
        skipped.push('Could not toggle Studio Mode');
      }
    }

    if (opts.set30Fps) {
      if (this.status.streaming || this.status.recording) {
        skipped.push('Stop stream/recording first before switching OBS from 60 FPS to 30 FPS');
      } else {
        try {
          await this.obs.call('SetVideoSettings', { fpsNumerator: 30, fpsDenominator: 1 });
          applied.push('Switched OBS video framerate to 30 FPS (~50% CPU/GPU reduction)');
        } catch {
          skipped.push('OBS refused FPS change (ensure Virtual Camera / outputs are stopped)');
        }
      }
    }

    if (applied.length > 0) {
      addLog('info', 'obs', `OBS Performance Optimizer: ${applied.join('; ')}`);
    }
    return { applied, skipped };
  }

  /**
   * 1-Click Automatic OBS Scene & Browser Source Builder over OBS WebSocket v5.
   * Non-destructive & idempotent: never deletes existing scenes/audio, and reuses
   * shared Browser Sources across scenes so CPU/GPU stays ultra-low.
   */
  public async autoSetupScenes(opts: {
    baseUrl: string;
    mode: 'master' | 'full';
    switchToMaster?: boolean;
  }): Promise<{
    createdScenes: string[];
    updatedScenes: string[];
    createdSources: string[];
    reusedSources: string[];
    activeScene: string;
  }> {
    this.ensureConnected();
    const base = opts.baseUrl.replace(/\/+$/, '');

    interface SourceSpec {
      inputName: string;
      path: string;
      shutdownWhenHidden: boolean;
    }
    interface SceneSpec {
      sceneName: string;
      // Listed bottom-to-top (OBS puts newly created items on top)
      sources: SourceSpec[];
    }

    const SRC_PROGRAM: SourceSpec = {
      inputName: 'NL — Master Program',
      path: '/program/live',
      shutdownWhenHidden: false,
    };
    const SRC_COUNTDOWN: SourceSpec = {
      inputName: 'NL — Countdown',
      path: '/countdown/live',
      shutdownWhenHidden: true,
    };
    const SRC_CAM: SourceSpec = {
      inputName: 'NL — Phone Cameras',
      path: '/camera/live',
      shutdownWhenHidden: true,
    };
    const SRC_LYRICS: SourceSpec = {
      inputName: 'NL — Livestream Lyrics',
      path: '/lyrics/live',
      shutdownWhenHidden: false,
    };
    const SRC_SLIDES: SourceSpec = {
      inputName: 'NL — Presentation Slides',
      path: '/presentation/live',
      shutdownWhenHidden: true,
    };
    const SRC_SCRIPTURE: SourceSpec = {
      inputName: 'NL — Scripture Overlay',
      path: '/scripture/live',
      shutdownWhenHidden: false,
    };
    const SRC_GRAPHICS: SourceSpec = {
      inputName: 'NL — Graphics & Stingers',
      path: '/graphics/live',
      shutdownWhenHidden: false,
    };
    const SRC_VIDEO: SourceSpec = {
      inputName: 'NL — Video Loop',
      path: '/video/live',
      shutdownWhenHidden: true,
    };
    const SRC_STAGE: SourceSpec = {
      inputName: 'NL — Stage & TV Display',
      path: '/stage/live',
      shutdownWhenHidden: true,
    };

    const plan: SceneSpec[] =
      opts.mode === 'master'
        ? [
            {
              sceneName: '01 — NL Master Program',
              sources: [SRC_PROGRAM],
            },
          ]
        : [
            {
              sceneName: '01 — NL Master Program',
              sources: [SRC_PROGRAM],
            },
            {
              sceneName: '02 — NL Countdown',
              sources: [SRC_COUNTDOWN],
            },
            {
              sceneName: '03 — NL Worship (Cam + Lyrics)',
              sources: [SRC_CAM, SRC_LYRICS, SRC_GRAPHICS],
            },
            {
              sceneName: '04 — NL Preaching (Slides + Scripture)',
              sources: [SRC_SLIDES, SRC_SCRIPTURE, SRC_GRAPHICS],
            },
            {
              sceneName: '05 — NL Graphics & Video',
              sources: [SRC_VIDEO, SRC_GRAPHICS],
            },
            {
              sceneName: '06 — NL Sanctuary TV',
              sources: [SRC_STAGE],
            },
          ];

    const [sceneListRes, inputListRes, videoSettings] = await Promise.all([
      this.obs.call('GetSceneList'),
      this.obs.call('GetInputList'),
      this.obs.call('GetVideoSettings').catch(() => ({ baseWidth: 1920, baseHeight: 1080 })),
    ]);

    const canvasW = Number(videoSettings.baseWidth || 1920);
    const canvasH = Number(videoSettings.baseHeight || 1080);

    const existingScenes = new Set(
      (sceneListRes.scenes as Array<{ sceneName: string }>).map((s) => s.sceneName)
    );
    const existingInputs = new Set(
      (inputListRes.inputs as Array<{ inputName: string }>).map((i) => i.inputName)
    );

    const createdScenes: string[] = [];
    const updatedScenes: string[] = [];
    const createdSources: string[] = [];
    const reusedSources: string[] = [];

    for (const sceneSpec of plan) {
      if (!existingScenes.has(sceneSpec.sceneName)) {
        await this.obs.call('CreateScene', { sceneName: sceneSpec.sceneName });
        existingScenes.add(sceneSpec.sceneName);
        createdScenes.push(sceneSpec.sceneName);
      } else {
        updatedScenes.push(sceneSpec.sceneName);
      }

      const itemsRes = await this.obs.call('GetSceneItemList', { sceneName: sceneSpec.sceneName });
      const itemsByName = new Map<string, number>();
      for (const item of itemsRes.sceneItems as Array<{ sceneItemId: number; sourceName: string }>) {
        itemsByName.set(String(item.sourceName), Number(item.sceneItemId));
      }

      for (const src of sceneSpec.sources) {
        const fullUrl = `${base}${src.path}`;
        const enableObsAudio =
          src.path === '/program/live' ||
          src.path === '/countdown/live' ||
          src.path === '/graphics/live' ||
          src.path === '/video/live';
        const browserSettings = {
          url: fullUrl,
          width: 1920,
          height: 1080,
          fps_custom: true,
          fps: 30,
          shutdown: src.shutdownWhenHidden,
          restart_when_active: false,
          reroute_audio: enableObsAudio,
        };

        let sceneItemId = itemsByName.get(src.inputName);

        if (!existingInputs.has(src.inputName)) {
          const created = await this.obs.call('CreateInput', {
            sceneName: sceneSpec.sceneName,
            inputName: src.inputName,
            inputKind: 'browser_source',
            inputSettings: browserSettings,
            sceneItemEnabled: true,
          });
          sceneItemId = Number(created.sceneItemId);
          existingInputs.add(src.inputName);
          createdSources.push(src.inputName);
        } else {
          // Ensure existing source URL & 1920x1080 dimensions stay synced and clear stale OBS browser cache
          try {
            await this.obs.call('SetInputSettings', {
              inputName: src.inputName,
              inputSettings: browserSettings,
              overlay: true,
            });
            await this.obs.call('PressInputPropertiesButton', {
              inputName: src.inputName,
              propertyName: 'refreshnocache',
            });
          } catch {
            // ignore if source kind differs
          }
          if (sceneItemId === undefined) {
            const added = await this.obs.call('CreateSceneItem', {
              sceneName: sceneSpec.sceneName,
              sourceName: src.inputName,
              sceneItemEnabled: true,
            });
            sceneItemId = Number(added.sceneItemId);
          }
          if (!reusedSources.includes(src.inputName) && !createdSources.includes(src.inputName)) {
            reusedSources.push(src.inputName);
          }
        }

        // Fit cleanly to OBS canvas (1080p or 720p) without stretching or clipping
        if (sceneItemId !== undefined) {
          try {
            await this.obs.call('SetSceneItemTransform', {
              sceneName: sceneSpec.sceneName,
              sceneItemId,
              sceneItemTransform: {
                positionX: 0,
                positionY: 0,
                boundsType: 'OBS_BOUNDS_SCALE_INNER',
                boundsAlignment: 0,
                boundsWidth: canvasW,
                boundsHeight: canvasH,
              },
            });
          } catch {
            // non-fatal transform adjustment
          }
        }
      }
    }

    const masterScene = '01 — NL Master Program';
    if (opts.switchToMaster !== false) {
      try {
        await this.obs.call('SetCurrentProgramScene', { sceneName: masterScene });
      } catch {
        // ignore if locked
      }
    }

    await this.refreshFullState();
    addLog(
      'info',
      'obs',
      `Auto-Setup OBS (${opts.mode}): created ${createdScenes.length} scene(s), ${createdSources.length} source(s)`
    );

    return {
      createdScenes,
      updatedScenes,
      createdSources,
      reusedSources,
      activeScene: this.status.currentScene || masterScene,
    };
  }
}

/**
 * Generates an importable OBS Studio Scene Collection (.json) for
 * OBS → Scene Collection → Import (offline fallback or sharing across laptops).
 */
export function buildObsSceneCollectionJson(baseUrl: string): Record<string, unknown> {
  const base = baseUrl.replace(/\/+$/, '');
  const makeBrowserSource = (name: string, relPath: string, shutdown: boolean) => ({
    prev_ver: 503316480,
    name,
    uuid: `nl-src-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    id: 'browser_source',
    versioned_id: 'browser_source',
    settings: {
      url: `${base}${relPath}`,
      width: 1920,
      height: 1080,
      fps_custom: true,
      fps: 30,
      shutdown,
      restart_when_active: false,
      reroute_audio:
        relPath === '/program/live' ||
        relPath === '/countdown/live' ||
        relPath === '/graphics/live' ||
        relPath === '/video/live',
    },
    mixers: 255,
    sync: 0,
    flags: 0,
    volume: 1.0,
    balance: 0.5,
    enabled: true,
    muted: false,
    'push-to-mute': false,
    'push-to-mute-delay': 0,
    'push-to-talk': false,
    'push-to-talk-delay': 0,
    hotkeys: {},
    deinterlace_mode: 0,
    deinterlace_field_order: 0,
    monitoring_type: 0,
    private_settings: {},
  });

  const makeScene = (name: string, itemNames: string[]) => ({
    prev_ver: 503316480,
    name,
    uuid: `nl-scene-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    id: 'scene',
    versioned_id: 'scene',
    settings: {
      id_counter: itemNames.length + 1,
      custom_size: false,
      items: itemNames.map((srcName, idx) => ({
        name: srcName,
        source_uuid: `nl-src-${srcName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        visible: true,
        locked: false,
        rot: 0.0,
        scale_ref: { x: 1920.0, y: 1080.0 },
        align: 5,
        bounds_type: 2,
        bounds_align: 0,
        bounds_crop: false,
        crop_left: 0,
        crop_top: 0,
        crop_right: 0,
        crop_bottom: 0,
        id: idx + 1,
        group_item_backup: false,
        pos: { x: 0.0, y: 0.0 },
        scale: { x: 1.0, y: 1.0 },
        bounds: { x: 1920.0, y: 1080.0 },
        scale_filter: 'disable',
        blend_method: 'default',
        blend_type: 'normal',
        show_transition: { duration: 0 },
        hide_transition: { duration: 0 },
        private_settings: {},
      })),
    },
    mixers: 0,
    sync: 0,
    flags: 0,
    volume: 1.0,
    balance: 0.5,
    enabled: true,
    muted: false,
    hotkeys: {},
  });

  const browserSources = [
    makeBrowserSource('NL — Master Program', '/program/live', false),
    makeBrowserSource('NL — Countdown', '/countdown/live', true),
    makeBrowserSource('NL — Phone Cameras', '/camera/live', true),
    makeBrowserSource('NL — Livestream Lyrics', '/lyrics/live', false),
    makeBrowserSource('NL — Presentation Slides', '/presentation/live', true),
    makeBrowserSource('NL — Scripture Overlay', '/scripture/live', false),
    makeBrowserSource('NL — Graphics & Stingers', '/graphics/live', false),
    makeBrowserSource('NL — Video Loop', '/video/live', true),
    makeBrowserSource('NL — Stage & TV Display', '/stage/live', true),
  ];

  const scenes = [
    makeScene('01 — NL Master Program', ['NL — Master Program']),
    makeScene('02 — NL Countdown', ['NL — Countdown']),
    makeScene('03 — NL Worship (Cam + Lyrics)', ['NL — Phone Cameras', 'NL — Livestream Lyrics', 'NL — Graphics & Stingers']),
    makeScene('04 — NL Preaching (Slides + Scripture)', ['NL — Presentation Slides', 'NL — Scripture Overlay', 'NL — Graphics & Stingers']),
    makeScene('05 — NL Graphics & Video', ['NL — Video Loop', 'NL — Graphics & Stingers']),
    makeScene('06 — NL Sanctuary TV', ['NL — Stage & TV Display']),
  ];

  return {
    name: 'New Life Broadcast Studio',
    current_scene: '01 — NL Master Program',
    current_program_scene: '01 — NL Master Program',
    scene_order: scenes.map((s) => ({ name: s.name })),
    sources: [...browserSources, ...scenes],
    groups: [],
    quick_transitions: [],
    transitions: [],
    current_transition: 'Fade',
    transition_duration: 300,
  };
}
