import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import { GATE_CHAT_MESSAGES } from '@/constants/updateGate';
import { CURRENT_PROMPT_TEMPLATE_VERSION, PROMPT_TEMPLATES, describeTemplate } from '@/services/promptTemplate';
import { diffState, secretChange, textChange } from '@/services/updateGate/diff';
import { createUpdateGate, fingerprint, type UpdateGate } from '@/services/updateGate/gate';
import type { FieldChange, GateDecision, PendingUpdate, UpdateSource, UpdateTarget } from '@/services/updateGate/types';
import {
  fetchRecentMessages,
  formatRecentMessages,
  normalizeMemoryMachineUrl,
  searchMemories,
} from '@/services/memoryMachine';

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

const STORAGE_KEY = '@craishpad/data-v1';
const PENDING_REPLY_KEY = '@craishpad/pending-reply-v1';
const SECURE_API_KEY = 'craishpad-provider-key-v1';
const MEMORY_MACHINE_URL_KEY = '@craishpad/memory-machine-url-v1';
const SECURE_MEMORY_MACHINE_TOKEN = 'craishpad-memory-machine-token-v1';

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

function isObject(value: unknown): value is Record<string, unknown> {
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

/** What an accepted update applies. Only `applyAcceptedUpdate` interprets this. */
export type AiUpdatePayload =
  | { kind: 'data'; next: Partial<CrashPadData> }
  | { kind: 'apiKey'; value: string }
  | { kind: 'memoryMachine'; url: string; token: string | null; clearToken: boolean }
  | { kind: 'turnContext'; text: string };

export type AiPendingUpdate = PendingUpdate<AiUpdatePayload>;

interface CrashPadContextValue {
  data: CrashPadData;
  pendingReply: PendingChatReply | null;
  isLoading: boolean;
  error: string | null;
  credentialError: string | null;
  apiKey: string;
  hasApiKey: boolean;
  secureStorageAvailable: boolean;
  memoryMachineUrl: string;
  hasMemoryMachineToken: boolean;
  memoryMachineError: string | null;
  /** Updates waiting for the user's Accept or Reject (oldest first). */
  pendingUpdates: AiPendingUpdate[];
  acceptUpdate: (id: string) => Promise<GateDecision>;
  rejectUpdate: (id: string, how?: 'rejected' | 'dismissed') => GateDecision;
  /** Last gate outcome that needs the user's attention (stale/failed), if any. */
  gateNotice: string | null;
  clearGateNotice: () => void;
  saveMemoryMachineConnection: (url: string, tokenDraft: string) => Promise<boolean>;
  clearMemoryMachineToken: () => Promise<boolean>;
  testMemoryMachineConnection: () => Promise<number>;
  /** Fetches recent Memory Machine context and stages it for approval. Only accepted context is used in chat. */
  syncContinuityContext: () => Promise<GateDecision | null>;
  /** Stages one-reply Memory Machine search results; resolves to the text only if the user accepts. */
  searchMemoryMachineForTurn: (query: string) => Promise<string>;
  addMessage: (role: MessageRole, text: string, id?: string, createdAt?: string) => Promise<boolean>;
  savePendingReply: (reply: PendingChatReply) => Promise<boolean>;
  clearPendingReply: () => Promise<boolean>;
  deleteMessage: (id: string) => Promise<boolean>;
  saveMemory: (memory: Omit<MemoryNote, 'id' | 'updatedAt'>, id?: string) => Promise<boolean>;
  toggleMemoryPin: (id: string) => Promise<boolean>;
  deleteMemory: (id: string) => Promise<boolean>;
  savePersona: (persona: PersonaProfile) => Promise<boolean>;
  saveProvider: (provider: ProviderSettings) => Promise<boolean>;
  saveConversationVault: (text: string) => Promise<boolean>;
  saveApiKey: (key: string) => Promise<boolean>;
  clearApiKey: () => Promise<boolean>;
  replaceData: (next: CrashPadData) => Promise<boolean>;
  clearData: () => Promise<boolean>;
  createBackup: () => string;
}

const CrashPadContext = createContext<CrashPadContextValue | null>(null);

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const TARGET_TITLES: Record<UpdateTarget, string> = {
  persona: 'Change the persona',
  memories: 'Change saved memories',
  conversationVault: 'Change the conversation vault',
  provider: 'Change the model link',
  credentials: 'Change the model API key',
  memoryMachineLink: 'Change the Memory Machine link',
  continuityContext: 'Update continuity context from Memory Machine',
  turnContext: 'Use Memory Machine search results for this reply',
  systemPromptTemplate: 'Update the system prompt template',
  messages: 'Change the chat thread',
  everything: 'Replace all companion data',
};

function pick(data: CrashPadData, keys: readonly (keyof CrashPadData)[]) {
  const out: Record<string, unknown> = {};
  keys.forEach((key) => { out[key] = data[key]; });
  return out;
}

export function CrashPadProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CrashPadData>(emptyCrashPadData);
  const [pendingReply, setPendingReply] = useState<PendingChatReply | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [credentialError, setCredentialError] = useState<string | null>(null);
  const [memoryMachineUrl, setMemoryMachineUrl] = useState('');
  const [hasMemoryMachineToken, setHasMemoryMachineToken] = useState(false);
  const [memoryMachineError, setMemoryMachineError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [pendingUpdates, setPendingUpdates] = useState<AiPendingUpdate[]>([]);
  const [gateNotice, setGateNotice] = useState<string | null>(null);
  const currentRef = useRef<CrashPadData>(emptyCrashPadData);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const loadedRef = useRef(false);
  const secretsRef = useRef({ apiKey: '', memoryMachineUrl: '', hasMemoryMachineToken: false });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (active && saved) {
          const parsed: unknown = JSON.parse(saved);
          if (!validateCrashPadData(parsed)) {
            throw new Error('Saved data could not be read. Restore a backup to continue.');
          }
          currentRef.current = parsed;
          setData(parsed);
        }
        const savedPending = await AsyncStorage.getItem(PENDING_REPLY_KEY);
        if (active && savedPending) {
          const parsedPending: unknown = JSON.parse(savedPending);
          if (
            !isObject(parsedPending) ||
            typeof parsedPending.id !== 'string' ||
            typeof parsedPending.text !== 'string' ||
            typeof parsedPending.createdAt !== 'string'
          ) {
            throw new Error('A pending reply could not be read.');
          }
          setPendingReply({
            id: parsedPending.id as string,
            text: parsedPending.text as string,
            createdAt: parsedPending.createdAt as string,
          });
        }
      } catch {
        if (active) {
          setError('Saved data could not be read. Restore a backup or clear local data in Backup.');
        }
      }

      if (Platform.OS !== 'web') {
        try {
          const savedKey = await SecureStore.getItemAsync(SECURE_API_KEY);
          if (active && savedKey) {
            setApiKey(savedKey);
            secretsRef.current.apiKey = savedKey;
          }
          const savedMemoryUrl = await AsyncStorage.getItem(MEMORY_MACHINE_URL_KEY);
          const savedMemoryToken = await SecureStore.getItemAsync(SECURE_MEMORY_MACHINE_TOKEN);
          if (active) {
            setMemoryMachineUrl(savedMemoryUrl ?? '');
            setHasMemoryMachineToken(Boolean(savedMemoryToken));
            secretsRef.current.memoryMachineUrl = savedMemoryUrl ?? '';
            secretsRef.current.hasMemoryMachineToken = Boolean(savedMemoryToken);
          }
        } catch {
          if (active) {
            setCredentialError('Secure key storage is unavailable on this device.');
            setMemoryMachineError('Memory Machine settings could not be loaded from this device.');
          }
        }
      }
      if (active) {
        loadedRef.current = true;
        setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  /**
   * Low-level persistence. PRIVATE: only `applyAcceptedUpdate` (AI state, after Accept)
   * and `writeMessages` (chat thread only) may call it.
   */
  const persist = useCallback((transform: (current: CrashPadData) => CrashPadData) => {
    const write = queueRef.current.then(async () => {
      if (!loadedRef.current) return false;
      const next = transform(currentRef.current);
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        currentRef.current = next;
        setData(next);
        setError(null);
        return true;
      } catch {
        setError('Could not save to this device. Your latest change was not saved.');
        return false;
      }
    });
    queueRef.current = write.then(() => undefined, () => undefined);
    return write;
  }, []);

  /** Chat-thread-only writer. It cannot touch any AI-shaping field. */
  const writeMessages = useCallback(
    (transform: (messages: ChatMessage[]) => ChatMessage[]) =>
      persist((current) => ({ ...current, messages: transform(current.messages) })),
    [persist],
  );

  /** The single place where an accepted update is applied. */
  const applyAcceptedUpdate = useCallback(async (update: AiPendingUpdate): Promise<boolean> => {
    const payload = update.payload;
    switch (payload.kind) {
      case 'data':
        return persist((current) => ({ ...current, ...payload.next }));
      case 'turnContext':
        return true; // Nothing is stored; the caller uses the text for one reply only.
      case 'apiKey': {
        if (Platform.OS === 'web') {
          setCredentialError('API keys can only be stored securely in the native iOS or Android app.');
          return false;
        }
        try {
          if (payload.value) await SecureStore.setItemAsync(SECURE_API_KEY, payload.value);
          else await SecureStore.deleteItemAsync(SECURE_API_KEY);
          secretsRef.current.apiKey = payload.value;
          setApiKey(payload.value);
          setCredentialError(null);
          return true;
        } catch {
          setCredentialError('Could not update the API key in this device’s secure storage.');
          return false;
        }
      }
      case 'memoryMachine': {
        if (Platform.OS === 'web') {
          setMemoryMachineError('Memory Machine credentials can only be stored securely in the native iOS or Android app.');
          return false;
        }
        try {
          if (payload.clearToken) await SecureStore.deleteItemAsync(SECURE_MEMORY_MACHINE_TOKEN);
          else if (payload.token) await SecureStore.setItemAsync(SECURE_MEMORY_MACHINE_TOKEN, payload.token);
          if (payload.url) await AsyncStorage.setItem(MEMORY_MACHINE_URL_KEY, payload.url);
          else await AsyncStorage.removeItem(MEMORY_MACHINE_URL_KEY);
          const hasToken = payload.clearToken ? false : payload.token ? true : secretsRef.current.hasMemoryMachineToken;
          secretsRef.current.memoryMachineUrl = payload.url;
          secretsRef.current.hasMemoryMachineToken = hasToken;
          setMemoryMachineUrl(payload.url);
          setHasMemoryMachineToken(hasToken);
          setMemoryMachineError(null);
          return true;
        } catch (cause) {
          setMemoryMachineError(cause instanceof Error ? cause.message : 'Memory Machine settings could not be saved.');
          return false;
        }
      }
      default:
        return false;
    }
  }, [persist]);

  const versionOf = useCallback((update: Pick<AiPendingUpdate, 'target' | 'payload'>) => {
    const payload = update.payload;
    switch (payload.kind) {
      case 'data':
        return fingerprint(pick(currentRef.current, Object.keys(payload.next) as (keyof CrashPadData)[]));
      case 'apiKey':
        return fingerprint(secretsRef.current.apiKey);
      case 'memoryMachine':
        return fingerprint([secretsRef.current.memoryMachineUrl, secretsRef.current.hasMemoryMachineToken]);
      default:
        return 'ephemeral';
    }
  }, []);

  const applyRef = useRef(applyAcceptedUpdate);
  applyRef.current = applyAcceptedUpdate;
  const versionRef = useRef(versionOf);
  versionRef.current = versionOf;
  const gateRef = useRef<UpdateGate<AiUpdatePayload> | null>(null);
  if (!gateRef.current) {
    gateRef.current = createUpdateGate<AiUpdatePayload>({
      applyUpdate: (update) => applyRef.current(update),
      versionOf: (update) => versionRef.current(update),
    });
  }
  const gate = gateRef.current;

  useEffect(() => gate.subscribe(() => setPendingUpdates([...gate.getPending()])), [gate]);

  /**
   * Stage a change and wait for the user's decision. Resolves true only on Accept.
   * No change: resolves true immediately (nothing to apply).
   */
  const propose = useCallback(
    async (source: UpdateSource, target: UpdateTarget, changes: FieldChange[], payload: AiUpdatePayload, title?: string) => {
      if (!loadedRef.current) return false;
      const update = gate.stageUpdate({ source, target, title: title ?? TARGET_TITLES[target], changes, payload });
      if (!update) return true;
      const decision = await gate.waitForDecision(update.id);
      if (decision.status === 'stale') {
        setGateNotice('That change was not applied because the data changed after it was proposed. Make the change again to review it.');
      }
      return decision.status === 'accepted';
    },
    [gate],
  );

  const proposeData = useCallback(
    (source: UpdateSource, target: UpdateTarget, next: Partial<CrashPadData>, title?: string) => {
      const changes = diffState(currentRef.current, next);
      return propose(source, target, changes, { kind: 'data', next }, title);
    },
    [propose],
  );

  const acceptUpdate = useCallback(async (id: string) => {
    const decision = await gate.accept(id);
    if (decision.status === 'failed') setGateNotice('The change could not be applied. It is still waiting; try Accept again or Reject it.');
    return decision;
  }, [gate]);
  const rejectUpdate = useCallback((id: string, how: 'rejected' | 'dismissed' = 'rejected') => gate.reject(id, how), [gate]);
  const clearGateNotice = useCallback(() => setGateNotice(null), []);

  // App update: a newer bundled system-prompt template is staged, never auto-applied.
  useEffect(() => {
    if (isLoading) return;
    const accepted = currentRef.current.promptTemplateVersion ?? 1;
    if (accepted >= CURRENT_PROMPT_TEMPLATE_VERSION) return;
    const before = describeTemplate(PROMPT_TEMPLATES[accepted] ?? PROMPT_TEMPLATES[1]);
    const after = describeTemplate(PROMPT_TEMPLATES[CURRENT_PROMPT_TEMPLATE_VERSION]);
    const changes = [
      ...diffState(currentRef.current, { promptTemplateVersion: CURRENT_PROMPT_TEMPLATE_VERSION }),
      ...[textChange('systemPromptTemplate', 'System prompt structure', before, after)].filter((c): c is FieldChange => !!c),
    ];
    void propose('app-update', 'systemPromptTemplate', changes, {
      kind: 'data',
      next: { promptTemplateVersion: CURRENT_PROMPT_TEMPLATE_VERSION },
    });
  }, [isLoading, propose]);

  const addMessage = useCallback(
    (role: MessageRole, text: string, id = makeId(), createdAt = new Date().toISOString()) => {
      const transform = (messages: ChatMessage[]) =>
        messages.some((message) => message.id === id) ? messages : [...messages, { id, role, text, createdAt }];
      if (GATE_CHAT_MESSAGES) {
        return proposeData(role === 'user' ? 'user' : 'companion', 'messages', { messages: transform(currentRef.current.messages) });
      }
      return writeMessages(transform);
    },
    [writeMessages, proposeData],
  );

  const savePendingReply = useCallback(async (reply: PendingChatReply) => {
    try {
      await AsyncStorage.setItem(PENDING_REPLY_KEY, JSON.stringify(reply));
      setPendingReply(reply);
      setError(null);
      return true;
    } catch {
      setError('The reply could not be queued for saving. Keep this screen open and copy it before leaving.');
      return false;
    }
  }, []);

  const clearPendingReply = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(PENDING_REPLY_KEY);
      setPendingReply(null);
      setError(null);
      return true;
    } catch {
      setError('The saved reply could not be cleared from the retry queue yet.');
      return false;
    }
  }, []);

  const deleteMessage = useCallback(
    (id: string) => {
      const transform = (messages: ChatMessage[]) => messages.filter((message) => message.id !== id);
      if (GATE_CHAT_MESSAGES) {
        return proposeData('user', 'messages', { messages: transform(currentRef.current.messages) });
      }
      return writeMessages(transform);
    },
    [writeMessages, proposeData],
  );

  const saveMemory = useCallback(
    (memory: Omit<MemoryNote, 'id' | 'updatedAt'>, id?: string) => {
      const saved: MemoryNote = { ...memory, id: id ?? makeId(), updatedAt: new Date().toISOString() };
      const current = currentRef.current.memories;
      const memories = id ? current.map((item) => (item.id === id ? saved : item)) : [saved, ...current];
      return proposeData('user', 'memories', { memories });
    },
    [proposeData],
  );

  const toggleMemoryPin = useCallback(
    (id: string) => proposeData('user', 'memories', {
      memories: currentRef.current.memories.map((memory) =>
        memory.id === id ? { ...memory, pinned: !memory.pinned, updatedAt: new Date().toISOString() } : memory,
      ),
    }),
    [proposeData],
  );

  const deleteMemory = useCallback(
    (id: string) => proposeData('user', 'memories', {
      memories: currentRef.current.memories.filter((memory) => memory.id !== id),
    }),
    [proposeData],
  );

  const savePersona = useCallback(
    (persona: PersonaProfile) => proposeData('user', 'persona', { persona }),
    [proposeData],
  );

  const saveProvider = useCallback(
    (provider: ProviderSettings) => proposeData('user', 'provider', { provider }),
    [proposeData],
  );

  const saveConversationVault = useCallback(
    (conversationVault: string) => proposeData('user', 'conversationVault', { conversationVault }),
    [proposeData],
  );

  const saveApiKey = useCallback(async (key: string) => {
    if (Platform.OS === 'web') {
      setCredentialError('API keys can only be stored securely in the native iOS or Android app.');
      return false;
    }
    const value = key.trim();
    const had = Boolean(secretsRef.current.apiKey);
    const replaced = had && value !== secretsRef.current.apiKey;
    const change = secretChange('credentials.apiKey', 'Model link › API key', had, Boolean(value), replaced);
    return propose('user', 'credentials', change ? [change] : [], { kind: 'apiKey', value });
  }, [propose]);

  const clearApiKey = useCallback(async () => {
    if (Platform.OS === 'web') {
      setCredentialError('API keys can only be managed in the native iOS or Android app.');
      return false;
    }
    const change = secretChange('credentials.apiKey', 'Model link › API key', Boolean(secretsRef.current.apiKey), false);
    return propose('user', 'credentials', change ? [change] : [], { kind: 'apiKey', value: '' });
  }, [propose]);

  const saveMemoryMachineConnection = useCallback(async (url: string, tokenDraft: string) => {
    if (Platform.OS === 'web') {
      setMemoryMachineError('Memory Machine credentials can only be stored securely in the native iOS or Android app.');
      return false;
    }
    let normalizedUrl: string;
    try {
      normalizedUrl = url.trim() ? normalizeMemoryMachineUrl(url) : '';
    } catch (cause) {
      setMemoryMachineError(cause instanceof Error ? cause.message : 'Memory Machine settings could not be saved.');
      return false;
    }
    const token = tokenDraft.trim();
    const changes: FieldChange[] = [];
    const urlChange = textChange('memoryMachine.url', 'Memory Machine › Address', secretsRef.current.memoryMachineUrl, normalizedUrl);
    if (urlChange) changes.push(urlChange);
    const had = secretsRef.current.hasMemoryMachineToken;
    const tokenChange = secretChange('memoryMachine.token', 'Memory Machine › Access token', had, had || Boolean(token), Boolean(token) && had);
    if (tokenChange) changes.push(tokenChange);
    return propose('user', 'memoryMachineLink', changes, {
      kind: 'memoryMachine', url: normalizedUrl, token: token || null, clearToken: false,
    });
  }, [propose]);

  const clearMemoryMachineToken = useCallback(async () => {
    if (Platform.OS === 'web') {
      setMemoryMachineError('Memory Machine credentials can only be managed in the native iOS or Android app.');
      return false;
    }
    const change = secretChange('memoryMachine.token', 'Memory Machine › Access token', secretsRef.current.hasMemoryMachineToken, false);
    return propose('user', 'memoryMachineLink', change ? [change] : [], {
      kind: 'memoryMachine', url: secretsRef.current.memoryMachineUrl, token: null, clearToken: true,
    });
  }, [propose]);

  const readMemoryMachineToken = useCallback(async () => {
    if (Platform.OS === 'web') throw new Error('Memory Machine credentials are only available in the native iOS or Android app.');
    const token = await SecureStore.getItemAsync(SECURE_MEMORY_MACHINE_TOKEN);
    if (!token) throw new Error('Save a Memory Machine access token first.');
    return token;
  }, []);

  const testMemoryMachineConnection = useCallback(async () => {
    try {
      if (!memoryMachineUrl) throw new Error('Enter the Memory Machine HTTPS address first.');
      const token = await readMemoryMachineToken();
      const messages = await fetchRecentMessages(memoryMachineUrl, token, 1);
      setMemoryMachineError(null);
      return messages.length;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Memory Machine connection failed.';
      setMemoryMachineError(message);
      throw new Error(message);
    }
  }, [memoryMachineUrl, readMemoryMachineToken]);

  const syncContinuityContext = useCallback(async (): Promise<GateDecision | null> => {
    try {
      if (!memoryMachineUrl) throw new Error('Enter the Memory Machine HTTPS address first.');
      const token = await readMemoryMachineToken();
      const messages = await fetchRecentMessages(memoryMachineUrl, token, 40);
      setMemoryMachineError(null);
      const context = formatRecentMessages(messages);
      if (context === (currentRef.current.continuityContext ?? '')) return null;
      // Do not stack duplicate proposals for the same continuity snapshot.
      if (gate.getPending().some((item) => item.target === 'continuityContext' && item.payload.kind === 'data' && item.payload.next.continuityContext === context)) {
        return null;
      }
      const accepted = await proposeData('memory-machine', 'continuityContext', { continuityContext: context });
      return { id: 'continuity', status: accepted ? 'accepted' : 'rejected' };
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not load recent Memory Machine conversations.';
      setMemoryMachineError(message);
      throw new Error(message);
    }
  }, [memoryMachineUrl, readMemoryMachineToken, proposeData, gate]);

  const searchMemoryMachineForTurn = useCallback(async (query: string) => {
    try {
      if (!memoryMachineUrl) throw new Error('Enter the Memory Machine HTTPS address first.');
      const token = await readMemoryMachineToken();
      const result = (await searchMemories(memoryMachineUrl, token, query)).trim();
      setMemoryMachineError(null);
      if (!result) return '';
      const change = textChange('turnContext', 'Memory search results (this reply only, not saved)', '', result);
      const accepted = await propose('memory-machine', 'turnContext', change ? [change] : [], { kind: 'turnContext', text: result });
      return accepted ? result : '';
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Memory search failed.';
      setMemoryMachineError(message);
      throw new Error(message);
    }
  }, [memoryMachineUrl, readMemoryMachineToken, propose]);

  const replaceData = useCallback(
    (next: CrashPadData) => proposeData('restore', 'everything', { ...next }, 'Restore a backup'),
    [proposeData],
  );
  const clearData = useCallback(
    () => proposeData('user', 'everything', { ...emptyCrashPadData, continuityContext: '' }, 'Clear all saved companion data'),
    [proposeData],
  );

  const createBackup = useCallback(
    () =>
      JSON.stringify(
        { product: 'craishpad', version: 1, exportedAt: new Date().toISOString(), data },
        null,
        2,
      ),
    [data],
  );

  const value = useMemo(
    () => ({
      data,
      pendingReply,
      isLoading,
      error,
      credentialError,
      apiKey,
      hasApiKey: apiKey.length > 0,
      secureStorageAvailable: Platform.OS !== 'web',
      memoryMachineUrl,
      hasMemoryMachineToken,
      memoryMachineError,
      pendingUpdates,
      acceptUpdate,
      rejectUpdate,
      gateNotice,
      clearGateNotice,
      saveMemoryMachineConnection,
      clearMemoryMachineToken,
      testMemoryMachineConnection,
      syncContinuityContext,
      searchMemoryMachineForTurn,
      addMessage,
      savePendingReply,
      clearPendingReply,
      deleteMessage,
      saveMemory,
      toggleMemoryPin,
      deleteMemory,
      savePersona,
      saveProvider,
      saveConversationVault,
      saveApiKey,
      clearApiKey,
      replaceData,
      clearData,
      createBackup,
    }),
    [
      data, pendingReply, isLoading, error, credentialError, apiKey, memoryMachineUrl, hasMemoryMachineToken,
      memoryMachineError, pendingUpdates, acceptUpdate, rejectUpdate, gateNotice, clearGateNotice,
      saveMemoryMachineConnection, clearMemoryMachineToken, testMemoryMachineConnection, syncContinuityContext,
      searchMemoryMachineForTurn, addMessage, savePendingReply, clearPendingReply, deleteMessage, saveMemory,
      toggleMemoryPin, deleteMemory, savePersona, saveProvider, saveConversationVault, saveApiKey, clearApiKey,
      replaceData, clearData, createBackup,
    ],
  );

  return <CrashPadContext.Provider value={value}>{children}</CrashPadContext.Provider>;
}

export function useCrashPad() {
  const context = useContext(CrashPadContext);
  if (!context) throw new Error('useCrashPad must be used inside CrashPadProvider.');
  return context;
}
