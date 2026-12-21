import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/lib/session';
import { useLoad } from '@/lib/use-load';
import { Avatar } from '@/ui/avatar';
import { useLayout } from '@/ui/layout';
import { Button, Txt } from '@/ui/primitives';
import { Skeleton } from '@/ui/skeleton';
import { ErrorState } from '@/ui/states';
import { radius, space, useTheme } from '@/ui/theme';

const AVATAR = 40;
const ROW = 60;

/** Everyone in the event, opened by tapping the avatars on the event page; Invite opens the invite sheet. */
export default function Members() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { readableWidth, height } = useLayout();
  const { backend } = useSession();
  const { data: trip, error, reload } = useLoad(() => backend.getTrip(id));

  if (!trip) return error ? <ErrorState message={error} onRetry={reload} /> : <MembersSkeleton />;

  const count = trip.members.length;
  // Invites close when the event is revealed, as in Event Options.
  const canInvite = trip.status !== 'revealed';
  // The sheet fits its content; a long list scrolls instead of growing past the screen.
  const listMax = Math.max(ROW * 3, height * 0.5);

  function invite() {
    router.dismiss();
    router.push(`/trips/${id}/invite`);
  }

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]}>
      <View style={{ width: readableWidth, gap: space.lg }}>
        <View style={{ alignItems: 'center', gap: space.xs }}>
          <Txt variant="title2" style={{ fontWeight: '700', textAlign: 'center' }} accessibilityRole="header">
            Members
          </Txt>
          <Txt variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            {count === 1 ? `Just you in ${trip.name} so far.` : `${count} people in ${trip.name}.`}
          </Txt>
        </View>

        <ScrollView
          style={[styles.list, { backgroundColor: c.surface, maxHeight: listMax }]}
          scrollEnabled={count * ROW > listMax}
          showsVerticalScrollIndicator={false}>
          {trip.members.map((m, i) => {
            const name = m.isMe ? (m.displayName && m.displayName !== 'You' ? `${m.displayName} (you)` : 'You') : m.displayName;
            const role = m.role === 'owner' ? 'Organizer' : null;
            return (
              <View
                key={m.userId}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}
                accessible
                accessibilityLabel={[name, role, m.blocked ? 'Blocked' : null].filter(Boolean).join(', ')}>
                <Avatar id={m.userId} name={m.displayName || '?'} url={m.avatarUrl} color={m.avatarColor} size={AVATAR} />
                <Txt variant="body" numberOfLines={1} style={{ flex: 1 }}>
                  {name}
                </Txt>
                {m.blocked ? (
                  <Txt variant="footnote" tone="danger">
                    Blocked
                  </Txt>
                ) : role ? (
                  <Txt variant="footnote" tone="secondary">
                    {role}
                  </Txt>
                ) : null}
              </View>
            );
          })}
        </ScrollView>

        {canInvite ? <Button title="Invite friends" icon="person.fill.badge.plus" onPress={invite} /> : null}
      </View>
    </View>
  );
}

/** While loading: the sheet's own layout (title, member rows, button) as rippling placeholders. */
function MembersSkeleton() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { readableWidth } = useLayout();
  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]} accessible accessibilityLabel="Loading members">
      <View style={{ width: readableWidth, gap: space.lg }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Skeleton width={140} height={26} rounded={8} order={0} />
          <Skeleton width={200} height={16} rounded={6} order={1} />
        </View>
        <View style={[styles.list, { backgroundColor: c.surface }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
              <Skeleton width={AVATAR} height={AVATAR} rounded={AVATAR / 2} order={i + 1} style={{ backgroundColor: c.background }} />
              <Skeleton width={[140, 110, 125][i]} height={16} rounded={6} order={i + 1} style={{ backgroundColor: c.background }} />
            </View>
          ))}
        </View>
        <Skeleton width="100%" height={52} rounded={radius.pill} order={4} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.xxl },
  list: { borderRadius: radius.lg, flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: ROW, paddingHorizontal: space.lg },
});
