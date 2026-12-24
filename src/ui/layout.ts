import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Adaptive layout derived from the current window (not the device), so it
 * follows Split View, Stage Manager, rotation and iPhone Duo's outer/inner
 * displays. "Regular" approximates UIKit's regular horizontal size class.
 */
export function useLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const regular = width >= 600;
  // iPhone Duo: its short side is wider than any other iPhone's (440 pt max),
  // closed (466 x 678) and open (669 x 951, either way round). Every other
  // iPhone gets exactly the layout it always had; these only tune the Duo.
  const duo = Math.min(width, height) >= 450;
  const duoOpen = Math.min(width, height) >= 600;
  // Closed Duo: wider than a phone but about as short as an iPhone SE.
  const duoShort = duo && !duoOpen && height < 720;
  const gutter = regular ? 32 : 20;
  const contentWidth = Math.min(width - gutter * 2, 1100);

  // Gallery (masonry): 2 columns on compact widths; on regular widths an even
  // count so a folded iPhone Duo or a split iPad divides the grid cleanly.
  let galleryColumns = 2;
  if (regular) {
    const target = Math.max(4, Math.round(width / 240));
    galleryColumns = target % 2 === 0 ? target : target + 1;
  }

  // Trip cards: one column on compact widths, two or three on wide windows.
  // Large accessibility text gets wider cards.
  // On the Duo the cards sit two or three across instead of one huge card.
  const cardMin = fontScale > 1.4 ? 460 : duo ? 280 : 340;
  const tripColumns = Math.max(1, Math.min(3, Math.floor(contentWidth / cardMin)));

  return {
    width,
    height,
    regular,
    landscape: width > height,
    duo,
    duoOpen,
    duoShort,
    gutter,
    contentWidth,
    /** Comfortable reading width for forms and text. */
    readableWidth: Math.min(width - gutter * 2, 560),
    galleryColumns,
    tripColumns,
  };
}

/**
 * Side safe areas, on iPhone Duo only: closed, its camera sits in the top-right
 * corner and iOS reserves that edge; open, the status bar can sit on the side.
 * Controls in the top corners add these so they don't collide. Zero on every
 * other iPhone, so their layout stays exactly as it was.
 */
export function useDuoSideInsets() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const duo = Math.min(width, height) >= 450;
  return duo ? { left: insets.left, right: insets.right } : { left: 0, right: 0 };
}
