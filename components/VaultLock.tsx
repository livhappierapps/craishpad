import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  ChromeButton,
  ChromeDisabledHint,
  ChromeHeading,
  ChromeInput,
  ChromeNotice,
  ChromePanel,
  ChromeText,
  VaultChromeScreen,
} from '@/components/VaultChrome';
import { vaultChrome as c } from '@/constants/vaultChrome';
import { useCrashPad } from '@/data/CrashPadContext';

/** Renders the app only when the vault is unlocked; otherwise the chrome unlock screen. */
export function VaultBoundary({ children }: { children: ReactNode }) {
  const { vaultState } = useCrashPad();
  if (vaultState === 'unlocked') return <>{children}</>;
  return <VaultLockScreen />;
}

function VaultLockScreen() {
  const { vaultState, unlockMode, unlockWithDevice, unlockWithPasscode, retryVault, vaultError, vaultNotice } = useCrashPad();
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const autoTried = useRef(false);

  useEffect(() => {
    if (vaultState === 'locked' && unlockMode === 'device' && !autoTried.current) {
      autoTried.current = true;
      void unlockWithDevice();
    }
  }, [vaultState, unlockMode, unlockWithDevice]);

  if (vaultState === 'unavailable') {
    return (
      <VaultChromeScreen scroll={false} testID="vault-unavailable">
        <ChromePanel sheen>
          <ChromeHeading eyebrow="VAULT // UNAVAILABLE" title="Vault requires the iOS or Android app." detail="Your companion data is only ever stored encrypted with a key kept in the phone's secure hardware. Web browsers have no equivalent, so CrAIshPad does not store anything here." />
        </ChromePanel>
      </VaultChromeScreen>
    );
  }

  return (
    <VaultChromeScreen scroll={false} testID="vault-lock">
      <ChromePanel sheen>
        <ChromeHeading
          eyebrow="VAULT // LOCKED"
          title={vaultState === 'starting' ? 'Opening the vault…' : 'Your vault is locked.'}
          detail="Persona, memories, messages and settings are encrypted on this device. Unlock to continue."
        />
        {vaultError ? <ChromeNotice tone="error">{vaultError}</ChromeNotice> : null}
        {vaultNotice ? <ChromeNotice>{vaultNotice}</ChromeNotice> : null}
        {vaultState === 'locked' && unlockMode === 'device' ? (
          <ChromeButton
            label="Unlock with Face ID / passcode"
            icon="finger-print"
            accent="purpleGold"
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void unlockWithDevice().finally(() => setBusy(false));
            }}
            testID="vault-unlock-device"
          />
        ) : null}
        {vaultState === 'locked' && unlockMode === 'passcode' ? (
          <>
            <ChromeText muted>Enter your vault passcode.</ChromeText>
            <ChromeInput
              value={passcode}
              onChangeText={setPasscode}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Vault passcode"
              accessibilityLabel="Vault passcode"
              testID="vault-passcode"
            />
            <ChromeButton
              label={busy ? 'Unlocking…' : 'Unlock'}
              icon="key-outline"
              accent="purpleGold"
              disabled={busy || !passcode}
              onPress={() => {
                setBusy(true);
                void unlockWithPasscode(passcode).then((ok) => ok && setPasscode('')).finally(() => setBusy(false));
              }}
            />
            <ChromeDisabledHint reason={!busy && !passcode ? 'Enter your vault passcode to enable Unlock.' : null} />
          </>
        ) : null}
        {vaultState === 'error' ? (
          <ChromeButton
            label={busy ? 'Trying again…' : 'Try again'}
            icon="refresh-outline"
            accent="purpleGold"
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void retryVault().finally(() => setBusy(false));
            }}
            testID="vault-retry"
          />
        ) : null}
      </ChromePanel>
    </VaultChromeScreen>
  );
}

/** Hides app content in the app switcher / when the app is not active. */
export function PrivacyOverlay() {
  const [state, setState] = useState(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener('change', setState);
    return () => sub.remove();
  }, []);
  if (state === 'active') return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="privacy-overlay">
      <LinearGradient colors={c.backdrop} style={[StyleSheet.absoluteFill, styles.center]}>
        <Ionicons name="lock-closed" size={36} color={c.accents.purpleGold.partner} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
