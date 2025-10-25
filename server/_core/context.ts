import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User;
};

/**
 * Create context for tRPC
 * No authentication - returns a default admin user
 * WARNING: This is for demo purposes only. Implement proper auth in production.
 */
export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  // Default admin user for standalone version
  const defaultUser: User = {
    id: 1,
    openId: "standalone-admin",
    email: "admin@robocall.com",
    name: "Admin",
    loginMethod: "standalone",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    req: opts.req,
    res: opts.res,
    user: defaultUser,
  };
}

