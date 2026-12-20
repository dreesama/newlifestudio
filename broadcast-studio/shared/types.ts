export type GraphicType =
  | 'welcome'
  | 'opening'
  | 'announcement'
  | 'speaker'
  | 'lower-third'
  | 'sermon-title'
  | 'offering'
  | 'closing'
  | 'message'
  | 'award-recognition';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'curtain-wipe'
  | 'split-shutter'
  | 'chapter-matte'
  | 'ribbon-sweep';

export type UiThemePreset =
  | 'charcoal-neutral'
  | 'obsidian-gold'
  | 'newlife-emerald'
  | 'midnight-cobalt'
  | 'warm-bronze';

export type LowerThirdVariant = 'editorial' | 'frosted' | 'clean-line' | 'pill';

export type ProgramLayoutMode =
  | 'full-cam'
  | 'full-slides'
  | 'pip-cam-br'
  | 'pip-cam-bl'
  | 'split-70-30'
  | 'split-50-50'
  | 'pip-slides-tr'
  | 'cam-split-worship'
  | 'cam-pip-band';

export interface SlideTweak {
  presentationId: number;
  pageNumber: number;
  overlayText: string;
  overlaySubtext: string;
  position: 'top' | 'center' | 'bottom';
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0..100
  fontSize: number; // 24..72
  zoom: number; // 1.0 .. 1.4
  replaceMode: boolean; // if true, renders as clean full-slide card replacing PDF text
}

export interface ScriptureStyle {
  fontFamily:
    | 'Cormorant Garamond'
    | 'Playfair Display'
    | 'Montserrat'
    | 'Inter'
    | 'Georgia'
    | 'system-ui';
  fontSize: number;
  fontWeight?: 400 | 500 | 600 | 700;
  fontStyle?: 'normal' | 'italic';
  textColor: string;
  referenceColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0..100
  borderRadius: number; // 0..32
  paddingX: number;
  paddingY: number;
  bottomMargin: number;
  borderOpacity: number; // 0..60
  align: 'left' | 'center' | 'right' | 'justify';
  textShadow: boolean;
  showAccentBar: boolean;
  showTranslationBadge: boolean;
  showVerseNumbers?: boolean;
}

export interface LowerThirdStyle {
  variant: LowerThirdVariant;
  accentColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0..100
  textColor: string;
  borderRadius: number; // 0..28 px
  showLogo: boolean;
  position: 'left' | 'center' | 'right';
  fontFamily: 'sans' | 'serif';
}

export type MoodTheme =
  | 'thanksgiving-gold'
  | 'sanctuary-emerald'
  | 'prayer-amber'
  | 'celebration-party'
  | 'minimal-clean';

export type RenderQuality = 'ultra' | 'balanced' | 'lite';

export interface SongSection {
  id: string;
  type: 'Verse' | 'Chorus' | 'Pre-Chorus' | 'Bridge' | 'Tag' | 'Intro' | 'Outro' | 'Custom';
  label: string;
  lyrics: string;
  manualSlides?: string[];
}

export interface Song {
  id: number;
  title: string;
  artist: string;
  keySignature: string;
  tempo: string;
  tags: string;
  sections: SongSection[];
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedSlide {
  index: number;
  sectionId: string;
  sectionLabel: string;
  lines: string[];
  lineStart?: number;
  lineEnd?: number;
}

export interface PptxElement {
  id: string;
  type: 'text' | 'image' | 'shape';
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  w: number; // 0..100 (%)
  h: number; // 0..100 (%)
  text?: string;
  fontFamily?: string;
  fontSize?: number; // px on 1920x1080 stage
  lineHeight?: number; // e.g. 1.10
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  color?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  backgroundColor?: string;
  imageUrl?: string;
  objectFit?: 'cover' | 'contain';
  opacity?: number; // 0..1
  rotation?: number; // degrees
  borderRadius?: number; // px
}

export interface PptxSlideData {
  pageNumber: number;
  backgroundColor: string;
  backgroundImageUrl: string | null;
  elements: PptxElement[];
}

export interface Presentation {
  id: number;
  title: string;
  filename: string;
  fileUrl: string;
  format: 'pdf' | 'pptx';
  pageCount: number;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface ScriptureEntry {
  id: number;
  translation: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface SavedScriptureSlide {
  id: number;
  reference: string;
  book: string;
  chapter: number;
  verseRange: string;
  translation: string;
  text: string;
  displayMode: 'lower-third' | 'fullscreen';
  createdAt: string;
}

export interface GraphicTemplate {
  id: number;
  name: string;
  type: GraphicType;
  fields: Record<string, string>;
  backgroundUrl: string | null;
  transition: TransitionType;
  createdAt: string;
  updatedAt: string;
}

export type MediaCategory = 'image' | 'video' | 'audio' | 'pdf' | 'background' | 'graphic';

export interface MediaAsset {
  id: number;
  name: string;
  originalName: string;
  filename: string;
  fileUrl: string;
  mimeType: string;
  category: MediaCategory;
  folder: string;
  fileSize: number;
  createdAt: string;
}

export type RundownSegmentType =
  | 'countdown'
  | 'graphic'
  | 'lyrics'
  | 'scripture'
  | 'presentation'
  | 'transition'
  | 'note';

export interface RundownSegment {
  id: number;
  serviceId: number;
  sortOrder: number;
  title: string;
  segmentType: RundownSegmentType;
  durationMinutes: number;
  notes: string;
  linkedId: number | null;
  linkedMeta: string | null;
}

export interface ServiceRundown {
  id: number;
  title: string;
  subtitle: string;
  serviceDate: string;
  theme: string;
  scripture: string;
  segments: RundownSegment[];
  createdAt: string;
  updatedAt: string;
}

export interface LivestreamLyricsStyle {
  fontFamily: 'Inter' | 'Playfair Display' | 'Cormorant Garamond' | 'Georgia' | 'system-ui';
  fontSize: number;
  fontWeight: 500 | 600 | 700;
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0..100
  borderRadius: number; // 0..32 px
  paddingX: number;
  paddingY: number;
  bottomMargin: number;
  align: 'center' | 'left' | 'right';
  backgroundStyle: 'pill' | 'bar' | 'transparent' | 'shadow';
  textShadow: boolean;
  borderOpacity: number; // 0..100
  maxLines: number;
  uppercase: boolean;
}

export interface SanctuaryLyricsStyle {
  fontFamily: 'Inter' | 'Playfair Display' | 'Cormorant Garamond' | 'Georgia' | 'system-ui';
  fontSize: number;
  textColor: string;
  align: 'center' | 'left' | 'right';
  backgroundColor: string;
  maxLines: number;
  uppercase: boolean;
}

export type StageDisplayMode = 'flow-2x2' | 'stanza-4' | 'scripture' | 'slides' | 'video-loop' | 'speaker';
export type StageBackgroundType = 'solid' | 'ambient' | 'media' | 'live-cam';
export type ProgramBackdropType = 'live-matte' | 'media' | 'solid';
export type ProgramBackdropMotif = 'none' | 'silk-waves' | 'horizon-rays' | 'studio-grid' | 'starlight';

export interface ProgramBackdropStyle {
  type: ProgramBackdropType;
  baseColor: string;
  accentColor: string;
  mediaUrl: string | null;
  mediaOpacity: number; // 10..100
  mediaBlur: number; // 0..20 px
  motif: ProgramBackdropMotif;
  motifOpacity: number; // 0..80
  accentBorders: boolean;
}

export interface StageDisplayStyle {
  mode: StageDisplayMode;
  headerTitle: string;
  showLogo: boolean;
  showSongTitle: boolean;
  showClock: boolean;
  fontFamily: 'Montserrat' | 'Inter' | 'Cormorant Garamond' | 'Playfair Display' | 'Georgia';
  fontSize: number; // 64..148 px on 1920x1080 reference stage
  lineHeight: number; // 1.05..1.45
  textColor: string;
  nextTextColor: string;
  uppercase: boolean;
  textShadow: boolean;
  backgroundType: StageBackgroundType;
  backgroundColor: string;
  backgroundMediaUrl: string | null;
  backgroundCamSlot: '1' | '2' | '3';
  backgroundOpacity: number; // 10..100 %
  backgroundBlur: number; // 0..24 px
  loopVideoUrl?: string | null;
  loopVideoMuted?: boolean;
  loopVideoFit?: 'cover' | 'contain';
}

export type LibraryEntity =
  | 'songs'
  | 'presentations'
  | 'scriptures'
  | 'graphics'
  | 'media'
  | 'services'
  | 'all';

export interface LibraryChangedEvent {
  entity: LibraryEntity;
  action: string;
  id?: number;
  ts: number;
}

export interface PeerSyncConfig {
  peerUrl: string;
  autoSync: boolean;
  intervalSec: number;
}

export interface PeerSyncStatus {
  peerUrl: string;
  autoSync: boolean;
  intervalSec: number;
  syncing: boolean;
  lastSyncAt: string | null;
  lastSyncOk: boolean | null;
  lastSyncMessage: string;
}

export interface ObsConfig {
  host: string;
  port: number;
  password: string;
  autoConnect: boolean;
}

export interface AppSettings {
  churchName: string;
  serviceTitle: string;
  manualLanIp: string;
  uiTheme: UiThemePreset;
  customAccentColor: string;
  lowerThirdStyle: LowerThirdStyle;
  scriptureStyle: ScriptureStyle;
  livestreamLyricsStyle: LivestreamLyricsStyle;
  sanctuaryLyricsStyle: SanctuaryLyricsStyle;
  stageDisplayStyle: StageDisplayStyle;
  programBackdropStyle?: ProgramBackdropStyle;
  obsConfig: ObsConfig;
  obsAudioSyncOffsets?: Record<string, number>;
  peerSync?: PeerSyncConfig;
}

export interface CameraChannelState {
  id: '1' | '2' | '3';
  name: string;
  streamUrl: string;
  zoom: number; // 1.0 .. 2.5
  panX: number; // -50 .. 50
  panY: number; // -50 .. 50
  glideMs: number; // 0 .. 1800ms smooth virtual PTZ transition
  mirror: boolean;
  rotation?: 0 | 90 | 180 | 270;
  autoTrack?: boolean;
}

export interface BroadcastState {
  emergencyBlank: boolean;
  graphicsHidden: boolean;
  moodTheme: MoodTheme;
  renderQuality: RenderQuality;
  channelBug: {
    visible: boolean;
    label: string;
    showLiveDot: boolean;
    position: 'top-left' | 'top-right';
    opacity: number;
  };
  ticker: {
    visible: boolean;
    label: string;
    items: string[];
    speed: 'slow' | 'normal' | 'fast';
  };
  qrOverlay: {
    visible: boolean;
    title: string;
    subtitle: string;
    url: string;
    position: 'bottom-right' | 'bottom-left';
  };
  sparkleBurstSeq: number;
  stageAlert: {
    visible: boolean;
    message: string;
    urgent: boolean;
  };
  videoLoop: {
    visible: boolean;
    assetId: number | null;
    title: string;
    fileUrl: string | null;
    loop: boolean;
    playing: boolean;
    muted: boolean;
    volume: number; // 0..1
    fit: 'cover' | 'contain';
  };
  cameras: {
    activeId: '1' | '2' | '3';
    channels: Record<'1' | '2' | '3', CameraChannelState>;
    autoDirector?: {
      enabled: boolean;
      intervalSec: number;
      includeSplit: boolean;
      gentleMotion: boolean;
    };
  };
  programLayout: ProgramLayoutMode;
  programTransitionMode?: 'morph' | 'cut';
  lyrics: {
    visible: boolean;
    blank: boolean;
    songId: number | null;
    songTitle: string;
    artist: string;
    sectionLabel: string;
    livestreamSlideIndex: number;
    livestreamLines: string[];
    nextLivestreamLines: string[];
    livestreamTotalSlides: number;
    sanctuarySlideIndex: number;
    sanctuaryLines: string[];
    sanctuaryTotalSlides: number;
  };
  presentation: {
    visible: boolean;
    presentationId: number | null;
    title: string;
    fileUrl: string | null;
    format?: 'pdf' | 'pptx';
    currentPage: number;
    totalPages: number;
    blackScreen: boolean;
    tweak: SlideTweak | null;
    pptxSlide?: PptxSlideData | null;
  };
  scripture: {
    visible: boolean;
    reference: string;
    book: string;
    chapter: number;
    verseRange: string;
    translation: string;
    text: string;
    displayMode: 'lower-third' | 'fullscreen';
    bilingual?: boolean;
    secondaryTranslation?: string;
    secondaryReference?: string;
    secondaryText?: string;
  };
  graphics: {
    visible: boolean;
    templateId: number | null;
    name: string;
    type: GraphicType;
    fields: Record<string, string>;
    backgroundUrl: string | null;
    transition: TransitionType;
    transitionSeq: number;
  };
  transitionOverlay: {
    active: boolean;
    type: TransitionType;
    title: string;
    subtitle: string;
    eyebrow: string;
    artworkUrl: string | null;
    accentColor: string;
    triggeredAt: number;
    durationMs: number;
  };
  countdown: {
    visible: boolean;
    status: 'idle' | 'running' | 'paused' | 'completed';
    durationSeconds: number;
    remainingSeconds: number;
    targetEndTime: number | null;
    heading: string;
    subheading: string;
    completionMessage: string;
    autoTransitionGraphicId: number | null;
    autoHideOnComplete: boolean;
    lastAutoTriggeredName: string | null;
    backgroundUrl: string | null;
    slideshowEnabled?: boolean;
    slideshowUrls?: string[];
    slideshowIntervalSec?: number;
  };
  bgMusic?: {
    playing: boolean;
    title: string;
    fileUrl: string | null;
    volume: number; // 0..100
    loop: boolean;
    autoStartWithCountdown: boolean;
    fadeOutOnCountdownEnd: boolean;
    fadeOutSeq: number;
  };
  rundown: {
    activeServiceId: number | null;
    activeSegmentId: number | null;
  };
  updatedAt: number;
}

export interface ObsSceneSource {
  sceneItemId: number;
  sourceName: string;
  sceneItemEnabled: boolean;
  inputKind?: string | null;
}

export interface ObsAudioInput {
  inputName: string;
  inputMuted: boolean;
  inputVolumeDb: number;
  inputSyncOffsetMs?: number;
}

export interface ObsStatus {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  obsVersion: string | null;
  obsWebSocketVersion: string | null;
  currentScene: string | null;
  scenes: string[];
  sources: ObsSceneSource[];
  audioInputs: ObsAudioInput[];
  streaming: boolean;
  streamTimecode: string;
  recording: boolean;
  recordTimecode: string;
  lastCheckedAt: number;
}

export interface NetworkInfo {
  port: number;
  httpsPort?: number;
  hostname: string;
  lanAddresses: Array<{ name: string; address: string }>;
  manualLanIp: string;
  preferredLanIp: string;
  localBaseUrl: string;
  lanBaseUrl: string;
  lanHttpsUrl?: string;
  obsInstalled: boolean;
}

export interface LogEntry {
  id: number;
  level: 'info' | 'warn' | 'error';
  module: string;
  message: string;
  createdAt: string;
}

// --- Church Reels & Highlight Studio ---
export type ReelOrientation = '9:16' | '4:5' | '1:1' | '16:9';
export type ReelAudioPreset = 'sermon-clarity' | 'worship-full' | 'raw';
export type ReelSubtitleStyle =
  | 'cinema-small-caps'
  | 'bold-modern'
  | 'editorial-serif'
  | 'minimal-pill'
  | 'worship-center';
export type ReelCameraMode =
  | 'square-letterbox'
  | 'dynamic-3-angle'
  | 'dual-stack'
  | 'center-tight'
  | 'center-medium'
  | 'full-fit';
export type ReelIntroStyle = 'church-crest' | 'editorial-title' | 'none';
export type ReelOutroStyle = 'church-invite' | 'scripture-card' | 'none';
export type ReelColorGrade = 'moody-sermon' | 'warm-sanctuary' | 'clean-broadcast' | 'natural';
export type ReelHighlightKind = 'sermon-wisdom' | 'worship-peak' | 'manual' | 'scripture';

export interface ReelSubtitleCue {
  id: string;
  startSec: number; // relative to clip start (0..clipDuration)
  endSec: number;
  text: string;
}

export interface ReelHighlightMarker {
  id: number;
  sourceFileUrl: string;
  timestampSec: number;
  durationSec: number;
  kind: ReelHighlightKind;
  label: string;
  quote: string;
  score: number; // 0..100
  createdAt: string;
}

export interface ReelProject {
  id: number;
  title: string;
  sourceFileUrl: string;
  outputUrl: string;
  filename: string;
  orientation: ReelOrientation;
  startSec: number;
  endSec: number;
  audioPreset: ReelAudioPreset;
  cameraMode: ReelCameraMode;
  subtitleStyle: ReelSubtitleStyle;
  fileSize: number;
  createdAt: string;
}

export interface ReelEngineStatus {
  ffmpegAvailable: boolean;
  ffmpegVersion: string | null;
  ffmpegPath: string | null;
}

export interface ReelBrandingStyle {
  showLogoWatermark: boolean;
  logoUrl: string; // '/brand/new-life-logo.png' or '/media/files/...'
  logoPosition: 'top-left' | 'top-right' | 'top-center' | 'bottom-left' | 'bottom-right';
  logoSize: number; // 48..220 px
  logoOpacity: number; // 15..100 %
  logoMargin: number; // 20..120 px
  headerTextColor: string;
  headerBgColor: string;
  headerBgOpacity: number; // 0..100 %
  headerFontSize: number; // 24..52 px
  subtitleTextColor: string;
  subtitleBgColor: string;
  subtitleBgOpacity: number; // 0..100 %
  subtitleFontSize: number; // 40..92 px
  subtitlePosition: 'bottom' | 'center' | 'top';
  showProgressBar: boolean;
  accentColor: string;
}

export interface AnalyzedMediaResult {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  audioChannels: number;
  audioSampleRate: number;
  peakLufs?: number;
  warning?: string;
  highlights: Array<{
    startSec: number;
    endSec: number;
    peakSec: number;
    kind: ReelHighlightKind;
    label: string;
    score: number;
    avgLufs: number;
  }>;
}
