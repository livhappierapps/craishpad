import { Ionicons, Feather } from '@expo/vector-icons';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { FLAGS, type TabId } from '@/constants/edition';

/** Tabs come from the edition's flags, so an edition can drop a tab without editing this file. */
const show = (tab: TabId) => FLAGS.tabs.includes(tab);

function NativeTabLayout() {
  return (
    <NativeTabs>
      {show('index') ? (
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf={{ default: 'bubble.left', selected: 'bubble.left.fill' }} />
          <NativeTabs.Trigger.Label>Chat</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : null}
      {show('persona') ? (
        <NativeTabs.Trigger name="persona">
          <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} />
          <NativeTabs.Trigger.Label>Persona</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : null}
      {show('memories') ? (
        <NativeTabs.Trigger name="memories">
          <NativeTabs.Trigger.Icon sf={{ default: 'brain.head.profile', selected: 'brain.head.profile' }} />
          <NativeTabs.Trigger.Label>Memories</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : null}
      {show('link') ? (
        <NativeTabs.Trigger name="link">
          <NativeTabs.Trigger.Icon sf={{ default: 'antenna.radiowaves.left.and.right', selected: 'antenna.radiowaves.left.and.right' }} />
          <NativeTabs.Trigger.Label>Link</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : null}
      {show('backup') ? (
        <NativeTabs.Trigger name="backup">
          <NativeTabs.Trigger.Icon sf={{ default: 'lock.shield', selected: 'lock.shield.fill' }} />
          <NativeTabs.Trigger.Label>Vault</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : null}
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.purple,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.surfaceDeep,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'web' ? 84 : undefined,
        },
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 10 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          href: show('index') ? undefined : null,
          title: 'Chat',
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubble-ellipses-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="persona"
        options={{
          href: show('persona') ? undefined : null,
          title: 'Persona',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="memories"
        options={{
          href: show('memories') ? undefined : null,
          title: 'Memories',
          tabBarIcon: ({ color, size }) => <Feather name="archive" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="link"
        options={{
          href: show('link') ? undefined : null,
          title: 'Link',
          tabBarIcon: ({ color, size }) => <Ionicons name="link-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="backup"
        options={{
          href: show('backup') ? undefined : null,
          title: 'Vault',
          tabBarIcon: ({ color, size }) => <Ionicons name="lock-closed-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  return isLiquidGlassAvailable() ? <NativeTabLayout /> : <ClassicTabLayout />;
}
