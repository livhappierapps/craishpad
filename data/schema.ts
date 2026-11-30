/**
 * Data shapes and validation for companion data. Pure TypeScript (no React Native
 * imports) so the vault, migration and tests can use it directly.
 */

export type MessageRole = 'user' | 'companion';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: string;
}

export interface PendingChatReply {
  id: string;
  text: string;
  createdAt: string;
}

export interface MemoryNote {
  id: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  updatedAt: string;
}

export interface PersonaProfile {
  personalPrompt?: string;
  personalLetter?: string;
  name: string;
  vibe: string;
  values: string;
  voice: string;
  lore: string;
  work: string;
  bounds: string;
}

export interface ProviderSettings {
  apiBase: string;
  model: string;
}

export interface CrashPadData {
  version: 1;
  messages: ChatMessage[];
  memories: MemoryNote[];
  persona: PersonaProfile;
  conversationVault: string;
  provider: ProviderSettings;
  /** Memory Machine continuity context the user last accepted through the approval gate. */
  continuityContext?: string;
  /** System-prompt template version the user last accepted (see services/promptTemplate.ts). */
  promptTemplateVersion?: number;
}

export const emptyCrashPadData: CrashPadData = {
  version: 1,
  messages: [],
  memories: [],
  persona: {
    name: '',
    vibe: '',
    values: '',
    voice: '',
    lore: '',
    work: '',
    bounds: '',
  },
  conversationVault: '',
  provider: { apiBase: 'https://api.x.ai/v1', model: '' },
};

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const personaFields: (keyof PersonaProfile)[] = [
  'name',
  'vibe',
  'values',
  'voice',
  'lore',
  'work',
  'bounds',
];

export function validateCrashPadData(value: unknown): value is CrashPadData {
  if (!isObject(value) || value.version !== 1) return false;
  if (!Array.isArray(value.messages) || !Array.isArray(value.memories)) return false;
  if (!isObject(value.persona) || !isObject(value.provider)) return false;
  const persona = value.persona;
  const provider = value.provider;
  for (const field of ['personalPrompt', 'personalLetter']) {
    if (persona[field] !== undefined && typeof persona[field] !== 'string') return false;
  }
  if (typeof value.conversationVault !== 'string') return false;
  if (value.continuityContext !== undefined && typeof value.continuityContext !== 'string') return false;
  if (value.promptTemplateVersion !== undefined && typeof value.promptTemplateVersion !== 'number') return false;
  if (
    !personaFields.every((field) => typeof persona[field] === 'string') ||
    typeof provider.apiBase !== 'string' ||
    typeof provider.model !== 'string'
  ) {
    return false;
  }

  const validMessages = value.messages.every(
    (message) =>
      isObject(message) &&
      typeof message.id === 'string' &&
      (message.role === 'user' || message.role === 'companion') &&
      typeof message.text === 'string' &&
      typeof message.createdAt === 'string',
  );
  const validMemories = value.memories.every(
    (memory) =>
      isObject(memory) &&
      typeof memory.id === 'string' &&
      typeof memory.title === 'string' &&
      typeof memory.content === 'string' &&
      typeof memory.category === 'string' &&
      typeof memory.pinned === 'boolean' &&
      typeof memory.updatedAt === 'string',
  );
  return validMessages && validMemories;
}

function legacyBackup(value: Record<string, unknown>): CrashPadData | null {
  if (!isObject(value.f) || !Array.isArray(value.chat)) return null;
  const f = value.f;
  const cfg = isObject(value.cfg) ? value.cfg : {};
  const persona: PersonaProfile = {
    name: typeof f.name === 'string' ? f.name : emptyCrashPadData.persona.name,
    vibe: typeof f.vibe === 'string' ? f.vibe : '',
    values: typeof f.values === 'string' ? f.values : '',
    voice: typeof f.voice === 'string' ? f.voice : '',
    lore: typeof f.lore === 'string' ? f.lore : '',
    work: typeof f.work === 'string' ? f.work : '',
    bounds: typeof f.bounds === 'string' ? f.bounds : '',
  };
  const memories: MemoryNote[] = Array.isArray(value.mem)
    ? value.mem
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((content, index) => ({
          id: `legacy-memory-${index}`,
          title: content.trim().slice(0, 48),
          content: content.trim(),
          category: 'Imported',
          pinned: false,
          updatedAt: new Date(0).toISOString(),
        }))
    : [];
  const messages: ChatMessage[] = value.chat.flatMap((item, index) => {
    if (!isObject(item) || typeof item.content !== 'string') return [];
    if (typeof item.role !== 'string') return [];
    return [{
      id: `legacy-message-${index}`,
      role: item.role === 'user' ? 'user' : 'companion',
      text: item.content,
      createdAt: new Date(index).toISOString(),
    }];
  });

  return {
    version: 1,
    messages,
    memories,
    persona,
    conversationVault: typeof value.logs === 'string' ? value.logs : '',
    provider: {
      apiBase: typeof cfg.base === 'string' ? cfg.base : emptyCrashPadData.provider.apiBase,
      model: typeof cfg.model === 'string' ? cfg.model : '',
    },
  };
}

export function parseBackup(text: string): CrashPadData | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isObject(parsed)) return null;
    if (parsed.product === 'craishpad' && parsed.version === 1 && validateCrashPadData(parsed.data)) {
      return parsed.data;
    }
    // Older version-1 backups may use a different product id or companion role id; normalize non-user roles.
    if (parsed.version === 1 && isObject(parsed.data) && Array.isArray(parsed.data.messages)) {
      const data = {
        ...parsed.data,
        messages: parsed.data.messages.map((message: unknown) =>
          isObject(message) && typeof message.role === 'string' && message.role !== 'user'
            ? { ...message, role: 'companion' }
            : message,
        ),
      };
      if (validateCrashPadData(data)) return data;
    }
    const imported = legacyBackup(parsed);
    return imported && validateCrashPadData(imported) ? imported : null;
  } catch {
    return null;
  }
}

export function isPendingChatReply(value: unknown): value is PendingChatReply {
  return isObject(value) && typeof value.id === 'string' && typeof value.text === 'string' && typeof value.createdAt === 'string';
}
