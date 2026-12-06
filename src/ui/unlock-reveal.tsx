import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { readJson, writeJson } from '@/lib/kv';

/**
 * The moment a trip's memories unlock: over the locked page a white lock
 * floats up and spins towards you, then waits; three quick taps snap it open
 * with a burst of light and it flies past into the gallery. Plays once per
 * trip on this device (the first time it's opened revealed).
 *
 * The lock is SF Symbols stacked in layers, so it has real thickness while it
 * turns in perspective; no 3D engine or asset files. Only mounted while it
 * plays, so it costs nothing the rest of the time.
 */

const SEEN_FILE = 'unlock-seen';
const SIZE = 132;
// Drawn at its largest resting size (zoomed in, open) and scaled down from there:
// scaling the symbol images up is what makes them look pixelated.
const HD = 1.6;
const LAYERS = 16; // thickness of the lock, back to front
const DEPTH = 1.8; // points between layers (close enough that the side looks solid)

// Timeline (ms). The locked page shows on its own first, then the lock takes over.
const START = 650;
const SPIN_START = START + 450;
const SPIN_END = START + 1650;
// After the spin the lock waits for taps; the rest is timed from the unlocking tap.
const EXIT_AFTER = 380;
const DONE_AFTER = EXIT_AFTER + 480;
const TAPS_TO_OPEN = 3;
const TAP_GAP = 600; // taps further apart than this start the count again

// Trips that have played it, read from disk once and kept in memory.
let seen: Set<string> | null = null;
function seenTrips() {
  seen ??= new Set(readJson<string[]>(SEEN_FILE, []));
  return seen;
}

export function hasSeenUnlock(tripId: string) {
  return seenTrips().has(tripId);
}

/** Called as the animation starts: leaving halfway still counts as seen. */
export function markUnlockSeen(tripId: string) {
  const trips = seenTrips();
  if (trips.has(tripId)) return;
  trips.add(tripId);
  try {
    writeJson(SEEN_FILE, [...trips].slice(-200));
  } catch {
    // still remembered for this session; worst case it plays again next launch
  }
}

/**
 * onOpen: the lock has just opened; swap the locked page for the gallery
 * underneath. onDone: the animation is over (or was skipped).
 */
export function UnlockReveal({ tripId, onOpen, onDone }: { tripId: string; onOpen: () => void; onDone: () => void }) {
  useEffect(() => markUnlockSeen(tripId), [tripId]);
  const reduceMotion = useReducedMotion();
  const backdrop = useSharedValue(0);
  const appear = useSharedValue(0);
  const float = useSharedValue(0);
  const angle = useSharedValue(0); // degrees around the vertical axis
  const zoom = useSharedValue(0.55);
  const open = useSharedValue(0); // 0 locked, 1 open
  const shackle = useSharedValue(0);
  const burst = useSharedValue(0);
  const exit = useSharedValue(0);
  const wiggle = useSharedValue(0); // degrees of tilt
  const pulse = useSharedValue(1);
  const hint = useSharedValue(0);
  const finished = useRef(false);
  const ready = useRef(false); // taps count once the spin has finished
  const taps = useRef({ count: 0, last: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Stable, so a re-render of the trip page doesn't restart the animation.
  const callbacks = useRef({ onOpen, onDone });
  useEffect(() => {
    callbacks.current = { onOpen, onDone };
  });
  const opened = useRef(false);
  const reveal = useCallback(() => {
    if (opened.current) return;
    opened.current = true;
    callbacks.current.onOpen();
  }, []);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    reveal();
    callbacks.current.onDone();
  }, [reveal]);

  // Every pending step, cleared if the page closes mid-animation.
  const at = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {

    if (reduceMotion) {
      backdrop.set(withDelay(START, withSequence(withTiming(1, { duration: 200 }), withDelay(600, withTiming(0, { duration: 300 })))));
      appear.set(withDelay(START, withTiming(1, { duration: 200 })));
      open.set(1);
      zoom.set(1);
      at(START + 300, () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        reveal();
      });
      at(START + 1100, finish);
      return;
    }

    // Float in, then two full turns towards you, slowing into place facing you.
    appear.set(withDelay(START, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
    float.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true));
    zoom.set(withSequence(
      withDelay(START, withTiming(0.8, { duration: SPIN_START - START, easing: Easing.out(Easing.cubic) })),
      withTiming(1.45, { duration: SPIN_END - SPIN_START, easing: Easing.inOut(Easing.cubic) }),
    ));
    angle.set(withDelay(SPIN_START, withTiming(720, { duration: SPIN_END - SPIN_START, easing: Easing.inOut(Easing.cubic) })));
    backdrop.set(withDelay(START, withTiming(1, { duration: 320 })));

    // Then it waits for taps, wiggling now and then to invite them.
    at(SPIN_END, () => {
      ready.current = true;
      wiggle.set(idleWiggle());
      hint.set(withDelay(700, withTiming(1, { duration: 400 })));
    });
  }, [reduceMotion, at, backdrop, appear, float, angle, zoom, open, wiggle, hint, finish, reveal]);

  const unlock = useCallback(() => {
    if (opened.current) return;
    ready.current = false;
    hint.set(withTiming(0, { duration: 150 }));
    wiggle.set(withTiming(0, { duration: 80 }));
    zoom.set(withSpring(1.6, { damping: 9, stiffness: 180 }));
    open.set(withTiming(1, { duration: 90 }));
    shackle.set(withSequence(withTiming(1, { duration: 120 }), withSpring(0.75, { damping: 6, stiffness: 220 })));
    burst.set(withTiming(1, { duration: 750, easing: Easing.out(Easing.quad) }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    at(90, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined));
    // The gallery replaces the locked page under the burst, and its photos ripple in.
    at(60, reveal);
    // Clear the blur so the ripple shows, and fly past into the gallery.
    backdrop.set(withDelay(120, withTiming(0, { duration: 520 })));
    exit.set(withDelay(EXIT_AFTER, withTiming(1, { duration: DONE_AFTER - EXIT_AFTER, easing: Easing.in(Easing.cubic) })));
    at(DONE_AFTER, finish);
  }, [at, hint, wiggle, zoom, open, shackle, burst, backdrop, exit, reveal, finish]);

  // Each tap wiggles the lock; three quick ones open it.
  const onTap = useCallback(() => {
    if (!ready.current) return;
    const now = Date.now();
    const t = taps.current;
    t.count = now - t.last <= TAP_GAP ? t.count + 1 : 1;
    t.last = now;
    if (t.count >= TAPS_TO_OPEN) {
      unlock();
      return;
    }
    Haptics.impactAsync(t.count === 1 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const k = t.count; // each tap a little stronger
    wiggle.set(withSequence(
      withTiming(-7 * k, { duration: 60 }),
      withTiming(6 * k, { duration: 80 }),
      withTiming(-3 * k, { duration: 70 }),
      withTiming(0, { duration: 80 }),
      idleWiggle(),
    ));
    pulse.set(withSequence(withTiming(1.08, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 260 })));
  }, [unlock, wiggle, pulse]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));
  const lockStyle = useAnimatedStyle(() => ({
    opacity: appear.value * (1 - exit.value),
    transform: [
      { translateY: interpolate(appear.value, [0, 1], [60, 0]) + interpolate(float.value, [0, 1], [-6, 6]) * (1 - open.value) },
      { scale: (zoom.value * pulse.value * (1 + exit.value * 5)) / HD },
      { rotateZ: `${wiggle.value}deg` },
    ],
  }));
  // Shared by every slice of the lock: fade from closed to open, shackle rising.
  const closedStyle = useAnimatedStyle(() => ({ opacity: 1 - open.value }));
  const openStyle = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ translateY: -shackle.value * 10 * HD }],
  }));
  const hintStyle = useAnimatedStyle(() => ({ opacity: hint.value * (1 - exit.value) }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.15, 1], [0, 0.85, 0]),
    transform: [{ scale: interpolate(burst.value, [0, 1], [0.4, 3.2]) }],
  }));
  const ambientStyle = useAnimatedStyle(() => ({
    opacity: appear.value * 0.35 * (1 - exit.value),
    transform: [{ scale: zoom.value }],
  }));

  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      onPress={onTap}
      accessibilityRole="button"
      accessibilityLabel="Unlock memories"
      accessibilityHint="Tap three times to unlock"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={unlock}>
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]} pointerEvents="none">
        <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
      </Animated.View>
      <View style={styles.center} pointerEvents="none">
        <Animated.View style={[styles.ambient, ambientStyle]} />
        <Animated.View style={[styles.glow, glowStyle]} />
        {Array.from({ length: 10 }, (_, i) => (
          <Spark key={i} index={i} burst={burst} />
        ))}
        <Animated.View style={[styles.lock, lockStyle]}>
          {Array.from({ length: LAYERS }, (_, i) => (
            <LockLayer key={i} layer={i} angle={angle} closedStyle={closedStyle} openStyle={openStyle} />
          ))}
        </Animated.View>
        <Animated.Text style={[styles.hint, hintStyle]}>Tap to unlock</Animated.Text>
      </View>
    </Pressable>
  );
}

const FACE = '#FFFFFF';
const SIDE_BACK = '#7C7C82';
const SIDE_FRONT = '#C7C7CC';

/** One slice of the lock's thickness; the front slice is the bright face. */
function LockLayer({
  layer,
  angle,
  closedStyle,
  openStyle,
}: {
  layer: number;
  angle: SharedValue<number>;
  closedStyle: AnimatedStyle;
  openStyle: AnimatedStyle;
}) {
  const front = layer === LAYERS - 1;
  const depth = (LAYERS - 1 - layer) * DEPTH * HD; // 0 for the face
  const t = layer / (LAYERS - 1);
  const color = front ? FACE : mix(SIDE_BACK, SIDE_FRONT, t);

  const sliceStyle = useAnimatedStyle(() => {
    const rad = (angle.value * Math.PI) / 180;
    return {
      transform: [
        { perspective: 700 * HD },
        // Slices sit behind the face; turning shows them as the lock's side.
        { translateX: -depth * Math.sin(rad) },
        { rotateY: `${angle.value}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, sliceStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, closedStyle]}>
        <SymbolView name="lock.fill" size={SIZE * HD} tintColor={color} weight="bold" style={styles.symbol} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, openStyle]}>
        <SymbolView name="lock.open.fill" size={SIZE * HD} tintColor={color} weight="bold" style={styles.symbol} />
      </Animated.View>
    </Animated.View>
  );
}

/** A spark flying out from the lock as it opens. */
function Spark({ index, burst }: { index: number; burst: SharedValue<number> }) {
  const a = (index / 10) * Math.PI * 2 + (index % 2 ? 0.25 : 0);
  const reach = index % 2 ? 150 : 190;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.1, 0.8, 1], [0, 1, 0.6, 0]),
    transform: [
      { translateX: Math.cos(a) * reach * burst.value },
      { translateY: Math.sin(a) * reach * burst.value },
      { scale: interpolate(burst.value, [0, 1], [1, 0.3]) },
    ],
  }));
  return <Animated.View style={[styles.spark, style]} />;
}

type AnimatedStyle = ReturnType<typeof useAnimatedStyle>;

function mix(from: string, to: string, t: number) {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

/** A small shake every couple of seconds, forever (until replaced). */
function idleWiggle() {
  return withRepeat(
    withSequence(
      withDelay(1600, withTiming(-6, { duration: 70 })),
      withTiming(5, { duration: 90 }),
      withTiming(-3, { duration: 80 }),
      withTiming(0, { duration: 90 }),
    ),
    -1,
  );
}

const styles = StyleSheet.create({
  hint: {
    position: 'absolute',
    top: '72%',
    color: 'rgba(255,255,255,0.85)',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  lock: { width: SIZE * HD * 1.3, height: SIZE * HD * 1.3 },
  symbol: { width: SIZE * HD * 1.3, height: SIZE * HD * 1.3 },
  // Soft light: small cores with wide shadows, so there's no hard edge.
  glow: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.9)',
    boxShadow: '0 0 60px 40px rgba(255,255,255,0.7)',
  },
  ambient: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.28)',
    boxShadow: '0 0 90px 70px rgba(255,255,255,0.22)',
  },
  spark: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 0 8px 2px rgba(255,255,255,0.9)',
  },
});
