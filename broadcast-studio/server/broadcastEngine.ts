import type {
  BroadcastState,
  GraphicTemplate,
  MoodTheme,
  ProgramLayoutMode,
  RenderQuality,
  TransitionType,
} from '../shared/types.js';
import {
  addLog,
  getGraphicTemplateById,
  getPptxSlide,
  getPresentationById,
  getSlideTweak,
  listServices,
  loadPersistedBroadcastState,
  savePersistedBroadcastState,
} from './db.js';

type StateListener = (state: BroadcastState) => void;

function createInitialState(): BroadcastState {
  const services = listServices();
  const activeService = services[0] ?? null;
  return {
    emergencyBlank: false,
    graphicsHidden: false,
    moodTheme: 'thanksgiving-gold',
    renderQuality: 'lite',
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
    programTransitionMode: 'morph',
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
      currentPage: 1,
      totalPages: 1,
      blackScreen: false,
      tweak: null,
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
      subheading: 'SUNDAY WORSHIP SERVICE',
      completionMessage: 'WELCOME TO WORSHIP',
      autoTransitionGraphicId: null,
      autoHideOnComplete: false,
      lastAutoTriggeredName: null,
      backgroundUrl: '/media/files/thanksgiving-live-loop-1080p60.mp4',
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
      activeServiceId: activeService?.id ?? null,
      activeSegmentId: activeService?.segments[0]?.id ?? null,
    },
    updatedAt: Date.now(),
  };
}

export class BroadcastEngine {
  private state: BroadcastState;
  private listeners = new Set<StateListener>();
  private countdownTimer: NodeJS.Timeout | null = null;
  private transitionTimer: NodeJS.Timeout | null = null;
  private stingerCutTimer: NodeJS.Timeout | null = null;
  private autoDirectorTimer: NodeJS.Timeout | null = null;
  private bgMusicFadeTimer: NodeJS.Timeout | null = null;
  private persistTimer: NodeJS.Timeout | null = null;
  private persistDirty = false;
  private autoDirectorStep = 0;

  constructor() {
    const persisted = loadPersistedBroadcastState();
    const defaults = createInitialState();
    if (persisted) {
      this.state = {
        ...defaults,
        ...persisted,
        channelBug: { ...defaults.channelBug, ...(persisted.channelBug || {}) },
        ticker: { ...defaults.ticker, ...(persisted.ticker || {}) },
        qrOverlay: { ...defaults.qrOverlay, ...(persisted.qrOverlay || {}) },
        stageAlert: { ...defaults.stageAlert, ...(persisted.stageAlert || {}) },
        videoLoop: { ...defaults.videoLoop, ...(persisted.videoLoop || {}) },
        cameras: {
          activeId: persisted.cameras?.activeId || defaults.cameras.activeId,
          channels: {
            '1': { ...defaults.cameras.channels['1'], ...(persisted.cameras?.channels?.['1'] || {}) },
            '2': { ...defaults.cameras.channels['2'], ...(persisted.cameras?.channels?.['2'] || {}) },
            '3': { ...defaults.cameras.channels['3'], ...(persisted.cameras?.channels?.['3'] || {}) },
          },
          autoDirector: {
            ...defaults.cameras.autoDirector!,
            ...(persisted.cameras?.autoDirector || {}),
            enabled: false, // Always start off on server reboot for live safety
          },
        },
        lyrics: { ...defaults.lyrics, ...(persisted.lyrics || {}) },
        presentation: { ...defaults.presentation, ...(persisted.presentation || {}) },
        scripture: { ...defaults.scripture, ...(persisted.scripture || {}) },
        graphics: { ...defaults.graphics, ...(persisted.graphics || {}) },
        transitionOverlay: { ...defaults.transitionOverlay, active: false },
        countdown: { ...defaults.countdown, ...(persisted.countdown || {}) },
        bgMusic: {
          ...defaults.bgMusic!,
          ...(persisted.bgMusic || {}),
          playing: false, // Never blast music unexpectedly after reboot
        },
        rundown: { ...defaults.rundown, ...(persisted.rundown || {}) },
      };
      // Remove old hardcoded "YEAR-END THANKSGIVING 2026" channel bug if still persisted
      if (this.state.channelBug.label === 'YEAR-END THANKSGIVING 2026') {
        this.state.channelBug.visible = false;
        this.state.channelBug.label = '';
      }

      // Upgrade old placeholder camera labels to the actual 1F Pulpit (2 cams) + 2F Musicians layout
      if (this.state.cameras.channels['1'].name === 'Cam 1 — Center') {
        this.state.cameras.channels['1'].name = '1F Pulpit — Main';
      }
      if (this.state.cameras.channels['2'].name === 'Cam 2 — Left / Worship') {
        this.state.cameras.channels['2'].name = '1F Pulpit — Angle 2';
      }
      if (this.state.cameras.channels['3'].name === 'Cam 3 — Right / Pulpit') {
        this.state.cameras.channels['3'].name = '2F Musicians';
      }

      if (this.state.countdown.status === 'running' && this.state.countdown.targetEndTime) {
        const diff = Math.max(0, Math.ceil((this.state.countdown.targetEndTime - Date.now()) / 1000));
        this.state.countdown.remainingSeconds = diff;
        if (diff === 0) {
          this.state.countdown.status = 'completed';
          this.state.countdown.targetEndTime = null;
        }
      }
    } else {
      this.state = defaults;
      savePersistedBroadcastState(this.state);
    }

    this.countdownTimer = setInterval(() => this.tickCountdown(), 500);
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getState(): BroadcastState {
    return structuredClone(this.state);
  }

  private schedulePersist(): void {
    this.persistDirty = true;
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      if (this.persistDirty) {
        this.persistDirty = false;
        try {
          savePersistedBroadcastState(this.state);
        } catch {
          // isolate disk error from live stream
        }
      }
    }, 200);
  }

  public flushPersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.persistDirty) {
      this.persistDirty = false;
      try {
        savePersistedBroadcastState(this.state);
      } catch {
        // ignore
      }
    }
  }

  private commit(persist = true): BroadcastState {
    this.state.updatedAt = Date.now();
    if (persist) {
      this.schedulePersist();
    }
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // isolate subscriber errors
      }
    }
    return snapshot;
  }

  // --- Creative Mood, Quality & Livestream Layers ---
  public setMoodTheme(moodTheme: MoodTheme): BroadcastState {
    this.state.moodTheme = moodTheme;
    addLog('info', 'design', `Switched live broadcast mood to "${moodTheme}"`);
    return this.commit();
  }

  public setRenderQuality(quality: RenderQuality): BroadcastState {
    this.state.renderQuality = quality;
    addLog('info', 'system', `Set 3D renderer quality to "${quality}"`);
    return this.commit();
  }

  public updateChannelBug(patch: Partial<BroadcastState['channelBug']>): BroadcastState {
    this.state.channelBug = { ...this.state.channelBug, ...patch };
    return this.commit();
  }

  public updateTicker(patch: Partial<BroadcastState['ticker']>): BroadcastState {
    this.state.ticker = { ...this.state.ticker, ...patch };
    if (patch.visible) {
      this.state.emergencyBlank = false;
      this.state.graphicsHidden = false;
    }
    return this.commit();
  }

  public updateQrOverlay(patch: Partial<BroadcastState['qrOverlay']>): BroadcastState {
    this.state.qrOverlay = { ...this.state.qrOverlay, ...patch };
    if (patch.visible) {
      this.state.emergencyBlank = false;
      this.state.graphicsHidden = false;
    }
    return this.commit();
  }

  public triggerSparkleBurst(): BroadcastState {
    this.state.sparkleBurstSeq = (this.state.sparkleBurstSeq || 0) + 1;
    addLog('info', 'motion', 'Triggered 3D golden celebration sparkle burst');
    return this.commit(false);
  }

  public updateStageAlert(patch: Partial<BroadcastState['stageAlert']>): BroadcastState {
    this.state.stageAlert = { ...this.state.stageAlert, ...patch };
    return this.commit();
  }

  public updateVideoLoop(patch: Partial<BroadcastState['videoLoop']>): BroadcastState {
    this.state.videoLoop = { ...this.state.videoLoop, ...patch };
    if (patch.visible) {
      this.state.emergencyBlank = false;
    }
    return this.commit();
  }

  public setActiveCamera(id: '1' | '2' | '3'): BroadcastState {
    this.state.cameras.activeId = id;
    if (this.state.cameras.autoDirector?.enabled) {
      this.restartAutoDirectorTimer();
    }
    return this.commit();
  }

  public setAutoDirector(
    patch: Partial<NonNullable<BroadcastState['cameras']['autoDirector']>>
  ): BroadcastState {
    const cur = this.state.cameras.autoDirector || {
      enabled: false,
      intervalSec: 15,
      includeSplit: true,
      gentleMotion: true,
    };
    const next = {
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
      intervalSec:
        patch.intervalSec !== undefined
          ? Math.max(5, Math.min(60, Math.round(Number(patch.intervalSec) || 15)))
          : cur.intervalSec,
      includeSplit: patch.includeSplit !== undefined ? Boolean(patch.includeSplit) : cur.includeSplit,
      gentleMotion: patch.gentleMotion !== undefined ? Boolean(patch.gentleMotion) : cur.gentleMotion,
    };
    this.state.cameras.autoDirector = next;

    if (next.enabled) {
      addLog(
        'info',
        'cameras',
        `Worship Auto-Director started (every ${next.intervalSec}s${next.includeSplit ? ', includes 1F+2F split' : ''})`
      );
      this.restartAutoDirectorTimer();
    } else {
      if (this.autoDirectorTimer) {
        clearInterval(this.autoDirectorTimer);
        this.autoDirectorTimer = null;
      }
      addLog('info', 'cameras', 'Worship Auto-Director stopped');
    }
    return this.commit();
  }

  private restartAutoDirectorTimer(): void {
    if (this.autoDirectorTimer) {
      clearInterval(this.autoDirectorTimer);
      this.autoDirectorTimer = null;
    }
    const cfg = this.state.cameras.autoDirector;
    if (!cfg?.enabled) return;
    const ms = Math.max(5, cfg.intervalSec) * 1000;
    this.autoDirectorTimer = setInterval(() => this.advanceAutoDirector(), ms);
  }

  private advanceAutoDirector(): void {
    const cfg = this.state.cameras.autoDirector;
    if (!cfg?.enabled) return;

    const sequence: Array<{
      camId: '1' | '2' | '3';
      layout: ProgramLayoutMode;
      zoom: number;
      panX: number;
    }> = [
      { camId: '1', layout: 'full-cam', zoom: 1.08, panX: 0 },
      { camId: '3', layout: 'full-cam', zoom: 1.06, panX: 3 },
      { camId: '2', layout: 'full-cam', zoom: 1.12, panX: -3 },
    ];
    if (cfg.includeSplit) {
      sequence.push({ camId: '1', layout: 'cam-split-worship', zoom: 1.02, panX: 0 });
    }

    this.autoDirectorStep = (this.autoDirectorStep + 1) % sequence.length;
    const shot = sequence[this.autoDirectorStep];
    this.state.cameras.activeId = shot.camId;
    this.state.programLayout = shot.layout;
    if (cfg.gentleMotion) {
      const ch = this.state.cameras.channels[shot.camId];
      if (ch) {
        this.state.cameras.channels[shot.camId] = {
          ...ch,
          zoom: shot.zoom,
          panX: shot.panX,
          glideMs: 1600,
        };
      }
    }
    this.commit(false);
  }

  public updateCameraChannel(
    id: '1' | '2' | '3',
    patch: Partial<BroadcastState['cameras']['channels']['1']>
  ): BroadcastState {
    const cur = this.state.cameras.channels[id];
    if (!cur) return this.getState();
    const rawRot = patch.rotation !== undefined ? ((Math.round(Number(patch.rotation) / 90) * 90) % 360 + 360) % 360 : cur.rotation ?? 0;
    const validRot = (rawRot === 90 || rawRot === 180 || rawRot === 270 ? rawRot : 0) as 0 | 90 | 180 | 270;
    this.state.cameras.channels[id] = {
      ...cur,
      ...patch,
      id,
      zoom: patch.zoom !== undefined ? Math.max(1, Math.min(2.5, Number(patch.zoom))) : cur.zoom,
      panX: patch.panX !== undefined ? Math.max(-50, Math.min(50, Number(patch.panX))) : cur.panX,
      panY: patch.panY !== undefined ? Math.max(-50, Math.min(50, Number(patch.panY))) : cur.panY,
      rotation: validRot,
    };
    return this.commit();
  }

  // --- Emergency Controls ---
  public setEmergencyBlank(blank: boolean): BroadcastState {
    this.state.emergencyBlank = blank;
    addLog(blank ? 'warn' : 'info', 'emergency', blank ? 'EMERGENCY BLANK SCREEN ENGAGED' : 'Emergency blank screen cleared');
    return this.commit();
  }

  public setGraphicsHidden(hidden: boolean): BroadcastState {
    this.state.graphicsHidden = hidden;
    addLog(hidden ? 'warn' : 'info', 'emergency', hidden ? 'EMERGENCY HIDE GRAPHICS ENGAGED' : 'Graphics visibility restored');
    return this.commit();
  }

  /**
   * 1-at-a-Time Lower-Third & Overlay Auto-Handoff:
   * Only the latest active overlay (Lyrics, Bible Verse, or Graphic) stays visible;
   * any previous competing overlay is turned off so it smoothly fades out automatically
   * instead of overlapping on screen.
   */
  private fadeOutCompetingOverlays(winner: 'lyrics' | 'scripture' | 'graphics'): void {
    if (winner !== 'lyrics' && this.state.lyrics.visible) {
      this.state.lyrics.visible = false;
      this.state.lyrics.blank = false;
    }
    if (winner !== 'scripture' && this.state.scripture.visible) {
      this.state.scripture.visible = false;
    }
    if (winner !== 'graphics' && this.state.graphics.visible) {
      this.state.graphics.visible = false;
    }
  }

  // --- Lyrics ---
  public updateLyrics(patch: Partial<BroadcastState['lyrics']>): BroadcastState {
    const turningOn = Boolean(patch.visible === true && patch.blank !== true);
    this.state.lyrics = { ...this.state.lyrics, ...patch };
    if (turningOn || (this.state.lyrics.visible && !this.state.lyrics.blank && patch.visible !== false)) {
      this.state.emergencyBlank = false;
      this.state.graphicsHidden = false;
      this.fadeOutCompetingOverlays('lyrics');
    }
    return this.commit();
  }

  public clearLyrics(): BroadcastState {
    this.state.lyrics.visible = false;
    this.state.lyrics.blank = false;
    return this.commit();
  }

  public setProgramLayout(
    layout: ProgramLayoutMode,
    transitionMode: 'morph' | 'cut' = 'morph'
  ): BroadcastState {
    this.state.programTransitionMode = transitionMode;
    this.state.programLayout = layout;
    // Switching Live Layout should immediately reveal the layout (never hidden behind countdown)
    if (this.state.countdown.visible) {
      this.state.countdown.visible = false;
    }
    if (this.state.videoLoop.visible) {
      this.state.videoLoop.visible = false;
    }
    if (
      ['full-slides', 'split-70-30', 'split-50-50', 'pip-cam-br', 'pip-cam-bl', 'pip-slides-tr'].includes(layout) &&
      this.state.presentation.presentationId &&
      !this.state.presentation.blackScreen
    ) {
      this.state.presentation.visible = true;
    }
    this.state.emergencyBlank = false;
    addLog('info', 'layout', `Switched live Program layout to "${layout}"`);
    return this.commit();
  }

  /**
   * Studio Mode GO LIVE Take: supports Smooth GPU Morph, Velvet Fade, or Synchronized Stinger Wipe.
   * For Fade & Stinger, plays the transition first and cuts cleanly to the new layout + camera
   * right at peak full-screen coverage (45% of duration) so the swap is completely seamless.
   */
  public executeProgramTake(payload: {
    layout: ProgramLayoutMode;
    camId?: '1' | '2' | '3';
    autoTrack?: boolean;
    transition: 'morph' | 'fade' | 'stinger';
    stingerType?: TransitionType;
    stingerTitle?: string;
    stingerSubtitle?: string;
    stingerEyebrow?: string;
    accentColor?: string;
    durationMs?: number;
  }): BroadcastState {
    if (this.stingerCutTimer) {
      clearTimeout(this.stingerCutTimer);
      this.stingerCutTimer = null;
    }

    const applyTarget = (mode: 'morph' | 'cut') => {
      this.state.programTransitionMode = mode;
      if (payload.camId === '1' || payload.camId === '2' || payload.camId === '3') {
        this.state.cameras.activeId = payload.camId;
        if (payload.autoTrack !== undefined && this.state.cameras.channels[payload.camId]) {
          this.state.cameras.channels[payload.camId].autoTrack = Boolean(payload.autoTrack);
        }
      }
      this.state.programLayout = payload.layout;
      if (this.state.countdown.visible) {
        this.state.countdown.visible = false;
      }
      if (this.state.videoLoop.visible) {
        this.state.videoLoop.visible = false;
      }
      if (
        ['full-slides', 'split-70-30', 'split-50-50', 'pip-cam-br', 'pip-cam-bl', 'pip-slides-tr'].includes(
          payload.layout
        ) &&
        this.state.presentation.presentationId &&
        !this.state.presentation.blackScreen
      ) {
        this.state.presentation.visible = true;
      }
      this.state.emergencyBlank = false;
      return this.commit();
    };

    if (payload.transition === 'morph') {
      addLog('info', 'layout', `Smooth GPU take to "${payload.layout}"`);
      return applyTarget('morph');
    }

    const isFade = payload.transition === 'fade';
    const stingerType: TransitionType = isFade
      ? 'dissolve'
      : payload.stingerType && payload.stingerType !== 'none'
        ? payload.stingerType
        : 'curtain-wipe';
    const durationMs = isFade
      ? 1100
      : Math.max(1400, Math.min(4800, payload.durationMs || 2100));
    const cutAtMs = Math.round(durationMs * 0.44);

    this.triggerTransition({
      type: stingerType,
      title: payload.stingerTitle || 'NEW LIFE CHURCH',
      subtitle: payload.stingerSubtitle || '',
      eyebrow: payload.stingerEyebrow || '',
      accentColor: payload.accentColor || '#CFAF78',
      durationMs,
    });

    this.stingerCutTimer = setTimeout(() => {
      this.stingerCutTimer = null;
      applyTarget('cut');
    }, cutAtMs);

    addLog(
      'info',
      'layout',
      `${isFade ? 'Fade' : `Stinger (${stingerType})`} take to "${payload.layout}" (cut at ${cutAtMs}ms)`
    );
    return this.getState();
  }

  // --- Presentation ---
  public updatePresentation(patch: Partial<BroadcastState['presentation']>): BroadcastState {
    this.state.presentation = { ...this.state.presentation, ...patch };
    const presId = this.state.presentation.presentationId;
    if (presId) {
      const pres = getPresentationById(presId);
      if (pres) {
        this.state.presentation.format = pres.format;
      }
      if (patch.tweak === undefined) {
        this.state.presentation.tweak = getSlideTweak(presId, this.state.presentation.currentPage);
      }
      if (this.state.presentation.format === 'pptx' && patch.pptxSlide === undefined) {
        this.state.presentation.pptxSlide = getPptxSlide(presId, this.state.presentation.currentPage);
      } else if (this.state.presentation.format !== 'pptx') {
        this.state.presentation.pptxSlide = null;
      }
    } else {
      this.state.presentation.pptxSlide = null;
    }
    if (patch.visible) {
      this.state.emergencyBlank = false;
    }
    return this.commit();
  }

  // --- Scripture ---
  public updateScripture(patch: Partial<BroadcastState['scripture']>): BroadcastState {
    this.state.scripture = { ...this.state.scripture, ...patch };
    if (patch.visible) {
      this.state.emergencyBlank = false;
      this.state.graphicsHidden = false;
      this.fadeOutCompetingOverlays('scripture');
    }
    return this.commit();
  }

  // --- Graphics ---
  public takeGraphicLive(
    template: Pick<GraphicTemplate, 'type' | 'fields' | 'backgroundUrl' | 'transition'> & {
      id?: number | null;
      name?: string;
    }
  ): BroadcastState {
    this.state.graphics = {
      visible: true,
      templateId: template.id ?? null,
      name: template.name || template.type,
      type: template.type,
      fields: { ...template.fields },
      backgroundUrl: template.backgroundUrl ?? null,
      transition: template.transition || 'fade',
      transitionSeq: this.state.graphics.transitionSeq + 1,
    };
    this.state.emergencyBlank = false;
    this.state.graphicsHidden = false;
    this.fadeOutCompetingOverlays('graphics');
    if (template.fields?._audioUrl && this.state.bgMusic?.playing) {
      this.fadeOutBgMusic();
    }
    addLog('info', 'graphics', `Took graphic live: ${this.state.graphics.name}`);
    return this.commit();
  }

  public hideGraphics(): BroadcastState {
    this.state.graphics.visible = false;
    return this.commit();
  }

  // --- 3D Broadcast Stingers & Motion Transitions ---
  public triggerTransition(payload: {
    type: TransitionType;
    title?: string;
    subtitle?: string;
    eyebrow?: string;
    artworkUrl?: string | null;
    accentColor?: string;
    durationMs?: number;
  }): BroadcastState {
    const durationMs = Math.max(900, Math.min(6500, payload.durationMs || 3200));
    if (this.transitionTimer) clearTimeout(this.transitionTimer);
    this.state.transitionOverlay = {
      active: true,
      type: payload.type,
      title: payload.title || 'NEW LIFE CHURCH',
      subtitle: payload.subtitle || '',
      eyebrow: payload.eyebrow || '',
      artworkUrl: payload.artworkUrl ?? null,
      accentColor: payload.accentColor || '#CFAF78',
      triggeredAt: Date.now(),
      durationMs,
    };
    addLog('info', 'stinger', `Triggered stinger: ${payload.type}`);
    const out = this.commit(false);
    this.transitionTimer = setTimeout(() => {
      this.state.transitionOverlay.active = false;
      this.commit(false);
    }, durationMs);
    return out;
  }

  // --- Countdown ---
  public configureCountdown(patch: Partial<BroadcastState['countdown']>): BroadcastState {
    this.state.countdown = { ...this.state.countdown, ...patch };
    return this.commit();
  }

  public startCountdown(durationSeconds?: number): BroadcastState {
    const secs =
      durationSeconds !== undefined
        ? Math.max(1, Math.round(durationSeconds))
        : this.state.countdown.status === 'paused'
          ? Math.max(1, this.state.countdown.remainingSeconds)
          : Math.max(1, this.state.countdown.durationSeconds);

    if (durationSeconds !== undefined) {
      this.state.countdown.durationSeconds = secs;
    }
    this.state.countdown.remainingSeconds = secs;
    this.state.countdown.targetEndTime = Date.now() + secs * 1000;
    this.state.countdown.status = 'running';
    this.state.countdown.visible = true;
    this.state.countdown.lastAutoTriggeredName = null;
    this.state.emergencyBlank = false;
    if (this.state.bgMusic?.autoStartWithCountdown && this.state.bgMusic?.fileUrl) {
      if (this.bgMusicFadeTimer) {
        clearTimeout(this.bgMusicFadeTimer);
        this.bgMusicFadeTimer = null;
      }
      this.state.bgMusic.playing = true;
    }
    addLog('info', 'countdown', `Countdown started (${secs}s)`);
    return this.commit();
  }

  // --- Pre-Service / Intro Background Instrumental Music ---
  public updateBgMusic(patch: Partial<NonNullable<BroadcastState['bgMusic']>>): BroadcastState {
    const cur = this.state.bgMusic || {
      playing: false,
      title: '',
      fileUrl: null,
      volume: 65,
      loop: true,
      autoStartWithCountdown: true,
      fadeOutOnCountdownEnd: true,
      fadeOutSeq: 0,
    };
    if (patch.playing && this.bgMusicFadeTimer) {
      clearTimeout(this.bgMusicFadeTimer);
      this.bgMusicFadeTimer = null;
    }
    this.state.bgMusic = {
      ...cur,
      ...patch,
      volume:
        patch.volume !== undefined
          ? Math.max(0, Math.min(100, Math.round(Number(patch.volume))))
          : cur.volume,
    };
    return this.commit();
  }

  public fadeOutBgMusic(): BroadcastState {
    if (!this.state.bgMusic) return this.getState();
    this.state.bgMusic.fadeOutSeq = (this.state.bgMusic.fadeOutSeq || 0) + 1;
    addLog('info', 'audio', 'Fading out background instrumental music (3s)');
    const snap = this.commit(false);
    if (this.bgMusicFadeTimer) clearTimeout(this.bgMusicFadeTimer);
    this.bgMusicFadeTimer = setTimeout(() => {
      if (this.state.bgMusic) {
        this.state.bgMusic.playing = false;
        this.commit(true);
      }
      this.bgMusicFadeTimer = null;
    }, 3200);
    return snap;
  }

  public pauseCountdown(): BroadcastState {
    if (this.state.countdown.status !== 'running') return this.getState();
    const rem = this.state.countdown.targetEndTime
      ? Math.max(0, Math.ceil((this.state.countdown.targetEndTime - Date.now()) / 1000))
      : this.state.countdown.remainingSeconds;
    this.state.countdown.remainingSeconds = rem;
    this.state.countdown.targetEndTime = null;
    this.state.countdown.status = 'paused';
    addLog('info', 'countdown', `Countdown paused at ${rem}s`);
    return this.commit();
  }

  public resumeCountdown(): BroadcastState {
    if (this.state.countdown.status !== 'paused') return this.getState();
    const rem = Math.max(1, this.state.countdown.remainingSeconds);
    this.state.countdown.targetEndTime = Date.now() + rem * 1000;
    this.state.countdown.status = 'running';
    addLog('info', 'countdown', `Countdown resumed (${rem}s left)`);
    return this.commit();
  }

  public resetCountdown(durationSeconds?: number): BroadcastState {
    const secs =
      durationSeconds !== undefined ? Math.max(1, Math.round(durationSeconds)) : this.state.countdown.durationSeconds;
    this.state.countdown.durationSeconds = secs;
    this.state.countdown.remainingSeconds = secs;
    this.state.countdown.targetEndTime = null;
    this.state.countdown.status = 'idle';
    this.state.countdown.lastAutoTriggeredName = null;
    addLog('info', 'countdown', `Countdown reset to ${secs}s`);
    return this.commit();
  }

  private tickCountdown(): void {
    if (this.state.countdown.status !== 'running' || !this.state.countdown.targetEndTime) return;
    const rem = Math.max(0, Math.ceil((this.state.countdown.targetEndTime - Date.now()) / 1000));
    if (rem === this.state.countdown.remainingSeconds) return;

    this.state.countdown.remainingSeconds = rem;
    if (rem <= 0) {
      this.state.countdown.status = 'completed';
      this.state.countdown.targetEndTime = null;
      this.state.sparkleBurstSeq = (this.state.sparkleBurstSeq || 0) + 1;
      addLog('info', 'countdown', 'Countdown completed — celebration burst triggered');
      if (this.state.bgMusic?.fadeOutOnCountdownEnd && this.state.bgMusic?.playing) {
        this.fadeOutBgMusic();
      }
      if (this.state.countdown.autoTransitionGraphicId) {
        const tpl = getGraphicTemplateById(this.state.countdown.autoTransitionGraphicId);
        if (tpl) {
          this.state.graphics = {
            visible: true,
            templateId: tpl.id,
            name: tpl.name,
            type: tpl.type,
            fields: { ...tpl.fields },
            backgroundUrl: tpl.backgroundUrl,
            transition: tpl.transition,
            transitionSeq: this.state.graphics.transitionSeq + 1,
          };
          this.state.graphicsHidden = false;
          this.state.emergencyBlank = false;
          this.fadeOutCompetingOverlays('graphics');
          this.state.countdown.lastAutoTriggeredName = tpl.name;
          if (this.state.countdown.autoHideOnComplete) {
            this.state.countdown.visible = false;
          }
          addLog('info', 'countdown', `Auto-triggered graphic "${tpl.name}" at 00:00`);
        }
      } else if (this.state.countdown.autoHideOnComplete) {
        this.state.countdown.visible = false;
      }
      this.commit(true);
    } else {
      this.commit(false);
    }
  }

  public setActiveRundown(serviceId: number | null, segmentId: number | null): BroadcastState {
    this.state.rundown = { activeServiceId: serviceId, activeSegmentId: segmentId };
    return this.commit();
  }

  public dispose(): void {
    this.flushPersist();
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.transitionTimer) clearTimeout(this.transitionTimer);
    if (this.stingerCutTimer) clearTimeout(this.stingerCutTimer);
    if (this.autoDirectorTimer) clearInterval(this.autoDirectorTimer);
    if (this.bgMusicFadeTimer) clearTimeout(this.bgMusicFadeTimer);
  }
}
