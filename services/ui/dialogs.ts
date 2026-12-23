/**
 * Cross-platform notices and confirmations ("No button does nothing", owner rule 2026-12-23).
 *
 * react-native-web ships Alert.alert as an empty function, so on the web build every
 * Alert-based confirmation (delete, remove key, clear data) silently did nothing.
 * These helpers use the native Alert on iOS/Android and the browser's own
 * alert/confirm dialogs on web, so a tap always either acts or explains itself.
 */
import { Alert, Platform } from 'react-native';

type WebDialogs = {
  alert?: (message?: string) => void;
  confirm?: (message?: string) => boolean;
};

function webDialogs(): WebDialogs | null {
  if (Platform.OS !== 'web') return null;
  return typeof globalThis === 'undefined' ? null : (globalThis as unknown as WebDialogs);
}

/** Shows a short message the user must acknowledge. */
export function notify(title: string, message?: string): void {
  const web = webDialogs();
  if (web) {
    if (typeof web.alert === 'function') web.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/**
 * Asks the user to confirm. onConfirm runs only if the user explicitly confirms;
 * onCancel runs if the user cancels or dismisses. Never confirms by default.
 */
export function confirmAction(
  title: string,
  message: string,
  options: {
    confirmLabel: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  },
): void {
  const web = webDialogs();
  if (web) {
    const text = `${title}\n\n${message}`;
    // If the browser has no confirm dialog, treat it as cancelled (safe default).
    const ok = typeof web.confirm === 'function' ? web.confirm(text) : false;
    if (ok) options.onConfirm();
    else options.onCancel?.();
    return;
  }
  Alert.alert(
    title,
    message,
    [
      { text: options.cancelLabel ?? 'Cancel', style: 'cancel', onPress: options.onCancel },
      {
        text: options.confirmLabel,
        style: options.destructive ? 'destructive' : 'default',
        onPress: options.onConfirm,
      },
    ],
    { cancelable: true, onDismiss: options.onCancel },
  );
}
