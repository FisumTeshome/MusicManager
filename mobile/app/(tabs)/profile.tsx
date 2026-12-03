import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { designTokens } from "@music-manager/shared";
import { useAuth } from "../../src/contexts/AuthContext";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function ProfileScreen() {
  const { user, updateProfile, logout } = useAuth();
  const { mode, colors, toggleMode } = useTheme();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ displayName: displayName.trim() });
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Profile & Settings</Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.textMuted }]}>DISPLAY NAME</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            style={[
              styles.input,
              { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border },
            ]}
          />
          <Text style={[styles.label, { color: colors.textMuted }]}>EMAIL</Text>
          <Text style={{ color: colors.text, fontSize: 14 }}>{user?.email}</Text>
          <Pressable
            onPress={onSave}
            disabled={saving}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={{ color: colors.accentForeground, fontWeight: "700" }}>
              {saving ? "Saving..." : "Save Profile"}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable onPress={toggleMode} style={styles.menuRow}>
            <Ionicons name={mode === "dark" ? "sunny-outline" : "moon-outline"} size={20} color={colors.accent} />
            <Text style={[styles.menuText, { color: colors.text }]}>
              Switch to {mode === "dark" ? "Light" : "Dark"} Theme
            </Text>
          </Pressable>
          <Pressable onPress={() => router.push("/stats")} style={styles.menuRow}>
            <Ionicons name="bar-chart-outline" size={20} color={colors.accent} />
            <Text style={[styles.menuText, { color: colors.text }]}>Listening Statistics</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/upload")} style={styles.menuRow}>
            <Ionicons name="cloud-upload-outline" size={20} color={colors.accent} />
            <Text style={[styles.menuText, { color: colors.text }]}>Upload Track</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void logout()}
          style={[styles.logoutBtn, { borderColor: colors.danger }]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontWeight: "700" }}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], paddingBottom: 140, gap: 16 },
  title: { fontSize: 28, fontWeight: "800" },
  card: { borderRadius: designTokens.radius.lg, borderWidth: 1, padding: 16, gap: 10 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  input: { height: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  primaryBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  menuText: { fontSize: 15, fontWeight: "600" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
  },
});
