import { createUpdateGate, fingerprint } from '@/services/updateGate/gate';
import type { PendingUpdate } from '@/services/updateGate/types';

type Payload = { value: string };

function setup(initial = 'A') {
  const state = { value: initial };
  const applied: string[] = [];
  let failNext = false;
  const gate = createUpdateGate<Payload>({
    applyUpdate: async (update: PendingUpdate<Payload>) => {
      if (failNext) { failNext = false; return false; }
      state.value = update.payload.value;
      applied.push(update.id);
      return true;
    },
    versionOf: () => fingerprint(state.value),
  });
  const stage = (value: string) =>
    gate.stageUpdate({
      source: 'user',
      target: 'persona',
      title: 'Change the persona',
      changes: value === state.value ? [] : [{ path: 'persona.name', label: 'Name', kind: 'changed', before: state.value, after: value }],
      payload: { value },
    });
  return { gate, state, applied, stage, failNextApply: () => { failNext = true; } };
}

describe('update approval gate', () => {
  it('returns null and stages nothing when there is no change', () => {
    const { gate, stage } = setup();
    expect(stage('A')).toBeNull();
    expect(gate.getPending()).toHaveLength(0);
  });

  it('staging never applies anything', () => {
    const { gate, state, applied, stage } = setup();
    const update = stage('B');
    expect(update).not.toBeNull();
    expect(gate.getPending()).toHaveLength(1);
    expect(state.value).toBe('A');
    expect(applied).toHaveLength(0);
    expect(update!.changes[0]).toMatchObject({ before: 'A', after: 'B' });
  });

  it('applies only on explicit accept', async () => {
    const { gate, state, stage } = setup();
    const update = stage('B')!;
    const waiting = gate.waitForDecision(update.id);
    await expect(gate.accept(update.id)).resolves.toEqual({ id: update.id, status: 'accepted' });
    await expect(waiting).resolves.toEqual({ id: update.id, status: 'accepted' });
    expect(state.value).toBe('B');
    expect(gate.getPending()).toHaveLength(0);
  });

  it('reject discards and leaves state untouched', async () => {
    const { gate, state, applied, stage } = setup();
    const update = stage('B')!;
    const waiting = gate.waitForDecision(update.id);
    expect(gate.reject(update.id)).toEqual({ id: update.id, status: 'rejected' });
    await expect(waiting).resolves.toMatchObject({ status: 'rejected' });
    expect(state.value).toBe('A');
    expect(applied).toHaveLength(0);
    // A rejected update can never be accepted afterwards.
    await expect(gate.accept(update.id)).resolves.toMatchObject({ status: 'rejected' });
    expect(state.value).toBe('A');
  });

  it('dismissing is treated as a rejection', async () => {
    const { gate, state, stage } = setup();
    const update = stage('B')!;
    expect(gate.reject(update.id, 'dismissed').status).toBe('dismissed');
    await expect(gate.accept(update.id)).resolves.toMatchObject({ status: 'dismissed' });
    expect(state.value).toBe('A');
  });

  it('detects stale updates and does not apply them', async () => {
    const { gate, state, stage } = setup();
    const first = stage('B')!;
    const second = stage('C')!;
    await gate.accept(first.id);
    expect(state.value).toBe('B');
    await expect(gate.accept(second.id)).resolves.toMatchObject({ status: 'stale' });
    expect(state.value).toBe('B');
    expect(gate.getPending()).toHaveLength(0);
  });

  it('keeps the update pending when applying fails', async () => {
    const { gate, state, stage, failNextApply } = setup();
    const update = stage('B')!;
    failNextApply();
    await expect(gate.accept(update.id)).resolves.toMatchObject({ status: 'failed' });
    expect(state.value).toBe('A');
    expect(gate.getPending()).toHaveLength(1);
    await expect(gate.accept(update.id)).resolves.toMatchObject({ status: 'accepted' });
    expect(state.value).toBe('B');
  });

  it('keeps a content-free audit log', async () => {
    const { gate, stage } = setup();
    const a = stage('SECRET-PERSONA-TEXT')!;
    gate.reject(a.id);
    const log = gate.getAuditLog();
    expect(log).toHaveLength(1);
    expect(JSON.stringify(log)).not.toContain('SECRET-PERSONA-TEXT');
    expect(log[0]).toMatchObject({ source: 'user', target: 'persona', status: 'rejected' });
  });

  it('notifies subscribers and persistence hook', () => {
    const saved: number[] = [];
    const gate = createUpdateGate<Payload>({
      applyUpdate: async () => true,
      versionOf: () => 'v',
      persistence: { savePending: (pending) => { saved.push(pending.length); } },
    });
    const listener = jest.fn();
    gate.subscribe(listener);
    gate.stageUpdate({ source: 'memory-machine', target: 'continuityContext', title: 't', changes: [{ path: 'x', label: 'x', kind: 'added', after: 'y' }], payload: { value: 'y' } });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(saved).toEqual([1]);
  });
});
