import { buildSystemPrompt } from '@/services/chatCompletion';
import { CURRENT_PROMPT_TEMPLATE_VERSION, PROMPT_TEMPLATES } from '@/services/promptTemplate';

const base = {
  version: 1 as const,
  messages: [],
  memories: [],
  persona: { name: '', vibe: '', values: '', voice: '', lore: '', work: '', bounds: '' },
  conversationVault: '',
  provider: { apiBase: 'https://api.x.ai/v1', model: '' },
};

describe('system prompt', () => {
  it('uses a neutral fallback when no persona exists', () => {
    expect(buildSystemPrompt(base)).toBe('You are your companion.\n');
  });

  it('only includes sections the user filled in', () => {
    const prompt = buildSystemPrompt({ ...base, persona: { ...base.persona, name: 'Nova', values: 'Kindness' } }, 'ctx');
    expect(prompt).toContain('You are Nova.');
    expect(prompt).toContain('## Core values\nKindness');
    expect(prompt).not.toContain('## Voice & style');
    expect(prompt).toContain('## Recent conversation history from Memory Machine\nctx');
  });

  it('keeps the current template registered', () => {
    expect(PROMPT_TEMPLATES[CURRENT_PROMPT_TEMPLATE_VERSION]).toBeDefined();
  });
});
