/** Native glue: photo library → processed avatar. Temporary clear files are deleted at once. */
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AvatarImageError, processPickedImage, type AvatarImage, type ImageOps } from '@/services/avatar/image';

function deleteQuietly(uri: string | undefined | null) {
  if (!uri || !uri.startsWith('file:')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // best effort; the OS also clears the cache directory
  }
}

const nativeOps: ImageOps = {
  async render(uri, crop, size, quality) {
    const context = ImageManipulator.manipulate(uri).crop(crop).resize({ width: size, height: size });
    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    deleteQuietly(result.uri);
    if (!result.base64) throw new AvatarImageError('The image could not be converted to JPEG.');
    return result.base64;
  },
};

/** Returns null if the user cancels. */
export async function pickAvatarImage(): Promise<AvatarImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && permission.accessPrivileges !== 'limited') {
    throw new AvatarImageError('Photo access is off. Allow it in Settings to choose a face.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
    base64: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  try {
    return await processPickedImage(
      { uri: asset.uri, width: asset.width, height: asset.height, fileSize: asset.fileSize },
      nativeOps,
    );
  } finally {
    deleteQuietly(asset.uri);
  }
}
