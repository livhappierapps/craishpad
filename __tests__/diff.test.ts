import { diffState, secretChange } from '@/services/updateGate/diff';

const persona = { name: '', vibe: '', values: '', voice: '', lore: '', work: '', bounds: '' };

describe('diffState', () => {
  it('lists persona changes field by field with before and after', () => {
    const changes = diffState({ persona }, { persona: { ...persona, name: 'Nova', values: 'Kindness' } });
    expect(changes.map((c) => c.path)).toEqual(['persona.name', 'persona.values']);
    expect(changes[0]).toMatchObject({ kind: 'added', after: 'Nova', label: 'Persona › Name' });
  });

  it('reports changed and removed persona text', () => {
    const changes = diffState({ persona: { ...persona, voice: 'old', lore: 'gone' } }, { persona: { ...persona, voice: 'new' } });
    expect(changes).toEqual([
      expect.objectContaining({ path: 'persona.voice', kind: 'changed', before: 'old', after: 'new' }),
      expect.objectContaining({ path: 'persona.lore', kind: 'removed', before: 'gone' }),
    ]);
  });

  it('diffs memories by id', () => {
    const a = { id: '1', title: 'T', content: 'c', category: 'x', pinned: false };
    const b = { id: '2', title: 'U', content: 'd', category: 'x', pinned: false };
    const changes = diffState({ memories: [a, b] }, { memories: [{ ...a, pinned: true }, { id: '3', title: 'V', content: 'e', category: 'y', pinned: false }] });
    expect(changes.map((c) => [c.path, c.kind])).toEqual([
      ['memories[1].pinned', 'changed'],
      ['memories[3]', 'added'],
      ['memories[2]', 'removed'],
    ]);
  });

  it('includes provider, vault, continuity context and template version', () => {
    const changes = diffState(
      { provider: { apiBase: 'https://a', model: 'm1' }, conversationVault: '', continuityContext: '', promptTemplateVersion: 1 },
      { provider: { apiBase: 'https://a', model: 'm2' }, conversationVault: 'notes', continuityContext: 'ctx', promptTemplateVersion: 2 },
    );
    expect(changes.map((c) => c.path)).toEqual(['conversationVault', 'provider.model', 'continuityContext', 'promptTemplateVersion']);
  });

  it('only diffs slices present in the update', () => {
    expect(diffState({ persona, conversationVault: 'x' }, { conversationVault: 'x' })).toEqual([]);
  });
});

describe('secretChange', () => {
  it('never exposes secret values', () => {
    const added = secretChange('k', 'API key', false, true)!;
    const replaced = secretChange('k', 'API key', true, true, true)!;
    const removed = secretChange('k', 'API key', true, false)!;
    for (const change of [added, replaced, removed]) {
      expect(change.secret).toBe(true);
      expect(`${change.before ?? ''}${change.after ?? ''}`).toMatch(/hidden/);
    }
    expect(secretChange('k', 'API key', true, true, false)).toBeNull();
  });
});
