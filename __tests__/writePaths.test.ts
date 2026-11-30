/**
 * Static guard: AI state may only be written through the approval gate, and only as ciphertext.
 * - Raw AsyncStorage/SecureStore write APIs appear only in services/vault/platform.ts.
 * - The context never imports AsyncStorage/SecureStore directly.
 * - Inside the context, `persist()` (the encrypted data writer) is called only by
 *   `writeMessages` (chat thread) and `applyAcceptedUpdate` (after Accept).
 * - The 'data' and 'settings' vault records and credential secrets are written only by
 *   `persist` / `applyAcceptedUpdate`.
 * - No plaintext export or clipboard paths remain.
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');
const SOURCE_DIRS = ['app', 'components', 'constants', 'data', 'hooks', 'services'];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const files = SOURCE_DIRS.flatMap((dir) => walk(path.join(root, dir)));
const read = (file: string) => fs.readFileSync(file, 'utf8');
const rel = (file: string) => path.relative(root, file);
const contextFile = path.join(root, 'data', 'CrashPadContext.tsx');
const context = read(contextFile);

function callbacks() {
  return [...context.matchAll(/const (\w+) = useCallback[\s\S]*?(?=\n  const |\n  \/\/ |\n  \/\*\*|\n  return <|\n  if \()/g)].map((m) => ({ name: m[1], body: m[0] }));
}

function block(name: string) {
  const found = callbacks().find((cb) => cb.name === name);
  expect(found).toBeDefined();
  return found!.body;
}

describe('AI state write paths', () => {
  it('raw storage write APIs only exist in the vault platform adapter', () => {
    const writers = /(AsyncStorage\.(setItem|removeItem|mergeItem|clear|multiSet|multiRemove)|SecureStore\.(setItemAsync|deleteItemAsync))/;
    const offenders = files.filter((file) => writers.test(read(file))).map(rel);
    expect(offenders).toEqual(['services/vault/platform.ts']);
  });

  it('the context does not import AsyncStorage or SecureStore', () => {
    expect(context).not.toMatch(/@react-native-async-storage|expo-secure-store/);
  });

  it('only writeMessages and applyAcceptedUpdate call persist()', () => {
    const callers = callbacks().filter((cb) => cb.name !== 'persist' && /\bpersist\(/.test(cb.body)).map((cb) => cb.name);
    expect(callers.sort()).toEqual(['applyAcceptedUpdate', 'writeMessages']);
  });

  it("the 'data' record is only written inside persist(), 'settings' only after Accept", () => {
    const dataWrites = callbacks().filter((cb) => /\.write\('data'/.test(cb.body)).map((cb) => cb.name);
    expect(dataWrites).toEqual(['persist']);
    const settingsWrites = callbacks().filter((cb) => /\.write\('settings'/.test(cb.body)).map((cb) => cb.name);
    expect(settingsWrites).toEqual(['applyAcceptedUpdate']);
  });

  it('face images are only written or removed after Accept; display prefs only by their saver', () => {
    const avatarWrites = callbacks().filter((cb) => /\.(write|remove)\(`avatar\./.test(cb.body)).map((cb) => cb.name);
    expect(avatarWrites).toEqual(['applyAcceptedUpdate']);
    const prefWrites = callbacks().filter((cb) => /\.write\('appearancePrefs'/.test(cb.body)).map((cb) => cb.name);
    expect(prefWrites).toEqual(['saveAppearancePrefs']);
    expect(block('proposeAvatarChanges')).toMatch(/propose\('user', 'appearance'/);
  });

  it('restore and Clear data include faces in the same gated decision', () => {
    expect(block('clearData')).toMatch(/proposeDataAndAvatars\('user',[\s\S]*removeAllAvatars\(\)/);
    expect(block('restoreBackup')).toMatch(/proposeDataAndAvatars\('restore',[\s\S]*replaceAllAvatars\(avatars\)/);
    expect(block('importEncryptedBackup')).toMatch(/restoreBackup\(imported\.data, imported\.avatars\)/);
    expect(block('exportEncryptedBackup')).toMatch(/avatars: avatarsRef\.current/);
    expect(block('proposeDataAndAvatars')).toMatch(/propose\(source, 'everything'/);
  });

  it('credential secrets are only written after Accept', () => {
    const writers = callbacks().filter((cb) => /secureKV\.(setItem|deleteItem)/.test(cb.body)).map((cb) => cb.name);
    expect(writers).toEqual(['applyAcceptedUpdate']);
  });

  it('writeMessages can only change the chat thread', () => {
    expect(block('writeMessages')).toMatch(/\{ \.\.\.current, messages: transform\(current\.messages\) \}/);
  });

  it('the vault store has no plaintext write path', () => {
    const store = read(path.join(root, 'services', 'vault', 'store.ts'));
    const setItems = [...store.matchAll(/kv\.setItem\((.*)\);/g)].map((m) => m[1]);
    expect(setItems).toEqual(['this.storageKey(record), sealed']);
  });

  it('no plaintext export or clipboard paths remain', () => {
    const offenders = files.filter((file) => /expo-clipboard|Clipboard\.|createBackup\(/.test(read(file))).map(rel);
    expect(offenders).toEqual([]);
    const shareCalls = files.filter((file) => /Share\.share\(/.test(read(file))).map(rel);
    expect(shareCalls).toEqual([]);
  });

  it('nothing logs through console directly except the redacting logger', () => {
    const offenders = files.filter((file) => /console\.(log|warn|error|info|debug)\(/.test(read(file))).map(rel);
    expect(offenders).toEqual([]);
  });

  it('ships no persona defaults', () => {
    const schema = read(path.join(root, 'data', 'schema.ts'));
    const empty = schema.slice(schema.indexOf('export const emptyCrashPadData'), schema.indexOf('export function isObject'));
    for (const field of ['name', 'vibe', 'values', 'voice', 'lore', 'work', 'bounds']) {
      expect(empty).toContain(`${field}: '',`);
    }
  });
});
