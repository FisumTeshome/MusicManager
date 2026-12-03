import "dotenv/config";
import path from "node:path";
import bcrypt from "bcrypt";
import { PrismaClient, type Flavour } from "@prisma/client";
import { ensureSeedAsset, generateCoverSvg, synthesizeMelodyWav } from "./seed-audio.js";

const prisma = new PrismaClient();

interface SeedTrackDef {
  id: string;
  title: string;
  artist: string;
  albumKey: "sunrise" | "heritage" | "midnight";
  flavour: Flavour;
  durationSec: number;
  notes: number[];
  accent: string;
  bg: string;
  playCount: number;
}

const SEED_TRACKS: SeedTrackDef[] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    title: "Morning Grace",
    artist: "Addis Choir Ensemble",
    albumKey: "sunrise",
    flavour: "religious_melody",
    durationSec: 12,
    notes: [261.63, 293.66, 329.63, 392.0, 329.63, 261.63],
    accent: "#F59E0B",
    bg: "#451A03",
    playCount: 18,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    title: "Sanctuary Echoes",
    artist: "Addis Choir Ensemble",
    albumKey: "sunrise",
    flavour: "religious_melody",
    durationSec: 14,
    notes: [293.66, 329.63, 392.0, 440.0, 392.0, 293.66],
    accent: "#D97706",
    bg: "#3B1706",
    playCount: 12,
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    title: "Highland Krar",
    artist: "Tizita Collective",
    albumKey: "heritage",
    flavour: "cultural",
    durationSec: 12,
    notes: [246.94, 293.66, 329.63, 369.99, 440.0, 369.99],
    accent: "#A78BFA",
    bg: "#2E1065",
    playCount: 24,
  },
  {
    id: "00000000-0000-4000-8000-000000000104",
    title: "Valley Masinko",
    artist: "Tizita Collective",
    albumKey: "heritage",
    flavour: "cultural",
    durationSec: 10,
    notes: [220.0, 261.63, 329.63, 392.0, 329.63],
    accent: "#8B5CF6",
    bg: "#1E1B4B",
    playCount: 15,
  },
  {
    id: "00000000-0000-4000-8000-000000000105",
    title: "Atlantic Drift",
    artist: "Nova Horizon",
    albumKey: "midnight",
    flavour: "abroad",
    durationSec: 12,
    notes: [329.63, 392.0, 493.88, 523.25, 493.88, 392.0],
    accent: "#38BDF8",
    bg: "#082F49",
    playCount: 31,
  },
  {
    id: "00000000-0000-4000-8000-000000000106",
    title: "Neon Skyline",
    artist: "Nova Horizon",
    albumKey: "midnight",
    flavour: "abroad",
    durationSec: 12,
    notes: [349.23, 440.0, 523.25, 587.33, 523.25, 440.0],
    accent: "#0EA5E9",
    bg: "#0C4A6E",
    playCount: 21,
  },
  {
    id: "00000000-0000-4000-8000-000000000107",
    title: "Pulse of Tomorrow",
    artist: "Zema Studio",
    albumKey: "midnight",
    flavour: "new_music",
    durationSec: 12,
    notes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0],
    accent: "#22C55E",
    bg: "#052E16",
    playCount: 27,
  },
  {
    id: "00000000-0000-4000-8000-000000000108",
    title: "Velvet Dawn",
    artist: "Zema Studio",
    albumKey: "sunrise",
    flavour: "new_music",
    durationSec: 10,
    notes: [293.66, 369.99, 440.0, 587.33, 440.0],
    accent: "#16A34A",
    bg: "#14532D",
    playCount: 9,
  },
  {
    id: "00000000-0000-4000-8000-000000000109",
    title: "Golden Vinyl 1974",
    artist: "Alemayehu Tribute Band",
    albumKey: "heritage",
    flavour: "oldies",
    durationSec: 14,
    notes: [196.0, 246.94, 293.66, 329.63, 293.66, 246.94],
    accent: "#FB7185",
    bg: "#4C0519",
    playCount: 35,
  },
  {
    id: "00000000-0000-4000-8000-000000000110",
    title: "Cassette Memories",
    artist: "Alemayehu Tribute Band",
    albumKey: "heritage",
    flavour: "oldies",
    durationSec: 12,
    notes: [220.0, 261.63, 293.66, 329.63, 261.63, 220.0],
    accent: "#F43F5E",
    bg: "#4C0519",
    playCount: 19,
  },
];

async function main() {
  const email = (process.env.DEMO_USER_EMAIL ?? "demo@musicmanager.local").trim().toLowerCase();
  const password = process.env.DEMO_PASSWORD ?? "DemoMusic123!";
  const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "uploads");
  const apiBase = (process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? "5000"}`).replace(/\/$/, "");
  const passwordHash = await bcrypt.hash(password, 12);

  const demo = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, displayName: "Music Manager Demo", passwordHash },
  });

  const albumDefs = {
    sunrise: {
      id: "00000000-0000-4000-8000-000000000011",
      title: "Sunrise Devotions",
      accent: "#F59E0B",
      bg: "#451A03",
      artist: "Addis Choir Ensemble",
    },
    heritage: {
      id: "00000000-0000-4000-8000-000000000012",
      title: "Timeless Heritage",
      accent: "#A78BFA",
      bg: "#2E1065",
      artist: "Tizita Collective",
    },
    midnight: {
      id: "00000000-0000-4000-8000-000000000013",
      title: "Midnight Frequencies",
      accent: "#38BDF8",
      bg: "#082F49",
      artist: "Nova Horizon",
    },
  } as const;

  const albumIds: Record<keyof typeof albumDefs, string> = {
    sunrise: albumDefs.sunrise.id,
    heritage: albumDefs.heritage.id,
    midnight: albumDefs.midnight.id,
  };

  for (const [key, def] of Object.entries(albumDefs) as Array<
    [keyof typeof albumDefs, (typeof albumDefs)[keyof typeof albumDefs]]
  >) {
    const coverKey = `seed/covers/album-${key}.svg`;
    await ensureSeedAsset(uploadDir, coverKey, generateCoverSvg(def.title, def.artist, def.accent, def.bg));
    const coverUrl = `${apiBase}/api/v1/uploads/stream/${coverKey}`;

    await prisma.album.upsert({
      where: { id: def.id },
      update: { title: def.title, coverUrl, coverKey },
      create: {
        id: def.id,
        userId: demo.id,
        title: def.title,
        coverUrl,
        coverKey,
      },
    });
  }

  const albumCounters: Record<string, number> = {};

  for (const track of SEED_TRACKS) {
    const slug = track.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const audioKey = `seed/audio/${slug}.wav`;
    const coverKey = `seed/covers/${slug}.svg`;

    const wav = synthesizeMelodyWav(track.notes, track.durationSec);
    const fileSize = await ensureSeedAsset(uploadDir, audioKey, wav);
    await ensureSeedAsset(
      uploadDir,
      coverKey,
      generateCoverSvg(track.title, track.artist, track.accent, track.bg),
    );

    const audioUrl = `${apiBase}/api/v1/uploads/stream/${audioKey}`;
    const coverUrl = `${apiBase}/api/v1/uploads/stream/${coverKey}`;
    const albumId = albumIds[track.albumKey];
    const pos = albumCounters[albumId] ?? 0;
    albumCounters[albumId] = pos + 1;

    await prisma.song.upsert({
      where: { id: track.id },
      update: {
        audioUrl,
        audioKey,
        coverUrl,
        coverKey,
        fileSize,
        durationSec: track.durationSec,
      },
      create: {
        id: track.id,
        userId: demo.id,
        albumId,
        albumPosition: pos,
        title: track.title,
        artist: track.artist,
        flavour: track.flavour,
        durationSec: track.durationSec,
        audioUrl,
        audioKey,
        coverUrl,
        coverKey,
        fileSize,
        mimeType: "audio/wav",
        playCount: track.playCount,
      },
    });
  }

  // Seed 2 playlists (1 private, 1 public shareable)
  const playlistDefs = [
    {
      id: "00000000-0000-4000-8000-000000000201",
      name: "Focus & Flow",
      description: "Curated Creative Commons instrumentals across flavours.",
      isPublic: true,
      songIds: [
        SEED_TRACKS[0]!.id,
        SEED_TRACKS[2]!.id,
        SEED_TRACKS[4]!.id,
        SEED_TRACKS[6]!.id,
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000202",
      name: "Evening Classics",
      description: "Warm cultural & oldies melodies for winding down.",
      isPublic: false,
      songIds: [SEED_TRACKS[8]!.id, SEED_TRACKS[9]!.id, SEED_TRACKS[3]!.id],
    },
  ];

  for (const pl of playlistDefs) {
    await prisma.playlist.upsert({
      where: { id: pl.id },
      update: { name: pl.name, description: pl.description, isPublic: pl.isPublic },
      create: {
        id: pl.id,
        userId: demo.id,
        name: pl.name,
        description: pl.description,
        isPublic: pl.isPublic,
      },
    });

    for (let i = 0; i < pl.songIds.length; i += 1) {
      const songId = pl.songIds[i]!;
      await prisma.playlistSong.upsert({
        where: { playlistId_songId: { playlistId: pl.id, songId } },
        update: {},
        create: { playlistId: pl.id, songId, position: i },
      });
    }
  }

  // Seed favorites and recent play history
  const favoriteIds = [SEED_TRACKS[0]!.id, SEED_TRACKS[4]!.id, SEED_TRACKS[8]!.id];
  for (const songId of favoriteIds) {
    await prisma.favorite.upsert({
      where: { userId_songId: { userId: demo.id, songId } },
      update: {},
      create: { userId: demo.id, songId },
    });
  }

  const existingHistory = await prisma.playHistory.count({ where: { userId: demo.id } });
  if (existingHistory === 0) {
    await prisma.playHistory.createMany({
      data: [
        { userId: demo.id, songId: SEED_TRACKS[8]!.id },
        { userId: demo.id, songId: SEED_TRACKS[4]!.id },
        { userId: demo.id, songId: SEED_TRACKS[6]!.id },
        { userId: demo.id, songId: SEED_TRACKS[2]!.id },
      ],
    });
  }

  console.log(`Seeded demo user ${email} (password: ${password}) with ${SEED_TRACKS.length} CC0 tracks, 3 albums, and 2 playlists.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
