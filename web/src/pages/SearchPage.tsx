import { useEffect, useState } from "react";
import { FLAVOURS, FLAVOUR_LABELS, type Flavour } from "@music-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search as SearchIcon, X } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CoverArt } from "../components/CoverArt";
import { EmptyState } from "../components/EmptyState";
import { TrackRow } from "../components/TrackRow";
import { Input, Skeleton } from "../components/ui/primitives";
import { api } from "../lib/api";
import { cn } from "../lib/utils";

export function SearchPage() {
  const queryClient = useQueryClient();
  const [rawQuery, setRawQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [flavour, setFlavour] = useState<Flavour | "">("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(rawQuery.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const songsQuery = useQuery({
    queryKey: ["songs", { q: debouncedQuery || undefined, flavour: flavour || undefined, limit: 30 }],
    queryFn: () =>
      api.songs.list({
        q: debouncedQuery || undefined,
        flavour: flavour || undefined,
        limit: 30,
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
      toast.success("Added to playlist");
    },
  });

  const qLower = debouncedQuery.toLowerCase();
  const matchedAlbums = (albumsQuery.data?.items ?? []).filter(
    (a) => !qLower || a.title.toLowerCase().includes(qLower) || (a.artist ?? "").toLowerCase().includes(qLower),
  );
  const matchedPlaylists = (playlistsQuery.data?.items ?? []).filter(
    (p) => !qLower || p.name.toLowerCase().includes(qLower) || (p.description ?? "").toLowerCase().includes(qLower),
  );

  const searchContextId = `search:${debouncedQuery}:${flavour}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Search
        </h1>
        <p className="mt-1 text-sm text-muted">
          Find songs by title, artist, album, or filter by musical flavour.
        </p>
      </div>

      {/* Search bar */}
      <div className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          type="search"
          aria-label="Search songs, artists, albums, or playlists"
          placeholder="What do you want to listen to?"
          value={rawQuery}
          onChange={(e) => setRawQuery(e.target.value)}
          className="h-12 rounded-full pl-10 pr-10 text-base"
        />
        {rawQuery && (
          <button
            type="button"
            onClick={() => setRawQuery("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Flavour filters */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFlavour("")}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors",
            flavour === ""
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
            onClick={() => setFlavour(f)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors",
              flavour === f
                ? "bg-accent text-accent-fg border-accent"
                : "bg-surface text-muted border-border hover:text-foreground",
            )}
          >
            {FLAVOUR_LABELS[f]}
          </button>
        ))}
      </div>

      {/* Matching Songs */}
      <section>
        <h2 className="font-display text-lg font-bold text-foreground mb-3">
          Songs ({songsQuery.data?.total ?? 0})
        </h2>
        {songsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : (songsQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="No songs found"
            description="Try a different keyword or remove your active flavour filter."
          />
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-2">
            {songsQuery.data!.items.map((song, idx) => (
              <TrackRow
                key={song.id}
                song={song}
                index={idx}
                context={{ type: "search", id: searchContextId }}
                contextSongs={songsQuery.data!.items}
                playlists={playlistsQuery.data?.items ?? []}
                onToggleFavorite={(id) => toggleFav.mutate(id)}
                onAddToPlaylist={(playlistId, songId) =>
                  addToPlaylist.mutate({ playlistId, songId })
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Matching Albums & Playlists */}
      {(matchedAlbums.length > 0 || matchedPlaylists.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {matchedAlbums.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-foreground mb-3">Albums</h2>
              <div className="space-y-2">
                {matchedAlbums.slice(0, 6).map((album) => (
                  <Link
                    key={album.id}
                    to={`/albums/${album.id}`}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5 hover:bg-surface-hover transition-colors"
                  >
                    <CoverArt src={album.coverUrl} alt={album.title} className="h-12 w-12" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{album.title}</p>
                      <p className="text-xs text-muted">{album.songCount} tracks</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {matchedPlaylists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-foreground mb-3">Playlists</h2>
              <div className="space-y-2">
                {matchedPlaylists.slice(0, 6).map((pl) => (
                  <Link
                    key={pl.id}
                    to={`/playlists/${pl.id}`}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5 hover:bg-surface-hover transition-colors"
                  >
                    <CoverArt src={pl.coverUrl} alt={pl.name} className="h-12 w-12" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{pl.name}</p>
                      <p className="text-xs text-muted">{pl.songCount} tracks</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
