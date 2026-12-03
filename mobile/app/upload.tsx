import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  FLAVOURS,
  FLAVOUR_LABELS,
  MAX_AUDIO_FILE_BYTES,
  designTokens,
  type Flavour,
} from "@music-manager/shared";
import { mobileApi, uploadUriWithProgress } from "../src/lib/api";
import { useTheme } from "../src/theme/ThemeProvider";

export default function UploadScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const [audioKey, setAudioKey] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState(0);
  const [mimeType, setMimeType] = useState<(typeof ALLOWED_AUDIO_MIME_TYPES)[number]>("audio/mpeg");
  const [durationSec, setDurationSec] = useState(0);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [flavour, setFlavour] = useState<Flavour | "">("");
  const [newAlbumTitle, setNewAlbumTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverKey, setCoverKey] = useState<string | null>(null);

  const pickAudio = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "audio/*"],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    const size = asset.size ?? 0;
    const mime = asset.mimeType ?? "audio/mpeg";
    if (size > MAX_AUDIO_FILE_BYTES) {
      Alert.alert("File too large", "Maximum audio size is 25 MB.");
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const presigned = await mobileApi.uploads.presign({
        kind: "audio",
        fileName: asset.name,
        mimeType: mime,
        fileSize: Math.max(1, size),
      });
      await uploadUriWithProgress(presigned.uploadUrl, asset.uri, presigned.headers, setProgress);
      const meta = await mobileApi.uploads.extractMetadata(presigned.key, mime);
      setAudioKey(presigned.key);
      setAudioUrl(presigned.publicUrl);
      setFileSize(meta.fileSize);
      setMimeType(meta.mimeType as typeof mimeType);
      setDurationSec(meta.durationSec);
      if (!title.trim()) setTitle(meta.title || asset.name.replace(/\.[^.]+$/, ""));
      if (!artist.trim() && meta.artist) setArtist(meta.artist);
      if (meta.album && !newAlbumTitle.trim()) setNewAlbumTitle(meta.album);
      if (meta.coverUrl) {
        setCoverUrl(meta.coverUrl);
        setCoverKey(meta.coverKey);
      }
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Could not upload track");
    } finally {
      setUploading(false);
    }
  };

  const publish = useMutation({
    mutationFn: async (allowDuplicate: boolean) =>
      mobileApi.songs.create({
        title: title.trim(),
        artist: artist.trim(),
        flavour: flavour as Flavour,
        ...(newAlbumTitle.trim() ? { newAlbumTitle: newAlbumTitle.trim() } : {}),
        durationSec,
        audioUrl: audioUrl!,
        audioKey: audioKey!,
        coverUrl,
        coverKey,
        fileSize,
        mimeType,
        allowDuplicate,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      Alert.alert("Published", "Your track is now in your library!");
      router.back();
    },
    onError: (err: Error) => Alert.alert("Error", err.message),
  });

  const handleSave = async () => {
    if (!audioKey || !audioUrl) {
      Alert.alert("Missing audio", "Please pick and upload an audio file first.");
      return;
    }
    if (!flavour) {
      Alert.alert("Flavour required", "Please choose one of the 5 musical flavours.");
      return;
    }
    if (!title.trim() || !artist.trim()) {
      Alert.alert("Missing details", "Title and artist are required.");
      return;
    }

    const dup = await mobileApi.songs.checkDuplicate(title.trim(), artist.trim());
    if (dup.duplicate) {
      Alert.alert(
        "Duplicate track detected",
        `"${title.trim()}" by ${artist.trim()} already exists in your library. Save anyway?`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Save Anyway", onPress: () => publish.mutate(true) },
        ],
      );
      return;
    }
    publish.mutate(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Upload Track</Text>
        </View>

        <Pressable
          onPress={() => void pickAudio()}
          disabled={uploading}
          style={[styles.dropzone, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="cloud-upload-outline" size={32} color={colors.accent} />
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>
            {uploading
              ? `Uploading... ${progress}%`
              : audioKey
                ? "Audio ready (tap to replace)"
                : "Select MP3, M4A, WAV, or OGG"}
          </Text>
          {uploading && (
            <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
              <View style={[styles.barFill, { width: `${progress}%`, backgroundColor: colors.accent }]} />
            </View>
          )}
        </Pressable>

        <Text style={[styles.label, { color: colors.textMuted }]}>TITLE *</Text>
        <TextInput
          placeholder="Track title"
          placeholderTextColor={colors.textMuted}
          value={title}
          onChangeText={setTitle}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
        />

        <Text style={[styles.label, { color: colors.textMuted }]}>ARTIST *</Text>
        <TextInput
          placeholder="Artist name"
          placeholderTextColor={colors.textMuted}
          value={artist}
          onChangeText={setArtist}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
        />

        <Text style={[styles.label, { color: colors.textMuted }]}>FLAVOUR * (REQUIRED)</Text>
        <View style={styles.flavourGrid}>
          {FLAVOURS.map((f) => {
            const active = flavour === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFlavour(f)}
                style={[
                  styles.flavourChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? colors.accentForeground : colors.text,
                    fontWeight: "700",
                    fontSize: 12,
                  }}
                >
                  {FLAVOUR_LABELS[f]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.label, { color: colors.textMuted }]}>ALBUM (OPTIONAL)</Text>
        <TextInput
          placeholder="Album name (creates automatically if new)"
          placeholderTextColor={colors.textMuted}
          value={newAlbumTitle}
          onChangeText={setNewAlbumTitle}
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
        />

        <Pressable
          onPress={() => void handleSave()}
          disabled={publish.isPending || uploading}
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
        >
          <Text style={{ color: colors.accentForeground, fontWeight: "800", fontSize: 15 }}>
            {publish.isPending ? "Publishing..." : "Publish Track"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: designTokens.spacing[4], gap: 12, paddingBottom: 60 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  title: { fontSize: 24, fontWeight: "800" },
  dropzone: {
    alignItems: "center",
    justifyContent: "center",
    padding: 26,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    gap: 8,
  },
  barBg: { width: "100%", height: 6, borderRadius: 99, overflow: "hidden" },
  barFill: { height: "100%" },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginTop: 4 },
  input: { height: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  flavourGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flavourChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  primaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
});
