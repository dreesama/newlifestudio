import React, { useEffect, useState } from 'react';
import { Command, Keyboard, Search, X } from 'lucide-react';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  emit: (event: string, payload?: unknown) => void;
}

const COMMANDS = [
  { id: 'nav-dashboard', label: 'Go to Broadcast Control Center', group: 'Navigate', tab: 'dashboard' },
  { id: 'nav-planner', label: 'Go to Service Planner (Rundown)', group: 'Navigate', tab: 'planner' },
  { id: 'nav-lyrics', label: 'Go to Worship Lyrics Manager', group: 'Navigate', tab: 'lyrics' },
  { id: 'nav-stage', label: 'Go to Stage, TV & Projector Display', group: 'Navigate', tab: 'stage' },
  { id: 'nav-presentations', label: 'Go to Presentations (PPTX & PDF)', group: 'Navigate', tab: 'presentations' },
  { id: 'nav-scripture', label: 'Go to Scripture Manager (KJV & Bisaya)', group: 'Navigate', tab: 'scripture' },
  { id: 'nav-graphics', label: 'Go to Graphics Studio & Stingers', group: 'Navigate', tab: 'graphics' },
  { id: 'nav-countdown', label: 'Go to Countdown Studio', group: 'Navigate', tab: 'countdown' },
  { id: 'nav-media', label: 'Go to Media & Video Library', group: 'Navigate', tab: 'media' },
  { id: 'nav-cameras', label: 'Go to Cameras (3)', group: 'Navigate', tab: 'cameras' },
  { id: 'nav-reels', label: 'Go to Church Reels Studio', group: 'Navigate', tab: 'reels' },
  { id: 'nav-obs', label: 'Go to OBS Control', group: 'Navigate', tab: 'obs' },
  { id: 'nav-settings', label: 'Go to Studio Settings & Backups', group: 'Navigate', tab: 'settings' },
  { id: 'act-blank', label: 'Toggle Emergency Blank Screen', group: 'Emergency', event: 'blank' },
  { id: 'act-multiview', label: 'Open Broadcast Multiviewer (/multiview)', group: 'Monitor', url: '/multiview' },
  { id: 'act-stage', label: 'Open TV / Projector / Stage Output (/stage/live)', group: 'Monitor', url: '/stage/live' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  emit,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const filtered = COMMANDS.filter((c) =>
    `${c.label} ${c.group}`.toLowerCase().includes(query.toLowerCase())
  );

  const runCmd = (c: (typeof COMMANDS)[number]) => {
    if ('tab' in c && c.tab) onNavigate(c.tab);
    if ('event' in c && c.event === 'sparkle') emit('broadcast:sparkle');
    if ('event' in c && c.event === 'blank') emit('broadcast:emergencyBlank', true);
    if ('url' in c && c.url) window.open(c.url, '_blank');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg studio-rack shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-[#cfaf78]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a module, stinger, or broadcast action..."
            className="flex-1 bg-transparent text-sm text-[#FAF5EB] focus:outline-none placeholder:text-[#938775]"
          />
          <button onClick={onClose} className="text-[#938775] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
          {filtered.map((cmd) => (
            <button
              key={cmd.id}
              onClick={() => runCmd(cmd)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-[#1e1a16] transition-colors cursor-pointer"
            >
              <span className="text-xs font-medium text-[#FAF5EB]">{cmd.label}</span>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-[#0b0a09] border border-white/10 text-[#cfaf78]">
                {cmd.group}
              </span>
            </button>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-[#0e0c0a] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#938775]">
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-[#cfaf78]" />
            Macros: F1–F8 • Lyrics: ← / → / Space / B / C
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Command className="w-3 h-3" /> Ctrl+K
          </span>
        </div>
      </div>
    </div>
  );
};
