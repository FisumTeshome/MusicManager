import { z } from "zod";
import { FLAVOURS } from "./types.js";

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
] as const;

export const ALLOWED_COVER_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_AUDIO_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_COVER_FILE_BYTES = 5 * 1024 * 1024;

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters"),
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Display name must be at most 80 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required").max(72),
});

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80).optional(),
    avatarUrl: z.string().url().nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "At least one profile field is required",
  });

export const songCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  artist: z.string().trim().min(1, "Artist is required").max(200),
  albumId: z.string().uuid().nullable().optional(),
  newAlbumTitle: z.string().trim().min(1).max(200).optional(),
  flavour: z.enum(FLAVOURS, {
    errorMap: () => ({ message: "Please select a flavour" }),
  }),
  durationSec: z.number().int().nonnegative().max(10800),
  audioUrl: z.string().min(1).max(2000),
  audioKey: z.string().min(1).max(500),
  coverUrl: z.string().max(2000).nullable().optional(),
  coverKey: z.string().max(500).nullable().optional(),
  fileSize: z.number().int().positive().max(MAX_AUDIO_FILE_BYTES),
  mimeType: z.enum(ALLOWED_AUDIO_MIME_TYPES),
  allowDuplicate: z.boolean().optional(),
});

export const songUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    artist: z.string().trim().min(1).max(200).optional(),
    albumId: z.string().uuid().nullable().optional(),
    flavour: z.enum(FLAVOURS).optional(),
    coverUrl: z.string().max(2000).nullable().optional(),
    coverKey: z.string().max(500).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export const songQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  flavour: z.enum(FLAVOURS).optional(),
  albumId: z.string().uuid().optional(),
  sort: z.enum(["createdAt", "title", "artist", "playCount"]).default("createdAt"),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const duplicateCheckQuerySchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().min(1).max(200),
  excludeId: z.string().uuid().optional(),
});

export const albumCreateSchema = z.object({
  title: z.string().trim().min(1, "Album title is required").max(200),
  coverUrl: z.string().max(2000).nullable().optional(),
  coverKey: z.string().max(500).nullable().optional(),
});

export const albumUpdateSchema = albumCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export const playlistCreateSchema = z.object({
  name: z.string().trim().min(1, "Playlist name is required").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  coverUrl: z.string().max(2000).nullable().optional(),
  coverKey: z.string().max(500).nullable().optional(),
  isPublic: z.boolean().default(false),
});

export const playlistUpdateSchema = playlistCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export const addSongToCollectionSchema = z.object({
  songId: z.string().uuid(),
  position: z.number().int().nonnegative().optional(),
});

export const reorderSongsSchema = z.object({
  songIds: z.array(z.string().uuid()).min(1),
});

export const presignUploadSchema = z
  .object({
    kind: z.enum(["audio", "cover"]).default("audio"),
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1).max(100),
    fileSize: z.number().int().positive(),
  })
  .superRefine((val, ctx) => {
    if (val.kind === "audio") {
      if (!(ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(val.mimeType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mimeType"],
          message: "Unsupported audio format. Allowed: MP3, M4A, WAV, OGG",
        });
      }
      if (val.fileSize > MAX_AUDIO_FILE_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fileSize"],
          message: "Audio file must be 25 MB or smaller",
        });
      }
    } else {
      if (!(ALLOWED_COVER_MIME_TYPES as readonly string[]).includes(val.mimeType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mimeType"],
          message: "Unsupported cover format. Allowed: JPEG, PNG, WebP",
        });
      }
      if (val.fileSize > MAX_COVER_FILE_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fileSize"],
          message: "Cover image must be 5 MB or smaller",
        });
      }
    }
  });

export const extractMetadataSchema = z.object({
  audioKey: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(100).optional(),
});

export const playerStateUpdateSchema = z.object({
  contextType: z.enum(["album", "playlist", "library", "favorites", "search"]),
  contextId: z.string().nullable(),
  queueIds: z.array(z.string().uuid()).max(500),
  currentIndex: z.number().int().min(-1),
  position: z.number().min(0),
  shuffle: z.boolean(),
  repeat: z.enum(["off", "all", "one"]),
  volume: z.number().min(0).max(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type SongCreateInput = z.infer<typeof songCreateSchema>;
export type SongUpdateInput = z.infer<typeof songUpdateSchema>;
export type SongQuery = z.infer<typeof songQuerySchema>;
export type AlbumCreateInput = z.infer<typeof albumCreateSchema>;
export type AlbumUpdateInput = z.infer<typeof albumUpdateSchema>;
export type PlaylistCreateInput = z.infer<typeof playlistCreateSchema>;
export type PlaylistUpdateInput = z.infer<typeof playlistUpdateSchema>;
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
export type PlayerStateUpdateInput = z.infer<typeof playerStateUpdateSchema>;
