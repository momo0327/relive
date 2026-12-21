import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { friendlyError } from '@/lib/errors';
import { cacheInvite } from '@/lib/invite-link';
import { useSession } from '@/lib/session';
import { editTripList, refreshTripList } from '@/lib/trip-list';
import type { Member } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { chooseReportReason } from '@/screens/report';
import { showActions } from '@/ui/action-sheet';
import { Avatar } from '@/ui/avatar';
import { Txt } from '@/ui/primitives';
import { SettingsCard, SettingsRow } from '@/ui/settings-row';
import { SheetLayout } from '@/ui/sheet-layout';
import { Skeleton } from '@/ui/skeleton';
import { ErrorState } from '@/ui/states';
import { space, useTheme } from '@/ui/theme';

export default function TripOptions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { backend } = useSession();
  const { data: trip, error, reload } = useLoad(() => backend.getTrip(id));

  if (!trip) {
    return error ? (
      <ErrorState message={error} onRetry={reload} />
    ) : (
      <OptionsSkeleton />
    );
  }

  async function attempt(fn: () => Promise<unknown>, failure: string) {
    try {
      await fn();
      return true;
    } catch (e) {
      Alert.alert(failure, friendlyError(e));
      return false;
    }
  }

  function memberActions(member: Member) {
    if (member.isMe) return;
    const actions = [
      {
        text: member.blocked ? `Unblock ${member.displayName}` : `Block ${member.displayName}`,
        destructive: !member.blocked,
        onPress: () => {
          if (member.blocked) {
            attempt(() => backend.setBlocked(member.userId, false), 'Couldn’t unblock').then(reload);
            return;
          }
          Alert.alert(
            `Block ${member.displayName}?`,
            'You won’t see their photos or videos in any event you share. They aren’t notified.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Block', style: 'destructive', onPress: () => attempt(() => backend.setBlocked(member.userId, true), 'Couldn’t block').then(reload) },
            ],
          );
        },
      },
      {
        text: `Report ${member.displayName}`,
        onPress: () =>
          chooseReportReason(async (reason) => {
            if (await attempt(() => backend.report({ tripId: id, userId: member.userId, reason }), 'Couldn’t send report')) {
              Alert.alert('Report sent', 'Thanks. We review reports within 24 hours.');
            }
          }),
      },
    ];
    if (trip?.isOwner) {
      actions.push({
        text: 'Remove from event',
        destructive: true,
        onPress: () =>
          Alert.alert(
            `Remove ${member.displayName}?`,
            'They lose access to this event, everything they added to it is permanently deleted, and they can’t rejoin.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => attempt(() => backend.removeMember(id, member.userId), 'Couldn’t remove').then(reload) },
            ],
          ),
      });
    }
    showActions(member.displayName, actions);
  }

  function leave() {
    const ownerNote = trip?.isOwner
      ? trip.members.length > 1
        ? ' You’re the organizer, so another member will take over.'
        : ' You’re the only member, so the event will be deleted.'
      : '';
    Alert.alert(
      'Leave this event?',
      `Everything you added to “${trip?.name}” will be permanently deleted, and you’ll lose access to the shared gallery.${ownerNote}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave event',
          style: 'destructive',
          onPress: () => {
            // Gone from the list at once; if the server refuses, it comes back.
            editTripList((trips) => trips.filter((t) => t.id !== id));
            router.dismissTo('/');
            backend
              .leaveTrip(id)
              .then(() => cacheInvite(id, null))
              .catch((e) => {
                Alert.alert('Couldn’t leave event', friendlyError(e));
                refreshTripList();
              });
          },
        },
      ],
    );
  }

  function deleteTrip() {
    Alert.alert('Delete this event for everyone?', 'All members lose access and every photo and video is permanently deleted. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete event',
        style: 'destructive',
        onPress: () => {
          // Gone from the list at once; if the server refuses, it comes back.
          editTripList((trips) => trips.filter((t) => t.id !== id));
          router.dismissTo('/');
          backend
            .deleteTrip(id)
            .then(() => cacheInvite(id, null))
            .catch((e) => {
              Alert.alert('Couldn’t delete event', friendlyError(e));
              refreshTripList();
            });
        },
      },
    ]);
  }

  return (
    <SheetLayout
      bottom={
        <SettingsCard>
          <SettingsRow icon="rectangle.portrait.and.arrow.right" label="Leave event" destructive last={!trip.isOwner} onPress={leave} />
          {trip.isOwner ? (
            <SettingsRow icon="trash" label="Delete event for everyone" destructive chevron last onPress={deleteTrip} />
          ) : null}
        </SettingsCard>
      }>
      <View style={{ gap: space.sm }}>
        <Txt variant="footnote" tone="secondary" style={styles.caption}>
          MEMBERS · {trip.members.length}
        </Txt>
        <SettingsCard>
          {trip.members.map((m, i) => {
            const name = m.isMe ? (m.displayName === 'You' ? 'You' : `${m.displayName} (you)`) : m.displayName;
            return (
              <SettingsRow
                key={m.userId}
                leading={<Avatar id={m.userId} name={m.displayName} url={m.avatarUrl} color={m.avatarColor} size={36} />}
                label={name}
                detail={
                  m.blocked ? (
                    <Txt variant="footnote" tone="danger">
                      Blocked
                    </Txt>
                  ) : m.role === 'owner' ? (
                    <Txt variant="footnote" tone="secondary">
                      Organizer
                    </Txt>
                  ) : null
                }
                chevron={!m.isMe}
                last={i === trip.members.length - 1}
                onPress={m.isMe ? undefined : () => memberActions(m)}
                accessibilityHint="Block, report or remove"
              />
            );
          })}
        </SettingsCard>
        <Txt variant="footnote" tone="tertiary" style={styles.caption}>
          Tap a member to block, report, or {trip.isOwner ? 'remove them' : 'ask us to review them'}. Blocking hides their
          memories from you only.
        </Txt>
      </View>

      {trip.isOwner || trip.status !== 'revealed' ? (
        <SettingsCard>
          {trip.isOwner ? (
            <SettingsRow
              icon="pencil"
              label="Edit name & cover"
              chevron
              last={trip.status === 'revealed'}
              onPress={() => {
                // Opens as a page over the trip, not inside this sheet.
                router.dismissTo(`/trips/${id}`);
                router.push(`/trips/${id}/edit`);
              }}
            />
          ) : null}
          {trip.isOwner && trip.status !== 'revealed' ? (
            <SettingsRow icon="calendar" label="Change dates" chevron onPress={() => router.push(`/trips/${id}/dates`)} />
          ) : null}
          {trip.status !== 'revealed' ? (
            <SettingsRow icon="link" label="Invite friends" chevron last onPress={() => router.push(`/trips/${id}/invite`)} />
          ) : null}
        </SettingsCard>
      ) : null}
    </SheetLayout>
  );
}

/**
 * While loading: the sheet's own layout as rippling placeholders: the members
 * caption and rows, the note under them, the event actions, then Leave event.
 */
function OptionsSkeleton() {
  const c = useTheme();
  const bar = { backgroundColor: c.background };
  const row = (key: number, order: number, lead: 'avatar' | 'icon', labelWidth: number, divider: boolean) => (
    <View key={key} style={[styles.skeletonRow, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
      {lead === 'avatar' ? (
        <Skeleton width={36} height={36} rounded={18} order={order} style={bar} />
      ) : (
        <Skeleton width={22} height={22} rounded={6} order={order} style={bar} />
      )}
      <Skeleton width={labelWidth} height={16} rounded={6} order={order} style={bar} />
    </View>
  );
  return (
    <SheetLayout
      bottom={<View style={[styles.skeletonCard, { backgroundColor: c.surface }]}>{row(0, 7, 'icon', 110, false)}</View>}>
      <View style={{ gap: space.sm }} accessible accessibilityLabel="Loading event options">
        <Skeleton width={96} height={12} rounded={5} order={0} style={styles.caption} />
        <View style={[styles.skeletonCard, { backgroundColor: c.surface }]}>
          {[150, 110, 130].map((w, i) => row(i, i + 1, 'avatar', w, i > 0))}
        </View>
        <View style={[styles.caption, { gap: 6 }]}>
          <Skeleton width="92%" height={11} rounded={5} order={4} />
          <Skeleton width="60%" height={11} rounded={5} order={4} />
        </View>
      </View>
      <View style={[styles.skeletonCard, { backgroundColor: c.surface }]}>
        {[140, 120, 110].map((w, i) => row(i, i + 5, 'icon', w, i > 0))}
      </View>
    </SheetLayout>
  );
}

const styles = StyleSheet.create({
  caption: { paddingHorizontal: space.lg },
  skeletonCard: { borderRadius: 24, overflow: 'hidden' },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.lg },
});
