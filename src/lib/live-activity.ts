import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import type { TripSummary } from './types';

/**
 * The reveal countdown Live Activity (live-activities/reveal-countdown.tsx).
 *
 * The server starts it with a push 30 minutes before a trip unlocks, using
 * this device's "push-to-start" token (iOS 17.2+), which the app registers
 * here. Signing out removes the token, so nothing shows up for that account.
 */

// Live Activities need native code that Expo Go doesn't have.
const supported = Platform.OS === 'ios' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type Widgets = typeof import('expo-widgets');
type Factory = typeof import('@/live-activities/reveal-countdown').default;

function load(): { widgets: Widgets; countdown: Factory } | null {
  if (!supported) return null;
  try {
    /* eslint-disable @typescript-eslint/no-require-imports -- loaded only where the native module exists */
    return {
      widgets: require('expo-widgets') as Widgets,
      countdown: (require('@/live-activities/reveal-countdown') as typeof import('@/live-activities/reveal-countdown')).default,
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    return null;
  }
}

let currentToken: string | null = null; // the latest token iOS gave this device
let savedToken: string | null = null; // the one the server has for the signed-in user

/**
 * Sends this device's push-to-start token to the server whenever iOS issues
 * one (at launch and when it changes). Returns a function that stops listening.
 */
export function registerLiveActivityToken(save: (token: string) => Promise<void>): () => void {
  const mod = load();
  if (!mod) return () => undefined;
  const send = (token: string) => {
    if (token === savedToken) return;
    savedToken = token;
    save(token).catch(() => {
      if (savedToken === token) savedToken = null; // retried at the next launch or sign-in
    });
  };
  // iOS only issues push-to-start tokens to apps registered with APNs. Local
  // notifications never register, so do it here (no permission prompt).
  void import('expo-notifications').then((n) => n.getDevicePushTokenAsync()).catch(() => undefined);
  // A token iOS gave earlier that never reached the server.
  if (currentToken) send(currentToken);
  const sub = mod.widgets.addPushToStartTokenListener(({ activityPushToStartToken: token }) => {
    if (!token) return;
    currentToken = token;
    send(token);
  });
  return () => sub.remove();
}

/** The token to remove from the server when signing out. */
export function takeLiveActivityToken() {
  const token = savedToken ?? currentToken;
  savedToken = null;
  return token;
}

/**
 * Once a countdown has reached zero (or its trip is gone), take it off the
 * Lock Screen the next time the app has the trip list.
 */
export function endFinishedCountdowns(trips: TripSummary[], now = Date.now()) {
  const mod = load();
  if (!mod) return;
  const soon = trips.some((t) => t.status !== 'revealed' && t.unlocksAt.getTime() > now && t.unlocksAt.getTime() - now <= 35 * 60 * 1000);
  if (soon) return;
  try {
    for (const activity of mod.countdown.getInstances()) activity.end('immediate').catch(() => undefined);
  } catch {
    // never break the trip list over this
  }
}

/** Signed out: no countdowns left on the Lock Screen. */
export function endAllCountdowns() {
  endFinishedCountdowns([]);
}
