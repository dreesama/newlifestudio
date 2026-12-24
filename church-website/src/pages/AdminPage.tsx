import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Database,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Inbox,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { ADMIN_PHOTO_SLOT_LIST, CHURCH_CONFIG } from '../data/churchConfig';
import { SignupStatus, SignupType } from '../data/siteStore';
import { useSiteStore } from '../context/SiteStoreContext';

type AdminTab = 'signups' | 'maintenance' | 'content' | 'photos' | 'prayer' | 'backup';

const STATUS_OPTIONS: SignupStatus[] = ['new', 'contacted', 'scheduled', 'archived'];

async function compressRasterFile(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Only JPEG, PNG, WebP, or GIF images are supported.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/gif') return dataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = canvas.toDataURL('image/jpeg', 0.84);
      resolve(out.length < dataUrl.length ? out : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Standalone Admin Portal — completely separate from the public church Navbar & Footer.
 */
export const AdminPage: React.FC = () => {
  const {
    store,
    storageError,
    clearStorageError,
    updateSignupStatus,
    deleteSignup,
    updateMaintenance,
    updatePhotoSlot,
    clearPhotoSlot,
    deletePrayerWallEntry,
    exportStoreJson,
    importStoreJson,
    resetStoreToDefaults,
  } = useSiteStore();

  const [tab, setTab] = useState<AdminTab>('signups');
  const [typeFilter, setTypeFilter] = useState<'all' | SignupType>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const { maintenance, signups, prayerWall } = store;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const filteredSignups =
    typeFilter === 'all' ? signups : signups.filter((s) => s.type === typeFilter);
  const newCount = signups.filter((s) => s.status === 'new').length;

  const handlePhotoUpload = async (slotId: string, file?: File) => {
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressRasterFile(file);
      const res = updatePhotoSlot(slotId, compressed);
      if (!res.ok) setUploadError(res.error || 'Failed to save photo.');
      else notify('Photo updated and saved locally.');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Invalid image file.');
    }
  };

  const handleExport = () => {
    const json = exportStoreJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nlcjc-ph-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON downloaded.');
  };

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = importStoreJson(text);
      if (!res.ok) setUploadError(res.error || 'Import failed.');
      else {
        setUploadError(null);
        notify('Backup restored cleanly.');
      }
    } catch {
      setUploadError('Could not read JSON file.');
    }
  };

  const updateServiceField = (idx: number, key: 'title' | 'day' | 'time' | 'badge', val: string) => {
    const next = maintenance.services.map((s, i) => (i === idx ? { ...s, [key]: val } : s));
    updateMaintenance({ services: next });
  };

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'signups', label: 'Signups & Inquiries', icon: Inbox, badge: newCount || undefined },
    { id: 'maintenance', label: 'Maintenance & Banner', icon: ShieldAlert },
    { id: 'content', label: 'Schedule & Giving', icon: Calendar },
    { id: 'photos', label: 'Photo Manager', icon: ImageIcon },
    { id: 'prayer', label: 'Prayer Wall', icon: Heart, badge: prayerWall.length },
    { id: 'backup', label: 'Backup & Reset', icon: Database },
  ];

  const activeNav = navItems.find((n) => n.id === tab) || navItems[0];

  return (
    <div className="flex min-h-screen bg-[#F4F3EE] text-[#101612]">
      {/* Standalone Admin Left Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col justify-between border-r border-[#E3E1DA] bg-white lg:flex">
        <div>
          <div className="flex h-16 items-center gap-3 border-b border-[#E3E1DA] px-6">
            <img src={CHURCH_CONFIG.logo} alt="New Life Logo" className="h-7 w-7 object-contain" />
            <div className="leading-none">
              <p className="font-display text-base font-extrabold tracking-[-0.03em] text-[#101612]">
                newlife admin
              </p>
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#135E3B]">
                Operations Console
              </p>
            </div>
          </div>

          <nav className="p-3" aria-label="Admin sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`mb-1 flex w-full items-center justify-between px-3.5 py-3 text-left text-xs font-semibold transition ${
                    active
                      ? 'bg-[#101612] text-white'
                      : 'text-[#525E57] hover:bg-[#F4F3EE] hover:text-[#101612]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 font-mono text-[10px] ${
                        active ? 'bg-[#60BC67] text-[#101612]' : 'bg-[#F4F3EE] text-[#101612]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#E3E1DA] p-4">
          <div
            className={`mb-3 border px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] ${
              maintenance.maintenanceMode
                ? 'border-[#B42318] bg-[#FEF3F2] text-[#B42318]'
                : 'border-[#135E3B] bg-[#EAF2EC] text-[#135E3B]'
            }`}
          >
            {maintenance.maintenanceMode ? 'Maintenance Mode ON' : 'Public Site LIVE'}
          </div>
          <Link
            to="/"
            className="flex w-full items-center justify-center gap-2 border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-xs font-bold text-[#101612] transition hover:border-[#101612]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Public Site
          </Link>
        </div>
      </aside>

      {/* Main Standalone Admin Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Dedicated Admin Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E3E1DA] bg-white px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <img
              src={CHURCH_CONFIG.logo}
              alt="Logo"
              className="h-7 w-7 object-contain lg:hidden"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-[#101612]">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const next = !maintenance.maintenanceMode;
                updateMaintenance({ maintenanceMode: next });
                notify(next ? 'Maintenance mode enabled.' : 'Public site is LIVE.');
              }}
              className={`hidden px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] sm:inline-flex ${
                maintenance.maintenanceMode
                  ? 'bg-[#B42318] text-white'
                  : 'border border-[#E3E1DA] bg-[#FAF9F6] text-[#101612] hover:border-[#101612]'
              }`}
            >
              {maintenance.maintenanceMode ? 'Maintenance ON' : 'Maintenance OFF'}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 bg-[#135E3B] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#0D472C]"
            >
              View Site <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Mobile Admin Tab Selector */}
        <div className="flex overflow-x-auto border-b border-[#E3E1DA] bg-white lg:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 border-r border-[#E3E1DA] px-4 py-3 text-xs font-bold ${
                tab === item.id ? 'bg-[#101612] text-white' : 'text-[#525E57]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-5 sm:p-8">
          {/* KPI Bar */}
          <div className="grid grid-cols-2 gap-px bg-[#E3E1DA] border border-[#E3E1DA] lg:grid-cols-4">
            <div className="bg-white p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525E57]">
                Total Signups
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#101612]">
                {signups.length}
              </p>
            </div>
            <div className="bg-white p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525E57]">
                New / Unread
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#135E3B]">
                {newCount}
              </p>
            </div>
            <div className="bg-white p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525E57]">
                Prayer Wall
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#101612]">
                {prayerWall.length}
              </p>
            </div>
            <div className="bg-white p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525E57]">
                Photo Overrides
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#101612]">
                {Object.keys(maintenance.photoSlots).length} / {ADMIN_PHOTO_SLOT_LIST.length}
              </p>
            </div>
          </div>

          {/* Alerts */}
          {(toast || storageError || uploadError) && (
            <div className="mt-5 space-y-2">
              {toast && (
                <div className="flex items-center gap-2 border border-[#135E3B] bg-[#EAF2EC] px-4 py-3 text-xs font-semibold text-[#135E3B]">
                  <Check className="h-4 w-4" />
                  <span>{toast}</span>
                </div>
              )}
              {(storageError || uploadError) && (
                <div className="flex items-center justify-between gap-4 border border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318]">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {uploadError || storageError}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadError(null);
                      clearStorageError();
                    }}
                    className="font-mono uppercase underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Panel */}
          <div className="mt-6 border border-[#E3E1DA] bg-white p-6 sm:p-8">
            {tab === 'signups' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
                  <div className="flex flex-wrap gap-2">
                    {(['all', 'visit', 'connect', 'prayer'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTypeFilter(f)}
                        className={`border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] ${
                          typeFilter === f
                            ? 'border-[#101612] bg-[#101612] text-white'
                            : 'border-[#E3E1DA] text-[#525E57]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-[11px] text-[#525E57]">
                    Saved locally in data/site-store.json
                  </p>
                </div>

                {filteredSignups.length === 0 ? (
                  <div className="border border-[#E3E1DA] bg-[#FAF9F6] p-10 text-center">
                    <p className="font-display text-2xl font-bold text-[#101612]">
                      No signups yet.
                    </p>
                    <p className="mt-1 text-sm text-[#525E57]">
                      New RSVPs from Plan a Visit, Ministries, and Prayer appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[#E3E1DA]">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E3E1DA] bg-[#F4F3EE] font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                        <tr>
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Person</th>
                          <th className="px-4 py-3">Details</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E1DA]">
                        {filteredSignups.map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF9F6]">
                            <td className="px-4 py-4 font-mono text-[11px] uppercase text-[#135E3B]">
                              {item.type}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[#101612]">{item.fullName}</p>
                              <p className="font-mono text-xs text-[#525E57]">
                                {item.contact || '—'}
                              </p>
                            </td>
                            <td className="max-w-md px-4 py-4 text-xs text-[#525E57]">
                              {item.summary}
                            </td>
                            <td className="px-4 py-4">
                              <select
                                aria-label={`Status for ${item.fullName}`}
                                value={item.status}
                                onChange={(e) => {
                                  updateSignupStatus(item.id, e.target.value as SignupStatus);
                                  notify(`Updated ${item.fullName} to ${e.target.value}.`);
                                }}
                                className="border border-[#E3E1DA] bg-white px-2.5 py-1.5 font-mono text-[11px] uppercase"
                              >
                                {STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteSignup(item.id);
                                  notify('Signup removed.');
                                }}
                                className="inline-flex items-center gap-1 border border-[#E3E1DA] px-2.5 py-1.5 font-mono text-[10px] uppercase text-[#B42318] hover:border-[#B42318]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'maintenance' && (
              <div className="grid gap-8 lg:grid-cols-2">
                <div className="space-y-5 border border-[#E3E1DA] p-6">
                  <div className="flex items-center justify-between gap-4 border-b border-[#E3E1DA] pb-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#101612]">
                        Maintenance Mode
                      </h2>
                      <p className="mt-1 text-xs text-[#525E57]">
                        Shows a clean maintenance notice on all public pages while /admin remains open.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={maintenance.maintenanceMode}
                      onClick={() => {
                        const next = !maintenance.maintenanceMode;
                        updateMaintenance({ maintenanceMode: next });
                        notify(next ? 'Maintenance mode ON.' : 'Public site restored.');
                      }}
                      className={`px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] ${
                        maintenance.maintenanceMode
                          ? 'bg-[#B42318] text-white'
                          : 'border border-[#101612] bg-white text-[#101612]'
                      }`}
                    >
                      {maintenance.maintenanceMode ? 'Turn OFF' : 'Turn ON'}
                    </button>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                      Maintenance Headline
                    </label>
                    <input
                      type="text"
                      value={maintenance.maintenanceTitle}
                      onChange={(e) => updateMaintenance({ maintenanceTitle: e.target.value })}
                      className="mt-1.5 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                      Maintenance Message
                    </label>
                    <textarea
                      rows={4}
                      value={maintenance.maintenanceMessage}
                      onChange={(e) => updateMaintenance({ maintenanceMessage: e.target.value })}
                      className="mt-1.5 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-5 border border-[#E3E1DA] p-6">
                  <div className="flex items-center justify-between gap-4 border-b border-[#E3E1DA] pb-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#101612]">
                        Homepage Notice Strip
                      </h2>
                      <p className="mt-1 text-xs text-[#525E57]">
                        Optional church announcement shown below the hero.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={maintenance.announcementEnabled}
                      onClick={() =>
                        updateMaintenance({ announcementEnabled: !maintenance.announcementEnabled })
                      }
                      className={`px-4 py-2 font-mono text-xs uppercase ${
                        maintenance.announcementEnabled
                          ? 'bg-[#135E3B] text-white'
                          : 'border border-[#E3E1DA] text-[#525E57]'
                      }`}
                    >
                      {maintenance.announcementEnabled ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                      Notice Text
                    </label>
                    <input
                      type="text"
                      value={maintenance.announcementText}
                      onChange={(e) => updateMaintenance({ announcementText: e.target.value })}
                      className="mt-1.5 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                        Link Label
                      </label>
                      <input
                        type="text"
                        value={maintenance.announcementLinkLabel}
                        onChange={(e) => updateMaintenance({ announcementLinkLabel: e.target.value })}
                        className="mt-1.5 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#525E57]">
                        Link Route
                      </label>
                      <input
                        type="text"
                        value={maintenance.announcementLinkTo}
                        onChange={(e) => updateMaintenance({ announcementLinkTo: e.target.value })}
                        className="mt-1.5 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-4 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'content' && (
              <div className="space-y-8">
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-4 border border-[#E3E1DA] p-6">
                    <h2 className="font-display text-2xl font-bold text-[#101612]">Hero &amp; Contact</h2>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                        Hero Headline
                      </label>
                      <input
                        type="text"
                        value={maintenance.heroHeadline}
                        onChange={(e) => updateMaintenance({ heroHeadline: e.target.value })}
                        className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                        Hero Subtitle
                      </label>
                      <textarea
                        rows={3}
                        value={maintenance.heroSubtitle}
                        onChange={(e) => updateMaintenance({ heroSubtitle: e.target.value })}
                        className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                        Address
                      </label>
                      <input
                        type="text"
                        value={maintenance.contactAddress}
                        onChange={(e) => updateMaintenance({ contactAddress: e.target.value })}
                        className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                          Mobile Phone
                        </label>
                        <input
                          type="text"
                          value={maintenance.contactMobile}
                          onChange={(e) => updateMaintenance({ contactMobile: e.target.value })}
                          className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                          Facebook URL
                        </label>
                        <input
                          type="text"
                          value={maintenance.facebookUrl}
                          onChange={(e) => updateMaintenance({ facebookUrl: e.target.value })}
                          className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 border border-[#E3E1DA] p-6">
                    <h2 className="font-display text-2xl font-bold text-[#101612]">
                      Giving (GCash &amp; Bank)
                    </h2>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                        GCash Account Name
                      </label>
                      <input
                        type="text"
                        value={maintenance.givingGcashName}
                        onChange={(e) => updateMaintenance({ givingGcashName: e.target.value })}
                        className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                        GCash Number
                      </label>
                      <input
                        type="text"
                        value={maintenance.givingGcashNumber}
                        onChange={(e) => updateMaintenance({ givingGcashNumber: e.target.value })}
                        className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                          Bank Name
                        </label>
                        <input
                          type="text"
                          value={maintenance.givingBankName}
                          onChange={(e) => updateMaintenance({ givingBankName: e.target.value })}
                          className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#525E57]">
                          Bank Account Number
                        </label>
                        <input
                          type="text"
                          value={maintenance.givingBankAccountNumber}
                          onChange={(e) =>
                            updateMaintenance({ givingBankAccountNumber: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E3E1DA] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-[#E3E1DA] p-6">
                  <h2 className="font-display text-2xl font-bold text-[#101612]">Service Times</h2>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {maintenance.services.map((svc, idx) => (
                      <div key={svc.id} className="space-y-3 border border-[#E3E1DA] bg-[#FAF9F6] p-4">
                        <input
                          type="text"
                          value={svc.title}
                          onChange={(e) => updateServiceField(idx, 'title', e.target.value)}
                          className="w-full border border-[#E3E1DA] bg-white px-3 py-2 text-sm font-bold"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={svc.day}
                            onChange={(e) => updateServiceField(idx, 'day', e.target.value)}
                            className="border border-[#E3E1DA] bg-white px-3 py-2 font-mono text-xs"
                          />
                          <input
                            type="text"
                            value={svc.time}
                            onChange={(e) => updateServiceField(idx, 'time', e.target.value)}
                            className="border border-[#E3E1DA] bg-white px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'photos' && (
              <div>
                <p className="mb-6 text-sm text-[#525E57]">
                  All slots default to your real photos from facebook.com/nlcjcp.org. Replace any slot with a new image anytime.
                </p>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {ADMIN_PHOTO_SLOT_LIST.map((slot) => {
                    const override = maintenance.photoSlots[slot.id];
                    const activeSrc = override?.dataUrl || slot.defaultSrc;
                    return (
                      <div key={slot.id} className="border border-[#E3E1DA] bg-[#FAF9F6]">
                        <div className="aspect-[16/10] w-full overflow-hidden bg-[#E8E5DC]">
                          <img src={activeSrc} alt={slot.label} className="h-full w-full object-cover" />
                        </div>
                        <div className="p-4">
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#135E3B]">
                            {override ? 'Custom Upload' : 'Real Facebook Photo'}
                          </p>
                          <p className="mt-1 font-display text-lg font-bold text-[#101612]">
                            {slot.label}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#101612] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white hover:bg-[#135E3B]">
                              <ImageIcon className="h-3.5 w-3.5" />
                              Replace
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(slot.id, e.target.files?.[0])}
                              />
                            </label>
                            {override && (
                              <button
                                type="button"
                                onClick={() => {
                                  clearPhotoSlot(slot.id);
                                  notify(`Restored default photo for ${slot.label}.`);
                                }}
                                className="border border-[#E3E1DA] bg-white px-3 py-2 font-mono text-[10px] uppercase text-[#525E57]"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'prayer' && (
              <div className="divide-y divide-[#E3E1DA] border border-[#E3E1DA]">
                {prayerWall.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-start justify-between gap-4 p-5 hover:bg-[#FAF9F6]"
                  >
                    <div className="max-w-2xl">
                      <p className="font-bold text-[#101612]">
                        {entry.author}{' '}
                        <span className="ml-2 font-mono text-[10px] uppercase text-[#135E3B]">
                          {entry.category}
                        </span>
                      </p>
                      <p className="mt-1.5 text-sm text-[#525E57]">“{entry.message}”</p>
                      <p className="mt-1 font-mono text-[11px] text-[#525E57]">
                        {entry.prayedCount} prayed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deletePrayerWallEntry(entry.id);
                        notify('Prayer wall entry deleted.');
                      }}
                      className="inline-flex items-center gap-1.5 border border-[#E3E1DA] px-3 py-1.5 font-mono text-[10px] uppercase text-[#B42318] hover:border-[#B42318]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {tab === 'backup' && (
              <div className="grid gap-6 md:grid-cols-3">
                <div className="border border-[#E3E1DA] p-6">
                  <h3 className="font-display text-2xl font-bold text-[#101612]">Export Backup</h3>
                  <p className="mt-2 text-xs text-[#525E57]">
                    Download signups, settings, prayer notes, and photo overrides as JSON.
                  </p>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="mt-5 inline-flex items-center gap-2 bg-[#101612] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white"
                  >
                    <Download className="h-4 w-4" /> Export JSON
                  </button>
                </div>

                <div className="border border-[#E3E1DA] p-6">
                  <h3 className="font-display text-2xl font-bold text-[#101612]">Import Backup</h3>
                  <p className="mt-2 text-xs text-[#525E57]">
                    Restore a previously exported JSON backup file.
                  </p>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => handleImportFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="mt-5 inline-flex items-center gap-2 border border-[#101612] bg-white px-5 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#101612]"
                  >
                    <Upload className="h-4 w-4" /> Import JSON
                  </button>
                </div>

                <div className="border border-[#B42318]/40 bg-[#FEF3F2]/50 p-6">
                  <h3 className="font-display text-2xl font-bold text-[#101612]">Reset Defaults</h3>
                  <p className="mt-2 text-xs text-[#525E57]">
                    Clears all signups and restores clean default settings &amp; Facebook photos.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetStoreToDefaults();
                      notify('Store reset to clean defaults.');
                    }}
                    className="mt-5 inline-flex items-center gap-2 bg-[#B42318] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white"
                  >
                    <RotateCcw className="h-4 w-4" /> Reset Store
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
