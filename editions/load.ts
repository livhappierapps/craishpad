import type { EditionConfig, EditionId } from './types';
import privateJson from './private.json';
import publicJson from './public.json';

/**
 * Edition definitions are JSON so app.config.ts (loaded by Node without a TS loader for
 * imports) and the app read the exact same data. The private definition holds only reserved
 * IDs and locked-down flags, never personal content.
 */
export const EDITIONS: Readonly<Record<EditionId, EditionConfig>> = Object.freeze({
  public: publicJson as EditionConfig,
  private: privateJson as EditionConfig,
});

/** Unknown editions throw, so a typo can never build one edition's settings under another's name. */
export function resolveEdition(value: unknown): EditionId {
  if (value === undefined || value === null || value === '') return 'public';
  if (value === 'public' || value === 'private') return value;
  throw new Error(`Unknown app edition "${String(value)}".`);
}

export function loadEdition(value: unknown): EditionConfig {
  return EDITIONS[resolveEdition(value)];
}
