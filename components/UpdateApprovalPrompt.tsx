import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { notify } from '@/services/ui/dialogs';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCrashPad, type AiPendingUpdate } from '@/data/CrashPadContext';
import { useColors } from '@/hooks/useColors';
import type { FieldChange, UpdateSource } from '@/services/updateGate/types';
import { ChromePanel } from '@/components/VaultChrome';
import { vaultChrome } from '@/constants/vaultChrome';

/** Vault flows (migration, restore/import) use the VaultChrome skin. */
export function isVaultFlow(update: { source: UpdateSource; target: string }) {
  return update.source === 'migration' || update.source === 'restore' || update.target === 'vault';
}

/*
 * Theme rule: neon pink is always paired with turquoise, purple always with gold.
 */

export const SOURCE_LABELS: Record<UpdateSource, string> = {
  user: 'You (edited in the app)',
  companion: 'Your companion',
  'memory-machine': 'Memory Machine',
  restore: 'Backup restore',
  migration: 'Data migration',
  'app-update': 'App update',
};

const KIND_LABELS: Record<FieldChange['kind'], string> = {
  added: 'ADDED',
  removed: 'REMOVED',
  changed: 'CHANGED',
};

function ChangeRow({ change, vault = false }: { change: FieldChange; vault?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.change, vault
      ? { borderColor: vaultChrome.steel600, backgroundColor: vaultChrome.steel900 }
      : { borderColor: colors.border, backgroundColor: colors.surfaceRaised }]} testID={`change-${change.path}`}>
      <View style={styles.changeHeader}>
        <Text style={[styles.changeLabel, { color: colors.foreground }]}>{change.label}</Text>
        <Text style={[styles.kind, { color: colors.gold, borderColor: colors.purple }]}>{KIND_LABELS[change.kind]}</Text>
      </View>
      {change.kind !== 'added' ? (
        <View style={[styles.side, { borderColor: colors.pink }]}>
          <Text style={[styles.sideLabel, { color: colors.pink }]}>BEFORE</Text>
          {change.beforeMedia ? (
            <Image source={{ uri: change.beforeMedia.uri }} style={[styles.thumb, { borderColor: colors.pink }]} accessibilityLabel="Current face" accessibilityRole="image" />
          ) : null}
          <Text selectable={!change.secret} style={[styles.sideText, { color: colors.turquoise }]}>{change.before || '(empty)'}</Text>
        </View>
      ) : null}
      {change.kind !== 'removed' ? (
        <View style={[styles.side, { borderColor: colors.turquoise }]}>
          <Text style={[styles.sideLabel, { color: colors.turquoise }]}>AFTER</Text>
          {change.afterMedia ? (
            <Image source={{ uri: change.afterMedia.uri }} style={[styles.thumb, { borderColor: colors.turquoise }]} accessibilityLabel="New face" accessibilityRole="image" />
          ) : null}
          <Text selectable={!change.secret} style={[styles.sideText, { color: colors.foreground }]}>{change.after || '(empty)'}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function UpdateApprovalPrompt({
  update,
  queueLength,
  onAccept,
  onReject,
  onDismiss,
  busy,
}: {
  update: AiPendingUpdate;
  queueLength: number;
  onAccept: () => void;
  onReject: () => void;
  onDismiss: () => void;
  busy: boolean;
}) {
  const colors = useColors();
  const vault = isVaultFlow(update);
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onDismiss} testID="update-approval-modal">
      <View style={[styles.backdrop, { backgroundColor: 'rgba(8,8,12,0.86)' }]}>
        <SafeAreaView style={styles.safe}>
          <Card vault={vault}>
            <View style={styles.top}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.eyebrow, { color: colors.gold }]}>
                  APPROVAL REQUIRED{queueLength > 1 ? ` · 1 OF ${queueLength}` : ''}
                </Text>
                <Text style={[styles.title, { color: colors.foreground }]}>{update.title}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss and reject this update"
                onPress={onDismiss}
                disabled={busy}
                hitSlop={12}
              >
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <View style={[styles.source, { borderColor: colors.pink }]}>
              <Text style={[styles.sourceLabel, { color: colors.pink }]}>SOURCE</Text>
              <Text style={[styles.sourceText, { color: colors.turquoise }]}>{SOURCE_LABELS[update.source]}</Text>
            </View>
            <Text style={[styles.detail, { color: colors.mutedForeground }]}>
              Nothing changes unless you tap Accept. Reject or closing this box discards the update.
            </Text>
            <ScrollView style={styles.list} contentContainerStyle={{ gap: 10 }}>
              {update.changes.map((change) => <ChangeRow key={change.path} change={change} vault={vault} />)}
            </ScrollView>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                testID="update-reject"
                onPress={onReject}
                disabled={busy}
                style={({ pressed }) => [styles.button, { borderColor: colors.pink, opacity: busy ? 0.45 : pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="close-circle-outline" size={17} color={colors.turquoise} />
                <Text style={[styles.buttonText, { color: colors.turquoise }]}>Reject</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                testID="update-accept"
                onPress={onAccept}
                disabled={busy}
                style={({ pressed }) => [
                  styles.button,
                  { borderColor: colors.gold, backgroundColor: colors.purple, opacity: busy ? 0.45 : pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={17} color={colors.gold} />
                <Text style={[styles.buttonText, { color: colors.gold }]}>{busy ? 'Applying…' : 'Accept'}</Text>
              </Pressable>
            </View>
          </Card>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Card({ vault, children }: { vault: boolean; children: React.ReactNode }) {
  const colors = useColors();
  if (vault) return <ChromePanel sheen style={{ maxHeight: '100%' }} testID="update-approval-vault-skin">{children}</ChromePanel>;
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.purple }]}>{children}</View>;
}

/** Mounted once at the app root. Shows the oldest pending update; nothing applies without Accept. */
export function UpdateApprovalHost() {
  const { pendingUpdates, acceptUpdate, rejectUpdate, gateNotice, clearGateNotice } = useCrashPad();
  const [busy, setBusy] = useState(false);
  const current = pendingUpdates[0];

  useEffect(() => {
    if (!gateNotice) return;
    notify('Update not applied', gateNotice);
    // Clear right away so the same notice can be shown again later; on web Alert never appears.
    clearGateNotice();
  }, [gateNotice, clearGateNotice]);

  if (!current) return null;
  return (
    <UpdateApprovalPrompt
      key={current.id}
      update={current}
      queueLength={pendingUpdates.length}
      busy={busy}
      onAccept={() => {
        setBusy(true);
        void acceptUpdate(current.id).finally(() => setBusy(false));
      }}
      onReject={() => rejectUpdate(current.id, 'rejected')}
      onDismiss={() => rejectUpdate(current.id, 'dismissed')}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  safe: { flex: 1, justifyContent: 'center', padding: 16 },
  card: { borderWidth: 1.5, borderRadius: 18, padding: 18, maxHeight: '100%', gap: 12 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 2.2, marginBottom: 6 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  sourceLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 1.8 },
  sourceText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  detail: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  list: { flexGrow: 0, maxHeight: 420 },
  change: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  changeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  changeLabel: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  kind: { fontFamily: 'Inter_600SemiBold', fontSize: 9, letterSpacing: 1.4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  side: { borderLeftWidth: 3, paddingLeft: 10, gap: 4 },
  thumb: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, marginVertical: 4 },
  sideLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 9, letterSpacing: 1.6 },
  sideText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 13 },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
