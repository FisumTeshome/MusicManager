import type {
  PersistedPlayerState,
  PlayerContext,
  PlayerState,
  PlayerStatus,
  RepeatMode,
  Track,
} from "./types.js";
import { createInitialPlayerState } from "./types.js";

export function sameContext(a: PlayerContext, b: PlayerContext): boolean {
  return a.type === b.type && a.id === b.id;
}

function shufflePermutation(
  queue: Track[],
  current: Track | undefined,
  rng: () => number = Math.random,
): Track[] {
  if (!current) return [];
  const others = queue.filter((track) => track.id !== current.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = others[i]!;
    others[i] = others[j]!;
    others[j] = tmp;
  }
  return [current, ...others];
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
    errorMessage: null,
  };
}

export function getCurrentTrack(state: PlayerState): Track | null {
  if (state.currentIndex < 0 || state.currentIndex >= state.queue.length) return null;
  return state.queue[state.currentIndex] ?? null;
}

export function playContextTrack(
  state: PlayerState,
  context: PlayerContext,
  queue: Track[],
  trackId: string,
  rng: () => number = Math.random,
): PlayerState {
  const index = queue.findIndex((track) => track.id === trackId);
  if (index < 0) return state;

  const target = queue[index]!;
  const nextQueue = state.shuffle ? shufflePermutation(queue, target, rng) : [...queue];
  const nextIndex = nextQueue.findIndex((track) => track.id === trackId);

  return {
    ...state,
    context,
    queue: nextQueue,
    originalOrder: [...queue],
    currentIndex: nextIndex,
    isPlaying: true,
    position: 0,
    duration: target.durationSec,
    status: "loading",
    errorMessage: null,
    failedTrackIds: [],
  };
}

export function setPlaying(state: PlayerState, isPlaying: boolean): PlayerState {
  if (state.currentIndex < 0 || state.queue.length === 0) return state;
  return {
    ...state,
    isPlaying,
    status: isPlaying ? "playing" : "paused",
    errorMessage: isPlaying ? null : state.errorMessage,
  };
}

export function togglePlay(state: PlayerState): PlayerState {
  if (state.queue.length === 0) return state;
  if (state.currentIndex < 0) {
    return startTrackAt(state, 0);
  }
  return setPlaying(state, !state.isPlaying);
}

export function setStatus(state: PlayerState, status: PlayerStatus): PlayerState {
  return {
    ...state,
    status,
    isPlaying: status === "playing" || status === "loading" ? state.isPlaying : false,
  };
}

export function setPosition(state: PlayerState, position: number): PlayerState {
  const clamped = Math.max(0, Number.isFinite(position) ? position : 0);
  return { ...state, position: clamped };
}

export function setDuration(state: PlayerState, duration: number): PlayerState {
  const clamped = Math.max(0, Number.isFinite(duration) ? duration : 0);
  return { ...state, duration: clamped };
}

export function setVolume(state: PlayerState, volume: number): PlayerState {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 1));
  return { ...state, volume: clamped, muted: clamped === 0 };
}

export function toggleMute(state: PlayerState): PlayerState {
  return { ...state, muted: !state.muted };
}

export function setRepeat(state: PlayerState, repeat: RepeatMode): PlayerState {
  return { ...state, repeat };
}

export function cycleRepeat(state: PlayerState): PlayerState {
  const nextMode: RepeatMode =
    state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off";
  return { ...state, repeat: nextMode };
}

export function setShuffle(
  state: PlayerState,
  enabled: boolean,
  rng: () => number = Math.random,
): PlayerState {
  if (enabled === state.shuffle) return state;
  const current = getCurrentTrack(state);

  if (!enabled) {
    const index = current
      ? state.originalOrder.findIndex((track) => track.id === current.id)
      : -1;
    return {
      ...state,
      shuffle: false,
      queue: [...state.originalOrder],
      currentIndex: index,
    };
  }

  if (!current) {
    return { ...state, shuffle: true };
  }

  const shuffled = shufflePermutation(state.originalOrder, current, rng);
  return {
    ...state,
    shuffle: true,
    queue: shuffled,
    currentIndex: shuffled.length > 0 ? 0 : -1,
  };
}

export function previous(state: PlayerState): PlayerState {
  if (state.currentIndex < 0 || state.queue.length === 0) return state;
  if (state.position > 3) {
    return setPosition(state, 0);
  }

  const previousIndex = state.currentIndex - 1;
  if (previousIndex < 0) {
    if (state.repeat === "all") {
      return startTrackAt(state, state.queue.length - 1);
    }
    return setPosition(state, 0);
  }
  return startTrackAt(state, previousIndex);
}

export function next(state: PlayerState): PlayerState {
  if (state.currentIndex < 0 || state.queue.length === 0) return state;
  if (state.repeat === "one") {
    return {
      ...state,
      position: 0,
      isPlaying: true,
      status: "loading",
    };
  }

  const index = state.currentIndex + 1;
  if (index < state.queue.length) {
    return startTrackAt(state, index);
  }
  if (state.repeat === "all") {
    return startTrackAt(state, 0);
  }
  return {
    ...state,
    isPlaying: false,
    position: 0,
    status: "idle",
  };
}

export function handleTrackError(state: PlayerState, message: string): PlayerState {
  const current = getCurrentTrack(state);
  if (!current) {
    return { ...state, isPlaying: false, status: "error", errorMessage: message };
  }

  const failedTrackIds = state.failedTrackIds.includes(current.id)
    ? state.failedTrackIds
    : [...state.failedTrackIds, current.id];

  for (let offset = 1; offset < state.queue.length; offset += 1) {
    const candidateIndex = state.currentIndex + offset;
    const boundedIndex =
      candidateIndex < state.queue.length
        ? candidateIndex
        : state.repeat === "all"
          ? candidateIndex % state.queue.length
          : -1;
    if (boundedIndex < 0) break;
    const candidate = state.queue[boundedIndex];
    if (candidate && !failedTrackIds.includes(candidate.id)) {
      return {
        ...startTrackAt(state, boundedIndex),
        failedTrackIds,
        errorMessage: null,
      };
    }
  }

  return {
    ...state,
    isPlaying: false,
    status: "error",
    errorMessage: message,
    failedTrackIds,
  };
}

export function updatePlayingQueue(
  state: PlayerState,
  context: PlayerContext,
  newQueue: Track[],
): PlayerState {
  if (!sameContext(state.context, context)) {
    return state;
  }

  const current = getCurrentTrack(state);
  if (!current) {
    return {
      ...state,
      queue: [...newQueue],
      originalOrder: [...newQueue],
      currentIndex: -1,
      isPlaying: false,
      status: "idle",
    };
  }

  const newById = new Map(newQueue.map((track) => [track.id, track]));
  const stillExistsIndex = newQueue.findIndex((track) => track.id === current.id);

  if (stillExistsIndex >= 0) {
    if (state.shuffle) {
      const surviving = state.queue
        .map((track) => newById.get(track.id))
        .filter((track): track is Track => Boolean(track));
      const survivingIds = new Set(surviving.map((track) => track.id));
      const added = newQueue.filter((track) => !survivingIds.has(track.id));
      const nextQueue = [...surviving, ...added];
      const nextCurrentIndex = nextQueue.findIndex((track) => track.id === current.id);

      return {
        ...state,
        queue: nextQueue,
        originalOrder: [...newQueue],
        currentIndex: nextCurrentIndex,
      };
    }

    return {
      ...state,
      queue: [...newQueue],
      originalOrder: [...newQueue],
      currentIndex: stillExistsIndex,
    };
  }

  if (newQueue.length === 0) {
    return {
      ...state,
      queue: [],
      originalOrder: [],
      currentIndex: -1,
      isPlaying: false,
      position: 0,
      duration: 0,
      status: "idle",
    };
  }

  if (state.shuffle) {
    const surviving = state.queue
      .map((track) => newById.get(track.id))
      .filter((track): track is Track => Boolean(track));
    const survivingIds = new Set(surviving.map((track) => track.id));
    const added = newQueue.filter((track) => !survivingIds.has(track.id));
    const nextQueue = [...surviving, ...added];
    const nextIndex = Math.min(state.currentIndex, nextQueue.length - 1);
    return startTrackAt(
      { ...state, queue: nextQueue, originalOrder: [...newQueue] },
      Math.max(0, nextIndex),
    );
  }

  const nextIndex = Math.min(state.currentIndex, newQueue.length - 1);
  return startTrackAt(
    { ...state, queue: [...newQueue], originalOrder: [...newQueue] },
    Math.max(0, nextIndex),
  );
}

export function updateTrackInQueue(state: PlayerState, updatedTrack: Track): PlayerState {
  const replace = (list: Track[]) =>
    list.map((track) => (track.id === updatedTrack.id ? updatedTrack : track));
  return {
    ...state,
    queue: replace(state.queue),
    originalOrder: replace(state.originalOrder),
  };
}

export function serializePlayerState(state: PlayerState): PersistedPlayerState {
  return {
    context: state.context,
    queue: state.queue,
    originalOrder: state.originalOrder,
    currentIndex: state.currentIndex,
    shuffle: state.shuffle,
    repeat: state.repeat,
    position: state.position,
    duration: state.duration,
    volume: state.volume,
  };
}

export function restorePlayerState(saved: PersistedPlayerState | PlayerState): PlayerState {
  const queue = Array.isArray(saved.queue) ? [...saved.queue] : [];
  const originalOrder =
    Array.isArray(saved.originalOrder) && saved.originalOrder.length > 0
      ? [...saved.originalOrder]
      : [...queue];
  const validIndex =
    saved.currentIndex >= 0 && saved.currentIndex < queue.length ? saved.currentIndex : -1;
  const current = validIndex >= 0 ? queue[validIndex] : undefined;

  return {
    ...createInitialPlayerState(),
    context: saved.context,
    queue,
    originalOrder,
    currentIndex: validIndex,
    isPlaying: false,
    shuffle: Boolean(saved.shuffle),
    repeat: saved.repeat,
    position: Math.max(0, saved.position),
    duration: saved.duration > 0 ? saved.duration : (current?.durationSec ?? 0),
    volume: Math.min(1, Math.max(0, saved.volume)),
    status: validIndex >= 0 ? "paused" : "idle",
  };
}

export function createPlayerState(): PlayerState {
  return createInitialPlayerState();
}

export function isNowPlaying(
  state: PlayerState,
  context: PlayerContext,
  trackId: string,
): boolean {
  const current = getCurrentTrack(state);
  return sameContext(state.context, context) && current?.id === trackId;
}
