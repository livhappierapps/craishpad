import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import {
  ChromeButton,
  ChromeDisabledHint,
  ChromeHeading,
  ChromeInput,
  ChromeNotice,
  ChromePanel,
  ChromeText,
} from '@/components/VaultChrome';
import { vaultChrome as c } from '@/constants/vaultChrome';
import { confirmAction } from '@/services/ui/dialogs';
import { useCrashPad } from '@/data/CrashPadContext';
import { isEncryptedBackupText, passphraseProblem } from '@/services/vault/backupCrypto';
import { pickBackupFile, shareEncryptedBackup } from '@/services/vault/backupFile';
import { MIN_PASSCODE_LENGTH } from '@/services/vault/keys';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export default function VaultScreen() {
  const {
    data,
    error,
    vaultError,
    unlockMode,
    lockNow,
    enablePasscode,
    disablePasscode,
    migrationPending,
    retryMigration,
    exportEncryptedBackup,
    importEncryptedBackup,
    importLegacyBackupText,
    saveConversationVault,
    clearData,
  } = useCrashPad();
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [exportPass, setExportPass] = useState('');
  const [exportPass2, setExportPass2] = useState('');
  const [importText, setImportText] = useState('');
  const [importPass, setImportPass] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [newPasscode2, setNewPasscode2] = useState('');
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [vaultDraft, setVaultDraft] = useState(data.conversationVault);

  useEffect(() => setVaultDraft(data.conversationVault), [data.conversationVault]);

  const say = (message: string, isProblem = false) => {
    setStatus(isProblem ? '' : message);
    setProblem(isProblem ? message : '');
  };

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (cause) {
      // Never let a vault button fail silently.
      say(cause instanceof Error && cause.message ? cause.message : 'That action could not be completed. Nothing was changed.', true);
    } finally {
      setBusy(false);
    }
  };

  const exportBackup = () => run(async () => {
    const issue = passphraseProblem(exportPass);
    if (issue) return say(issue, true);
    if (exportPass !== exportPass2) return say('The two passphrases do not match.', true);
    try {
      const encrypted = await exportEncryptedBackup(exportPass);
      await shareEncryptedBackup(encrypted);
      setExportPass('');
      setExportPass2('');
      say('ENCRYPTED BACKUP CREATED. KEEP THE PASSPHRASE SAFE: IT CANNOT BE RECOVERED.');
    } catch (cause) {
      say(cause instanceof Error ? cause.message : 'The encrypted backup could not be created.', true);
    }
  });

  const chooseFile = () => run(async () => {
    try {
      const text = await pickBackupFile();
      if (text === null) {
        say('NO FILE WAS CHOSEN. NOTHING WAS LOADED OR CHANGED.');
      } else if (!text.trim()) {
        say('That file is empty, so there is nothing to restore.', true);
      } else {
        setImportText(text);
        say(isEncryptedBackupText(text) ? 'ENCRYPTED BACKUP LOADED. ENTER ITS PASSPHRASE.' : 'OLDER UNENCRYPTED BACKUP LOADED.');
      }
    } catch {
      say('That file could not be read.', true);
    }
  });

  const encryptedImport = isEncryptedBackupText(importText);

  const restore = () => run(async () => {
    const ok = encryptedImport
      ? await importEncryptedBackup(importText, importPass)
      : await importLegacyBackupText(importText);
    if (ok) {
      setImportText('');
      setImportPass('');
      say('BACKUP RESTORED INTO THE VAULT.');
    } else if (error || vaultError) {
      // The specific reason is shown in the red notice above.
      say('Nothing was restored. See the error above.', true);
    } else {
      say('Nothing was restored: the restore was not accepted, so your vault is unchanged.', true);
    }
  });

  const setPasscode = () => run(async () => {
    if (newPasscode.length < MIN_PASSCODE_LENGTH) return say(`Use at least ${MIN_PASSCODE_LENGTH} characters.`, true);
    if (newPasscode !== newPasscode2) return say('The two passcodes do not match.', true);
    if (await enablePasscode(newPasscode)) {
      setNewPasscode('');
      setNewPasscode2('');
      say('VAULT PASSCODE ON. IF YOU FORGET IT, ONLY AN ENCRYPTED BACKUP CAN RESTORE YOUR DATA.');
    } else {
      say('The vault passcode was not turned on. See the error above.', true);
    }
  });

  const removePasscode = () => run(async () => {
    if (await disablePasscode(currentPasscode)) {
      setCurrentPasscode('');
      say('VAULT PASSCODE OFF. THE VAULT NOW UNLOCKS WITH THE DEVICE LOCK.');
    } else {
      say('The vault passcode was not turned off. See the error above.', true);
    }
  });

  const confirmClear = () =>
    confirmAction(
      'Clear this device’s saved data?',
      'This also removes the face and mood photos. You will see exactly what is removed and must Accept it. Make an encrypted backup first if you may want this data later.',
      {
        confirmLabel: 'Review clearing',
        cancelLabel: 'Keep data',
        destructive: true,
        onConfirm: () => void run(async () => {
          if (await clearData()) say('LOCAL DATA CLEARED');
          else say('NOTHING WAS CLEARED. YOUR SAVED DATA IS UNCHANGED.', true);
        }),
      },
    );

  const busyReason = busy ? 'Please wait: another vault action is still finishing.' : null;
  const exportBlockedReason = busyReason
    ?? (migrationPending ? 'Move your older data into the vault first (see “Move into the vault” above).' : null)
    ?? (!exportPass ? 'Enter a backup passphrase above to enable this button.' : null);
  const restoreBlockedReason = busyReason
    ?? (!importText.trim() ? 'Choose a backup file or paste backup text above to enable this button.' : null)
    ?? (encryptedImport && !importPass ? 'Enter the passphrase for this encrypted backup to enable this button.' : null);
  const removePasscodeBlockedReason = busyReason ?? (!currentPasscode ? 'Enter your current vault passcode to enable this button.' : null);
  const setPasscodeBlockedReason = busyReason ?? (!newPasscode ? 'Enter a new vault passcode to enable this button.' : null);

  return (
    <LinearGradient colors={c.backdrop} style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <KeyboardAwareScrollViewCompat contentContainerStyle={styles.content} bottomOffset={22} keyboardShouldPersistTaps="handled">
          <ChromeHeading
            eyebrow="VAULT // ENCRYPTED ON THIS DEVICE"
            title="Your vault."
            detail="Persona, memories, messages, notes and settings are encrypted with a key that lives in this phone’s secure hardware and never leaves it."
          />
          {error ? <ChromeNotice tone="error">{error}</ChromeNotice> : null}
          {vaultError ? <ChromeNotice tone="error">{vaultError}</ChromeNotice> : null}
          {problem ? <ChromeNotice tone="error">{problem}</ChromeNotice> : null}
          {status ? <Text style={styles.status}>{status}</Text> : null}

          {migrationPending ? (
            <ChromePanel sheen testID="vault-migration">
              <SectionTitle>MOVE INTO THE VAULT</SectionTitle>
              <ChromeText>
                This device has data from an earlier build that is not encrypted. It is shown read-only until you move it into the vault. You will see what moves and must Accept; the unencrypted copy is deleted only after the encrypted copy is verified.
              </ChromeText>
              <ChromeButton label="Review the move" icon="shield-checkmark-outline" accent="purpleGold" disabled={busy} onPress={() => void run(async () => { await retryMigration(); })} />
              <ChromeDisabledHint reason={busyReason} />
            </ChromePanel>
          ) : null}

          <ChromePanel sheen>
            <SectionTitle>LOCK</SectionTitle>
            <ChromeText muted>
              Unlocks with {unlockMode === 'passcode' ? 'your vault passcode' : 'the device lock (Face ID, fingerprint or device passcode)'}. Locks automatically after 2 minutes in the background.
            </ChromeText>
            <ChromeButton label="Lock now" icon="lock-closed-outline" onPress={lockNow} testID="vault-lock-now" />
          </ChromePanel>

          <ChromePanel>
            <SectionTitle>ENCRYPTED BACKUP</SectionTitle>
            <ChromeText muted>
              Creates a .cpbackup file encrypted with a passphrase you choose (at least 12 characters). Without the passphrase nobody, including you, can open it. Face and mood photos are included (encrypted); API keys are never included.
            </ChromeText>
            <ChromeInput value={exportPass} onChangeText={setExportPass} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Backup passphrase" accessibilityLabel="Backup passphrase" />
            <ChromeInput value={exportPass2} onChangeText={setExportPass2} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Repeat passphrase" accessibilityLabel="Repeat backup passphrase" />
            <ChromeButton label="Create encrypted backup…" icon="share-outline" accent="purpleGold" disabled={busy || migrationPending || !exportPass} onPress={() => void exportBackup()} testID="vault-export" />
            <ChromeDisabledHint reason={exportBlockedReason} />
          </ChromePanel>

          <ChromePanel>
            <SectionTitle>RESTORE</SectionTitle>
            <ChromeText muted>
              Choose a .cpbackup file (or an older unencrypted backup from an earlier build). Restoring shows exactly what changes and needs your Accept.
            </ChromeText>
            <ChromeButton label="Choose backup file…" icon="folder-open-outline" accent="pinkTurquoise" disabled={busy} onPress={() => void chooseFile()} testID="vault-import-file" />
            <ChromeDisabledHint reason={busyReason} />
            <ChromeInput
              value={importText}
              onChangeText={(text) => { setImportText(text); say(''); }}
              placeholder="…or paste backup text"
              multiline
              textAlignVertical="top"
              style={styles.paste}
              accessibilityLabel="Paste backup text"
            />
            {importText && encryptedImport ? (
              <ChromeInput value={importPass} onChangeText={setImportPass} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Backup passphrase" accessibilityLabel="Passphrase for this backup" />
            ) : null}
            {importText && !encryptedImport ? (
              <ChromeNotice>This looks like an older unencrypted backup. After restoring, delete the original file or note wherever it is stored.</ChromeNotice>
            ) : null}
            <ChromeButton
              label="Review restore"
              icon="refresh-outline"
              accent="purpleGold"
              disabled={busy || !importText.trim() || (encryptedImport && !importPass)}
              onPress={() => void restore()}
            />
            <ChromeDisabledHint reason={restoreBlockedReason} />
          </ChromePanel>

          <ChromePanel>
            <SectionTitle>VAULT PASSCODE (OPTIONAL)</SectionTitle>
            {unlockMode === 'passcode' ? (
              <>
                <ChromeText muted>The vault needs your passcode to open. Enter it to switch back to the device lock.</ChromeText>
                <ChromeInput value={currentPasscode} onChangeText={setCurrentPasscode} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Current passcode" accessibilityLabel="Current vault passcode" />
                <ChromeButton label="Turn off vault passcode" icon="key-outline" accent="pinkTurquoise" disabled={busy || !currentPasscode} onPress={() => void removePasscode()} />
                <ChromeDisabledHint reason={removePasscodeBlockedReason} />
              </>
            ) : (
              <>
                <ChromeText muted>
                  Adds a passcode on top of the device lock. The key is then stored only in passcode-wrapped form. A forgotten passcode cannot be reset; only an encrypted backup can restore your data.
                </ChromeText>
                <ChromeInput value={newPasscode} onChangeText={setNewPasscode} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder={`New passcode (${MIN_PASSCODE_LENGTH}+ characters)`} accessibilityLabel="New vault passcode" />
                <ChromeInput value={newPasscode2} onChangeText={setNewPasscode2} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Repeat passcode" accessibilityLabel="Repeat vault passcode" />
                <ChromeButton label="Turn on vault passcode" icon="key-outline" accent="purpleGold" disabled={busy || !newPasscode} onPress={() => void setPasscode()} />
                <ChromeDisabledHint reason={setPasscodeBlockedReason} />
              </>
            )}
          </ChromePanel>

          <ChromePanel>
            <SectionTitle>CONVERSATION NOTES</SectionTitle>
            <ChromeText muted>Background notes included with each model request (up to 6,000 characters). Saving shows the change for your Accept.</ChromeText>
            <ChromeInput
              value={vaultDraft}
              onChangeText={(text) => { setVaultDraft(text); say(''); }}
              placeholder="Paste conversation notes…"
              multiline
              textAlignVertical="top"
              maxLength={50000}
              style={styles.notes}
              testID="input-conversation-vault"
            />
            <Text style={styles.counter}>{vaultDraft.length.toLocaleString()} characters</Text>
            <ChromeButton label="Save notes" icon="save-outline" accent="pinkTurquoise" disabled={busy} onPress={() => void run(async () => {
              if (await saveConversationVault(vaultDraft)) say('CONVERSATION NOTES SAVED');
              else if (vaultDraft === data.conversationVault) say('NOTHING TO SAVE: THE NOTES ARE UNCHANGED.');
              else say('CONVERSATION NOTES NOT SAVED. THEY ARE UNCHANGED.', true);
            })} />
            <ChromeDisabledHint reason={busyReason} />
          </ChromePanel>

          <ChromePanel>
            <SectionTitle>CLEAR LOCAL DATA</SectionTitle>
            <ChromeText muted>
              {data.messages.length} saved messages · {data.memories.length} memories · {data.persona.name || 'Companion'}’s persona
            </ChromeText>
            <ChromeButton label="Clear saved data" icon="trash-outline" accent="pinkTurquoise" onPress={confirmClear} />
          </ChromePanel>
        </KeyboardAwareScrollViewCompat>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 2, color: c.steel100 },
  status: { fontFamily: 'Menlo', fontSize: 9, letterSpacing: 0.8, textAlign: 'center', color: c.accents.pinkTurquoise.partner },
  paste: { minHeight: 80, maxHeight: 160, fontFamily: 'Menlo', fontSize: 10 },
  notes: { minHeight: 140, maxHeight: 220 },
  counter: { fontFamily: 'Menlo', fontSize: 9, textAlign: 'right', color: c.textMuted },
});
