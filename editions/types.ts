/** Edition definitions. Plain data only: imported by app.config.ts (Node) and by the app. */
export type EditionId = 'public' | 'private';
export type ProviderId = 'xai' | 'custom';
export type TabId = 'index' | 'persona' | 'memories' | 'link' | 'backup';

export interface EditionFlags {
  /** Vault cannot be turned off (both editions today). */
  vaultMandatory: boolean;
  /** Encrypted cloud continuity may be registered at all. */
  cloudSyncAllowed: boolean;
  syncTargets: 'google-drive'[];
  /** Memory Machine is a remote service; the adapter refuses to run when false. */
  memoryMachineAllowed: boolean;
  /** Providers chat requests may go to. Checked before every request. */
  allowedProviders: ProviderId[];
  /** Whether a user-entered HTTPS API base is allowed (requires 'custom' in allowedProviders). */
  customApiBaseAllowed: boolean;
  clipboardPersonaCopy: boolean;
  telemetryAllowed: boolean;
  webAllowed: boolean;
  passcodeRequired: boolean;
  /** Tabs shown in this edition. */
  tabs: TabId[];
}

export interface EditionConfig {
  id: EditionId;
  displayName: string;
  slug: string;
  scheme: string;
  iosBundleId: string;
  androidPackage: string;
  icon: string;
  /** EAS project id; set when the EAS project for this edition exists. */
  easProjectId?: string;
  flags: EditionFlags;
}
