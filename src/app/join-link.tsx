import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { parseInviteToken } from '@/lib/invite-link';
import { useLayout } from '@/ui/layout';
import { Button, Icon, Txt } from '@/ui/primitives';
import { radius, space, useTheme } from '@/ui/theme';

/**
 * Join an event by pasting an invite link (for links shared outside iMessage).
 * Laid out like the invite sheet: a small picture, a centred title, the link
 * field, then Paste and Continue.
 */
export default function JoinWithLink() {
  const router = useRouter();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { readableWidth } = useLayout();
  const [text, setText] = useState('');
  const token = parseInviteToken(text);
  const empty = text.trim().length === 0;
  const showError = !empty && !token;

  async function paste() {
    const value = await Clipboard.getStringAsync();
    if (value) setText(value.trim());
  }

  function join() {
    if (!token) return;
    router.dismiss();
    router.push(`/join/${token}`);
  }

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]}>
      <View style={{ width: readableWidth, gap: space.lg, alignItems: 'center' }}>
        <JoinHero />

        <View style={{ alignItems: 'center', gap: space.xs }}>
          <Txt variant="title2" style={{ fontWeight: '700', textAlign: 'center' }} accessibilityRole="header">
            Join an event
          </Txt>
          <Txt variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            Paste the invite link or type the code a friend sent you. You’ll see the event before you join.
          </Txt>
        </View>

        <View style={{ alignSelf: 'stretch', gap: space.xs }}>
          <View
            style={[
              styles.field,
              { backgroundColor: c.surface, borderColor: showError ? c.danger : token ? c.success : 'transparent' },
            ]}>
            <Icon name="link" size={17} color={c.textTertiary} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Invite link or code"
              placeholderTextColor={c.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="ascii-capable"
              returnKeyType="go"
              onSubmitEditing={join}
              accessibilityLabel="Invite link or code"
              style={[styles.input, { color: c.text }]}
            />
            {empty ? null : token ? (
              <Icon name="checkmark.circle.fill" size={22} color={c.success} />
            ) : (
              <Pressable onPress={() => setText('')} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={10}>
                <Icon name="xmark.circle.fill" size={20} color={c.textTertiary} />
              </Pressable>
            )}
          </View>
          {showError ? (
            <Txt variant="footnote" tone="danger" style={{ paddingHorizontal: space.sm }} accessibilityLiveRegion="polite">
              This doesn’t look like a Relive invite link or code.
            </Txt>
          ) : null}
        </View>

        <View style={{ alignSelf: 'stretch', gap: space.md }}>
          <Button title="Paste from clipboard" icon="doc.on.clipboard" kind="secondary" onPress={paste} />
          <Button title="Continue" onPress={join} disabled={!token} />
        </View>
      </View>
    </View>
  );
}

/** A link in a circle, with the invite sheet's two faces on either side. */
function JoinHero() {
  const c = useTheme();
  return (
    <View style={styles.hero} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={[styles.face, styles.faceLeft, { backgroundColor: '#FFD2DF' }]}>
        <Image source={require('@/assets/images/faces/wink.png')} style={styles.faceImage} contentFit="contain" transition={0} />
      </View>
      <View style={[styles.linkCircle, { backgroundColor: c.surface }]}>
        <Icon name="link" size={30} color={c.text} weight="semibold" />
      </View>
      <View style={[styles.face, styles.faceRight, { backgroundColor: '#BFE2FF' }]}>
        <Image source={require('@/assets/images/faces/smile.png')} style={styles.faceImage} contentFit="contain" transition={0} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.xxl },
  hero: { height: 96, width: 220, alignItems: 'center', justifyContent: 'center' },
  linkCircle: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  face: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  faceLeft: { left: 30, bottom: 4 },
  faceRight: { right: 30, top: 4 },
  faceImage: { width: 42, height: 42 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    minHeight: 56,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: space.md },
});
