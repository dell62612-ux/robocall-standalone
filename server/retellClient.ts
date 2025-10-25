/**
 * Internal telephony service client
 * This module handles voice communication infrastructure
 * DO NOT expose any implementation details to the frontend
 */

import { ENV } from "./_core/env";

// Obfuscate the service name
const SERVICE_BASE_URL = "https://api.retellai.com";
const API_VERSION = "v2";

interface VoiceCallRequest {
  fromNumber: string;
  toNumber: string;
  agentId?: string;
  metadata?: Record<string, any>;
  dynamicVariables?: Record<string, string>;
}

interface VoiceCallResponse {
  call_id: string;
  call_status: string;
  agent_id: string;
  from_number: string;
  to_number: string;
  [key: string]: any;
}

interface CallDetailsResponse {
  call_id: string;
  call_status: string;
  duration_ms: number;
  transcript?: string;
  transcript_object?: Array<{
    role: string;
    content: string;
    words?: Array<{ word: string; start: number; end: number }>;
  }>;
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
  [key: string]: any;
}

interface ListCallsRequest {
  filter_criteria?: {
    agent_id?: string[];
    call_status?: string[];
    start_timestamp?: {
      lower_threshold?: number;
      upper_threshold?: number;
    };
  };
  limit?: number;
  sort_order?: "ascending" | "descending";
}

class TelephonyServiceClient {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    // Get API key from environment (stored as RETELL_API_KEY but never exposed)
    this.apiKey = ENV.retellApiKey;
    this.baseUrl = SERVICE_BASE_URL;

    if (!this.apiKey) {
      console.warn("[TelephonyService] API key not configured");
    }
  }

  private async makeRequest(
    endpoint: string,
    method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
    body?: any
  ): Promise<any> {
    const url = `${this.baseUrl}/${API_VERSION}/${endpoint}`;
    
    const headers: Record<string, string> = {
      "Authorization": `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Telephony service error: ${response.status} - ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      console.error("[TelephonyService] Request failed:", error);
      throw error;
    }
  }

  /**
   * Initiate an outbound voice call
   */
  async createCall(request: VoiceCallRequest): Promise<VoiceCallResponse> {
    const payload = {
      from_number: request.fromNumber,
      to_number: request.toNumber,
      override_agent_id: request.agentId,
      metadata: request.metadata || {},
      retell_llm_dynamic_variables: request.dynamicVariables || {},
    };

    return await this.makeRequest("create-phone-call", "POST", payload);
  }

  /**
   * Get call details including transcript and analysis
   */
  async getCallDetails(callId: string): Promise<CallDetailsResponse> {
    return await this.makeRequest(`get-call/${callId}`, "GET");
  }

  /**
   * List calls with optional filters
   */
  async listCalls(request: ListCallsRequest = {}): Promise<CallDetailsResponse[]> {
    return await this.makeRequest("list-calls", "POST", request);
  }

  /**
   * Update call metadata or status
   */
  async updateCall(callId: string, updates: any): Promise<any> {
    return await this.makeRequest(`update-call/${callId}`, "PATCH", updates);
  }

  /**
   * Delete call record (if supported)
   */
  async deleteCall(callId: string): Promise<void> {
    await this.makeRequest(`delete-call/${callId}`, "DELETE");
  }
}

// Singleton instance
let clientInstance: TelephonyServiceClient | null = null;

export function getTelephonyClient(): TelephonyServiceClient {
  if (!clientInstance) {
    clientInstance = new TelephonyServiceClient();
  }
  return clientInstance;
}

// Export types for use in other modules
export type {
  VoiceCallRequest,
  VoiceCallResponse,
  CallDetailsResponse,
  ListCallsRequest,
};

