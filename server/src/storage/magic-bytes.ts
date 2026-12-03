export type DetectedAudioFormat = "mp3" | "m4a" | "wav" | "ogg";
export type DetectedImageFormat = "jpeg" | "png" | "webp";

export function detectAudioMagicBytes(header: Buffer): DetectedAudioFormat | null {
  if (header.length < 4) return null;

  // MP3 with ID3v2 tag ("ID3")
  if (header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33) {
    return "mp3";
  }

  // MP3 raw MPEG audio frame sync (11 set bits: 0xFF followed by 0xE0..0xFF)
  if (header[0] === 0xff && ((header[1] ?? 0) & 0xe0) === 0xe0) {
    return "mp3";
  }

  // WAV: "RIFF" .... "WAVE"
  if (
    header.length >= 12 &&
    header.toString("ascii", 0, 4) === "RIFF" &&
    header.toString("ascii", 8, 12) === "WAVE"
  ) {
    return "wav";
  }

  // OGG: "OggS"
  if (header.toString("ascii", 0, 4) === "OggS") {
    return "ogg";
  }

  // M4A / MP4 ISO Base Media File Format: bytes 4..8 === "ftyp"
  if (header.length >= 12 && header.toString("ascii", 4, 8) === "ftyp") {
    return "m4a";
  }

  return null;
}

export function detectImageMagicBytes(header: Buffer): DetectedImageFormat | null {
  if (header.length < 12) return null;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }

  return null;
}

export function canonicalAudioMimeType(format: DetectedAudioFormat): string {
  switch (format) {
    case "mp3":
      return "audio/mpeg";
    case "m4a":
      return "audio/mp4";
    case "wav":
      return "audio/wav";
    case "ogg":
      return "audio/ogg";
  }
}

export function canonicalImageMimeType(format: DetectedImageFormat): string {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
  }
}
