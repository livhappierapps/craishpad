/**
 * Build-time edition and feature flags (see the editions design). Read-only; never toggled
 * remotely. Bundle IDs are intentionally not set yet (pending the owner's confirmation).
 */
import Constants from 'expo-constants';

export type EditionId = 'public' | 'private';

export interface EditionFlags {
  vaultMandatory: boolean;
  cloudSyncAllowed: boolean;
  syncTargets: 'google-drive'[];
  memoryMachineAllowed: boolean;
  clipboardPersonaCopy: boolean;
  telemetryAllowed: boolean;
  webAllowed: boolean;
  passcodeRequired: boolean;
}

export const EDITION_FLAGS: Record<EditionId, EditionFlags> = {
  public: {
    vaultMandatory: true,
    cloudSyncAllowed: true,
    syncTargets: ['google-drive'],
    memoryMachineAllowed: true,
    clipboardPersonaCopy: false,
    telemetryAllowed: false,
    webAllowed: true,
    passcodeRequired: false,
  },
  private: {
    vaultMandatory: true,
    cloudSyncAllowed: false,
    syncTargets: [],
    memoryMachineAllowed: false,
    clipboardPersonaCopy: false,
    telemetryAllowed: false,
    webAllowed: false,
    passcodeRequired: false,
  },
};

export function resolveEdition(value: unknown): EditionId {
  if (value === undefined || value === null) return 'public';
  if (value === 'public' || value === 'private') return value;
  throw new Error(`Unknown app edition "${String(value)}".`);
}

export const EDITION: EditionId = resolveEdition(Constants.expoConfig?.extra?.edition);
export const FLAGS: Readonly<EditionFlags> = Object.freeze({ ...EDITION_FLAGS[EDITION] });

/** One local profile for now; the vault is keyed per profile so more can be added later. */
export const DEFAULT_PROFILE_ID = 'default';

/** Auto-lock after this long in the background. */
export const AUTO_LOCK_MS = 2 * 60 * 1000;
