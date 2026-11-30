/**
 * Static guard: AI state may only be written through the approval gate.
 * - Storage/secure-store writes may appear only in data/CrashPadContext.tsx.
 * - Inside it, the low-level `persist` writer may only be used by `writeMessages`
 *   (chat thread only) and `applyAcceptedUpdate` (runs after Accept).
 * - Secure-store writes for credentials may only happen in `applyAcceptedUpdate`.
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
const contextFile = path.join(root, 'data', 'CrashPadContext.tsx');
const context = fs.readFileSync(contextFile, 'utf8');

function block(name: string) {
  const start = context.indexOf(`const ${name} = useCallback`);
  expect(start).toBeGreaterThan(-1);
  const next = context.indexOf('\n  const ', start + 10);
  return context.slice(start, next === -1 ? undefined : next);
}

describe('AI state write paths', () => {
  it('no screen or service writes storage directly', () => {
    const writers = /(AsyncStorage\.(setItem|removeItem|mergeItem|clear|multiSet|multiRemove)|SecureStore\.(setItemAsync|deleteItemAsync))/;
    const offenders = files.filter((file) => file !== contextFile && writers.test(fs.readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('only writeMessages and applyAcceptedUpdate call persist()', () => {
    const callers = [...context.matchAll(/const (\w+) = useCallback[\s\S]*?(?=\n  const |\n  return <)/g)]
      .filter((match) => /\bpersist\(/.test(match[0]) && match[1] !== 'persist')
      .map((match) => match[1]);
    expect(callers.sort()).toEqual(['applyAcceptedUpdate', 'writeMessages']);
  });

  it('the main data key is only written by persist()', () => {
    const writes = [...context.matchAll(/AsyncStorage\.setItem\(STORAGE_KEY/g)].length;
    expect(writes).toBe(1);
    expect(block('persist')).toContain('AsyncStorage.setItem(STORAGE_KEY');
  });

  it('credential and Memory Machine link writes only happen after Accept', () => {
    const apply = block('applyAcceptedUpdate');
    const secureWrites = [...context.matchAll(/SecureStore\.(setItemAsync|deleteItemAsync)|AsyncStorage\.(setItem|removeItem)\(MEMORY_MACHINE_URL_KEY/g)].length;
    const inside = [...apply.matchAll(/SecureStore\.(setItemAsync|deleteItemAsync)|AsyncStorage\.(setItem|removeItem)\(MEMORY_MACHINE_URL_KEY/g)].length;
    expect(secureWrites).toBeGreaterThan(0);
    expect(inside).toBe(secureWrites);
  });

  it('writeMessages can only change the chat thread', () => {
    expect(block('writeMessages')).toMatch(/\{ \.\.\.current, messages: transform\(current\.messages\) \}/);
  });

  it('ships no persona defaults', () => {
    const empty = context.slice(context.indexOf('export const emptyCrashPadData'), context.indexOf('function isObject'));
    for (const field of ['name', 'vibe', 'values', 'voice', 'lore', 'work', 'bounds']) {
      expect(empty).toContain(`${field}: '',`);
    }
  });
});
