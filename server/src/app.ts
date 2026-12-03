import express, { type Express, type RequestHandler } from "express";
import swaggerUi from "swagger-ui-express";
import type { AppConfig } from "./config/env.js";
import type { DatabaseContext } from "./database/provider.js";
import { buildOpenApiSpec } from "./docs/openapi.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { requestLogger } from "./lib/logger.js";
import { applySecurityMiddleware } from "./middleware/security.js";
import { createLegacyRouter } from "./routes/legacy.routes.js";
import { createAlbumsRouter } from "./routes/v1/albums.routes.js";
import { createAuthRouter } from "./routes/v1/auth.routes.js";
import { createFavoritesRouter } from "./routes/v1/favorites.routes.js";
import { createPlaylistsRouter } from "./routes/v1/playlists.routes.js";
import { createSongsRouter } from "./routes/v1/songs.routes.js";
import { createUploadsRouter } from "./routes/v1/uploads.routes.js";
import {
  createHistoryRouter,
  createPlayerStateRouter,
  createStatsRouter,
} from "./routes/v1/user-activity.routes.js";
import { createAuthService } from "./services/auth.service.js";
import type { StorageAdapter } from "./storage/storage.interface.js";

export interface AppDependencies {
  config: AppConfig;
  db: DatabaseContext;
  storage: StorageAdapter;
}

export function createApp({ config, db, storage }: AppDependencies): Express {
  const app = express();
  const startedAt = Date.now();
  const authService = createAuthService(db.repositories, config);

  applySecurityMiddleware(app, config);
  app.use(requestLogger(config.nodeEnv !== "test"));

  // Note: uploads/direct uses express.raw() on its route, so JSON body parser handles regular JSON routes
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  // Health endpoint for Render cold-start monitoring & container probes
  app.get("/health", async (_req, res) => {
    try {
      const ok = await db.ping();
      res.status(ok ? 200 : 503).json({
        status: ok ? "ok" : "degraded",
        db: db.provider,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        db: db.provider,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        timestamp: new Date().toISOString(),
      });
    }
  });

  // OpenAPI / Swagger documentation
  const openApiSpec = buildOpenApiSpec(config.publicApiUrl);
  app.get("/api/docs.json", (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use(
    "/api/docs",
    ...(swaggerUi.serve as unknown as RequestHandler[]),
    swaggerUi.setup(openApiSpec) as unknown as RequestHandler,
  );

  // Versioned API v1
  const v1 = express.Router();
  v1.use("/auth", createAuthRouter(db.repositories, authService, config));
  v1.use("/uploads", createUploadsRouter(storage, authService));
  v1.use("/songs", createSongsRouter(db.repositories, storage, authService));
  v1.use("/albums", createAlbumsRouter(db.repositories, authService));
  v1.use("/playlists", createPlaylistsRouter(db.repositories, authService));
  v1.use("/favorites", createFavoritesRouter(db.repositories, authService));
  v1.use("/history", createHistoryRouter(db.repositories, authService));
  v1.use("/stats", createStatsRouter(db.repositories, authService));
  v1.use("/player-state", createPlayerStateRouter(db.repositories, authService));
  app.use("/api/v1", v1);

  // Deprecated legacy compatibility routes (/api/songs, /api/songs/stats, /api/songs/:id, /api/create, etc.)
  app.use("/api", createLegacyRouter(db.repositories));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
