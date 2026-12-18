import { Stack, useLocalSearchParams, usePreventZoomTransitionDismissal, useRoute, useRouter } from 'expo-router';
import { useNavigationState } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';

import { formatTripDates } from '@/lib/format';
import { useSession } from '@/lib/session';
import { takeTripStale, withLocalCover } from '@/lib/trip-list';
import { getTripPreview } from '@/lib/trip-preview';
import { useLoad } from '@/lib/use-load';
import { GalleryView, startGalleryRipple } from '@/screens/gallery';
import { LockedTripView } from '@/screens/locked-trip';
import { ErrorState, LoadingState } from '@/ui/states';
import { withTap } from '@/ui/haptics';
import { Txt } from '@/ui/primitives';
import { hasSeenUnlock, UnlockReveal } from '@/ui/unlock-reveal';
import { useTheme } from '@/ui/theme';

const noop = () => undefined;

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const route = useRoute();
  // Whether this page is the bottom of its stack (opened with nothing under it,
  // e.g. from an invite link), following the stack's live state. Right after
  // signing in, the first render can still see the stack from before this page
  // was pushed; "not in the stack yet" must not count as alone, or a second
  // back button flashes in and the first back loses its zoom.
  const isBottom = useNavigationState((state) => state.routes.findIndex((r) => r.key === route.key) === 0);
  const { backend } = useSession();
  // Swipe-to-close (the card zooming back) only from the top of the page (the
  // cover banner): swipe down or across there to close. Swipes in the gallery
  // below change filters instead.
  const insets = useSafeAreaInsets();
  usePreventZoomTransitionDismissal({ unstable_dismissalBoundsRect: { maxY: insets.top + CLOSE_AREA_HEIGHT } });
  const c = useTheme();
  // Once the gallery filter is pinned, the header sits on the page colour instead of the photo.
  const [stuck, setStuck] = useState(false);
  const { data: loaded, error, reload } = useLoad(() => backend.getTrip(id), {
    refocusAfterMs: 60_000,
    stale: () => takeTripStale(id),
  });
  // Until the details arrive, draw from the home card's data so the zoom
  // transition lands on the cover, not a loading screen.
  const [preview] = useState(() => getTripPreview(id));
  const trip = loaded ? withLocalCover(loaded) : preview;
  // The unlock animation, the first time this trip is opened revealed on this phone.
  const [seenUnlock] = useState(() => hasSeenUnlock(id));
  const [unlockDone, setUnlockDone] = useState(false);
  const [unlockOpened, setUnlockOpened] = useState(false);
  const playUnlock = loaded?.status === 'revealed' && !seenUnlock && !unlockDone;
  // Until the lock opens, a just-unlocked trip still shows its locked page.
  const showLocked = trip?.status !== 'revealed' || (!seenUnlock && !unlockOpened);
  const polls = useRef(0);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
  }, []);

  // The countdown hit zero on our clock. Ask the server, which decides; if it
  // still says locked (clock skew), check again a few times.
  const onCountdownElapsed = useCallback(() => {
    polls.current = 0;
    const check = async () => {
      await reload();
      polls.current += 1;
      if (polls.current < 6) pollTimer.current = setTimeout(check, 5000);
    };
    check();
  }, [reload]);

  useEffect(() => {
    if (trip?.status === 'revealed' && pollTimer.current) clearTimeout(pollTimer.current);
  }, [trip?.status]);

  const header = (
    <Stack.Screen
      options={{
        title: trip?.name ?? '',
        // Name and dates as the header's own title: iOS keeps it crisp, whereas
        // anything of ours drawn behind the bar gets faded by the iOS 26 edge effect.
        headerTitle: trip
          ? () => (
              <View style={{ alignItems: 'center' }} accessible accessibilityRole="header">
                <Txt numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color: stuck ? c.text : '#fff', fontSize: 17, fontWeight: '700' }}>
                  {trip.name}
                </Txt>
                <Txt variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.3} tone="secondary" style={stuck ? undefined : { color: 'rgba(255,255,255,0.85)' }}>
                  {formatTripDates(trip.startsAt, trip.unlocksAt)}
                </Txt>
              </View>
            )
          : () => null,
      }}
    />
  );
  // Opened with nothing underneath (e.g. from an invite link): still offer a way
  // home, as a native header button like the options button.
  const backHome = !isBottom ? null : (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button icon="chevron.left" accessibilityLabel="Back to events" onPress={withTap(() => router.replace('/'))} />
    </Stack.Toolbar>
  );

  if (!trip) {
    return (
      <>
        {header}
        {backHome}
        {error ? <ErrorState message={error} onRetry={reload} /> : <LoadingState label="Loading event" />}
      </>
    );
  }

  return (
    <>
      {header}
      {backHome}
      {/* Native header item, drawn with Liquid Glass on iOS 26. */}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="ellipsis"
          accessibilityLabel="Event options"
          onPress={withTap(() => router.push(`/trips/${id}/options`))}
        />
      </Stack.Toolbar>
      {!showLocked ? (
        <GalleryView trip={trip} onStuckChange={setStuck} />
      ) : (
        <LockedTripView
          trip={trip}
          onReload={reload}
          onCountdownElapsed={trip.status === 'revealed' ? noop : onCountdownElapsed}
        />
      )}
      {playUnlock ? (
        <UnlockReveal
          tripId={id}
          onOpen={() => {
            startGalleryRipple(id);
            setUnlockOpened(true);
          }}
          onDone={() => setUnlockDone(true)}
        />
      ) : null}
    </>
  );
}

/** Height below the status bar where a swipe closes the trip (the cover banner). */
const CLOSE_AREA_HEIGHT = 300;
