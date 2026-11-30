/**
 * VaultChrome: the dark brushed-metal skin for the vault and every vault flow (unlock,
 * encrypted export, restore/import, key/passcode management, migration prompt).
 * Restrained steel grays, a soft linear sheen, and beveled edges (light top-left,
 * dark bottom-right). Brand rule where accents appear: neon pink is always paired
 * with turquoise, and purple always with gold.
 */
export const vaultChrome = {
  steel950: '#0B0C0E',
  steel900: '#111316',
  steel850: '#16191D',
  steel800: '#1B1F24',
  steel700: '#252A31',
  steel600: '#30363E',
  steel500: '#414852',
  steel400: '#5C646F',
  steel300: '#8B939D',
  steel200: '#B8BFC7',
  steel100: '#DDE1E6',
  text: '#E4E7EB',
  textMuted: '#98A0AA',
  error: '#F23838',

  /** Brushed-metal body: near-flat with a faint band of light across the middle. */
  brushed: ['#2A2F36', '#1C2025', '#23282E', '#171A1E'] as const,
  brushedLocations: [0, 0.42, 0.58, 1] as const,
  /** Background behind panels. */
  backdrop: ['#15181B', '#0E1012', '#121417'] as const,
  /** The moving/static highlight. Kept very low-alpha so it never glares. */
  sheen: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'] as const,

  bevelLight: 'rgba(255,255,255,0.16)',
  bevelDark: 'rgba(0,0,0,0.6)',
  hairline: 'rgba(255,255,255,0.06)',
  radius: 14,

  /** Accent pairs. Always used together, never one without its partner. */
  accents: {
    purpleGold: { base: '#C45BFF', partner: '#FFD166' },
    pinkTurquoise: { base: '#FF4FB8', partner: '#40E0D0' },
  },
} as const;

export type VaultAccent = keyof typeof vaultChrome.accents | 'steel';
