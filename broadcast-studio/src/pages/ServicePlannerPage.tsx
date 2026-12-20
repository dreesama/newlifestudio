import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Edit3,
  ListOrdered,
  Play,
  Plus,
  SkipForward,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BroadcastState,
  GraphicTemplate,
  Presentation,
  RundownSegment,
  RundownSegmentType,
  ServiceRundown,
  Song,
} from '../../shared/types';
import { apiJson } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ServicePlannerPageProps {
  state: BroadcastState;
  emit: (event: string, payload?: unknown) => void;
  onNavigate: (tab: string) => void;
}

const SEGMENT_TYPES: Array<{ value: RundownSegmentType; label: string }> = [
  { value: 'countdown', label: 'Countdown' },
  { value: 'graphic', label: 'Broadcast Graphic' },
  { value: 'lyrics', label: 'Worship Lyrics' },
  { value: 'scripture', label: 'Scripture Reading' },
  { value: 'presentation', label: 'Preaching PDF Slides' },
  { value: 'transition', label: 'Motion Transition' },
  { value: 'note', label: 'Production Note' },
];

export const ServicePlannerPage: React.FC<ServicePlannerPageProps> = ({
  state,
  emit,
  onNavigate,
}) => {
  const [services, setServices] = useState<ServiceRundown[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [graphics, setGraphics] = useState<GraphicTemplate[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [editingSeg, setEditingSeg] = useState<RundownSegment | null>(null);
  const [newSegTitle, setNewSegTitle] = useState('');
  const [newSegType, setNewSegType] = useState<RundownSegmentType>('graphic');
  const [newSegDuration, setNewSegDuration] = useState('5');
  const [newSegNotes, setNewSegNotes] = useState('');
  const [creatingService, setCreatingService] = useState(false);
  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServiceDate, setNewServiceDate] = useState('');
  const [deleteSegTarget, setDeleteSegTarget] = useState<RundownSegment | null>(null);
  const [packMsg, setPackMsg] = useState<string | null>(null);
  const packImportRef = useRef<HTMLInputElement | null>(null);

  const handleImportPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPackMsg('Importing Service Pack...');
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
      setPackMsg(
        `Imported +${res.importedSongs} songs, +${res.importedGraphics} graphics, +${res.importedScriptures} scriptures, +${res.importedServices} services.`
      );
      await loadAll();
    } catch (err: unknown) {
      setPackMsg(err instanceof Error ? err.message : 'Service Pack import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const loadAll = async () => {
    try {
      const [svcs, grs, sngs, pres] = await Promise.all([
        apiJson<ServiceRundown[]>('/api/services'),
        apiJson<GraphicTemplate[]>('/api/graphics'),
        apiJson<Song[]>('/api/songs'),
        apiJson<Presentation[]>('/api/presentations'),
      ]);
      setServices(svcs);
      setGraphics(grs);
      setSongs(sngs);
      setPresentations(pres);
      if (svcs.length > 0 && selectedServiceId === null) {
        const activeMatch = svcs.find((s) => s.id === state.rundown.activeServiceId);
        setSelectedServiceId(activeMatch ? activeMatch.id : svcs[0].id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useLibrarySync(['services', 'songs', 'graphics', 'presentations'], () => {
    void loadAll();
  });

  const currentService = services.find((s) => s.id === selectedServiceId) || services[0] || null;
  const segments = currentService?.segments || [];
  const activeIdx = segments.findIndex((s) => s.id === state.rundown.activeSegmentId);
  const currentSeg = activeIdx >= 0 ? segments[activeIdx] : null;
  const nextSeg = activeIdx >= 0 && activeIdx + 1 < segments.length ? segments[activeIdx + 1] : null;
  const totalMinutes = segments.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

  const handleAddSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentService || !newSegTitle.trim()) return;
    await apiJson(`/api/services/${currentService.id}/segments`, {
      method: 'POST',
      body: JSON.stringify({
        title: newSegTitle.trim(),
        segmentType: newSegType,
        durationMinutes: Math.max(1, Number(newSegDuration) || 5),
        notes: newSegNotes.trim(),
      }),
    });
    setNewSegTitle('');
    setNewSegNotes('');
    await loadAll();
  };

  const handleSaveSegment = async () => {
    if (!editingSeg) return;
    await apiJson(`/api/segments/${editingSeg.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingSeg),
    });
    setEditingSeg(null);
    await loadAll();
  };

  const handleMoveSegment = async (index: number, delta: number) => {
    if (!currentService) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= segments.length) return;
    const reordered = [...segments];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await apiJson(`/api/services/${currentService.id}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ segmentIds: reordered.map((s) => s.id) }),
    });
    await loadAll();
  };

  const handleDeleteSegmentConfirm = async () => {
    if (!deleteSegTarget) return;
    const id = deleteSegTarget.id;
    setDeleteSegTarget(null);
    await apiJson(`/api/segments/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleCreateService = async () => {
    if (!newServiceTitle.trim()) return;
    const created = await apiJson<ServiceRundown>('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        title: newServiceTitle.trim(),
        serviceDate: newServiceDate || new Date().toISOString().slice(0, 10),
        subtitle: 'New Life Church of Jesus Christ',
      }),
    });
    setCreatingService(false);
    setNewServiceTitle('');
    await loadAll();
    setSelectedServiceId(created.id);
  };

  const markSegmentCurrent = (seg: RundownSegment) => {
    if (!currentService) return;
    // Safely updates current rundown cue ONLY — does NOT disruptively fire live outputs automatically
    emit('broadcast:rundownActive', {
      serviceId: currentService.id,
      segmentId: seg.id,
    });
  };

  const takeLinkedContentLive = async (seg: RundownSegment) => {
    if (seg.segmentType === 'graphic' && seg.linkedId) {
      await apiJson(`/api/broadcast/graphic/${seg.linkedId}/live`, { method: 'POST' });
    } else if (seg.segmentType === 'presentation' && seg.linkedId) {
      await apiJson(`/api/broadcast/presentation/${seg.linkedId}/live`, {
        method: 'POST',
        body: JSON.stringify({ page: 1 }),
      });
    } else if (seg.segmentType === 'countdown') {
      const secs = Number(seg.linkedMeta) || seg.durationMinutes * 60 || 600;
      emit('broadcast:countdownStart', secs);
    } else if (seg.segmentType === 'lyrics') {
      onNavigate('lyrics');
    } else if (seg.segmentType === 'scripture') {
      onNavigate('scripture');
    }
  };

  return (
    <div className="p-5 space-y-5 max-w-[1480px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio pb-3.5">
        <h1 className="text-base font-semibold text-studio-ink">
          {currentService?.title || 'Service Rundown'}
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={currentService?.id || ''}
            onChange={(e) => setSelectedServiceId(Number(e.target.value))}
            className="studio-input px-3 py-1.5 rounded"
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} {s.serviceDate ? `(${s.serviceDate})` : ''}
              </option>
            ))}
          </select>
          <button
            onClick={() => setCreatingService((v) => !v)}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Service
          </button>
          <a
            href="/api/service-pack/export"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded"
            title="Export Songs, Graphics, Scriptures & Rundown to one portable .nlpack.json file"
          >
            <Download className="w-3.5 h-3.5" /> Export Pack
          </a>
          <button
            onClick={() => packImportRef.current?.click()}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer"
            title="Import a .nlpack.json Service Pack from another laptop"
          >
            <Upload className="w-3.5 h-3.5" /> Import Pack
          </button>
          <input
            ref={packImportRef}
            type="file"
            accept=".json,.nlpack.json"
            className="hidden"
            onChange={handleImportPack}
          />
          {nextSeg && (
            <button
              onClick={() => markSegmentCurrent(nextSeg)}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded cursor-pointer"
            >
              Next <SkipForward className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {packMsg && (
        <div className="studio-rack rounded px-4 py-2.5 text-xs text-studio-ink flex items-center justify-between gap-2">
          <span>{packMsg}</span>
          <button onClick={() => setPackMsg(null)} className="text-studio-muted hover:text-studio-ink cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {creatingService && (
        <div className="bg-[#12161e] border border-emerald-700/60 p-4 flex flex-wrap items-end gap-3 text-xs">
          <label className="flex-1 min-w-[240px]">
            <span className="text-[11px] text-zinc-400">Service Name</span>
            <input
              type="text"
              value={newServiceTitle}
              onChange={(e) => setNewServiceTitle(e.target.value)}
              placeholder="e.g. Sunday Morning Worship Service"
              className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-white"
            />
          </label>
          <label>
            <span className="text-[11px] text-zinc-400">Date</span>
            <input
              type="date"
              value={newServiceDate}
              onChange={(e) => setNewServiceDate(e.target.value)}
              className="mt-1 bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-white"
            />
          </label>
          <button
            onClick={handleCreateService}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
          >
            Create Service
          </button>
        </div>
      )}

      {/* Current vs Up Next Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-[#12161e] border border-emerald-700/50 p-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400">
            CURRENT SEGMENT
          </div>
          <div className="text-base font-bold text-white mt-1">
            {currentSeg ? currentSeg.title : 'None marked active'}
          </div>
          <div className="text-xs text-zinc-400 mt-0.5">
            {currentSeg?.notes || 'Click “Set Current” on any segment below.'}
          </div>
        </div>
        <div className="bg-[#12161e] border border-amber-700/40 p-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400">
            UP NEXT PREVIEW
          </div>
          <div className="text-base font-bold text-white mt-1">
            {nextSeg ? nextSeg.title : 'End of Service Rundown'}
          </div>
          <div className="text-xs text-zinc-400 mt-0.5">
            {nextSeg?.notes || `Total scheduled runtime: ${totalMinutes} minutes`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rundown Table */}
        <div className="lg:col-span-8 bg-[#12161e] border border-zinc-800">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-[#d4af37]" />
              Order of Service ({segments.length} Segments • {totalMinutes} min)
            </span>
          </div>

          <div className="divide-y divide-zinc-800/80">
            {segments.map((seg, idx) => {
              const isCurrent = currentSeg?.id === seg.id;
              return (
                <div
                  key={seg.id}
                  className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    isCurrent ? 'bg-emerald-950/35 border-l-2 border-emerald-400' : 'hover:bg-[#161b25]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="flex flex-col gap-0.5 pt-0.5">
                      <button
                        disabled={idx === 0}
                        onClick={() => handleMoveSegment(idx, -1)}
                        className="p-0.5 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={idx === segments.length - 1}
                        onClick={() => handleMoveSegment(idx, 1)}
                        className="p-0.5 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{seg.title}</span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase bg-zinc-800 text-zinc-300">
                          {seg.segmentType}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {seg.durationMinutes}m
                        </span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-emerald-600 text-white">
                            CURRENT
                          </span>
                        )}
                      </div>
                      {seg.notes && (
                        <div className="text-xs text-zinc-400 mt-1">{seg.notes}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => markSegmentCurrent(seg)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold uppercase cursor-pointer border ${
                        isCurrent
                          ? 'bg-emerald-700 border-emerald-500 text-white'
                          : 'bg-[#171c26] border-zinc-700 text-zinc-200 hover:border-emerald-500'
                      }`}
                    >
                      Set Current
                    </button>
                    <button
                      onClick={() => takeLinkedContentLive(seg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1b2330] hover:bg-emerald-700 border border-zinc-700 text-zinc-200 hover:text-white text-[11px] font-semibold uppercase cursor-pointer"
                      title="Explicitly trigger or open this segment's broadcast content"
                    >
                      <Play className="w-3 h-3" /> Cue
                    </button>
                    <button
                      onClick={() => setEditingSeg(structuredClone(seg))}
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                      title="Edit segment"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteSegTarget(seg)}
                      className="p-1.5 bg-zinc-800 hover:bg-red-900/70 text-zinc-400 hover:text-red-200 cursor-pointer"
                      title="Delete segment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Edit Selected Segment OR Add New Segment */}
        <div className="lg:col-span-4 space-y-4">
          {editingSeg ? (
            <div className="bg-[#12161e] border border-emerald-600/60 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="font-bold uppercase tracking-wider text-emerald-400">
                  Edit Segment
                </span>
                <button
                  onClick={() => setEditingSeg(null)}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <label className="block">
                <span className="text-[11px] text-zinc-400">Segment Title</span>
                <input
                  type="text"
                  value={editingSeg.title}
                  onChange={(e) => setEditingSeg({ ...editingSeg, title: e.target.value })}
                  className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Type</span>
                  <select
                    value={editingSeg.segmentType}
                    onChange={(e) =>
                      setEditingSeg({
                        ...editingSeg,
                        segmentType: e.target.value as RundownSegmentType,
                        linkedId: null,
                      })
                    }
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  >
                    {SEGMENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Duration (min)</span>
                  <input
                    type="number"
                    min={1}
                    value={editingSeg.durationMinutes}
                    onChange={(e) =>
                      setEditingSeg({ ...editingSeg, durationMinutes: Number(e.target.value) || 5 })
                    }
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  />
                </label>
              </div>

              {editingSeg.segmentType === 'graphic' && (
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Assign Graphic Template</span>
                  <select
                    value={editingSeg.linkedId || ''}
                    onChange={(e) =>
                      setEditingSeg({
                        ...editingSeg,
                        linkedId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  >
                    <option value="">None</option>
                    {graphics.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {editingSeg.segmentType === 'lyrics' && (
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Assign Opening Song</span>
                  <select
                    value={editingSeg.linkedId || ''}
                    onChange={(e) =>
                      setEditingSeg({
                        ...editingSeg,
                        linkedId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  >
                    <option value="">Select in Lyrics module</option>
                    {songs.map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                </label>
              )}

              {editingSeg.segmentType === 'presentation' && (
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Assign Canva PDF Presentation</span>
                  <select
                    value={editingSeg.linkedId || ''}
                    onChange={(e) =>
                      setEditingSeg({
                        ...editingSeg,
                        linkedId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  >
                    <option value="">Import PDF in Presentations module</option>
                    {presentations.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block">
                <span className="text-[11px] text-zinc-400">Operator Cue Notes</span>
                <textarea
                  rows={3}
                  value={editingSeg.notes}
                  onChange={(e) => setEditingSeg({ ...editingSeg, notes: e.target.value })}
                  className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 p-2.5 text-white"
                />
              </label>

              <button
                onClick={handleSaveSegment}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
              >
                <Check className="w-4 h-4" /> Save Segment
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleAddSegment}
              className="bg-[#12161e] border border-zinc-800 p-4 space-y-3 text-xs"
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-white border-b border-zinc-800 pb-2">
                Add Service Segment
              </h2>
              <label className="block">
                <span className="text-[11px] text-zinc-400">Segment Title *</span>
                <input
                  type="text"
                  value={newSegTitle}
                  onChange={(e) => setNewSegTitle(e.target.value)}
                  placeholder="e.g. Special Number / Testimony"
                  className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-3 py-2 text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Segment Type</span>
                  <select
                    value={newSegType}
                    onChange={(e) => setNewSegType(e.target.value as RundownSegmentType)}
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  >
                    {SEGMENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Duration (min)</span>
                  <input
                    type="number"
                    min={1}
                    value={newSegDuration}
                    onChange={(e) => setNewSegDuration(e.target.value)}
                    className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 px-2.5 py-2 text-white"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-[11px] text-zinc-400">Operator Notes</span>
                <textarea
                  rows={2}
                  value={newSegNotes}
                  onChange={(e) => setNewSegNotes(e.target.value)}
                  placeholder="Optional transition or camera instructions"
                  className="mt-1 w-full bg-[#0a0d12] border border-zinc-700 p-2.5 text-white"
                />
              </label>
              <button
                type="submit"
                disabled={!newSegTitle.trim()}
                className="btn-primary w-full py-2 rounded cursor-pointer disabled:opacity-40"
              >
                + Add Segment
              </button>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteSegTarget !== null}
        title="Delete Rundown Segment"
        description={`Remove "${deleteSegTarget?.title || ''}" from the service rundown?`}
        confirmLabel="Remove Segment"
        onConfirm={handleDeleteSegmentConfirm}
        onCancel={() => setDeleteSegTarget(null)}
      />
    </div>
  );
};
