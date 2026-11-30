import type { ExpoConfig } from 'expo/config';
import type { EditionConfig } from './editions/types';

/** Same rules as editions/load.ts (kept in sync by __tests__/editions.test.ts). */
function loadEdition(value: string | undefined): EditionConfig {
  const id = value === undefined || value === '' ? 'public' : value;
  if (id !== 'public' && id !== 'private') throw new Error(`Unknown app edition "${id}".`);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(`./editions/${id}.json`) as EditionConfig;
}

const edition = loadEdition(process.env.APP_EDITION);

export default (): ExpoConfig => ({
  name: edition.displayName,
  slug: edition.slug,
  version: '1.0.0',
  orientation: 'portrait',
  icon: edition.icon,
  scheme: edition.scheme,
  userInterfaceStyle: 'dark',
  platforms: edition.flags.webAllowed ? ['ios', 'android', 'web'] : ['ios', 'android'],
  ios: {
    bundleIdentifier: edition.iosBundleId,
    supportsTablet: false,
  },
  android: {
    package: edition.androidPackage,
    allowBackup: false,
  },
  web: { favicon: edition.icon },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-splash-screen',
      { image: edition.icon, backgroundColor: '#17181E', resizeMode: 'contain', imageWidth: 200 },
    ],
    'expo-sharing',
    [
      'expo-image-picker',
      {
        photosPermission: `${edition.displayName} lets you choose a photo for your companion’s face. It is stored only in your encrypted vault.`,
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    [
      'expo-local-authentication',
      { faceIDPermission: `${edition.displayName} uses Face ID to unlock your encrypted vault.` },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  extra: {
    edition: edition.id,
    ...(edition.easProjectId ? { eas: { projectId: edition.easProjectId } } : {}),
  },
});
