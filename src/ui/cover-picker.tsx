import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Image as RNImage,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { COVER_COLORS, coverColorUri } from "@/lib/cover-colors";
import { measureTone } from "@/lib/image-tone";
import {
  downloadUnsplash,
  onUnsplashPick,
  searchUnsplash,
  type UnsplashPhoto,
} from "@/lib/unsplash";
import { haptic, withTap } from "./haptics";
import { Button, Icon, Txt } from "./primitives";
import { Skeleton } from "./skeleton";
import { radius, space, useTheme } from "./theme";

/** A trip cover being chosen: a photo from the library or Unsplash, or a colour. */
export type Cover =
  | { kind: "library"; uri: string; tone: "light" | "dark" }
  | { kind: "unsplash"; photo: UnsplashPhoto }
  | { kind: "color"; index: number };

/** Image to show for a chosen cover right away (before it's uploaded). */
export function coverPreviewUri(cover: Cover | null): string | null {
  if (cover?.kind === "library") return cover.uri;
  if (cover?.kind === "unsplash") return cover.photo.regular;
  if (cover?.kind === "color")
    return (
      RNImage.resolveAssetSource(COVER_COLORS[cover.index].module)?.uri ?? null
    );
  return null;
}

/** Local file to upload for a chosen cover (downloads Unsplash photos). */
export async function coverUploadUri(cover: Cover): Promise<string> {
  if (cover.kind === "library") return cover.uri;
  if (cover.kind === "unsplash") return downloadUnsplash(cover.photo);
  return coverColorUri(COVER_COLORS[cover.index].module);
}

/**
 * Cover choices: your photo library, Unsplash (photos matching the trip's name
 * first) and colours. Used when creating a trip and when editing it.
 */
export function CoverPicker({
  cover,
  onCover,
  unsplashEnabled,
  query,
}: {
  cover: Cover | null;
  onCover: (cover: Cover) => void;
  unsplashEnabled: boolean;
  /** The trip name: photos that match it come first. */
  query: string;
}) {
  const router = useRouter();
  const c = useTheme();
  const [featured, setFeatured] = useState<UnsplashPhoto[] | null>(null);
  const [unsplashOff, setUnsplashOff] = useState(!unsplashEnabled);

  // Photos for the trip's name (e.g. "Lisbon"), or popular ones if nothing matches.
  const [searchFor] = useState(query.trim());
  useEffect(() => {
    if (!unsplashEnabled) return;
    (async () => {
      let photos = searchFor ? await searchUnsplash(searchFor) : [];
      if (photos.length < 4) photos = await searchUnsplash();
      setFeatured(photos.slice(0, 12));
    })().catch(() => setUnsplashOff(true)); // not configured or offline: hide the section
  }, [unsplashEnabled, searchFor]);

  // Photos picked on the search screen come back here.
  useEffect(() => {
    onUnsplashPick((photo) => onCover({ kind: "unsplash", photo }));
    return () => onUnsplashPick(null);
  }, [onCover]);

  async function pickLibrary() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 5],
      quality: 0.9,
    });
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    onCover({ kind: "library", uri, tone: await measureTone(uri) });
  }

  const ring = (on: boolean) => ({
    borderColor: on ? c.text : "transparent",
    borderWidth: 3,
  });

  return (
    <View style={{ gap: space.md }}>
      {/* Library */}
      <View style={[styles.card, { backgroundColor: c.surface }]}>
        <View style={[styles.circle, { backgroundColor: c.text }]}>
          <Icon name="camera.fill" size={18} color={c.background} />
        </View>
        <Txt variant="title2" style={{ fontWeight: "700" }}>
          Select from your library
        </Txt>
        <Button
          title="Select Photo"
          onPress={pickLibrary}
          style={{
            alignSelf: "flex-start",
            minHeight: 40,
            paddingHorizontal: space.lg,
          }}
        />
      </View>

      {/* Unsplash */}
      {!unsplashOff ? (
        <View
          style={[styles.card, { backgroundColor: c.surface, paddingRight: 0 }]}
        >
          <View style={[styles.cardHeader, { paddingRight: space.lg }]}>
            <Txt variant="title2" style={{ fontWeight: "700" }}>
              Unsplash
            </Txt>
            <Button
              title="Search"
              onPress={() =>
                router.push({
                  pathname: "/trips/unsplash",
                  params: { q: searchFor },
                })
              }
              style={{ minHeight: 36, paddingHorizontal: space.lg }}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
          >
            {featured == null
              ? // Rippling placeholders while the photos load.
                [0, 1, 2, 3].map((i) => (
                  <Skeleton
                    key={i}
                    width={110}
                    height={150}
                    rounded={16}
                    order={i}
                  />
                ))
              : featured.map((p, i) => {
                  const on =
                    cover?.kind === "unsplash" && cover.photo.id === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={withTap(() =>
                        onCover({ kind: "unsplash", photo: p }),
                      )}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={`Photo by ${p.author}`}
                      accessibilityState={{ selected: on }}
                    >
                      {/* The ripple stays behind each photo until it has loaded. */}
                      <Skeleton
                        width={110}
                        height={150}
                        rounded={16}
                        order={i}
                        style={StyleSheet.absoluteFill}
                      />
                      <Image
                        source={{ uri: p.thumb }}
                        style={[styles.tile, ring(on)]}
                        contentFit="cover"
                        transition={200}
                      />
                    </Pressable>
                  );
                })}
          </ScrollView>
          {cover?.kind === "unsplash" ? (
            <Txt variant="caption" tone="tertiary">
              Photo by {cover.photo.author} on Unsplash
            </Txt>
          ) : null}
        </View>
      ) : null}

      {/* Colours */}
      <View
        style={[styles.card, { backgroundColor: c.surface, paddingRight: 0 }]}
      >
        <Txt variant="title2" style={{ fontWeight: "700" }}>
          Colours
        </Txt>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
        >
          {COVER_COLORS.map((col, i) => {
            const on = cover?.kind === "color" && cover.index === i;
            return (
              <Pressable
                key={col.id}
                onPress={() => {
                  haptic.select();
                  onCover({ kind: "color", index: i });
                }}
                accessibilityRole="radio"
                accessibilityLabel={`Colour ${i + 1}`}
                accessibilityState={{ checked: on }}
              >
                <LinearGradient
                  colors={col.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0.4, y: 1 }}
                  style={[styles.tile, ring(on)]}
                />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: space.lg, gap: space.md },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  tile: { width: 110, height: 150, borderRadius: 16 },
});
