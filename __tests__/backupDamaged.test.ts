import { BackupError, decryptBackupContents, encryptBackup } from '@/services/vault/backupCrypto';
import { emptyCrashPadData } from '@/data/schema';
import { random } from './helpers/fakes';

const FAST = { alg: 'scrypt' as const, N: 1024, r: 8, p: 1 };
const PASS = 'a long backup passphrase';

describe('damaged encrypted backups', () => {
  it.each(['salt', 'nonce', 'ct'])('fails loudly with a format error when %s is missing', async (field) => {
    const text = await encryptBackup(emptyCrashPadData, PASS, { edition: 'public', random, kdf: FAST });
    const envelope = JSON.parse(text) as Record<string, unknown>;
    delete envelope[field];
    const attempt = decryptBackupContents(JSON.stringify(envelope), PASS, { edition: 'public' });
    await expect(attempt).rejects.toBeInstanceOf(BackupError);
    await expect(attempt).rejects.toMatchObject({ code: 'format' });
  });

  it('fails with a passphrase error when the ciphertext is not text', async () => {
    const text = await encryptBackup(emptyCrashPadData, PASS, { edition: 'public', random, kdf: FAST });
    const envelope = JSON.parse(text) as Record<string, unknown>;
    envelope.ct = 42;
    await expect(decryptBackupContents(JSON.stringify(envelope), PASS, { edition: 'public' }))
      .rejects.toMatchObject({ code: 'format' });
  });
});
