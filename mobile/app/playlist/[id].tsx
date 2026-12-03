import React from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { designTokens, type PlayerContext } from "@music-manager/shared";
import { MobileTrackRow } from "../../src/components/MobileTrackRow";
import { MOBILE_API_URL, mobileApi } from "../../src/lib/api";
import { songToMobileTrack, useMobilePlayer } from "../../src/player/playerStore";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function PlaylistDetailScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const actions = useMobilePlayer((s) => s.actions);
  const context: PlayerContext = { type: "playlist", id };

  const playlistQuery = useQuery({
    queryKey: ["playlists", id],
    queryFn: () => mobileApi.playlists.get(id),
    enabled: Boolean(id),
  });

  const reorder = useMutation({
    mutationFn: (songIds: string[]) => mobileApi.playlists.reorderSongs(id, songIds),
    onSuccess: (res) => {
      actions.syncContextQueue(context, res.songs.map(songToMobileTrack));
      void queryClient.invalidateQueries({ queryKey: ["playlists", id] });
    },
  });

  const togglePublic = useMutation({
    mutationFn: (isPublic: boolean) => mobileApi.playlists.update(id, { isPublic }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists", id] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
  });

  const deletePlaylist = useMutation({
    mutationFn: () => mobileApi.playlists.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      router.back();
    },
  });

  const playlist = playlistQuery.data;

  const moveTrack = (index: number, delta: -1 | 1) => {
    if (!playlist) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= playlist.songs.length) return;
    const copy = [...playlist.songs];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(nextIdx, 0, item);
    reorder.mutate(copy.map((s) => s.id));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <LinearGradient colors={["#A78BFA44", colors.background]} style={styles.hero}>
          <View style={styles.topRow}>
            <Pressable onPress={() => router.back()} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {playlist?.isPublic && (
                <Pressable
                  onPress={() =>
                    void Share.share({
                      message: `Listen to "${playlist.name}" on MusicManager: ${MOBILE_API_URL}/api/v1/playlists/public/${playlist.id}`,
                    })
                  }
                  style={styles.iconBtn}
                >
                  <Ionicons name="share-outline" size={20} color={colors.text} />
                </Pressable>
              )}
              <Pressable
                onPress={() =>
                  Alert.alert("Delete playlist?", "Your songs remain in your library.", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => deletePlaylist.mutate() },
                  ])
                }
                style={styles.iconBtn}
              >
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{playlist?.name ?? "Playlist"}</Text>
          {playlist?.description ? (
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>{playlist.description}</Text>
          ) : null}

          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => {
                const first = playlist?.songs[0];
                if (playlist && first) {
                  actions.setShuffle(false);
                  actions.playTrack(context, playlist.songs.map(songToMobileTrack), first.id);
                }
              }}
              style={[styles.playBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="play" size={18} color={colors.accentForeground} />
              <Text style={{ color: colors.accentForeground, fontWeight: "800" }}>Play</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const first = playlist?.songs[0];
                if (playlist && first) {
                  actions.setShuffle(true);
                  actions.playTrack(context, playlist.songs.map(songToMobileTrack), first.id);
                }
              }}
              style={[styles.secBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="shuffle" size={18} color={colors.text} />
              <Text style={{ color: colors.text, fontWeight: "700" }}>Shuffle</Text>
            </Pressable>
            {playlist && (
              <Pressable
                onPress={() => togglePublic.mutate(!playlist.isPublic)}
                style={[styles.secBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>
                  {playlist.isPublic ? "Public" : "Private"}
                </Text>
              </Pressable>
            )}
          </View>
        </LinearGradient>

        <View style={{ padding: designTokens.spacing[4] }}>
          {(playlist?.songs ?? []).map((song, idx) => (
            <MobileTrackRow
              key={song.id}
              song={song}
              context={context}
              contextSongs={playlist?.songs ?? []}
              onMoveUp={idx > 0 ? () => moveTrack(idx, -1) : undefined}
              onMoveDown={idx < (playlist?.songs.length ?? 0) - 1 ? () => moveTrack(idx, 1) : undefined}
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
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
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
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
  },
});
