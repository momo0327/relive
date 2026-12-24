import { Image } from 'expo-image';
import * as AppleAuthentication from 'expo-apple-authentication';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { config } from '@/lib/config';
import { friendlyError } from '@/lib/errors';
import { CancelledError, useSession } from '@/lib/session';
import { useLayout } from '@/ui/layout';
import { Button, Txt } from '@/ui/primitives';
import { radius, space, useTheme } from '@/ui/theme';
import { withTap } from '@/ui/haptics';
import { EventCard, type EventId } from '@/ui/event-wall';

export default function Welcome() {
  const c = useTheme();
  const { readableWidth } = useLayout();
  const { signInWithApple, signInWithGoogle, startPreview, pendingInvite } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);

  async function run(kind: 'apple' | 'google', fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } catch (error) {
      if (!(error instanceof CancelledError)) {
        Alert.alert('Couldn’t sign in', friendlyError(error, 'Please try again.'));
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* A wall of sample event cards, running off the top and sides and fading into the page. */}
      <CardWall />
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
        <View style={{ flex: 1 }} />
        <View style={{ alignItems: 'center', paddingHorizontal: space.xl, paddingBottom: space.lg }}>
          <View style={{ width: readableWidth, gap: space.xl }}>
            <View style={{ gap: space.md, alignItems: 'center' }}>
              {/* Long-press opens email sign-in (for the App Review demo account; see review notes). */}
              <Txt
                style={[styles.title, { color: c.text }]}
                accessibilityRole="header"
                onLongPress={config.hasBackend && config.emailSignIn ? () => (busy ? undefined : router.push('/email-sign-in')) : undefined}>
                Live now, relive later.
              </Txt>
              <Txt variant="body" tone="secondary" style={{ textAlign: 'center' }}>
                A shared camera roll for your events. Everything stays sealed until the event ends.
              </Txt>
            </View>

            <View style={{ gap: space.lg }}>
              {pendingInvite ? (
                <Txt variant="callout" tone="accent" style={{ textAlign: 'center' }}>
                  Sign in to join the event you were invited to.
                </Txt>
              ) : null}
              {!config.hasBackend ? (
                <Txt variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
                  Sign-in isn’t configured in this build. You can explore with sample events.
                </Txt>
              ) : null}

              {Platform.OS === 'ios' && config.hasBackend ? (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={
                    c.scheme === 'dark'
                      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={radius.pill}
                  style={{ height: 52, opacity: busy ? 0.5 : 1 }}
                  onPress={() => (busy ? undefined : run('apple', signInWithApple))}
                />
              ) : null}
              {config.hasBackend && config.googleEnabled ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Google"
                  disabled={busy !== null}
                  onPress={withTap(() => run('google', signInWithGoogle))}
                  style={({ pressed }) => [
                    styles.google,
                    { backgroundColor: c.surface, opacity: busy && busy !== 'google' ? 0.5 : pressed ? 0.75 : 1 },
                  ]}>
                  <Image source={{ uri: GOOGLE_G }} style={{ width: 19, height: 19 }} contentFit="contain" />
                  <Txt style={[styles.googleLabel, { color: c.text }]}>{busy === 'google' ? 'Connecting…' : 'Continue with Google'}</Txt>
                </Pressable>
              ) : null}
              {!config.hasBackend ? (
                <Button title="Explore with sample events" onPress={startPreview} />
              ) : null}

              <Txt variant="caption" tone="tertiary" style={{ textAlign: 'center' }}>
                By continuing you agree to the{' '}
                <Txt variant="caption" tone="secondary" onPress={() => config.termsUrl && WebBrowser.openBrowserAsync(config.termsUrl)} style={{ textDecorationLine: 'underline' }}>
                  Terms
                </Txt>{' '}
                and{' '}
                <Txt variant="caption" tone="secondary" onPress={() => config.privacyPolicyUrl && WebBrowser.openBrowserAsync(config.privacyPolicyUrl)} style={{ textDecorationLine: 'underline' }}>
                  Privacy Policy
                </Txt>
                .
              </Txt>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Three staggered columns of sample event cards, bleeding off the edges, fading out at the bottom. */
function CardWall() {
  const c = useTheme();
  const { width, height } = useWindowDimensions();
  const { duo } = useLayout();
  const gap = 10;
  const wallWidth = width * 1.18;
  // Phones: three columns. iPhone Duo: as many columns as keep cards phone-sized.
  const columnCount = duo ? Math.max(3, Math.round(wallWidth / 175)) : 3;
  const cardWidth = (wallWidth - gap * (columnCount - 1)) / columnCount;
  // A mix of events and places, like the empty home screen.
  const base: EventId[][] = [
    ['wedding', 'kyoto', 'halloween-party', 'paris'],
    ['reunion', 'festival', 'ski-weekend', 'camping'],
    ['birthday', 'night-out', 'greece', 'banff'],
  ];
  const baseOffsets = [-40, -110, -20];
  // Extra Duo columns reuse the same cards, shifted so neighbours differ.
  const columns = Array.from({ length: columnCount }, (_, i) => {
    const col = base[i % 3];
    const shift = Math.floor(i / 3) % col.length;
    return [...col.slice(shift), ...col.slice(0, shift)];
  });
  const offsets = columns.map((_, i) => baseOffsets[i % 3] - (i >= 3 ? 30 : 0));
  return (
    <View style={[StyleSheet.absoluteFill, { height: height * 0.66, overflow: 'hidden' }]} pointerEvents="none">
      <View style={{ flexDirection: 'row', gap, width: wallWidth, marginLeft: -(wallWidth - width) / 2 }}>
        {columns.map((col, ci) => (
          <View key={ci} style={{ gap, marginTop: offsets[ci] }}>
            {col.map((id) => (
              <EventCard key={id} id={id} width={cardWidth} />
            ))}
          </View>
        ))}
      </View>
      <LinearGradient
        colors={[withAlpha(c.background, 0), withAlpha(c.background, 0.85), c.background]}
        locations={[0, 0.6, 1]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.3 }}
      />
    </View>
  );
}

/** Google's "G" mark (official colours), for the Google sign-in button. */
const GOOGLE_G =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/><path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/><path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/><path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/></svg>',
  );

/** #rrggbb + alpha → rgba() string. */
function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const styles = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4, textAlign: 'center' },
  google: { height: 52, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  googleLabel: { fontSize: 19, fontWeight: '600', letterSpacing: -0.3 },
});
