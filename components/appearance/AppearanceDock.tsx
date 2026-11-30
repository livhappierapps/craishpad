import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { AvatarSlot } from '@/components/appearance/AvatarSlot';
import { CaptionBubble } from '@/components/appearance/CaptionBubble';
import { useReduceMotion } from '@/components/VaultChrome';
import { appearance } from '@/constants/appearance';
import { useColors } from '@/hooks/useColors';
import type { AvatarSet } from '@/services/avatar/image';
import type { CaptionSession } from '@/services/captions/machine';
import type { AvatarTone } from '@/services/captions/tone';

/**
 * Face on one side, live caption on the other, just above the composer. Collapses when idle.
 * Stacks on narrow screens or very large text; mirrors automatically in RTL layouts.
 */
export function AppearanceDock({
  avatars, name, session, text, tone, reactions, showTone, speakingSentence, onDismiss, onStop,
}: {
  avatars: AvatarSet;
  name: string;
  session: CaptionSession;
  text: string;
  tone: AvatarTone;
  reactions: boolean;
  showTone: boolean;
  speakingSentence: string | null;
  onDismiss: () => void;
  onStop: () => void;
}) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const { width, height, fontScale } = useWindowDimensions();
  if (session.state === 'idle') return null;
  const landscape = width > height;
  const stacked = width < 320 || fontScale >= 1.3;
  const size = landscape ? appearance.avatarLandscape : fontScale > 1.2 || width < 360 ? appearance.avatarCompact : appearance.avatarSize;
  const maxHeight = Math.max(landscape ? 88 : 140, height * (landscape ? 0.3 : 0.4));
  const active = session.state === 'streaming' || session.state === 'speaking';

  return (
    <View style={[styles.dock, { borderColor: colors.border, backgroundColor: colors.surfaceDeep, flexDirection: stacked ? 'column' : 'row', opacity: session.state === 'done' ? 0.4 : 1 }]}>
      <AvatarSlot
        avatars={avatars}
        name={name}
        size={stacked ? appearance.avatarLandscape : size}
        tone={tone}
        active={active}
        reactions={reactions}
        reduceMotion={reduceMotion}
        unread={session.state === 'pending'}
        onPress={() => router.navigate('/persona')}
      />
      <View style={stacked ? styles.stackedBubble : styles.bubbleWrap}>
        <CaptionBubble
          text={text}
          state={session.state}
          tone={tone}
          showTone={showTone}
          speakingSentence={speakingSentence}
          error={session.error}
          interrupted={session.interrupted}
          reduceMotion={reduceMotion}
          maxHeight={maxHeight}
          onDismiss={onDismiss}
          onStop={onStop}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { marginHorizontal: 12, marginBottom: 8, padding: 8, borderWidth: 1, borderRadius: 18, gap: 12, alignItems: 'flex-start' },
  bubbleWrap: { flex: 1 },
  stackedBubble: { alignSelf: 'stretch' },
});
