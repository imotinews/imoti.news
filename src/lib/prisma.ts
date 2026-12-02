import { PrismaClient } from "@prisma/client";

// The evidence record (with a copy of the original text) and the old version of
// a rewritten article are for the admin only. Public pages pass whole article
// objects to client components, so these are left out of every query unless
// one asks for them explicitly.
const createClient = () => new PrismaClient({ omit: { article: { evidence: true, legacyContent: true } } });

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
