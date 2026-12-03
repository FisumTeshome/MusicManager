import { z } from "zod";
import { FLAVOURS } from "./types.js";

export const registerSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8).max(72),
  displayName: z.string().trim().min(2).max(80),
});

export const loginSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(1).max(72),
});

export const songCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().min(1).max(200),
  albumId: z.string().uuid().nullable().optional(),
  flavour: z.enum(FLAVOURS),
  durationSec: z.number().int().nonnegative().max(10800),
  audioUrl: z.string().url(),
  audioKey: z.string().min(1).max(500),
  coverUrl: z.string().url().nullable().optional(),
  fileSize: z.number().int().positive().max(25 * 1024 * 1024),
  mimeType: z.enum(["audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/ogg"]),
});

export const songUpdateSchema = songCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field is required" },
);

export const songQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  flavour: z.enum(FLAVOURS).optional(),
  albumId: z.string().uuid().optional(),
  sort: z.enum(["createdAt", "title", "artist", "playCount"]).default("createdAt"),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SongCreateInput = z.infer<typeof songCreateSchema>;
export type SongUpdateInput = z.infer<typeof songUpdateSchema>;
export type SongQuery = z.infer<typeof songQuerySchema>;
