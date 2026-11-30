/** Writes an already-encrypted backup to a temp file, shares it, then deletes the temp file. */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BACKUP_EXTENSION, isEncryptedBackupText } from './backupCrypto';

export async function shareEncryptedBackup(ciphertextJson: string): Promise<void> {
  if (!isEncryptedBackupText(ciphertextJson)) throw new Error('Refusing to share an unencrypted backup.');
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `craishpad-${stamp}.${BACKUP_EXTENSION}`);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(ciphertextJson);
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
    await Sharing.shareAsync(file.uri, { dialogTitle: 'Save encrypted CrAIshPad backup', mimeType: 'application/octet-stream', UTI: 'public.data' });
  } finally {
    if (file.exists) file.delete();
  }
}

/** Lets the user pick a backup file and returns its text (encrypted envelope or older JSON). */
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false, type: '*/*' });
  if (result.canceled || !result.assets?.[0]) return null;
  const file = new File(result.assets[0].uri);
  try {
    return await file.text();
  } finally {
    if (file.exists) file.delete();
  }
}
