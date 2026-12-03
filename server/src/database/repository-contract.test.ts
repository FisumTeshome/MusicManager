import { PrismaClient } from "@prisma/client";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe } from "vitest";
import { createMongoRepositories } from "./mongo-adapter.js";
import { createPostgresRepositories } from "./postgres-adapter.js";
import { runRepositoryContractSuite } from "./repository-contract.js";

const pgUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("Postgres adapter contract", () => {
  if (!pgUrl) {
    return;
  }
  const prisma = new PrismaClient({ datasources: { db: { url: pgUrl } } });

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  runRepositoryContractSuite("postgres", async () => {
    const repositories = createPostgresRepositories(prisma);
    const createdUserIds: string[] = [];
    const origCreate = repositories.users.create;
    repositories.users.create = async (input) => {
      const user = await origCreate(input);
      createdUserIds.push(user.id);
      return user;
    };
    return {
      repositories,
      async cleanup() {
        if (createdUserIds.length > 0) {
          await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
        }
      },
    };
  });
});

describe("Mongo adapter contract", () => {
  let mongod: MongoMemoryServer | null = null;
  let connected = false;

  beforeAll(async () => {
    if (process.env.TEST_MONGO_URI) {
      await mongoose.connect(process.env.TEST_MONGO_URI);
      connected = true;
    } else {
      mongod = await MongoMemoryServer.create();
      await mongoose.connect(mongod.getUri());
      connected = true;
    }
  }, 60_000);

  afterAll(async () => {
    if (connected) {
      await mongoose.disconnect();
    }
    if (mongod) {
      await mongod.stop();
    }
  });

  runRepositoryContractSuite("mongo", async () => {
    const repositories = createMongoRepositories();
    return {
      repositories,
      async cleanup() {
        const db = mongoose.connection.db;
        if (db) {
          const collections = await db.collections();
          await Promise.all(collections.map((c) => c.deleteMany({})));
        }
      },
    };
  });
});
