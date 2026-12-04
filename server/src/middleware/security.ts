import cookieParser from "cookie-parser";
import cors from "cors";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Express, RequestHandler } from "express";
import type { AppConfig } from "../config/env.js";

function isAllowedOrigin(origin: string, allowlist: string[]): boolean {
  const normalized = origin.replace(/\/+$/, "");
  for (const entry of allowlist) {
    if (entry === normalized) {
      return true;
    }
    if (entry.includes("*")) {
      const escaped = entry
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[a-zA-Z0-9-]+");
      if (new RegExp(`^${escaped}$`).test(normalized)) {
        return true;
      }
    }
  }
  return false;
}

export function applySecurityMiddleware(app: Express, config: AppConfig): void {
  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
    }),
  );

  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        // Allow non-browser clients (mobile native fetch, curl, server-to-server)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (isAllowedOrigin(origin, config.corsOrigins)) {
          callback(null, true);
          return;
        }
        if (
          config.nodeEnv !== "production" &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length", "Deprecation", "Sunset"],
    }),
  );

  app.use(cookieParser() as unknown as RequestHandler);
}

export function createAuthRateLimiter(config: AppConfig): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.nodeEnv === "test" ? 1000 : 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      status: 429,
      code: "RATE_LIMITED",
      message: "Too many authentication attempts. Please try again shortly.",
    },
  }) as unknown as RequestHandler;
}
