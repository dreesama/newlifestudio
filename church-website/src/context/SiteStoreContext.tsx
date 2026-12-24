import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  cloneDefaultStore,
  createRecordId,
  fetchRemoteStore,
  isValidRasterDataUrl,
  isValidStoreImportCandidate,
  normalizeStoreState,
  PrayerWallEntry,
  pushRemoteStore,
  readLocalStore,
  SITE_STORE_STORAGE_KEY,
  SiteMaintenanceConfig,
  SiteStoreState,
  SignupRecord,
  SignupStatus,
  SignupType,
  writeLocalStore,
} from '../data/siteStore';

export interface MutationResult {
  ok: boolean;
  error?: string;
}

export interface AddSignupInput {
  type: SignupType;
  fullName: string;
  contact: string;
  summary: string;
  details: Record<string, string | boolean>;
  status?: SignupStatus;
}

export interface AddPrayerWallInput {
  author: string;
  category: string;
  message: string;
}

export interface SiteStoreContextValue {
  store: SiteStoreState;
  storageError: string | null;
  clearStorageError: () => void;
  addSignup: (input: AddSignupInput) => MutationResult & { record: SignupRecord };
  updateSignupStatus: (id: string, status: SignupStatus) => MutationResult;
  deleteSignup: (id: string) => MutationResult;
  updateMaintenance: (patch: Partial<SiteMaintenanceConfig>) => MutationResult;
  updatePhotoSlot: (slotId: string, dataUrl: string, caption?: string) => MutationResult;
  clearPhotoSlot: (slotId: string) => MutationResult;
  addPrayerWallEntry: (input: AddPrayerWallInput) => MutationResult & { entry: PrayerWallEntry };
  incrementPrayerCount: (id: string) => MutationResult;
  deletePrayerWallEntry: (id: string) => MutationResult;
  exportStoreJson: () => string;
  importStoreJson: (rawJson: string) => MutationResult;
  resetStoreToDefaults: () => MutationResult;
}

const SiteStoreContext = createContext<SiteStoreContextValue | undefined>(undefined);

export const SiteStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRef = useRef<{ hasStored: boolean; state: SiteStoreState } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = readLocalStore();
  }

  const [store, setStoreState] = useState<SiteStoreState>(initialRef.current.state);
  const storeRef = useRef<SiteStoreState>(initialRef.current.state);
  const [storageError, setStorageError] = useState<string | null>(null);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  useEffect(() => {
    let active = true;
    const hasLocalStored = initialRef.current?.hasStored ?? false;

    fetchRemoteStore().then((remote) => {
      if (!active || !remote) return;
      const localTs = Date.parse(storeRef.current.updatedAt) || 0;
      const remoteTs = Date.parse(remote.updatedAt) || 0;
      if (!hasLocalStored || remoteTs > localTs) {
        storeRef.current = remote;
        setStoreState(remote);
        const localWrite = writeLocalStore(remote);
        if (!localWrite.ok && localWrite.error) {
          setStorageError(localWrite.error);
        }
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SITE_STORE_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as unknown;
        const normalized = normalizeStoreState(parsed);
        storeRef.current = normalized;
        setStoreState(normalized);
      } catch {
        // Ignore malformed external storage writes
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const commitState = useCallback(
    (updater: (prev: SiteStoreState) => SiteStoreState): MutationResult => {
      const nowIso = new Date().toISOString();
      const candidate = updater(storeRef.current);
      const nextState = normalizeStoreState({
        ...candidate,
        version: 1,
        updatedAt: nowIso,
      });

      const localResult = writeLocalStore(nextState);
      if (!localResult.ok) {
        const message =
          localResult.error ?? 'Unable to save changes to browser storage.';
        setStorageError(message);
        return { ok: false, error: message };
      }

      storeRef.current = nextState;
      setStoreState(nextState);
      setStorageError(null);

      void pushRemoteStore(nextState).then((remoteResult) => {
        if (!remoteResult.ok && remoteResult.error) {
          setStorageError(remoteResult.error);
        }
      });

      return { ok: true };
    },
    [],
  );

  const addSignup = useCallback(
    (input: AddSignupInput): MutationResult & { record: SignupRecord } => {
      const nowIso = new Date().toISOString();
      const record: SignupRecord = {
        id: createRecordId(input.type),
        type: input.type,
        fullName: input.fullName.trim() || 'Guest',
        contact: input.contact.trim(),
        status: input.status ?? 'new',
        createdAt: nowIso,
        updatedAt: nowIso,
        summary: input.summary.trim(),
        details: { ...input.details },
      };

      const result = commitState((prev) => ({
        ...prev,
        signups: [record, ...prev.signups],
      }));

      return { ...result, record };
    },
    [commitState],
  );

  const updateSignupStatus = useCallback(
    (id: string, status: SignupStatus): MutationResult => {
      const nowIso = new Date().toISOString();
      return commitState((prev) => ({
        ...prev,
        signups: prev.signups.map((item) =>
          item.id === id ? { ...item, status, updatedAt: nowIso } : item,
        ),
      }));
    },
    [commitState],
  );

  const deleteSignup = useCallback(
    (id: string): MutationResult => {
      return commitState((prev) => ({
        ...prev,
        signups: prev.signups.filter((item) => item.id !== id),
      }));
    },
    [commitState],
  );

  const updateMaintenance = useCallback(
    (patch: Partial<SiteMaintenanceConfig>): MutationResult => {
      return commitState((prev) => ({
        ...prev,
        maintenance: {
          ...prev.maintenance,
          ...patch,
        },
      }));
    },
    [commitState],
  );

  const updatePhotoSlot = useCallback(
    (slotId: string, dataUrl: string, caption?: string): MutationResult => {
      if (!isValidRasterDataUrl(dataUrl)) {
        const message =
          'Only raster image formats (JPEG, PNG, WebP, GIF) are supported for photo slots.';
        setStorageError(message);
        return { ok: false, error: message };
      }

      const nowIso = new Date().toISOString();
      return commitState((prev) => ({
        ...prev,
        maintenance: {
          ...prev.maintenance,
          photoSlots: {
            ...prev.maintenance.photoSlots,
            [slotId]: {
              dataUrl: dataUrl.trim(),
              caption: caption?.trim() || prev.maintenance.photoSlots[slotId]?.caption,
              updatedAt: nowIso,
            },
          },
        },
      }));
    },
    [commitState],
  );

  const clearPhotoSlot = useCallback(
    (slotId: string): MutationResult => {
      return commitState((prev) => {
        const nextSlots = { ...prev.maintenance.photoSlots };
        delete nextSlots[slotId];
        return {
          ...prev,
          maintenance: {
            ...prev.maintenance,
            photoSlots: nextSlots,
          },
        };
      });
    },
    [commitState],
  );

  const addPrayerWallEntry = useCallback(
    (input: AddPrayerWallInput): MutationResult & { entry: PrayerWallEntry } => {
      const nowIso = new Date().toISOString();
      const entry: PrayerWallEntry = {
        id: createRecordId('pw'),
        author: input.author.trim() || 'Congregation Prayer Note',
        category: input.category.trim() || 'Prayer & Care',
        message: input.message.trim(),
        prayedCount: 1,
        createdAt: nowIso,
      };

      const result = commitState((prev) => ({
        ...prev,
        prayerWall: [entry, ...prev.prayerWall],
      }));

      return { ...result, entry };
    },
    [commitState],
  );

  const incrementPrayerCount = useCallback(
    (id: string): MutationResult => {
      return commitState((prev) => ({
        ...prev,
        prayerWall: prev.prayerWall.map((entry) =>
          entry.id === id ? { ...entry, prayedCount: entry.prayedCount + 1 } : entry,
        ),
      }));
    },
    [commitState],
  );

  const deletePrayerWallEntry = useCallback(
    (id: string): MutationResult => {
      return commitState((prev) => ({
        ...prev,
        prayerWall: prev.prayerWall.filter((entry) => entry.id !== id),
      }));
    },
    [commitState],
  );

  const exportStoreJson = useCallback(() => {
    return JSON.stringify(storeRef.current, null, 2);
  }, []);

  const importStoreJson = useCallback(
    (rawJson: string): MutationResult => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        const message = 'Invalid JSON file. Please select a valid church backup (.json) file.';
        setStorageError(message);
        return { ok: false, error: message };
      }

      if (!isValidStoreImportCandidate(parsed)) {
        const message =
          'Backup file does not match the New Life Church store schema (version 1).';
        setStorageError(message);
        return { ok: false, error: message };
      }

      return commitState(() => normalizeStoreState(parsed));
    },
    [commitState],
  );

  const resetStoreToDefaults = useCallback((): MutationResult => {
    return commitState(() => cloneDefaultStore());
  }, [commitState]);

  return (
    <SiteStoreContext.Provider
      value={{
        store,
        storageError,
        clearStorageError,
        addSignup,
        updateSignupStatus,
        deleteSignup,
        updateMaintenance,
        updatePhotoSlot,
        clearPhotoSlot,
        addPrayerWallEntry,
        incrementPrayerCount,
        deletePrayerWallEntry,
        exportStoreJson,
        importStoreJson,
        resetStoreToDefaults,
      }}
    >
      {children}
    </SiteStoreContext.Provider>
  );
};

export function useSiteStore(): SiteStoreContextValue {
  const ctx = useContext(SiteStoreContext);
  if (!ctx) {
    throw new Error('useSiteStore must be used within a SiteStoreProvider');
  }
  return ctx;
}
