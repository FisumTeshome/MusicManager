import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { FLAVOUR_META, designTokens, getCurrentTrack } from "@music-manager/shared";
import { formatDuration } from "../src/lib/format";
import { useMobileAudioEngine } from "../src/player/MobileAudioController";
import { useMobilePlayer } from "../src/player/playerStore";

export default function NowPlayingScreen() {
  const router = useRouter();
  const { seekTo } = useMobileAudioEngine();
  const player = useMobilePlayer((s) => s.player);
  const actions = useMobilePlayer((s) => s.actions);
  const current = getCurrentTrack(player);

  // Swipe down to close modal gesture with Reanimated
  const translateY = useSharedValue(0);
  const closeModal = () => router.back();

  const panGesture = Gesture.Pan()
    .onUpdate((evt) => {
      if (evt.translationY > 0) {
        translateY.value = evt.translationY;
      }
    })
    .onEnd((evt) => {
      if (evt.translationY > 110 || evt.velocityY > 800) {
        runOnJS(closeModal)();
      } else {
        translateY.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!current) {
    return (
      <SafeAreaView style={styles.empty}>
        <Text style={{ color: "#fff", fontSize: 16 }}>No active track.</Text>
        <Pressable onPress={closeModal} style={{ marginTop: 12 }}>
          <Text style={{ color: "#1ED760", fontWeight: "700" }}>Close</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const flavourColor = current.flavour ? FLAVOUR_META[current.flavour].color : "#1ED760";
  const maxDur = player.duration || current.durationSec || 1;
  const progressPct = Math.min(100, (player.position / maxDur) * 100);

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[{ flex: 1 }, animatedStyle]}>
        <LinearGradient
          colors={[`${flavourColor}88`, "#0d0d12", "#09090B"]}
          style={{ flex: 1 }}
        >
          <SafeAreaView style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.grabber} />
              <View style={styles.topRow}>
                <Pressable onPress={closeModal} accessibilityLabel="Close Now Playing" style={{ padding: 6 }}>
                  <Ionicons name="chevron-down" size={28} color="#fff" />
                </Pressable>
                <Text style={styles.contextText}>
                  PLAYING FROM {player.context.type.toUpperCase()}
                </Text>
                <View style={{ width: 34 }} />
              </View>

              <View style={styles.artWrap}>
                {current.coverUrl ? (
                  <Image source={{ uri: current.coverUrl }} style={styles.art} />
                ) : (
                  <View style={[styles.art, { backgroundColor: flavourColor, alignItems: "center", justifyContent: "center" }]}>
                    <Ionicons name="musical-notes" size={76} color="#fff" />
                  </View>
                )}
              </View>

              <Text style={styles.trackTitle}>{current.title}</Text>
              <Text style={styles.trackArtist}>{current.artist}</Text>

              {/* Seek Bar + Quick Seek */}
              <View style={styles.progressSection}>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${progressPct}%` }]} />
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatDuration(player.position)}</Text>
                  <Text style={styles.timeText}>{formatDuration(maxDur)}</Text>
                </View>
              </View>

              {/* Transport Controls */}
              <View style={styles.controls}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    actions.toggleShuffle();
                  }}
                >
                  <Ionicons
                    name="shuffle"
                    size={24}
                    color={player.shuffle ? "#1ED760" : "rgba(255,255,255,0.7)"}
                  />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    if (player.position > 3) void seekTo(0);
                    actions.previous();
                  }}
                >
                  <Ionicons name="play-skip-back" size={32} color="#fff" />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    actions.togglePlay();
                  }}
                  style={styles.bigPlay}
                >
                  <Ionicons name={player.isPlaying ? "pause" : "play"} size={30} color="#09090B" />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    actions.next();
                  }}
                >
                  <Ionicons name="play-skip-forward" size={32} color="#fff" />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    actions.cycleRepeat();
                  }}
                >
                  <Ionicons
                    name="repeat"
                    size={24}
                    color={player.repeat !== "off" ? "#1ED760" : "rgba(255,255,255,0.7)"}
                  />
                </Pressable>
              </View>

              {/* Queue Preview */}
              <View style={styles.queueCard}>
                <Text style={styles.queueHeader}>
                  CONTEXT QUEUE ({player.queue.length})
                </Text>
                {player.queue.map((t, idx) => (
                  <Pressable
                    key={t.id}
                    onPress={() => actions.playTrack(player.context, player.originalOrder, t.id)}
                    style={[
                      styles.queueItem,
                      idx === player.currentIndex && { backgroundColor: "rgba(255,255,255,0.12)" },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        color: idx === player.currentIndex ? "#1ED760" : "#fff",
                        fontWeight: "600",
                        flex: 1,
                      }}
                    >
                      {idx + 1}. {t.title}
                    </Text>
                    <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>
                      {t.artist}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </SafeAreaView>
        </LinearGradient>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, backgroundColor: "#09090B", alignItems: "center", justifyContent: "center" },
  content: { padding: 24, alignItems: "center", paddingBottom: 60 },
  grabber: {
    width: 44,
    height: 4.5,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.35)",
    marginBottom: 12,
  },
  topRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  contextText: { color: "rgba(255,255,255,0.75)", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  artWrap: { marginVertical: 28 },
  art: { width: 270, height: 270, borderRadius: designTokens.radius.xl },
  trackTitle: { color: "#fff", fontSize: 24, fontWeight: "800", textAlign: "center" },
  trackArtist: { color: "rgba(255,255,255,0.75)", fontSize: 16, marginTop: 4 },
  progressSection: { width: "100%", marginTop: 26 },
  barTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#fff" },
  timeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  timeText: { color: "rgba(255,255,255,0.7)", fontSize: 12 },
  controls: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
  },
  bigPlay: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  queueCard: {
    width: "100%",
    marginTop: 30,
    borderRadius: designTokens.radius.lg,
    backgroundColor: "rgba(0,0,0,0.35)",
    padding: 14,
    gap: 6,
  },
  queueHeader: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontWeight: "800", marginBottom: 4 },
  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
});
