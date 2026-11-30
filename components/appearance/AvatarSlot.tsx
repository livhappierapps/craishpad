import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { appearance, toneMotion } from '@/constants/appearance';
import { useColors } from '@/hooks/useColors';
import { avatarUri, type AvatarSet, type AvatarSlot as Slot } from '@/services/avatar/image';
import type { AvatarTone } from '@/services/captions/tone';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
}

/**
 * The companion's face. Tier 1 reactions only move the single image (tilt, shift, bounce, ring
 * glow); they never change facial features. Tier 2 uses a user-uploaded mood photo instead,
 * crossfaded, with no extra tilt. Reduce Motion: no animation; mood photos swap instantly.
 */
export function AvatarSlot({
  avatars, name, size, tone, active, reactions, reduceMotion, unread, onPress,
}: {
  avatars: AvatarSet;
  name: string;
  size: number;
  tone: AvatarTone;
  active: boolean;
  reactions: boolean;
  reduceMotion: boolean;
  unread?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  const effectiveTone: AvatarTone = reactions ? tone : 'neutral';
  const variant = effectiveTone !== 'neutral' ? avatars[effectiveTone as Slot] : undefined;
  const image = variant ?? avatars.primary;
  const motion = toneMotion[variant ? 'neutral' : effectiveTone];

  const rotate = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const glow = useSharedValue(0.5);
  const fade = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      // Static presentation only: no bounce or pulse; keep a calm tilt for concerned/sad.
      rotate.value = effectiveTone === 'concerned' && !variant ? -6 : 0;
      translateY.value = (effectiveTone === 'concerned' || effectiveTone === 'sad') && !variant ? 3 : 0;
      scale.value = 1;
      return;
    }
    rotate.value = withSpring(motion.rotate, { damping: 14 });
    scale.value = withSpring(motion.scale, { damping: 12 });
    translateY.value = motion.bounce
      ? withSequence(withTiming(motion.translateY - motion.bounce, { duration: 160 }), withSpring(motion.translateY))
      : withSpring(motion.translateY, { damping: 16 });
  }, [effectiveTone, motion, reduceMotion, rotate, scale, translateY, variant]);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(glow);
      glow.value = withTiming(motion.glow, { duration: reduceMotion ? 0 : 250 });
      return;
    }
    glow.value = withRepeat(
      withSequence(
        withTiming(Math.min(1, motion.glow + 0.35), { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(motion.glow, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(glow);
  }, [active, glow, motion.glow, reduceMotion]);

  const key = image?.hash ?? 'none';
  useEffect(() => {
    if (reduceMotion) {
      fade.value = 1;
      return;
    }
    fade.value = 0;
    fade.value = withTiming(1, { duration: 250 });
  }, [fade, key, reduceMotion]);

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { rotate: `${rotate.value}deg` }, { scale: scale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const imageStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  const inner = size - appearance.ringWidth * 2;
  const label = `${name.trim() || 'Companion'}’s face`;
  const fallback = initials(name);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={label}
      accessibilityHint={onPress ? 'Opens face settings' : undefined}
      style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glow, glowStyle, {
        borderRadius: (size + 8) / 2,
        shadowColor: appearance.ring[0],
        backgroundColor: appearance.glowPink,
      }]} />
      <Animated.View style={faceStyle}>
        <LinearGradient
          colors={appearance.ring}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: size, height: size, borderRadius: size / 2, padding: appearance.ringWidth }}
        >
          <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: 'hidden', backgroundColor: colors.surfaceDeep, alignItems: 'center', justifyContent: 'center' }}>
            {image ? (
              <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
                <Image source={{ uri: avatarUri(image) }} style={{ width: inner, height: inner }} accessibilityIgnoresInvertColors />
              </Animated.View>
            ) : fallback ? (
              <Text allowFontScaling={false} style={[styles.initials, { color: colors.turquoise, fontSize: inner * 0.36 }]}>{fallback}</Text>
            ) : (
              <Ionicons name="radio-outline" size={inner * 0.42} color={colors.turquoise} />
            )}
          </View>
        </LinearGradient>
      </Animated.View>
      {unread ? (
        <View style={[styles.unread, { backgroundColor: colors.gold, borderColor: colors.purple }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glow: { shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  initials: { fontFamily: 'Inter_700Bold' },
  unread: { position: 'absolute', top: 4, right: 4, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
