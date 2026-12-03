import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Song } from "@music-manager/shared";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TrackRow } from "../components/TrackRow";
import { ConfirmDeleteDialog } from "../components/ui/primitives";
import { AuthProvider } from "../contexts/AuthContext";
import { ThemeProvider } from "../contexts/ThemeContext";
import { api } from "../lib/api";
import { LoginPage } from "../pages/AuthPages";
import { HomePage } from "../pages/HomePage";
import { UploadPage } from "../pages/UploadPage";
import { playerStore } from "../player/playerStore";

const sampleSong: Song = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "22222222-2222-4222-8222-222222222222",
  title: "Highland Krar",
  artist: "Tizita Collective",
  albumId: null,
  albumTitle: "Timeless Heritage",
  albumPosition: 0,
  flavour: "cultural",
  durationSec: 185,
  audioUrl: "http://localhost:5000/api/v1/uploads/stream/seed/audio/highland-krar.wav",
  audioKey: "seed/audio/highland-krar.wav",
  coverUrl: null,
  fileSize: 1024,
  mimeType: "audio/wav",
  playCount: 12,
  isFavorite: false,
  createdAt: new Date().toISOString(),
};

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="location-probe">{`${loc.pathname}${loc.search}`}</div>;
}

describe("Web component tests", () => {
  beforeEach(() => {
    playerStore.getState().actions.reset();
    vi.restoreAllMocks();
  });

  it("highlights a track ONLY in the matching playback context (Player Rule 6)", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <div data-testid="pl-1">
          <TrackRow
            song={sampleSong}
            index={0}
            context={{ type: "playlist", id: "playlist-1" }}
            contextSongs={[sampleSong]}
          />
        </div>
        <div data-testid="pl-2">
          <TrackRow
            song={sampleSong}
            index={0}
            context={{ type: "playlist", id: "playlist-2" }}
            contextSongs={[sampleSong]}
          />
        </div>
      </div>,
    );

    const playButtons = screen.getAllByRole("button", { name: /Play Highland Krar/i });
    await user.click(playButtons[0]!);

    const pl1Row = screen.getByTestId("pl-1").querySelector(`[data-testid="track-row-${sampleSong.id}"]`);
    const pl2Row = screen.getByTestId("pl-2").querySelector(`[data-testid="track-row-${sampleSong.id}"]`);

    expect(pl1Row?.getAttribute("data-now-playing")).toBe("true");
    expect(pl2Row?.getAttribute("data-now-playing")).toBe("false");
  });

  it("renders all 5 flavour cards on Home and navigates with flavour filter query", async () => {
    const user = userEvent.setup();
    vi.spyOn(api.auth, "refresh").mockResolvedValue({
      user: {
        id: "22222222-2222-4222-8222-222222222222",
        email: "demo@musicmanager.local",
        displayName: "Demo Listener",
        avatarUrl: null,
        createdAt: new Date().toISOString(),
      },
      accessToken: "test-token",
    });
    vi.spyOn(api.songs, "list").mockResolvedValue({
      items: [sampleSong],
      page: 1,
      limit: 8,
      total: 1,
      totalPages: 1,
    });
    vi.spyOn(api.history, "recent").mockResolvedValue({ items: [] });
    vi.spyOn(api.albums, "list").mockResolvedValue({ items: [] });
    vi.spyOn(api.playlists, "list").mockResolvedValue({ items: [] });
    vi.spyOn(api.stats, "get").mockResolvedValue({
      totalSongs: 1,
      totalAlbums: 0,
      totalPlaylists: 0,
      totalFavorites: 0,
      totalPlays: 12,
      totalDurationSec: 185,
      byFlavour: [{ flavour: "cultural", label: "Cultural", songCount: 1, playCount: 12 }],
      topArtists: [],
      topSongs: [],
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ThemeProvider>
        <QueryClientProvider client={qc}>
          <AuthProvider>
            <MemoryRouter initialEntries={["/"]}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/library" element={<LocationProbe />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    const culturalCard = await screen.findByTestId("flavour-card-cultural");
    expect(screen.getByTestId("flavour-card-religious_melody")).toBeInTheDocument();
    expect(screen.getByTestId("flavour-card-abroad")).toBeInTheDocument();
    expect(screen.getByTestId("flavour-card-new_music")).toBeInTheDocument();
    expect(screen.getByTestId("flavour-card-oldies")).toBeInTheDocument();

    await user.click(culturalCard);
    expect(await screen.findByTestId("location-probe")).toHaveTextContent(
      "/library?tab=songs&flavour=cultural",
    );
  });

  it("enforces audio upload & required flavour dropdown on UploadPage", async () => {
    const user = userEvent.setup();
    vi.spyOn(api.albums, "list").mockResolvedValue({ items: [] });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <UploadPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const flavourSelect = screen.getByLabelText(/Flavour \*/i) as HTMLSelectElement;
    expect(flavourSelect.required).toBe(true);
    expect(screen.getByRole("option", { name: "Religious Melody" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Abroad Music" })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Title \*/i), "Test Track");
    await user.type(screen.getByLabelText(/Artist \*/i), "Test Artist");
    await user.selectOptions(flavourSelect, "oldies");
    await user.click(screen.getByRole("button", { name: /Publish Track/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/upload an audio file/i);
  });

  it("requires explicit confirmation in ConfirmDeleteDialog before invoking delete", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <ConfirmDeleteDialog
        open
        onOpenChange={onOpenChange}
        title="Delete song permanently?"
        description="This action cannot be undone."
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText("Delete song permanently?")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("fills demo account credentials on LoginPage", async () => {
    const user = userEvent.setup();
    vi.spyOn(api.auth, "refresh").mockRejectedValue(new Error("no session"));

    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.click(screen.getByRole("button", { name: /Fill Demo Account Credentials/i }));
    await waitFor(() => {
      expect((screen.getByLabelText(/Email/i) as HTMLInputElement).value).toBe(
        "demo@musicmanager.local",
      );
      expect((screen.getByLabelText(/^Password$/i) as HTMLInputElement).value).toBe(
        "DemoMusic123!",
      );
    });
  });
});
