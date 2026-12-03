import { createPlayerStore, type PlayerStoreState, type Song, type Track } from "@music-manager/shared";
import { useStore } from "zustand";

export const playerStore = createPlayerStore();

export function usePlayerStore<T>(selector: (state: PlayerStoreState) => T): T {
  return useStore(playerStore, selector);
}

export function songToTrack(song: Song): Track {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    audioUrl: song.audioUrl,
    coverUrl: song.coverUrl,
    durationSec: song.durationSec,
    albumTitle: song.albumTitle,
    flavour: song.flavour,
  };
}
