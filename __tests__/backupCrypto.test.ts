import { BackupError, decryptBackup, encryptBackup, isEncryptedBackupText } from '@/services/vault/backupCrypto';
import { fromBase64, toBase64 } from '@/services/vault/bytes';
import { emptyCrashPadData } from '@/data/schema';
import { CANARY, random } from './helpers/fakes';

const FAST = { alg: 'scrypt' as const, N: 1024, r: 8, p: 1 };
const data = { ...emptyCrashPadData, persona: { ...emptyCrashPadData.persona, values: CANARY }, conversationVault: CANARY };
const PASS = 'a long backup passphrase';

describe('encrypted backup', () => {
  it('round-trips and contains no plaintext', async () => {
    const text = await encryptBackup(data, PASS, { edition: 'public', random, kdf: FAST });
    expect(text).not.toContain(CANARY);
    expect(isEncryptedBackupText(text)).toBe(true);
    const parsed = JSON.parse(text);
    expect(parsed).toMatchObject({ format: 'craishpad-backup', v: 1, edition: 'public', alg: 'A256GCM', kdf: FAST });
    await expect(decryptBackup(text, PASS, { edition: 'public' })).resolves.toEqual(data);
  });

  it('fails with the wrong passphrase', async () => {
    const text = await encryptBackup(data, PASS, { edition: 'public', random, kdf: FAST });
    await expect(decryptBackup(text, 'not the passphrase!', { edition: 'public' })).rejects.toMatchObject({ code: 'passphrase' });
  });

  it('fails when tampered with', async () => {
    const text = await encryptBackup(data, PASS, { edition: 'public', random, kdf: FAST });
    const env = JSON.parse(text);
    const ct = fromBase64(env.ct);
    ct[5] ^= 1;
    await expect(decryptBackup(JSON.stringify({ ...env, ct: toBase64(ct) }), PASS, { edition: 'public' })).rejects.toBeInstanceOf(BackupError);
    // Relabeling the edition breaks the AAD binding.
    await expect(decryptBackup(JSON.stringify({ ...env, edition: 'other' }), PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'passphrase' });
  });

  it('blocks private-edition backups in the public edition', async () => {
    const text = await encryptBackup(data, PASS, { edition: 'private', random, kdf: FAST });
    await expect(decryptBackup(text, PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'edition' });
    await expect(decryptBackup(text, PASS, { edition: 'private' })).resolves.toEqual(data);
  });

  it('rejects weak passphrases and non-backup input', async () => {
    await expect(encryptBackup(data, 'short', { edition: 'public', random, kdf: FAST })).rejects.toMatchObject({ code: 'passphrase' });
    await expect(decryptBackup('{"product":"craishpad","version":1}', PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'format' });
  });
});
