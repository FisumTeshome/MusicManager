import React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { isNowPlaying, type PlayerContext, type Playlist, type Song } from "@music-manager/shared";
import {
  GripVertical,
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import { cn, formatDuration } from "../lib/utils";
import { songToTrack, usePlayerStore } from "../player/playerStore";
import { CoverArt } from "./CoverArt";
import { EqualizerBars, FlavourBadge } from "./FlavourBadge";

export interface TrackRowProps {
  song: Song;
  index: number;
  context: PlayerContext;
  contextSongs: Song[];
  playlists?: Playlist[];
  onToggleFavorite?: (songId: string) => void;
  onAddToPlaylist?: (playlistId: string, songId: string) => void;
  onEdit?: (song: Song) => void;
  onDelete?: (song: Song) => void;
  onRemoveFromCollection?: (song: Song) => void;
  removeLabel?: string;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
}

export function TrackRow({
  song,
  index,
  context,
  contextSongs,
  playlists = [],
  onToggleFavorite,
  onAddToPlaylist,
  onEdit,
  onDelete,
  onRemoveFromCollection,
  removeLabel = "Remove",
  dragHandleProps,
}: TrackRowProps) {
  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);

  // Rule 6: Highlight ONLY when BOTH context id AND track id match
  const active = isNowPlaying(player, context, song.id);
  const isActivelyPlaying = active && player.isPlaying;

  const handlePlayToggle = () => {
    if (active) {
      actions.togglePlay();
    } else {
      actions.playTrack(
        context,
        contextSongs.map(songToTrack),
        song.id,
      );
    }
  };

  return (
    <div
      data-testid={`track-row-${song.id}`}
      data-now-playing={active ? "true" : "false"}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors border border-transparent",
        active
          ? "bg-accent/10 border-accent/25"
          : "hover:bg-surface-hover/70",
      )}
    >
      {dragHandleProps && (
        <button
          type="button"
          aria-label={`Reorder ${song.title}`}
          className="cursor-grab touch-none text-muted hover:text-foreground active:cursor-grabbing"
          {...dragHandleProps}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      {/* Play button / track index / animated equalizer */}
      <button
        type="button"
        onClick={handlePlayToggle}
        aria-label={isActivelyPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
      >
        {isActivelyPlaying ? (
          <>
            <span className="group-hover:hidden">
              <EqualizerBars active />
            </span>
            <Pause className="hidden h-4 w-4 fill-current text-accent group-hover:block" />
          </>
        ) : (
          <>
            <span className={cn("text-xs tabular-nums group-hover:hidden", active && "text-accent font-bold")}>
              {index + 1}
            </span>
            <Play className="hidden h-4 w-4 fill-current text-foreground group-hover:block ml-0.5" />
          </>
        )}
      </button>

      {/* Cover + Title + Artist */}
      <CoverArt src={song.coverUrl} alt={song.title} flavour={song.flavour} className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-semibold", active ? "text-accent" : "text-foreground")}>
          {song.title}
        </p>
        <p className="truncate text-xs text-muted">
          {song.artist}
          {song.albumTitle ? ` · ${song.albumTitle}` : ""}
        </p>
      </div>

      {/* Flavour Badge */}
      <div className="hidden md:block shrink-0">
        <FlavourBadge flavour={song.flavour} />
      </div>

      {/* Play Count */}
      <span className="hidden lg:inline-block w-16 text-right text-xs tabular-nums text-muted">
        {song.playCount} plays
      </span>

      {/* Favorite Heart */}
      {onToggleFavorite && (
        <button
          type="button"
          onClick={() => onToggleFavorite(song.id)}
          aria-label={song.isFavorite ? `Unlike ${song.title}` : `Like ${song.title}`}
          className={cn(
            "rounded-full p-1.5 transition-colors",
            song.isFavorite
              ? "text-accent"
              : "text-muted opacity-60 group-hover:opacity-100 hover:text-foreground",
          )}
        >
          <Heart className={cn("h-4 w-4", song.isFavorite && "fill-current")} />
        </button>
      )}

      {/* Duration */}
      <span className="w-11 text-right text-xs tabular-nums text-muted">
        {formatDuration(song.durationSec)}
      </span>

      {/* Actions Menu */}
      {(onEdit || onDelete || onRemoveFromCollection || (onAddToPlaylist && playlists.length > 0)) && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={`More actions for ${song.title}`}
              className="rounded-full p-1.5 text-muted hover:bg-surface-hover hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-[190px] rounded-xl border border-border bg-surface p-1.5 shadow-xl text-sm"
            >
              {onAddToPlaylist && playlists.length > 0 && (
                <>
                  <DropdownMenu.Label className="px-2.5 py-1 text-xs font-semibold text-muted flex items-center gap-1.5">
                    <ListPlus className="h-3.5 w-3.5" /> Add to playlist
                  </DropdownMenu.Label>
                  {playlists.map((pl) => (
                    <DropdownMenu.Item
                      key={pl.id}
                      onSelect={() => onAddToPlaylist(pl.id, song.id)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-foreground outline-none hover:bg-surface-hover"
                    >
                      {pl.name}
                    </DropdownMenu.Item>
                  ))}
                  <DropdownMenu.Separator className="my-1 h-px bg-border" />
                </>
              )}

              {onEdit && (
                <DropdownMenu.Item
                  onSelect={() => onEdit(song)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-foreground outline-none hover:bg-surface-hover"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit song
                </DropdownMenu.Item>
              )}

              {onRemoveFromCollection && (
                <DropdownMenu.Item
                  onSelect={() => onRemoveFromCollection(song)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-foreground outline-none hover:bg-surface-hover"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {removeLabel}
                </DropdownMenu.Item>
              )}

              {onDelete && (
                <DropdownMenu.Item
                  onSelect={() => onDelete(song)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-danger outline-none hover:bg-danger/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete permanently
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </div>
  );
}
