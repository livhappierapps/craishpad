import * as LocalAuthentication from 'expo-local-authentication';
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
import { AppState, Platform } from 'react-native';
import { AUTO_LOCK_MS, DEFAULT_PROFILE_ID, EDITION, FLAGS } from '@/constants/edition';
import { resolveChatEndpoint } from '@/services/providers/registry';
import { GATE_CHAT_MESSAGES } from '@/constants/updateGate';
import {
  emptyCrashPadData,
  isPendingChatReply,
  parseBackup,
  validateCrashPadData,
  type ChatMessage,
  type CrashPadData,
  type MemoryNote,
  type MessageRole,
  type PendingChatReply,
  type PersonaProfile,
  type ProviderSettings,
} from '@/data/schema';
import { log } from '@/services/log/logger';
import { CURRENT_PROMPT_TEMPLATE_VERSION, PROMPT_TEMPLATES, describeTemplate } from '@/services/promptTemplate';
import { diffState, secretChange, textChange } from '@/services/updateGate/diff';
import { createUpdateGate, fingerprint, type UpdateGate } from '@/services/updateGate/gate';
import type { AuditEntry, FieldChange, GateDecision, PendingUpdate, UpdateSource, UpdateTarget } from '@/services/updateGate/types';
import {
  fetchRecentMessages,
  formatRecentMessages,
  normalizeMemoryMachineUrl,
  searchMemories,
} from '@/services/memoryMachine';
import { VaultDecryptError } from '@/services/vault/aead';
import { BackupError, decryptBackupContents, encryptBackup } from '@/services/vault/backupCrypto';
import { avatarChangeRows, removeAllAvatars, replaceAllAvatars, type AvatarChanges } from '@/services/avatar/changes';
import { KeyManager, WrongPasscodeError } from '@/services/vault/keys';
import {
  detectLegacy,
  finishInterruptedMigration,
  runMigration,
  summarizeLegacy,
  type VaultSettings,
} from '@/services/vault/migrate';
import { asyncKV, nativeRandom, secureKV, vaultSupported } from '@/services/vault/platform';
import { VaultStore } from '@/services/vault/store';
import {
  AVATAR_SLOTS,
  isAvatarImage,
  type AvatarImage,
  type AvatarSet,
  type AvatarSlot,
} from '@/services/avatar/image';
import type { UnlockMode } from '@/services/vault/types';

export * from '@/data/schema';

/** Saved vault contents decrypted but failed validation. Never overwritten automatically. */
class VaultContentError extends Error {
  constructor(readonly record: string) {
    super('Saved vault contents are damaged.');
    this.name = 'VaultContentError';
  }
}

/** Device-only SecureStore names for credentials (edition-scoped). */
export const SECRET_KEYS = {
  apiKey: `craishpad.${EDITION}.provider-key.v1`,
  memoryMachineToken: `craishpad.${EDITION}.memory-machine-token.v1`,
} as const;

/** What an accepted update applies. Only `applyAcceptedUpdate` interprets this. */
export type AiUpdatePayload =
  | { kind: 'data'; next: Partial<CrashPadData> }
  | { kind: 'apiKey'; value: string }
  | { kind: 'memoryMachine'; url: string; token: string | null; clearToken: boolean }
  | { kind: 'turnContext'; text: string }
  | { kind: 'migration' }
  | { kind: 'avatar'; changes: Partial<Record<AvatarSlot, AvatarImage | null>> }
  /** Restore / Clear data: companion data and faces in one decision. */
  | { kind: 'dataAndAvatars'; next: Partial<CrashPadData>; avatars: Partial<Record<AvatarSlot, AvatarImage | null>> };

/** Display/voice preferences. Not AI state, so they are saved directly (encrypted). */
export interface AppearancePrefs {
  /** Optional face reactions driven by an on-device tone heuristic. */
  reactions: boolean;
  /** Speak replies aloud (sentence by sentence). Captions always show. */
  speakReplies: boolean;
  /** Also speak when VoiceOver/TalkBack is running (off: avoids two voices). */
  speakWithScreenReader: boolean;
  /** Show the tone label on the caption bubble. */
  showToneLabel: boolean;
}

export const DEFAULT_APPEARANCE_PREFS: AppearancePrefs = {
  reactions: true,
  speakReplies: false,
  speakWithScreenReader: false,
  showToneLabel: false,
};

function isAppearancePrefs(value: unknown): value is AppearancePrefs {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return ['reactions', 'speakReplies', 'speakWithScreenReader', 'showToneLabel'].every((key) => typeof v[key] === 'boolean');
}

export { AVATAR_SLOT_LABELS } from '@/services/avatar/changes';

export type AiPendingUpdate = PendingUpdate<AiUpdatePayload>;

export type VaultState = 'starting' | 'unavailable' | 'locked' | 'unlocked' | 'error';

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
  /** Vault lock state and controls. */
  vaultState: VaultState;
  unlockMode: UnlockMode | null;
  vaultError: string | null;
  vaultNotice: string | null;
  unlockWithDevice: () => Promise<boolean>;
  unlockWithPasscode: (passcode: string) => Promise<boolean>;
  lockNow: () => void;
  /** After a vault error: lock again if the lock mode is known, otherwise retry opening the vault. */
  retryVault: () => Promise<void>;
  enablePasscode: (passcode: string) => Promise<boolean>;
  disablePasscode: (currentPasscode: string) => Promise<boolean>;
  /** Unencrypted pre-vault data is waiting to be moved into the vault (gated). */
  migrationPending: boolean;
  retryMigration: () => Promise<boolean>;
  /** Encrypted export / import. There is no plaintext export. */
  exportEncryptedBackup: (passphrase: string) => Promise<string>;
  importEncryptedBackup: (text: string, passphrase: string) => Promise<boolean>;
  importLegacyBackupText: (text: string) => Promise<boolean>;
  /** Updates waiting for the user's Accept or Reject (oldest first). */
  pendingUpdates: AiPendingUpdate[];
  acceptUpdate: (id: string) => Promise<GateDecision>;
  rejectUpdate: (id: string, how?: 'rejected' | 'dismissed') => GateDecision;
  gateNotice: string | null;
  clearGateNotice: () => void;
  saveMemoryMachineConnection: (url: string, tokenDraft: string) => Promise<boolean>;
  clearMemoryMachineToken: () => Promise<boolean>;
  testMemoryMachineConnection: () => Promise<number>;
  syncContinuityContext: () => Promise<GateDecision | null>;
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
  /** Face images (decrypted in memory only while unlocked). */
  avatars: AvatarSet;
  /** Stage one batched, gated change for any number of face slots (null removes). */
  proposeAvatarChanges: (changes: Partial<Record<AvatarSlot, AvatarImage | null>>) => Promise<boolean>;
  appearancePrefs: AppearancePrefs;
  saveAppearancePrefs: (prefs: AppearancePrefs) => Promise<boolean>;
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
  vault: 'Move your data into the encrypted vault',
  appearance: 'Change the companion’s face',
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
  const [vaultState, setVaultState] = useState<VaultState>(vaultSupported ? 'starting' : 'unavailable');
  const [unlockMode, setUnlockMode] = useState<UnlockMode | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [avatars, setAvatars] = useState<AvatarSet>({});
  const [appearancePrefs, setAppearancePrefs] = useState<AppearancePrefs>(DEFAULT_APPEARANCE_PREFS);
  const avatarsRef = useRef<AvatarSet>({});
  const currentRef = useRef<CrashPadData>(emptyCrashPadData);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const loadedRef = useRef(false);
  const migrationPendingRef = useRef(false);
  const secretsRef = useRef({ apiKey: '', memoryMachineUrl: '', hasMemoryMachineToken: false });
  const settingsRef = useRef<VaultSettings>({ memoryMachineUrl: '' });
  const storeRef = useRef<VaultStore | null>(null);
  const dekRef = useRef<Uint8Array | null>(null);
  const keysRef = useRef<KeyManager | null>(null);
  const openingRef = useRef<Promise<void> | null>(null);
  if (!keysRef.current && vaultSupported) {
    keysRef.current = new KeyManager(secureKV, nativeRandom, EDITION, DEFAULT_PROFILE_ID);
  }

  const resetMemory = useCallback(() => {
    currentRef.current = emptyCrashPadData;
    setData(emptyCrashPadData);
    setPendingReply(null);
    setApiKey('');
    setMemoryMachineUrl('');
    setHasMemoryMachineToken(false);
    secretsRef.current = { apiKey: '', memoryMachineUrl: '', hasMemoryMachineToken: false };
    settingsRef.current = { memoryMachineUrl: '' };
    avatarsRef.current = {};
    setAvatars({});
    setAppearancePrefs(DEFAULT_APPEARANCE_PREFS);
  }, []);

  /** Decrypts the vault into memory after a successful unlock. Concurrent calls share one open. */
  const openVault = useCallback((dek: Uint8Array): Promise<void> => {
    if (openingRef.current) return openingRef.current;
    const run = openVaultOnce(dek).finally(() => {
      openingRef.current = null;
    });
    openingRef.current = run;
    return run;
  }, []);

  const openVaultOnce = useCallback(async (dek: Uint8Array) => {
    const keys = keysRef.current!;
    const store = new VaultStore(asyncKV, dek, EDITION, DEFAULT_PROFILE_ID, keys.kid, nativeRandom);
    storeRef.current = store;
    dekRef.current = dek;
    try {
      await finishInterruptedMigration(asyncKV, secureKV, store, SECRET_KEYS).catch(() => false);
      const legacy = await detectLegacy(asyncKV, secureKV);
      const saved = await store.read<unknown>('data');
      // Never treat damaged saved data as an empty vault: the next save would overwrite it.
      if (saved !== null && !validateCrashPadData(saved)) throw new VaultContentError('data');
      const savedPendingRaw = await store.read<unknown>('pendingReply');
      const savedPending = isPendingChatReply(savedPendingRaw) ? savedPendingRaw : null;
      const settingsRaw = await store.read<unknown>('settings');
      const settingsValid = !!settingsRaw && typeof settingsRaw === 'object'
        && typeof (settingsRaw as VaultSettings).memoryMachineUrl === 'string';
      const settings: VaultSettings = settingsValid ? settingsRaw as VaultSettings : { memoryMachineUrl: '' };
      const loadedAvatars: AvatarSet = {};
      const unreadableSlots: string[] = [];
      for (const slot of AVATAR_SLOTS) {
        let image: unknown = null;
        try {
          image = await store.read<AvatarImage>(`avatar.${slot}`);
        } catch {
          unreadableSlots.push(slot);
          continue;
        }
        if (image === null) continue;
        if (isAvatarImage(image)) loadedAvatars[slot] = image;
        else unreadableSlots.push(slot);
      }
      const prefs = await store.read<AppearancePrefs>('appearancePrefs').catch(() => null);
      avatarsRef.current = loadedAvatars;
      setAvatars(loadedAvatars);
      setAppearancePrefs(isAppearancePrefs(prefs) ? prefs : DEFAULT_APPEARANCE_PREFS);
      const pendingMigration = !!legacy;
      // While migration is pending the old data is shown read-only; nothing can be saved.
      const visible = pendingMigration && !saved ? legacy?.data ?? emptyCrashPadData : saved ?? emptyCrashPadData;
      currentRef.current = visible;
      setData(visible);
      setPendingReply(savedPending ?? (pendingMigration ? legacy?.pendingReply ?? null : null));
      settingsRef.current = settings;
      const url = pendingMigration && !saved ? legacy?.memoryMachineUrl ?? '' : settings.memoryMachineUrl;
      const key = (await secureKV.getItem(SECRET_KEYS.apiKey)) ?? '';
      const token = await secureKV.getItem(SECRET_KEYS.memoryMachineToken);
      secretsRef.current = { apiKey: key, memoryMachineUrl: url, hasMemoryMachineToken: !!token };
      setApiKey(key);
      setMemoryMachineUrl(url);
      setHasMemoryMachineToken(!!token);
      migrationPendingRef.current = pendingMigration;
      setMigrationPending(pendingMigration);
      const loadWarnings: string[] = [];
      if (legacy?.unreadable) loadWarnings.push('Older unencrypted data on this device could not be read. It was left untouched.');
      if (savedPendingRaw !== null && !savedPending) loadWarnings.push('A reply that was waiting to be saved could not be read. It was left untouched.');
      if (settingsRaw !== null && !settingsValid) loadWarnings.push('The saved Memory Machine address could not be read. It was left untouched; check it in Link.');
      if (unreadableSlots.length) loadWarnings.push('Some saved face photos could not be read and are not shown. They were left untouched.');
      setError(loadWarnings.length ? loadWarnings.join(' ') : null);
      loadedRef.current = true;
      setVaultError(null);
      setVaultState('unlocked');
      setIsLoading(false);
      log.info('vault.unlocked', { migrationPending: pendingMigration });
    } catch (cause) {
      loadedRef.current = false;
      store.lock();
      storeRef.current = null;
      dekRef.current = null;
      setVaultState('error');
      setVaultError(cause instanceof VaultDecryptError
        ? 'The vault could not be decrypted on this device. Nothing was changed or deleted.'
        : cause instanceof VaultContentError
          ? 'The saved data in the vault is damaged and could not be loaded. Nothing was changed or deleted. Restore an encrypted backup if this keeps happening.'
          : 'The vault could not be opened. Nothing was changed or deleted.');
      log.error('vault.open_failed', { error: cause });
    }
  }, []);

  // Cold start: find (or create) this profile's vault key, then require unlock.
  const startVault = useCallback(async (isActive: () => boolean = () => true) => {
    if (!vaultSupported) {
      setIsLoading(false);
      return;
    }
    try {
      const keys = keysRef.current!;
      const mode = await keys.mode();
      if (!isActive()) return;
      if (!mode) {
        // First run: nothing to protect yet. Create the per-profile key and open the empty vault.
        const dek = await keys.create();
        setUnlockMode('device');
        await openVault(dek);
        return;
      }
      setUnlockMode(mode);
      setVaultError(null);
      setVaultState('locked');
    } catch (cause) {
      let mode: UnlockMode | null = null;
      try {
        mode = await keysRef.current!.mode();
      } catch {
        mode = null;
      }
      setUnlockMode(mode);
      setVaultState('error');
      setVaultError(mode
        ? 'The vault could not be opened. Nothing was changed or deleted. Try again.'
        : 'Secure key storage is unavailable on this device, so the vault cannot open.');
      log.error('vault.start_failed', { error: cause });
    }
  }, [openVault]);

  useEffect(() => {
    let active = true;
    void startVault(() => active);
    return () => {
      active = false;
    };
  }, [startVault]);

  const retryVault = useCallback(async () => {
    setVaultError(null);
    const mode = unlockMode;
    if (mode) {
      // Show the normal lock screen so the user can unlock again.
      setVaultState('locked');
      return;
    }
    setVaultState('starting');
    await startVault();
  }, [unlockMode, startVault]);

  const gateRef = useRef<UpdateGate<AiUpdatePayload> | null>(null);

  const lockNow = useCallback(() => {
    if (!vaultSupported || !storeRef.current) return;
    // Pending updates may hold secrets in memory: discard them (= reject) on lock.
    gateRef.current?.getPending().forEach((update) => gateRef.current?.reject(update.id, 'dismissed'));
    loadedRef.current = false;
    storeRef.current.lock();
    storeRef.current = null;
    dekRef.current = null;
    resetMemory();
    setIsLoading(true);
    setVaultState('locked');
    log.info('vault.locked');
  }, [resetMemory]);

  // Auto-lock after time in the background.
  useEffect(() => {
    if (!vaultSupported) return;
    let backgroundedAt: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundedAt = Date.now();
      if (state === 'active' && backgroundedAt !== null) {
        if (Date.now() - backgroundedAt >= AUTO_LOCK_MS) lockNow();
        backgroundedAt = null;
      }
    });
    return () => sub.remove();
  }, [lockNow]);

  const unlockWithDevice = useCallback(async () => {
    const keys = keysRef.current;
    if (!keys) return false;
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setVaultNotice('This device has no screen lock, so the vault opened without one. Set a device passcode, or turn on a vault passcode in Vault settings.');
      } else {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Unlock your CrAIshPad vault',
          disableDeviceFallback: false,
          cancelLabel: 'Cancel',
        });
        if (!result.success) {
          setVaultError(result.error === 'user_cancel' || result.error === 'system_cancel' ? null : 'Unlock did not succeed. Try again.');
          return false;
        }
        setVaultNotice(null);
      }
      await openVault(await keys.loadDeviceKey());
      return true;
    } catch (cause) {
      setVaultError('The vault key could not be read from this device.');
      log.error('vault.unlock_device_failed', { error: cause });
      return false;
    }
  }, [openVault]);

  const unlockWithPasscode = useCallback(async (passcode: string) => {
    const keys = keysRef.current;
    if (!keys) return false;
    try {
      const dek = await keys.unlockWithPasscode(passcode);
      await openVault(dek);
      return true;
    } catch (cause) {
      setVaultError(cause instanceof WrongPasscodeError ? cause.message : 'The vault could not be unlocked.');
      return false;
    }
  }, [openVault]);

  const enablePasscode = useCallback(async (passcode: string) => {
    const keys = keysRef.current;
    if (!keys || !dekRef.current) return false;
    try {
      await keys.enablePasscode(dekRef.current, passcode);
      setUnlockMode('passcode');
      setVaultError(null);
      return true;
    } catch (cause) {
      setVaultError(cause instanceof Error ? cause.message : 'The passcode could not be set.');
      return false;
    }
  }, []);

  const disablePasscode = useCallback(async (currentPasscode: string) => {
    const keys = keysRef.current;
    if (!keys || !dekRef.current) return false;
    try {
      await keys.unlockWithPasscode(currentPasscode);
      await keys.disablePasscode(dekRef.current);
      setUnlockMode('device');
      setVaultError(null);
      return true;
    } catch (cause) {
      setVaultError(cause instanceof WrongPasscodeError ? cause.message : 'The passcode could not be removed.');
      return false;
    }
  }, []);

  /**
   * Low-level encrypted persistence. PRIVATE: only `applyAcceptedUpdate` (AI state, after
   * Accept) and `writeMessages` (chat thread only) may call it. Writes ciphertext only.
   */
  const persist = useCallback((transform: (current: CrashPadData) => CrashPadData) => {
    const write = queueRef.current.then(async () => {
      if (!loadedRef.current || !storeRef.current) {
        setError('Nothing was saved because the vault is locked. Unlock and try again.');
        return false;
      }
      if (migrationPendingRef.current) {
        setError('Move your data into the encrypted vault first (Vault tab). Nothing was saved.');
        return false;
      }
      const next = transform(currentRef.current);
      try {
        await storeRef.current.write('data', next);
        currentRef.current = next;
        setData(next);
        setError(null);
        return true;
      } catch (cause) {
        setError('Could not save to this device. Your latest change was not saved.');
        log.error('vault.write_failed', { error: cause });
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
    const store = storeRef.current;
    if (!store || !loadedRef.current) {
      setError('The change was not applied because the vault is locked. Unlock and try again.');
      return false;
    }
    const writeAvatars = async (changes: AvatarChanges) => {
      const next: AvatarSet = { ...avatarsRef.current };
      try {
        for (const slot of AVATAR_SLOTS) {
          if (!(slot in changes)) continue;
          const image = changes[slot];
          if (image) {
            await store.write(`avatar.${slot}`, image);
            next[slot] = image;
          } else {
            await store.remove(`avatar.${slot}`);
            delete next[slot];
          }
        }
        return true;
      } catch (cause) {
        setError('The face photos could not be saved. Nothing else was changed.');
        log.error('avatar.save_failed', { error: cause });
        return false;
      } finally {
        avatarsRef.current = next;
        setAvatars(next);
      }
    };
    switch (payload.kind) {
      case 'data':
        return persist((current) => ({ ...current, ...payload.next }));
      case 'turnContext':
        return true; // Nothing is stored; the caller uses the text for one reply only.
      case 'migration': {
        const result = await runMigration({ kv: asyncKV, secure: secureKV, store, newSecretKeys: SECRET_KEYS, emptyData: emptyCrashPadData });
        if (!result.ok || !result.data) {
          setError(result.error ?? 'The move into the vault did not complete. Nothing was deleted.');
          return false;
        }
        currentRef.current = result.data;
        setData(result.data);
        setPendingReply(result.pendingReply ?? null);
        settingsRef.current = result.settings ?? { memoryMachineUrl: '' };
        migrationPendingRef.current = false;
        setMigrationPending(false);
        const key = (await secureKV.getItem(SECRET_KEYS.apiKey)) ?? '';
        const token = await secureKV.getItem(SECRET_KEYS.memoryMachineToken);
        secretsRef.current = { apiKey: key, memoryMachineUrl: settingsRef.current.memoryMachineUrl, hasMemoryMachineToken: !!token };
        setApiKey(key);
        setMemoryMachineUrl(settingsRef.current.memoryMachineUrl);
        setHasMemoryMachineToken(!!token);
        setError(null);
        log.info('vault.migrated');
        return true;
      }
      case 'apiKey': {
        if (migrationPendingRef.current) {
          setError('Move your data into the encrypted vault first (Vault tab). Nothing was saved.');
          return false;
        }
        try {
          if (payload.value) await secureKV.setItem(SECRET_KEYS.apiKey, payload.value);
          else await secureKV.deleteItem(SECRET_KEYS.apiKey);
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
        if (migrationPendingRef.current) {
          setMemoryMachineError('Move your data into the encrypted vault first (Vault tab). Nothing was saved.');
          return false;
        }
        try {
          if (payload.clearToken) await secureKV.deleteItem(SECRET_KEYS.memoryMachineToken);
          else if (payload.token) await secureKV.setItem(SECRET_KEYS.memoryMachineToken, payload.token);
          const settings = { ...settingsRef.current, memoryMachineUrl: payload.url };
          await store.write('settings', settings);
          settingsRef.current = settings;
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
      case 'avatar': {
        if (migrationPendingRef.current) {
          setError('Move your data into the encrypted vault first (Vault tab). Nothing was saved.');
          return false;
        }
        return writeAvatars(payload.changes);
      }
      case 'dataAndAvatars': {
        if (migrationPendingRef.current) {
          setError('Move your data into the encrypted vault first (Vault tab). Nothing was saved.');
          return false;
        }
        // Faces first: if they fail, the companion data is left unchanged.
        if (!await writeAvatars(payload.avatars)) return false;
        return persist((current) => ({ ...current, ...payload.next }));
      }
      default:
        return false;
    }
  }, [persist]);

  const versionOf = useCallback((update: Pick<AiPendingUpdate, 'target' | 'payload'>) => {
    const payload = update.payload;
    switch (payload.kind) {
      case 'data':
        return fingerprint(Object.keys(payload.next).map((key) => currentRef.current[key as keyof CrashPadData]));
      case 'apiKey':
        return fingerprint(secretsRef.current.apiKey);
      case 'memoryMachine':
        return fingerprint([secretsRef.current.memoryMachineUrl, secretsRef.current.hasMemoryMachineToken]);
      case 'migration':
        return fingerprint(migrationPendingRef.current);
      case 'avatar':
        return fingerprint(Object.keys(payload.changes).map((slot) => avatarsRef.current[slot as AvatarSlot]?.hash ?? null));
      case 'dataAndAvatars':
        return fingerprint([
          Object.keys(payload.next).map((key) => currentRef.current[key as keyof CrashPadData]),
          Object.keys(payload.avatars).map((slot) => avatarsRef.current[slot as AvatarSlot]?.hash ?? null),
        ]);
      default:
        return 'ephemeral';
    }
  }, []);

  const applyRef = useRef(applyAcceptedUpdate);
  applyRef.current = applyAcceptedUpdate;
  const versionRef = useRef(versionOf);
  versionRef.current = versionOf;
  const auditQueue = useRef<Promise<void>>(Promise.resolve());
  if (!gateRef.current) {
    gateRef.current = createUpdateGate<AiUpdatePayload>({
      applyUpdate: (update) => applyRef.current(update),
      versionOf: (update) => versionRef.current(update),
      persistence: {
        // Content-free audit entries, stored encrypted in the vault.
        appendAudit: (entry: AuditEntry) => {
          auditQueue.current = auditQueue.current.then(async () => {
            const store = storeRef.current;
            if (!store) return;
            const existing = (await store.read<AuditEntry[]>('audit').catch(() => null)) ?? [];
            await store.write('audit', [...existing, entry].slice(-200));
          }).catch(() => undefined);
        },
      },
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
      if (!loadedRef.current) {
        setError('Nothing was changed because the vault is locked. Unlock and try again.');
        return false;
      }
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

  const proposeAvatarChanges = useCallback(
    (changes: Partial<Record<AvatarSlot, AvatarImage | null>>) => {
      const { rows, effective } = avatarChangeRows(avatarsRef.current, changes);
      return propose('user', 'appearance', rows, { kind: 'avatar', changes: effective });
    },
    [propose],
  );

  /** Companion data + faces as one gated decision (restore, Clear data). */
  const proposeDataAndAvatars = useCallback(
    (source: UpdateSource, next: Partial<CrashPadData>, avatarChanges: AvatarChanges | null, title: string) => {
      if (!avatarChanges) return proposeData(source, 'everything', next, title);
      const { rows, effective } = avatarChangeRows(avatarsRef.current, avatarChanges);
      const changes = [...diffState(currentRef.current, next), ...rows];
      return propose(source, 'everything', changes, { kind: 'dataAndAvatars', next, avatars: effective }, title);
    },
    [propose, proposeData],
  );

  const saveAppearancePrefs = useCallback(async (prefs: AppearancePrefs) => {
    const store = storeRef.current;
    if (!store || !loadedRef.current) {
      setError('That setting was not saved because the vault is locked.');
      return false;
    }
    try {
      await store.write('appearancePrefs', prefs);
      setAppearancePrefs(prefs);
      return true;
    } catch {
      setError('Appearance settings could not be saved.');
      return false;
    }
  }, []);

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

  // Gated one-time migration of pre-vault plaintext data.
  const proposeMigration = useCallback(async () => {
    if (!loadedRef.current || !migrationPendingRef.current) {
      setError('There is no older data waiting to be moved into the vault.');
      return false;
    }
    // The review box is already open: nothing new to do, and it is visible.
    if (gate.getPending().some((item) => item.payload.kind === 'migration')) return false;
    const snapshot = await detectLegacy(asyncKV, secureKV);
    if (!snapshot || snapshot.unreadable) {
      setError('The older unencrypted data on this device could not be read, so the move cannot be reviewed. It was left untouched.');
      return false;
    }
    return propose('migration', 'vault', summarizeLegacy(snapshot), { kind: 'migration' });
  }, [gate, propose]);

  useEffect(() => {
    if (vaultState === 'unlocked' && migrationPending) void proposeMigration();
  }, [vaultState, migrationPending, proposeMigration]);

  const savePendingReply = useCallback(async (reply: PendingChatReply) => {
    try {
      if (!storeRef.current) throw new Error('locked');
      await storeRef.current.write('pendingReply', reply);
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
      if (!storeRef.current) throw new Error('locked');
      await storeRef.current.remove('pendingReply');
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
    async (provider: ProviderSettings) => {
      try {
        resolveChatEndpoint(provider.apiBase, FLAGS);
      } catch (error) {
        setCredentialError(error instanceof Error ? error.message : 'This provider is not allowed.');
        return false;
      }
      return proposeData('user', 'provider', { provider });
    },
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
    if (!FLAGS.memoryMachineAllowed) {
      setMemoryMachineError('Memory Machine is not available in this edition.');
      return false;
    }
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
    const token = await secureKV.getItem(SECRET_KEYS.memoryMachineToken);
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
    if (migrationPendingRef.current || !FLAGS.memoryMachineAllowed) return null;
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
    if (!FLAGS.memoryMachineAllowed) return '';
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

  /** Restore. `avatars` null = the backup has no face section; faces are left alone. */
  const restoreBackup = useCallback(
    (next: CrashPadData, avatars: AvatarSet | null) => {
      if (migrationPendingRef.current) {
        setError('Move your data into the encrypted vault first (Vault tab).');
        return Promise.resolve(false);
      }
      return proposeDataAndAvatars('restore', { ...next }, avatars ? replaceAllAvatars(avatars) : null, 'Restore a backup');
    },
    [proposeDataAndAvatars],
  );
  const replaceData = useCallback((next: CrashPadData) => restoreBackup(next, null), [restoreBackup]);
  const clearData = useCallback(
    () => proposeDataAndAvatars('user', { ...emptyCrashPadData, continuityContext: '' }, removeAllAvatars(), 'Clear all saved companion data and face photos'),
    [proposeDataAndAvatars],
  );

  const exportEncryptedBackup = useCallback(
    (passphrase: string) => encryptBackup(currentRef.current, passphrase, { edition: EDITION, random: nativeRandom, avatars: avatarsRef.current }),
    [],
  );

  const importEncryptedBackup = useCallback(async (text: string, passphrase: string) => {
    try {
      const imported = await decryptBackupContents(text, passphrase, { edition: EDITION });
      return restoreBackup(imported.data, imported.avatars);
    } catch (cause) {
      setError(cause instanceof BackupError ? cause.message : 'The backup could not be imported.');
      return false;
    }
  }, [restoreBackup]);

  /** Older unencrypted v1 JSON backups (from earlier builds). Import is gated like any restore. */
  const importLegacyBackupText = useCallback(async (text: string) => {
    const imported = parseBackup(text);
    if (!imported) {
      setError('That is not a valid CrAIshPad backup.');
      return false;
    }
    return replaceData(imported);
  }, [replaceData]);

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
      vaultState,
      unlockMode,
      vaultError,
      vaultNotice,
      unlockWithDevice,
      unlockWithPasscode,
      lockNow,
      retryVault,
      enablePasscode,
      disablePasscode,
      migrationPending,
      retryMigration: proposeMigration,
      exportEncryptedBackup,
      importEncryptedBackup,
      importLegacyBackupText,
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
      avatars,
      proposeAvatarChanges,
      appearancePrefs,
      saveAppearancePrefs,
    }),
    [
      data, pendingReply, isLoading, error, credentialError, apiKey, memoryMachineUrl, hasMemoryMachineToken,
      memoryMachineError, vaultState, unlockMode, vaultError, vaultNotice, unlockWithDevice, unlockWithPasscode,
      lockNow, retryVault, enablePasscode, disablePasscode, migrationPending, proposeMigration, exportEncryptedBackup,
      importEncryptedBackup, importLegacyBackupText, pendingUpdates, acceptUpdate, rejectUpdate, gateNotice,
      clearGateNotice, saveMemoryMachineConnection, clearMemoryMachineToken, testMemoryMachineConnection,
      syncContinuityContext, searchMemoryMachineForTurn, addMessage, savePendingReply, clearPendingReply,
      deleteMessage, saveMemory, toggleMemoryPin, deleteMemory, savePersona, saveProvider, saveConversationVault,
      saveApiKey, clearApiKey, replaceData, clearData, avatars, proposeAvatarChanges, appearancePrefs,
      saveAppearancePrefs,
    ],
  );

  return <CrashPadContext.Provider value={value}>{children}</CrashPadContext.Provider>;
}

export function useCrashPad() {
  const context = useContext(CrashPadContext);
  if (!context) throw new Error('useCrashPad must be used inside CrashPadProvider.');
  return context;
}
