import { useState } from "react";
import { FLAVOURS, FLAVOUR_META, getCurrentTrack, type Song } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Disc3, ListMusic, Play, Upload } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { EditSongModal } from "../components/CollectionModals";
import { CoverArt } from "../components/CoverArt";
import { EmptyState } from "../components/EmptyState";
import { FlavourIcon } from "../components/FlavourBadge";
import { TrackRow } from "../components/TrackRow";
import { Button, ConfirmDeleteDialog, Skeleton } from "../components/ui/primitives";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import { formatDuration } from "../lib/utils";
import { songToTrack, usePlayerStore } from "../player/playerStore";

function greetingText(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);
  const currentTrack = getCurrentTrack(player);

  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [deletingSong, setDeletingSong] = useState<Song | null>(null);

  const recentSongsQuery = useQuery({
    queryKey: ["songs", { page: 1, limit: 8, sort: "createdAt" }],
    queryFn: () => api.songs.list({ page: 1, limit: 8, sort: "createdAt" }),
  });

  const historyQuery = useQuery({
    queryKey: ["history"],
    queryFn: () => api.history.recent(6),
  });

  const albumsQuery = useQuery({
    queryKey: ["albums"],
    queryFn: () => api.albums.list(),
  });

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => api.playlists.list(),
  });

  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: () => api.stats.get(),
  });

  const toggleFav = useMutation({
    mutationFn: (songId: string) => api.favorites.toggle(songId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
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

  const deleteSong = useMutation({
    mutationFn: (song: Song) => api.songs.delete(song.id),
    onSuccess: (_data, song) => {
      const remaining = (recentSongsQuery.data?.items ?? []).filter((s) => s.id !== song.id);
      actions.syncContextQueue({ type: "library", id: null }, remaining.map(songToTrack));
      void queryClient.invalidateQueries({ queryKey: ["songs"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      toast.success(`Deleted "${song.title}"`);
      setDeletingSong(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const flavourCounts = new Map(
    (statsQuery.data?.byFlavour ?? []).map((item) => [item.flavour, item.songCount]),
  );

  // Deduplicate recently played songs for clean display
  const uniqueRecentHistory: Song[] = [];
  const seenRecent = new Set<string>();
  for (const entry of historyQuery.data?.items ?? []) {
    if (!seenRecent.has(entry.song.id)) {
      seenRecent.add(entry.song.id);
      uniqueRecentHistory.push(entry.song);
    }
  }

  return (
    <div className="space-y-10">
      {/* Hero Greeting */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Your Sound Sanctuary
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {greetingText()}, {user?.displayName.split(" ")[0] ?? "Listener"}
          </h1>
        </div>
        <div className="flex gap-2.5">
          <Button onClick={() => navigate("/upload")}>
            <Upload className="h-4 w-4" /> Upload Track
          </Button>
          <Button variant="secondary" onClick={() => navigate("/library")}>
            Explore Library
          </Button>
        </div>
      </section>

      {/* Continue Listening */}
      {currentTrack && (
        <section aria-label="Continue listening">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold text-foreground">Continue listening</h2>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-border bg-gradient-to-r from-accent/15 via-surface to-surface p-4 sm:p-5">
            <div className="flex items-center gap-4 min-w-0">
              <CoverArt
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                flavour={currentTrack.flavour}
                className="h-16 w-16 shadow-lg"
                rounded="rounded-xl"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Resume from {formatDuration(player.position)} · {player.context.type}
                </p>
                <h3 className="truncate font-display text-lg font-bold text-foreground">
                  {currentTrack.title}
                </h3>
                <p className="truncate text-sm text-muted">{currentTrack.artist}</p>
              </div>
            </div>
            <Button onClick={() => actions.togglePlay()} className="shrink-0">
              <Play className="h-4 w-4 fill-current" />
              {player.isPlaying ? "Pause" : "Resume"}
            </Button>
          </div>
        </section>
      )}

      {/* Flavour Cards (NOW REALLY FILTER!) */}
      <section aria-label="Browse by flavour">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-foreground">Explore by Flavour</h2>
          <Link
            to="/library?tab=songs"
            className="text-xs font-semibold text-muted hover:text-accent flex items-center gap-1"
          >
            All songs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {FLAVOURS.map((flavour) => {
            const meta = FLAVOUR_META[flavour];
            const count = flavourCounts.get(flavour) ?? 0;
            return (
              <motion.button
                key={flavour}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                data-testid={`flavour-card-${flavour}`}
                onClick={() => navigate(`/library?tab=songs&flavour=${flavour}`)}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl p-4 text-left text-white shadow-md min-h-[124px]"
                style={{
                  background: `linear-gradient(145deg, ${meta.gradientFrom}, ${meta.gradientTo})`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/20 backdrop-blur-sm">
                    <FlavourIcon flavour={flavour} className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold">
                    {count} {count === 1 ? "track" : "tracks"}
                  </span>
                </div>
                <div className="mt-4">
                  <p className="font-display text-base font-extrabold leading-tight">
                    {meta.label}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-white/80">
                    {meta.description}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Recently Played */}
      {uniqueRecentHistory.length > 0 && (
        <section aria-label="Recently played">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-accent" />
            <h2 className="font-display text-xl font-bold text-foreground">Recently played</h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
            {uniqueRecentHistory.map((song) => (
              <button
                key={song.id}
                type="button"
                onClick={() =>
                  actions.playTrack(
                    { type: "library", id: null },
                    uniqueRecentHistory.map(songToTrack),
                    song.id,
                  )
                }
                className="group flex flex-col rounded-2xl border border-border bg-surface p-3 text-left transition-all hover:bg-surface-hover"
              >
                <div className="relative mb-3 w-full aspect-square overflow-hidden rounded-xl">
                  <CoverArt
                    src={song.coverUrl}
                    alt={song.title}
                    flavour={song.flavour}
                    className="h-full w-full"
                    rounded="rounded-xl"
                  />
                  <span className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-fg opacity-0 shadow-lg translate-y-2 transition-all group-hover:opacity-100 group-hover:translate-y-0">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>
                <p className="truncate text-sm font-semibold text-foreground">{song.title}</p>
                <p className="truncate text-xs text-muted">{song.artist}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Your Albums & Your Playlists */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section aria-label="Your albums">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
              <Disc3 className="h-5 w-5 text-accent" /> Your albums
            </h2>
            <Link to="/library?tab=albums" className="text-xs font-semibold text-muted hover:text-accent">
              See all
            </Link>
          </div>
          {albumsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ) : (albumsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No albums yet"
              description="Group your songs into albums during upload or from your library."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {albumsQuery.data!.items.slice(0, 4).map((album) => (
                <Link
                  key={album.id}
                  to={`/albums/${album.id}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3 hover:bg-surface-hover transition-colors"
                >
                  <CoverArt
                    src={album.coverUrl}
                    alt={album.title}
                    className="h-16 w-16 shadow"
                    rounded="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground group-hover:text-accent transition-colors">
                      {album.title}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {album.artist ?? "Various Artists"} · {album.songCount} tracks
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Your playlists">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
              <ListMusic className="h-5 w-5 text-accent" /> Your playlists
            </h2>
            <Link to="/library?tab=playlists" className="text-xs font-semibold text-muted hover:text-accent">
              See all
            </Link>
          </div>
          {playlistsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ) : (playlistsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No playlists yet"
              description="Create a playlist from the sidebar to curate your favorite tracks."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {playlistsQuery.data!.items.slice(0, 4).map((pl) => (
                <Link
                  key={pl.id}
                  to={`/playlists/${pl.id}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3 hover:bg-surface-hover transition-colors"
                >
                  <CoverArt
                    src={pl.coverUrl}
                    alt={pl.name}
                    className="h-16 w-16 shadow"
                    rounded="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground group-hover:text-accent transition-colors">
                      {pl.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {pl.songCount} tracks {pl.isPublic ? "· Public" : "· Private"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recently Uploaded */}
      <section aria-label="Recently uploaded">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-foreground">Recently uploaded</h2>
          <Link to="/library?tab=songs" className="text-xs font-semibold text-muted hover:text-accent">
            View full library
          </Link>
        </div>

        {recentSongsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : (recentSongsQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="Your library is waiting"
            description="Upload your first MP3, M4A, WAV, or OGG track to get started."
            action={
              <Button onClick={() => navigate("/upload")}>
                <Upload className="h-4 w-4" /> Upload your first track
              </Button>
            }
          />
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-2">
            {recentSongsQuery.data!.items.map((song, idx) => (
              <TrackRow
                key={song.id}
                song={song}
                index={idx}
                context={{ type: "library", id: null }}
                contextSongs={recentSongsQuery.data!.items}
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
      </section>

      <EditSongModal
        song={editingSong}
        albums={albumsQuery.data?.items ?? []}
        onClose={() => setEditingSong(null)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingSong)}
        onOpenChange={(open) => !open && setDeletingSong(null)}
        title="Delete song permanently?"
        description={`"${deletingSong?.title}" by ${deletingSong?.artist} and its uploaded audio file will be permanently removed.`}
        isPending={deleteSong.isPending}
        onConfirm={() => deletingSong && deleteSong.mutate(deletingSong)}
      />
    </div>
  );
}
