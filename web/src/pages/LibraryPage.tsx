import { useState } from "react";
import { FLAVOURS, FLAVOUR_LABELS, type Flavour, type Song } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Disc3, Globe2, Heart, ListMusic, Lock, Music2, Play, Plus, Shuffle, Upload } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CreateAlbumModal,
  CreatePlaylistModal,
  EditSongModal,
} from "../components/CollectionModals";
import { CoverArt } from "../components/CoverArt";
import { EmptyState } from "../components/EmptyState";
import { TrackRow } from "../components/TrackRow";
import { Button, ConfirmDeleteDialog, Skeleton } from "../components/ui/primitives";
import { api } from "../lib/api";
import { cn } from "../lib/utils";
import { songToTrack, usePlayerStore } from "../player/playerStore";

type LibraryTab = "songs" | "albums" | "playlists" | "favorites";

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const actions = usePlayerStore((s) => s.actions);

  const tab = (searchParams.get("tab") as LibraryTab) || "songs";
  const selectedFlavour = (searchParams.get("flavour") as Flavour | null) || "";
  const [sort, setSort] = useState<"createdAt" | "title" | "artist" | "playCount">("createdAt");
  const [page, setPage] = useState(1);

  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [deletingSong, setDeletingSong] = useState<Song | null>(null);
  const [createAlbumOpen, setCreateAlbumOpen] = useState(false);
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);

  const setTab = (nextTab: LibraryTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", nextTab);
    if (nextTab !== "songs") next.delete("flavour");
    setSearchParams(next);
  };

  const setFlavourFilter = (flavour: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", "songs");
    if (flavour) next.set("flavour", flavour);
    else next.delete("flavour");
    setPage(1);
    setSearchParams(next);
  };

  const songsQuery = useQuery({
    queryKey: ["songs", { flavour: selectedFlavour || undefined, sort, page, limit: 20 }],
    queryFn: () =>
      api.songs.list({
        flavour: selectedFlavour || undefined,
        sort,
        page,
        limit: 20,
      }),
  });

  const albumsQuery = useQuery({
    queryKey: ["albums"],
    queryFn: () => api.albums.list(),
  });

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => api.playlists.list(),
  });

  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: () => api.favorites.list(),
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => api.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const addToPlaylist = useMutation({
    mutationFn: ({ playlistId, songId }: { playlistId: string; songId: string }) =>
      api.playlists.addSong(playlistId, songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast.success("Added song to playlist");
    },
  });

  const deleteSong = useMutation({
    mutationFn: (song: Song) => api.songs.delete(song.id),
    onSuccess: (_res, song) => {
      const remaining = (songsQuery.data?.items ?? []).filter((s) => s.id !== song.id);
      actions.syncContextQueue({ type: "library", id: null }, remaining.map(songToTrack));
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      toast.success(`Deleted "${song.title}"`);
      setDeletingSong(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tabs: Array<{ id: LibraryTab; label: string; icon: typeof Music2 }> = [
    { id: "songs", label: "Songs", icon: Music2 },
    { id: "albums", label: "Albums", icon: Disc3 },
    { id: "playlists", label: "Playlists", icon: ListMusic },
    { id: "favorites", label: "Favorites", icon: Heart },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
            Your Library
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage your songs, albums, playlists, and liked tracks in one place.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCreateAlbumOpen(true)}>
            <Plus className="h-4 w-4" /> New Album
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCreatePlaylistOpen(true)}>
            <Plus className="h-4 w-4" /> New Playlist
          </Button>
          <Button size="sm" onClick={() => navigate("/upload")}>
            <Upload className="h-4 w-4" /> Upload
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Library sections" className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              tab === item.id
                ? "bg-foreground text-background"
                : "bg-surface-elevated text-muted hover:text-foreground",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {/* SONGS TAB */}
      {tab === "songs" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by flavour">
              <button
                type="button"
                onClick={() => setFlavourFilter("")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border",
                  selectedFlavour === ""
                    ? "bg-accent text-accent-fg border-accent"
                    : "bg-surface text-muted border-border hover:text-foreground",
                )}
              >
                All Flavours
              </button>
              {FLAVOURS.map((f) => (
                <button
                  key={f}
                  type="button"
                  data-testid={`filter-flavour-${f}`}
                  onClick={() => setFlavourFilter(f)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border",
                    selectedFlavour === f
                      ? "bg-accent text-accent-fg border-accent"
                      : "bg-surface text-muted border-border hover:text-foreground",
                  )}
                >
                  {FLAVOUR_LABELS[f]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="songs-sort" className="text-xs font-semibold text-muted">
                Sort:
              </label>
              <select
                id="songs-sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as typeof sort);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground"
              >
                <option value="createdAt">Recently added</option>
                <option value="title">Title (A-Z)</option>
                <option value="artist">Artist (A-Z)</option>
                <option value="playCount">Most played</option>
              </select>
            </div>
          </div>

          {songsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : (songsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No matching tracks"
              description={
                selectedFlavour
                  ? `You don't have any ${FLAVOUR_LABELS[selectedFlavour as Flavour]} tracks yet.`
                  : "Upload your first track to build your library."
              }
              action={
                <Button onClick={() => navigate("/upload")}>
                  <Upload className="h-4 w-4" /> Upload Track
                </Button>
              }
            />
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface p-2">
                {songsQuery.data!.items.map((song, idx) => (
                  <TrackRow
                    key={song.id}
                    song={song}
                    index={(page - 1) * 20 + idx}
                    context={{ type: "library", id: null }}
                    contextSongs={songsQuery.data!.items}
                    playlists={playlistsQuery.data?.items ?? []}
                    onToggleFavorite={(id) => toggleFav.mutate(id)}
                    onAddToPlaylist={(playlistId, songId) =>
                      addToPlaylist.mutate({ playlistId, songId })
                    }
                    onEdit={setEditingSong}
                    onDelete={setDeletingSong}
                  />
                ))}
              </div>

              {songsQuery.data!.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted">
                    Page {songsQuery.data!.page} of {songsQuery.data!.totalPages} ({songsQuery.data!.total} tracks)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page >= songsQuery.data!.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ALBUMS TAB */}
      {tab === "albums" && (
        <div>
          {albumsQuery.isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <Skeleton className="h-56" />
              <Skeleton className="h-56" />
              <Skeleton className="h-56" />
            </div>
          ) : (albumsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No albums yet"
              description="Create an album to organize related tracks with a dedicated listening queue."
              action={
                <Button onClick={() => setCreateAlbumOpen(true)}>
                  <Plus className="h-4 w-4" /> Create Album
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {albumsQuery.data!.items.map((album) => (
                <Link
                  key={album.id}
                  to={`/albums/${album.id}`}
                  className="group flex flex-col rounded-2xl border border-border bg-surface p-4 hover:bg-surface-hover transition-all"
                >
                  <div className="mb-3 aspect-square w-full overflow-hidden rounded-xl shadow-md">
                    <CoverArt
                      src={album.coverUrl}
                      alt={album.title}
                      className="h-full w-full group-hover:scale-105 transition-transform duration-300"
                      rounded="rounded-xl"
                    />
                  </div>
                  <h3 className="truncate font-display font-bold text-foreground">
                    {album.title}
                  </h3>
                  <p className="truncate text-xs text-muted mt-0.5">
                    {album.artist ?? "Album"} · {album.songCount} {album.songCount === 1 ? "track" : "tracks"}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PLAYLISTS TAB */}
      {tab === "playlists" && (
        <div>
          {playlistsQuery.isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <Skeleton className="h-56" />
              <Skeleton className="h-56" />
            </div>
          ) : (playlistsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No playlists yet"
              description="Curate playlists for moods, workouts, or shareable links."
              action={
                <Button onClick={() => setCreatePlaylistOpen(true)}>
                  <Plus className="h-4 w-4" /> Create Playlist
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {playlistsQuery.data!.items.map((pl) => (
                <Link
                  key={pl.id}
                  to={`/playlists/${pl.id}`}
                  className="group flex flex-col rounded-2xl border border-border bg-surface p-4 hover:bg-surface-hover transition-all"
                >
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl shadow-md">
                    <CoverArt
                      src={pl.coverUrl}
                      alt={pl.name}
                      className="h-full w-full group-hover:scale-105 transition-transform duration-300"
                      rounded="rounded-xl"
                    />
                    <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                      {pl.isPublic ? (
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
                  <h3 className="truncate font-display font-bold text-foreground">{pl.name}</h3>
                  <p className="truncate text-xs text-muted mt-0.5">
                    {pl.songCount} {pl.songCount === 1 ? "track" : "tracks"}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FAVORITES TAB */}
      {tab === "favorites" && (
        <div className="space-y-4">
          {(favoritesQuery.data?.items.length ?? 0) > 0 && (
            <div className="flex items-center gap-3">
              <Button
                onClick={() => {
                  const items = favoritesQuery.data!.items;
                  if (items[0]) {
                    actions.setShuffle(false);
                    actions.playTrack({ type: "favorites", id: null }, items.map(songToTrack), items[0].id);
                  }
                }}
              >
                <Play className="h-4 w-4 fill-current" /> Play All
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const items = favoritesQuery.data!.items;
                  if (items[0]) {
                    actions.setShuffle(true);
                    actions.playTrack({ type: "favorites", id: null }, items.map(songToTrack), items[0].id);
                  }
                }}
              >
                <Shuffle className="h-4 w-4" /> Shuffle
              </Button>
            </div>
          )}

          {favoritesQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : (favoritesQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No liked songs yet"
              description="Tap the heart icon on any track to save it to your Liked Songs."
            />
          ) : (
            <div className="rounded-2xl border border-border bg-surface p-2">
              {favoritesQuery.data!.items.map((song, idx) => (
                <TrackRow
                  key={song.id}
                  song={song}
                  index={idx}
                  context={{ type: "favorites", id: null }}
                  contextSongs={favoritesQuery.data!.items}
                  playlists={playlistsQuery.data?.items ?? []}
                  onToggleFavorite={(id) => toggleFav.mutate(id)}
                  onAddToPlaylist={(playlistId, songId) =>
                    addToPlaylist.mutate({ playlistId, songId })
                  }
                  onEdit={setEditingSong}
                  onDelete={setDeletingSong}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <EditSongModal
        song={editingSong}
        albums={albumsQuery.data?.items ?? []}
        onClose={() => setEditingSong(null)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingSong)}
        onOpenChange={(open) => !open && setDeletingSong(null)}
        title="Delete song permanently?"
        description={`"${deletingSong?.title}" by ${deletingSong?.artist} will be permanently deleted from your library and storage.`}
        isPending={deleteSong.isPending}
        onConfirm={() => deletingSong && deleteSong.mutate(deletingSong)}
      />

      <CreateAlbumModal
        open={createAlbumOpen}
        onOpenChange={setCreateAlbumOpen}
        onCreated={(id) => navigate(`/albums/${id}`)}
      />

      <CreatePlaylistModal
        open={createPlaylistOpen}
        onOpenChange={setCreatePlaylistOpen}
        onCreated={(id) => navigate(`/playlists/${id}`)}
      />
    </div>
  );
}
