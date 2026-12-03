import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createPostgresRepositories } from "./database/postgres-adapter.js";
import { synthesizeMelodyWav } from "./database/seed-audio.js";
import { LocalDiskStorageAdapter } from "./storage/local-disk.adapter.js";

const pgUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("MusicManager API v1 & legacy integration", () => {
  if (!pgUrl) {
    return;
  }

  const prisma = new PrismaClient({ datasources: { db: { url: pgUrl } } });
  let uploadDir = "";
  let app: ReturnType<typeof createApp>;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "mm-api-test-"));
    const config = {
      ...loadConfig(),
      nodeEnv: "test" as const,
      publicApiUrl: "http://localhost:5000",
      uploadDir,
    };
    const repositories = createPostgresRepositories(prisma);
    const storage = new LocalDiskStorageAdapter({
      baseDir: uploadDir,
      publicApiUrl: config.publicApiUrl,
      signingSecret: config.uploadSigningSecret,
    });
    app = createApp({
      config,
      db: {
        provider: "postgres",
        repositories,
        async ping() {
          await prisma.$queryRaw`SELECT 1`;
          return true;
        },
        async close() {
          await prisma.$disconnect();
        },
      },
      storage,
    });
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await prisma.$disconnect();
    if (uploadDir) {
      await fs.rm(uploadDir, { recursive: true, force: true });
    }
  });

  it("exposes /health and OpenAPI /api/docs.json", async () => {
    const health = await request(app).get("/health").expect(200);
    expect(health.body.status).toBe("ok");
    expect(health.body.db).toBe("postgres");

    const docs = await request(app).get("/api/docs.json").expect(200);
    expect(docs.body.openapi).toBe("3.0.3");
    expect(docs.body.paths["/api/v1/songs"]).toBeTruthy();
  });

  it("handles auth register, login, refresh token rotation, reuse detection, and profile updates", async () => {
    const email = `auth-${randomUUID()}@example.com`;
    createdEmails.push(email);

    const reg = await request(app)
      .post("/api/v1/auth/register")
      .set("X-Client-Type", "mobile")
      .send({ email, password: "Password123!", displayName: "Fitsum Test" })
      .expect(201);

    expect(reg.body.user.email).toBe(email);
    expect(reg.body.accessToken).toBeTruthy();
    expect(reg.body.refreshToken).toBeTruthy();

    // Duplicate email rejected
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "Password123!", displayName: "Dup" })
      .expect(409);

    // Profile GET + PATCH
    await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .expect(200);

    const patched = await request(app)
      .patch("/api/v1/auth/me")
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .send({ displayName: "Updated Fitsum" })
      .expect(200);
    expect(patched.body.user.displayName).toBe("Updated Fitsum");

    // Refresh rotates token
    const refreshed = await request(app)
      .post("/api/v1/auth/refresh")
      .set("X-Client-Type", "mobile")
      .send({ refreshToken: reg.body.refreshToken })
      .expect(200);
    expect(refreshed.body.refreshToken).not.toBe(reg.body.refreshToken);

    // Reusing old refresh token triggers reuse detection & revokes family
    await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: reg.body.refreshToken })
      .expect(401);
    await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(401);

    // Login works cleanly
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "Password123!" })
      .expect(200);
    expect(login.body.accessToken).toBeTruthy();
    expect(login.headers["set-cookie"]).toBeDefined();
  });

  it("supports presigned upload, magic-byte validation, metadata extraction, HTTP Range 206 streaming, full CRUD, ownership, stats, and storage deletion", async () => {
    const emailA = `owner-${randomUUID()}@example.com`;
    const emailB = `other-${randomUUID()}@example.com`;
    createdEmails.push(emailA, emailB);

    const userA = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: emailA, password: "Password123!", displayName: "Owner A" })
      .expect(201);
    const tokenA = userA.body.accessToken as string;

    const userB = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: emailB, password: "Password123!", displayName: "User B" })
      .expect(201);
    const tokenB = userB.body.accessToken as string;

    // 1. Presign upload for audio WAV
    const wavBytes = synthesizeMelodyWav([261.63, 329.63, 392.0], 2);
    const presign = await request(app)
      .post("/api/v1/uploads/presign")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        kind: "audio",
        fileName: "test-melody.wav",
        mimeType: "audio/wav",
        fileSize: wavBytes.length,
      })
      .expect(200);

    const uploadPath = new URL(presign.body.uploadUrl).pathname;

    // 2. Spoofed non-audio payload must be rejected by magic-byte check
    await request(app)
      .put(uploadPath)
      .set("Content-Type", "audio/wav")
      .send(Buffer.from("THIS IS NOT A REAL WAV FILE"))
      .expect(400);

    // 3. Valid WAV uploads cleanly
    await request(app)
      .put(uploadPath)
      .set("Content-Type", "audio/wav")
      .send(wavBytes)
      .expect(200);

    // 4. Extract metadata from uploaded file
    const meta = await request(app)
      .post("/api/v1/uploads/extract-metadata")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ audioKey: presign.body.key, mimeType: "audio/wav" })
      .expect(200);
    expect(meta.body.durationSec).toBeGreaterThanOrEqual(1);
    expect(meta.body.mimeType).toBe("audio/wav");

    // 5. Stream with HTTP Range header -> 206 Partial Content
    const streamPath = new URL(presign.body.publicUrl).pathname;
    const rangeRes = await request(app)
      .get(streamPath)
      .set("Range", "bytes=0-1023")
      .expect(206);
    expect(rangeRes.headers["accept-ranges"]).toBe("bytes");
    expect(rangeRes.headers["content-range"]).toMatch(/^bytes 0-1023\//);

    // 6. Register song with inline album creation and required flavour
    const songRes = await request(app)
      .post("/api/v1/songs")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        title: "Addis Horizon",
        artist: "Portfolio Artist",
        newAlbumTitle: "Debut LP",
        flavour: "cultural",
        durationSec: meta.body.durationSec,
        audioUrl: presign.body.publicUrl,
        audioKey: presign.body.key,
        fileSize: wavBytes.length,
        mimeType: "audio/wav",
      })
      .expect(201);

    const songId = songRes.body.id as string;
    const albumId = songRes.body.albumId as string;
    expect(albumId).toBeTruthy();

    // 7. Duplicate detection check + 409 guard
    const dupCheck = await request(app)
      .get("/api/v1/songs/duplicate-check?title=addis+horizon&artist=portfolio+artist")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);
    expect(dupCheck.body.duplicate).toBe(true);

    await request(app)
      .post("/api/v1/songs")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        title: "Addis Horizon",
        artist: "Portfolio Artist",
        flavour: "cultural",
        durationSec: 2,
        audioUrl: presign.body.publicUrl,
        audioKey: presign.body.key,
        fileSize: wavBytes.length,
        mimeType: "audio/wav",
      })
      .expect(409);

    // 8. Ownership: User B cannot read, edit, or delete User A's song
    await request(app)
      .get(`/api/v1/songs/${songId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(404);
    await request(app)
      .patch(`/api/v1/songs/${songId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ title: "Stolen" })
      .expect(404);
    await request(app)
      .delete(`/api/v1/songs/${songId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(404);

    // 9. Play count, history, favorites, playlist (public read-only), stats, player-state
    await request(app)
      .post(`/api/v1/songs/${songId}/play`)
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    await request(app)
      .post(`/api/v1/favorites/${songId}/toggle`)
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    const pl = await request(app)
      .post("/api/v1/playlists")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Shared Mix", isPublic: true })
      .expect(201);
    await request(app)
      .post(`/api/v1/playlists/${pl.body.id}/songs`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ songId })
      .expect(200);

    // Public read-only playlist works WITHOUT Authorization header
    const pubPl = await request(app).get(`/api/v1/playlists/public/${pl.body.id}`).expect(200);
    expect(pubPl.body.songs).toHaveLength(1);
    expect(pubPl.body.songs[0].id).toBe(songId);

    // Stats & Player-state
    const stats = await request(app)
      .get("/api/v1/stats")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);
    expect(stats.body.totalSongs).toBe(1);
    expect(stats.body.totalPlays).toBe(1);

    await request(app)
      .put("/api/v1/player-state")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        contextType: "album",
        contextId: albumId,
        queueIds: [songId],
        currentIndex: 0,
        position: 1.5,
        shuffle: false,
        repeat: "all",
        volume: 0.75,
      })
      .expect(200);

    const restored = await request(app)
      .get("/api/v1/player-state")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);
    expect(restored.body.state.queue).toHaveLength(1);
    expect(restored.body.state.position).toBe(1.5);

    // 10. Deleting song also removes file from disk storage
    await request(app)
      .delete(`/api/v1/songs/${songId}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    await request(app).get(streamPath).expect(404);
  });

  it("keeps deprecated legacy /api routes working with /songs/stats before /songs/:id", async () => {
    const statsRes = await request(app).get("/api/songs/stats").expect(200);
    expect(statsRes.headers.deprecation).toBe("true");
    expect(typeof statsRes.body.totalSongs).toBe("number");

    const songsRes = await request(app).get("/api/songs").expect(200);
    expect(Array.isArray(songsRes.body)).toBe(true);
    if (songsRes.body.length > 0) {
      const firstId = songsRes.body[0].id as string;
      const single = await request(app).get(`/api/songs/${firstId}`).expect(200);
      expect(single.body.id).toBe(firstId);
    }
  });
});
