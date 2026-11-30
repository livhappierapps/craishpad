import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, cancelAnimation } from 'react-native-reanimated';
import { appearance } from '@/constants/appearance';
import { useColors } from '@/hooks/useColors';
import type { CaptionState } from '@/services/captions/machine';
import type { AvatarTone } from '@/services/captions/tone';

const STATE_CHIP: Record<CaptionState, string> = {
  idle: '',
  streaming: 'LIVE',
  speaking: 'SPEAKING',
  pending: 'UNREAD',
  done: '',
};

function Caret({ reduceMotion }: { reduceMotion: boolean }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(withSequence(withTiming(0.15, { duration: 450 }), withTiming(1, { duration: 450 })), -1);
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.Text style={[{ color: appearance.caret }, style]}>▍</Animated.Text>;
}

/**
 * Scrolling live caption. Follows the newest line only while the reader is at the bottom;
 * if they scroll up, it freezes and offers "Jump to latest". Screen readers get whole
 * sentences via announcements (not this text per token), so nothing is read twice.
 */
export function CaptionBubble({
  text, state, tone, showTone, speakingSentence, error, interrupted, reduceMotion, maxHeight, onDismiss, onStop,
}: {
  text: string;
  state: CaptionState;
  tone: AvatarTone;
  showTone: boolean;
  speakingSentence: string | null;
  error: string | null;
  interrupted: boolean;
  reduceMotion: boolean;
  maxHeight: number;
  onDismiss: () => void;
  onStop: () => void;
}) {
  const colors = useColors();
  const scrollRef = useRef<ScrollView>(null);
  const [pinned, setPinned] = useState(true);
  const live = state === 'streaming' || state === 'speaking';

  useEffect(() => {
    if (state === 'streaming' && !text) setPinned(true);
  }, [state, text]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    setPinned(contentOffset.y + layoutMeasurement.height >= contentSize.height - 12);
  };

  const highlightAt = speakingSentence ? text.lastIndexOf(speakingSentence) : -1;
  const label = state === 'speaking' ? 'SPEAKING' : 'LIVE CAPTION';

  return (
    <View
      style={[styles.bubble, { backgroundColor: appearance.bubbleBackground, borderColor: appearance.bubbleBorder, maxHeight }]}
      accessibilityLiveRegion="none"
    >
      <View style={styles.header}>
        <Text style={[styles.label, { color: appearance.bubbleLabel }]} accessibilityRole="header">{label}</Text>
        <View style={styles.chips}>
          {showTone && tone !== 'neutral' ? (
            <Text style={[styles.chip, { color: colors.turquoise, borderColor: colors.pink }]} importantForAccessibility="no" accessibilityElementsHidden>
              {tone.toUpperCase()}
            </Text>
          ) : null}
          {STATE_CHIP[state] ? (
            <Text style={[styles.chip, { color: colors.gold, borderColor: colors.purple }]}>{STATE_CHIP[state]}</Text>
          ) : null}
        </View>
      </View>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onContentSizeChange={() => pinned && scrollRef.current?.scrollToEnd({ animated: !reduceMotion })}
        accessible
        accessibilityLabel={state === 'pending' ? `Unread reply: ${text}` : undefined}
      >
        <Text style={[styles.text, { color: colors.foreground }]}>
          {highlightAt >= 0 && speakingSentence ? (
            <>
              {text.slice(0, highlightAt)}
              <Text style={{ color: colors.turquoise }}>{speakingSentence}</Text>
              {text.slice(highlightAt + speakingSentence.length)}
            </>
          ) : text}
          {state === 'streaming' ? <Caret reduceMotion={reduceMotion} /> : null}
        </Text>
        {interrupted ? <Text style={[styles.note, { color: colors.mutedForeground }]}>Stopped. The text so far is kept.</Text> : null}
        {error ? <Text style={[styles.note, { color: colors.error }]}>{error}</Text> : null}
      </ScrollView>
      <View style={styles.actions}>
        {!pinned ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jump to latest caption"
            onPress={() => { setPinned(true); scrollRef.current?.scrollToEnd({ animated: !reduceMotion }); }}
            style={[styles.action, { borderColor: colors.purple }]}
          >
            <Text style={[styles.actionText, { color: colors.gold }]}>Jump to latest</Text>
          </Pressable>
        ) : null}
        {live ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Stop the reply" onPress={onStop} style={[styles.action, { borderColor: colors.pink }]}>
            <Text style={[styles.actionText, { color: colors.turquoise }]}>Stop</Text>
          </Pressable>
        ) : null}
        {state === 'pending' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Mark caption as read" onPress={onDismiss} style={[styles.action, { borderColor: colors.purple }]}>
            <Text style={[styles.actionText, { color: colors.gold }]}>Done reading</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { flex: 1, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 6, gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  label: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.3 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  scroll: { flexGrow: 0 },
  text: { fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 24 },
  note: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  action: { minHeight: 44, minWidth: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
