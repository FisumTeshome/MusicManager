import React from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import {
  FLAVOUR_LABELS,
  FLAVOUR_META,
  designTokens,
  isNowPlaying,
  type PlayerContext,
  type Song,
} from "@music-manager/shared";
import { formatDuration } from "../lib/format";
import { resolveMobileMediaUrl } from "../lib/mediaUrl";
import { songToMobileTrack, useMobilePlayer } from "../player/playerStore";
import { useTheme } from "../theme/ThemeProvider";

export function MobileTrackRow({
  song,
  context,
  contextSongs,
  onToggleFavorite,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  song: Song;
  context: PlayerContext;
  contextSongs: Song[];
  onToggleFavorite?: (songId: string) => void;
  onDelete?: (song: Song) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const { colors } = useTheme();
  const player = useMobilePlayer((s) => s.player);
  const actions = useMobilePlayer((s) => s.actions);

  // Rule 6: Highlight only when BOTH context id AND track id match
  const active = isNowPlaying(player, context, song.id);
  const flavourMeta = FLAVOUR_META[song.flavour];

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (active) {
      actions.togglePlay();
    } else {
      actions.playTrack(context, contextSongs.map(songToMobileTrack), song.id);
    }
  };

  const confirmDelete = () => {
    if (!onDelete) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Delete track?",
      `Are you sure you want to delete "${song.title}" by ${song.artist}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDelete(song) },
      ],
    );
  };

  const renderRightActions = () =>
    onDelete ? (
      <Pressable
        onPress={confirmDelete}
        style={[styles.swipeAction, { backgroundColor: colors.danger }]}
      >
        <Ionicons name="trash-outline" size={20} color="#fff" />
        <Text style={styles.swipeText}>Delete</Text>
      </Pressable>
    ) : null;

  return (
    <ReanimatedSwipeable renderRightActions={renderRightActions}>
      <Pressable
        onPress={handlePress}
        style={[
          styles.row,
          {
            backgroundColor: active ? `${colors.accent}1a` : colors.surface,
            borderColor: active ? `${colors.accent}55` : "transparent",
          },
        ]}
      >
        {resolveMobileMediaUrl(song.coverUrl) ? (
          <Image source={{ uri: resolveMobileMediaUrl(song.coverUrl)! }} style={styles.cover} />
        ) : (
          <View style={[styles.cover, { backgroundColor: flavourMeta.color, alignItems: "center", justifyContent: "center" }]}>
            <Ionicons name="musical-note" size={18} color="#fff" />
          </View>
        )}

        <View style={styles.info}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: active ? colors.accent : colors.text }]}
          >
            {song.title}
          </Text>
          <Text numberOfLines={1} style={[styles.sub, { color: colors.textMuted }]}>
            {song.artist} · {FLAVOUR_LABELS[song.flavour]}
          </Text>
        </View>

        {onMoveUp && (
          <Pressable onPress={onMoveUp} hitSlop={8} style={styles.smallBtn}>
            <Ionicons name="chevron-up" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        {onMoveDown && (
          <Pressable onPress={onMoveDown} hitSlop={8} style={styles.smallBtn}>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </Pressable>
        )}

        {onToggleFavorite && (
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onToggleFavorite(song.id);
            }}
            hitSlop={8}
            style={styles.smallBtn}
          >
            <Ionicons
              name={song.isFavorite ? "heart" : "heart-outline"}
              size={19}
              color={song.isFavorite ? colors.accent : colors.textMuted}
            />
          </Pressable>
        )}

        <Text style={[styles.duration, { color: colors.textMuted }]}>
          {formatDuration(song.durationSec)}
        </Text>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: designTokens.spacing[3],
    paddingVertical: 10,
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
    gap: 10,
    marginBottom: 6,
  },
  cover: {
    width: 46,
    height: 46,
    borderRadius: designTokens.radius.sm,
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  smallBtn: {
    padding: 4,
  },
  duration: {
    fontSize: 12,
    width: 36,
    textAlign: "right",
  },
  swipeAction: {
    justifyContent: "center",
    alignItems: "center",
    width: 78,
    borderRadius: designTokens.radius.md,
    marginBottom: 6,
    marginLeft: 6,
  },
  swipeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2,
  },
});
