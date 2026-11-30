import fs from 'fs';
import path from 'path';
import {
  AvatarImageError,
  avatarFromJpegBase64,
  centerSquare,
  isAvatarImage,
  MAX_OUTPUT_BYTES,
  processPickedImage,
  type ImageOps,
} from '@/services/avatar/image';

const jpeg = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[size - 2] = 0xff; bytes[size - 1] = 0xd9;
  return Buffer.from(bytes).toString('base64');
};

describe('avatar images', () => {
  it('crops a centered square', () => {
    expect(centerSquare(4032, 3024)).toEqual({ originX: 504, originY: 0, width: 3024, height: 3024 });
    expect(centerSquare(100, 300)).toEqual({ originX: 0, originY: 100, width: 100, height: 100 });
  });

  it('hashes JPEG bytes and validates the shape', () => {
    const image = avatarFromJpegBase64(jpeg(1000));
    expect(image.mime).toBe('image/jpeg');
    expect(image.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(isAvatarImage(image)).toBe(true);
    expect(() => avatarFromJpegBase64(Buffer.from('not a jpeg').toString('base64'))).toThrow(AvatarImageError);
  });

  it('re-encodes at lower quality until it fits, and always outputs JPEG (HEIC in → JPEG out)', async () => {
    const qualities: number[] = [];
    const ops: ImageOps = {
      render: async (_uri, crop, size, quality) => {
        qualities.push(quality);
        expect(crop.width).toBe(crop.height);
        expect(size).toBeLessThanOrEqual(512);
        return jpeg(quality > 0.7 ? MAX_OUTPUT_BYTES + 10 : 50_000);
      },
    };
    const image = await processPickedImage({ uri: 'file:///photo.heic', width: 4032, height: 3024, fileSize: 2_000_000 }, ops);
    expect(qualities).toEqual([0.8, 0.65]);
    expect(image.bytes).toBe(50_000);
    expect(image.width).toBe(512);
  });

  it('rejects oversized sources before processing', async () => {
    const ops: ImageOps = { render: jest.fn() };
    await expect(processPickedImage({ uri: 'file:///big.jpg', width: 9000, height: 9000, fileSize: 9 * 1024 * 1024 }, ops)).rejects.toThrow(/8 MB/);
    expect(ops.render).not.toHaveBeenCalled();
  });

  it('ships no face images in the repo and never sends faces to the model', () => {
    const root = path.resolve(__dirname, '..');
    const assets = fs.readdirSync(path.join(root, 'assets'));
    expect(assets).toEqual(['craishpad-native-icon.png']);
    for (const file of ['services/chatCompletion.ts', 'services/chatStream.ts']) {
      expect(fs.readFileSync(path.join(root, file), 'utf8')).not.toMatch(/avatar/i);
    }
  });
});
