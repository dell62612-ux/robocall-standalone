import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  campaigns, Campaign, InsertCampaign,
  leads, Lead, InsertLead,
  calls, Call, InsertCall,
  payments, Payment, InsertPayment
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============= USER OPERATIONS =============

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// Balance removed - using Stripe payments instead

// ============= CAMPAIGN OPERATIONS =============

export async function createCampaign(campaign: InsertCampaign): Promise<Campaign> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(campaigns).values(campaign);
  const insertedId = Number(result[0].insertId);
  
  const created = await db.select().from(campaigns).where(eq(campaigns.id, insertedId)).limit(1);
  return created[0];
}

export async function getCampaignById(campaignId: number): Promise<Campaign | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCampaignsByUserId(userId: number): Promise<Campaign[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(campaigns).where(eq(campaigns.userId, userId)).orderBy(desc(campaigns.createdAt));
}

export async function updateCampaign(campaignId: number, updates: Partial<Campaign>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(campaigns).set(updates).where(eq(campaigns.id, campaignId));
}

export async function deleteCampaign(campaignId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Delete associated leads and calls first
  await db.delete(calls).where(eq(calls.campaignId, campaignId));
  await db.delete(leads).where(eq(leads.campaignId, campaignId));
  await db.delete(campaigns).where(eq(campaigns.id, campaignId));
}

// ============= LEAD OPERATIONS =============

export async function createLead(lead: InsertLead): Promise<Lead> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(leads).values(lead);
  const insertedId = Number(result[0].insertId);
  
  const created = await db.select().from(leads).where(eq(leads.id, insertedId)).limit(1);
  return created[0];
}

export async function createLeadsBulk(leadsList: InsertLead[]): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (leadsList.length === 0) return;

  await db.insert(leads).values(leadsList);
}

export async function getLeadsByCampaignId(campaignId: number): Promise<Lead[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(leads).where(eq(leads.campaignId, campaignId)).orderBy(desc(leads.createdAt));
}

export async function getLeadById(leadId: number): Promise<Lead | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(leads).where(eq(leads.id, leadId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateLead(leadId: number, updates: Partial<Lead>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(leads).set(updates).where(eq(leads.id, leadId));
}

export async function deleteLeadsByCampaignId(campaignId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(leads).where(eq(leads.campaignId, campaignId));
}

export async function deleteLeadsByIds(leadIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (leadIds.length === 0) return;

  await db.delete(leads).where(inArray(leads.id, leadIds));
}

export async function getPendingLeadsByCampaignId(campaignId: number, limit: number = 100): Promise<Lead[]> {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(leads)
    .where(and(eq(leads.campaignId, campaignId), eq(leads.status, "pending")))
    .limit(limit);
}

// ============= CALL OPERATIONS =============

export async function createCall(call: InsertCall): Promise<Call> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(calls).values(call);
  const insertedId = Number(result[0].insertId);
  
  const created = await db.select().from(calls).where(eq(calls.id, insertedId)).limit(1);
  return created[0];
}

export async function getCallById(callId: number): Promise<Call | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(calls).where(eq(calls.id, callId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCallByInternalId(internalCallId: string): Promise<Call | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(calls).where(eq(calls.internalCallId, internalCallId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCallsByCampaignId(campaignId: number): Promise<Call[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(calls).where(eq(calls.campaignId, campaignId)).orderBy(desc(calls.createdAt));
}

export async function getCallsByUserId(userId: number, limit: number = 100): Promise<Call[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(calls).where(eq(calls.userId, userId)).orderBy(desc(calls.createdAt)).limit(limit);
}

export async function updateCall(callId: number, updates: Partial<Call>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(calls).set(updates).where(eq(calls.id, callId));
}

export async function updateCallByInternalId(internalCallId: string, updates: Partial<Call>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(calls).set(updates).where(eq(calls.internalCallId, internalCallId));
}

// ============= PAYMENT OPERATIONS =============

export async function createPayment(payment: InsertPayment): Promise<Payment> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(payments).values(payment);
  const insertedId = Number(result[0].insertId);
  
  const created = await db.select().from(payments).where(eq(payments.id, insertedId)).limit(1);
  return created[0];
}

export async function getPaymentsByUserId(userId: number, limit: number = 50): Promise<Payment[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(payments).where(eq(payments.userId, userId)).orderBy(desc(payments.createdAt)).limit(limit);
}

export async function getPaymentByStripeId(stripePaymentIntentId: string): Promise<Payment | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(payments).where(eq(payments.stripePaymentIntentId, stripePaymentIntentId)).limit(1);
  return result[0];
}

export async function updatePaymentStatus(paymentId: number, status: Payment['status']): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(payments).set({ status, updatedAt: new Date() }).where(eq(payments.id, paymentId));
}

// ============= STATISTICS =============

export async function getCampaignStats(campaignId: number) {
  const db = await getDb();
  if (!db) return null;

  const campaign = await getCampaignById(campaignId);
  if (!campaign) return null;

  const callsList = await getCallsByCampaignId(campaignId);
  const leadsList = await getLeadsByCampaignId(campaignId);

  const totalCalls = callsList.length;
  const completedCalls = callsList.filter(c => c.status === "ended").length;
  const successfulCalls = callsList.filter(c => c.callSuccessful === true).length;
  const failedCalls = callsList.filter(c => c.status === "error" || c.callSuccessful === false).length;
  
  const positiveSentiment = callsList.filter(c => c.userSentiment === "Positive").length;
  const negativeSentiment = callsList.filter(c => c.userSentiment === "Negative").length;
  const neutralSentiment = callsList.filter(c => c.userSentiment === "Neutral").length;

  const totalDuration = callsList.reduce((sum, c) => sum + (c.durationMs || 0), 0);
  const avgDuration = totalCalls > 0 ? totalDuration / totalCalls : 0;

  const totalCost = callsList.reduce((sum, c) => sum + (c.cost || 0), 0);

  return {
    campaign,
    totalLeads: leadsList.length,
    totalCalls,
    completedCalls,
    successfulCalls,
    failedCalls,
    pendingLeads: leadsList.filter(l => l.status === "pending").length,
    sentimentBreakdown: {
      positive: positiveSentiment,
      negative: negativeSentiment,
      neutral: neutralSentiment,
    },
    avgDurationMs: Math.round(avgDuration),
    totalCost,
  };
}

