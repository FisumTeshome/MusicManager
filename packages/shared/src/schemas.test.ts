import { describe, expect, it } from "vitest";
import {
  albumCreateSchema,
  loginSchema,
  playlistCreateSchema,
  presignUploadSchema,
  registerSchema,
  songCreateSchema,
  songQuerySchema,
} from "./schemas.js";

describe("shared Zod validators", () => {
  it("validates registration and normalizes email", () => {
    const parsed = registerSchema.parse({
      email: "  TEST@Example.COM ",
      password: "Password123!",
      displayName: "Fitsum",
    });
    expect(parsed.email).toBe("test@example.com");
    expect(() =>
      registerSchema.parse({ email: "bad", password: "short", displayName: "A" }),
    ).toThrow();
  });

  it("validates login schema", () => {
    expect(loginSchema.parse({ email: "user@test.com", password: "x" }).email).toBe(
      "user@test.com",
    );
  });

  it("requires valid flavour and enforces size/mime limits on song creation", () => {
    const valid = songCreateSchema.parse({
      title: "Highland Krar",
      artist: "Tizita",
      flavour: "cultural",
      durationSec: 180,
      audioUrl: "http://localhost:5000/api/v1/uploads/stream/a.mp3",
      audioKey: "u/a.mp3",
      fileSize: 1024 * 1024,
      mimeType: "audio/mpeg",
    });
    expect(valid.flavour).toBe("cultural");

    expect(() =>
      songCreateSchema.parse({
        title: "Missing Flavour",
        artist: "Tizita",
        durationSec: 180,
        audioUrl: "http://localhost:5000/a.mp3",
        audioKey: "a.mp3",
        fileSize: 1024,
        mimeType: "audio/mpeg",
      }),
    ).toThrow();
  });

  it("enforces audio and cover limits on presign upload schema", () => {
    expect(
      presignUploadSchema.safeParse({
        kind: "audio",
        fileName: "song.mp3",
        mimeType: "audio/mpeg",
        fileSize: 10 * 1024 * 1024,
      }).success,
    ).toBe(true);

    expect(
      presignUploadSchema.safeParse({
        kind: "audio",
        fileName: "huge.mp3",
        mimeType: "audio/mpeg",
        fileSize: 30 * 1024 * 1024,
      }).success,
    ).toBe(false);

    expect(
      presignUploadSchema.safeParse({
        kind: "audio",
        fileName: "bad.exe",
        mimeType: "application/octet-stream",
        fileSize: 1024,
      }).success,
    ).toBe(false);

    expect(
      presignUploadSchema.safeParse({
        kind: "cover",
        fileName: "art.png",
        mimeType: "image/png",
        fileSize: 1024 * 500,
      }).success,
    ).toBe(true);
  });

  it("validates query, album, and playlist schemas", () => {
    const q = songQuerySchema.parse({ page: "2", limit: "15", flavour: "oldies" });
    expect(q.page).toBe(2);
    expect(q.limit).toBe(15);
    expect(q.sort).toBe("createdAt");

    expect(albumCreateSchema.parse({ title: "My Album" }).title).toBe("My Album");
    expect(playlistCreateSchema.parse({ name: "My Mix" }).isPublic).toBe(false);
  });
});
