import { describe, expect, it } from "vitest";
import { mobilePlayerStore, songToMobileTrack } from "../player/playerStore";
import type { Song } from "@music-manager/shared";

const makeSong = (id: string, title: string): Song => ({
  id,
  userId: "user-1",
  title,
  artist: "Mobile Artist",
  albumId: "album-1",
  albumTitle: "Mobile Album",
  albumPosition: 0,
  flavour: "cultural",
  durationSec: 180,
  audioUrl: `https://example.com/${id}.mp3`,
  audioKey: `${id}.mp3`,
  coverUrl: null,
  fileSize: 2048,
  mimeType: "audio/mpeg",
  playCount: 0,
  createdAt: new Date().toISOString(),
});

describe("mobile player store adapter", () => {
  it("enforces context-isolated playback and Rule 6 highlights using shared player-core", () => {
    const { actions } = mobilePlayerStore.getState();
    actions.reset();

    const s1 = songToMobileTrack(makeSong("m1", "Song 1"));
    const s2 = songToMobileTrack(makeSong("m2", "Song 2"));

    actions.playTrack({ type: "album", id: "album-1" }, [s1, s2], "m1");
    expect(actions.isTrackNowPlaying({ type: "album", id: "album-1" }, "m1")).toBe(true);
    expect(actions.isTrackNowPlaying({ type: "playlist", id: "pl-1" }, "m1")).toBe(false);

    actions.next();
    expect(actions.getCurrentTrack()?.id).toBe("m2");
    actions.next();
    expect(mobilePlayerStore.getState().player.status).toBe("idle");
  });
});
