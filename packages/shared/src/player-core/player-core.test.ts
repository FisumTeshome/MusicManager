import { describe, expect, it, vi } from "vitest";
import {
  isNowPlaying,
  next,
  playContextTrack,
  previous,
  setPosition,
  setRepeat,
  setShuffle,
  updatePlayingQueue,
  restorePlayerState,
} from "./player-core.js";
import { createInitialPlayerState, type Track } from "./types.js";

const track = (id: string): Track => ({
  id,
  title: `Track ${id}`,
  artist: "Artist",
  audioUrl: `https://example.com/${id}.mp3`,
  coverUrl: null,
  durationSec: 180,
});

describe("player-core", () => {
  it("1 keeps navigation inside the started context queue", () => {
    const state = playContextTrack(createInitialPlayerState(), { type: "album", id: "a1" }, [track("1"), track("2")], "2");
    expect(next(state).queue.map((item) => item.id)).toEqual(["1", "2"]);
    expect(previous(state).currentIndex).toBe(0);
  });

  it("2 browsing does not change the player; manual play replaces the context queue", () => {
    const playing = playContextTrack(createInitialPlayerState(), { type: "playlist", id: "p1" }, [track("1"), track("2")], "1");
    expect(playing.context).toEqual({ type: "playlist", id: "p1" });
    const albumPlaying = playContextTrack(playing, { type: "album", id: "a2" }, [track("3"), track("4")], "4");
    expect(albumPlaying.context).toEqual({ type: "album", id: "a2" });
    expect(albumPlaying.queue.map((item) => item.id)).toEqual(["3", "4"]);
  });

  it("3 shuffle puts current first and disabling restores order without changing track", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.8);
    const initial = playContextTrack(createInitialPlayerState(), { type: "library", id: null }, [track("1"), track("2"), track("3")], "2");
    const shuffled = setShuffle(initial, true);
    expect(shuffled.queue[0]?.id).toBe("2");
    expect(new Set(shuffled.queue.map((item) => item.id)).size).toBe(3);
    const restored = setShuffle(shuffled, false);
    expect(restored.queue.map((item) => item.id)).toEqual(["1", "2", "3"]);
    expect(restored.queue[restored.currentIndex]?.id).toBe("2");
  });

  it("4 previous restarts over 3 seconds and otherwise moves back", () => {
    let state = playContextTrack(createInitialPlayerState(), { type: "library", id: null }, [track("1"), track("2")], "2");
    state = setPosition(state, 10);
    expect(previous(state).position).toBe(0);
    expect(previous(setPosition(state, 2)).queue[previous(setPosition(state, 2)).currentIndex]?.id).toBe("1");

    const repeated = setRepeat(state, "all");
    expect(next(next(repeated)).status).not.toBe("playing");
  });

  it("4 next follows off, all and one repeat modes", () => {
    const state = playContextTrack(createInitialPlayerState(), { type: "library", id: null }, [track("1"), track("2")], "2");
    expect(next(state).status).toBe("idle");
    expect(next(setRepeat(state, "all")).queue[next(setRepeat(state, "all")).currentIndex]?.id).toBe("1");
    const one = setRepeat(state, "one");
    expect(next(one).position).toBe(0);
  });

  it("5 queue edits preserve current, remove current cleanly, and handle reorder", () => {
    const state = playContextTrack(createInitialPlayerState(), { type: "playlist", id: "p1" }, [track("1"), track("2"), track("3")], "2");
    const reordered = updatePlayingQueue(state, [track("3"), track("2"), track("1")]);
    expect(reordered.queue[reordered.currentIndex]?.id).toBe("2");

    const removed = updatePlayingQueue(state, [track("1"), track("3")]);
    expect(removed.queue[removed.currentIndex]?.id).toBe("3");

    const deleted = updatePlayingQueue(state, [track("1")]);
    expect(deleted.queue[deleted.currentIndex]?.id).toBe("1");
  });

  it("6 highlight requires both matching context and track", () => {
    const state = playContextTrack(createInitialPlayerState(), { type: "playlist", id: "p1" }, [track("1")], "1");
    expect(isNowPlaying(state, { type: "playlist", id: "p1" }, "1")).toBe(true);
    expect(isNowPlaying(state, { type: "playlist", id: "p2" }, "1")).toBe(false);
    expect(isNowPlaying(state, { type: "playlist", id: "p1" }, "2")).toBe(false);
  });

  it("7 restores paused and does not resume automatically", () => {
    const state = playContextTrack(createInitialPlayerState(), { type: "album", id: "a1" }, [track("1")], "1");
    const restored = restorePlayerState({ ...state, position: 42 });
    expect(restored.isPlaying).toBe(false);
    expect(restored.status).toBe("paused");
    expect(restored.position).toBe(42);
  });
});
