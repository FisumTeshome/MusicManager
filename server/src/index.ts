import "dotenv/config";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createDatabaseContext } from "./database/provider.js";
import { createStorageAdapter } from "./storage/factory.js";

async function bootstrap() {
  const config = loadConfig();
  const db = await createDatabaseContext(config.dbProvider);
  const storage = createStorageAdapter(config);
  const app = createApp({ config, db, storage });

  const server = app.listen(config.port, () => {
    console.log(
      JSON.stringify({
        level: "info",
        message: "MusicManager API listening",
        port: config.port,
        dbProvider: db.provider,
        storageProvider: storage.provider,
        docsUrl: `${config.publicApiUrl}/api/docs`,
      }),
    );
  });

  const shutdown = async (signal: string) => {
    console.log(JSON.stringify({ level: "info", message: `Shutting down (${signal})` }));
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  console.error("Failed to start MusicManager API:", err);
  process.exit(1);
});
