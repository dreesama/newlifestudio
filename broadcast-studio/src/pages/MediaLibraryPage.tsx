import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Pause,
  Play,
  Repeat,
  Search,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { BroadcastState, MediaAsset, MediaCategory } from '../../shared/types';
import { apiJson, apiUpload, formatBytes } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface MediaLibraryPageProps {
  state: BroadcastState;
  emit: (event: string, payload?: unknown) => void;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Videos' },
  { id: 'background', label: 'Backgrounds' },
  { id: 'image', label: 'Images' },
  { id: 'audio', label: 'Audio' },
  { id: 'pdf', label: 'PDFs' },
];

export const MediaLibraryPage: React.FC<MediaLibraryPageProps> = ({ state, emit }) => {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>('video');
  const [uploadFolder, setUploadFolder] = useState('General');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const vl = state.videoLoop;

  const loadAssets = async (cat = category, q = search) => {
    try {
      const params = new URLSearchParams();
      if (cat && cat !== 'all') params.set('category', cat);
      if (q.trim()) params.set('q', q.trim());
      const list = await apiJson<MediaAsset[]>(`/api/media?${params.toString()}`);
      setAssets(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadAssets(category, search);
  }, [category]);

  useLibrarySync(['media'], () => {
    void loadAssets(category, search);
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', uploadCategory);
      fd.append('folder', uploadFolder);
      const created = await apiUpload<MediaAsset>('/api/media/upload', fd);
      await loadAssets(category, search);
      setSelected(created);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const saveRename = async () => {
    if (!selected || !renameVal.trim()) return;
    const updated = await apiJson<MediaAsset>(`/api/media/${selected.id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: renameVal.trim() }),
    });
    setSelected(updated);
    setRenaming(false);
    await loadAssets(category, search);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await apiJson(`/api/media/${id}`, { method: 'DELETE' });
    if (selected?.id === id) setSelected(null);
    if (vl.assetId === id) {
      emit('broadcast:videoLoop', { visible: false, assetId: null, fileUrl: null });
    }
    await loadAssets(category, search);
  };

  const takeVideoLive = (asset: MediaAsset, loop = true) => {
    emit('broadcast:videoLoop', {
      visible: true,
      assetId: asset.id,
      title: asset.name,
      fileUrl: asset.fileUrl,
      loop,
      playing: true,
      muted: vl.muted,
      volume: vl.volume,
      fit: vl.fit,
    });
  };

  const copyUrl = (asset: MediaAsset) => {
    navigator.clipboard.writeText(`${window.location.origin}${asset.fileUrl}`).catch(() => {});
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isSelectedVideo = Boolean(selected && selected.mimeType.startsWith('video/'));

  return (
    <div className="p-5 space-y-5 max-w-[1520px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio pb-3.5">
        <h1 className="text-base font-semibold text-studio-ink">Media &amp; Video Loop</h1>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value as MediaCategory)}
            className="studio-input px-2.5 py-1.5 rounded"
          >
            <option value="video">Video</option>
            <option value="background">Background</option>
            <option value="image">Image</option>
            <option value="audio">Audio</option>
            <option value="pdf">PDF</option>
          </select>
          <input
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            placeholder="Folder"
            className="studio-input px-2.5 py-1.5 rounded w-36"
          />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : 'Upload'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.mp4,.webm,.mov,.mp3,.wav,.ogg,.m4a,.pdf"
            className="hidden"
            onChange={handleUpload}
          />
          <a
            href="/video/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded"
          >
            /video/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-950/50 border border-red-700 rounded px-4 py-2.5 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Live Video Loop Transport Bar (when a video is live on /video/live) */}
      {vl.visible && vl.fileUrl && (
        <div className="studio-rack rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-xs bg-[#e53935] text-white text-[10px] font-bold">
              VIDEO LIVE
            </span>
            <span className="font-semibold text-studio-ink">{vl.title}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => emit('broadcast:videoLoop', { playing: !vl.playing })}
              className="btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded cursor-pointer"
            >
              {vl.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {vl.playing ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => emit('broadcast:videoLoop', { loop: !vl.loop })}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded cursor-pointer ${
                vl.loop ? 'btn-primary' : 'btn-surface'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" /> Loop {vl.loop ? 'On' : 'Off'}
            </button>
            <button
              onClick={() => emit('broadcast:videoLoop', { muted: !vl.muted })}
              className="btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded cursor-pointer"
            >
              {vl.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {vl.muted ? 'Muted' : 'Audio On'}
            </button>
            <button
              onClick={() => emit('broadcast:videoLoop', { visible: false })}
              className="btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-red-300 cursor-pointer"
            >
              <Square className="w-3 h-3" /> Stop
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                category === c.id ? 'btn-primary' : 'btn-surface'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative w-60">
          <Search className="w-3.5 h-3.5 text-studio-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void loadAssets(category, e.target.value);
            }}
            placeholder="Search files..."
            className="studio-input w-full pl-8 pr-3 py-1.5 rounded text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start">
          {assets.map((asset) => {
            const isSel = selected?.id === asset.id;
            const isLiveVid = vl.visible && vl.fileUrl === asset.fileUrl;
            const isImage = asset.mimeType.startsWith('image/');
            return (
              <div
                key={asset.id}
                onClick={() => {
                  setSelected(asset);
                  setRenaming(false);
                }}
                className={`rounded border cursor-pointer transition-colors overflow-hidden bg-studio-panel ${
                  isLiveVid
                    ? 'border-[#e53935]'
                    : isSel
                      ? 'border-studio-accent'
                      : 'border-studio hover:border-white/25'
                }`}
                style={!isLiveVid && isSel ? { borderColor: 'var(--studio-accent)' } : undefined}
              >
                <div className="aspect-video bg-black flex items-center justify-center overflow-hidden relative">
                  {isImage ? (
                    <img src={asset.fileUrl} alt={asset.name} className="w-full h-full object-cover" />
                  ) : asset.category === 'video' ? (
                    <Film className="w-7 h-7 text-studio-accent" />
                  ) : asset.category === 'audio' ? (
                    <Music className="w-7 h-7 text-studio-accent" />
                  ) : asset.category === 'pdf' ? (
                    <FileText className="w-7 h-7 text-studio-muted" />
                  ) : (
                    <ImageIcon className="w-7 h-7 text-studio-muted" />
                  )}
                  {isLiveVid && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-xs bg-[#e53935] text-[9px] font-bold text-white">
                      LOOP LIVE
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-medium text-studio-ink truncate">{asset.name}</div>
                  <div className="flex items-center justify-between text-[10px] text-studio-muted mt-0.5">
                    <span className="uppercase">{asset.category}</span>
                    <span>{formatBytes(asset.fileSize)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 studio-rack rounded p-4 space-y-4 self-start">
          <h2 className="text-xs font-semibold text-studio-ink border-b border-studio pb-2">
            Preview &amp; Playback
          </h2>
          {selected ? (
            <>
              <div className="aspect-video rounded bg-black border border-studio flex items-center justify-center overflow-hidden">
                {selected.mimeType.startsWith('image/') ? (
                  <img src={selected.fileUrl} alt={selected.name} className="max-w-full max-h-full object-contain" />
                ) : selected.mimeType.startsWith('video/') ? (
                  <video src={selected.fileUrl} controls loop className="w-full h-full" />
                ) : selected.mimeType.startsWith('audio/') ? (
                  <audio src={selected.fileUrl} controls className="w-[90%]" />
                ) : (
                  <a href={selected.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-studio-accent underline">
                    Open {selected.originalName}
                  </a>
                )}
              </div>

              {isSelectedVideo && (
                <div className="space-y-2">
                  <button
                    onClick={() => takeVideoLive(selected, true)}
                    className="btn-primary w-full rounded py-2.5 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" /> Loop Live on /video/live
                  </button>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      onClick={() => takeVideoLive(selected, false)}
                      className="btn-surface rounded py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Play Once
                    </button>
                    <button
                      onClick={() => emit('broadcast:videoLoop', { visible: false })}
                      className="btn-surface rounded py-2 inline-flex items-center justify-center gap-1.5 text-red-300 cursor-pointer"
                    >
                      <Square className="w-3 h-3" /> Stop Live
                    </button>
                  </div>
                </div>
              )}

              {renaming ? (
                <div className="flex items-center gap-1.5">
                  <input
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    className="studio-input flex-1 px-2.5 py-1.5 rounded text-xs"
                  />
                  <button onClick={saveRename} className="btn-primary p-1.5 rounded cursor-pointer">
                    <Check className="w-4 h-4" />
                  </button>
                  <button onClick={() => setRenaming(false)} className="btn-surface p-1.5 rounded cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-studio-ink truncate">{selected.name}</div>
                    <div className="text-[11px] text-studio-muted mt-0.5">
                      {selected.folder} • {formatBytes(selected.fileSize)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setRenaming(true);
                        setRenameVal(selected.name);
                      }}
                      className="btn-surface p-1.5 rounded cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(selected)}
                      className="btn-surface p-1.5 rounded hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-studio-app border border-studio rounded p-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-studio-muted truncate">{selected.fileUrl}</span>
                <button
                  onClick={() => copyUrl(selected)}
                  className="btn-surface inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] shrink-0 cursor-pointer"
                >
                  {copiedId === selected.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-studio-muted py-6 text-center">Select a file to preview.</div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Media"
        description={`Delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
