import React, { createContext, useCallback, useContext, useEffect, useRef } from "react";
import { getCurrentTrack, type PersistedPlayerState } from "@music-manager/shared";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import { playerStore, songToTrack, usePlayerStore } from "./playerStore";

const LOCAL_STORAGE_KEY = "mm_player_state_v1";

interface AudioEngineContextValue {
  seekTo: (seconds: number) => void;
  getAnalyser: () => AnalyserNode | null;
}

const AudioEngineContext = createContext<AudioEngineContextValue>({
  seekTo: () => {},
  getAnalyser: () => null,
});

export function useAudioEngine() {
  return useContext(AudioEngineContext);
}

/**
 * Root-mounted AudioController owning a SINGLE HTMLAudioElement outside all route components,
 * ensuring navigation never interrupts playback.
 */
export function AudioController({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const loadedTrackIdRef = useRef<string | null>(null);
  const recordedPlayTrackRef = useRef<string | null>(null);
  const restoredForUserRef = useRef<string | null>(null);

  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);
  const currentTrack = getCurrentTrack(player);

  // Create one persistent HTMLAudioElement at root mount
  if (typeof window !== "undefined" && !audioRef.current) {
    const el = new Audio();
    el.preload = "metadata";
    el.crossOrigin = "anonymous";
    audioRef.current = el;
  }

  const ensureWebAudioAnalyser = useCallback((): AnalyserNode | null => {
    const audio = audioRef.current;
    if (!audio || typeof window === "undefined") return null;
    if (analyserRef.current) {
      if (audioCtxRef.current?.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return analyserRef.current;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx || sourceConnectedRef.current) return null;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceConnectedRef.current = true;
      return analyser;
    } catch {
      return null;
    }
  }, []);

  const persistPlayerState = useCallback(
    async (syncServer: boolean) => {
      const state = playerStore.getState().player;
      if (state.queue.length === 0) return;

      const snapshot = playerStore.getState().actions.serialize();
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore quota errors
      }

      if (syncServer && user) {
        try {
          await api.playerState.save({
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
          // Non-fatal background sync error
        }
      }
    },
    [user],
  );

  // Restore last queue, index, and position PAUSED on launch (Rule 7)
  useEffect(() => {
    if (!user) {
      restoredForUserRef.current = null;
      return;
    }
    if (restoredForUserRef.current === user.id) return;
    restoredForUserRef.current = user.id;

    let cancelled = false;
    async function restore() {
      // 1. Try server cross-device state first
      try {
        const res = await api.playerState.get();
        if (!cancelled && res.state && res.state.queue.length > 0) {
          const tracks = res.state.queue.map(songToTrack);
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
        // Fall back to localStorage
      }

      // 2. Fallback to localStorage snapshot
      try {
        const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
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

  // Wire native HTMLAudioElement events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      actions.setPosition(audio.currentTime);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        actions.setDuration(audio.duration);
      }
      const desiredPos = playerStore.getState().player.position;
      if (desiredPos > 0 && Math.abs(audio.currentTime - desiredPos) > 1.5) {
        try {
          audio.currentTime = Math.min(desiredPos, audio.duration || desiredPos);
        } catch {
          // ignore
        }
      }
    };
    const onWaiting = () => {
      if (playerStore.getState().player.isPlaying) {
        actions.setStatus("loading");
      }
    };
    const onPlaying = () => {
      actions.setStatus("playing");
    };
    const onPause = () => {
      const s = playerStore.getState().player;
      if (!audio.ended && s.currentIndex >= 0 && s.isPlaying) {
        actions.setPlaying(false);
      }
      void persistPlayerState(true);
    };
    const onEnded = () => {
      actions.next();
    };
    const onError = () => {
      const track = getCurrentTrack(playerStore.getState().player);
      if (!track) return;
      toast.error(`Could not play "${track.title}". Skipping to next track.`);
      actions.handleTrackError(`Audio failed to load for ${track.title}`);
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [actions, persistPlayerState]);

  // Synchronize currentTrack and play/pause state with HTMLAudioElement
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentTrack) {
      audio.pause();
      audio.removeAttribute("src");
      loadedTrackIdRef.current = null;
      return;
    }

    const trackChanged = loadedTrackIdRef.current !== currentTrack.id;
    if (trackChanged) {
      loadedTrackIdRef.current = currentTrack.id;
      recordedPlayTrackRef.current = null;
      audio.src = currentTrack.audioUrl;
      audio.load();
    }

    if (player.isPlaying) {
      if (audioCtxRef.current?.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => {});
      }
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            actions.setStatus("playing");
            if (user && recordedPlayTrackRef.current !== currentTrack.id) {
              recordedPlayTrackRef.current = currentTrack.id;
              void api.songs.recordPlay(currentTrack.id).catch(() => {});
            }
          })
          .catch(() => {
            // Browser autoplay policy blocked playback; reflect paused state cleanly
            actions.setPlaying(false);
          });
      }
    } else {
      audio.pause();
    }
  }, [currentTrack, player.isPlaying, actions, user]);

  // Sync volume & mute
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = player.muted ? 0 : player.volume;
    audio.muted = player.muted;
  }, [player.volume, player.muted]);

  // Periodic persistence every 5 seconds while playing + beforeunload
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (playerStore.getState().player.isPlaying) {
        void persistPlayerState(true);
      }
    }, 5000);

    const onBeforeUnload = () => {
      void persistPlayerState(false);
    };
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [persistPlayerState]);

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      const clamped = Math.max(0, seconds);
      if (audio) {
        try {
          audio.currentTime = clamped;
        } catch {
          // ignore
        }
      }
      actions.setPosition(clamped);
    },
    [actions],
  );

  // Media Session API (OS media keys & lock-screen metadata)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (!currentTrack) {
      ms.metadata = null;
      return;
    }

    if (typeof MediaMetadata !== "undefined") {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.albumTitle ?? "MusicManager",
        artwork: currentTrack.coverUrl
          ? [{ src: currentTrack.coverUrl, sizes: "512x512" }]
          : [],
      });
    }
    ms.playbackState = player.isPlaying ? "playing" : "paused";

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action in some browsers
      }
    };

    safeSetHandler("play", () => actions.setPlaying(true));
    safeSetHandler("pause", () => actions.setPlaying(false));
    safeSetHandler("previoustrack", () => {
      if (playerStore.getState().player.position > 3) {
        seekTo(0);
      }
      actions.previous();
    });
    safeSetHandler("nexttrack", () => actions.next());
    safeSetHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });
  }, [currentTrack, player.isPlaying, actions, seekTo]);

  // Global keyboard shortcuts (Space, Arrows, M for mute)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      const state = playerStore.getState().player;
      if (state.queue.length === 0) return;

      if (event.code === "Space") {
        event.preventDefault();
        actions.togglePlay();
      } else if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        actions.toggleMute();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (event.shiftKey) {
          actions.next();
        } else {
          seekTo(Math.min(state.duration || state.position + 5, state.position + 5));
        }
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (event.shiftKey) {
          if (state.position > 3) seekTo(0);
          actions.previous();
        } else {
          seekTo(Math.max(0, state.position - 5));
        }
      } else if (event.key === "ArrowUp" && event.shiftKey) {
        event.preventDefault();
        actions.setVolume(Math.min(1, state.volume + 0.1));
      } else if (event.key === "ArrowDown" && event.shiftKey) {
        event.preventDefault();
        actions.setVolume(Math.max(0, state.volume - 0.1));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions, seekTo]);

  return (
    <AudioEngineContext.Provider value={{ seekTo, getAnalyser: ensureWebAudioAnalyser }}>
      {children}
    </AudioEngineContext.Provider>
  );
}
