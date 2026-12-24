export type SignupType = 'visit' | 'connect' | 'prayer' | 'contact';
export type SignupStatus = 'new' | 'contacted' | 'scheduled' | 'archived';

export interface SignupRecord {
  id: string;
  type: SignupType;
  fullName: string;
  contact: string;
  status: SignupStatus;
  createdAt: string;
  updatedAt: string;
  summary: string;
  details: Record<string, string | boolean>;
}

export interface EditableService {
  id: string;
  badge: string;
  title: string;
  day: string;
  time: string;
  description: string;
}

export interface PhotoSlotOverride {
  dataUrl: string;
  caption?: string;
  updatedAt: string;
}

export interface SiteMaintenanceConfig {
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLinkLabel: string;
  announcementLinkTo: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  contactAddress: string;
  contactMobile: string;
  contactEmail: string;
  facebookUrl: string;
  services: EditableService[];
  givingNotice: string;
  givingGcashName: string;
  givingGcashNumber: string;
  givingBankName: string;
  givingBankAccountName: string;
  givingBankAccountNumber: string;
  givingBankBranch: string;
  photoSlots: Record<string, PhotoSlotOverride>;
}

export interface PrayerWallEntry {
  id: string;
  author: string;
  category: string;
  message: string;
  prayedCount: number;
  createdAt: string;
}

export interface SiteStoreState {
  version: 1;
  updatedAt: string;
  signups: SignupRecord[];
  maintenance: SiteMaintenanceConfig;
  prayerWall: PrayerWallEntry[];
}

export const SITE_STORE_STORAGE_KEY = 'nlcjc_ph_site_store_v2';
export const SITE_STORE_ENDPOINT = '/__nlcjc_store';
export const DEFAULT_STORE_EPOCH = '1970-01-01T00:00:00.000Z';
export const RASTER_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp|gif);base64,/i;

const VALID_SIGNUP_TYPES: readonly SignupType[] = ['visit', 'connect', 'prayer', 'contact'];
const VALID_SIGNUP_STATUSES: readonly SignupStatus[] = ['new', 'contacted', 'scheduled', 'archived'];

export const DEFAULT_SERVICES: EditableService[] = [
  {
    id: 'sunday-worship',
    badge: 'Sunday',
    title: 'Sunday Divine Worship',
    day: 'Every Sunday',
    time: '9:00 AM Onwards',
    description:
      'Congregational worship, preaching from Scripture, prayer for families, and fellowship afterwards.',
  },
  {
    id: 'midweek-night',
    badge: 'Midweek',
    title: 'Mid-Week Night Service',
    day: 'Wednesday Evenings',
    time: '7:00 PM',
    description:
      'Evening evangelistic worship, Bible teaching, and united prayer for the week ahead.',
  },
];

export const DEFAULT_PRAYER_WALL: PrayerWallEntry[] = [
  {
    id: 'pw-1',
    author: 'Church Family',
    category: 'Thanksgiving',
    message:
      'Thanking God for His faithfulness over our congregation, safe travels, and every answered prayer this season.',
    prayedCount: 19,
    createdAt: DEFAULT_STORE_EPOCH,
  },
  {
    id: 'pw-2',
    author: 'Youth Fellowship',
    category: 'Wisdom & Studies',
    message:
      'Praying for peace, focus, and bold faith for all students and young adults in their studies and work.',
    prayedCount: 14,
    createdAt: DEFAULT_STORE_EPOCH,
  },
  {
    id: 'pw-3',
    author: 'Congregation Note',
    category: 'Healing & Peace',
    message:
      'Asking the Lord Jesus to bring healing, strength, and comfort to every home facing quiet battles this week.',
    prayedCount: 23,
    createdAt: DEFAULT_STORE_EPOCH,
  },
];

export const DEFAULT_MAINTENANCE_CONFIG: SiteMaintenanceConfig = {
  maintenanceMode: false,
  maintenanceTitle: 'Site Maintenance in Progress',
  maintenanceMessage:
    'We are currently updating our website. Join us this Sunday at 9:00 AM onwards or connect with us on Facebook (@nlcjcp.org).',
  announcementEnabled: true,
  announcementText: 'Sunday Worship 9:00 AM Onwards · Midweek Night Service Wednesdays at 7:00 PM',
  announcementLinkLabel: 'Plan a Visit',
  announcementLinkTo: '/visit',
  heroEyebrow: 'NEW LIFE CHURCH OF JESUS CHRIST · PHILIPPINES',
  heroHeadline: 'You belong here.',
  heroSubtitle:
    'A Christ-centered church family gathered in worship, grounded in Scripture, and open to every generation.',
  contactAddress: 'Barangay Balugo, Albuera, Leyte, Philippines 6542',
  contactMobile: '0906 444 5610',
  contactEmail: 'hello@nlcjcp.org',
  facebookUrl: 'https://www.facebook.com/nlcjcp.org',
  services: DEFAULT_SERVICES,
  givingNotice:
    'Official GCash and bank account details are currently placeholders and will be updated by the church treasury. In the meantime, you may give in person during service or message us on Facebook.',
  givingGcashName: 'New Life Church of Jesus Christ Philippines (Placeholder)',
  givingGcashNumber: '09XX XXX XXXX (To Be Updated)',
  givingBankName: 'Philippine Bank (To Be Updated)',
  givingBankAccountName: 'New Life Church of Jesus Christ Philippines',
  givingBankAccountNumber: 'XXXX-XXXX-XXXX (Placeholder)',
  givingBankBranch: 'Leyte Branch',
  photoSlots: {},
};

export const DEFAULT_SITE_STORE: SiteStoreState = {
  version: 1,
  updatedAt: DEFAULT_STORE_EPOCH,
  signups: [],
  maintenance: DEFAULT_MAINTENANCE_CONFIG,
  prayerWall: DEFAULT_PRAYER_WALL,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidRasterDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!RASTER_DATA_URL_PATTERN.test(trimmed)) return false;
  const commaIdx = trimmed.indexOf(',');
  return commaIdx !== -1 && trimmed.length > commaIdx + 4;
}

export function cloneDefaultServices(): EditableService[] {
  return DEFAULT_SERVICES.map((s) => ({ ...s }));
}

export function cloneDefaultPrayerWall(): PrayerWallEntry[] {
  return DEFAULT_PRAYER_WALL.map((p) => ({ ...p }));
}

export function cloneDefaultStore(): SiteStoreState {
  return {
    version: 1,
    updatedAt: DEFAULT_STORE_EPOCH,
    signups: [],
    maintenance: {
      ...DEFAULT_MAINTENANCE_CONFIG,
      services: cloneDefaultServices(),
      photoSlots: {},
    },
    prayerWall: cloneDefaultPrayerWall(),
  };
}

function pickString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function pickNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function pickIsoTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return fallback;
}

function normalizeServices(rawServices: unknown): EditableService[] {
  if (!Array.isArray(rawServices)) return cloneDefaultServices();
  const normalized: EditableService[] = [];
  for (let i = 0; i < rawServices.length; i += 1) {
    const item = rawServices[i];
    if (!isPlainObject(item)) continue;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const day = typeof item.day === 'string' ? item.day.trim() : '';
    const time = typeof item.time === 'string' ? item.time.trim() : '';
    if (!title || !day || !time) continue;
    const id =
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : `service-${i + 1}`;
    normalized.push({
      id,
      badge: typeof item.badge === 'string' && item.badge.trim().length > 0 ? item.badge : 'Service',
      title,
      day,
      time,
      description: typeof item.description === 'string' ? item.description : '',
    });
  }
  return normalized.length > 0 ? normalized : cloneDefaultServices();
}

function normalizePhotoSlots(rawSlots: unknown): Record<string, PhotoSlotOverride> {
  if (!isPlainObject(rawSlots)) return {};
  const out: Record<string, PhotoSlotOverride> = {};
  for (const [slotId, entry] of Object.entries(rawSlots)) {
    if (!slotId || !isPlainObject(entry)) continue;
    if (!isValidRasterDataUrl(entry.dataUrl)) continue;
    out[slotId] = {
      dataUrl: entry.dataUrl.trim(),
      caption: typeof entry.caption === 'string' ? entry.caption : undefined,
      updatedAt: pickIsoTimestamp(entry.updatedAt, DEFAULT_STORE_EPOCH),
    };
  }
  return out;
}

function normalizeSignups(rawSignups: unknown): SignupRecord[] {
  if (!Array.isArray(rawSignups)) return [];
  const out: SignupRecord[] = [];
  for (const item of rawSignups) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : '';
    const type = item.type as SignupType;
    const status = item.status as SignupStatus;
    if (!id || !VALID_SIGNUP_TYPES.includes(type)) continue;
    const normalizedStatus: SignupStatus = VALID_SIGNUP_STATUSES.includes(status) ? status : 'new';

    const details: Record<string, string | boolean> = {};
    if (isPlainObject(item.details)) {
      for (const [k, v] of Object.entries(item.details)) {
        if (typeof v === 'string' || typeof v === 'boolean') {
          details[k] = v;
        } else if (typeof v === 'number') {
          details[k] = String(v);
        }
      }
    }

    out.push({
      id,
      type,
      fullName: pickNonEmptyString(item.fullName, 'Guest'),
      contact: pickString(item.contact, ''),
      status: normalizedStatus,
      createdAt: pickIsoTimestamp(item.createdAt, DEFAULT_STORE_EPOCH),
      updatedAt: pickIsoTimestamp(item.updatedAt, DEFAULT_STORE_EPOCH),
      summary: pickString(item.summary, ''),
      details,
    });
  }
  return out;
}

function normalizePrayerWall(rawPrayerWall: unknown): PrayerWallEntry[] {
  if (!Array.isArray(rawPrayerWall)) return cloneDefaultPrayerWall();
  const out: PrayerWallEntry[] = [];
  for (const item of rawPrayerWall) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : '';
    const message = typeof item.message === 'string' ? item.message.trim() : '';
    if (!id || !message) continue;
    const rawCount =
      typeof item.prayedCount === 'number' && Number.isFinite(item.prayedCount)
        ? Math.max(0, Math.floor(item.prayedCount))
        : 0;
    out.push({
      id,
      author: pickNonEmptyString(item.author, 'Church Family'),
      category: pickNonEmptyString(item.category, 'Prayer'),
      message,
      prayedCount: rawCount,
      createdAt: pickIsoTimestamp(item.createdAt, DEFAULT_STORE_EPOCH),
    });
  }
  return out;
}

export function normalizeStoreState(raw: unknown): SiteStoreState {
  const defaults = cloneDefaultStore();
  if (!isPlainObject(raw)) return defaults;

  const rawMaint = isPlainObject(raw.maintenance) ? raw.maintenance : {};
  const dm = DEFAULT_MAINTENANCE_CONFIG;

  return {
    version: 1,
    updatedAt: pickIsoTimestamp(raw.updatedAt, DEFAULT_STORE_EPOCH),
    signups: normalizeSignups(raw.signups),
    maintenance: {
      maintenanceMode: pickBoolean(rawMaint.maintenanceMode, dm.maintenanceMode),
      maintenanceTitle: pickNonEmptyString(rawMaint.maintenanceTitle, dm.maintenanceTitle),
      maintenanceMessage: pickNonEmptyString(rawMaint.maintenanceMessage, dm.maintenanceMessage),
      announcementEnabled: pickBoolean(rawMaint.announcementEnabled, dm.announcementEnabled),
      announcementText: pickString(rawMaint.announcementText, dm.announcementText),
      announcementLinkLabel: pickNonEmptyString(
        rawMaint.announcementLinkLabel,
        dm.announcementLinkLabel,
      ),
      announcementLinkTo: pickNonEmptyString(rawMaint.announcementLinkTo, dm.announcementLinkTo),
      heroEyebrow: pickNonEmptyString(rawMaint.heroEyebrow, dm.heroEyebrow),
      heroHeadline: pickNonEmptyString(rawMaint.heroHeadline, dm.heroHeadline),
      heroSubtitle: pickNonEmptyString(rawMaint.heroSubtitle, dm.heroSubtitle),
      contactAddress: pickNonEmptyString(rawMaint.contactAddress, dm.contactAddress),
      contactMobile: pickNonEmptyString(rawMaint.contactMobile, dm.contactMobile),
      contactEmail: pickString(rawMaint.contactEmail, dm.contactEmail),
      facebookUrl: pickNonEmptyString(rawMaint.facebookUrl, dm.facebookUrl),
      services: normalizeServices(rawMaint.services),
      givingNotice: pickNonEmptyString(rawMaint.givingNotice, dm.givingNotice),
      givingGcashName: pickNonEmptyString(rawMaint.givingGcashName, dm.givingGcashName),
      givingGcashNumber: pickNonEmptyString(rawMaint.givingGcashNumber, dm.givingGcashNumber),
      givingBankName: pickNonEmptyString(rawMaint.givingBankName, dm.givingBankName),
      givingBankAccountName: pickNonEmptyString(
        rawMaint.givingBankAccountName,
        dm.givingBankAccountName,
      ),
      givingBankAccountNumber: pickNonEmptyString(
        rawMaint.givingBankAccountNumber,
        dm.givingBankAccountNumber,
      ),
      givingBankBranch: pickNonEmptyString(rawMaint.givingBankBranch, dm.givingBankBranch),
      photoSlots: normalizePhotoSlots(rawMaint.photoSlots),
    },
    prayerWall: normalizePrayerWall(raw.prayerWall),
  };
}

export function readLocalStore(): { hasStored: boolean; state: SiteStoreState } {
  try {
    const raw = window.localStorage.getItem(SITE_STORE_STORAGE_KEY);
    if (!raw) return { hasStored: false, state: cloneDefaultStore() };
    const parsed = JSON.parse(raw) as unknown;
    return { hasStored: true, state: normalizeStoreState(parsed) };
  } catch {
    return { hasStored: false, state: cloneDefaultStore() };
  }
}

export function writeLocalStore(state: SiteStoreState): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(SITE_STORE_STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Browser storage limit reached. Try a smaller photo or clear an unused slot.',
    };
  }
}

export async function fetchRemoteStore(): Promise<SiteStoreState | null> {
  try {
    const res = await fetch(SITE_STORE_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) return null;

    const payload = (await res.json()) as unknown;
    if (!isPlainObject(payload) || payload.ok !== true || !isPlainObject(payload.data)) {
      return null;
    }
    return normalizeStoreState(payload.data);
  } catch {
    return null;
  }
}

export async function pushRemoteStore(
  state: SiteStoreState,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(SITE_STORE_ENDPOINT, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(state),
    });
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) return { ok: true };
    if (!res.ok) {
      try {
        const body = (await res.json()) as unknown;
        if (isPlainObject(body) && typeof body.error === 'string') {
          return { ok: false, error: body.error };
        }
      } catch {
        // ignore
      }
      return { ok: false, error: 'Failed to sync store to local file backend.' };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

export function createRecordId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function toTelHref(mobile: string): string {
  const cleaned = mobile.replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : 'tel:09064445610';
}

export function isValidStoreImportCandidate(raw: unknown): boolean {
  if (!isPlainObject(raw)) return false;
  if (raw.version !== undefined && raw.version !== 1) return false;
  return Array.isArray(raw.signups) || isPlainObject(raw.maintenance) || Array.isArray(raw.prayerWall);
}
