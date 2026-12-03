import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { FLAVOURS, FLAVOUR_LABELS, designTokens, type Flavour } from "@music-manager/shared";
import { MobileTrackRow } from "../../src/components/MobileTrackRow";
import { mobileApi } from "../../src/lib/api";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function SearchScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [rawQuery, setRawQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [flavour, setFlavour] = useState<Flavour | "">("");

  useEffect(() => {
    const id = setTimeout(() => setDebounced(rawQuery.trim()), 280);
    return () => clearTimeout(id);
  }, [rawQuery]);

  const songsQuery = useQuery({
    queryKey: ["songs", { q: debounced || undefined, flavour: flavour || undefined, limit: 30 }],
    queryFn: () =>
      mobileApi.songs.list({
        q: debounced || undefined,
        flavour: flavour || undefined,
        limit: 30,
      }),
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => mobileApi.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Search</Text>

        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            placeholder="Songs, artists, or albums..."
            placeholderTextColor={colors.textMuted}
            value={rawQuery}
            onChangeText={setRawQuery}
            style={[styles.input, { color: colors.text }]}
          />
          {rawQuery.length > 0 && (
            <Pressable onPress={() => setRawQuery("")}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Pressable
            onPress={() => setFlavour("")}
            style={[
              styles.chip,
              {
                backgroundColor: flavour === "" ? colors.accent : colors.surface,
                borderColor: flavour === "" ? colors.accent : colors.border,
              },
            ]}
          >
            <Text style={{ color: flavour === "" ? colors.accentForeground : colors.text, fontWeight: "700", fontSize: 12 }}>
              All
            </Text>
          </Pressable>
          {FLAVOURS.map((f) => {
            const selected = flavour === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFlavour(f)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? colors.accent : colors.surface,
                    borderColor: selected ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? colors.accentForeground : colors.text,
                    fontWeight: "700",
                    fontSize: 12,
                  }}
                >
                  {FLAVOUR_LABELS[f]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.count, { color: colors.textMuted }]}>
          {songsQuery.data?.total ?? 0} matching songs
        </Text>

        {(songsQuery.data?.items ?? []).map((song) => (
          <MobileTrackRow
            key={song.id}
            song={song}
            context={{ type: "search", id: `mobile:${debounced}:${flavour}` }}
            contextSongs={songsQuery.data?.items ?? []}
            onToggleFavorite={(id) => toggleFav.mutate(id)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], paddingBottom: 140 },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 12 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 8,
  },
  input: { flex: 1, fontSize: 15 },
  chips: { gap: 8, paddingVertical: 14 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  count: { fontSize: 12, fontWeight: "600", marginBottom: 10 },
});
