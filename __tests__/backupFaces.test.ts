import { avatarChangeRows, removeAllAvatars, replaceAllAvatars } from '@/services/avatar/changes';
import { avatarFromJpegBase64, AVATAR_SLOTS, MAX_OUTPUT_BYTES, type AvatarSet } from '@/services/avatar/image';
import { emptyCrashPadData } from '@/data/schema';
import { decryptBackup, decryptBackupContents, encryptBackup } from '@/services/vault/backupCrypto';
import { CANARY, random } from './helpers/fakes';

const FAST = { alg: 'scrypt' as const, N: 1024, r: 8, p: 1 };
const PASS = 'correct horse battery staple';

function jpeg(size: number, seed = 1) {
  const bytes = new Uint8Array(size);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = seed; bytes[size - 2] = 0xff; bytes[size - 1] = 0xd9;
  return Buffer.from(bytes).toString('base64');
}

const face = avatarFromJpegBase64(jpeg(2000, 1));
const sadFace = avatarFromJpegBase64(jpeg(3000, 2));
const data = { ...emptyCrashPadData, persona: { ...emptyCrashPadData.persona, name: CANARY } };

async function exported(avatars?: AvatarSet, edition = 'public') {
  return encryptBackup(data, PASS, { edition, random, kdf: FAST, avatars });
}

describe('faces in encrypted backups', () => {
  it('round-trips the face and mood photos inside the ciphertext only', async () => {
    const text = await exported({ primary: face, sad: sadFace });
    expect(text).not.toContain(face.base64.slice(0, 40));
    expect(text).not.toContain(face.hash);
    const contents = await decryptBackupContents(text, PASS, { edition: 'public' });
    expect(contents.data).toEqual(data);
    expect(contents.avatars).toEqual({ primary: face, sad: sadFace });
    await expect(decryptBackup(text, PASS, { edition: 'public' })).resolves.toEqual(data);
  });

  it('backups without faces restore with faces left alone (null)', async () => {
    const contents = await decryptBackupContents(await exported(), PASS, { edition: 'public' });
    expect(contents.avatars).toBeNull();
  });

  it('enforces the 300 KB cap, JPEG check and slot names, and recomputes hashes', async () => {
    const big = { ...face, base64: jpeg(MAX_OUTPUT_BYTES + 1), bytes: 1 };
    await expect(decryptBackupContents(await exported({ primary: big }), PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'content' });
    const notJpeg = { ...face, base64: Buffer.from('hello world').toString('base64') };
    await expect(decryptBackupContents(await exported({ primary: notJpeg }), PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'content' });
    await expect(decryptBackupContents(await exported({ bogus: face } as AvatarSet), PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'content' });
    const lying = { ...face, hash: '0'.repeat(64) };
    const contents = await decryptBackupContents(await exported({ primary: lying }), PASS, { edition: 'public' });
    expect(contents.avatars?.primary?.hash).toBe(face.hash);
  });

  it('keeps the edition rule for backups with faces', async () => {
    const text = await exported({ primary: face }, 'private');
    await expect(decryptBackupContents(text, PASS, { edition: 'public' })).rejects.toMatchObject({ code: 'edition' });
    await expect(decryptBackupContents(text, PASS, { edition: 'private' })).resolves.toMatchObject({ avatars: { primary: face } });
  });
});

describe('gated face changes for restore and Clear data', () => {
  it('restore replaces the whole face set with thumbnails in the prompt rows', () => {
    const { rows, effective } = avatarChangeRows({ primary: sadFace, playful: face }, replaceAllAvatars({ primary: face, sad: sadFace }));
    expect(effective).toEqual({ primary: face, playful: null, sad: sadFace });
    const byPath = Object.fromEntries(rows.map((row) => [row.path, row]));
    expect(byPath['appearance.primary'].kind).toBe('changed');
    expect(byPath['appearance.primary'].beforeMedia?.hash).toBe(sadFace.hash);
    expect(byPath['appearance.primary'].afterMedia?.uri).toMatch(/^data:image\/jpeg;base64,/);
    expect(byPath['appearance.playful'].kind).toBe('removed');
    expect(byPath['appearance.sad'].kind).toBe('added');
  });

  it('Clear data removes every face and mood photo; nothing to remove → no rows', () => {
    expect(Object.keys(removeAllAvatars()).sort()).toEqual([...AVATAR_SLOTS].sort());
    const { rows, effective } = avatarChangeRows({ primary: face, concerned: sadFace }, removeAllAvatars());
    expect(rows.map((row) => row.kind)).toEqual(['removed', 'removed']);
    expect(effective).toEqual({ primary: null, concerned: null });
    expect(avatarChangeRows({}, removeAllAvatars()).rows).toEqual([]);
  });
});
