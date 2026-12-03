import { createStore, type StoreApi } from "zustand/vanilla";
import {
  cycleRepeat,
  getCurrentTrack,
  handleTrackError,
  isNowPlaying,
  next,
  playContextTrack,
  previous,
  restorePlayerState,
  serializePlayerState,
  setDuration,
  setPlaying,
  setPosition,
  setRepeat,
  setShuffle,
  setStatus,
  setVolume,
  toggleMute,
  togglePlay,
  updatePlayingQueue,
  updateTrackInQueue,
} from "./player-core.js";
import {
  createInitialPlayerState,
  type PersistedPlayerState,
  type PlayerContext,
  type PlayerState,
  type PlayerStatus,
  type RepeatMode,
  type Track,
} from "./types.js";

export interface PlayerStoreActions {
  playTrack: (context: PlayerContext, queue: Track[], trackId: string) => void;
  setPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  setStatus: (status: PlayerStatus) => void;
  setPosition: (position: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setRepeat: (repeat: RepeatMode) => void;
  cycleRepeat: () => void;
  setShuffle: (enabled: boolean) => void;
  toggleShuffle: () => void;
  next: () => void;
  previous: () => void;
  handleTrackError: (message: string) => void;
  syncContextQueue: (context: PlayerContext, queue: Track[]) => void;
  updateTrackMetadata: (track: Track) => void;
  restore: (saved: PersistedPlayerState | PlayerState) => void;
  reset: () => void;
  getCurrentTrack: () => Track | null;
  isTrackNowPlaying: (context: PlayerContext, trackId: string) => boolean;
  serialize: () => PersistedPlayerState;
}

export interface PlayerStoreState {
  player: PlayerState;
  actions: PlayerStoreActions;
}

export type PlayerStore = StoreApi<PlayerStoreState>;

export function createPlayerStore(initial?: PlayerState): PlayerStore {
  return createStore<PlayerStoreState>((set, get) => ({
    player: initial ?? createInitialPlayerState(),
    actions: {
      playTrack: (context, queue, trackId) =>
        set((s) => ({ player: playContextTrack(s.player, context, queue, trackId) })),
      setPlaying: (playing) => set((s) => ({ player: setPlaying(s.player, playing) })),
      togglePlay: () => set((s) => ({ player: togglePlay(s.player) })),
      setStatus: (status) => set((s) => ({ player: setStatus(s.player, status) })),
      setPosition: (position) => set((s) => ({ player: setPosition(s.player, position) })),
      setDuration: (duration) => set((s) => ({ player: setDuration(s.player, duration) })),
      setVolume: (volume) => set((s) => ({ player: setVolume(s.player, volume) })),
      toggleMute: () => set((s) => ({ player: toggleMute(s.player) })),
      setRepeat: (repeat) => set((s) => ({ player: setRepeat(s.player, repeat) })),
      cycleRepeat: () => set((s) => ({ player: cycleRepeat(s.player) })),
      setShuffle: (enabled) => set((s) => ({ player: setShuffle(s.player, enabled) })),
      toggleShuffle: () => set((s) => ({ player: setShuffle(s.player, !s.player.shuffle) })),
      next: () => set((s) => ({ player: next(s.player) })),
      previous: () => set((s) => ({ player: previous(s.player) })),
      handleTrackError: (message) => set((s) => ({ player: handleTrackError(s.player, message) })),
      syncContextQueue: (context, queue) =>
        set((s) => ({ player: updatePlayingQueue(s.player, context, queue) })),
      updateTrackMetadata: (track) =>
        set((s) => ({ player: updateTrackInQueue(s.player, track) })),
      restore: (saved) => set(() => ({ player: restorePlayerState(saved) })),
      reset: () => set(() => ({ player: createInitialPlayerState() })),
      getCurrentTrack: () => getCurrentTrack(get().player),
      isTrackNowPlaying: (context, trackId) => isNowPlaying(get().player, context, trackId),
      serialize: () => serializePlayerState(get().player),
    },
  }));
}
