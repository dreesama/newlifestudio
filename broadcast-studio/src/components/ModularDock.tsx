import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Eye, GripVertical, Lock, RotateCcw, Unlock, X } from 'lucide-react';

interface DockLayoutContextValue {
  locked: boolean;
  setLocked: (v: boolean) => void;
  resetCounter: number;
  resetAllLayouts: () => void;
}

const DockLayoutContext = createContext<DockLayoutContextValue>({
  locked: false,
  setLocked: () => {},
  resetCounter: 0,
  resetAllLayouts: () => {},
});

export const useDockLayout = () => useContext(DockLayoutContext);

export const DockLayoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locked, setLocked] = useState<boolean>(() => localStorage.getItem('nl_docks_locked') === '1');
  const [resetCounter, setResetCounter] = useState(0);

  useEffect(() => {
    localStorage.setItem('nl_docks_locked', locked ? '1' : '0');
  }, [locked]);

  const resetAllLayouts = () => {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('nl_dock_ws_')) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem('nl_sidebar_width');
    setResetCounter((c) => c + 1);
  };

  return (
    <DockLayoutContext.Provider value={{ locked, setLocked, resetCounter, resetAllLayouts }}>
      {children}
    </DockLayoutContext.Provider>
  );
};

export interface DockPanelDef {
  id: string;
  title: string;
  defaultWeight: number; // relative flex percentage weight (e.g. 25, 42, 33)
  minWeight?: number; // minimum percentage width (default 14)
  content: React.ReactNode;
}

interface StoredWorkspaceLayout {
  order: string[];
  weights: Record<string, number>;
  hidden: string[];
}

interface ModularWorkspaceProps {
  workspaceId: string;
  panels: DockPanelDef[];
  className?: string;
}

/**
 * OBS-Style Modular Dock Workspace:
 * - Drag any dock's title handle to relocate / swap panels left, center, or right
 * - Drag the vertical divider between any two docks to smoothly resize widths
 * - Hide/restore individual docks, or lock docks globally in the top bar
 * - Persists layout automatically per-device in localStorage
 */
export const ModularWorkspace: React.FC<ModularWorkspaceProps> = ({
  workspaceId,
  panels,
  className = 'h-full',
}) => {
  const { locked, setLocked, resetCounter } = useDockLayout();
  const storageKey = `nl_dock_ws_${workspaceId}`;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const buildDefaultLayout = (): StoredWorkspaceLayout => {
    const total = panels.reduce((sum, p) => sum + p.defaultWeight, 0) || 100;
    const weights: Record<string, number> = {};
    for (const p of panels) {
      weights[p.id] = (p.defaultWeight / total) * 100;
    }
    return {
      order: panels.map((p) => p.id),
      weights,
      hidden: [],
    };
  };

  const loadLayout = (): StoredWorkspaceLayout => {
    const def = buildDefaultLayout();
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<StoredWorkspaceLayout>;
      const validIds = new Set(panels.map((p) => p.id));
      const order = [
        ...(Array.isArray(parsed.order) ? parsed.order.filter((id) => validIds.has(id)) : []),
        ...panels.map((p) => p.id).filter((id) => !(parsed.order || []).includes(id)),
      ];
      const weights = { ...def.weights, ...(parsed.weights || {}) };
      const hidden = Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((id) => validIds.has(id))
        : [];
      return { order, weights, hidden };
    } catch {
      return def;
    }
  };

  const [layout, setLayout] = useState<StoredWorkspaceLayout>(loadLayout);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [resizingIndex, setResizingIndex] = useState<number | null>(null);

  useEffect(() => {
    if (resetCounter > 0) {
      setLayout(buildDefaultLayout());
    }
  }, [resetCounter]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(layout));
    } catch {
      // ignore storage quota
    }
  }, [layout, storageKey]);

  const panelMap = new Map(panels.map((p) => [p.id, p]));
  const visibleIds = layout.order.filter((id) => panelMap.has(id) && !layout.hidden.includes(id));
  const hiddenIds = layout.order.filter((id) => panelMap.has(id) && layout.hidden.includes(id));

  // Normalize weights across currently visible panels so they always sum to 100%
  const rawSum = visibleIds.reduce((s, id) => s + (layout.weights[id] || 30), 0) || 100;
  const pctFor = (id: string) => ((layout.weights[id] || 30) / rawSum) * 100;

  // Swap / relocate dock panels on drop
  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setLayout((prev) => {
      const nextOrder = [...prev.order];
      const fromIdx = nextOrder.indexOf(draggedId);
      const toIdx = nextOrder.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      nextOrder.splice(fromIdx, 1);
      nextOrder.splice(toIdx, 0, draggedId);
      return { ...prev, order: nextOrder };
    });
    setDraggedId(null);
    setDragOverId(null);
  };

  // Smooth pointer drag resize between visibleIds[idx] and visibleIds[idx + 1]
  const startResize = (idx: number, e: React.MouseEvent) => {
    if (locked) return;
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const leftId = visibleIds[idx];
    const rightId = visibleIds[idx + 1];
    if (!leftId || !rightId) return;

    const totalWidth = container.clientWidth || 1200;
    const startX = e.clientX;
    const startLeftPct = pctFor(leftId);
    const startRightPct = pctFor(rightId);
    const pairSum = startLeftPct + startRightPct;
    const minLeft = panelMap.get(leftId)?.minWeight ?? 14;
    const minRight = panelMap.get(rightId)?.minWeight ?? 14;

    setResizingIndex(idx);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / totalWidth) * 100;
      const nextLeft = Math.max(minLeft, Math.min(pairSum - minRight, startLeftPct + dxPct));
      const nextRight = pairSum - nextLeft;

      setLayout((prev) => ({
        ...prev,
        weights: {
          ...prev.weights,
          [leftId]: nextLeft,
          [rightId]: nextRight,
        },
      }));
    };

    const onUp = () => {
      setResizingIndex(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const hidePanel = (id: string) => {
    if (visibleIds.length <= 1) return; // keep at least 1 dock visible
    setLayout((prev) => ({
      ...prev,
      hidden: [...prev.hidden, id],
    }));
  };

  const showPanel = (id: string) => {
    setLayout((prev) => ({
      ...prev,
      hidden: prev.hidden.filter((h) => h !== id),
    }));
  };

  return (
    <div className={`flex flex-col min-h-0 overflow-hidden ${className}`}>
      {/* Subtle Hidden-Docks Restore Bar (only visible if any dock was hidden) */}
      {hiddenIds.length > 0 && (
        <div className="shrink-0 px-3 py-1.5 bg-studio-panel border-b border-studio flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-studio-muted">Hidden docks:</span>
          {hiddenIds.map((id) => (
            <button
              key={id}
              onClick={() => showPanel(id)}
              className="btn-surface inline-flex items-center gap-1 px-2 py-0.5 rounded cursor-pointer"
            >
              <Eye className="w-3 h-3" /> {panelMap.get(id)?.title || id}
            </button>
          ))}
          <button
            onClick={() => setLayout(buildDefaultLayout())}
            className="ml-auto text-studio-muted hover:text-studio-ink inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      )}

      {/* Draggable & Resizable Dock Container */}
      <div
        ref={containerRef}
        className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden"
      >
        {visibleIds.map((id, idx) => {
          const panel = panelMap.get(id)!;
          const widthPct = pctFor(id);
          const isOver = dragOverId === id && draggedId !== id;

          return (
            <React.Fragment key={id}>
              <div
                onDragOver={(e) => {
                  if (locked || !draggedId) return;
                  e.preventDefault();
                  setDragOverId(id);
                }}
                onDragLeave={() => {
                  if (dragOverId === id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (locked) return;
                  e.preventDefault();
                  handleDropOn(id);
                }}
                style={{ flexBasis: `${widthPct}%` }}
                className={`flex flex-col min-w-0 min-h-[260px] lg:min-h-0 lg:h-full grow-0 shrink-0 transition-[box-shadow] ${
                  isOver ? 'ring-2 ring-inset ring-white/50 bg-white/3' : ''
                }`}
              >
                {/* OBS-Style Compact Dock Title Grip Bar */}
                {!locked && (
                  <div
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className="h-7 shrink-0 px-2.5 bg-studio-sidebar border-b border-studio flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none group"
                    title="Drag to move dock • Drag panel divider to resize"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-studio-muted group-hover:text-studio-ink shrink-0" />
                      <span className="text-[11px] font-medium text-studio-muted group-hover:text-studio-ink truncate">
                        {panel.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {visibleIds.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            hidePanel(id);
                          }}
                          className="p-0.5 text-studio-muted hover:text-studio-ink cursor-pointer"
                          title={`Hide ${panel.title}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Panel Content */}
                <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                  {panel.content}
                </div>
              </div>

              {/* Resizable Vertical Split Handle */}
              {idx < visibleIds.length - 1 && (
                <div
                  onMouseDown={(e) => startResize(idx, e)}
                  className={`hidden lg:flex w-1.5 shrink-0 items-center justify-center bg-transparent border-l border-studio transition-colors ${
                    locked
                      ? 'cursor-default'
                      : resizingIndex === idx
                        ? 'bg-white/20 cursor-col-resize'
                        : 'hover:bg-white/15 cursor-col-resize'
                  }`}
                  title={locked ? 'Unlock Layout in top bar to resize' : 'Drag to resize panels'}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Tiny inline lock indicator when hovered if needed */}
      <span className="hidden">
        {locked ? <Lock /> : <Unlock />}
      </span>
    </div>
  );
};
