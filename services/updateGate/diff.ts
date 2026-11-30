import type { FieldChange } from './types';

/** Structural shapes so this module stays free of React Native imports (and unit-testable). */
export interface DiffPersona {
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
export interface DiffMemory {
  id: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
}
export interface DiffMessage {
  id: string;
  role: string;
  text: string;
}
export interface DiffState {
  persona?: DiffPersona;
  memories?: DiffMemory[];
  conversationVault?: string;
  provider?: { apiBase: string; model: string };
  continuityContext?: string;
  promptTemplateVersion?: number;
  messages?: DiffMessage[];
}

export const PERSONA_LABELS: Record<keyof DiffPersona, string> = {
  personalPrompt: 'Personal modus operandi',
  personalLetter: 'Letter to your companion',
  name: 'Name',
  vibe: 'Alignment / vibe',
  values: 'Core values',
  voice: 'Voice & style',
  lore: 'Inside jokes & lore',
  work: 'How we work together',
  bounds: 'Additional instructions',
};

const PERSONA_ORDER = Object.keys(PERSONA_LABELS) as (keyof DiffPersona)[];

function textChange(path: string, label: string, before: string | undefined, after: string | undefined): FieldChange | null {
  const a = before ?? '';
  const b = after ?? '';
  if (a === b) return null;
  if (!a) return { path, label, kind: 'added', after: b };
  if (!b) return { path, label, kind: 'removed', before: a };
  return { path, label, kind: 'changed', before: a, after: b };
}

function describeMemory(memory: DiffMemory) {
  return `${memory.title}\n${memory.content}\n[${memory.category || 'Uncategorized'}${memory.pinned ? ', pinned' : ''}]`;
}

export function diffPersona(before: DiffPersona, after: DiffPersona): FieldChange[] {
  return PERSONA_ORDER.flatMap((field) => {
    const change = textChange(`persona.${field}`, `Persona › ${PERSONA_LABELS[field]}`, before[field], after[field]);
    return change ? [change] : [];
  });
}

export function diffMemories(before: DiffMemory[], after: DiffMemory[]): FieldChange[] {
  const changes: FieldChange[] = [];
  const beforeById = new Map(before.map((memory) => [memory.id, memory]));
  const afterById = new Map(after.map((memory) => [memory.id, memory]));
  for (const memory of after) {
    const previous = beforeById.get(memory.id);
    const label = `Memory › ${memory.title || 'Untitled'}`;
    if (!previous) {
      changes.push({ path: `memories[${memory.id}]`, label, kind: 'added', after: describeMemory(memory) });
      continue;
    }
    const fields: (keyof DiffMemory)[] = ['title', 'content', 'category', 'pinned'];
    for (const field of fields) {
      const change = textChange(
        `memories[${memory.id}].${field}`,
        `${label} › ${field === 'pinned' ? 'Pinned' : field[0].toUpperCase() + field.slice(1)}`,
        String(previous[field]),
        String(memory[field]),
      );
      if (change) changes.push({ ...change, kind: 'changed', before: String(previous[field]), after: String(memory[field]) });
    }
  }
  for (const memory of before) {
    if (!afterById.has(memory.id)) {
      changes.push({ path: `memories[${memory.id}]`, label: `Memory › ${memory.title || 'Untitled'}`, kind: 'removed', before: describeMemory(memory) });
    }
  }
  return changes;
}

function diffMessages(before: DiffMessage[], after: DiffMessage[]): FieldChange[] {
  const beforeIds = new Set(before.map((message) => message.id));
  const afterIds = new Set(after.map((message) => message.id));
  const added = after.filter((message) => !beforeIds.has(message.id));
  const removed = before.filter((message) => !afterIds.has(message.id));
  const changes: FieldChange[] = [];
  if (added.length || removed.length) {
    changes.push({
      path: 'messages',
      label: 'Chat thread',
      kind: 'changed',
      before: `${before.length} saved messages`,
      after: `${after.length} saved messages (${added.length} added, ${removed.length} removed)`,
    });
  }
  for (const message of added.slice(0, 3)) {
    changes.push({ path: `messages[${message.id}]`, label: `Chat › new ${message.role} message`, kind: 'added', after: message.text });
  }
  for (const message of removed.slice(0, 3)) {
    changes.push({ path: `messages[${message.id}]`, label: `Chat › removed ${message.role} message`, kind: 'removed', before: message.text });
  }
  return changes;
}

/** Field-by-field diff of every slice present in `after`. */
export function diffState(before: DiffState, after: DiffState): FieldChange[] {
  const changes: FieldChange[] = [];
  if (after.persona && before.persona) changes.push(...diffPersona(before.persona, after.persona));
  if (after.memories) changes.push(...diffMemories(before.memories ?? [], after.memories));
  if (after.conversationVault !== undefined) {
    const change = textChange('conversationVault', 'Conversation vault notes', before.conversationVault, after.conversationVault);
    if (change) changes.push(change);
  }
  if (after.provider) {
    const base = textChange('provider.apiBase', 'Model link › API address', before.provider?.apiBase, after.provider.apiBase);
    const model = textChange('provider.model', 'Model link › Model', before.provider?.model, after.provider.model);
    if (base) changes.push(base);
    if (model) changes.push(model);
  }
  if (after.continuityContext !== undefined) {
    const change = textChange('continuityContext', 'Memory Machine continuity context', before.continuityContext, after.continuityContext);
    if (change) changes.push(change);
  }
  if (after.promptTemplateVersion !== undefined && after.promptTemplateVersion !== before.promptTemplateVersion) {
    changes.push({
      path: 'promptTemplateVersion',
      label: 'System prompt template version',
      kind: 'changed',
      before: before.promptTemplateVersion === undefined ? 'none' : String(before.promptTemplateVersion),
      after: String(after.promptTemplateVersion),
    });
  }
  if (after.messages) changes.push(...diffMessages(before.messages ?? [], after.messages));
  return changes;
}

/** Diff row for a secret: shows that it changes, never its value. */
export function secretChange(path: string, label: string, hadValue: boolean, willHaveValue: boolean, replaced = false): FieldChange | null {
  if (!hadValue && !willHaveValue) return null;
  if (hadValue && willHaveValue && !replaced) return null;
  if (!hadValue) return { path, label, kind: 'added', after: '•••••• (hidden)', secret: true };
  if (!willHaveValue) return { path, label, kind: 'removed', before: '•••••• (hidden)', secret: true };
  return { path, label, kind: 'changed', before: '•••••• (hidden)', after: '•••••• (new, hidden)', secret: true };
}

export { textChange };
