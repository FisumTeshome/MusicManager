import { useEffect, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PlayerContext, Song } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe2, Lock, Play, Plus, Share2, Shuffle, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CoverArt } from "../components/CoverArt";
import { EmptyState } from "../components/EmptyState";
import { TrackRow } from "../components/TrackRow";
import { Button, ConfirmDeleteDialog, Modal, Skeleton } from "../components/ui/primitives";
import { api } from "../lib/api";
import { extractDominantColor } from "../lib/color";
import { songToTrack, usePlayerStore } from "../player/playerStore";

function SortablePlaylistTrack({
  song,
  index,
  context,
  songs,
  readOnly,
  onToggleFavorite,
  onRemove,
}: {
  song: Song;
  index: number;
  context: PlayerContext;
  songs: Song[];
  readOnly: boolean;
  onToggleFavorite?: (id: string) => void;
  onRemove?: (song: Song) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: song.id,
    disabled: readOnly,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
    >
      <TrackRow
        song={song}
        index={index}
        context={context}
        contextSongs={songs}
        onToggleFavorite={onToggleFavorite}
        onRemoveFromCollection={onRemove}
        removeLabel="Remove from playlist"
        dragHandleProps={readOnly ? undefined : { ...attributes, ...listeners }}
      />
    </div>
  );
}

export function PlaylistDetailPage({ readOnly = false }: { readOnly?: boolean }) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const actions = usePlayerStore((s) => s.actions);

  const [gradientColor, setGradientColor] = useState("#A78BFA");
  const [addSongsOpen, setAddSongsOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const playlistQuery = useQuery({
    queryKey: [readOnly ? "public-playlist" : "playlists", id],
    queryFn: () => (readOnly ? api.playlists.getPublic(id) : api.playlists.get(id)),
    enabled: Boolean(id),
  });

  const allSongsQuery = useQuery({
    queryKey: ["songs", { limit: 100 }],
    queryFn: () => api.songs.list({ limit: 100 }),
    enabled: addSongsOpen && !readOnly,
  });

  const playlist = playlistQuery.data;
  const context: PlayerContext = { type: "playlist", id };

  useEffect(() => {
    const cover = playlist?.coverUrl ?? playlist?.songs[0]?.coverUrl ?? null;
    void extractDominantColor(cover, "#A78BFA").then(setGradientColor);
  }, [playlist?.coverUrl, playlist?.songs]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const reorderMutation = useMutation({
    mutationFn: (songIds: string[]) => api.playlists.reorderSongs(id, songIds),
    onSuccess: (res) => {
      actions.syncContextQueue(context, res.songs.map(songToTrack));
      void queryClient.invalidateQueries({ queryKey: ["playlists", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePublicMutation = useMutation({
    mutationFn: (isPublic: boolean) => api.playlists.update(id, { isPublic }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      void queryClient.invalidateQueries({ queryKey: ["playlists", id] });
      toast.success(
        updated.isPublic ? "Playlist is now public & shareable!" : "Playlist set to private",
      );
    },
  });

  const addSongMutation = useMutation({
    mutationFn: (songId: string) => api.playlists.addSong(id, songId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["playlists", id] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      const updated = await api.playlists.get(id);
      actions.syncContextQueue(context, updated.songs.map(songToTrack));
      toast.success("Added song to playlist");
    },
  });

  const removeSongMutation = useMutation({
    mutationFn: (songId: string) => api.playlists.removeSong(id, songId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["playlists", id] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      const updated = await api.playlists.get(id);
      actions.syncContextQueue(context, updated.songs.map(songToTrack));
      toast.success("Removed song from playlist");
    },
  });

  const deletePlaylistMutation = useMutation({
    mutationFn: () => api.playlists.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast.success("Playlist deleted");
      navigate("/library?tab=playlists");
    },
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => api.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists", id] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    if (readOnly || !playlist) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = playlist.songs.findIndex((s) => s.id === active.id);
    const newIndex = playlist.songs.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(playlist.songs, oldIndex, newIndex);
    queryClient.setQueryData(["playlists", id], { ...playlist, songs: reordered });
    reorderMutation.mutate(reordered.map((s) => s.id));
  };

  const copyShareLink = async () => {
    const shareUrl = `${window.location.origin}/share/playlist/${id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Public playlist link copied!");
    } catch {
      toast.info(shareUrl);
    }
  };

  if (playlistQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-14" />
      </div>
    );
  }

  if (!playlist) {
    return (
      <EmptyState
        title="Playlist not found"
        description={
          readOnly
            ? "This shared playlist is private or no longer available."
            : "This playlist may have been deleted."
        }
      />
    );
  }

  const existingIds = new Set(playlist.songs.map((s) => s.id));
  const candidateSongs = (allSongsQuery.data?.items ?? []).filter((s) => !existingIds.has(s.id));

  return (
    <div className="space-y-6">
      <div
        className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-3xl p-6 sm:p-8 border border-border"
        style={{
          background: `linear-gradient(155deg, ${gradientColor}48 0%, rgba(18,18,22,0.92) 78%)`,
        }}
      >
        <CoverArt
          src={playlist.coverUrl ?? playlist.songs[0]?.coverUrl}
          alt={playlist.name}
          className="h-44 w-44 shadow-2xl"
          rounded="rounded-2xl"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-white/80">
              {readOnly ? "Shared Playlist" : "Playlist"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {playlist.isPublic ? (
                <>
                  <Globe2 className="h-3 w-3 text-accent" /> Public
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Private
                </>
              )}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            {playlist.name}
          </h1>
          {playlist.description && <p className="text-sm text-white/75">{playlist.description}</p>}
          <p className="text-xs text-white/70">
            {playlist.songs.length} {playlist.songs.length === 1 ? "track" : "tracks"}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <Button
              disabled={playlist.songs.length === 0}
              onClick={() => {
                const first = playlist.songs[0];
                if (first) {
                  actions.setShuffle(false);
                  actions.playTrack(context, playlist.songs.map(songToTrack), first.id);
                }
              }}
            >
              <Play className="h-4 w-4 fill-current" /> Play
            </Button>
            <Button
              variant="secondary"
              disabled={playlist.songs.length === 0}
              onClick={() => {
                const first = playlist.songs[0];
                if (first) {
                  actions.setShuffle(true);
                  actions.playTrack(context, playlist.songs.map(songToTrack), first.id);
                }
              }}
            >
              <Shuffle className="h-4 w-4" /> Shuffle
            </Button>

            {!readOnly && (
              <>
                <Button variant="secondary" onClick={() => setAddSongsOpen(true)}>
                  <Plus className="h-4 w-4" /> Add Songs
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => togglePublicMutation.mutate(!playlist.isPublic)}
                >
                  {playlist.isPublic ? "Make Private" : "Make Public"}
                </Button>
                {playlist.isPublic && (
                  <Button variant="secondary" onClick={() => void copyShareLink()}>
                    <Share2 className="h-4 w-4" /> Share Link
                  </Button>
                )}
                <Button
                  variant="ghost"
                  aria-label="Delete playlist"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-danger hover:bg-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {playlist.songs.length === 0 ? (
        <EmptyState
          title="This playlist is empty"
          description={
            readOnly
              ? "The owner hasn't added any tracks yet."
              : "Add tracks from your library to build this playlist."
          }
          action={
            !readOnly ? (
              <Button onClick={() => setAddSongsOpen(true)}>
                <Plus className="h-4 w-4" /> Add Songs
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-2xl border border-border bg-surface p-2">
          {!readOnly && (
            <p className="px-3 py-1.5 text-xs text-muted">
              Drag tracks to reorder — playback continues uninterrupted.
            </p>
          )}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={playlist.songs.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              {playlist.songs.map((song, idx) => (
                <SortablePlaylistTrack
                  key={song.id}
                  song={song}
                  index={idx}
                  context={context}
                  songs={playlist.songs}
                  readOnly={readOnly}
                  onToggleFavorite={readOnly ? undefined : (songId) => toggleFav.mutate(songId)}
                  onRemove={readOnly ? undefined : (s) => removeSongMutation.mutate(s.id)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      )}

      {!readOnly && (
        <>
          <Modal
            open={addSongsOpen}
            onOpenChange={setAddSongsOpen}
            title={`Add tracks to ${playlist.name}`}
          >
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {candidateSongs.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  All your library songs are already in this playlist.
                </p>
              ) : (
                candidateSongs.map((song) => (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{song.title}</p>
                      <p className="truncate text-xs text-muted">{song.artist}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => addSongMutation.mutate(song.id)}
                    >
                      Add
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Modal>

          <ConfirmDeleteDialog
            open={confirmDeleteOpen}
            onOpenChange={setConfirmDeleteOpen}
            title={`Delete "${playlist.name}"?`}
            description="This playlist will be permanently deleted. Your songs remain in your library."
            isPending={deletePlaylistMutation.isPending}
            onConfirm={() => deletePlaylistMutation.mutate()}
          />
        </>
      )}
    </div>
  );
}
