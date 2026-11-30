/** Who or what asked for the change. Shown to the user in the approval prompt. */
export type UpdateSource =
  | 'user'
  | 'companion'
  | 'memory-machine'
  | 'restore'
  | 'migration'
  | 'app-update';

/** Which part of the AI's state the change touches. */
export type UpdateTarget =
  | 'persona'
  | 'memories'
  | 'conversationVault'
  | 'provider'
  | 'credentials'
  | 'memoryMachineLink'
  | 'continuityContext'
  | 'turnContext'
  | 'systemPromptTemplate'
  | 'messages'
  | 'everything'
  | 'vault'
  | 'appearance';

export type FieldChangeKind = 'added' | 'removed' | 'changed';

/** One row of the before/after diff shown in the prompt box. */
export interface FieldChange {
  /** Stable machine path, e.g. `persona.values` or `memories[abc].content`. */
  path: string;
  /** Human label, e.g. `Persona › Core values`. */
  label: string;
  kind: FieldChangeKind;
  before?: string;
  after?: string;
  /** Secret values (API keys, tokens) are never displayed, only that they change. */
  secret?: boolean;
  /** Image thumbnails for before/after (in-memory URIs; never persisted or logged). */
  beforeMedia?: MediaRef;
  afterMedia?: MediaRef;
}

export interface MediaRef {
  kind: 'image';
  uri: string;
  /** Content hash; the audit log never stores pixels. */
  hash: string;
}

export type UpdateStatus = 'accepted' | 'rejected' | 'dismissed' | 'stale' | 'failed';

export interface PendingUpdate<P = unknown> {
  id: string;
  source: UpdateSource;
  target: UpdateTarget;
  /** Short plain-language title, e.g. "Save persona changes". */
  title: string;
  /** Field-by-field diff. */
  changes: FieldChange[];
  /** Fingerprint of the affected state when the update was staged. */
  baseVersion: string;
  createdAt: string;
  /** Opaque data the host applies on Accept. Never applied anywhere else. */
  payload: P;
}

export interface GateDecision {
  id: string;
  status: UpdateStatus;
}

/** Content-free audit entry (safe to persist; the vault will encrypt it anyway). */
export interface AuditEntry {
  id: string;
  source: UpdateSource;
  target: UpdateTarget;
  status: UpdateStatus;
  at: string;
}

export interface StageInput<P> {
  source: UpdateSource;
  target: UpdateTarget;
  title: string;
  changes: FieldChange[];
  payload: P;
}

/**
 * Optional persistence hook. The encrypted vault will implement this so the
 * pending queue and audit log survive restarts as ciphertext. Without it the
 * queue lives in memory only: if the app is killed, pending updates are simply
 * lost (never applied).
 */
export interface GatePersistence<P> {
  savePending?: (pending: PendingUpdate<P>[]) => void | Promise<void>;
  appendAudit?: (entry: AuditEntry) => void | Promise<void>;
}
