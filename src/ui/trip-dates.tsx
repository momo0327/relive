import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, StyleSheet, View } from 'react-native';

import { formatRevealMoment, plural } from '@/lib/format';
import { haptic } from './haptics';
import { Icon, Txt } from './primitives';
import { radius, space, useTheme } from './theme';

const DAY = 24 * 60 * 60 * 1000;
export const MAX_TRIP_DAYS = 62;

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Reveal moment, length and any problem for a first and last day. */
export function tripDateInfo(start: Date, end: Date) {
  const unlocksAt = addDays(end, 1); // midnight after the last day, device time zone
  const days = Math.round((unlocksAt.getTime() - start.getTime()) / DAY);
  const problem =
    end < start
      ? 'The event can’t end before it starts.'
      : days > MAX_TRIP_DAYS
        ? `Events can last up to ${MAX_TRIP_DAYS} days.`
        : null;
  return { unlocksAt, days, problem };
}

/**
 * The trip's dates: when memories unlock (first, so it's always in view), then
 * the first and last day. Used when creating a trip and when changing its dates.
 */
export function TripDatesForm({
  start,
  end,
  onStartChange,
  onEndChange,
  earliestStart,
}: {
  start: Date;
  end: Date;
  onStartChange: (d: Date) => void;
  onEndChange: (d: Date) => void;
  earliestStart: Date;
}) {
  const c = useTheme();
  const today = startOfDay(new Date());
  const { unlocksAt, days, problem } = tripDateInfo(start, end);
  return (
    <View style={{ gap: space.sm }}>
      <View style={[styles.banner, { backgroundColor: c.surface }]} accessibilityLiveRegion="polite">
        <Icon name="lock.fill" size={14} color={c.textSecondary} />
        <Txt variant="footnote" tone="secondary" style={{ flex: 1 }}>
          {plural(days, 'day')}. Memories stay sealed until{' '}
          <Txt variant="footnote" style={{ fontWeight: '700' }}>
            {formatRevealMoment(unlocksAt)}
          </Txt>
          , then unlock for everyone at once.
        </Txt>
      </View>
      {problem ? (
        <Txt variant="footnote" tone="danger" accessibilityLiveRegion="polite" style={{ paddingHorizontal: space.sm }}>
          {problem}
        </Txt>
      ) : null}
      <DateCard
        label="Starts"
        value={start}
        minimumDate={earliestStart}
        onChange={(d) => {
          onStartChange(d);
          if (end < d) onEndChange(d);
        }}
      />
      <DateCard label="Ends" value={end} minimumDate={start < today ? today : start} onChange={onEndChange} />
    </View>
  );
}

function DateCard({
  label,
  value,
  minimumDate,
  onChange,
}: {
  label: string;
  value: Date;
  minimumDate: Date;
  onChange: (d: Date) => void;
}) {
  const c = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      <View style={styles.cardHeader}>
        <Txt variant="footnote" tone="secondary">
          {label.toUpperCase()}
        </Txt>
        <Txt variant="subhead" style={{ fontWeight: '600' }} numberOfLines={1}>
          {value.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
        </Txt>
      </View>
      <DateTimePicker
        value={value}
        mode="date"
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        minimumDate={minimumDate}
        onValueChange={(_e, d) => {
          haptic.select();
          onChange(startOfDay(d));
        }}
        accessibilityLabel={`${label} date`}
        style={{ height: 140 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xs, gap: space.xs },
  cardHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.lg,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
});
