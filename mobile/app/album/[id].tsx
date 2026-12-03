import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { designTokens, type PlayerContext } from "@music-manager/shared";
import { MobileTrackRow } from "../../src/components/MobileTrackRow";
import { mobileApi } from "../../src/lib/api";
import { songToMobileTrack, useMobilePlayer } from "../../src/player/playerStore";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AlbumDetailScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const actions = useMobilePlayer((s) => s.actions);
  const context: PlayerContext = { type: "album", id };

  const albumQuery = useQuery({
    queryKey: ["albums", id],
    queryFn: () => mobileApi.albums.get(id),
    enabled: Boolean(id),
  });

  const reorder = useMutation({
    mutationFn: (songIds: string[]) => mobileApi.albums.reorderSongs(id, songIds),
    onSuccess: (res) => {
      actions.syncContextQueue(context, res.songs.map(songToMobileTrack));
      void queryClient.invalidateQueries({ queryKey: ["albums", id] });
    },
  });

  const deleteAlbum = useMutation({
    mutationFn: () => mobileApi.albums.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      router.back();
    },
  });

  const album = albumQuery.data;

  const moveTrack = (index: number, delta: -1 | 1) => {
    if (!album) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= album.songs.length) return;
    const copy = [...album.songs];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(nextIdx, 0, item);
    reorder.mutate(copy.map((s) => s.id));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <LinearGradient colors={["#1ED76044", colors.background]} style={styles.hero}>
          <View style={styles.topRow}>
            <Pressable onPress={() => router.back()} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert("Delete album?", "Songs will stay in your library.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive", onPress: () => deleteAlbum.mutate() },
                ])
              }
              style={styles.iconBtn}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{album?.title ?? "Album"}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            {album?.artist ?? "Various Artists"} · {album?.songs.length ?? 0} tracks
          </Text>

          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => {
                const first = album?.songs[0];
                if (album && first) {
                  actions.setShuffle(false);
                  actions.playTrack(context, album.songs.map(songToMobileTrack), first.id);
                }
              }}
              style={[styles.playBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="play" size={18} color={colors.accentForeground} />
              <Text style={{ color: colors.accentForeground, fontWeight: "800" }}>Play Album</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const first = album?.songs[0];
                if (album && first) {
                  actions.setShuffle(true);
                  actions.playTrack(context, album.songs.map(songToMobileTrack), first.id);
                }
              }}
              style={[styles.secBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="shuffle" size={18} color={colors.text} />
              <Text style={{ color: colors.text, fontWeight: "700" }}>Shuffle</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <View style={{ padding: designTokens.spacing[4] }}>
          {(album?.songs ?? []).map((song, idx) => (
            <MobileTrackRow
              key={song.id}
              song={song}
              context={context}
              contextSongs={album?.songs ?? []}
              onMoveUp={idx > 0 ? () => moveTrack(idx, -1) : undefined}
              onMoveDown={idx < (album?.songs.length ?? 0) - 1 ? () => moveTrack(idx, 1) : undefined}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 8 },
  topRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  iconBtn: { padding: 8 },
  title: { fontSize: 30, fontWeight: "800" },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  secBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
  },
});
