import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { FLAVOUR_META, designTokens, getCurrentTrack } from "@music-manager/shared";
import { useMobilePlayer } from "../player/playerStore";
import { useTheme } from "../theme/ThemeProvider";

export function MiniPlayer() {
  const router = useRouter();
  const { mode, colors } = useTheme();
  const player = useMobilePlayer((s) => s.player);
  const actions = useMobilePlayer((s) => s.actions);
  const current = getCurrentTrack(player);

  if (!current) return null;

  const progressPct =
    player.duration > 0 ? Math.min(100, (player.position / player.duration) * 100) : 0;
  const flavourColor = current.flavour ? FLAVOUR_META[current.flavour].color : colors.accent;

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        router.push("/now-playing");
      }}
      accessibilityRole="button"
      accessibilityLabel={`Now playing ${current.title} by ${current.artist}. Tap to expand`}
      style={[styles.wrapper, { borderColor: colors.border }]}
    >
      <BlurView
        intensity={mode === "dark" ? 55 : 70}
        tint={mode}
        style={[styles.blur, { backgroundColor: `${colors.surfaceElevated}dd` }]}
      >
        <View style={styles.row}>
          {current.coverUrl ? (
            <Image source={{ uri: current.coverUrl }} style={styles.cover} />
          ) : (
            <View style={[styles.cover, { backgroundColor: flavourColor, alignItems: "center", justifyContent: "center" }]}>
              <Ionicons name="musical-notes" size={18} color="#fff" />
            </View>
          )}

          <View style={styles.meta}>
            <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
              {current.title}
            </Text>
            <Text numberOfLines={1} style={[styles.artist, { color: colors.textMuted }]}>
              {current.artist}
            </Text>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              actions.togglePlay();
            }}
            accessibilityLabel={player.isPlaying ? "Pause" : "Play"}
            style={styles.iconBtn}
          >
            <Ionicons
              name={player.isPlaying ? "pause" : "play"}
              size={22}
              color={colors.text}
            />
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              actions.next();
            }}
            accessibilityLabel="Next track"
            style={styles.iconBtn}
          >
            <Ionicons name="play-skip-forward" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: colors.accent },
            ]}
          />
        </View>
      </BlurView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: designTokens.spacing[3],
    marginBottom: designTokens.spacing[2],
    borderRadius: designTokens.radius.lg,
    overflow: "hidden",
    borderWidth: 1,
  },
  blur: {
    paddingHorizontal: designTokens.spacing[3],
    paddingTop: designTokens.spacing[2],
    paddingBottom: designTokens.spacing[1],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cover: {
    width: 42,
    height: 42,
    borderRadius: designTokens.radius.sm,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
  },
  artist: {
    fontSize: 12,
    marginTop: 1,
  },
  iconBtn: {
    padding: 8,
  },
  progressTrack: {
    height: 2.5,
    borderRadius: 99,
    marginTop: 8,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
  },
});
