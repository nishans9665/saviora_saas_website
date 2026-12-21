import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const existingPrisma = globalForPrisma.prisma;
const isClientUpToDate = Boolean(
  existingPrisma &&
    (existingPrisma as unknown as Record<string, unknown>).urlRedirect &&
    (existingPrisma as unknown as Record<string, unknown>).helpCategory
);

export const prisma =
  (isClientUpToDate ? existingPrisma : undefined) ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
