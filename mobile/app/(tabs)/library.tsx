import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { FLAVOURS, FLAVOUR_LABELS, designTokens, type Flavour, type Song } from "@music-manager/shared";
import { MobileTrackRow } from "../../src/components/MobileTrackRow";
import { mobileApi } from "../../src/lib/api";
import { songToMobileTrack, useMobilePlayer } from "../../src/player/playerStore";
import { useTheme } from "../../src/theme/ThemeProvider";

type TabType = "songs" | "albums" | "playlists" | "favorites";

export default function LibraryScreen() {
  const params = useLocalSearchParams<{ tab?: string; flavour?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const actions = useMobilePlayer((s) => s.actions);

  const [tab, setTab] = useState<TabType>("songs");
  const [flavour, setFlavour] = useState<Flavour | "">("");
  const [createModal, setCreateModal] = useState<"album" | "playlist" | null>(null);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (params.tab && ["songs", "albums", "playlists", "favorites"].includes(params.tab)) {
      setTab(params.tab as TabType);
    }
    if (params.flavour && FLAVOURS.includes(params.flavour as Flavour)) {
      setFlavour(params.flavour as Flavour);
    }
  }, [params.tab, params.flavour]);

  const songsQuery = useQuery({
    queryKey: ["songs", { flavour: flavour || undefined, limit: 50 }],
    queryFn: () => mobileApi.songs.list({ flavour: flavour || undefined, limit: 50 }),
  });

  const albumsQuery = useQuery({
    queryKey: ["albums"],
    queryFn: () => mobileApi.albums.list(),
  });

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => mobileApi.playlists.list(),
  });

  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: () => mobileApi.favorites.list(),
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
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const createCollection = useMutation({
    mutationFn: async () => {
      if (createModal === "album") {
        return mobileApi.albums.create({ title: newName.trim() });
      }
      return mobileApi.playlists.create({ name: newName.trim(), isPublic: false });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      setNewName("");
      setCreateModal(null);
    },
    onError: (err: Error) => Alert.alert("Error", err.message),
  });

  const onRefresh = () => {
    void Promise.all([
      songsQuery.refetch(),
      albumsQuery.refetch(),
      playlistsQuery.refetch(),
      favoritesQuery.refetch(),
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={songsQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Library</Text>
          <View style={styles.headerBtns}>
            <Pressable
              onPress={() => setCreateModal("playlist")}
              style={[styles.pillBtn, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="add" size={16} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>Playlist</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/upload")}
              style={[styles.pillBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="cloud-upload-outline" size={15} color={colors.accentForeground} />
              <Text style={{ color: colors.accentForeground, fontSize: 12, fontWeight: "700" }}>
                Upload
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {(["songs", "albums", "playlists", "favorites"] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[
                  styles.tabBtn,
                  { backgroundColor: active ? colors.text : colors.surfaceElevated },
                ]}
              >
                <Text
                  style={{
                    color: active ? colors.background : colors.textMuted,
                    fontWeight: "700",
                    fontSize: 13,
                    textTransform: "capitalize",
                  }}
                >
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tab === "songs" && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Pressable
                onPress={() => setFlavour("")}
                style={[
                  styles.chip,
                  {
                    backgroundColor: flavour === "" ? colors.accent : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: flavour === "" ? colors.accentForeground : colors.text,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  All Flavours
                </Text>
              </Pressable>
              {FLAVOURS.map((f) => (
                <Pressable
                  key={f}
                  onPress={() => setFlavour(f)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: flavour === f ? colors.accent : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: flavour === f ? colors.accentForeground : colors.text,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    {FLAVOUR_LABELS[f]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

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
          </>
        )}

        {tab === "albums" && (
          <View style={{ gap: 10 }}>
            <Pressable
              onPress={() => setCreateModal("album")}
              style={[styles.createBar, { borderColor: colors.border, backgroundColor: colors.surface }]}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.accent} />
              <Text style={{ color: colors.text, fontWeight: "700" }}>Create New Album</Text>
            </Pressable>
            {(albumsQuery.data?.items ?? []).map((album) => (
              <Pressable
                key={album.id}
                onPress={() => router.push(`/album/${album.id}`)}
                style={[styles.listRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="disc" size={24} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>
                    {album.title}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {album.artist ?? "Album"} · {album.songCount} tracks
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        )}

        {tab === "playlists" && (
          <View style={{ gap: 10 }}>
            {(playlistsQuery.data?.items ?? []).map((pl) => (
              <Pressable
                key={pl.id}
                onPress={() => router.push(`/playlist/${pl.id}`)}
                style={[styles.listRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="musical-notes" size={24} color="#A78BFA" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>
                    {pl.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {pl.songCount} tracks · {pl.isPublic ? "Public" : "Private"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        )}

        {tab === "favorites" &&
          (favoritesQuery.data?.items ?? []).map((song) => (
            <MobileTrackRow
              key={song.id}
              song={song}
              context={{ type: "favorites", id: null }}
              contextSongs={favoritesQuery.data?.items ?? []}
              onToggleFavorite={(id) => toggleFav.mutate(id)}
            />
          ))}
      </ScrollView>

      <Modal visible={Boolean(createModal)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
              Create {createModal === "album" ? "Album" : "Playlist"}
            </Text>
            <TextInput
              placeholder="Enter title..."
              placeholderTextColor={colors.textMuted}
              value={newName}
              onChangeText={setNewName}
              style={[
                styles.input,
                { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border },
              ]}
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <Pressable onPress={() => setCreateModal(null)} style={styles.modalBtn}>
                <Text style={{ color: colors.textMuted, fontWeight: "600" }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => newName.trim() && createCollection.mutate()}
                style={[styles.modalBtn, { backgroundColor: colors.accent, borderRadius: 999 }]}
              >
                <Text style={{ color: colors.accentForeground, fontWeight: "700" }}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], paddingBottom: 140 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  title: { fontSize: 28, fontWeight: "800" },
  headerBtns: { flexDirection: "row", gap: 8 },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tabs: { gap: 8, marginBottom: 12 },
  tabBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  chips: { gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  createBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 14 },
  input: { height: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  modalBtn: { paddingHorizontal: 16, paddingVertical: 10 },
});
