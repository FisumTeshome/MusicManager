import path from "node:path";

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  dbProvider: "postgres" | "mongo";
  databaseUrl: string;
  mongoUri: string;
  publicApiUrl: string;
  corsOrigins: string[];
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  refreshTokenTtlDays: number;
  storageProvider: "local" | "s3";
  uploadDir: string;
  uploadSigningSecret: string;
  s3: {
    endpoint: string | undefined;
    region: string;
    bucket: string;
    accessKeyId: string | undefined;
    secretAccessKey: string | undefined;
    publicBaseUrl: string | undefined;
    forcePathStyle: boolean;
  };
}

export function loadConfig(): AppConfig {
  const nodeEnv =
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development";

  const port = Number(process.env.PORT ?? "5000") || 5000;
  const dbProvider = process.env.DB_PROVIDER?.toLowerCase() === "mongo" ? "mongo" : "postgres";

  const rawCors = (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
    .trim()
    .replace(/^["']+|["']+$/g, "");
  const corsOrigins = rawCors
    .split(",")
    .map((origin) => origin.trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, ""))
    .filter(Boolean);

  const jwtAccessSecret =
    process.env.JWT_ACCESS_SECRET ?? "dev-only-access-secret-change-in-production-32chars";
  const jwtRefreshSecret =
    process.env.JWT_REFRESH_SECRET ?? "dev-only-refresh-secret-change-in-production-32chars";

  if (nodeEnv === "production") {
    if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 24) {
      throw new Error("JWT_ACCESS_SECRET (min 24 chars) is required in production");
    }
    if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 24) {
      throw new Error("JWT_REFRESH_SECRET (min 24 chars) is required in production");
    }
  }

  return {
    nodeEnv,
    port,
    dbProvider,
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgresql://music_manager:music_manager@localhost:5432/music_manager",
    mongoUri: process.env.MONGO_URI ?? "mongodb://localhost:27017/music",
    publicApiUrl: (process.env.PUBLIC_API_URL ?? `http://localhost:${port}`).replace(/\/$/, ""),
    corsOrigins,
    jwtAccessSecret,
    jwtRefreshSecret,
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? "30") || 30,
    storageProvider: process.env.STORAGE_PROVIDER?.toLowerCase() === "s3" ? "s3" : "local",
    uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "uploads"),
    uploadSigningSecret: process.env.UPLOAD_SIGNING_SECRET ?? jwtAccessSecret,
    s3: {
      endpoint: process.env.S3_ENDPOINT || undefined,
      region: process.env.S3_REGION ?? "auto",
      bucket: process.env.S3_BUCKET ?? "",
      accessKeyId: process.env.S3_ACCESS_KEY_ID || undefined,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || undefined,
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL?.replace(/\/$/, "") || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    },
  };
}
