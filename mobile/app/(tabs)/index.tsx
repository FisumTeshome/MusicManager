import React from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FLAVOURS,
  FLAVOUR_META,
  designTokens,
  getCurrentTrack,
  type Song,
} from "@music-manager/shared";
import { MobileTrackRow } from "../../src/components/MobileTrackRow";
import { useAuth } from "../../src/contexts/AuthContext";
import { mobileApi } from "../../src/lib/api";
import { formatDuration } from "../../src/lib/format";
import { songToMobileTrack, useMobilePlayer } from "../../src/player/playerStore";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const player = useMobilePlayer((s) => s.player);
  const actions = useMobilePlayer((s) => s.actions);
  const current = getCurrentTrack(player);

  const songsQuery = useQuery({
    queryKey: ["songs", { page: 1, limit: 8 }],
    queryFn: () => mobileApi.songs.list({ page: 1, limit: 8 }),
  });

  const historyQuery = useQuery({
    queryKey: ["history"],
    queryFn: () => mobileApi.history.recent(6),
  });

  const albumsQuery = useQuery({
    queryKey: ["albums"],
    queryFn: () => mobileApi.albums.list(),
  });

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => mobileApi.playlists.list(),
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => mobileApi.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const deleteSong = useMutation({
    mutationFn: (song: Song) => mobileApi.songs.delete(song.id),
    onSuccess: (_res, song) => {
      const remaining = (songsQuery.data?.items ?? []).filter((s) => s.id !== song.id);
      actions.syncContextQueue({ type: "library", id: null }, remaining.map(songToMobileTrack));
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
    },
  });

  const refreshing =
    songsQuery.isRefetching || albumsQuery.isRefetching || playlistsQuery.isRefetching;

  const onRefresh = () => {
    void Promise.all([
      songsQuery.refetch(),
      historyQuery.refetch(),
      albumsQuery.refetch(),
      playlistsQuery.refetch(),
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.kicker, { color: colors.accent }]}>MUSICMANAGER</Text>
            <Text style={[styles.heading, { color: colors.text }]}>
              Welcome, {user?.displayName.split(" ")[0] ?? "Listener"}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push("/upload")}
              accessibilityLabel="Upload audio track"
              style={[styles.iconCircle, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="cloud-upload-outline" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/stats")}
              accessibilityLabel="View statistics"
              style={[styles.iconCircle, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="bar-chart-outline" size={20} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {/* Continue Listening */}
        {current && (
          <Pressable
            onPress={() => router.push("/now-playing")}
            style={[styles.continueCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.kicker, { color: colors.accent }]}>
                CONTINUE LISTENING · {formatDuration(player.position)}
              </Text>
              <Text numberOfLines={1} style={[styles.cardTitle, { color: colors.text }]}>
                {current.title}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 13 }}>
                {current.artist}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                actions.togglePlay();
              }}
              style={[styles.playPill, { backgroundColor: colors.accent }]}
            >
              <Ionicons
                name={player.isPlaying ? "pause" : "play"}
                size={18}
                color={colors.accentForeground}
              />
            </Pressable>
          </Pressable>
        )}

        {/* Flavour Cards */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Explore by Flavour</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {FLAVOURS.map((flavour) => {
            const meta = FLAVOUR_META[flavour];
            return (
              <Pressable
                key={flavour}
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push({ pathname: "/(tabs)/library", params: { tab: "songs", flavour } });
                }}
              >
                <LinearGradient
                  colors={[meta.gradientFrom, meta.gradientTo]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.flavourCard}
                >
                  <Text style={styles.flavourTitle}>{meta.label}</Text>
                  <Text numberOfLines={2} style={styles.flavourDesc}>
                    {meta.description}
                  </Text>
                </LinearGradient>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Your Albums */}
        {(albumsQuery.data?.items.length ?? 0) > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Albums</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {albumsQuery.data!.items.map((album) => (
                <Pressable
                  key={album.id}
                  onPress={() => router.push(`/album/${album.id}`)}
                  style={[styles.collectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={[styles.collectionArt, { backgroundColor: colors.surfaceElevated }]}>
                    <Ionicons name="disc-outline" size={32} color={colors.accent} />
                  </View>
                  <Text numberOfLines={1} style={[styles.collectionTitle, { color: colors.text }]}>
                    {album.title}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {album.songCount} tracks
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {/* Your Playlists */}
        {(playlistsQuery.data?.items.length ?? 0) > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Playlists</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {playlistsQuery.data!.items.map((pl) => (
                <Pressable
                  key={pl.id}
                  onPress={() => router.push(`/playlist/${pl.id}`)}
                  style={[styles.collectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={[styles.collectionArt, { backgroundColor: colors.surfaceElevated }]}>
                    <Ionicons name="list" size={32} color="#A78BFA" />
                  </View>
                  <Text numberOfLines={1} style={[styles.collectionTitle, { color: colors.text }]}>
                    {pl.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {pl.songCount} tracks · {pl.isPublic ? "Public" : "Private"}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {/* Recently Uploaded */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recently Uploaded</Text>
        {(songsQuery.data?.items ?? []).map((song) => (
          <MobileTrackRow
            key={song.id}
            song={song}
            context={{ type: "library", id: null }}
            contextSongs={songsQuery.data?.items ?? []}
            onToggleFavorite={(id) => toggleFav.mutate(id)}
            onDelete={(s) => deleteSong.mutate(s)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], paddingBottom: 140 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  headerActions: { flexDirection: "row", gap: 8 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  heading: { fontSize: 26, fontWeight: "800", marginTop: 2 },
  continueCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    gap: 12,
    marginBottom: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", marginTop: 2 },
  playPill: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: { fontSize: 19, fontWeight: "800", marginTop: 14, marginBottom: 10 },
  hList: { gap: 10, paddingRight: 12 },
  flavourCard: {
    width: 156,
    height: 104,
    borderRadius: designTokens.radius.lg,
    padding: 14,
    justifyContent: "space-between",
  },
  flavourTitle: { color: "#fff", fontSize: 15, fontWeight: "800" },
  flavourDesc: { color: "rgba(255,255,255,0.82)", fontSize: 11 },
  collectionCard: {
    width: 138,
    padding: 10,
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
  },
  collectionArt: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: designTokens.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  collectionTitle: { fontSize: 14, fontWeight: "700" },
});
