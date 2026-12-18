import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { friendlyError } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { markTripStale, refreshTripList } from '@/lib/trip-list';
import { getTripPreview } from '@/lib/trip-preview';
import type { TripDetail } from '@/lib/types';
import { type Cover, CoverPicker, coverPreviewUri, coverUploadUri } from '@/ui/cover-picker';
import { useLayout } from '@/ui/layout';
import { Button, Txt } from '@/ui/primitives';
import { SheetLayout } from '@/ui/sheet-layout';
import { LoadingState } from '@/ui/states';
import { radius, space, useTheme } from '@/ui/theme';
import { TripPoster } from '@/ui/trip-poster';

const NAME_MAX = 40;

/**
 * Organizer edits the trip's name and cover: a live preview of the card on
 * top, then the same cover choices as creating a trip (library, Unsplash, colours).
 */
export default function EditTrip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useTheme();
  const { readableWidth } = useLayout();
  const { backend, mode } = useSession();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [name, setName] = useState('');
  // Null until a new cover is picked; the current one stays until then.
  const [cover, setCover] = useState<Cover | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend
      .getTrip(id)
      .then((t) => {
        setTrip(t);
        setName(t.name);
      })
      .catch((e) => {
        Alert.alert('Couldn’t load event', friendlyError(e));
        router.back();
      });
  }, [backend, id, router]);

  if (!trip) return <LoadingState label="Loading event" />;

  const trimmed = name.trim();
  const changed = trimmed !== trip.name || cover !== null;
  const previewUri = coverPreviewUri(cover) ?? trip.coverUrl;
  const previewTone = cover ? (cover.kind === 'library' ? cover.tone : 'dark') : trip.coverTone;
  // Same size as the card on the home screen, so it looks exactly the same.
  const posterWidth = readableWidth;

  async function save() {
    if (!trimmed || !changed) return;
    setSaving(true);
    try {
      await backend.updateTrip(id, {
        name: trimmed !== trip!.name ? trimmed : undefined,
        coverUri: cover ? await coverUploadUri(cover) : undefined,
      });
      markTripStale(id);
      refreshTripList();
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t save changes', friendlyError(e));
      setSaving(false);
    }
  }

  return (
    <SheetLayout footer={<Button title="Save" onPress={save} loading={saving} disabled={!trimmed || !changed} />}>
      {/* The card as everyone will see it on their home screen. */}
      <View style={{ alignItems: 'center' }}>
        <View accessible accessibilityLabel={`Card preview: ${trimmed || 'your event'}`} style={styles.shadow}>
          <TripPoster
            name={trimmed || 'Your event'}
            coverUrl={previewUri}
            coverKey={cover ? previewUri : trip.coverKey}
            tone={previewTone}
            seed={trip.id}
            createdAt={trip.createdAt ?? getTripPreview(id)?.createdAt ?? null}
            style={{ width: posterWidth, borderRadius: radius.lg }}
          />
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="footnote" tone="secondary" nativeID="trip-name-label" style={styles.label}>
          NAME
        </Txt>
        <View style={[styles.field, { backgroundColor: c.surface }]}>
          <TextInput
            value={name}
            onChangeText={(t) => setName(t.slice(0, Math.max(NAME_MAX, trip.name.length)))}
            placeholder="Summer in Lisbon"
            placeholderTextColor={c.textTertiary}
            returnKeyType="done"
            accessibilityLabelledBy="trip-name-label"
            style={[styles.input, { color: c.text }]}
          />
          <Txt variant="subhead" tone="tertiary" style={{ fontVariant: ['tabular-nums'] }}>
            {name.length}/{NAME_MAX}
          </Txt>
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="footnote" tone="secondary" style={styles.label}>
          COVER
        </Txt>
        <CoverPicker cover={cover} onCover={setCover} unsplashEnabled={mode === 'live'} query={trip.name} />
      </View>
    </SheetLayout>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: radius.lg,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  label: { paddingHorizontal: space.lg },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.xl,
    paddingHorizontal: space.xl,
    minHeight: 64,
  },
  input: { flex: 1, fontSize: 20, fontWeight: '600', paddingVertical: space.md },
});
