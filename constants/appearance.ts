/**
 * Face + caption tokens. Brand rule: neon pink always travels with turquoise; purple always
 * with gold. The face ring is pink + turquoise; the caret and "jump" chip are gold + purple.
 */
export const appearance = {
  ring: ['#40E0D0', '#FF4FB8', '#40E0D0'] as const,
  ringWidth: 3,
  glowTurquoise: 'rgba(64,224,208,0.28)',
  glowPink: 'rgba(255,79,184,0.22)',
  bubbleBackground: '#28212F',
  bubbleBorder: '#40E0D0',
  bubbleLabel: '#FF4FB8',
  caret: '#FFD166',
  caretPartner: '#C45BFF',
  avatarSize: 88,
  avatarCompact: 72,
  avatarLandscape: 56,
} as const;

/** Tier 1 motion per tone (applied to the single uploaded image only). */
export const toneMotion = {
  neutral: { rotate: 0, translateY: 0, scale: 1, bounce: 0, glow: 0.5 },
  enthusiastic: { rotate: 0, translateY: 0, scale: 1.06, bounce: 4, glow: 0.9 },
  playful: { rotate: 4, translateY: 0, scale: 1.02, bounce: 3, glow: 0.75 },
  serious: { rotate: 0, translateY: 1, scale: 1, bounce: 0, glow: 0.3 },
  concerned: { rotate: -11, translateY: 4, scale: 1, bounce: 0, glow: 0.35 },
  sad: { rotate: 0, translateY: 6, scale: 0.98, bounce: 0, glow: 0.3 },
} as const;
