import SegmentedControlClass, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  PanResponder,
  Platform,
  PlatformColor,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration, plural } from '@/lib/format';
import { markRecapSeen, recapSeen, setRecapData } from '@/lib/recap';
import { useSession } from '@/lib/session';
import { useExportMemories, type ExportProgress } from '@/lib/use-export-memories';
import type { MediaItem, TripDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useVideoThumbnail } from '@/lib/video-thumbs';
import { setViewerItems } from '@/lib/viewer-cache';
import { previewSource } from '@/lib/media-keys';
import { useA11yPrefs } from '@/ui/a11y';
import { useLayout } from '@/ui/layout';
import { HERO_OVERLAP, TripHeroScroll } from '@/ui/trip-hero';
import { Icon, Row, Txt } from '@/ui/primitives';
import { Breathing, SkeletonGrid } from '@/ui/skeleton';
import { ErrorState, MessageState } from '@/ui/states';
import { radius, space, useTheme } from '@/ui/theme';
import { haptic, withTap } from '@/ui/haptics';

type Filter = 'all' | 'photo' | 'video' | 'liked';
const GAP = 10;
/** Filter order for swiping left / right. */
const SWIPE_ORDER: Filter[] = ['all', 'photo', 'video', 'liked'];

/** Tile aspect (height / width), clamped so very tall or wide shots stay tidy. */
function tileRatio(item: MediaItem) {
  if (!item.width || !item.height) return 1;
  return Math.min(1.5, Math.max(0.7, item.height / item.width));
}

// Set by the unlock animation as it opens: the first tiles to appear ripple in
// one after another, and the recap waits until they have.
let ripple: { tripId: string; start: number | null } | null = null;
const RIPPLE_STEP = 140;
// Waits for the unlock animation's blur to clear, so the first tiles are seen.
const RIPPLE_START = 650;
const RIPPLE_TILES = 24;
const RIPPLE_WINDOW = 1500;

export function startGalleryRipple(tripId: string) {
  ripple = { tripId, start: null };
}

/** This tile's ripple delay, or null for no ripple (any other time). */
function takeRippleDelay(tripId: string, index: number): number | null {
  if (!ripple || ripple.tripId !== tripId) return null;
  const now = Date.now();
  ripple.start ??= now;
  if (now - ripple.start > RIPPLE_WINDOW) {
    ripple = null;
    return null;
  }
  return RIPPLE_START + Math.min(index, RIPPLE_TILES) * RIPPLE_STEP;
}

/**
 * Normally just the tile. Right after an unlock, the tile with a skeleton over
 * it that dissolves on its turn (decided once per cell, so it never remounts).
 */
function RippleIn({ tripId, index, children }: { tripId: string; index: number; children: ReactNode }) {
  const [delay] = useState(() => takeRippleDelay(tripId, index));
  if (delay === null) return children;
  return (
    <View>
      {children}
      <RippleCover delay={delay} />
    </View>
  );
}

/** Pulses like a skeleton, dissolves at `delay`, then removes itself. */
function RippleCover({ delay }: { delay: number }) {
  const c = useTheme();
  const [gone, setGone] = useState(false);
  const revealed = useSharedValue(0);
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.set(withRepeat(withTiming(1, { duration: 520 }), -1, true));
    revealed.set(withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) })));
    const timer = setTimeout(() => setGone(true), delay + 450);
    return () => clearTimeout(timer);
  }, [delay, revealed, glow]);
  const cover = useAnimatedStyle(() => ({ opacity: 1 - revealed.value }));
  const shine = useAnimatedStyle(() => ({ opacity: glow.value * 0.08 }));
  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.rippleCover, { backgroundColor: c.surface }, cover]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.rippleShine, shine]} />
    </Animated.View>
  );
}

export function GalleryView({ trip, onStuckChange }: { trip: TripDetail; onStuckChange?: (stuck: boolean) => void }) {
  const router = useRouter();
  const c = useTheme();
  const { backend } = useSession();
  const { gutter, galleryColumns, width, contentWidth, regular } = useLayout();
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const { data, error, reload } = useLoad(() => backend.listMedia(trip.id), { refocusAfterMs: 5 * 60 * 1000 });

  // Hand the loaded memories to the recap; first time after the reveal, play it.
  useEffect(() => {
    if (data) setRecapData(trip, data);
    if (data && data.length > 0 && !recapSeen(trip.id)) {
      // Just unlocked: let the photos ripple in first.
      const wait = ripple?.tripId === trip.id ? RIPPLE_START + RIPPLE_TILES * RIPPLE_STEP + 700 : 0;
      const timer = setTimeout(() => {
        markRecapSeen(trip.id);
        router.push(`/trips/${trip.id}/recap`);
      }, wait);
      return () => clearTimeout(timer);
    }
  }, [data, trip, router]);
  // Selection mode for "Choose memories…" export; null when not selecting.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  // Filter's offset inside the gallery panel (below the recap card).
  const [filterY, setFilterY] = useState(0);

  const exporter = useExportMemories(trip.id);

  const items = useMemo(
    () => (data ?? []).filter((m) => filter === 'all' || (filter === 'liked' ? m.liked : m.kind === filter)),
    [data, filter],
  );
  const counts = useMemo(
    () => ({
      all: data?.length ?? 0,
      photo: data?.filter((m) => m.kind === 'photo').length ?? 0,
      video: data?.filter((m) => m.kind === 'video').length ?? 0,
      liked: data?.filter((m) => m.liked).length ?? 0,
    }),
    [data],
  );

  const gridWidth = regular ? contentWidth : width - gutter * 2;
  const columnWidth = (gridWidth - GAP * (galleryColumns - 1)) / galleryColumns;

  function open(index: number) {
    setViewerItems(trip.id, items, trip.isOwner, {
      tripName: trip.name,
      members: trip.members,
    });
    router.push(`/trips/${trip.id}/viewer?index=${index}`);
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    Haptics.selectionAsync().catch(() => undefined);
  }

  // One stable handler for every tile, so scrolling only re-renders the few
  // tiles whose visibility actually changed (tiles are memoised).
  const tileAction = useRef<(id: string, index: number) => void>(() => undefined);
  useLayoutEffect(() => {
    tileAction.current = (id, index) => {
      if (selected) toggle(id);
      else {
        haptic.tap();
        open(index);
      }
    };
  });
  const onTilePress = useCallback((id: string, index: number) => tileAction.current(id, index), []);

  // Swipe left / right anywhere on the gallery to move between the filters
  // (All → Photos → Videos → Favourites), like the segmented control.
  const [filterSwipe] = useState(() =>
    PanResponder.create({
      // Only clear sideways swipes; vertical scrolling stays with the list.
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) < 50 && Math.abs(g.vx) < 0.4) return;
        setFilter((current) => {
          const next = SWIPE_ORDER[SWIPE_ORDER.indexOf(current) + (g.dx < 0 ? 1 : -1)];
          if (!next) return current;
          haptic.select();
          return next;
        });
      },
    }),
  );


  async function saveSelected() {
    if (!selected?.size) return;
    const ok = await exporter.run(selected);
    if (ok) setSelected(null);
  }

  return (
    // No filter swiping while choosing memories to save.
    <View style={{ flex: 1 }} {...(selected ? null : filterSwipe.panHandlers)}>
      <TripHeroScroll
        trip={trip}
        onMembers={() => router.push(`/trips/${trip.id}/members`)}
        // The filter stays pinned under the header while scrolling the grid.
        stickyHeader={
          counts.all > 0 ? (
            <View style={{ width: gridWidth }}>
              <FilterBar value={filter} onChange={setFilter} />
            </View>
          ) : undefined
        }
        stickyOffset={space.lg + filterY}
        onStuckChange={onStuckChange}
        // Virtualised masonry grid: only tiles near the screen exist at all.
        list={
          data && items.length > 0
            ? {
                data: items,
                numColumns: galleryColumns,
                masonry: true,
                contentPadding: (width - gridWidth) / 2 - GAP / 2,
                keyExtractor: (m) => (m as MediaItem).id,
                getItemType: (m) => (m as MediaItem).kind,
                renderItem: ({ item, index }) => {
                  const m = item as MediaItem;
                  return (
                    <RippleIn tripId={trip.id} index={index}>
                    <View style={{ padding: GAP / 2 }}>
                      <Tile
                        item={m}
                        width={columnWidth}
                        selected={selected ? selected.has(m.id) : undefined}
                        index={index}
                        onPress={onTilePress}
                      />
                    </View>
                    </RippleIn>
                  );
                },
              }
            : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
          />
        }
        contentContainerStyle={{ alignItems: 'center', paddingBottom: 120 }}>
        {/* Rounded panel that slides over the bottom of the banner (grid follows it). */}
        <View style={[styles.panel, { width, backgroundColor: c.background }]}>
          <View style={{ width: gridWidth, gap: space.lg, alignSelf: 'center' }}>
            {counts.all > 0 ? (
              <>
                <RecapCard total={counts.all} onPress={() => router.push(`/trips/${trip.id}/recap`)} />
                {/* Measured so the pinned copy appears exactly when this one reaches the header. */}
                <View onLayout={(e) => setFilterY(e.nativeEvent.layout.y)}>
                  <FilterBar value={filter} onChange={setFilter} />
                </View>
              </>
            ) : null}

            {!data ? (
              // The cover stays put while memories load; only this area waits.
              <View style={{ minHeight: 320 }}>
                {error ? (
                  <ErrorState message={error} onRetry={reload} />
                ) : (
                  <SkeletonGrid columns={galleryColumns} width={gridWidth} gap={GAP} />
                )}
              </View>
            ) : items.length === 0 ? (
              <View style={{ minHeight: 320 }}>
                <MessageState
                  icon="photo.on.rectangle.angled"
                  title={
                    counts.all === 0 ? 'No memories in this event' : filter === 'liked' ? 'No favourites yet' : 'Nothing here'
                  }
                  message={
                    counts.all === 0
                      ? 'Nobody added photos or videos before the event ended.'
                      : filter === 'liked'
                        ? 'Tap the heart on a photo or video to add it here.'
                        : 'Try another filter.'
                  }
                />
              </View>
            ) : null}
          </View>
        </View>
      </TripHeroScroll>

      {counts.all > 0 ? (
        <ExportBar
          progress={exporter.progress}
          selectedCount={selected ? selected.size : null}
          allSelected={!!selected && items.length > 0 && items.every((m) => selected.has(m.id))}
          onExport={() => setSelected(new Set())}
          onToggleAll={() =>
            setSelected((prev) => (prev && items.every((m) => prev.has(m.id)) ? new Set() : new Set(items.map((m) => m.id))))
          }
          onCancel={() => setSelected(null)}
          onSave={saveSelected}
        />
      ) : null}
    </View>
  );
}

const glassSupported = Platform.OS === 'ios' && isGlassEffectAPIAvailable();

/** White Liquid Glass pill (solid white fallback) for the floating export controls. */
function GlassPill({ children }: { children: React.ReactNode }) {
  const { reduceTransparency } = useA11yPrefs();
  return glassSupported && !reduceTransparency ? (
    <GlassView glassEffectStyle="regular" tintColor="rgba(255,255,255,0.9)" isInteractive style={styles.exportPill}>
      {children}
    </GlassView>
  ) : (
    <View style={[styles.exportPill, styles.exportFallback]}>{children}</View>
  );
}

/**
 * Floating export control. "Export memories" switches the gallery into
 * selection mode, where the bar becomes ✕ · Select all · Save N.
 */
function ExportBar({
  progress,
  selectedCount,
  allSelected,
  onExport,
  onToggleAll,
  onCancel,
  onSave,
}: {
  progress: ExportProgress;
  selectedCount: number | null;
  allSelected: boolean;
  onExport: () => void;
  onToggleAll: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const busy = progress !== null;
  const dark = '#0E0F10';
  const press = ({ pressed }: { pressed: boolean }) => ({
    transform: [{ scale: pressed ? 0.96 : 1 }],
  });

  let content: React.ReactNode;
  if (busy) {
    const label = progress.total ? `Saving ${progress.done} of ${progress.total}…` : 'Preparing…';
    content = (
      <View accessible accessibilityLabel={label} style={{ alignSelf: 'center' }}>
        <GlassPill>
          <Row gap={space.sm} style={styles.exportInner}>
            <Breathing active>
              <Txt variant="headline" style={{ color: dark }}>
                {label}
              </Txt>
            </Breathing>
          </Row>
        </GlassPill>
      </View>
    );
  } else if (selectedCount !== null) {
    content = (
      // ✕ on the left, Select all centred, Save on the right.
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: gutter }}>
        <Pressable onPress={withTap(onCancel)} accessibilityRole="button" accessibilityLabel="Cancel selection" style={press}>
          <GlassPill>
            <View style={styles.exportRound}>
              <Icon name="xmark" size={22} color={dark} weight="semibold" />
            </View>
          </GlassPill>
        </Pressable>
        <Pressable onPress={withTap(onToggleAll)} accessibilityRole="button" style={press}>
          <GlassPill>
            <Row style={styles.exportCompact}>
              <Txt variant="headline" style={{ color: dark }}>
                {allSelected ? 'Deselect all' : 'Select all'}
              </Txt>
            </Row>
          </GlassPill>
        </Pressable>
        <Pressable
          onPress={withTap(onSave)}
          disabled={selectedCount === 0}
          accessibilityRole="button"
          accessibilityLabel={selectedCount ? `Save ${plural(selectedCount, 'memory', 'memories')} to Photos` : 'Save to Photos'}
          style={(state) => [press(state), { opacity: selectedCount === 0 ? 0.55 : 1 }]}>
          <GlassPill>
            <View style={styles.exportRound}>
              <Icon name="square.and.arrow.down" size={28} color={dark} weight="semibold" />
            </View>
          </GlassPill>
        </Pressable>
      </Row>
    );
  } else {
    content = (
      // Round button bottom-right, same size and style as the locked page's camera button.
      <Pressable
        onPress={withTap(onExport)}
        accessibilityRole="button"
        accessibilityLabel="Export memories"
        style={({ pressed }) => [
          styles.exportRoundButton,
          {
            right: gutter,
            backgroundColor: c.text,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
        ]}>
        <Icon name="square.and.arrow.down" size={28} color={c.background} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.exportWrap, { bottom: Math.max(insets.bottom, space.lg) + space.sm }]} pointerEvents="box-none">
      {content}
    </View>
  );
}

// The package's mixin class typing doesn't satisfy React 19's JSX types; the runtime component is fine.
const SegmentedControl = SegmentedControlClass as unknown as ComponentType<SegmentedControlProps>;

/** Entry point to the trip recap (also plays once automatically after the reveal). */
function RecapCard({ total, onPress }: { total: number; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Watch event recap"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.recap, { backgroundColor: c.surface, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name="play.circle.fill" size={40} color={c.text} />
      <View style={{ flex: 1 }}>
        <Txt variant="headline">Event recap</Txt>
        <Txt variant="footnote" tone="secondary" numberOfLines={1}>
          {plural(total, 'memory', 'memories')}
        </Txt>
      </View>
    </Pressable>
  );
}

/** Matches the locked page's camera button. */
const BUTTON_SIZE = 68;

const segments: Filter[] = ['all', 'photo', 'video'];
const SEGMENT_TRACK = Platform.OS === 'ios' ? PlatformColor('tertiarySystemFill') : 'rgba(118,118,128,0.24)';
// iOS draws the selected segment as systemGray2 in dark mode and white in light mode.
const SEGMENT_SELECTED_DARK = Platform.OS === 'ios' ? PlatformColor('systemGray2') : '#636366';

/**
 * Native UISegmentedControl (Liquid Glass on iOS 26) for All / Photos / Videos,
 * plus a round heart button beside it for Favourites.
 */
function FilterBar({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const c = useTheme();
  const favourites = value === 'liked';
  return (
    <View style={styles.filterRow}>
      <View style={{ flex: 1 }}>
        <SegmentedControl
          values={['All', 'Photos', 'Videos']}
          // No segment highlighted while Favourites is on.
          selectedIndex={favourites ? -1 : segments.indexOf(value)}
          onChange={(e) => {
            haptic.select();
            onChange(segments[e.nativeEvent.selectedSegmentIndex] ?? 'all');
          }}
          appearance={c.scheme}
          accessibilityLabel="Filter memories"
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Favourites"
        accessibilityState={{ selected: favourites }}
        onPress={() => {
          haptic.select();
          onChange(favourites ? 'all' : 'liked');
        }}
        // Off: the segmented control's track colour. On: its selected-segment colour.
        style={({ pressed }) => [
          styles.heart,
          {
            backgroundColor: favourites ? (c.scheme === 'dark' ? SEGMENT_SELECTED_DARK : '#FFFFFF') : SEGMENT_TRACK,
            opacity: pressed ? 0.7 : 1,
          },
        ]}>
        <Icon name={favourites ? 'heart.fill' : 'heart'} size={17} color={c.text} />
      </Pressable>
    </View>
  );
}

const Tile = memo(function Tile({
  item,
  width,
  selected,
  index,
  onPress,
}: {
  item: MediaItem;
  width: number;
  index: number;
  /** undefined = not selecting; otherwise whether this tile is chosen. */
  selected?: boolean;
  onPress: (id: string, index: number) => void;
}) {
  const c = useTheme();
  // Small server preview when there is one; otherwise the photo itself or a
  // first frame made on this device (older memories).
  const localFrame = useVideoThumbnail(item, !item.thumbUrl);
  const source = previewSource(item, localFrame);
  const label = `${item.kind === 'video' ? `Video, ${formatDuration(item.durationMs)}` : 'Photo'} by ${item.isMine ? 'you' : item.uploaderName}`;

  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'imagebutton' : 'checkbox'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      accessibilityLabel={label}
      onPress={() => onPress(item.id, index)}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <View
        style={[
          styles.tile,
          {
            width,
            height: width * tileRatio(item),
            backgroundColor: c.surface,
          },
        ]}>
        {item.sampleColors ? (
          <LinearGradient colors={item.sampleColors} style={StyleSheet.absoluteFill} />
        ) : source ? (
          <Image
            source={source}
            recyclingKey={item.id}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            // No fade: recycled cells must show their (cached) image at once.
            transition={0}
            cachePolicy="memory-disk"
            priority="high"
          />
        ) : null}
        {selected !== undefined ? (
          <>
            {!selected ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.18)' }]} /> : null}
            <View style={[styles.check, selected ? styles.checkOn : styles.checkOff]}>
              {selected ? <Icon name="checkmark" size={13} color="#fff" weight="bold" /> : null}
            </View>
          </>
        ) : null}
        {item.kind === 'video' ? (
          <View style={styles.duration}>
            <Txt variant="caption" style={{ color: '#fff', fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.3}>
              {formatDuration(item.durationMs, true)}
            </Txt>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  recap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
  },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  heart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    borderTopLeftRadius: HERO_OVERLAP,
    borderTopRightRadius: HERO_OVERLAP,
    paddingTop: space.lg,
  },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  checkOn: { backgroundColor: '#0A84FF' },
  checkOff: { backgroundColor: 'rgba(0,0,0,0.25)' },
  exportWrap: { position: 'absolute', left: 0, right: 0 },
  // Same size as the ✕ / Save buttons shown in selection mode.
  // All export controls share the locked page's 68 pt button size.
  exportRoundButton: {
    position: 'absolute',
    bottom: 0,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportRound: { width: BUTTON_SIZE, height: BUTTON_SIZE, alignItems: 'center', justifyContent: 'center' },
  // Fixed width so it doesn't jump between "Select all" and "Deselect all".
  exportCompact: { width: 200, minHeight: BUTTON_SIZE, justifyContent: 'center' },
  exportPill: { borderRadius: radius.pill, overflow: 'hidden' },
  exportInner: { paddingHorizontal: space.xl, minHeight: BUTTON_SIZE },
  exportFallback: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tile: { borderRadius: 14, overflow: 'hidden' },
  // Same inset and corners as a tile (its cell has GAP / 2 padding).
  rippleShine: { backgroundColor: '#FFFFFF' },
  rippleCover: { position: 'absolute', top: GAP / 2, left: GAP / 2, right: GAP / 2, bottom: GAP / 2, borderRadius: 14, overflow: 'hidden' },
  duration: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
});
