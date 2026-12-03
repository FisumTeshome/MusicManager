export type PlayerContext =
  | { type: "album" | "playlist" | "search"; id: string }
  | { type: "library" | "favorites"; id: null };

export interface Track {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  coverUrl: string | null;
  durationSec: number;
}

export type RepeatMode = "off" | "all" | "one";
export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

export interface PlayerState {
  context: PlayerContext;
  queue: Track[];
  originalOrder: Track[];
  currentIndex: number;
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  position: number;
  duration: number;
  volume: number;
  status: PlayerStatus;
}

export const emptyContext: PlayerContext = { type: "library", id: null };

export function createInitialPlayerState(): PlayerState {
  return {
    context: emptyContext,
    queue: [],
    originalOrder: [],
    currentIndex: -1,
    isPlaying: false,
    shuffle: false,
    repeat: "off",
    position: 0,
    duration: 0,
    volume: 1,
    status: "idle",
  };
}
