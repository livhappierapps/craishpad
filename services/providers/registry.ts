/**
 * Provider allowlist. Every chat request resolves its endpoint here first; a provider or
 * endpoint the edition does not allow is refused before any network call.
 */
import type { EditionFlags, ProviderId } from '@/editions/types';

export interface ProviderInfo {
  id: Exclude<ProviderId, 'custom'>;
  label: string;
  /** Pinned HTTPS API base (no trailing slash). */
  apiBase: string;
}

export const PROVIDERS: Readonly<Record<Exclude<ProviderId, 'custom'>, ProviderInfo>> = Object.freeze({
  xai: { id: 'xai', label: 'xAI', apiBase: 'https://api.x.ai/v1' },
});

export class ProviderNotAllowedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderNotAllowedError';
  }
}

function normalize(apiBase: string) {
  return apiBase.trim().replace(/\/+$/, '');
}

/** Which provider an API base belongs to ('custom' when it matches no pinned provider). */
export function providerFor(apiBase: string): ProviderId {
  const base = normalize(apiBase).toLowerCase();
  const match = Object.values(PROVIDERS).find((provider) => provider.apiBase.toLowerCase() === base);
  return match ? match.id : 'custom';
}

export function allowedProviderList(flags: Pick<EditionFlags, 'allowedProviders'>) {
  return Object.values(PROVIDERS).filter((provider) => flags.allowedProviders.includes(provider.id));
}

export function canUseCustomApiBase(flags: Pick<EditionFlags, 'allowedProviders' | 'customApiBaseAllowed'>) {
  return flags.customApiBaseAllowed && flags.allowedProviders.includes('custom');
}

/** Returns the endpoint to call, or throws ProviderNotAllowedError. */
export function resolveChatEndpoint(
  apiBase: string,
  flags: Pick<EditionFlags, 'allowedProviders' | 'customApiBaseAllowed'>,
): string {
  let url: URL;
  try {
    url = new URL(apiBase.trim());
  } catch {
    throw new ProviderNotAllowedError('Enter a valid HTTPS API base URL in Link.');
  }
  if (url.protocol !== 'https:') {
    throw new ProviderNotAllowedError('The model endpoint must use HTTPS so the API key is not sent in plain text.');
  }
  const provider = providerFor(apiBase);
  if (provider === 'custom') {
    if (!canUseCustomApiBase(flags)) {
      throw new ProviderNotAllowedError('This edition only sends chats to its approved provider. Pick it in Link.');
    }
  } else if (!flags.allowedProviders.includes(provider)) {
    throw new ProviderNotAllowedError('This provider is not allowed in this edition.');
  }
  return `${normalize(apiBase)}/chat/completions`;
}
