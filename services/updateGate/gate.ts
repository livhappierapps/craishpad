import type {
  AuditEntry,
  GateDecision,
  GatePersistence,
  PendingUpdate,
  StageInput,
  UpdateStatus,
} from './types';

export interface UpdateGateOptions<P> {
  /**
   * Applies an accepted update. This is the ONLY place AI state may be written.
   * Return false if the write failed; the update then stays pending.
   */
  applyUpdate: (update: PendingUpdate<P>) => Promise<boolean>;
  /** Fingerprint of the current state this update would touch (used for stale checks). */
  versionOf: (update: Pick<PendingUpdate<P>, 'target' | 'payload'>) => string;
  persistence?: GatePersistence<P>;
  now?: () => string;
  makeId?: () => string;
}

export interface UpdateGate<P> {
  /** Stage a change. Returns null when nothing would actually change. Never applies anything. */
  stageUpdate: (input: StageInput<P>) => PendingUpdate<P> | null;
  /** Apply a staged update after the user's explicit Accept. */
  accept: (id: string) => Promise<GateDecision>;
  /** Discard a staged update. `dismissed` is recorded separately but is treated exactly like a rejection. */
  reject: (id: string, how?: 'rejected' | 'dismissed') => GateDecision;
  /** Resolves once the update is accepted, rejected, dismissed or found stale. */
  waitForDecision: (id: string) => Promise<GateDecision>;
  getPending: () => PendingUpdate<P>[];
  getAuditLog: () => AuditEntry[];
  subscribe: (listener: () => void) => () => void;
}

let counter = 0;
function defaultId() {
  counter += 1;
  return `upd-${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createUpdateGate<P>(options: UpdateGateOptions<P>): UpdateGate<P> {
  const now = options.now ?? (() => new Date().toISOString());
  const makeId = options.makeId ?? defaultId;
  let pending: PendingUpdate<P>[] = [];
  const audit: AuditEntry[] = [];
  const listeners = new Set<() => void>();
  const waiters = new Map<string, ((decision: GateDecision) => void)[]>();
  const applying = new Set<string>();
  const settled = new Map<string, GateDecision>();

  const emit = () => {
    void options.persistence?.savePending?.(pending);
    listeners.forEach((listener) => listener());
  };

  const settle = (update: PendingUpdate<P>, status: UpdateStatus): GateDecision => {
    pending = pending.filter((item) => item.id !== update.id);
    const decision = { id: update.id, status };
    settled.set(update.id, decision);
    const entry: AuditEntry = { id: update.id, source: update.source, target: update.target, status, at: now() };
    audit.push(entry);
    void options.persistence?.appendAudit?.(entry);
    emit();
    (waiters.get(update.id) ?? []).forEach((resolve) => resolve(decision));
    waiters.delete(update.id);
    return decision;
  };

  return {
    stageUpdate(input) {
      if (input.changes.length === 0) return null;
      const update: PendingUpdate<P> = {
        id: makeId(),
        source: input.source,
        target: input.target,
        title: input.title,
        changes: input.changes,
        payload: input.payload,
        createdAt: now(),
        baseVersion: options.versionOf({ target: input.target, payload: input.payload }),
      };
      pending = [...pending, update];
      emit();
      return update;
    },

    async accept(id) {
      const update = pending.find((item) => item.id === id);
      if (!update) return settled.get(id) ?? { id, status: 'failed' };
      if (applying.has(id)) return { id, status: 'failed' };
      if (options.versionOf(update) !== update.baseVersion) return settle(update, 'stale');
      applying.add(id);
      try {
        const ok = await options.applyUpdate(update);
        if (!ok) return { id, status: 'failed' };
        return settle(update, 'accepted');
      } catch {
        return { id, status: 'failed' };
      } finally {
        applying.delete(id);
      }
    },

    reject(id, how = 'rejected') {
      const update = pending.find((item) => item.id === id);
      if (!update) return settled.get(id) ?? { id, status: how };
      if (applying.has(id)) return { id, status: 'failed' };
      return settle(update, how);
    },

    waitForDecision(id) {
      const done = settled.get(id);
      if (done) return Promise.resolve(done);
      return new Promise((resolve) => {
        waiters.set(id, [...(waiters.get(id) ?? []), resolve]);
      });
    },

    getPending: () => pending,
    getAuditLog: () => [...audit],
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Small, stable, non-cryptographic fingerprint (FNV-1a) for stale-update detection. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value) ?? 'undefined';
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${text.length.toString(36)}-${hash.toString(36)}`;
}
