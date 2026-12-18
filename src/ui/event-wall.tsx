import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as RNImage, StyleSheet, Text, View } from 'react-native';

import { useLayout } from './layout';

/**
 * The website's "Ready to Relive?" card gallery, for the empty home screen:
 * seven columns of sample event covers (photos from Unsplash, free licence),
 * every other column dropped, centred so the outer ones run off the screen.
 * Sizes follow the site: cover 27% of the width, gaps 6.5% of a cover.
 */
const EVENTS = {
  'ski-weekend': { title: 'Ski Weekend', month: 'February', photo: require('@/assets/images/events/ski-weekend.webp') },
  kyoto: { title: 'Kyoto', month: 'May', photo: require('@/assets/images/events/kyoto.webp') },
  greece: { title: 'Greece', month: 'June', photo: require('@/assets/images/events/greece.webp') },
  'dinner-party': { title: 'Dinner Party', month: 'March', photo: require('@/assets/images/events/dinner-party.webp') },
  reunion: { title: 'Reunion', month: 'August', photo: require('@/assets/images/events/reunion.webp') },
  'halloween-party': { title: 'Halloween\nParty', month: 'October', photo: require('@/assets/images/events/halloween-party.webp') },
  wedding: { title: 'Wedding', month: 'June', photo: require('@/assets/images/events/wedding.webp') },
  'night-out': { title: 'Night Out', month: 'March', photo: require('@/assets/images/events/night-out.webp') },
  birthday: { title: 'Birthday', month: 'April', photo: require('@/assets/images/events/birthday.webp') },
  banff: { title: 'Banff', month: 'July', photo: require('@/assets/images/events/banff.webp') },
  festival: { title: 'Festival', month: 'August', photo: require('@/assets/images/events/festival.webp') },
  paris: { title: 'Paris', month: 'September', photo: require('@/assets/images/events/paris.webp') },
  camping: { title: 'Camping', month: 'July', photo: require('@/assets/images/events/camping.webp') },
  maldives: { title: 'Maldives', month: 'May', photo: require('@/assets/images/events/maldives.webp') },
} as const;

export type EventId = keyof typeof EVENTS;

/** A sample event's bundled cover photo. */
export function eventPhoto(id: EventId) {
  return EVENTS[id].photo;
}

/**
 * Decodes every sample cover into the memory cache, so the sign-in screen and
 * the empty home screen show their cards at once. Called while the splash
 * screen is up; resolves either way.
 */
export function preloadEventCards(): Promise<unknown> {
  const uris = Object.values(EVENTS)
    .map((e) => RNImage.resolveAssetSource(e.photo)?.uri)
    .filter((uri): uri is string => !!uri);
  return Image.prefetch(uris, 'memory-disk').catch(() => false);
}

const COLUMNS: readonly (readonly EventId[])[] = [
  ['ski-weekend', 'kyoto'],
  ['greece', 'dinner-party'],
  ['reunion', 'halloween-party'],
  ['wedding', 'night-out'],
  ['birthday', 'banff'],
  ['festival', 'paris'],
  ['camping', 'maldives'],
];

export function EventWall({ contentWidth }: { contentWidth: number }) {
  const { width } = useLayout();
  const cover = Math.min(width * 0.27, 200);
  const space = cover * 0.065;
  const coverHeight = cover * 1.25;
  const drop = cover * 0.44;
  const wallWidth = cover * COLUMNS.length + space * (COLUMNS.length - 1);
  return (
    <View
      style={{ width, height: coverHeight * 2 + space + drop, alignSelf: 'flex-start', marginLeft: -(width - contentWidth) / 2, overflow: 'hidden' }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none">
      <View style={[styles.row, { gap: space, width: wallWidth, left: (width - wallWidth) / 2 }]}>
        {COLUMNS.map((column, i) => (
          <View key={column.join('/')} style={{ gap: space, marginTop: i % 2 === 1 ? drop : 0 }}>
            {column.map((id) => (
              <EventCard key={id} id={id} width={cover} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** One sample event cover, styled like the website's; also used on the sign-in screen. */
export function EventCard({ id, width }: { id: EventId; width: number }) {
  const { title, month, photo } = EVENTS[id];
  // The site sizes everything in % of the card width (cqw).
  const cqw = width / 100;
  return (
    <View style={[styles.card, { width, height: width * 1.25, borderRadius: 11 }]}>
      <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={0} />
      <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0)']} locations={[0, 0.58]} style={StyleSheet.absoluteFill} />
      <Text
        allowFontScaling={false}
        style={[
          styles.title,
          // iOS clips Anton's tall capitals at the site's 1.055 line height; give each
          // line room and pull the title up by the extra so it sits where the site's does.
          { fontSize: 14 * cqw, lineHeight: 14 * cqw * 1.3, marginTop: 13 * cqw - 14 * cqw * 0.12 },
        ]}>
        {title.toLocaleUpperCase()}
      </Text>
      <Text
        allowFontScaling={false}
        style={[styles.month, { fontSize: 5.6 * cqw, letterSpacing: 5.6 * cqw * 0.18, marginTop: 4.2 * cqw - 14 * cqw * 0.12 }]}>
        {month.toLocaleUpperCase()}
      </Text>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.33)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 };

const styles = StyleSheet.create({
  row: { position: 'absolute', top: 0, flexDirection: 'row', alignItems: 'flex-start' },
  card: { overflow: 'hidden', backgroundColor: '#343434', alignItems: 'center' },
  title: { fontFamily: 'Anton_400Regular', color: '#FFFFFF', textAlign: 'center', maxWidth: '94%', ...shadow },
  month: { color: '#FFFFFF', fontWeight: '600', textAlign: 'center', ...shadow },
});
