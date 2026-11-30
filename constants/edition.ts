/**
 * Build-time edition and feature flags (see editions/). Read-only; never toggled remotely.
 * The flags come from the edition definitions compiled into the app, not from the config
 * payload, so they cannot be changed without a new build.
 */
import Constants from 'expo-constants';
import { EDITIONS, resolveEdition } from '@/editions/load';
import type { EditionFlags, EditionId } from '@/editions/types';

export type { EditionFlags, EditionId, ProviderId, TabId } from '@/editions/types';
export { resolveEdition } from '@/editions/load';

export const EDITION_FLAGS: Readonly<Record<EditionId, EditionFlags>> = Object.freeze({
  public: EDITIONS.public.flags,
  private: EDITIONS.private.flags,
});

export const EDITION: EditionId = resolveEdition(Constants.expoConfig?.extra?.edition);
export const FLAGS: Readonly<EditionFlags> = Object.freeze({ ...EDITION_FLAGS[EDITION] });

/** One local profile for now; the vault is keyed per profile so more can be added later. */
export const DEFAULT_PROFILE_ID = 'default';

/** Auto-lock after this long in the background. */
export const AUTO_LOCK_MS = 2 * 60 * 1000;
