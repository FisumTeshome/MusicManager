import React, { createContext, useCallback, useContext, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { getCurrentTrack, type PersistedPlayerState } from "@music-manager/shared";
import { useAuth } from "../contexts/AuthContext";
import { mobileApi } from "../lib/api";
import { resolveMobileMediaUrl } from "../lib/mediaUrl";
import { mobilePlayerStore, songToMobileTrack, useMobilePlayer } from "./playerStore";

const ASYNC_STORAGE_KEY = "mm_mobile_player_state_v1";

interface MobileAudioContextValue {
  seekTo: (seconds: number) => Promise<void>;
}

const MobileAudioContext = createContext<MobileAudioContextValue>({
  seekTo: async () => {},
});

export function useMobileAudioEngine() {
  return useContext(MobileAudioContext);
}

/**
 * Root-mounted native audio controller powered by Expo SDK 54 `expo-audio`.
 * Supports background playback, lock-screen metadata & media controls, and
 * OS audio interruption handling (calls, headphones unplugged) on both Expo Go
 * and EAS/development builds across Android 15/16 and iOS.
 */
export function MobileAudioController({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const player = useMobilePlayer((s) => s.player);
  const actions = useMobilePlayer((s) => s.actions);
  const currentTrack = getCurrentTrack(player);

  const nativePlayer = useAudioPlayer(null, {
    updateInterval: 500,
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(nativePlayer);

  const loadedTrackIdRef = useRef<string | null>(null);
  const recordedPlayRef = useRef<string | null>(null);
  const restoredForUserRef = useRef<string | null>(null);
  const wasPlayingRef = useRef(false);
  const handledFinishRef = useRef(false);

  const persistState = useCallback(
    async (syncServer: boolean) => {
      const state = mobilePlayerStore.getState().player;
      if (state.queue.length === 0) return;
      const snapshot = mobilePlayerStore.getState().actions.serialize();
      try {
        await AsyncStorage.setItem(ASYNC_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore storage errors
      }
      if (syncServer && user) {
        try {
          await mobileApi.playerState.save({
            contextType: state.context.type,
            contextId: state.context.id,
            queueIds: state.queue.map((t) => t.id),
            currentIndex: state.currentIndex,
            position: state.position,
            shuffle: state.shuffle,
            repeat: state.repeat,
            volume: state.volume,
          });
        } catch {
          // Ignore background sync failures
        }
      }
    },
    [user],
  );

  // Configure background audio & exclusive focus (required for lock-screen controls)
  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    }).catch(() => {});

    return () => {
      try {
        nativePlayer.clearLockScreenControls();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [nativePlayer]);

  // React to real-time playback status updates from expo-audio
  useEffect(() => {
    if (!status.isLoaded) return;

    actions.setPosition(status.currentTime);
    if (status.duration > 0) {
      actions.setDuration(status.duration);
    }

    if (status.isBuffering) {
      actions.setStatus("loading");
    } else if (status.playing) {
      wasPlayingRef.current = true;
      handledFinishRef.current = false;
      actions.setStatus("playing");
    } else if (wasPlayingRef.current && !status.didJustFinish) {
      // Handle OS audio interruptions (calls, headphone unplug, lock-screen pause)
      wasPlayingRef.current = false;
      if (mobilePlayerStore.getState().player.isPlaying) {
        actions.setPlaying(false);
      }
      void persistState(true);
    }

    if (status.didJustFinish && !handledFinishRef.current) {
      handledFinishRef.current = true;
      wasPlayingRef.current = false;
      actions.next();
    }
  }, [
    status.isLoaded,
    status.currentTime,
    status.duration,
    status.isBuffering,
    status.playing,
    status.didJustFinish,
    actions,
    persistState,
  ]);

  // Restore last queue & position PAUSED on launch (Rule 7)
  useEffect(() => {
    if (!user || restoredForUserRef.current === user.id) return;
    restoredForUserRef.current = user.id;

    let cancelled = false;
    async function restore() {
      try {
        const res = await mobileApi.playerState.get();
        if (!cancelled && res.state && res.state.queue.length > 0) {
          const tracks = res.state.queue.map(songToMobileTrack);
          const ctx =
            res.state.contextType === "library" || res.state.contextType === "favorites"
              ? ({ type: res.state.contextType, id: null } as const)
              : ({
                  type: res.state.contextType,
                  id: res.state.contextId ?? "default",
                } as const);
          actions.restore({
            context: ctx,
            queue: tracks,
            originalOrder: tracks,
            currentIndex: res.state.currentIndex,
            shuffle: res.state.shuffle,
            repeat: res.state.repeat,
            position: res.state.position,
            duration: tracks[res.state.currentIndex]?.durationSec ?? 0,
            volume: res.state.volume,
          });
          return;
        }
      } catch {
        // Fall through to AsyncStorage
      }

      try {
        const raw = await AsyncStorage.getItem(ASYNC_STORAGE_KEY);
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw) as PersistedPlayerState;
          if (parsed && Array.isArray(parsed.queue) && parsed.queue.length > 0) {
            actions.restore(parsed);
          }
        }
      } catch {
        // Ignore corrupt local state
      }
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, [user, actions]);

  // Synchronize player-core track, volume, lock-screen metadata & play/pause with expo-audio
  useEffect(() => {
    if (!currentTrack) {
      loadedTrackIdRef.current = null;
      wasPlayingRef.current = false;
      try {
        nativePlayer.pause();
        nativePlayer.clearLockScreenControls();
      } catch {
        // Ignore
      }
      return;
    }

    const audioUri = resolveMobileMediaUrl(currentTrack.audioUrl) ?? currentTrack.audioUrl;
    const artworkUrl = resolveMobileMediaUrl(currentTrack.coverUrl) ?? undefined;

    try {
      nativePlayer.volume = player.muted ? 0 : player.volume;

      if (loadedTrackIdRef.current !== currentTrack.id) {
        loadedTrackIdRef.current = currentTrack.id;
        recordedPlayRef.current = null;
        wasPlayingRef.current = false;
        handledFinishRef.current = false;
        nativePlayer.replace({ uri: audioUri });

        nativePlayer.setActiveForLockScreen(
          true,
          {
            title: currentTrack.title,
            artist: currentTrack.artist,
            albumTitle: currentTrack.albumTitle ?? "MusicManager",
            ...(artworkUrl ? { artworkUrl } : {}),
          },
          {
            showSeekForward: true,
            showSeekBackward: true,
          },
        );

        const initialPos = mobilePlayerStore.getState().player.position;
        if (initialPos > 1) {
          void nativePlayer.seekTo(initialPos).catch(() => {});
        }
      }

      if (player.isPlaying) {
        nativePlayer.play();
        if (user && recordedPlayRef.current !== currentTrack.id) {
          recordedPlayRef.current = currentTrack.id;
          void mobileApi.songs.recordPlay(currentTrack.id).catch(() => {});
        }
      } else {
        wasPlayingRef.current = false;
        nativePlayer.pause();
        void persistState(true);
      }
    } catch (err) {
      actions.handleTrackError(err instanceof Error ? err.message : "Audio playback failed");
    }
  }, [
    nativePlayer,
    currentTrack,
    player.isPlaying,
    player.volume,
    player.muted,
    user,
    actions,
    persistState,
  ]);

  // Periodic persistence every 5 seconds while playing
  useEffect(() => {
    const id = setInterval(() => {
      if (mobilePlayerStore.getState().player.isPlaying) {
        void persistState(true);
      }
    }, 5000);
    return () => clearInterval(id);
  }, [persistState]);

  const seekTo = useCallback(
    async (seconds: number) => {
      const clamped = Math.max(0, seconds);
      actions.setPosition(clamped);
      try {
        await nativePlayer.seekTo(clamped);
      } catch {
        // Ignore seek failures while loading
      }
    },
    [nativePlayer, actions],
  );

  return (
    <MobileAudioContext.Provider value={{ seekTo }}>
      {children}
    </MobileAudioContext.Provider>
  );
}
