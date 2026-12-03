import { describe, expect, it } from "vitest";
import {
  canonicalAudioMimeType,
  canonicalImageMimeType,
  detectAudioMagicBytes,
  detectImageMagicBytes,
} from "./magic-bytes.js";

describe("magic-bytes validation", () => {
  it("detects valid MP3, WAV, OGG, and M4A audio headers", () => {
    const id3Mp3 = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    expect(detectAudioMagicBytes(id3Mp3)).toBe("mp3");
    expect(canonicalAudioMimeType("mp3")).toBe("audio/mpeg");

    const frameSyncMp3 = Buffer.from([0xff, 0xfb, 0x90, 0x64, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    expect(detectAudioMagicBytes(frameSyncMp3)).toBe("mp3");

    const wav = Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ", "binary");
    expect(detectAudioMagicBytes(wav)).toBe("wav");
    expect(canonicalAudioMimeType("wav")).toBe("audio/wav");

    const ogg = Buffer.from("OggS\x00\x02\x00\x00\x00\x00\x00\x00", "binary");
    expect(detectAudioMagicBytes(ogg)).toBe("ogg");
    expect(canonicalAudioMimeType("ogg")).toBe("audio/ogg");

    const m4a = Buffer.from("\x00\x00\x00\x20ftypM4A \x00\x00\x00\x00", "binary");
    expect(detectAudioMagicBytes(m4a)).toBe("m4a");
    expect(canonicalAudioMimeType("m4a")).toBe("audio/mp4");
  });

  it("rejects spoofed non-audio files", () => {
    expect(detectAudioMagicBytes(Buffer.from("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(detectAudioMagicBytes(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00, 0, 0, 0, 0]))).toBeNull();
    expect(detectAudioMagicBytes(Buffer.from("hi"))).toBeNull();
  });

  it("detects valid JPEG, PNG, and WebP cover images and rejects invalid data", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageMagicBytes(jpeg)).toBe("jpeg");
    expect(canonicalImageMimeType("jpeg")).toBe("image/jpeg");

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageMagicBytes(png)).toBe("png");
    expect(canonicalImageMimeType("png")).toBe("image/png");

    const webp = Buffer.from("RIFF\x10\x00\x00\x00WEBPVP8 ", "binary");
    expect(detectImageMagicBytes(webp)).toBe("webp");
    expect(canonicalImageMimeType("webp")).toBe("image/webp");

    expect(detectImageMagicBytes(Buffer.from("not-an-image-at-all"))).toBeNull();
  });
});
