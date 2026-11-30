/**
 * React Native adapters for the vault. These are the only places that touch
 * AsyncStorage/SecureStore write APIs and the native CSPRNG.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { RandomSource } from './aead';
import type { KeyValueStore, SecureKeyStore } from './types';

export const vaultSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export const asyncKV: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
  getAllKeys: () => AsyncStorage.getAllKeys(),
};

/** Device-only Keychain/Keystore items: excluded from iCloud/device backups and transfers. */
const DEVICE_ONLY: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const secureKV: SecureKeyStore = {
  getItem: (key) => SecureStore.getItemAsync(key, DEVICE_ONLY),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, DEVICE_ONLY),
  deleteItem: (key) => SecureStore.deleteItemAsync(key, DEVICE_ONLY),
};

export const nativeRandom: RandomSource = (length) => Crypto.getRandomBytes(length);
