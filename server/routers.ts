// Standalone version - no system router or cookies needed
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  createCampaign,
  getCampaignById,
  getCampaignsByUserId,
  updateCampaign,
  deleteCampaign,
  createLead,
  createLeadsBulk,
  getLeadsByCampaignId,
  updateLead,
  deleteLeadsByIds,
  deleteLeadsByCampaignId,
  getCallsByCampaignId,
  getCallsByUserId,
  getCallById,
  getCampaignStats,
  getUserById,
  createCall,
  updateCallByInternalId,
  getPendingLeadsByCampaignId,
} from "./db";
import { getTelephonyClient } from "./retellClient";
import { TRPCError } from "@trpc/server";
import { ENV } from "./_core/env";

export const appRouter = router({
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
  }),

  // Campaign management
  campaigns: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await getCampaignsByUserId(ctx.user.id);
    }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }
        return campaign;
      }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string().min(1),
          description: z.string().optional(),
          agentConfig: z.any().optional(),
          fromNumber: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const campaign = await createCampaign({
          userId: ctx.user.id,
          name: input.name,
          description: input.description,
          agentConfig: input.agentConfig,
          fromNumber: input.fromNumber,
          status: "draft",
        });
        return campaign;
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().optional(),
          description: z.string().optional(),
          agentConfig: z.any().optional(),
          fromNumber: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        const { id, ...updates } = input;
        await updateCampaign(id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        await deleteCampaign(input.id);
        return { success: true };
      }),

    start: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        if (campaign.status === "active") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Campaign is already active" });
        }

        await updateCampaign(input.id, {
          status: "active",
          startedAt: new Date(),
        });

        // Start processing calls in background (simplified for now)
        // In production, this would trigger a job queue
        processCampaignCalls(input.id, ctx.user.id).catch(console.error);

        return { success: true };
      }),

    pause: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        await updateCampaign(input.id, { status: "paused" });
        return { success: true };
      }),

    resume: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        await updateCampaign(input.id, { status: "active" });
        
        // Resume processing
        processCampaignCalls(input.id, ctx.user.id).catch(console.error);

        return { success: true };
      }),

    complete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        await updateCampaign(input.id, {
          status: "completed",
          completedAt: new Date(),
        });
        return { success: true };
      }),

    stats: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        return await getCampaignStats(input.id);
      }),
  }),

  // Lead management
  leads: router({
    list: protectedProcedure
      .input(z.object({ campaignId: z.number() }))
      .query(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.campaignId);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        return await getLeadsByCampaignId(input.campaignId);
      }),

    create: protectedProcedure
      .input(
        z.object({
          campaignId: z.number(),
          phoneNumber: z.string(),
          customVariables: z.record(z.string(), z.string()).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.campaignId);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        const lead = await createLead({
          campaignId: input.campaignId,
          userId: ctx.user.id,
          phoneNumber: input.phoneNumber,
          customVariables: input.customVariables as any,
          status: "pending",
        });

        // Update campaign total leads count
        await updateCampaign(input.campaignId, {
          totalLeads: campaign.totalLeads + 1,
        });

        return lead;
      }),

    bulkUpload: protectedProcedure
      .input(
        z.object({
          campaignId: z.number(),
          leads: z.array(
            z.object({
              phoneNumber: z.string(),
              customVariables: z.record(z.string(), z.string()).optional(),
            })
          ),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.campaignId);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        const leadsToInsert = input.leads.map(lead => ({
          campaignId: input.campaignId,
          userId: ctx.user.id,
          phoneNumber: lead.phoneNumber,
          customVariables: lead.customVariables as any,
          status: "pending" as const,
        }));

        await createLeadsBulk(leadsToInsert);

        // Update campaign total leads count
        await updateCampaign(input.campaignId, {
          totalLeads: campaign.totalLeads + leadsToInsert.length,
        });

        return { count: leadsToInsert.length };
      }),

    delete: protectedProcedure
      .input(z.object({ ids: z.array(z.number()) }))
      .mutation(async ({ ctx, input }) => {
        await deleteLeadsByIds(input.ids);
        return { success: true };
      }),

    deleteAll: protectedProcedure
      .input(z.object({ campaignId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const campaign = await getCampaignById(input.campaignId);
        if (!campaign || campaign.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
        }

        await deleteLeadsByCampaignId(input.campaignId);
        await updateCampaign(input.campaignId, { totalLeads: 0 });
        return { success: true };
      }),
  }),

  // Call history and analytics
  calls: router({
    list: protectedProcedure
      .input(
        z.object({
          campaignId: z.number().optional(),
          limit: z.number().optional(),
        })
      )
      .query(async ({ ctx, input }) => {
        if (input.campaignId) {
          const campaign = await getCampaignById(input.campaignId);
          if (!campaign || campaign.userId !== ctx.user.id) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Campaign not found" });
          }
          return await getCallsByCampaignId(input.campaignId);
        }

        return await getCallsByUserId(ctx.user.id, input.limit || 100);
      }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const call = await getCallById(input.id);
        if (!call || call.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Call not found" });
        }

        // Return sanitized call data (no internal IDs)
        const { internalCallId, ...sanitizedCall } = call;
        return sanitizedCall;
      }),
  }),

  // Payments with Stripe
  payments: router({
    createCheckoutSession: protectedProcedure
      .input(z.object({ amount: z.number().positive() }))
      .mutation(async ({ ctx, input }) => {
        const { createCheckoutSession } = await import("./stripe");
        const origin = ctx.req.headers.origin || "http://localhost:3000";
        
        const session = await createCheckoutSession(
          input.amount,
          ctx.user.id,
          `${origin}/balance?success=true`,
          `${origin}/balance?cancelled=true`
        );

        return { sessionId: session.id, url: session.url };
      }),

    list: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ ctx, input }) => {
        const { getPaymentsByUserId } = await import("./db");
        return await getPaymentsByUserId(ctx.user.id, input.limit || 50);
      }),
  }),

  // Real-time stats from Retell
  stats: router({
    overview: protectedProcedure.query(async ({ ctx }) => {
      const telephonyClient = getTelephonyClient();
      const campaigns = await getCampaignsByUserId(ctx.user.id);
      
      // Get all calls from Retell for this user
      const allCalls = await getCallsByUserId(ctx.user.id, 1000);
      
      // Calculate real stats
      const totalCalls = allCalls.length;
      const successfulCalls = allCalls.filter(c => c.callSuccessful === true).length;
      const totalCost = allCalls.reduce((sum, c) => sum + (c.cost || 0), 0);
      const totalDuration = allCalls.reduce((sum, c) => sum + (c.durationMs || 0), 0);
      
      return {
        totalCampaigns: campaigns.length,
        activeCampaigns: campaigns.filter(c => c.status === "active").length,
        totalCalls,
        successfulCalls,
        failedCalls: totalCalls - successfulCalls,
        successRate: totalCalls > 0 ? (successfulCalls / totalCalls * 100).toFixed(1) : "0",
        totalCost,
        totalDuration,
        averageDuration: totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0,
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;

// Background job to process campaign calls
async function processCampaignCalls(campaignId: number, userId: number) {
  const campaign = await getCampaignById(campaignId);
  if (!campaign || campaign.status !== "active") {
    return;
  }

  const user = await getUserById(userId);
  if (!user) {
    return;
  }

  // Get pending leads
  const pendingLeads = await getPendingLeadsByCampaignId(campaignId, 10);

  const telephonyClient = getTelephonyClient();

  for (const lead of pendingLeads) {
    // Check if campaign is still active
    const currentCampaign = await getCampaignById(campaignId);
    if (!currentCampaign || currentCampaign.status !== "active") {
      break;
    }

    // Balance check removed - using Stripe payments

    try {
      // Update lead status
      await updateLead(lead.id, {
        status: "calling",
        callAttempts: lead.callAttempts + 1,
      });

      // Initiate call through telephony service
      const callResponse = await telephonyClient.createCall({
        fromNumber: campaign.fromNumber || "+14157774444",
        toNumber: lead.phoneNumber,
        agentId: campaign.internalAgentId || ENV.retellAgentId,
        metadata: {
          campaignId: campaign.id,
          leadId: lead.id,
          userId: user.id,
        },
        dynamicVariables: (lead.customVariables as Record<string, string>) || {},
      });

      // Create call record
      await createCall({
        campaignId: campaign.id,
        leadId: lead.id,
        userId: user.id,
        internalCallId: callResponse.call_id,
        fromNumber: callResponse.from_number,
        toNumber: callResponse.to_number,
        status: "registered",
        direction: "outbound",
      });

      // Update lead with call ID
      await updateLead(lead.id, {
        lastCallId: callResponse.call_id,
      });

      // Wait a bit between calls to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));

    } catch (error) {
      console.error(`[Campaign ${campaignId}] Failed to call lead ${lead.id}:`, error);
      await updateLead(lead.id, {
        status: "failed",
      });
    }
  }

  // If there are more pending leads, continue processing
  const remainingLeads = await getPendingLeadsByCampaignId(campaignId, 1);
  if (remainingLeads.length > 0) {
    const currentCampaign = await getCampaignById(campaignId);
    if (currentCampaign && currentCampaign.status === "active") {
      // Schedule next batch (in production, use a proper job queue)
      setTimeout(() => {
        processCampaignCalls(campaignId, userId).catch(console.error);
      }, 5000);
    }
  } else {
    // No more pending leads, mark campaign as completed
    await updateCampaign(campaignId, {
      status: "completed",
      completedAt: new Date(),
    });
  }
}

