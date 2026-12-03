import type { PlayerContext, PlayerState, RepeatMode, Track } from "./types.js";
import { createInitialPlayerState } from "./types.js";

export function sameContext(a: PlayerContext, b: PlayerContext): boolean {
  return a.type === b.type && a.id === b.id;
}

function shufflePermutation(queue: Track[], current: Track | undefined): Track[] {
  if (!current) return [];
  const others = queue.filter((track) => track.id !== current.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j]!, others[i]!];
  }
  return [current, ...others];
}

export function playContextTrack(state: PlayerState, context: PlayerContext, queue: Track[], trackId: string): PlayerState {
  const index = queue.findIndex((track) => track.id === trackId);
  if (index < 0) return state;
  const nextQueue = state.shuffle ? shufflePermutation(queue, queue[index]) : queue;
  const nextIndex = nextQueue.findIndex((track) => track.id === trackId);
  return {
    ...state,
    context,
    queue: nextQueue,
    originalOrder: queue,
    currentIndex: nextIndex,
    isPlaying: true,
    position: 0,
    duration: queue[index]?.durationSec ?? 0,
    status: "loading",
  };
}

export function setPlaying(state: PlayerState, isPlaying: boolean): PlayerState {
  return {
    ...state,
    isPlaying,
    status: isPlaying ? "playing" : "paused",
  };
}

export function setPosition(state: PlayerState, position: number): PlayerState {
  return { ...state, position: Math.max(0, position) };
}

export function setVolume(state: PlayerState, volume: number): PlayerState {
  return { ...state, volume: Math.min(1, Math.max(0, volume)) };
}

export function setRepeat(state: PlayerState, repeat: RepeatMode): PlayerState {
  return { ...state, repeat };
}

export function setShuffle(state: PlayerState, enabled: boolean): PlayerState {
  if (enabled === state.shuffle) return state;
  const current = state.queue[state.currentIndex];
  if (!enabled) {
    const index = current ? state.originalOrder.findIndex((track) => track.id === current.id) : -1;
    return { ...state, shuffle: false, queue: state.originalOrder, currentIndex: index };
  }
  const shuffled = shufflePermutation(state.queue, current);
  return { ...state, shuffle: true, queue: shuffled, originalOrder: state.queue, currentIndex: shuffled.length ? 0 : -1 };
}

export function previous(state: PlayerState): PlayerState {
  if (state.currentIndex < 0) return state;
  if (state.position > 3) return setPosition(state, 0);
  if (state.queue.length === 0) return state;

  const previousIndex = state.currentIndex - 1;
  if (previousIndex < 0) {
    if (state.repeat === "all") {
      const index = state.queue.length - 1;
      return startTrackAt(state, index);
    }
    return setPosition(state, 0);
  }
  return startTrackAt(state, previousIndex);
}

export function next(state: PlayerState): PlayerState {
  if (state.currentIndex < 0 || state.queue.length === 0) return state;
  if (state.repeat === "one") return setPosition(state, 0);

  const index = state.currentIndex + 1;
  if (index < state.queue.length) return startTrackAt(state, index);
  if (state.repeat === "all") return startTrackAt(state, 0);
  return {
    ...state,
    isPlaying: false,
    position: 0,
    status: "idle",
  };
}

function startTrackAt(state: PlayerState, index: number): PlayerState {
  const track = state.queue[index];
  if (!track) return state;
  return {
    ...state,
    currentIndex: index,
    isPlaying: true,
    position: 0,
    duration: track.durationSec,
    status: "loading",
  };
}

export function updatePlayingQueue(state: PlayerState, newQueue: Track[]): PlayerState {
  if (!state.queue.length && state.currentIndex < 0) {
    return { ...state, queue: newQueue, originalOrder: newQueue };
  }

  const current = state.queue[state.currentIndex];
  if (!current) return { ...state, queue: newQueue, originalOrder: newQueue, currentIndex: -1, isPlaying: false, status: "idle" };

  const stillExists = newQueue.findIndex((track) => track.id === current.id);
  if (stillExists >= 0) {
    const originalCurrent = state.originalOrder.findIndex((track) => track.id === current.id);
    const nextOriginal = state.originalOrder
      .filter((track) => newQueue.some((candidate) => candidate.id === track.id))
      .concat(newQueue.filter((track) => !state.originalOrder.some((candidate) => candidate.id === track.id)));

    if (state.shuffle) {
      const nextQueue = [current, ...newQueue.filter((track) => track.id !== current.id)];
      return { ...state, queue: nextQueue, originalOrder: nextOriginal, currentIndex: 0 };
    }
    return { ...state, queue: newQueue, originalOrder: nextOriginal, currentIndex: stillExists };
  }

  if (newQueue.length === 0) {
    return { ...state, queue: [], originalOrder: [], currentIndex: -1, isPlaying: false, position: 0, status: "idle" };
  }

  const oldIndex = state.currentIndex;
  const nextIndex = Math.min(oldIndex, newQueue.length - 1);
  return startTrackAt({ ...state, queue: newQueue, originalOrder: newQueue }, nextIndex);
}

export function restorePlayerState(saved: PlayerState): PlayerState {
  return {
    ...saved,
    isPlaying: false,
    status: "paused",
  };
}

export function createPlayerState(): PlayerState {
  return createInitialPlayerState();
}

export function isNowPlaying(state: PlayerState, context: PlayerContext, trackId: string): boolean {
  const current = state.queue[state.currentIndex];
  return sameContext(state.context, context) && current?.id === trackId;
}
