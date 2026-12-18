import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { splitDuration } from '@/lib/format';

import { Avatar } from './avatar';
import { eventPhoto } from './event-wall';
import { Icon } from './primitives';
import { useCountdown } from './trip-visuals';

/**
 * Onboarding page 2: a phone showing a sealed event (cover, members, the
 * frosted "Memories locked" panel), with the live countdown card sticking out
 * past the phone's edges. Drawn at a fixed design size (a 390 × 844 screen)
 * and scaled to fit, so it looks the same on every device. Always light, like
 * a screenshot of the app.
 */
const SCREEN_W = 390;
const SCREEN_H = 844;
const BEZEL = 12;
const PHONE_W = SCREEN_W + BEZEL * 2;
const PHONE_H = SCREEN_H + BEZEL * 2;
const CARD_W = 452;
const CARD_TOP = 505; // countdown card, from the top of the screen
const DESIGN_W = CARD_W;

const MEMBERS = ['Maya Lind', 'Omar Haddad', 'Sara Kim', 'Leo Novak', 'Ines Costa'];

export function SealedMockup({ width, height }: { width: number; height: number }) {
  // Fills the stage: as wide as allowed, but never taller than it.
  const scale = Math.min((width * 0.94) / DESIGN_W, height / PHONE_H);
  const [unlocksAt] = useState(() => new Date(Date.now() + (((8 * 24 + 22) * 60 + 22) * 60 + 55) * 1000));
  const [startedAt] = useState(() => new Date(Date.now() - 5 * 24 * 3600 * 1000));
  const parts = splitDuration(useCountdown(unlocksAt));
  const day = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const ends = `${day(unlocksAt)} at ${unlocksAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;

  return (
    <View style={{ width: DESIGN_W * scale, height: PHONE_H * scale }} accessible accessibilityLabel="A sealed event with a countdown to when its memories unlock">
      <View
        style={{
          position: 'absolute',
          width: DESIGN_W,
          height: PHONE_H,
          left: (DESIGN_W * scale - DESIGN_W) / 2,
          top: (PHONE_H * scale - PHONE_H) / 2,
          transform: [{ scale }],
        }}
        pointerEvents="none">
        {/* The phone */}
        <View style={[styles.phone, { left: (DESIGN_W - PHONE_W) / 2 }]}>
          <View style={styles.screen}>
            <Image source={eventPhoto('greece')} style={styles.cover} contentFit="cover" transition={0} cachePolicy="memory-disk" />
            <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)']} locations={[0, 0.3]} style={styles.cover} />
            <LinearGradient colors={['rgba(242,242,245,0)', '#F2F2F5']} style={styles.coverFade} />

            {/* Status bar and Dynamic Island */}
            <View style={styles.island} />
            <Text style={styles.clock}>9:41</Text>
            <View style={styles.statusIcons}>
              <Icon name="cellularbars" size={15} color="#fff" />
              <Icon name="wifi" size={15} color="#fff" />
              <Icon name="battery.100" size={20} color="#fff" />
            </View>

            {/* Header */}
            <View style={[styles.circleButton, { left: 18 }]}>
              <Icon name="chevron.left" size={18} color="#111" weight="semibold" />
            </View>
            <View style={[styles.circleButton, { right: 18 }]}>
              <Icon name="ellipsis" size={18} color="#111" weight="semibold" />
            </View>
            <View style={styles.header}>
              <Text style={styles.eventName}>Greece</Text>
              <Text style={styles.eventDates}>
                {day(startedAt)} – {day(unlocksAt)}
              </Text>
              <View style={styles.members}>
                {MEMBERS.map((name, i) => (
                  <Avatar key={name} id={`sample-${i}`} name={name} size={32} style={[styles.member, i > 0 && { marginLeft: -6 }]} />
                ))}
                <View style={[styles.member, styles.more]}>
                  <Text style={styles.moreText}>+3</Text>
                </View>
              </View>
            </View>

            {/* Frosted panel */}
            <View style={styles.panel}>
              <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.62)' }]} />
              <View style={styles.lockCircle}>
                <Icon name="lock.fill" size={26} color="#111" />
              </View>
              <Text style={styles.panelTitle}>Memories locked</Text>
              <Text style={styles.panelBody}>All photos and videos unlock when the event ends on {ends}.</Text>
            </View>

            {/* Stats */}
            <View style={styles.stats}>
              <Stat icon="photo.stack" value="143" label="Memories" />
              <Stat icon="person.2.fill" value="8" label="Members" />
            </View>

            {/* Bottom bar */}
            <View style={styles.toolbar}>
              <Icon name="photo.on.rectangle" size={22} color="#111" />
              <Icon name="person.badge.plus" size={22} color="#111" />
            </View>
            <View style={styles.camera}>
              <Icon name="camera.fill" size={24} color="#fff" />
            </View>
          </View>
        </View>

        {/* Live countdown, wider than the phone */}
        <View style={styles.countdown}>
          {(
            [
              [parts.days, 'Days'],
              [parts.hours, 'Hours'],
              [parts.minutes, 'Minutes'],
              [parts.seconds, 'Seconds'],
            ] as const
          ).map(([value, unit], i) => (
            <View key={unit} style={[styles.countCell, i > 0 && styles.countDivider]}>
              <Text style={styles.countValue}>{String(value).padStart(unit === 'Days' ? 1 : 2, '0')}</Text>
              <Text style={styles.countUnit}>{unit}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Stat({ icon, value, label }: { icon: 'photo.stack' | 'person.2.fill'; value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statIcon}>
        <Icon name={icon} size={15} color="#111" />
      </View>
      <View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: {
    position: 'absolute',
    top: 0,
    width: PHONE_W,
    height: PHONE_H,
    borderRadius: 64,
    padding: BEZEL,
    backgroundColor: '#1D1B19',
    borderWidth: 2,
    borderColor: '#4A4642',
  },
  screen: { flex: 1, borderRadius: 52, overflow: 'hidden', backgroundColor: '#F2F2F5' },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, height: 560 },
  coverFade: { position: 'absolute', left: 0, right: 0, top: 380, height: 180 },
  island: { position: 'absolute', top: 11, alignSelf: 'center', width: 120, height: 35, borderRadius: 18, backgroundColor: '#000' },
  clock: { position: 'absolute', top: 18, left: 46, color: '#fff', fontSize: 17, fontWeight: '600' },
  statusIcons: { position: 'absolute', top: 20, right: 30, flexDirection: 'row', alignItems: 'center', gap: 6 },
  circleButton: {
    position: 'absolute',
    top: 58,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { position: 'absolute', top: 58, left: 70, right: 70, alignItems: 'center' },
  eventName: { color: '#fff', fontSize: 17, fontWeight: '600' },
  eventDates: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 2 },
  members: { flexDirection: 'row', marginTop: 12 },
  member: { borderWidth: 2, borderColor: '#fff' },
  more: { width: 32, height: 32, borderRadius: 16, marginLeft: -6, backgroundColor: '#E9E9EC', alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 11, fontWeight: '600', color: '#555' },
  panel: {
    position: 'absolute',
    top: 296,
    left: 18,
    right: 18,
    height: 240,
    borderRadius: 30,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 30,
    paddingHorizontal: 34,
  },
  lockCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: { marginTop: 24, fontSize: 20, fontWeight: '700', color: '#111' },
  panelBody: { marginTop: 6, fontSize: 14, lineHeight: 20, color: '#444', textAlign: 'center' },
  stats: { position: 'absolute', top: 625, left: 18, right: 18, flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FAFAFB',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  statIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F1F3', alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 15, fontWeight: '500', color: '#111' },
  statLabel: { fontSize: 13, color: '#777' },
  toolbar: {
    position: 'absolute',
    left: 18,
    bottom: 32,
    width: 148,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FAFAFB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  camera: {
    position: 'absolute',
    right: 18,
    bottom: 32,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#0B0B0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdown: {
    position: 'absolute',
    top: BEZEL + CARD_TOP,
    left: 0,
    width: CARD_W,
    height: 106,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  countCell: { flex: 1, alignItems: 'center' },
  countDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(0,0,0,0.1)' },
  countValue: { fontSize: 40, lineHeight: 46, fontWeight: '700', color: '#0B0B0F', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  countUnit: { fontSize: 15, color: '#777', marginTop: 2 },
});
