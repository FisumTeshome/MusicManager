import { closeMongo, connectMongo, createMongoRepositories } from "./mongo-adapter.js";
import { closePostgres, getPostgresRepositories, getPrismaClient } from "./postgres-adapter.js";
import type { Repositories } from "./repositories.js";

export type DatabaseProviderName = "postgres" | "mongo";

export interface DatabaseContext {
  provider: DatabaseProviderName;
  repositories: Repositories;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export function getDatabaseProvider(): DatabaseProviderName {
  const provider = process.env.DB_PROVIDER?.toLowerCase();
  if (provider === "mongo") return "mongo";
  return "postgres";
}

export async function createDatabaseContext(
  providerOverride?: DatabaseProviderName,
): Promise<DatabaseContext> {
  const provider = providerOverride ?? getDatabaseProvider();

  if (provider === "mongo") {
    const mongoUri = process.env.MONGO_URI ?? "mongodb://localhost:27017/music";
    await connectMongo(mongoUri);
    const repositories = createMongoRepositories();
    return {
      provider: "mongo",
      repositories,
      async ping() {
        const mongoose = await import("mongoose");
        return mongoose.default.connection.readyState === 1;
      },
      async close() {
        await closeMongo();
      },
    };
  }

  const prisma = getPrismaClient();
  await prisma.$connect();
  const repositories = getPostgresRepositories();
  return {
    provider: "postgres",
    repositories,
    async ping() {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    },
    async close() {
      await closePostgres();
    },
  };
}
