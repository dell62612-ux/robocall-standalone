/**
 * Webhook handler for receiving call status updates
 * This allows real-time synchronization of call data
 */

import {
  getCallByInternalId,
  updateCallByInternalId,
  getCampaignById,
  updateCampaign,
  getLeadById,
  updateLead,
  getUserById,
} from "./db";

interface WebhookCallUpdate {
  event: "call_started" | "call_ended" | "call_analyzed";
  call: {
    call_id: string;
    call_status: string;
    duration_ms?: number;
    transcript?: string;
    transcript_object?: any;
    call_analysis?: {
      call_summary: string;
      user_sentiment: "Positive" | "Negative" | "Neutral";
      call_successful: boolean;
      in_voicemail: boolean;
    };
    recording_url?: string;
    latency?: any;
    call_cost?: {
      combined_cost: number;
    };
    disconnection_reason?: string;
    start_timestamp?: number;
    end_timestamp?: number;
  };
}

export async function handleCallWebhook(payload: WebhookCallUpdate) {
  try {
    const { event, call } = payload;
    const internalCallId = call.call_id;

    // Find the call in our database
    const existingCall = await getCallByInternalId(internalCallId);
    if (!existingCall) {
      console.warn(`[Webhook] Call ${internalCallId} not found in database`);
      return;
    }

    // Update call record based on event type
    switch (event) {
      case "call_started":
        await updateCallByInternalId(internalCallId, {
          status: "ongoing",
          startTimestamp: call.start_timestamp ? new Date(call.start_timestamp) : new Date(),
        });
        break;

      case "call_ended":
      case "call_analyzed":
        const costInCents = call.call_cost ? Math.round(call.call_cost.combined_cost * 100) : 0;

        await updateCallByInternalId(internalCallId, {
          status: "ended",
          durationMs: call.duration_ms || 0,
          transcript: call.transcript,
          transcriptObject: call.transcript_object,
          callSummary: call.call_analysis?.call_summary,
          userSentiment: call.call_analysis?.user_sentiment || "Unknown",
          callSuccessful: call.call_analysis?.call_successful,
          inVoicemail: call.call_analysis?.in_voicemail,
          recordingUrl: call.recording_url,
          latencyMetrics: call.latency,
          cost: costInCents,
          disconnectionReason: call.disconnection_reason,
          endTimestamp: call.end_timestamp ? new Date(call.end_timestamp) : new Date(),
        });

        // Update lead status
        const lead = await getLeadById(existingCall.leadId);
        if (lead) {
          const newStatus = call.call_analysis?.call_successful ? "completed" : "failed";
          await updateLead(lead.id, { status: newStatus });
        }

        // Update campaign statistics
        const campaign = await getCampaignById(existingCall.campaignId);
        if (campaign) {
          const updates: any = {
            completedCalls: campaign.completedCalls + 1,
            totalCost: campaign.totalCost + costInCents,
          };

          if (call.call_analysis?.call_successful) {
            updates.successfulCalls = campaign.successfulCalls + 1;
          } else {
            updates.failedCalls = campaign.failedCalls + 1;
          }

          await updateCampaign(campaign.id, updates);
        }

        // Cost tracking (no balance deduction - using Stripe)
        break;
    }

    console.log(`[Webhook] Processed ${event} for call ${internalCallId}`);
  } catch (error) {
    console.error("[Webhook] Error processing call update:", error);
    throw error;
  }
}

