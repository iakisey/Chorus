import { PrismaClient, Prisma } from "@prisma/client";
import * as dotenv from "dotenv";
import path from "path";
import logger from "./logger";

// Load .env from project root
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export type TransactionClient = Prisma.TransactionClient;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const dbLogger = logger.child({ module: "prisma" });

const basePrisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? [
            { emit: "event", level: "query" },
            { emit: "event", level: "warn" },
            { emit: "event", level: "error" },
          ]
        : [{ emit: "event", level: "error" }],
  });

// Auto-retry on stale/dropped connections.
const STALE_CONN_MAX_RETRIES = 3;
const poolLogger = logger.child({ module: "prisma-pool-retry" });

function isStaleConnectionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  // P1017: Server has closed the connection
  // P1001: Can't reach database server
  if ("code" in err && ((err as { code: string }).code === "P1017" || (err as { code: string }).code === "P1001")) return true;
  return false;
}

export const prisma = basePrisma.$extends({
  query: {
    async $allOperations({ args, query }) {
      let lastErr: unknown;
      for (let attempt = 0; attempt <= STALE_CONN_MAX_RETRIES; attempt++) {
        try {
          return await query(args);
        } catch (err: unknown) {
          if (isStaleConnectionError(err) && attempt < STALE_CONN_MAX_RETRIES) {
            poolLogger.warn("Stale connection encountered, retrying query (attempt %d/%d)", attempt + 1, STALE_CONN_MAX_RETRIES);
            lastErr = err;
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    },
  },
});

// Route Prisma logs through pino ($on may not exist in test mocks).
// $on lives on the base PrismaClient, not on the extended client.
if (!globalForPrisma.prisma && typeof basePrisma.$on === "function") {
  basePrisma.$on("query" as never, (e: { query: string; duration: number }) => {
    dbLogger.debug({ duration: e.duration }, e.query);
  });
  basePrisma.$on("warn" as never, (e: { message: string }) => {
    dbLogger.warn(e.message);
  });
  basePrisma.$on("error" as never, (e: { message: string }) => {
    dbLogger.error(e.message);
  });
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = basePrisma;
}
