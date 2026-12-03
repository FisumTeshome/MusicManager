import { useState } from "react";
import { getCurrentTrack } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import { cn, formatDuration } from "../lib/utils";
import { useAudioEngine } from "../player/AudioController";
import { usePlayerStore } from "../player/playerStore";
import { CoverArt } from "./CoverArt";
import { Slider } from "./ui/primitives";

export function PlayerBar({
  onOpenNowPlaying,
  onToggleQueue,
}: {
  onOpenNowPlaying: () => void;
  onToggleQueue: () => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { seekTo } = useAudioEngine();
  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);
  const currentTrack = getCurrentTrack(player);
  const [draggingPos, setDraggingPos] = useState<number | null>(null);

  const favQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: () => api.favorites.list(),
    enabled: Boolean(user),
  });

  const isFavorite = Boolean(
    currentTrack && favQuery.data?.items.some((item) => item.id === currentTrack.id),
  );

  const toggleFav = useMutation({
    mutationFn: (songId: string) => api.favorites.toggle(songId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      toast.success(res.favorite ? "Added to Liked Songs" : "Removed from Liked Songs");
    },
  });

  const effectivePosition = draggingPos ?? player.position;
  const maxDuration = player.duration || currentTrack?.durationSec || 0;

  return (
    <footer
      aria-label="Global music player"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface/95 backdrop-blur-xl px-3 py-2.5 sm:px-5"
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-12 items-center gap-3">
        {/* Track Info */}
        <div className="col-span-5 sm:col-span-4 flex items-center gap-3 min-w-0">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={onOpenNowPlaying}
                aria-label="Open full Now Playing view"
                className="group relative shrink-0 focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
              >
                <CoverArt
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  flavour={currentTrack.flavour}
                  className="h-12 w-12 shadow-md transition-transform group-hover:scale-105"
                />
              </button>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onOpenNowPlaying}
                  className="block max-w-full truncate text-left text-sm font-semibold text-foreground hover:underline"
                >
                  {currentTrack.title}
                </button>
                <p className="truncate text-xs text-muted">{currentTrack.artist}</p>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => toggleFav.mutate(currentTrack.id)}
                  aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
                  className={cn(
                    "hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                    isFavorite ? "text-accent" : "text-muted hover:text-foreground",
                  )}
                >
                  <Heart className={cn("h-4 w-4", isFavorite && "fill-current")} />
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-3 text-muted">
              <div className="h-12 w-12 rounded-lg bg-surface-elevated border border-border" />
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-foreground/80">Nothing playing</p>
                <p className="text-xs text-muted">Pick a track to start listening</p>
              </div>
            </div>
          )}
        </div>

        {/* Transport Controls + Seek */}
        <div className="col-span-7 sm:col-span-5 flex flex-col items-center gap-1">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => actions.toggleShuffle()}
              aria-label="Toggle shuffle"
              aria-pressed={player.shuffle}
              disabled={!currentTrack}
              className={cn(
                "rounded-full p-1.5 transition-colors disabled:opacity-40",
                player.shuffle ? "text-accent" : "text-muted hover:text-foreground",
              )}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (player.position > 3) seekTo(0);
                actions.previous();
              }}
              aria-label="Previous track"
              disabled={!currentTrack}
              className="rounded-full p-1.5 text-foreground/90 hover:text-foreground disabled:opacity-40"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => actions.togglePlay()}
              aria-label={player.isPlaying ? "Pause" : "Play"}
              disabled={!currentTrack}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background shadow hover:scale-105 active:scale-95 transition-transform disabled:opacity-40"
            >
              {player.status === "loading" && player.isPlaying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : player.isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => actions.next()}
              aria-label="Next track"
              disabled={!currentTrack}
              className="rounded-full p-1.5 text-foreground/90 hover:text-foreground disabled:opacity-40"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => actions.cycleRepeat()}
              aria-label={`Repeat mode: ${player.repeat}`}
              disabled={!currentTrack}
              className={cn(
                "rounded-full p-1.5 transition-colors disabled:opacity-40",
                player.repeat !== "off" ? "text-accent" : "text-muted hover:text-foreground",
              )}
            >
              {player.repeat === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex w-full max-w-lg items-center gap-2">
            <span className="w-9 text-right text-[11px] tabular-nums text-muted">
              {formatDuration(effectivePosition)}
            </span>
            <Slider
              value={effectivePosition}
              max={maxDuration || 1}
              step={0.25}
              onValueChange={(val) => setDraggingPos(val)}
              onValueCommit={(val) => {
                setDraggingPos(null);
                seekTo(val);
              }}
              ariaLabel="Seek playback position"
            />
            <span className="w-9 text-[11px] tabular-nums text-muted">
              {formatDuration(maxDuration)}
            </span>
          </div>
        </div>

        {/* Volume, Queue & Expand */}
        <div className="hidden sm:flex sm:col-span-3 items-center justify-end gap-2">
          <button
            type="button"
            onClick={onToggleQueue}
            aria-label="Toggle playback queue"
            className="rounded-full p-2 text-muted hover:bg-surface-hover hover:text-foreground"
          >
            <ListMusic className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => actions.toggleMute()}
            aria-label={player.muted ? "Unmute" : "Mute"}
            className="rounded-full p-2 text-muted hover:bg-surface-hover hover:text-foreground"
          >
            {player.muted || player.volume === 0 ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <div className="w-24">
            <Slider
              value={player.muted ? 0 : player.volume}
              max={1}
              step={0.02}
              onValueChange={(val) => actions.setVolume(val)}
              ariaLabel="Volume"
            />
          </div>

          <button
            type="button"
            onClick={onOpenNowPlaying}
            aria-label="Expand Now Playing"
            disabled={!currentTrack}
            className="rounded-full p-2 text-muted hover:bg-surface-hover hover:text-foreground disabled:opacity-40"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
