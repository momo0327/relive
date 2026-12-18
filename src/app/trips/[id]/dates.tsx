import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { friendlyError } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { markTripStale, refreshTripList } from '@/lib/trip-list';
import type { TripDetail } from '@/lib/types';
import { Button } from '@/ui/primitives';
import { SheetLayout } from '@/ui/sheet-layout';
import { LoadingState } from '@/ui/states';
import { addDays, startOfDay, TripDatesForm, tripDateInfo } from '@/ui/trip-dates';

const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

/** Organizer changes a locked trip's dates, with the same pickers as creating it. */
export default function TripDates() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { backend } = useSession();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [start, setStart] = useState(() => startOfDay(new Date()));
  const [end, setEnd] = useState(() => startOfDay(new Date()));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend
      .getTrip(id)
      .then((t) => {
        setTrip(t);
        setStart(startOfDay(t.startsAt));
        // The last day is the one before the reveal.
        setEnd(startOfDay(new Date(t.unlocksAt.getTime() - 1)));
      })
      .catch((e) => {
        Alert.alert('Couldn’t load event', friendlyError(e));
        router.back();
      });
  }, [backend, id, router]);

  if (!trip) return <LoadingState label="Loading event" />;

  const lastDay = startOfDay(new Date(trip.unlocksAt.getTime() - 1));
  const { unlocksAt, problem } = tripDateInfo(start, end);
  const startChanged = !sameDay(start, trip.startsAt);
  const endChanged = !sameDay(end, lastDay);
  const today = startOfDay(new Date());
  const originalStart = startOfDay(trip.startsAt);
  const thirtyDaysAgo = addDays(today, -30);

  async function save() {
    if (problem || (!startChanged && !endChanged)) return;
    setSaving(true);
    try {
      // Unchanged days keep their exact original time.
      await backend.setTripDates(id, startChanged ? start : trip!.startsAt, endChanged ? unlocksAt : trip!.unlocksAt);
      markTripStale(id);
      refreshTripList();
      router.dismissTo(`/trips/${id}`);
    } catch (e) {
      Alert.alert('Couldn’t change dates', friendlyError(e));
      setSaving(false);
    }
  }

  return (
    <SheetLayout
      footer={<Button title="Save" onPress={save} loading={saving} disabled={!!problem || (!startChanged && !endChanged)} />}>
      <TripDatesForm
        start={start}
        end={end}
        onStartChange={setStart}
        onEndChange={setEnd}
        earliestStart={originalStart < thirtyDaysAgo ? originalStart : thirtyDaysAgo}
      />
    </SheetLayout>
  );
}
