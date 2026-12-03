import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { PrismaClient, type Flavour } from "@prisma/client";

const legacySongSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    artist: { type: String, required: true },
    album: { type: String, required: true },
    genre: { type: String, required: true },
  },
  { timestamps: true },
);

interface LegacySongDoc {
  title: string;
  artist: string;
  album: string;
  genre: string;
}

export function mapLegacyGenreToFlavour(genre: string): Flavour {
  const value = genre.trim().toLowerCase();
  if (
    ["religious", "religious melody", "religious_melody", "gospel", "mezmur", "worship"].includes(
      value,
    )
  ) {
    return "religious_melody";
  }
  if (["culture", "cultural", "traditional", "folk", "ethiopian"].includes(value)) {
    return "cultural";
  }
  if (["abroad", "abroad music", "international", "pop", "hiphop", "hip-hop", "r&b"].includes(value)) {
    return "abroad";
  }
  if (["new", "new music", "new_music", "latest", "modern"].includes(value)) {
    return "new_music";
  }
  if (["old", "oldies", "oldies music", "classic", "classics", "retro"].includes(value)) {
    return "oldies";
  }
  return "new_music";
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

  const prisma = new PrismaClient();
  await mongoose.connect(process.env.MONGO_URI);

  const LegacySongModel =
    (mongoose.models.LegacySong as mongoose.Model<LegacySongDoc> | undefined) ??
    mongoose.model<LegacySongDoc>("LegacySong", legacySongSchema, "songs");

  const demoEmail = (process.env.DEMO_USER_EMAIL ?? "demo@musicmanager.local").trim().toLowerCase();
  const demoPassword = process.env.DEMO_PASSWORD ?? "DemoMusic123!";
  const passwordHash =
    process.env.DEMO_PASSWORD_HASH ?? (await bcrypt.hash(demoPassword, 12));

  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      displayName: "Music Manager Demo",
      passwordHash,
    },
  });

  const legacySongs = await LegacySongModel.find().lean<LegacySongDoc[]>();
  let migrated = 0;
  let skipped = 0;
  let albumsCreated = 0;

  for (const legacy of legacySongs) {
    const title = String(legacy.title ?? "").trim();
    const artist = String(legacy.artist ?? "").trim();
    if (!title || !artist) {
      skipped += 1;
      continue;
    }

    const albumName = String(legacy.album ?? "").trim() || "Legacy Imports";
    let album = await prisma.album.findFirst({
      where: {
        userId: demoUser.id,
        title: { equals: albumName, mode: "insensitive" },
      },
    });
    if (!album) {
      album = await prisma.album.create({
        data: { userId: demoUser.id, title: albumName },
      });
      albumsCreated += 1;
    }

    const existing = await prisma.song.findFirst({
      where: {
        userId: demoUser.id,
        title: { equals: title, mode: "insensitive" },
        artist: { equals: artist, mode: "insensitive" },
      },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.song.create({
      data: {
        userId: demoUser.id,
        title,
        artist,
        albumId: album.id,
        flavour: mapLegacyGenreToFlavour(String(legacy.genre ?? "")),
        durationSec: 0,
        audioUrl: "",
        audioKey: "legacy-migration-placeholder",
        coverUrl: null,
        fileSize: 0,
        mimeType: "audio/mpeg",
      },
    });
    migrated += 1;
  }

  console.log(
    `Mongo migration complete: ${migrated} song(s) created, ${skipped} skipped, ${albumsCreated} album(s) created (${legacySongs.length} legacy document(s) inspected). MongoDB data was NOT modified.`,
  );

  await prisma.$disconnect();
  await mongoose.disconnect();
}

const isDirectRun =
  process.argv[1]?.endsWith("migrate-mongo.ts") ||
  process.argv[1]?.endsWith("migrate-mongo.js");

if (isDirectRun) {
  main().catch((error) => {
    console.error("Mongo migration failed:", error);
    process.exit(1);
  });
}
