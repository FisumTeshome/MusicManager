import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { FLAVOUR_META, designTokens } from "@music-manager/shared";
import { mobileApi } from "../src/lib/api";
import { useTheme } from "../src/theme/ThemeProvider";

export default function StatsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: () => mobileApi.stats.get(),
  });
  const stats = statsQuery.data;
  const maxFlavourCount = Math.max(
    1,
    ...(stats?.byFlavour.map((f) => f.songCount) ?? [1]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Statistics</Text>
        </View>

        <View style={styles.grid}>
          {[
            { label: "Tracks", val: stats?.totalSongs ?? 0 },
            { label: "Total Plays", val: stats?.totalPlays ?? 0 },
            { label: "Albums", val: stats?.totalAlbums ?? 0 },
            { label: "Playlists", val: stats?.totalPlaylists ?? 0 },
          ].map((k) => (
            <View
              key={k.label}
              style={[styles.kpi, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.kpiVal, { color: colors.text }]}>{k.val}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{k.label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Tracks by Flavour</Text>
          {(stats?.byFlavour ?? []).map((row) => {
            const pct = Math.max(6, Math.round((row.songCount / maxFlavourCount) * 100));
            return (
              <View key={row.flavour} style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                    {row.label}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {row.songCount} tracks · {row.playCount} plays
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.surfaceElevated }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: FLAVOUR_META[row.flavour].color },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Top Artists</Text>
          {(stats?.topArtists ?? []).map((artist, idx) => (
            <View key={artist.artist} style={styles.rowBetween}>
              <Text style={{ color: colors.text, fontWeight: "600" }}>
                {idx + 1}. {artist.artist}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {artist.playCount} plays
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], gap: 16, paddingBottom: 60 },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 24, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpi: {
    width: "48%",
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
    padding: 14,
  },
  kpiVal: { fontSize: 24, fontWeight: "800" },
  card: { borderRadius: designTokens.radius.lg, borderWidth: 1, padding: 16, gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  barTrack: { height: 8, borderRadius: 99, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 99 },
});
