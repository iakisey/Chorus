import "dotenv/config";
import { defineConfig } from "prisma/config";

const connectionString =
  process.env.DATABASE_URL ||
  (process.env.DB_HOST
    ? `postgresql://${process.env.DB_USERNAME}:${encodeURIComponent(process.env.DB_PASSWORD || "")}@${process.env.DB_HOST}:${process.env.DB_PORT || "5432"}/${process.env.DB_NAME || "chorus"}`
    : "");

export default defineConfig({
  schema: "./prisma/schema.prisma",
  datasource: {
    url: connectionString,
  },
});
