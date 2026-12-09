import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Prisma Client generation does not need a live database. Migrations require
  // the DATABASE_URL supplied by the active .env file.
  datasource: { url: process.env.DATABASE_URL },
});
