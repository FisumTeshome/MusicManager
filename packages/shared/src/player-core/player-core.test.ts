import { describe, expect, it } from "vitest";
import {
  createPlayerStore,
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
  setVolume,
  toggleMute,
  togglePlay,
  updatePlayingQueue,
  updateTrackInQueue,
} from "./index.js";
import { createInitialPlayerState, type PlayerContext, type Track } from "./types.js";

const track = (id: string, durationSec = 180): Track => ({
  id,
  title: `Track ${id}`,
  artist: "Artist",
  audioUrl: `https://example.com/${id}.mp3`,
  coverUrl: null,
  durationSec,
});

const albumA: PlayerContext = { type: "album", id: "album-a" };
const albumB: PlayerContext = { type: "album", id: "album-b" };
const playlist1: PlayerContext = { type: "playlist", id: "pl-1" };
const playlist2: PlayerContext = { type: "playlist", id: "pl-2" };
const libraryCtx: PlayerContext = { type: "library", id: null };

describe("player-core rules (100% coverage)", () => {
  it("Rule 1: queue belongs strictly to started context; navigation never jumps outside", () => {
    const queue = [track("1"), track("2"), track("3")];
    let state = playContextTrack(createInitialPlayerState(), albumA, queue, "2");
    expect(state.context).toEqual(albumA);
    expect(state.queue.map((t) => t.id)).toEqual(["1", "2", "3"]);
    expect(getCurrentTrack(state)?.id).toBe("2");

    state = next(state);
    expect(getCurrentTrack(state)?.id).toBe("3");
    expect(state.context).toEqual(albumA);

    state = next(state);
    expect(state.status).toBe("idle");
    expect(state.isPlaying).toBe(false);
    expect(state.context).toEqual(albumA);

    state = playContextTrack(createInitialPlayerState(), albumA, queue, "2");
    state = previous(state);
    expect(getCurrentTrack(state)?.id).toBe("1");
    expect(previous(state).currentIndex).toBe(0);
  });

  it("Rule 2: browsing/editing another context does not touch player; manual play replaces queue", () => {
    const playing = playContextTrack(
      createInitialPlayerState(),
      playlist1,
      [track("1"), track("2")],
      "1",
    );

    const untouched = updatePlayingQueue(playing, playlist2, [track("9"), track("10")]);
    expect(untouched).toBe(playing);
    expect(untouched.context).toEqual(playlist1);

    const switched = playContextTrack(playing, albumB, [track("3"), track("4")], "4");
    expect(switched.context).toEqual(albumB);
    expect(switched.queue.map((t) => t.id)).toEqual(["3", "4"]);
    expect(getCurrentTrack(switched)?.id).toBe("4");
  });

  it("Rule 3: shuffle places current track first, never repeats before exhaustion, restores original order", () => {
    const queue = [track("1"), track("2"), track("3"), track("4"), track("5")];
    const deterministicRng = () => 0.3;
    const initial = playContextTrack(createInitialPlayerState(), libraryCtx, queue, "3");

    const shuffled = setShuffle(initial, true, deterministicRng);
    expect(shuffled.shuffle).toBe(true);
    expect(shuffled.queue[0]?.id).toBe("3");
    expect(shuffled.currentIndex).toBe(0);

    const visited: string[] = [];
    let cursor = shuffled;
    while (cursor.isPlaying) {
      visited.push(getCurrentTrack(cursor)!.id);
      cursor = next(cursor);
    }
    expect(visited).toHaveLength(5);
    expect(new Set(visited).size).toBe(5);
    expect(visited[0]).toBe("3");

    const middleShuffled = next(shuffled);
    const activeId = getCurrentTrack(middleShuffled)!.id;
    const unshuffled = setShuffle(middleShuffled, false);
    expect(unshuffled.shuffle).toBe(false);
    expect(unshuffled.queue.map((t) => t.id)).toEqual(["1", "2", "3", "4", "5"]);
    expect(getCurrentTrack(unshuffled)?.id).toBe(activeId);
  });

  it("Rule 4: previous restarts over 3s else moves back; next handles off/all/one repeat modes", () => {
    const queue = [track("1"), track("2"), track("3")];
    let state = playContextTrack(createInitialPlayerState(), libraryCtx, queue, "2");

    state = setPosition(state, 3.1);
    const restarted = previous(state);
    expect(restarted.position).toBe(0);
    expect(getCurrentTrack(restarted)?.id).toBe("2");

    const back = previous(setPosition(state, 3));
    expect(getCurrentTrack(back)?.id).toBe("1");

    const wrapBack = previous(setRepeat(back, "all"));
    expect(getCurrentTrack(wrapBack)?.id).toBe("3");

    const atEnd = playContextTrack(createInitialPlayerState(), libraryCtx, queue, "3");
    expect(next(setRepeat(atEnd, "off")).status).toBe("idle");
    expect(getCurrentTrack(next(setRepeat(atEnd, "all")))?.id).toBe("1");

    const repOne = next(setRepeat(setPosition(atEnd, 55), "one"));
    expect(getCurrentTrack(repOne)?.id).toBe("3");
    expect(repOne.position).toBe(0);

    expect(cycleRepeat(createInitialPlayerState()).repeat).toBe("all");
    expect(cycleRepeat(setRepeat(createInitialPlayerState(), "all")).repeat).toBe("one");
    expect(cycleRepeat(setRepeat(createInitialPlayerState(), "one")).repeat).toBe("off");
  });

  it("Rule 5: editing playing context preserves current track on add/remove/reorder and advances on delete", () => {
    const initial = playContextTrack(
      createInitialPlayerState(),
      playlist1,
      [track("1"), track("2"), track("3")],
      "2",
    );
    const playing = setPosition(setPlaying(initial, true), 45);

    const reordered = updatePlayingQueue(playing, playlist1, [track("3"), track("2"), track("1")]);
    expect(getCurrentTrack(reordered)?.id).toBe("2");
    expect(reordered.currentIndex).toBe(1);
    expect(reordered.position).toBe(45);
    expect(reordered.originalOrder.map((t) => t.id)).toEqual(["3", "2", "1"]);

    const shuffled = setShuffle(playing, true, () => 0.5);
    const shuffledIdsBefore = shuffled.queue.map((t) => t.id);
    const withAdded = updatePlayingQueue(shuffled, playlist1, [
      track("1"),
      track("2"),
      track("3"),
      track("4"),
    ]);
    expect(withAdded.queue.map((t) => t.id)).toEqual([...shuffledIdsBefore, "4"]);
    expect(getCurrentTrack(withAdded)?.id).toBe("2");

    const deletedCurrent = updatePlayingQueue(playing, playlist1, [track("1"), track("3")]);
    expect(getCurrentTrack(deletedCurrent)?.id).toBe("3");
    expect(deletedCurrent.position).toBe(0);

    const emptied = updatePlayingQueue(playing, playlist1, []);
    expect(emptied.status).toBe("idle");
    expect(emptied.currentIndex).toBe(-1);
  });

  it("Rule 6: now-playing highlight requires BOTH matching context id and track id", () => {
    const state = playContextTrack(
      createInitialPlayerState(),
      playlist1,
      [track("song-x"), track("song-y")],
      "song-x",
    );
    expect(isNowPlaying(state, playlist1, "song-x")).toBe(true);
    expect(isNowPlaying(state, playlist2, "song-x")).toBe(false);
    expect(isNowPlaying(state, albumA, "song-x")).toBe(false);
    expect(isNowPlaying(state, libraryCtx, "song-x")).toBe(false);
    expect(isNowPlaying(state, playlist1, "song-y")).toBe(false);
  });

  it("Rule 7: serializes and restores queue, index, and position paused on relaunch", () => {
    let state = playContextTrack(
      createInitialPlayerState(),
      albumA,
      [track("1"), track("2")],
      "2",
    );
    state = setPlaying(state, true);
    state = setPosition(state, 73.5);
    state = setVolume(state, 0.65);

    const snapshot = serializePlayerState(state);
    const restored = restorePlayerState(snapshot);

    expect(restored.context).toEqual(albumA);
    expect(restored.currentIndex).toBe(1);
    expect(restored.position).toBe(73.5);
    expect(restored.isPlaying).toBe(false);
    expect(restored.status).toBe("paused");
  });

  it("gracefully skips broken URLs inside the queue and stops if all tracks fail", () => {
    let state = playContextTrack(
      createInitialPlayerState(),
      albumA,
      [track("bad-1"), track("good-2")],
      "bad-1",
    );
    state = handleTrackError(state, "Failed to decode audio");
    expect(getCurrentTrack(state)?.id).toBe("good-2");
    expect(state.failedTrackIds).toEqual(["bad-1"]);

    state = handleTrackError(state, "Network error");
    expect(state.status).toBe("error");
    expect(state.isPlaying).toBe(false);
  });

  it("supports volume, mute, duration, status, metadata updates, and thin Zustand store adapter", () => {
    const store = createPlayerStore();
    const { actions } = store.getState();

    actions.playTrack(albumA, [track("1", 100), track("2", 200)], "1");
    actions.setStatus("playing");
    actions.setDuration(105);
    actions.setPosition(15);
    actions.setVolume(0.5);
    actions.toggleMute();
    expect(store.getState().player.muted).toBe(true);

    actions.togglePlay();
    expect(store.getState().player.isPlaying).toBe(false);

    actions.updateTrackMetadata({ ...track("1", 100), title: "Renamed Track 1" });
    expect(actions.getCurrentTrack()?.title).toBe("Renamed Track 1");
    expect(actions.isTrackNowPlaying(albumA, "1")).toBe(true);
    expect(actions.isTrackNowPlaying(albumB, "1")).toBe(false);

    expect(togglePlay(createInitialPlayerState()).status).toBe("idle");
    expect(toggleMute(setVolume(createInitialPlayerState(), 1.5)).muted).toBe(true);
    expect(setDuration(createInitialPlayerState(), -10).duration).toBe(0);
    expect(updateTrackInQueue(createInitialPlayerState(), track("1")).queue).toEqual([]);
  });
});
