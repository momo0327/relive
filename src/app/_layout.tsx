import { Anton_400Regular } from '@expo-google-fonts/anton';
import { Poppins_500Medium } from '@expo-google-fonts/poppins';
import { ProtestStrike_400Regular, useFonts } from '@expo-google-fonts/protest-strike';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { applyStoredAppearance } from '@/lib/appearance';
import { tripIdFromResponse } from '@/lib/notifications';
import { SessionProvider, useSession } from '@/lib/session';
import { UploadQueueProvider } from '@/lib/uploads';
import { preloadEventCards } from '@/ui/event-wall';
import { useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();
applyStoredAppearance();

export default function RootLayout() {
  return (
    <SessionProvider>
      <UploadQueueProvider>
        <AppStack />
      </UploadQueueProvider>
    </SessionProvider>
  );
}

/** Tapping a reminder or reveal notification opens that trip. */
function useNotificationNavigation(enabled: boolean) {
  const router = useRouter();
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const tripId = tripIdFromResponse(last);
    if (!enabled || !tripId) return;
    router.push(`/trips/${tripId}`);
    Notifications.clearLastNotificationResponse();
  }, [enabled, last, router]);
}

function AppStack() {
  const { ready, signedIn, onboarded } = useSession();
  useNotificationNavigation(ready && signedIn && onboarded);
  const c = useTheme();
  // Trip cards use Protest Strike (title) and Poppins Medium (date), the empty-screen
  // sample cards use Anton; all SIL OFL;
  // a load failure falls back to the system font.
  const [fontsLoaded, fontError] = useFonts({ ProtestStrike_400Regular, Poppins_500Medium, Anton_400Regular });
  const fontsReady = fontsLoaded || !!fontError;
  // Sample event covers (sign-in and empty home screen) decode behind the
  // splash, so those cards never pop in. Capped so a slow decode can't hold it.
  const [cardsReady, setCardsReady] = useState(false);
  useEffect(() => {
    const cap = setTimeout(() => setCardsReady(true), 1500);
    preloadEventCards().finally(() => {
      clearTimeout(cap);
      setCardsReady(true);
    });
    return () => clearTimeout(cap);
  }, []);

  useEffect(() => {
    if (ready && fontsReady && cardsReady) SplashScreen.hideAsync();
  }, [ready, fontsReady, cardsReady]);

  if (!ready || !fontsReady || !cardsReady) return null;

  const base = c.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.background, card: c.background, text: c.text, primary: c.accent, border: c.border },
  };
  const sheet = {
    presentation: 'formSheet' as const,
    sheetGrabberVisible: true,
    sheetCornerRadius: 28,
    contentStyle: { backgroundColor: c.background },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={c.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: c.text,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.background },
        }}>
        <Stack.Protected guard={!signedIn}>
          {/* Already there when the splash screen fades, and after signing out: no slide-in. */}
          <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'none' }} />
          <Stack.Screen name="email-sign-in" options={{ ...sheet, title: 'Sign in with email', sheetAllowedDetents: [1] }} />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: 'none' }} />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen
            name="index"
            // The visible "Memories" heading is drawn in the page itself (see index.tsx).
            // No slide-in when it replaces the welcome screen after signing in.
            options={{ title: 'Memories', headerTitle: '', headerTransparent: true, animation: 'none' }}
          />
          <Stack.Screen name="join-link" options={{ ...sheet, headerShown: false, sheetAllowedDetents: 'fitToContents' }} />
          {/* Fades in full screen, as its own focused flow. */}
          <Stack.Screen
            name="trips/new"
            options={{
              headerShown: false,
              animation: 'fade',
              animationDuration: 220,
              gestureEnabled: false,
              contentStyle: { backgroundColor: c.background },
            }}
          />
          <Stack.Screen name="trips/unsplash" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen
            name="trips/[id]/index"
            // iOS 26 lets you swipe back from anywhere on a page; here sideways
            // swipes change the gallery filter, so going back is from the left edge only.
            options={{ title: '', headerTransparent: true, fullScreenGestureEnabled: false }}
          />
          <Stack.Screen name="trips/[id]/invite" options={{ ...sheet, headerShown: false, sheetAllowedDetents: 'fitToContents' }} />
          <Stack.Screen name="trips/[id]/members" options={{ ...sheet, headerShown: false, sheetAllowedDetents: 'fitToContents' }} />
          {/* A full page, pushed from the trip (Trip Options closes first). */}
          <Stack.Screen name="trips/[id]/edit" options={{ title: 'Edit Event' }} />
          <Stack.Screen name="trips/[id]/dates" options={{ ...sheet, title: 'Event Dates', sheetAllowedDetents: [1] }} />
          <Stack.Screen name="trips/[id]/options" options={{ ...sheet, title: 'Event Options', sheetAllowedDetents: [0.7, 1] }} />
          <Stack.Screen name="trips/[id]/saved" options={{ ...sheet, headerShown: false, sheetAllowedDetents: 'fitToContents' }} />
          <Stack.Screen name="trips/[id]/capture" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade' }} />
          <Stack.Screen
            name="trips/[id]/recap"
            options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#000' } }}
          />
          {/* Transparent so the gallery shows through while the photo is pulled down to close. */}
          <Stack.Screen
            name="trips/[id]/viewer"
            options={{
              presentation: 'transparentModal',
              headerShown: false,
              animation: 'fade',
              animationDuration: 160,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen name="account" options={{ title: 'Settings' }} />
          <Stack.Screen name="profile" options={{ ...sheet, title: 'Edit Profile', sheetAllowedDetents: [1] }} />
        </Stack.Protected>

        <Stack.Screen name="join/[token]" options={{ title: 'Join Event' }} />
        <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
        <Stack.Screen name="dev-preview" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
