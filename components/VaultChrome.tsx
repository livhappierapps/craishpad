import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { vaultChrome as c, type VaultAccent } from '@/constants/vaultChrome';

/** True when the OS asks for reduced motion. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => mounted && setReduce(value));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** A slow, faint diagonal sheen. Static (no animation) when reduce-motion is on. */
function Sheen() {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(-1)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(5000),
        Animated.timing(x, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(x, { toValue: -1, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, x]);
  const translateX = x.interpolate({ inputRange: [-1, 1], outputRange: [-420, 420] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { rotate: '18deg' }] }]}>
      <LinearGradient colors={c.sheen} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.sheenBand} />
    </Animated.View>
  );
}

/** Beveled brushed-metal surface. */
export function ChromePanel({ children, style, sheen = false, testID }: { children: ReactNode; style?: ViewStyle; sheen?: boolean; testID?: string }) {
  return (
    <View style={[styles.bevelOuter, style]} testID={testID}>
      <LinearGradient colors={c.brushed} locations={c.brushedLocations} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panel}>
        {sheen ? <Sheen /> : null}
        {children}
      </LinearGradient>
    </View>
  );
}

/** Full-screen vault space: dark steel backdrop, safe area, scrollable content. */
export function VaultChromeScreen({ children, scroll = true, testID }: { children: ReactNode; scroll?: boolean; testID?: string }) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  ) : (
    <View style={[styles.scroll, styles.center]}>{children}</View>
  );
  return (
    <LinearGradient colors={c.backdrop} style={styles.screen} testID={testID}>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        {body}
      </SafeAreaView>
    </LinearGradient>
  );
}

export function ChromeHeading({ eyebrow, title, detail, icon = 'lock-closed' }: { eyebrow: string; title: string; detail?: string; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingRow}>
        <View style={styles.emblem}>
          <Ionicons name={icon} size={18} color={c.accents.purpleGold.partner} />
        </View>
        <Text style={[styles.eyebrow, { color: c.accents.purpleGold.partner }]}>{eyebrow}</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
    </View>
  );
}

export function ChromeText({ children, muted = false, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[styles.body, muted && { color: c.textMuted }, style]}>{children}</Text>;
}

export function ChromeNotice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  return (
    <View style={[styles.notice, tone === 'error' && { borderColor: c.error }]}>
      <Ionicons name={tone === 'error' ? 'alert-circle-outline' : 'shield-checkmark-outline'} size={16} color={tone === 'error' ? c.error : c.steel200} />
      <Text style={[styles.noticeText, tone === 'error' && { color: c.error }]}>{children}</Text>
    </View>
  );
}

export function ChromeButton({
  label,
  onPress,
  accent = 'steel',
  icon,
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  accent?: VaultAccent;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  testID?: string;
}) {
  // purpleGold: purple face, gold label/edge. pinkTurquoise: pink edge, turquoise label. steel: plain metal.
  const pair = accent === 'steel' ? null : c.accents[accent];
  const face = accent === 'purpleGold' ? pair!.base : 'transparent';
  const edge = accent === 'purpleGold' ? pair!.partner : accent === 'pinkTurquoise' ? pair!.base : c.steel400;
  const label_ = accent === 'purpleGold' ? pair!.partner : accent === 'pinkTurquoise' ? pair!.partner : c.steel100;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.buttonOuter, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      <LinearGradient
        colors={accent === 'purpleGold' ? [face, face] : c.brushed}
        locations={accent === 'purpleGold' ? undefined : c.brushedLocations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.button, { borderColor: edge }]}
      >
        {icon ? <Ionicons name={icon} size={17} color={label_} /> : null}
        <Text style={[styles.buttonText, { color: label_ }]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function ChromeInput(props: TextInputProps) {
  return <TextInput placeholderTextColor={c.steel400} {...props} style={[styles.input, props.style]} />;
}

/** Explains why a nearby vault button is disabled ("No button does nothing" rule). */
export function ChromeDisabledHint({ reason }: { reason: string | null | undefined }) {
  if (!reason) return null;
  return (
    <View style={styles.disabledHint} accessibilityLiveRegion="polite">
      <Ionicons name="information-circle-outline" size={14} color={c.textMuted} />
      <Text style={styles.disabledHintText}>{reason}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, gap: 14 },
  center: { flex: 1, justifyContent: 'center' },
  sheenBand: { position: 'absolute', top: -200, bottom: -200, width: 140, left: '40%' },
  // Bevel: light edge top-left, dark edge bottom-right.
  bevelOuter: {
    borderRadius: c.radius,
    borderWidth: 1,
    borderTopColor: c.bevelLight,
    borderLeftColor: c.bevelLight,
    borderBottomColor: c.bevelDark,
    borderRightColor: c.bevelDark,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  panel: { padding: 16, gap: 10, borderRadius: c.radius - 1, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden' },
  heading: { gap: 6, paddingVertical: 6 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emblem: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: c.steel800, borderWidth: 1, borderColor: c.accents.purpleGold.base,
  },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 2.4 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 26, color: c.text, letterSpacing: -0.4 },
  detail: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, color: c.textMuted },
  body: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, color: c.text },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderWidth: 1, borderColor: c.steel600, borderRadius: 12, padding: 12, backgroundColor: c.steel900 },
  noticeText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, color: c.steel200 },
  buttonOuter: { borderRadius: 12, overflow: 'hidden' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  input: {
    borderWidth: 1, borderColor: c.steel500, borderTopColor: c.bevelDark, borderRadius: 10, backgroundColor: c.steel950,
    color: c.text, paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 14,
  },
  disabledHint: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, paddingHorizontal: 3 },
  disabledHintText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, color: c.textMuted },
});
