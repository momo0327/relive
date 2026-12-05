import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { formatCreatedMonth } from '@/lib/format';

import { Txt } from './primitives';
import { space } from './theme';
import { Cover } from './trip-visuals';

/**
 * The trip "poster": cover photo (or gradient) with the trip name in large
 * Protest Strike capitals near the top, over a soft dark fade on photo covers. Used on the home page and as the live preview when creating or
 * editing a trip, so all three always match.
 */
export function TripPoster({
  name,
  coverUrl,
  coverKey,
  tone,
  seed,
  createdAt,
  style,
  compact = false,
  mini = false,
}: {
  /** Very small card (e.g. the sign-in wall): title on one line, shrunk to fit. */
  mini?: boolean;
  /** Small card (e.g. the invite sheet): smaller title and date. */
  compact?: boolean;
  /** Shows "NOVEMBER" / "NOVEMBER 2025" under the title. */
  createdAt?: Date | null;
  name: string;
  coverUrl: string | null;
  coverKey: string | null;
  tone: 'light' | 'dark';
  seed: string;
  style?: StyleProp<ViewStyle>;
}) {
  // White over the darkened photo; on plain gradients, follow the tone.
  const titleColor = coverUrl || tone !== 'light' ? '#FFFFFF' : '#0E0F10';
  const title = name.toLocaleUpperCase();
  const [width, setWidth] = useState(0);
  // Long single words shrink so they never break mid-word.
  const fitted = mini ? null : fitTitle(title, width, compact ? 24 : 60);
  return (
    <Cover uri={coverUrl} cacheKey={coverKey} seed={seed} scrim={false} style={[{ aspectRatio: 4 / 5 }, style]}>
      {coverUrl ? (
        // Soft darkening behind the title so it reads on any photo.
        <LinearGradient
          colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)']}
          locations={[0, 0.28, 0.55]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <View
        style={[StyleSheet.absoluteFill, styles.titleWrap]}
        pointerEvents="none"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2 * space.xl)}>
        <Txt
          variant="largeTitle"
          numberOfLines={mini ? 1 : 3}
          adjustsFontSizeToFit={mini}
          maxFontSizeMultiplier={fitted ? 1 : 1.4}
          style={[styles.title, compact && styles.titleCompact, mini && styles.titleMini, fitted, { color: titleColor }]}>
          {title}
        </Txt>
        {createdAt ? (
          <Txt maxFontSizeMultiplier={1.3} style={[styles.date, (compact || mini) && styles.dateCompact, { color: titleColor }]}>
            {formatCreatedMonth(createdAt)}
          </Txt>
        ) : null}
      </View>
    </Cover>
  );
}

// Protest Strike capitals are about this wide per letter, as a share of the font size (with margin).
const LETTER_WIDTH = 0.64;

/** A smaller title size when the longest word wouldn't fit the card's width at full size. */
function fitTitle(title: string, width: number, size: number) {
  if (width <= 0) return null;
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length), 1);
  const scaled = size * Math.min(PixelRatio.getFontScale(), 1.4);
  const fit = Math.floor(width / (longest * LETTER_WIDTH));
  if (fit >= scaled) return null;
  return { fontSize: fit, lineHeight: fit };
}

const styles = StyleSheet.create({
  titleCompact: { fontSize: 24, lineHeight: 25 },
  titleMini: { fontSize: 19, lineHeight: 21 },
  dateCompact: { fontSize: 9, letterSpacing: 1.5, marginTop: 0 },
  // Upper part of the card, like a travel poster.
  titleWrap: { alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: space.xl, paddingTop: '11%' },
  date: { fontFamily: 'Poppins_500Medium', fontSize: 15, letterSpacing: 2.5, marginTop: -2, textAlign: 'center' },
  title: {
    fontFamily: 'ProtestStrike_400Regular',
    fontWeight: 'normal',
    fontSize: 60,
    lineHeight: 60,
    textAlign: 'center',
  },
});
