import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, decimal, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Campaigns table - manages robocall campaigns
 */
export const campaigns = mysqlTable("campaigns", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["draft", "active", "paused", "completed", "cancelled"]).default("draft").notNull(),
  // Agent configuration (encrypted/obfuscated)
  agentConfig: json("agentConfig").$type<{
    voiceId?: string;
    prompt?: string;
    language?: string;
    maxDuration?: number;
  }>(),
  // Internal reference (never exposed to frontend)
  internalAgentId: varchar("internalAgentId", { length: 255 }),
  fromNumber: varchar("fromNumber", { length: 20 }),
  totalLeads: int("totalLeads").default(0).notNull(),
  completedCalls: int("completedCalls").default(0).notNull(),
  successfulCalls: int("successfulCalls").default(0).notNull(),
  failedCalls: int("failedCalls").default(0).notNull(),
  totalCost: int("totalCost").default(0).notNull(), // Cost in cents
  scheduledAt: timestamp("scheduledAt"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = typeof campaigns.$inferInsert;

/**
 * Leads table - stores contact information for campaigns
 */
export const leads = mysqlTable("leads", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaignId").notNull(),
  userId: int("userId").notNull(),
  phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(),
  // Custom variables for personalization (stored as JSON)
  customVariables: json("customVariables").$type<Record<string, string>>(),
  status: mysqlEnum("status", ["pending", "calling", "completed", "failed", "skipped"]).default("pending").notNull(),
  callAttempts: int("callAttempts").default(0).notNull(),
  lastCallId: varchar("lastCallId", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Lead = typeof leads.$inferSelect;
export type InsertLead = typeof leads.$inferInsert;

/**
 * Calls table - stores call records and analysis
 */
export const calls = mysqlTable("calls", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaignId").notNull(),
  leadId: int("leadId").notNull(),
  userId: int("userId").notNull(),
  // Internal call reference (never exposed)
  internalCallId: varchar("internalCallId", { length: 255 }).notNull().unique(),
  fromNumber: varchar("fromNumber", { length: 20 }),
  toNumber: varchar("toNumber", { length: 20 }).notNull(),
  status: mysqlEnum("status", ["registered", "ongoing", "ended", "error"]).default("registered").notNull(),
  direction: mysqlEnum("direction", ["inbound", "outbound"]).default("outbound").notNull(),
  durationMs: int("durationMs").default(0),
  // Call analysis data
  transcript: text("transcript"),
  transcriptObject: json("transcriptObject"),
  callSummary: text("callSummary"),
  userSentiment: mysqlEnum("userSentiment", ["Positive", "Negative", "Neutral", "Unknown"]).default("Unknown"),
  callSuccessful: boolean("callSuccessful"),
  inVoicemail: boolean("inVoicemail"),
  // Recording URLs (stored internally)
  recordingUrl: text("recordingUrl"),
  // Metrics
  latencyMetrics: json("latencyMetrics"),
  cost: int("cost").default(0).notNull(), // Cost in cents
  disconnectionReason: varchar("disconnectionReason", { length: 100 }),
  startTimestamp: timestamp("startTimestamp"),
  endTimestamp: timestamp("endTimestamp"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Call = typeof calls.$inferSelect;
export type InsertCall = typeof calls.$inferInsert;

/**
 * Payments table - tracks Stripe payments
 */
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }).notNull().unique(),
  stripeCheckoutSessionId: varchar("stripeCheckoutSessionId", { length: 255 }),
  amount: int("amount").notNull(), // Amount in cents
  status: mysqlEnum("status", ["pending", "succeeded", "failed", "cancelled"]).default("pending").notNull(),
  description: text("description"),
  metadata: json("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

