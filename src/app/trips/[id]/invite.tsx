import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { friendlyError } from '@/lib/errors';
import { cacheInvite, cachedInvite, formatInviteCode, inviteUrl, isShortCode } from '@/lib/invite-link';
import { useSession } from '@/lib/session';
import type { TripDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useLayout } from '@/ui/layout';
import { Button, Icon, Row, Txt } from '@/ui/primitives';
import { Skeleton } from '@/ui/skeleton';
import { ErrorState } from '@/ui/states';
import { radius, space, useTheme } from '@/ui/theme';
import { withTap } from '@/ui/haptics';
import { TripPoster } from '@/ui/trip-poster';

/** Invite Friends sheet: the invite code, one big share button, and "Make a new code" for the organizer. */
export default function Invite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { readableWidth, duoShort } = useLayout();
  const { backend, mode } = useSession();
  const [copied, setCopied] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const { data, error, reload, setData } = useLoad(async () => {
    const trip = await backend.getTrip(id);
    let token = mode === 'live' ? await cachedInvite(id) : null;
    // Links saved before short codes still work, but the card shows a code, so make one.
    if (!token || !isShortCode(token)) {
      token = await backend.createInvite(id);
      if (mode === 'live') await cacheInvite(id, token);
    }
    return { trip, link: inviteUrl(token), code: token };
  });

  if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <InviteSkeleton />;
  const { trip, link, code } = data;
  const shownCode = formatInviteCode(code);
  // A server without short codes still hands out 32-character tokens: show just the link then.
  const hasCode = isShortCode(code);
  // The link goes as its own item so Messages and WhatsApp show its preview card
  // (event name and code) under the text.
  const message = `Join “${trip.name}” on Relive. Everything we capture stays hidden until the event ends.${hasCode ? ` Invite code: ${shownCode}` : ''}`;
  const displayLink = link.replace(/^[a-z]+:\/\//, '');

  async function copy() {
    // Just the code: that's what people paste into Join an event.
    await Clipboard.setStringAsync(hasCode ? shownCode : link);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function makeNewLink() {
    Alert.alert('Make a new code?', 'Every code and link shared so far stops working. People already in the event stay in it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Make new link',
        style: 'destructive',
        onPress: async () => {
          setRenewing(true);
          try {
            await backend.revokeInvites(id);
            const token = await backend.createInvite(id);
            if (mode === 'live') await cacheInvite(id, token);
            setData({ trip, link: inviteUrl(token), code: token });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          } catch (e) {
            Alert.alert('Couldn’t make a new code', friendlyError(e));
          } finally {
            setRenewing(false);
          }
        },
      },
    ]);
  }

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]}>
      <View style={{ width: readableWidth, gap: space.lg, alignItems: 'center' }}>
        {/* Closed iPhone Duo is short: a smaller card keeps the whole sheet on screen. */}
        <View style={duoShort ? styles.heroShort : undefined}>
          <View style={duoShort ? { transform: [{ scale: 0.72 }] } : undefined}>
            <InviteHero trip={trip} />
          </View>
        </View>

        <View style={{ alignItems: 'center', gap: space.xs }}>
          <Txt variant="title2" style={{ fontWeight: '700', textAlign: 'center' }} accessibilityRole="header">
            Share with friends
          </Txt>
          <Txt variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            Bring everyone into {trip.name}. Nobody sees a thing until it’s over.
          </Txt>
        </View>

        {/* The code, big enough to read out; tapping copies it. */}
        <Pressable
          onPress={withTap(copy)}
          accessibilityRole="button"
          accessibilityLabel={hasCode ? `Invite code ${shownCode.split('').join(' ')}` : 'Invite link'}
          accessibilityHint={hasCode ? 'Copies the invite code' : 'Copies the invite link'}
          style={({ pressed }) => [styles.codeCard, { backgroundColor: c.surface, opacity: pressed ? 0.8 : 1 }]}>
          {/* The copy icon beside the label says the card can be tapped to copy. */}
          <Row gap={6}>
            <Txt variant="footnote" tone={copied ? 'success' : 'secondary'} style={styles.codeLabel}>
              {copied ? (hasCode ? 'CODE COPIED' : 'LINK COPIED') : hasCode ? 'INVITE CODE' : 'INVITE LINK'}
            </Txt>
            <Icon name={copied ? 'checkmark' : 'doc.on.doc'} size={13} color={copied ? c.success : c.textSecondary} weight="semibold" />
          </Row>
          {hasCode ? (
            <Txt style={[styles.code, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
              {shownCode}
            </Txt>
          ) : null}
          <Txt
            variant="subhead"
            tone={hasCode ? 'secondary' : undefined}
            numberOfLines={1}
            style={{ textAlign: 'center', fontWeight: hasCode ? undefined : '600' }}>
            {displayLink}
          </Txt>
        </Pressable>

        <Button title="Invite Friends" icon="square.and.arrow.up" onPress={() => Share.share({ message, url: link })} style={{ alignSelf: 'stretch' }} />

        {mode === 'preview' || trip.isOwner ? (
          <View style={{ alignItems: 'center', gap: space.sm }}>
            {mode === 'preview' ? (
              <Txt variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
                Preview mode: this is a sample link and won’t work for anyone else.
              </Txt>
            ) : null}
            {trip.isOwner ? (
              <Pressable onPress={withTap(makeNewLink)} disabled={renewing} accessibilityRole="button" hitSlop={8}>
                <Txt variant="footnote" tone="secondary" style={{ fontWeight: '600', textDecorationLine: 'underline' }}>
                  {renewing ? 'Making a new code…' : 'Make a new code'}
                </Txt>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** While the link is made: the sheet's own layout (card, faces, title, code card, button) as rippling placeholders. */
function InviteSkeleton() {
  const insets = useSafeAreaInsets();
  const { readableWidth } = useLayout();
  return (
    <View
      style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]}
      accessible
      accessibilityLabel="Creating invite link">
      <View style={{ width: readableWidth, gap: space.lg, alignItems: 'center' }}>
        <View style={styles.hero}>
          <Skeleton width={160} height={200} rounded={22} order={0} />
          {BUBBLE_SPOTS.map(({ backgroundColor: _bg, ...spot }, i) => (
            <Skeleton key={i} width={spot.width} height={spot.height} rounded={spot.width / 2} order={i + 1} style={[styles.skeletonBubble, spot]} />
          ))}
        </View>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Skeleton width={210} height={26} rounded={8} order={1} />
          <Skeleton width={280} height={16} rounded={6} order={2} />
          <Skeleton width={190} height={16} rounded={6} order={2} />
        </View>
        <Skeleton width="100%" height={128} rounded={radius.lg} order={3} />
        <Skeleton width="100%" height={52} rounded={radius.pill} order={4} />
        <Skeleton width={120} height={14} rounded={6} order={5} />
      </View>
    </View>
  );
}

/** Memoji-style faces floating around the card: top right, then bottom left. */
const FACES = [require('@/assets/images/faces/wink.png'), require('@/assets/images/faces/smile.png')];

/**
 * The event's card (same poster as on the home page) with two faces beside it.
 */
function InviteHero({ trip }: { trip: TripDetail }) {
  return (
    <View style={styles.hero} accessible accessibilityLabel={`${trip.name} event card`}>
      <View style={styles.heroCard}>
        <TripPoster
          name={trip.name}
          coverUrl={trip.coverUrl}
          coverKey={trip.coverKey}
          tone={trip.coverTone}
          seed={trip.id}
          createdAt={trip.createdAt}
          compact
        />
      </View>
      {/* Two faces: top right and bottom left. */}
      {FACES.map((face, i) => (
        <Bubble key={i} style={BUBBLE_SPOTS[i]}>
          <Image
            source={face}
            style={{ width: BUBBLE_SPOTS[i].width * 0.8, height: BUBBLE_SPOTS[i].width * 0.8 }}
            contentFit="contain"
            transition={0}
            accessible={false}
          />
        </Bubble>
      ))}
    </View>
  );
}

const BUBBLE_SPOTS = [
  // Soft Memoji-style backdrops, a different colour for each face.
  { width: 64, height: 64, top: -6, right: 30, backgroundColor: '#BFE2FF' },
  { width: 58, height: 58, bottom: 10, left: 22, backgroundColor: '#FFD2DF' },
];

/** A round coloured bubble holding one face. */
function Bubble({ style, children }: { style: object; children: React.ReactNode }) {
  return <View style={[styles.bubble, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  sheet: { alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.xl },
  codeCard: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
  },
  codeLabel: { fontWeight: '600', letterSpacing: 1 },
  code: { fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: 3, textAlign: 'center' },
  hero: { width: 300, height: 230, alignItems: 'center', justifyContent: 'center' },
  heroShort: { height: 230 * 0.72, justifyContent: 'center' },
  skeletonBubble: { position: 'absolute' },
  heroCard: {
    width: 160,
    borderRadius: 22,
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
