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
import type { PlayerContext, Playlist, Song } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Plus, Shuffle, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CoverArt } from "../components/CoverArt";
import { EmptyState } from "../components/EmptyState";
import { TrackRow } from "../components/TrackRow";
import { Button, ConfirmDeleteDialog, Modal, Skeleton } from "../components/ui/primitives";
import { api } from "../lib/api";
import { extractDominantColor } from "../lib/color";
import { songToTrack, usePlayerStore } from "../player/playerStore";

function SortableTrack({
  song,
  index,
  context,
  songs,
  playlists,
  onToggleFavorite,
  onAddToPlaylist,
  onRemove,
}: {
  song: Song;
  index: number;
  context: PlayerContext;
  songs: Song[];
  playlists: Playlist[];
  onToggleFavorite: (id: string) => void;
  onAddToPlaylist: (playlistId: string, songId: string) => void;
  onRemove: (song: Song) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: song.id,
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
        playlists={playlists}
        onToggleFavorite={onToggleFavorite}
        onAddToPlaylist={onAddToPlaylist}
        onRemoveFromCollection={onRemove}
        removeLabel="Remove from album"
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  );
}

export function AlbumDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const actions = usePlayerStore((s) => s.actions);

  const [gradientColor, setGradientColor] = useState("#1ED760");
  const [addSongsOpen, setAddSongsOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const albumQuery = useQuery({
    queryKey: ["albums", id],
    queryFn: () => api.albums.get(id),
    enabled: Boolean(id),
  });

  const allSongsQuery = useQuery({
    queryKey: ["songs", { limit: 100 }],
    queryFn: () => api.songs.list({ limit: 100 }),
    enabled: addSongsOpen,
  });

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => api.playlists.list(),
  });

  const album = albumQuery.data;
  const context: PlayerContext = { type: "album", id };

  useEffect(() => {
    void extractDominantColor(album?.coverUrl, "#1ED760").then(setGradientColor);
  }, [album?.coverUrl]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const reorderMutation = useMutation({
    mutationFn: (songIds: string[]) => api.albums.reorderSongs(id, songIds),
    onSuccess: (res) => {
      // Rule 5: Update active queue if this album is currently playing without interrupting current track
      actions.syncContextQueue(context, res.songs.map(songToTrack));
      void queryClient.invalidateQueries({ queryKey: ["albums", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addSongMutation = useMutation({
    mutationFn: (songId: string) => api.albums.addSong(id, songId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["albums", id] });
      const updated = await api.albums.get(id);
      actions.syncContextQueue(context, updated.songs.map(songToTrack));
      toast.success("Added song to album");
    },
  });

  const removeSongMutation = useMutation({
    mutationFn: (songId: string) => api.albums.removeSong(id, songId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["albums", id] });
      const updated = await api.albums.get(id);
      actions.syncContextQueue(context, updated.songs.map(songToTrack));
      toast.success("Removed song from album");
    },
  });

  const deleteAlbumMutation = useMutation({
    mutationFn: () => api.albums.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      toast.success("Album deleted");
      navigate("/library?tab=albums");
    },
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => api.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums", id] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const addToPlaylist = useMutation({
    mutationFn: ({ playlistId, songId }: { playlistId: string; songId: string }) =>
      api.playlists.addSong(playlistId, songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast.success("Added to playlist");
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!album || !over || active.id === over.id) return;
    const oldIndex = album.songs.findIndex((s) => s.id === active.id);
    const newIndex = album.songs.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(album.songs, oldIndex, newIndex);
    queryClient.setQueryData(["albums", id], { ...album, songs: reordered });
    reorderMutation.mutate(reordered.map((s) => s.id));
  };

  if (albumQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    );
  }

  if (!album) {
    return <EmptyState title="Album not found" description="This album may have been removed." />;
  }

  const existingIds = new Set(album.songs.map((s) => s.id));
  const candidateSongs = (allSongsQuery.data?.items ?? []).filter((s) => !existingIds.has(s.id));

  return (
    <div className="space-y-6">
      {/* Dynamic Cover-Driven Gradient Header */}
      <div
        className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-3xl p-6 sm:p-8 border border-border"
        style={{
          background: `linear-gradient(155deg, ${gradientColor}44 0%, rgba(18,18,22,0.92) 78%)`,
        }}
      >
        <CoverArt
          src={album.coverUrl}
          alt={album.title}
          className="h-44 w-44 shadow-2xl"
          rounded="rounded-2xl"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">Album</p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            {album.title}
          </h1>
          <p className="text-sm text-white/75">
            {album.artist ?? "Various Artists"} · {album.songs.length}{" "}
            {album.songs.length === 1 ? "track" : "tracks"}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <Button
              disabled={album.songs.length === 0}
              onClick={() => {
                const first = album.songs[0];
                if (first) {
                  actions.setShuffle(false);
                  actions.playTrack(context, album.songs.map(songToTrack), first.id);
                }
              }}
            >
              <Play className="h-4 w-4 fill-current" /> Play Album
            </Button>
            <Button
              variant="secondary"
              disabled={album.songs.length === 0}
              onClick={() => {
                const first = album.songs[0];
                if (first) {
                  actions.setShuffle(true);
                  actions.playTrack(context, album.songs.map(songToTrack), first.id);
                }
              }}
            >
              <Shuffle className="h-4 w-4" /> Shuffle
            </Button>
            <Button variant="secondary" onClick={() => setAddSongsOpen(true)}>
              <Plus className="h-4 w-4" /> Add Songs
            </Button>
            <Button
              variant="ghost"
              aria-label="Delete album"
              onClick={() => setConfirmDeleteOpen(true)}
              className="text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Reorderable Track List */}
      {album.songs.length === 0 ? (
        <EmptyState
          title="No tracks in this album yet"
          description="Add existing songs from your library or upload new tracks into this album."
          action={
            <Button onClick={() => setAddSongsOpen(true)}>
              <Plus className="h-4 w-4" /> Add Songs
            </Button>
          }
        />
      ) : (
        <div className="rounded-2xl border border-border bg-surface p-2">
          <p className="px-3 py-1.5 text-xs text-muted">
            Tip: drag tracks using the grip icon to reorder this album without interrupting playback.
          </p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={album.songs.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              {album.songs.map((song, idx) => (
                <SortableTrack
                  key={song.id}
                  song={song}
                  index={idx}
                  context={context}
                  songs={album.songs}
                  playlists={playlistsQuery.data?.items ?? []}
                  onToggleFavorite={(songId) => toggleFav.mutate(songId)}
                  onAddToPlaylist={(playlistId, songId) =>
                    addToPlaylist.mutate({ playlistId, songId })
                  }
                  onRemove={(s) => removeSongMutation.mutate(s.id)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* Add Songs Modal */}
      <Modal
        open={addSongsOpen}
        onOpenChange={setAddSongsOpen}
        title={`Add tracks to ${album.title}`}
      >
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {candidateSongs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              All your library tracks are already in this album.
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
        title={`Delete "${album.title}"?`}
        description="The album will be deleted, but its songs will remain safely in your library."
        isPending={deleteAlbumMutation.isPending}
        onConfirm={() => deleteAlbumMutation.mutate()}
      />
    </div>
  );
}
