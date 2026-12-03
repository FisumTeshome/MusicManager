import { FLAVOUR_META } from "@music-manager/shared";
import { useQuery } from "@tanstack/react-query";
import { Clock, Disc3, Heart, ListMusic, Music2, Play } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../components/EmptyState";
import { TrackRow } from "../components/TrackRow";
import { Skeleton } from "../components/ui/primitives";
import { api } from "../lib/api";
import { formatTotalListeningTime } from "../lib/utils";

export function StatsPage() {
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: () => api.stats.get(),
  });

  if (statsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  const stats = statsQuery.data;
  if (!stats) {
    return <EmptyState title="Statistics unavailable" description="Could not load stats." />;
  }

  const kpis = [
    { label: "Total Tracks", value: stats.totalSongs, icon: Music2 },
    { label: "Total Plays", value: stats.totalPlays, icon: Play },
    { label: "Catalog Time", value: formatTotalListeningTime(stats.totalDurationSec), icon: Clock },
    { label: "Albums", value: stats.totalAlbums, icon: Disc3 },
    { label: "Playlists", value: stats.totalPlaylists, icon: ListMusic },
    { label: "Liked Songs", value: stats.totalFavorites, icon: Heart },
  ];

  const flavourChartData = stats.byFlavour.map((row) => ({
    ...row,
    color: FLAVOUR_META[row.flavour].color,
  }));

  const pieData = flavourChartData.filter((d) => d.songCount > 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Library Insights & Statistics
        </h1>
        <p className="mt-1 text-sm text-muted">
          Breakdown of your tracks, plays by musical flavour, and most-played artists.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-border bg-surface p-4 flex flex-col justify-between"
          >
            <kpi.icon className="h-4 w-4 text-accent" />
            <div className="mt-3">
              <p className="font-display text-2xl font-extrabold text-foreground">{kpi.value}</p>
              <p className="text-xs text-muted">{kpi.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-base font-bold text-foreground mb-4">
            Tracks & Plays by Flavour
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flavourChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.15)" />
                <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181d",
                    borderColor: "#27272f",
                    borderRadius: 12,
                    color: "#fafafa",
                  }}
                />
                <Bar dataKey="songCount" name="Tracks" radius={[6, 6, 0, 0]}>
                  {flavourChartData.map((entry) => (
                    <Cell key={entry.flavour} fill={entry.color} />
                  ))}
                </Bar>
                <Bar dataKey="playCount" name="Plays" fill="#1ED760" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-base font-bold text-foreground mb-4">
            Flavour Distribution
          </h2>
          {pieData.length === 0 ? (
            <p className="py-20 text-center text-sm text-muted">Upload songs to view distribution.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="songCount"
                    nameKey="label"
                    innerRadius={56}
                    outerRadius={92}
                    paddingAngle={4}
                    isAnimationActive={false}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.flavour} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#18181d",
                      borderColor: "#27272f",
                      borderRadius: 12,
                      color: "#fafafa",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Artists & Top Played Songs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-base font-bold text-foreground mb-4">Top Artists</h2>
          {stats.topArtists.length === 0 ? (
            <p className="text-sm text-muted py-6">No artist activity yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.topArtists.map((artist, idx) => {
                const maxPlays = Math.max(1, stats.topArtists[0]?.playCount ?? 1);
                const pct = Math.max(8, Math.round((artist.playCount / maxPlays) * 100));
                return (
                  <div key={artist.artist} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-foreground">
                        {idx + 1}. {artist.artist}
                      </span>
                      <span className="text-xs text-muted">
                        {artist.playCount} plays · {artist.songCount} tracks
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-base font-bold text-foreground mb-3">
            Most Played Tracks
          </h2>
          {stats.topSongs.length === 0 ? (
            <p className="text-sm text-muted py-6">Start playing tracks to build rankings.</p>
          ) : (
            <div>
              {stats.topSongs.slice(0, 6).map((song, idx) => (
                <TrackRow
                  key={song.id}
                  song={song}
                  index={idx}
                  context={{ type: "library", id: null }}
                  contextSongs={stats.topSongs}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
