import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Upload,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { api } from "../lib/api";
import { cn, formatDuration } from "../lib/utils";
import { usePlayerStore } from "../player/playerStore";
import { CreatePlaylistModal } from "./CollectionModals";
import { CoverArt } from "./CoverArt";
import { EqualizerBars } from "./FlavourBadge";
import { NowPlayingModal } from "./NowPlayingModal";
import { PlayerBar } from "./PlayerBar";
import { Button } from "./ui/primitives";

export function AppShell() {
  const { user, isServerWaking, isOffline, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [createPlOpen, setCreatePlOpen] = useState(false);

  const player = usePlayerStore((s) => s.player);
  const actions = usePlayerStore((s) => s.actions);

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => api.playlists.list(),
    enabled: Boolean(user),
  });

  const navItems = [
    { to: "/", label: "Home", icon: Home, end: true },
    { to: "/search", label: "Search", icon: Search },
    { to: "/library", label: "Your Library", icon: Library },
    { to: "/upload", label: "Upload Track", icon: Upload },
    { to: "/stats", label: "Statistics", icon: BarChart3 },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-5">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setMobileNavOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-sm">
            <Disc3 className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
            MusicManager
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-full p-1.5 text-muted hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="space-y-1 px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileNavOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-surface-hover text-foreground"
                  : "text-muted hover:bg-surface-hover/60 hover:text-foreground",
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-5 px-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setCreatePlOpen(true);
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted hover:bg-surface-hover/60 hover:text-foreground transition-colors"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded bg-foreground/15 text-foreground">
            <Plus className="h-3.5 w-3.5" />
          </span>
          Create Playlist
        </button>

        <NavLink
          to="/library?tab=favorites"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted hover:bg-surface-hover/60 hover:text-foreground transition-colors"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded bg-gradient-to-br from-indigo-500 to-emerald-400 text-white">
            <Heart className="h-3 w-3 fill-current" />
          </span>
          Liked Songs
        </NavLink>
      </div>

      <div className="my-4 mx-4 h-px bg-border" />

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
          Your Playlists
        </p>
        <div className="space-y-0.5">
          {playlistsQuery.data?.items.map((pl) => (
            <NavLink
              key={pl.id}
              to={`/playlists/${pl.id}`}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-surface-hover text-foreground font-semibold"
                    : "text-muted hover:bg-surface-hover/50 hover:text-foreground",
                )
              }
            >
              <span className="truncate">{pl.name}</span>
              <span className="text-xs opacity-60">{pl.songCount}</span>
            </NavLink>
          ))}
        </div>
      </div>

      <div className="border-t border-border p-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle light and dark theme"
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-muted hover:bg-surface-hover hover:text-foreground"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>

        <NavLink
          to="/settings"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Settings and profile"
          className="rounded-xl p-2 text-muted hover:bg-surface-hover hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
        </NavLink>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 flex-col border-r border-border bg-surface pb-[84px]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-surface border-r border-border flex flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Status Banners (Offline / Render Cold-start Waking Up) */}
        {isOffline && (
          <div className="flex items-center justify-center gap-2 bg-danger/20 border-b border-danger/30 px-4 py-2 text-xs font-medium text-danger">
            <CloudOff className="h-3.5 w-3.5" />
            You appear to be offline. Reconnect to sync your library and stream tracks.
          </div>
        )}
        {isServerWaking && !isOffline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs font-medium text-amber-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Waking up the server... Free-tier API cold starts can take a few seconds.
          </div>
        )}

        {/* Top Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border/60 bg-background/80 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-full p-2 text-muted hover:bg-surface-hover hover:text-foreground"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-muted hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Go forward"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-muted hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button size="sm" variant="secondary" onClick={() => navigate("/upload")}>
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </Button>

            {user && (
              <div className="flex items-center gap-2">
                <Link
                  to="/settings"
                  className="flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-sm font-medium hover:bg-surface-hover transition-colors"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate("/login"))}
                  aria-label="Sign out"
                  className="rounded-full p-2 text-muted hover:bg-surface-hover hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Route Content + Optional Side Queue Drawer */}
        <div className="relative flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 pb-32">
            <div className="mx-auto max-w-7xl">
              <Outlet />
            </div>
          </main>

          {queueOpen && (
            <aside
              aria-label="Playback queue"
              className="hidden md:flex w-80 shrink-0 flex-col border-l border-border bg-surface p-4 pb-28 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-bold flex items-center gap-2">
                  <ListMusic className="h-4 w-4 text-accent" />
                  Queue ({player.queue.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setQueueOpen(false)}
                  aria-label="Close queue"
                  className="rounded-full p-1 text-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-muted mb-3 capitalize">
                Context: {player.context.type} {player.shuffle ? "· Shuffled" : ""}
              </p>
              {player.queue.length === 0 ? (
                <p className="text-sm text-muted py-8 text-center">Queue is empty.</p>
              ) : (
                <div className="space-y-1">
                  {player.queue.map((track, idx) => {
                    const active = idx === player.currentIndex;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() =>
                          actions.playTrack(player.context, player.originalOrder, track.id)
                        }
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors",
                          active ? "bg-accent/15" : "hover:bg-surface-hover",
                        )}
                      >
                        <div className="w-4 text-center text-xs text-muted">
                          {active ? <EqualizerBars active={player.isPlaying} /> : idx + 1}
                        </div>
                        <CoverArt
                          src={track.coverUrl}
                          alt={track.title}
                          flavour={track.flavour}
                          className="h-8 w-8"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "truncate text-xs font-semibold",
                              active ? "text-accent" : "text-foreground",
                            )}
                          >
                            {track.title}
                          </p>
                          <p className="truncate text-[11px] text-muted">{track.artist}</p>
                        </div>
                        <span className="text-[11px] tabular-nums text-muted">
                          {formatDuration(track.durationSec)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>
          )}
        </div>
      </div>

      {/* Persistent Global Player Bar & Full-Screen Now Playing */}
      <PlayerBar
        onOpenNowPlaying={() => setNowPlayingOpen(true)}
        onToggleQueue={() => setQueueOpen((prev) => !prev)}
      />
      <NowPlayingModal open={nowPlayingOpen} onClose={() => setNowPlayingOpen(false)} />
      <CreatePlaylistModal
        open={createPlOpen}
        onOpenChange={setCreatePlOpen}
        onCreated={(id) => navigate(`/playlists/${id}`)}
      />
    </div>
  );
}
