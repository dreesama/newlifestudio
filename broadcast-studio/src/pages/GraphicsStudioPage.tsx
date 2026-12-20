import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  EyeOff,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Music,
  Palette,
  Play,
  Plus,
  QrCode,
  Radio,
  Save,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  BroadcastState,
  GraphicTemplate,
  GraphicType,
  LowerThirdStyle,
  LowerThirdVariant,
  MediaAsset,
  RenderQuality,
  TransitionType,
} from '../../shared/types';
import { apiJson, apiUpload } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import {
  applyGraphicDesignPatch,
  extractGraphicDesign,
  GRAPHIC_FONT_OPTIONS,
  GRAPHIC_LAYOUT_OPTIONS,
  GRAPHIC_LOOK_PRESETS,
  type GraphicDesignConfig,
  type GraphicFontChoice,
} from '../lib/graphicStyle';
import { GraphicsCanvas } from '../components/GraphicsCanvas';
import { ThreeStingerOverlay } from '../components/ThreeStingerOverlay';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface GraphicsStudioPageProps {
  state: BroadcastState;
  settings: AppSettings | null;
  emit: (event: string, payload?: unknown) => void;
}

const GRAPHIC_TYPE_LABELS: Record<GraphicType, string> = {
  welcome: 'Welcome Screen',
  opening: 'Service Opening',
  announcement: 'Announcement',
  speaker: 'Speaker Lower Third',
  'lower-third': 'General Lower Third',
  'sermon-title': 'Sermon Title',
  offering: 'Offering',
  closing: 'Closing Screen',
  message: 'Full-Screen Message',
  'award-recognition': 'Recognition',
};

const QUICK_CREATE_PRESETS: Array<{
  label: string;
  desc: string;
  type: GraphicType;
  fields: Record<string, string>;
}> = [
  {
    label: 'Announcement',
    desc: 'Editorial split or full-bleed',
    type: 'announcement',
    fields: {
      eventName: 'CHURCH ANNOUNCEMENT',
      announcementTitle: 'Upcoming Fellowship',
      announcementDescription: 'Join our church family immediately after the service for fellowship and refreshments.',
      eventDate: 'This Sunday • After Service',
      _layout: 'editorial-left',
      _font: 'montserrat',
    },
  },
  {
    label: 'Lower Broadcast Band',
    desc: 'Transparent over live camera',
    type: 'announcement',
    fields: {
      eventName: 'LIVE UPDATE',
      announcementTitle: 'Midweek Prayer & Worship Night',
      announcementDescription: 'Wednesday at 7:00 PM in the Main Sanctuary',
      eventDate: 'Wed • 7:00 PM',
      _layout: 'lower-banner',
      _font: 'montserrat',
    },
  },
  {
    label: 'Sermon Title',
    desc: 'Unboxed cinema title screen',
    type: 'sermon-title',
    fields: {
      eventName: 'SUNDAY MESSAGE',
      sermonTitle: 'Grace Upon Grace',
      scriptureReference: 'John 1:16',
      speakerName: 'Pastor',
      _layout: 'cinema-center',
      _font: 'serif',
    },
  },
  {
    label: 'Welcome Screen',
    desc: 'Bold editorial greeting',
    type: 'welcome',
    fields: {
      eventName: 'NEW LIFE CHURCH',
      sermonTitle: 'Welcome Home',
      tagline: 'We are glad you are worshipping with us today.',
      eventDate: 'Sunday Worship Service',
      _layout: 'editorial-left',
      _font: 'montserrat',
    },
  },
  {
    label: 'Offering Screen',
    desc: 'High-impact LED stage layout',
    type: 'offering',
    fields: {
      eventName: 'TITHES & OFFERINGS',
      announcementTitle: 'Giving With Joy',
      announcementDescription: 'Every gift supports the mission and outreach of New Life Church.',
      scriptureReference: '2 Corinthians 9:7',
      _layout: 'bold-impact',
      _font: 'display',
      _uppercaseTitle: '1',
    },
  },
  {
    label: 'Speaker Lower Third',
    desc: 'Name & title over camera',
    type: 'speaker',
    fields: {
      speakerName: 'Pastor Name',
      speakerTitle: 'Senior Pastor',
      sermonTitle: 'Sunday Message',
    },
  },
  {
    label: 'General Lower Third',
    desc: 'Simple transparent bar',
    type: 'lower-third',
    fields: {
      speakerName: 'Worship Team',
      speakerTitle: 'New Life Church',
    },
  },
  {
    label: 'Closing Screen',
    desc: 'Clean benediction screen',
    type: 'closing',
    fields: {
      churchName: 'NEW LIFE CHURCH',
      eventName: 'Thank You for Worshipping With Us',
      tagline: 'Go in peace and share the love of Christ.',
      scriptureReference: 'Numbers 6:24–26',
      _layout: 'cinema-center',
      _font: 'serif',
    },
  },
];

interface FieldSpec {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
}

function getFieldsForType(type: GraphicType): FieldSpec[] {
  if (type === 'speaker') {
    return [
      { key: 'speakerName', label: 'Speaker Name', placeholder: 'e.g. Pastor Juan Dela Cruz' },
      { key: 'speakerTitle', label: 'Role / Title', placeholder: 'e.g. Senior Pastor' },
      { key: 'sermonTitle', label: 'Eyebrow Label (Optional)', placeholder: 'e.g. Sunday Message' },
    ];
  }
  if (type === 'lower-third') {
    return [
      { key: 'speakerName', label: 'Primary Line', placeholder: 'e.g. Worship Team' },
      { key: 'speakerTitle', label: 'Secondary Line', placeholder: 'e.g. New Life Church' },
    ];
  }
  if (type === 'announcement' || type === 'offering' || type === 'message') {
    return [
      { key: 'eventName', label: 'Small Category Label (Optional)', placeholder: 'e.g. ANNOUNCEMENT' },
      { key: 'announcementTitle', label: 'Main Headline', placeholder: 'Short, bold headline' },
      {
        key: 'announcementDescription',
        label: 'Message Body',
        placeholder: 'Keep concise (1–2 sentences) for readability',
        multiline: true,
      },
      { key: 'eventDate', label: 'Date / Time / Venue (Optional)', placeholder: 'e.g. Sunday • 10:00 AM' },
      { key: 'scriptureReference', label: 'Scripture Reference (Optional)', placeholder: 'e.g. 2 Corinthians 9:7' },
    ];
  }
  if (type === 'sermon-title') {
    return [
      { key: 'eventName', label: 'Series / Category (Optional)', placeholder: 'e.g. SUNDAY MESSAGE' },
      { key: 'sermonTitle', label: 'Sermon Title', placeholder: 'Main message title' },
      { key: 'tagline', label: 'Subtitle / Key Thought (Optional)', multiline: true },
      { key: 'scriptureReference', label: 'Scripture Reference', placeholder: 'e.g. John 1:14' },
      { key: 'speakerName', label: 'Preacher Name (Optional)', placeholder: 'e.g. Pastor Name' },
    ];
  }
  if (type === 'award-recognition') {
    return [
      { key: 'sermonTitle', label: 'Award / Recognition Label', placeholder: 'e.g. APPRECIATION' },
      { key: 'speakerName', label: 'Honoree Name', placeholder: 'Recipient name' },
      { key: 'speakerTitle', label: 'Citation / Description', multiline: true },
      { key: 'eventName', label: 'Event (Optional)', placeholder: 'e.g. Church Fellowship' },
    ];
  }
  if (type === 'closing') {
    return [
      { key: 'churchName', label: 'Small Top Label (Optional)', placeholder: 'e.g. NEW LIFE CHURCH' },
      { key: 'eventName', label: 'Closing Headline', placeholder: 'e.g. Thank You for Worshipping With Us' },
      { key: 'tagline', label: 'Blessing / Message', multiline: true },
      { key: 'scriptureReference', label: 'Scripture / Next Service (Optional)' },
    ];
  }
  // welcome / opening
  return [
    { key: 'eventName', label: 'Top Label (Optional)', placeholder: 'e.g. NEW LIFE CHURCH' },
    { key: 'sermonTitle', label: 'Main Headline', placeholder: 'e.g. Welcome Home' },
    { key: 'tagline', label: 'Subtitle / Welcome Line', multiline: true },
    { key: 'scriptureReference', label: 'Scripture Reference (Optional)' },
    { key: 'eventDate', label: 'Date / Service Time (Optional)' },
  ];
}

export const GraphicsStudioPage: React.FC<GraphicsStudioPageProps> = ({
  state,
  settings,
  emit,
}) => {
  const { pushToast } = useToast();
  const [subTab, setSubTab] = useState<'templates' | 'stingers' | 'overlays'>('templates');
  const [editorTab, setEditorTab] = useState<'content' | 'design'>('content');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'fullscreen' | 'lower-third'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const [templates, setTemplates] = useState<GraphicTemplate[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<GraphicTemplate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GraphicTemplate | null>(null);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);

  // Editable Stinger Composer
  const [stingerType, setStingerType] = useState<TransitionType>('curtain-wipe');
  const [stingerEyebrow, setStingerEyebrow] = useState('New Life Church');
  const [stingerTitle, setStingerTitle] = useState('Sunday Worship');
  const [stingerSubtitle, setStingerSubtitle] = useState('');
  const [stingerDuration, setStingerDuration] = useState(4200);
  const [stingerArtwork, setStingerArtwork] = useState<string>('');
  const [previewStingerKey, setPreviewStingerKey] = useState(0);
  const [previewStingerActive, setPreviewStingerActive] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  const playLocalStingerPreview = (overrideDur?: number) => {
    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    setPreviewStingerActive(false);
    const dur = overrideDur ?? stingerDuration;
    window.setTimeout(() => {
      setPreviewStingerKey((k) => k + 1);
      setPreviewStingerActive(true);
    }, 35);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewStingerActive(false);
    }, dur + 180);
  };

  // Overlays state
  const [bugLabel, setBugLabel] = useState(state.channelBug.label);
  const [tickerText, setTickerText] = useState(state.ticker.items.join(' | '));
  const [qrTitle, setQrTitle] = useState(state.qrOverlay.title);
  const [qrSubtitle, setQrSubtitle] = useState(state.qrOverlay.subtitle);
  const [qrUrl, setQrUrl] = useState(state.qrOverlay.url);

  const ltStyle: LowerThirdStyle = settings?.lowerThirdStyle ?? {
    variant: 'editorial',
    accentColor: '#D4B074',
    backgroundColor: '#111113',
    backgroundOpacity: 92,
    textColor: '#F7F5F2',
    borderRadius: 4,
    showLogo: true,
    position: 'left',
    fontFamily: 'sans',
  };

  const loadAll = async () => {
    try {
      const [tpls, assets] = await Promise.all([
        apiJson<GraphicTemplate[]>('/api/graphics'),
        apiJson<MediaAsset[]>('/api/media'),
      ]);
      setTemplates(tpls);
      setMedia(assets);
      if (tpls.length > 0 && selectedId === null) {
        setSelectedId(tpls[0].id);
        setDraft(structuredClone(tpls[0]));
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useLibrarySync(['graphics', 'media'], () => {
    void loadAll();
  });

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      const isLt = tpl.type === 'lower-third' || tpl.type === 'speaker';
      if (libraryFilter === 'lower-third' && !isLt) return false;
      if (libraryFilter === 'fullscreen' && isLt) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hit =
          tpl.name.toLowerCase().includes(q) ||
          (GRAPHIC_TYPE_LABELS[tpl.type] || '').toLowerCase().includes(q) ||
          Object.values(tpl.fields || {}).some((v) => String(v).toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [templates, libraryFilter, searchQuery]);

  const updateLowerThirdStyle = async (patch: Partial<LowerThirdStyle>) => {
    await apiJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        lowerThirdStyle: { ...ltStyle, ...patch },
      }),
    });
  };

  const updateDraftDesign = (patch: Partial<GraphicDesignConfig>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      fields: applyGraphicDesignPatch(draft.fields, patch),
    });
  };

  const isDraftCurrentlyLive = Boolean(
    draft && state.graphics.visible && state.graphics.templateId === draft.id
  );

  const handleSaveTemplate = async (alsoPushLive = false) => {
    if (!draft) return;
    const updated = await apiJson<GraphicTemplate>(`/api/graphics/${draft.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: draft.name,
        type: draft.type,
        fields: draft.fields,
        backgroundUrl: draft.backgroundUrl,
        transition: draft.transition,
      }),
    });
    setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setDraft(structuredClone(updated));
    if (alsoPushLive || isDraftCurrentlyLive) {
      emit('broadcast:graphicLive', {
        id: updated.id,
        name: updated.name,
        type: updated.type,
        fields: updated.fields,
        backgroundUrl: updated.backgroundUrl,
        transition: updated.transition,
      });
      pushToast({ type: 'success', message: `Saved & updated live: "${updated.name}".` });
    } else {
      pushToast({ type: 'success', message: `Saved "${updated.name}".` });
    }
  };

  const handleCreateFromPreset = async (preset: (typeof QUICK_CREATE_PRESETS)[number]) => {
    setShowCreateMenu(false);
    const created = await apiJson<GraphicTemplate>('/api/graphics', {
      method: 'POST',
      body: JSON.stringify({
        name: preset.label,
        type: preset.type,
        fields: preset.fields,
        backgroundUrl: null,
        transition: 'fade',
      }),
    });
    await loadAll();
    setSelectedId(created.id);
    setDraft(structuredClone(created));
    setEditorTab('content');
    pushToast({ type: 'success', message: `Created "${created.name}".` });
  };

  const handleDuplicateTemplate = async () => {
    if (!draft) return;
    const created = await apiJson<GraphicTemplate>('/api/graphics', {
      method: 'POST',
      body: JSON.stringify({
        name: `${draft.name} (Copy)`,
        type: draft.type,
        fields: draft.fields,
        backgroundUrl: draft.backgroundUrl,
        transition: draft.transition,
      }),
    });
    await loadAll();
    setSelectedId(created.id);
    setDraft(structuredClone(created));
    pushToast({ type: 'success', message: `Duplicated "${draft.name}".` });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await apiJson(`/api/graphics/${id}`, { method: 'DELETE' });
    const remaining = templates.filter((t) => t.id !== id);
    setTemplates(remaining);
    if (remaining[0]) {
      setSelectedId(remaining[0].id);
      setDraft(structuredClone(remaining[0]));
    } else {
      setSelectedId(null);
      setDraft(null);
    }
  };

  const handleUploadBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    setUploadingBg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', file.type.startsWith('video/') ? 'video' : 'background');
      fd.append('folder', 'Graphics Backgrounds');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setMedia((prev) => [asset, ...prev]);
      setDraft({ ...draft, backgroundUrl: asset.fileUrl });
      pushToast({ type: 'success', message: `Background "${asset.name}" applied.` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Background upload failed.' });
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  const handleUploadGraphicAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    setUploadingAudio(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'audio');
      fd.append('folder', 'Graphic Audio');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setMedia((prev) => [asset, ...prev]);
      setDraft({
        ...draft,
        fields: {
          ...draft.fields,
          _audioUrl: asset.fileUrl,
          _audioVolume: draft.fields._audioVolume || '70',
          _audioLoop: draft.fields._audioLoop ?? '1',
        },
      });
      pushToast({ type: 'success', message: `Attached audio "${asset.name}" to this graphic.` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Audio upload failed.' });
    } finally {
      setUploadingAudio(false);
      e.target.value = '';
    }
  };

  const takeDraftLive = async () => {
    if (!draft) return;
    await handleSaveTemplate(true);
  };

  const fireCustomStinger = () => {
    emit('broadcast:transition', {
      type: stingerType,
      eyebrow: stingerEyebrow,
      title: stingerTitle,
      subtitle: stingerSubtitle,
      artworkUrl: stingerArtwork || null,
      accentColor: ltStyle.accentColor,
      durationMs: stingerDuration,
    });
    pushToast({ type: 'info', message: `Triggered ${stingerType} stinger.` });
  };

  const isLowerThirdSelected = draft?.type === 'lower-third' || draft?.type === 'speaker';
  const draftDesign = draft
    ? extractGraphicDesign(draft.fields, draft.type, Boolean(draft.backgroundUrl), ltStyle.accentColor)
    : null;
  const isTransparentPreview = Boolean(
    isLowerThirdSelected || draftDesign?.layout === 'lower-banner'
  );
  const fieldSpecs = draft ? getFieldsForType(draft.type) : [];

  return (
    <div className="h-full flex flex-col">
      {/* Clean Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel">
        <div className="flex items-center gap-4">
          <h1 className="text-base font-semibold text-studio-ink">Graphics</h1>
          <div className="flex items-center gap-1 bg-studio-app p-1 rounded border border-studio text-xs">
            {[
              { id: 'templates', label: 'Graphics & Lower Thirds' },
              { id: 'stingers', label: 'Stingers' },
              { id: 'overlays', label: 'Live Overlays' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`px-3 py-1 rounded font-medium cursor-pointer transition-colors ${
                  subTab === t.id ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          {subTab === 'templates' && (
            <div className="relative">
              <button
                onClick={() => setShowCreateMenu((v) => !v)}
                className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Graphic
              </button>
              {showCreateMenu && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setShowCreateMenu(false)} />
                  <div className="absolute right-0 mt-1.5 w-72 studio-rack rounded-lg shadow-2xl p-1.5 z-40 grid grid-cols-1 gap-0.5">
                    {QUICK_CREATE_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => void handleCreateFromPreset(p)}
                        className="w-full text-left px-3 py-2 rounded hover:bg-studio-surface transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-studio-ink">{p.label}</div>
                        <div className="text-[10px] text-studio-muted">{p.desc}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          <button
            onClick={() => emit('broadcast:graphicHide')}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" /> Clear Graphic
          </button>
          <a
            href="/graphics/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs"
          >
            /graphics/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* TAB 1: PRODUCTION GRAPHICS & LOWER THIRDS */}
      {subTab === 'templates' && (
        <ModularWorkspace
          workspaceId="graphics"
          className="flex-1 min-h-0"
          panels={[
            {
              id: 'templates',
              title: 'Library',
              defaultWeight: 25,
              minWeight: 18,
              content: (
                <div className="h-full bg-studio-panel flex flex-col min-h-0">
                  {/* Search + Category Filter */}
                  <div className="p-3 border-b border-studio space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-studio-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search graphics..."
                        className="studio-input w-full pl-8 pr-2.5 py-1.5 rounded text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
                      {(
                        [
                          ['all', 'All'],
                          ['fullscreen', 'Screens'],
                          ['lower-third', 'Lower 3rds'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => setLibraryFilter(id)}
                          className={`py-1 rounded font-medium cursor-pointer ${
                            libraryFilter === id ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Visual Thumbnail Template Cards */}
                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                    {filteredTemplates.map((tpl) => {
                      const isSel = tpl.id === selectedId;
                      const isLive = state.graphics.visible && state.graphics.templateId === tpl.id;
                      const tplDesign =
                        tpl.type !== 'lower-third' && tpl.type !== 'speaker'
                          ? extractGraphicDesign(tpl.fields, tpl.type, Boolean(tpl.backgroundUrl), ltStyle.accentColor)
                          : null;
                      return (
                        <div
                          key={tpl.id}
                          onClick={() => {
                            setSelectedId(tpl.id);
                            setDraft(structuredClone(tpl));
                          }}
                          className={`rounded-lg border p-2 cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-studio-surface border-studio-accent'
                              : 'bg-studio-app border-studio hover:border-white/20'
                          }`}
                          style={isSel ? { borderColor: 'var(--studio-accent)' } : undefined}
                        >
                          {/* Live miniature 16:9 thumbnail */}
                          <div className="relative aspect-video w-full rounded overflow-hidden border border-white/10 bg-black mb-2">
                            <GraphicsCanvas
                              type={tpl.type}
                              fields={tpl.fields}
                              backgroundUrl={tpl.backgroundUrl}
                              transition="none"
                              lowerThirdStyle={ltStyle}
                              thumbnailMode
                            />
                            {isLive && (
                              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-xs text-[9px] font-bold bg-[#e53935] text-white shadow">
                                ON AIR
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <span className="text-xs font-medium text-studio-ink truncate">{tpl.name}</span>
                            <span className="text-[10px] text-studio-muted shrink-0">
                              {tplDesign
                                ? GRAPHIC_LAYOUT_OPTIONS.find((l) => l.id === tplDesign.layout)?.label ||
                                  GRAPHIC_TYPE_LABELS[tpl.type]
                                : 'Lower 3rd'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {filteredTemplates.length === 0 && (
                      <div className="py-10 text-center text-xs text-studio-muted">
                        No matching graphics.
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
            {
              id: 'editor',
              title: 'Inspector',
              defaultWeight: 33,
              minWeight: 24,
              content: (
                <div className="h-full bg-studio-app flex flex-col overflow-hidden">
                  {draft ? (
                    <>
                      {/* Content | Design Sub-Tab Header */}
                      <div className="px-3.5 py-2.5 border-b border-studio bg-studio-panel flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-xs">
                          <button
                            onClick={() => setEditorTab('content')}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded cursor-pointer ${
                              editorTab === 'content'
                                ? 'btn-primary font-semibold'
                                : 'text-studio-muted hover:text-studio-ink'
                            }`}
                          >
                            <Type className="w-3.5 h-3.5" /> Content
                          </button>
                          <button
                            onClick={() => setEditorTab('design')}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded cursor-pointer ${
                              editorTab === 'design'
                                ? 'btn-primary font-semibold'
                                : 'text-studio-muted hover:text-studio-ink'
                            }`}
                          >
                            <Palette className="w-3.5 h-3.5" /> Design
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => void handleSaveTemplate(false)}
                            className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs cursor-pointer"
                            title="Save changes"
                          >
                            <Save className="w-3.5 h-3.5" /> Save
                          </button>
                          <button
                            onClick={() => void handleDuplicateTemplate()}
                            className="btn-surface p-1.5 rounded text-studio-muted hover:text-studio-ink cursor-pointer"
                            title="Duplicate graphic"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(draft)}
                            className="btn-surface p-1.5 rounded text-studio-muted hover:text-red-400 cursor-pointer"
                            title="Delete graphic"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* CONTENT TAB */}
                      {editorTab === 'content' && (
                        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                          <label className="block">
                            <span className="text-[11px] text-studio-muted">Graphic Name</span>
                            <input
                              type="text"
                              value={draft.name}
                              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                              className="studio-input mt-1 w-full px-3 py-2 rounded"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="block">
                              <span className="text-[11px] text-studio-muted">Category</span>
                              <select
                                value={draft.type}
                                onChange={(e) => setDraft({ ...draft, type: e.target.value as GraphicType })}
                                className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                              >
                                {Object.entries(GRAPHIC_TYPE_LABELS).map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-[11px] text-studio-muted">Transition</span>
                              <select
                                value={draft.transition}
                                onChange={(e) => setDraft({ ...draft, transition: e.target.value as TransitionType })}
                                className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                              >
                                <option value="fade">Fade</option>
                                <option value="dissolve">Dissolve</option>
                                <option value="none">Instant Cut</option>
                              </select>
                            </label>
                          </div>

                          <div className="space-y-2.5 pt-2 border-t border-studio">
                            {fieldSpecs.map((field) => (
                              <label key={field.key} className="block">
                                <span className="text-[11px] text-studio-muted">{field.label}</span>
                                {field.multiline ? (
                                  <textarea
                                    rows={3}
                                    value={draft.fields[field.key] || ''}
                                    placeholder={field.placeholder}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        fields: { ...draft.fields, [field.key]: e.target.value },
                                      })
                                    }
                                    className="studio-input mt-1 w-full p-2.5 rounded"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={draft.fields[field.key] || ''}
                                    placeholder={field.placeholder}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        fields: { ...draft.fields, [field.key]: e.target.value },
                                      })
                                    }
                                    className="studio-input mt-1 w-full px-3 py-2 rounded"
                                  />
                                )}
                              </label>
                            ))}
                          </div>

                          {/* Background Picker + Inline Upload (Full-Screen Graphics) */}
                          {!isLowerThirdSelected && draftDesign?.layout !== 'lower-banner' && (
                            <div className="pt-2 border-t border-studio space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-studio-muted flex items-center gap-1.5">
                                  <ImageIcon className="w-3.5 h-3.5 text-studio-accent" /> Background Media
                                </span>
                                <button
                                  onClick={() => bgUploadRef.current?.click()}
                                  disabled={uploadingBg}
                                  className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                                >
                                  <Upload className="w-3 h-3" />
                                  {uploadingBg ? 'Uploading...' : 'Upload Photo / Video'}
                                </button>
                                <input
                                  ref={bgUploadRef}
                                  type="file"
                                  accept="image/*,video/mp4,video/webm,video/quicktime"
                                  className="hidden"
                                  onChange={handleUploadBackground}
                                />
                              </div>
                              <select
                                value={draft.backgroundUrl || ''}
                                onChange={(e) => setDraft({ ...draft, backgroundUrl: e.target.value || null })}
                                className="studio-input w-full px-2.5 py-2 rounded"
                              >
                                <option value="">None (Clean Studio Matte / Ambient)</option>
                                {media
                                  .filter((m) => ['image', 'background', 'video'].includes(m.category))
                                  .map((m) => (
                                    <option key={m.id} value={m.fileUrl}>
                                      {m.category === 'video' ? `[Video Loop] ${m.name}` : m.name}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          )}

                          {/* Optional Audio / Instrumental Track Attached to This Graphic */}
                          <div className="pt-2 border-t border-studio space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-studio-muted flex items-center gap-1.5">
                                <Music className="w-3.5 h-3.5 text-studio-accent" /> Background Audio / Music (Optional)
                              </span>
                              <button
                                onClick={() => audioUploadRef.current?.click()}
                                disabled={uploadingAudio}
                                className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                              >
                                <Upload className="w-3 h-3" />
                                {uploadingAudio ? 'Uploading...' : 'Upload MP3 / WAV'}
                              </button>
                              <input
                                ref={audioUploadRef}
                                type="file"
                                accept=".mp3,.wav,.ogg,.m4a,audio/*"
                                className="hidden"
                                onChange={handleUploadGraphicAudio}
                              />
                            </div>
                            <select
                              value={draft.fields._audioUrl || ''}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  fields: {
                                    ...draft.fields,
                                    _audioUrl: e.target.value,
                                    _audioVolume: draft.fields._audioVolume || '70',
                                    _audioLoop: draft.fields._audioLoop ?? '1',
                                  },
                                })
                              }
                              className="studio-input w-full px-2.5 py-2 rounded"
                            >
                              <option value="">None (Silent Graphic)</option>
                              {media
                                .filter((m) => m.category === 'audio')
                                .map((m) => (
                                  <option key={m.id} value={m.fileUrl}>
                                    {m.name}
                                  </option>
                                ))}
                            </select>
                            {draft.fields._audioUrl && (
                              <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-studio-muted">
                                <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={Number(draft.fields._audioVolume ?? 70)}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        fields: { ...draft.fields, _audioVolume: e.target.value },
                                      })
                                    }
                                    className="flex-1"
                                  />
                                  <span className="font-mono w-8 text-right">
                                    {Number(draft.fields._audioVolume ?? 70)}%
                                  </span>
                                </div>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                                  <input
                                    type="checkbox"
                                    checked={draft.fields._audioLoop !== '0'}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        fields: { ...draft.fields, _audioLoop: e.target.checked ? '1' : '0' },
                                      })
                                    }
                                  />
                                  Loop while live
                                </label>
                              </div>
                            )}
                            <div className="text-[10px] text-studio-muted">
                              Fades in automatically when this graphic goes live; fades out smoothly when hidden.
                            </div>
                          </div>
                        </div>
                      )}

                      {/* DESIGN TAB — Full Per-Graphic Art Direction */}
                      {editorTab === 'design' && (
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                          {isLowerThirdSelected ? (
                            /* LOWER THIRD DESIGN CONTROLS */
                            <div className="space-y-3">
                              <div className="text-[11px] font-semibold text-studio-ink flex items-center gap-1.5">
                                <Sliders className="w-3.5 h-3.5 text-studio-accent" /> Broadcast Lower Third Style
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted">Variant</span>
                                  <select
                                    value={ltStyle.variant}
                                    onChange={(e) =>
                                      updateLowerThirdStyle({ variant: e.target.value as LowerThirdVariant })
                                    }
                                    className="studio-input mt-1 w-full px-2 py-1.5 rounded text-xs"
                                  >
                                    <option value="editorial">Architectural Matte</option>
                                    <option value="frosted">Frosted Broadcast</option>
                                    <option value="clean-line">Clean Minimal Line</option>
                                    <option value="pill">Split Broadcast Tag</option>
                                  </select>
                                </label>
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted">Position</span>
                                  <select
                                    value={ltStyle.position}
                                    onChange={(e) =>
                                      updateLowerThirdStyle({
                                        position: e.target.value as LowerThirdStyle['position'],
                                      })
                                    }
                                    className="studio-input mt-1 w-full px-2 py-1.5 rounded text-xs"
                                  >
                                    <option value="left">Bottom Left</option>
                                    <option value="center">Bottom Center</option>
                                    <option value="right">Bottom Right</option>
                                  </select>
                                </label>
                              </div>

                              <div className="grid grid-cols-3 gap-2">
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted">Accent</span>
                                  <input
                                    type="color"
                                    value={ltStyle.accentColor}
                                    onChange={(e) => updateLowerThirdStyle({ accentColor: e.target.value })}
                                    className="mt-1 w-full h-8 rounded cursor-pointer bg-transparent border border-studio"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted">Background</span>
                                  <input
                                    type="color"
                                    value={ltStyle.backgroundColor}
                                    onChange={(e) => updateLowerThirdStyle({ backgroundColor: e.target.value })}
                                    className="mt-1 w-full h-8 rounded cursor-pointer bg-transparent border border-studio"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted">Text Color</span>
                                  <input
                                    type="color"
                                    value={ltStyle.textColor}
                                    onChange={(e) => updateLowerThirdStyle({ textColor: e.target.value })}
                                    className="mt-1 w-full h-8 rounded cursor-pointer bg-transparent border border-studio"
                                  />
                                </label>
                              </div>

                              <div className="grid grid-cols-2 gap-2.5">
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted flex justify-between">
                                    <span>Opacity</span>
                                    <span className="font-mono">{ltStyle.backgroundOpacity}%</span>
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={ltStyle.backgroundOpacity}
                                    onChange={(e) =>
                                      updateLowerThirdStyle({ backgroundOpacity: Number(e.target.value) })
                                    }
                                    className="w-full mt-1"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-[10px] text-studio-muted flex justify-between">
                                    <span>Corners</span>
                                    <span className="font-mono">{ltStyle.borderRadius}px</span>
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={24}
                                    value={ltStyle.borderRadius}
                                    onChange={(e) =>
                                      updateLowerThirdStyle({ borderRadius: Number(e.target.value) })
                                    }
                                    className="w-full mt-1"
                                  />
                                </label>
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <label className="inline-flex items-center gap-1.5 text-xs text-studio-ink cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={ltStyle.showLogo}
                                    onChange={(e) => updateLowerThirdStyle({ showLogo: e.target.checked })}
                                  />
                                  Show Church Logo
                                </label>
                                <select
                                  value={ltStyle.fontFamily}
                                  onChange={(e) =>
                                    updateLowerThirdStyle({
                                      fontFamily: e.target.value as 'sans' | 'serif',
                                    })
                                  }
                                  className="studio-input px-2 py-1 rounded text-xs"
                                >
                                  <option value="sans">Montserrat Sans</option>
                                  <option value="serif">Cormorant Serif</option>
                                </select>
                              </div>
                            </div>
                          ) : (
                            draftDesign && (
                              /* FULL-SCREEN GRAPHIC ART DIRECTION CONTROLS */
                              <>
                                {/* 1. Layout Composition */}
                                <div className="space-y-1.5">
                                  <div className="text-[11px] font-semibold text-studio-ink flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5 text-studio-accent" /> Layout Composition
                                  </div>
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {GRAPHIC_LAYOUT_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.id}
                                        onClick={() => updateDraftDesign({ layout: opt.id })}
                                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                                          draftDesign.layout === opt.id
                                            ? 'bg-studio-surface'
                                            : 'bg-studio-panel border-studio hover:border-white/20'
                                        }`}
                                        style={
                                          draftDesign.layout === opt.id
                                            ? { borderColor: 'var(--studio-accent)' }
                                            : undefined
                                        }
                                      >
                                        <div className="font-semibold text-studio-ink">{opt.label}</div>
                                        <div className="text-[10px] text-studio-muted">{opt.desc}</div>
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* 2. Production Look Presets */}
                                <div className="space-y-1.5 pt-2 border-t border-studio">
                                  <div className="text-[11px] font-semibold text-studio-ink">Color Direction</div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {GRAPHIC_LOOK_PRESETS.map((preset) => (
                                      <button
                                        key={preset.id}
                                        onClick={() =>
                                          updateDraftDesign({
                                            bgColor: preset.bgColor,
                                            textColor: preset.textColor,
                                            accentColor: preset.accentColor,
                                            scrimOpacity: preset.scrimOpacity,
                                          })
                                        }
                                        className="flex items-center gap-2 p-2 rounded bg-studio-panel border border-studio hover:border-white/25 cursor-pointer text-left"
                                      >
                                        <span
                                          className="w-6 h-6 rounded border border-white/15 shrink-0 flex items-end justify-end p-0.5"
                                          style={{ backgroundColor: preset.bgColor }}
                                        >
                                          <span
                                            className="w-2.5 h-2.5 rounded-xs"
                                            style={{ backgroundColor: preset.accentColor }}
                                          />
                                        </span>
                                        <span className="text-[11px] font-medium text-studio-ink truncate">
                                          {preset.name}
                                        </span>
                                      </button>
                                    ))}
                                  </div>

                                  <div className="grid grid-cols-3 gap-2 pt-1.5">
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted">Base / Matte</span>
                                      <input
                                        type="color"
                                        value={draftDesign.bgColor}
                                        onChange={(e) => updateDraftDesign({ bgColor: e.target.value })}
                                        className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted">Text Color</span>
                                      <input
                                        type="color"
                                        value={draftDesign.textColor}
                                        onChange={(e) => updateDraftDesign({ textColor: e.target.value })}
                                        className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted">Accent</span>
                                      <input
                                        type="color"
                                        value={draftDesign.accentColor}
                                        onChange={(e) => updateDraftDesign({ accentColor: e.target.value })}
                                        className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                </div>

                                {/* 3. Broadcast Typography Scale */}
                                <div className="space-y-2.5 pt-2 border-t border-studio">
                                  <div className="text-[11px] font-semibold text-studio-ink">Typography</div>
                                  <select
                                    value={draftDesign.font}
                                    onChange={(e) =>
                                      updateDraftDesign({ font: e.target.value as GraphicFontChoice })
                                    }
                                    className="studio-input w-full px-2.5 py-2 rounded"
                                  >
                                    {GRAPHIC_FONT_OPTIONS.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.label}
                                      </option>
                                    ))}
                                  </select>

                                  <div className="grid grid-cols-2 gap-2.5">
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted flex justify-between">
                                        <span>Headline Size</span>
                                        <span className="font-mono">{draftDesign.titleSize}px</span>
                                      </span>
                                      <input
                                        type="range"
                                        min={72}
                                        max={160}
                                        step={4}
                                        value={draftDesign.titleSize}
                                        onChange={(e) => updateDraftDesign({ titleSize: Number(e.target.value) })}
                                        className="w-full mt-1"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted flex justify-between">
                                        <span>Body Size</span>
                                        <span className="font-mono">{draftDesign.bodySize}px</span>
                                      </span>
                                      <input
                                        type="range"
                                        min={28}
                                        max={60}
                                        step={2}
                                        value={draftDesign.bodySize}
                                        onChange={(e) => updateDraftDesign({ bodySize: Number(e.target.value) })}
                                        className="w-full mt-1"
                                      />
                                    </label>
                                  </div>

                                  <div className="flex flex-wrap gap-4 pt-1">
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                                      <input
                                        type="checkbox"
                                        checked={draftDesign.uppercaseTitle}
                                        onChange={(e) => updateDraftDesign({ uppercaseTitle: e.target.checked })}
                                      />
                                      Uppercase Headline
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                                      <input
                                        type="checkbox"
                                        checked={draftDesign.showAccentRule}
                                        onChange={(e) => updateDraftDesign({ showAccentRule: e.target.checked })}
                                      />
                                      Accent Rule
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                                      <input
                                        type="checkbox"
                                        checked={draftDesign.showLogo}
                                        onChange={(e) => updateDraftDesign({ showLogo: e.target.checked })}
                                      />
                                      Church Logo Mark
                                    </label>
                                  </div>
                                </div>

                                {/* 4. Backdrop Contrast & Blur */}
                                <div className="space-y-2 pt-2 border-t border-studio">
                                  <div className="text-[11px] font-semibold text-studio-ink">Backdrop Treatment</div>
                                  <div className="grid grid-cols-2 gap-2.5">
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted flex justify-between">
                                        <span>Scrim Dim</span>
                                        <span className="font-mono">{draftDesign.scrimOpacity}%</span>
                                      </span>
                                      <input
                                        type="range"
                                        min={0}
                                        max={95}
                                        step={5}
                                        value={draftDesign.scrimOpacity}
                                        onChange={(e) =>
                                          updateDraftDesign({ scrimOpacity: Number(e.target.value) })
                                        }
                                        className="w-full mt-1"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-[10px] text-studio-muted flex justify-between">
                                        <span>Backdrop Blur</span>
                                        <span className="font-mono">{draftDesign.bgBlur}px</span>
                                      </span>
                                      <input
                                        type="range"
                                        min={0}
                                        max={24}
                                        step={2}
                                        value={draftDesign.bgBlur}
                                        onChange={(e) => updateDraftDesign({ bgBlur: Number(e.target.value) })}
                                        className="w-full mt-1"
                                      />
                                    </label>
                                  </div>
                                </div>
                              </>
                            )
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-xs text-studio-muted">
                      Select or create a graphic to begin.
                    </div>
                  )}
                </div>
              ),
            },
            {
              id: 'preview',
              title: '1920×1080 Broadcast Stage',
              defaultWeight: 42,
              minWeight: 26,
              content: (
                <div className="h-full bg-studio-panel p-5 space-y-4 overflow-y-auto">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-studio-ink">1920×1080 Output Preview</span>
                      {draftDesign && !isLowerThirdSelected && (
                        <span className="px-2 py-0.5 rounded bg-studio-surface text-[10px] text-studio-muted">
                          {GRAPHIC_LAYOUT_OPTIONS.find((l) => l.id === draftDesign.layout)?.label}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-studio-muted">
                      <Radio className={`w-3.5 h-3.5 ${state.graphics.visible ? 'text-[#e53935]' : ''}`} />
                      {state.graphics.visible ? `On Air: ${state.graphics.name}` : 'Standby'}
                    </span>
                  </div>

                  <ScaledStageFrame
                    className="rounded-lg border border-studio overflow-hidden"
                    checkerboard={isTransparentPreview}
                  >
                    {draft ? (
                      <GraphicsCanvas
                        type={draft.type}
                        fields={draft.fields}
                        backgroundUrl={draft.backgroundUrl}
                        transition="none"
                        lowerThirdStyle={ltStyle}
                        previewMode
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-3xl text-zinc-500">
                        Select a graphic
                      </div>
                    )}
                  </ScaledStageFrame>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      disabled={!draft}
                      onClick={() => void takeDraftLive()}
                      className={`rounded py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-40 ${
                        isDraftCurrentlyLive ? 'bg-[#e53935] text-white hover:opacity-90' : 'btn-primary'
                      }`}
                    >
                      {isDraftCurrentlyLive ? 'Update Live Graphic' : 'Take Live'}
                    </button>
                    <button
                      onClick={() => emit('broadcast:graphicHide')}
                      className="btn-surface rounded py-2.5 text-xs font-medium uppercase tracking-wider cursor-pointer"
                    >
                      Hide Graphic
                    </button>
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* TAB 2: CINEMA BROADCAST STINGERS WITH LOCAL 16:9 PREVIEW */}
      {subTab === 'stingers' && (
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto content-start">
          <div className="lg:col-span-6 studio-rack rounded p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio pb-3">
              <div>
                <h2 className="text-sm font-semibold text-studio-ink flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-studio-accent" /> Church Broadcast Stingers
                </h2>
                <p className="text-xs text-studio-muted mt-0.5">
                  Preview safely before firing live on /graphics/live.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => playLocalStingerPreview()}
                  className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Preview
                </button>
                <button
                  onClick={fireCustomStinger}
                  className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Fire Live
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'curtain-wipe', name: 'Silk Veil', desc: 'Feathered velvet glide & soft aura' },
                { id: 'split-shutter', name: 'Sanctuary Letterbox', desc: 'Gentle cinema curtains & hairline' },
                { id: 'chapter-matte', name: 'Cinema Chapter', desc: 'Slow dissolve & editorial pillar' },
                { id: 'ribbon-sweep', name: 'Mist Horizon', desc: 'Soft diagonal silk wash & crest' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStingerType(s.id as TransitionType);
                    playLocalStingerPreview();
                  }}
                  className={`p-3 rounded text-left border cursor-pointer transition-colors ${
                    stingerType === s.id
                      ? 'bg-studio-surface'
                      : 'bg-studio-app border-studio hover:border-white/25'
                  }`}
                  style={stingerType === s.id ? { borderColor: 'var(--studio-accent)' } : undefined}
                >
                  <div className="text-xs font-semibold text-studio-ink">{s.name}</div>
                  <div className="text-[11px] text-studio-muted mt-0.5">{s.desc}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-[11px] text-studio-muted">Small Top Label</span>
                <input
                  value={stingerEyebrow}
                  onChange={(e) => setStingerEyebrow(e.target.value)}
                  className="studio-input mt-1 w-full px-3 py-2 rounded"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-studio-muted">Main Title</span>
                <input
                  value={stingerTitle}
                  onChange={(e) => setStingerTitle(e.target.value)}
                  className="studio-input mt-1 w-full px-3 py-2 rounded"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[11px] text-studio-muted">Subtitle</span>
                <input
                  value={stingerSubtitle}
                  onChange={(e) => setStingerSubtitle(e.target.value)}
                  className="studio-input mt-1 w-full px-3 py-2 rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="block">
                <span className="text-[11px] text-studio-muted">Speed</span>
                <select
                  value={stingerDuration}
                  onChange={(e) => setStingerDuration(Number(e.target.value))}
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value={3200}>Smooth (3.2s)</option>
                  <option value={4200}>Cinema (4.2s)</option>
                  <option value={5400}>Reverent (5.4s)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] text-studio-muted">Warm Accent Tint</span>
                <input
                  type="color"
                  value={ltStyle.accentColor}
                  onChange={(e) => updateLowerThirdStyle({ accentColor: e.target.value })}
                  className="mt-1 w-full h-9 rounded bg-transparent border border-studio cursor-pointer"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-studio-muted">Artwork</span>
                <select
                  value={stingerArtwork}
                  onChange={(e) => setStingerArtwork(e.target.value)}
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="">None (Matte)</option>
                  {media
                    .filter((m) => m.category === 'image' || m.category === 'background')
                    .map((m) => (
                      <option key={m.id} value={m.fileUrl}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 studio-rack rounded p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-studio-ink">Stinger Preview (Local Only)</span>
              <button
                onClick={() => playLocalStingerPreview()}
                className="text-studio-accent hover:underline cursor-pointer"
              >
                Replay Animation
              </button>
            </div>
            <ScaledStageFrame className="rounded border border-studio" checkerboard>
              <div className="relative w-[1920px] h-[1080px] overflow-hidden bg-[#121216] flex items-center justify-center">
                <div className="text-center text-zinc-500">
                  <div className="text-3xl font-semibold text-zinc-400">Live Camera / Slide Feed Underneath</div>
                  <div className="text-xl mt-2">Click any stinger card or “Preview” to watch the transition</div>
                </div>
                {previewStingerActive && (
                  <div key={previewStingerKey} className="absolute inset-0">
                    <ThreeStingerOverlay
                      active={true}
                      type={stingerType}
                      title={stingerTitle}
                      subtitle={stingerSubtitle}
                      eyebrow={stingerEyebrow}
                      artworkUrl={stingerArtwork || null}
                      accentColor={ltStyle.accentColor}
                      durationMs={stingerDuration}
                    />
                  </div>
                )}
              </div>
            </ScaledStageFrame>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE OVERLAYS */}
      {subTab === 'overlays' && (
        <div className="flex-1 p-6 max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto content-start text-xs">
          {/* Corner Bug */}
          <div className="studio-rack rounded p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-studio-ink">Corner Channel Bug</span>
              <button
                onClick={() => emit('broadcast:bug', { visible: !state.channelBug.visible, label: bugLabel })}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                  state.channelBug.visible ? 'bg-[#e53935] text-white' : 'btn-surface'
                }`}
              >
                {state.channelBug.visible ? 'On Air' : 'Off'}
              </button>
            </div>
            <input
              value={bugLabel}
              onChange={(e) => setBugLabel(e.target.value)}
              onBlur={() => emit('broadcast:bug', { label: bugLabel })}
              className="studio-input w-full px-3 py-2 rounded"
              placeholder="Bug label (e.g. New Life Church)"
            />
          </div>

          {/* Offline QR Code */}
          <div className="studio-rack rounded p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-studio-ink inline-flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-studio-accent" /> QR Code Card
              </span>
              <button
                onClick={() =>
                  emit('broadcast:qr', {
                    visible: !state.qrOverlay.visible,
                    title: qrTitle,
                    subtitle: qrSubtitle,
                    url: qrUrl,
                  })
                }
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                  state.qrOverlay.visible ? 'bg-[#e53935] text-white' : 'btn-surface'
                }`}
              >
                {state.qrOverlay.visible ? 'On Air' : 'Off'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={qrTitle}
                onChange={(e) => setQrTitle(e.target.value)}
                placeholder="Title"
                className="studio-input px-2.5 py-1.5 rounded"
              />
              <input
                value={qrUrl}
                onChange={(e) => setQrUrl(e.target.value)}
                placeholder="URL"
                className="studio-input px-2.5 py-1.5 rounded"
              />
            </div>
            <input
              value={qrSubtitle}
              onChange={(e) => setQrSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="studio-input w-full px-2.5 py-1.5 rounded"
            />
          </div>

          {/* Bottom Ticker */}
          <div className="studio-rack rounded p-4 space-y-3 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-studio-ink">Bottom Announcement Ticker</span>
              <button
                onClick={() => {
                  const items = tickerText
                    .split('|')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  emit('broadcast:ticker', { visible: !state.ticker.visible, items });
                }}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                  state.ticker.visible ? 'bg-[#e53935] text-white' : 'btn-surface'
                }`}
              >
                {state.ticker.visible ? 'On Air' : 'Off'}
              </button>
            </div>
            <textarea
              rows={2}
              value={tickerText}
              onChange={(e) => setTickerText(e.target.value)}
              placeholder="Separate announcements with |"
              className="studio-input w-full p-2.5 rounded"
            />
          </div>

          {/* GPU Render Quality */}
          <div className="studio-rack rounded p-4 md:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-studio-ink">Live Render Performance</div>
              <div className="text-[11px] text-studio-muted mt-0.5">
                Stage Alerts &amp; TV Backdrops are managed in the Stage &amp; TV menu.
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {(['ultra', 'balanced', 'lite'] as RenderQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => emit('broadcast:quality', q)}
                  className={`px-3 py-1.5 rounded text-xs capitalize cursor-pointer ${
                    state.renderQuality === q ? 'btn-primary' : 'btn-surface'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Graphic"
        description={`Delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
