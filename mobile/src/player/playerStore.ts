import { createPlayerStore, type PlayerStoreState, type Song, type Track } from "@music-manager/shared";
import { useStore } from "zustand";
import { resolveMobileMediaUrl } from "../lib/mediaUrl";

export const mobilePlayerStore = createPlayerStore();

export function useMobilePlayer<T>(selector: (state: PlayerStoreState) => T): T {
  return useStore(mobilePlayerStore, selector);
}

export function songToMobileTrack(song: Song): Track {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    audioUrl: resolveMobileMediaUrl(song.audioUrl) ?? song.audioUrl,
    coverUrl: resolveMobileMediaUrl(song.coverUrl),
    durationSec: song.durationSec,
    albumTitle: song.albumTitle,
    flavour: song.flavour,
  };
}
