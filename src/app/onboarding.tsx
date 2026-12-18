import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image as RNImage, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { splitDuration } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useA11yPrefs } from '@/ui/a11y';
import { useLayout } from '@/ui/layout';
import { Button, Icon, Row, Txt } from '@/ui/primitives';
import { radius, space, useTheme } from '@/ui/theme';
import { TripPoster } from '@/ui/trip-poster';
import { useCountdown } from '@/ui/trip-visuals';

/**
 * Onboarding shows the app itself: real trip cards, the sealed countdown, and
 * a gallery that unblurs on the last page.
 */
const PAGES = [
  {
    title: 'One camera roll for the whole event',
    body: 'Everyone you invite adds photos and videos to the same trip.',
  },
  {
    title: 'Sealed until it ends',
    body: 'Nobody sees anything, not even you, until the countdown hits zero.',
  },
  {
    title: 'Then it all unlocks at once',
    body: 'Relive the event together in one shared gallery.',
  },
];

/**
 * Photos bundled with the app (from Unsplash, free licence), so every page is
 * there instantly: no downloading and no loading placeholders.
 */
const CARD_TRIPS = [
  { name: 'Lisbon', photo: require('@/assets/images/onboarding/lisbon.jpg') },
  { name: 'Bali', photo: require('@/assets/images/onboarding/bali.jpg') },
  { name: 'Kyoto', photo: require('@/assets/images/onboarding/kyoto.jpg') },
];
const GALLERY = [
  require('@/assets/images/onboarding/roadtrip.jpg'),
  require('@/assets/images/onboarding/santorini.jpg'),
  require('@/assets/images/onboarding/nightmarket.jpg'),
  require('@/assets/images/onboarding/beach.jpg'),
  require('@/assets/images/onboarding/alps.jpg'),
  require('@/assets/images/onboarding/hiking.jpg'),
];

export default function Onboarding() {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { readableWidth } = useLayout();
  const { reduceMotion } = useA11yPrefs();
  const { completeOnboarding } = useSession();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const last = index === PAGES.length - 1;

  function goTo(i: number) {
    scroller.current?.scrollTo({ x: i * width, animated: !reduceMotion });
    setIndex(i);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <Row style={{ justifyContent: 'flex-end', paddingHorizontal: space.lg, minHeight: 44 }}>
        {!last ? <Button title="Skip" kind="plain" onPress={completeOnboarding} style={{ minHeight: 44 }} /> : null}
      </Row>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}>
        {PAGES.map((page, i) => (
          <View
            key={page.title}
            style={{ width, flex: 1 }}
            accessibilityElementsHidden={i !== index}
            importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
            {/* The stage: a piece of the real app, bleeding off the edges. */}
            <View style={styles.stage}>
              {i === 0 ? <CardsStage width={width} /> : null}
              {i === 1 ? <SealedStage width={width} /> : null}
              {i === 2 ? <RevealStage width={width} active={index === 2} /> : null}
              {/* Photos fade into the page instead of being cut off. */}
              <LinearGradient
                colors={[withAlpha(c.background, 0), c.background]}
                style={styles.fade}
                pointerEvents="none"
              />
            </View>
            <View style={[styles.copy, { width: readableWidth, alignSelf: 'center' }]}>
              <Txt style={[styles.title, { color: c.text }]} accessibilityRole="header">
                {page.title}
              </Txt>
              <Txt variant="body" tone="secondary" style={{ textAlign: 'center' }}>
                {page.body}
              </Txt>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={{ alignItems: 'center', gap: space.lg, paddingHorizontal: space.xl, paddingBottom: space.md }}>
        <View accessible accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`} style={{ flexDirection: 'row', gap: space.sm }}>
          {PAGES.map((p, i) => (
            <View
              key={p.title}
              style={{
                width: i === index ? 22 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === index ? c.text : c.textTertiary,
              }}
            />
          ))}
        </View>
        <Button
          title={last ? 'Get started' : 'Next'}
          onPress={() => (last ? completeOnboarding() : goTo(index + 1))}
          style={{ width: readableWidth }}
        />
      </View>
    </SafeAreaView>
  );
}

/** Page 1: three trip posters fanned out, the outer ones cut by the screen edges. */
function CardsStage({ width }: { width: number }) {
  const cardWidth = width * 0.52;
  const spots = [
    { x: -width * 0.36, y: 26, rotate: '-9deg' },
    { x: 0, y: 0, rotate: '0deg' },
    { x: width * 0.36, y: 34, rotate: '8deg' },
  ];
  // Middle card drawn last, on top.
  const order = [0, 2, 1];
  return (
    <View style={styles.center}>
      {order.map((i) => {
        const trip = CARD_TRIPS[i];
        return (
          <View
            key={trip.name}
            style={[
              styles.card,
              { width: cardWidth, transform: [{ translateX: spots[i].x }, { translateY: spots[i].y }, { rotate: spots[i].rotate }] },
            ]}>
            <TripPoster
              name={trip.name}
              coverUrl={RNImage.resolveAssetSource(trip.photo)?.uri ?? null}
              coverKey={`onboarding-${trip.name}`}
              tone="dark"
              seed={trip.name}
              createdAt={new Date(2026, 5 + i, 1)}
              compact
            />
          </View>
        );
      })}
    </View>
  );
}

/** Page 2: the locked trip's frosted card with a live countdown, over a blurred photo. */
function SealedStage({ width }: { width: number }) {
  const c = useTheme();
  const [unlocksAt] = useState(() => new Date(Date.now() + ((3 * 24 + 5) * 60 + 41) * 60 * 1000));
  const parts = splitDuration(useCountdown(unlocksAt));
  const dark = c.scheme === 'dark';
  const frost = dark ? 'rgba(28,28,30,0.72)' : 'rgba(255,255,255,0.75)';
  const inset = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)';
  const panelWidth = Math.min(width - space.xl * 2, 360);
  return (
    <View style={styles.center}>
      <View style={[styles.sealedPhoto, { width: width - space.lg * 2 }]}>
        <Image source={GALLERY[1]} blurRadius={22} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        <View style={[styles.panel, { width: panelWidth, backgroundColor: frost }]}>
          <View style={[styles.lockBadge, { backgroundColor: inset }]}>
            <Icon name="lock.fill" size={24} color={c.text} />
          </View>
          <Txt variant="headline">Memories locked</Txt>
          <Row gap={space.xs} style={{ alignSelf: 'stretch' }}>
            {(
              [
                [parts.days, 'Days'],
                [parts.hours, 'Hours'],
                [parts.minutes, 'Minutes'],
                [parts.seconds, 'Seconds'],
              ] as const
            ).map(([value, unit]) => (
              <View key={unit} style={[styles.countBox, { backgroundColor: inset }]}>
                <Txt variant="title2" style={{ fontVariant: ['tabular-nums'], fontWeight: '700' }}>
                  {value}
                </Txt>
                <Txt variant="caption" tone="secondary">
                  {unit}
                </Txt>
              </View>
            ))}
          </Row>
        </View>
      </View>
    </View>
  );
}

/** Page 3: the revealed gallery. Photos arrive blurred and sharpen once, with a haptic. */
function RevealStage({ width, active }: { width: number; active: boolean }) {
  const { reduceMotion } = useA11yPrefs();
  const veil = useSharedValue(1);
  const revealed = useRef(false);
  useEffect(() => {
    if (!active || revealed.current) return;
    revealed.current = true;
    veil.value = withDelay(250, withTiming(0, { duration: reduceMotion ? 0 : 900, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), 450);
    return () => clearTimeout(t);
  }, [active, reduceMotion, veil]);
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  const gap = 8;
  const columnWidth = (width - space.lg * 2 - gap) / 2;
  // Masonry-ish: different heights per tile, like the real gallery.
  const columns = [
    [0, 2, 4],
    [1, 3, 5],
  ];
  const heights = [1.25, 0.9, 0.95, 1.3, 1.1, 1];
  return (
    <View style={[styles.grid, { paddingHorizontal: space.lg, gap }]}>
      {columns.map((col, ci) => (
        <View key={ci} style={{ gap, marginTop: ci === 1 ? 28 : 0 }}>
          {col.map((i) => {
            const photo = GALLERY[i];
            const h = columnWidth * heights[i];
            return (
              <View key={i} style={[styles.tile, { width: columnWidth, height: h }]}>
                <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
                {/* Sealed look on top, fading away for the reveal. */}
                <Animated.View style={[StyleSheet.absoluteFill, veilStyle]} pointerEvents="none">
                  <Image source={photo} blurRadius={30} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
                </Animated.View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** #rrggbb + alpha → rgba() string. */
function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 },
  stage: { flex: 1, overflow: 'hidden', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    position: 'absolute',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 5,
    borderColor: '#FFFFFF',
  },
  copy: { gap: space.sm, paddingHorizontal: space.md, paddingTop: space.lg, paddingBottom: space.sm },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  sealedPhoto: { aspectRatio: 0.92, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: radius.xl, padding: space.lg, gap: space.md, alignItems: 'center' },
  lockBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  countBox: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.md },
  grid: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', paddingTop: space.md },
  tile: { borderRadius: 18, overflow: 'hidden' },
});
