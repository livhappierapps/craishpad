import { useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AvatarSlot } from '@/components/appearance/AvatarSlot';
import { DisabledHint, ErrorNotice, LocalNotice, NeonButton } from '@/components/CrashPadUI';
import { useReduceMotion } from '@/components/VaultChrome';
import { AVATAR_SLOT_LABELS, useCrashPad, type AppearancePrefs } from '@/data/CrashPadContext';
import { useColors } from '@/hooks/useColors';
import { AVATAR_SLOTS, avatarUri, type AvatarImage, type AvatarSlot as Slot } from '@/services/avatar/image';

const MOOD_SLOTS = AVATAR_SLOTS.filter((slot) => slot !== 'primary');

/**
 * Face + caption settings. Every face change (main or mood photos, including removal) is one
 * gated update with before/after thumbnails; mood photos are batched into a single review.
 */
export function AppearanceSettings() {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const { data, avatars, proposeAvatarChanges, appearancePrefs, saveAppearancePrefs, vaultState } = useCrashPad();
  const [draft, setDraft] = useState<Partial<Record<Slot, AvatarImage | null>>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const native = vaultState === 'unlocked';

  const unavailableReason = !native
    ? 'Face photos are unavailable here: they need the iOS or Android app and an unlocked vault.'
    : busy
      ? 'Please wait: the face changes are waiting for your review.'
      : null;

  const pick = async (slot: Slot) => {
    setMessage('');
    try {
      const { pickAvatarImage } = await import('@/services/avatar/picker');
      const image = await pickAvatarImage();
      if (image) setDraft((current) => ({ ...current, [slot]: image }));
      else setMessage('No photo was chosen. Nothing changed.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'That photo could not be used.');
    }
  };

  const review = async () => {
    if (!Object.keys(draft).length) {
      setMessage('There are no face changes to review.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const ok = await proposeAvatarChanges(draft);
      if (ok) setDraft({});
      else setMessage('The face changes were not applied. Your saved face photos are unchanged; your choices are kept here so you can review them again.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'The face changes could not be reviewed. Nothing was changed.');
    } finally {
      setBusy(false);
    }
  };

  const setPref = (key: keyof AppearancePrefs, value: boolean) => {
    setMessage('');
    void saveAppearancePrefs({ ...appearancePrefs, [key]: value })
      .then((ok) => {
        // A failed save already shows its error on the Persona screen.
        if (!ok) setMessage('That setting could not be saved. It is unchanged.');
      })
      .catch(() => setMessage('That setting could not be saved. It is unchanged.'));
  };

  const shown = (slot: Slot) => (slot in draft ? draft[slot] ?? undefined : avatars[slot]);
  const pendingCount = Object.keys(draft).length;

  return (
    <View style={[styles.card, { borderColor: colors.turquoise, backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.pink }]}>FACE & LIVE CAPTIONS</Text>
      <View style={styles.row}>
        <AvatarSlot
          avatars={{ ...avatars, primary: shown('primary') }}
          name={data.persona.name}
          size={88}
          tone="neutral"
          active={false}
          reactions={false}
          reduceMotion={reduceMotion}
        />
        <View style={{ flex: 1, gap: 8 }}>
          <NeonButton label={shown('primary') ? 'Change face photo' : 'Choose a face photo'} icon="image-outline" color="cyan" onPress={() => void pick('primary')} disabled={!native || busy} />
          <DisabledHint reason={unavailableReason} />
          {shown('primary') ? (
            <NeonButton label="Remove face photo" icon="trash-outline" color="pink" onPress={() => setDraft((c) => ({ ...c, primary: null }))} disabled={!native || busy} />
          ) : null}
        </View>
      </View>
      <LocalNotice>
        Your photo is cropped square, resized, stored only inside the encrypted vault, and never sent to the AI. Nothing is generated.
      </LocalNotice>

      <Text style={[styles.sub, { color: colors.turquoise }]}>MOOD PHOTOS · OPTIONAL</Text>
      <Text style={[styles.help, { color: colors.mutedForeground }]}>
        Reactions only tilt, shift or pulse your one photo; they cannot change its expression. Add your own mood photos if you want a different face for a tone.
      </Text>
      <View style={styles.moods}>
        {MOOD_SLOTS.map((slot) => {
          const image = shown(slot);
          return (
            <Pressable
              key={slot}
              accessibilityRole="button"
              accessibilityLabel={`${AVATAR_SLOT_LABELS[slot]}: ${image ? 'set, tap to replace' : 'not set, tap to choose'}`}
              onPress={() => void pick(slot)}
              onLongPress={() => {
                if (image) setDraft((c) => ({ ...c, [slot]: null }));
                else setMessage(`There is no ${AVATAR_SLOT_LABELS[slot]} photo to remove. Tap it to choose one.`);
              }}
              disabled={!native || busy}
              style={[styles.mood, { borderColor: slot in draft ? colors.gold : colors.border }]}
            >
              {image ? <Image source={{ uri: avatarUri(image) }} style={styles.moodImage} /> : <Text style={[styles.plus, { color: colors.turquoise }]}>+</Text>}
              <Text style={[styles.moodLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{slot}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.help, { color: colors.mutedForeground }]}>Long-press a mood photo to remove it.</Text>
      {pendingCount ? (
        <View style={{ gap: 8 }}>
          <NeonButton label={busy ? 'Waiting for your review…' : `Review ${pendingCount} face change${pendingCount > 1 ? 's' : ''}`} icon="checkmark-done-outline" color="gold" onPress={() => void review()} disabled={busy} />
          <NeonButton label="Discard these changes" icon="close-outline" color="pink" onPress={() => setDraft({})} disabled={busy} />
        </View>
      ) : null}
      {message ? <ErrorNotice>{message}</ErrorNotice> : null}
      {!native ? <ErrorNotice>Face photos need the iOS or Android app (they are stored in the encrypted vault).</ErrorNotice> : null}

      <Text style={[styles.sub, { color: colors.turquoise }]}>CAPTIONS & VOICE</Text>
      <Toggle label="Avatar reactions" detail="Move the face with the reply’s tone (on-device guess, conservative). Off keeps a still face." value={appearancePrefs.reactions} onChange={(v) => setPref('reactions', v)} />
      <Toggle label="Speak replies" detail="Reads replies aloud sentence by sentence. Captions always show, even when muted." value={appearancePrefs.speakReplies} onChange={(v) => setPref('speakReplies', v)} />
      <Toggle label="Also speak with a screen reader" detail="Off by default so VoiceOver/TalkBack and the app don’t talk over each other." value={appearancePrefs.speakWithScreenReader} onChange={(v) => setPref('speakWithScreenReader', v)} />
      <Toggle label="Show tone label" detail="Shows the guessed tone on the caption. Never read aloud." value={appearancePrefs.showToneLabel} onChange={(v) => setPref('showToneLabel', v)} />
    </View>
  );
}

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  const colors = useColors();
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.toggleLabel, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.help, { color: colors.mutedForeground }]}>{detail}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ false: colors.border, true: colors.purple }}
        thumbColor={value ? colors.gold : colors.mutedForeground}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sub: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.3, marginTop: 6 },
  help: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  moods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mood: { width: 64, minHeight: 80, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 4, gap: 4 },
  moodImage: { width: 52, height: 52, borderRadius: 26 },
  plus: { fontFamily: 'Inter_700Bold', fontSize: 24 },
  moodLabel: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  toggleLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
