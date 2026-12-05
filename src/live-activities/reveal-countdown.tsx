import { HStack, Image, Overlay, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  fixedSize,
  font,
  foregroundStyle,
  hidden,
  lineLimit,
  monospacedDigit,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

/**
 * The last 30 minutes before a trip's memories unlock, on the Lock Screen and
 * in the Dynamic Island. Started by the server with a push (the
 * reveal-countdown Edge Function), so it appears even when Relive is closed.
 *
 * Runs in the widget's own JS runtime: everything it uses must be declared
 * inside the function, and only Expo UI (SwiftUI) components are available.
 * The push's content-state must match these props.
 */
export type RevealCountdownProps = {
  name: string;
  /** Milliseconds since 1970. */
  startedAt: number;
  unlocksAt: number;
};

const RevealCountdown = (props: RevealCountdownProps, environment: LiveActivityEnvironment) => {
  'widget';
  const range = { lower: new Date(props.startedAt), upper: new Date(props.unlocksAt) };
  const dim = environment.isLuminanceReduced;

  // A countdown only as wide as its digits (a timer otherwise fills the row).
  const timer = (size: number) => (
    <Overlay alignment="trailing" modifiers={[monospacedDigit(), fixedSize({ horizontal: true, vertical: false })]}>
      <Text modifiers={[hidden(), font({ size, weight: 'bold' })]}>00:00</Text>
      <Overlay.Content>
        <Text timerInterval={range} countsDown modifiers={[font({ size, weight: 'bold' })]} />
      </Overlay.Content>
    </Overlay>
  );

  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 16 })]}>
        <VStack alignment="leading" spacing={2}>
          <HStack spacing={4}>
            <Image systemName="lock.fill" size={12} />
            <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
              Relive
            </Text>
          </HStack>
          <Text modifiers={[font({ size: 18, weight: 'bold' }), lineLimit(1)]}>{props.name}</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
            Memories unlock for everyone in
          </Text>
        </VStack>
        <Spacer />
        {timer(dim ? 30 : 34)}
      </HStack>
    ),
    compactLeading: <Image systemName="lock.fill" size={14} />,
    compactTrailing: timer(15),
    minimal: <Image systemName="lock.fill" size={14} />,
    expandedLeading: (
      <VStack alignment="leading" spacing={2} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName="lock.fill" size={16} />
        <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>{props.name}</Text>
      </VStack>
    ),
    expandedTrailing: <VStack modifiers={[padding({ trailing: 8, top: 4 })]}>{timer(26)}</VStack>,
    expandedBottom: (
      <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
        Every memory unlocks at the same time for everyone.
      </Text>
    ),
  };
};

export default createLiveActivity('RevealCountdown', RevealCountdown);
