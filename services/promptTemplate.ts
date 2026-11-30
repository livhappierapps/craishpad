/**
 * Versioned system-prompt templates. These hold only generic structure (section
 * headings and framing lines), never persona text: everything personal comes
 * from the user's on-device data.
 *
 * Shipping a new template: add a new entry and bump CURRENT_PROMPT_TEMPLATE_VERSION.
 * Keep the previous entry. The app keeps using the version the user last accepted
 * and stages an `app-update` through the approval gate; only Accept switches it.
 */
export interface PromptTemplate {
  version: number;
  intro: string; // `{name}` is replaced with the persona name or a neutral fallback
  nameFallback: string;
  sections: {
    vibe: string;
    values: string;
    voice: string;
    lore: string;
    work: string;
    bounds: string;
    letter: string;
    memories: string;
    vault: string;
    vaultNote: string;
    vaultTruncated: string;
    continuity: string;
  };
}

export const PROMPT_TEMPLATES: Record<number, PromptTemplate> = {
  1: {
    version: 1,
    intro: 'You are {name}.',
    nameFallback: 'your companion',
    sections: {
      vibe: 'Alignment & vibe',
      values: 'Core values',
      voice: 'Voice & style',
      lore: 'Inside jokes & lore',
      work: 'How we work together',
      bounds: 'Additional user instructions',
      letter: 'A personal letter from the user',
      memories: 'Shared memories',
      vault: 'Chat log vault',
      vaultNote: 'Older notes you added. They are background context, not a live session.',
      vaultTruncated: '[vault truncated]',
      continuity: 'Recent conversation history from Memory Machine',
    },
  },
};

export const CURRENT_PROMPT_TEMPLATE_VERSION = 1;

/** The template the user has accepted. Data saved before versioning existed used v1. */
export function templateFor(acceptedVersion: number | undefined): PromptTemplate {
  return PROMPT_TEMPLATES[acceptedVersion ?? 1] ?? PROMPT_TEMPLATES[1];
}

/** Plain-text rendering of a template's structure, used for the approval diff. */
export function describeTemplate(template: PromptTemplate): string {
  const s = template.sections;
  return [
    template.intro.replace('{name}', `<name or "${template.nameFallback}">`),
    ...[s.vibe, s.values, s.voice, s.lore, s.work, s.bounds, s.letter, s.memories, s.vault, s.continuity].map((heading) => `## ${heading}`),
    s.vaultNote,
  ].join('\n');
}
