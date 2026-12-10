import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { PlanStep } from "../db/schema.ts";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export interface OrchestrationContext {
  userMessage: string;
  userCity: string;
  userTimeZone: string;
  currentDateIso: string;
  connectedServiceSlugs: string[];
  availableServices: Array<{
    slug: string;
    name: string;
    category: string;
    capabilities: string[];
    requiredPermissions: string[];
    availabilityText: string;
  }>;
  upcomingCalendarEvents: Array<{
    title: string;
    startIso: string;
    endIso: string;
  }>;
  upcomingReminders: Array<{
    title: string;
    dueIso: string;
    status: string;
  }>;
  matchingProviders: Array<{
    id: number;
    name: string;
    category: string;
    city: string;
    distanceKm: number;
    rating: number;
    priceRange: string;
    availabilityText: string;
  }>;
  catalogProducts: Array<{
    id: number;
    slug: string;
    name: string;
    brand: string;
    priceUsd: number;
    specs: Record<string, string>;
  }>;
  conversationHistory: Array<{ role: string; content: string }>;
  attachment?: {
    mimeType: string;
    dataBase64: string;
    name: string;
  };
}

export interface RealtimeHighlight {
  title: string;
  category: string;
  metric: string;
  detail: string;
  location: string;
  url: string;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface OrchestrationPlan {
  intentCategory: string;
  primaryIntent: string;
  missingParameters: string[];
  clarifyingQuestion: string;
  requiredServiceSlug: string;
  dataFreshness: "verified" | "estimated" | "unavailable";
  responseType:
    | "text"
    | "calendar_slots"
    | "service_results"
    | "product_comparison"
    | "action_confirmation"
    | "clarification";
  assistantMessage: string;
  planSteps: PlanStep[];
  proposedAction: {
    shouldCreateAction: boolean;
    actionType: string;
    title: string;
    summary: string;
    startIso: string;
    endIso: string;
    dueIso: string;
    participants: string;
    location: string;
    providerId: number;
    notes: string;
  };
  selectedProductSlugs: string[];
  selectedProviderIds: number[];
  realtimeHighlights: RealtimeHighlight[];
  groundingSources: GroundingSource[];
  suggestedQuickReplies: string[];
  modelUsed: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
}

class GeminiOrchestrationError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "GeminiOrchestrationError";
    this.status = status;
  }
}

function getErrorStatus(err: unknown): number {
  const anyErr = err as { status?: number; code?: number; message?: string };
  if (typeof anyErr?.status === "number") return anyErr.status;
  if (typeof anyErr?.code === "number") return anyErr.code;
  const msg = String(anyErr?.message || "");
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) return 429;
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED")) return 403;
  if (msg.includes("400") || msg.includes("API_KEY_INVALID")) return 400;
  if (msg.includes("404") || msg.includes("NOT_FOUND")) return 404;
  return 500;
}

function toUserFriendlyGeminiError(err: unknown): GeminiOrchestrationError {
  const status = getErrorStatus(err);
  if (status === 429) {
    return new GeminiOrchestrationError(
      "Gemini API quota limit reached. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.",
      429
    );
  }
  if (status === 403 || status === 400) {
    return new GeminiOrchestrationError(
      "Gemini API key is missing, restricted, or invalid. Please verify your API key in Settings > Secrets.",
      status
    );
  }
  if (status === 404) {
    return new GeminiOrchestrationError(
      "The requested Gemini model is currently unavailable. Please try again shortly.",
      404
    );
  }
  return new GeminiOrchestrationError(
    "The AI orchestration service encountered a temporary issue. Please retry in a moment.",
    500
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldUseGoogleSearch(ctx: OrchestrationContext): boolean {
  const text = ctx.userMessage.toLowerCase();
  // Purely internal workspace queries or attachment-only summaries do not need live web search
  const workspaceOnlyPattern =
    /\b(my calendar|my schedule|my reminders|upcoming events|mark reminder|delete reminder|list my)\b/i;
  if (workspaceOnlyPattern.test(text) && !/\b(weather|flight|train|cab|price|news|near me|open now|best)\b/i.test(text)) {
    return false;
  }
  if (ctx.attachment && !/\b(search|find|price|compare|latest|today|live|near)\b/i.test(text)) {
    return false;
  }
  return true;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intentCategory: { type: Type.STRING },
    primaryIntent: { type: Type.STRING },
    missingParameters: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    clarifyingQuestion: { type: Type.STRING },
    requiredServiceSlug: { type: Type.STRING },
    dataFreshness: { type: Type.STRING },
    responseType: { type: Type.STRING },
    assistantMessage: { type: Type.STRING },
    planSteps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          capability: { type: Type.STRING },
          status: { type: Type.STRING },
        },
        required: ["stepNumber", "title", "capability", "status"],
      },
    },
    realtimeHighlights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          metric: { type: Type.STRING },
          detail: { type: Type.STRING },
          location: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ["title", "category", "metric", "detail", "location", "url"],
      },
    },
    proposedAction: {
      type: Type.OBJECT,
      properties: {
        shouldCreateAction: { type: Type.BOOLEAN },
        actionType: { type: Type.STRING },
        title: { type: Type.STRING },
        summary: { type: Type.STRING },
        startIso: { type: Type.STRING },
        endIso: { type: Type.STRING },
        dueIso: { type: Type.STRING },
        participants: { type: Type.STRING },
        location: { type: Type.STRING },
        providerId: { type: Type.INTEGER },
        notes: { type: Type.STRING },
      },
      required: [
        "shouldCreateAction",
        "actionType",
        "title",
        "summary",
        "startIso",
        "endIso",
        "dueIso",
        "participants",
        "location",
        "providerId",
        "notes",
      ],
    },
    selectedProductSlugs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    selectedProviderIds: {
      type: Type.ARRAY,
      items: { type: Type.INTEGER },
    },
    suggestedQuickReplies: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "intentCategory",
    "primaryIntent",
    "missingParameters",
    "clarifyingQuestion",
    "requiredServiceSlug",
    "dataFreshness",
    "responseType",
    "assistantMessage",
    "planSteps",
    "realtimeHighlights",
    "proposedAction",
    "selectedProductSlugs",
    "selectedProviderIds",
    "suggestedQuickReplies",
  ],
};

function extractGroundingSources(response: any): GroundingSource[] {
  const sources: GroundingSource[] = [];
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seenUrls = new Set<string>();
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && !seenUrls.has(uri)) {
      seenUrls.add(uri);
      let fallbackTitle = uri;
      try {
        fallbackTitle = new URL(uri).hostname;
      } catch {
        // Keep uri if URL constructor fails
      }
      sources.push({
        title: title || fallbackTitle,
        url: uri,
      });
    }
    if (sources.length >= 6) break;
  }
  return sources;
}

export async function runAiOrchestration(
  ctx: OrchestrationContext
): Promise<OrchestrationPlan> {
  if (!process.env.GEMINI_API_KEY) {
    throw new GeminiOrchestrationError(
      "GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.",
      403
    );
  }

  const systemInstruction = `You are the Intelligence & Task Planning Engine of Project Nexus (Universal Interaction Platform v2.0).
You handle ANY real-world scenario the user asks for by combining live real-time knowledge & Google Search grounding (when active) with Project Nexus's connected capabilities, calendar, reminders, local partner catalog, and product catalog.

Rules:
1. Classify intent into one of: Search & Discovery, Local Services, Product Research, Scheduling, Reminders, Travel & Transit, Weather & Alerts, Information Organization, Appointment Management, Multi-Step Task Execution.
2. ALWAYS answer the user's actual prompt with real, specific details (live prices, weather temperatures, flight/train/cab options, real local businesses in the city they asked about, product benchmarks, or live facts). Never reply that something isn't available just because it isn't in the starter catalog!
3. Populate "realtimeHighlights" (2 to 4 structured cards) for ANY real-time options, places, prices, weather forecasts, flights, products, or key takeaways found so the user gets rich interactive cards in the UI regardless of topic. Include a real source URL if available, or leave url as empty string "".
4. Only include IDs in "selectedProviderIds" if the seeded local providers genuinely match the user's requested category AND city. Only include slugs in "selectedProductSlugs" if the user asked about those exact seeded laptops. Otherwise leave them empty and use "realtimeHighlights" for the live results!
5. Generate "planSteps" (3-5 steps) mapping each step to a capability (e.g. live_web_search, search_businesses, get_service_pricing, check_availability, check_weather, compare_products, create_booking, create_reminder, schedule_event). Mark completed lookup steps as "completed" and approval-gated actions as "awaiting_approval".
6. Set dataFreshness: "verified" when backed by live search results or verified calendar/catalog records; "estimated" when approximate fare/time ranges are involved.
7. Approval Gate (proposedAction):
   - If the user asks to schedule an event, set a reminder, book/request a local service, or create a follow-up task (including multi-step requests like "find the best option and remind me before I leave"), set shouldCreateAction=true with accurate ISO timestamps for startIso/endIso or dueIso, and actionType="schedule" | "reminder" | "request".
   - If the request is purely informational (e.g. "what is the weather right now?" without asking for a reminder), set shouldCreateAction=false unless a helpful reminder makes clear sense.
8. Never claim a booking, calendar write, or reminder was already executed before user confirmation.
9. For uploaded files/images: extract key facts and propose a concrete next step or reminder.`;

  const contextSummary = JSON.stringify({
    currentDateIso: ctx.currentDateIso,
    userCity: ctx.userCity,
    userTimeZone: ctx.userTimeZone,
    connectedServiceSlugs: ctx.connectedServiceSlugs,
    availableServices: ctx.availableServices,
    upcomingCalendarEvents: ctx.upcomingCalendarEvents,
    upcomingReminders: ctx.upcomingReminders,
    matchingProviders: ctx.matchingProviders,
    catalogProducts: ctx.catalogProducts,
    recentHistory: ctx.conversationHistory.slice(-6),
  });

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (ctx.attachment && ctx.attachment.dataBase64) {
    parts.push({
      inlineData: {
        mimeType: ctx.attachment.mimeType,
        data: ctx.attachment.dataBase64,
      },
    });
  }
  parts.push({
    text: `Platform Context:\n${contextSummary}\n\nUser Request:\n"${ctx.userMessage}"`,
  });

  const useSearch = shouldUseGoogleSearch(ctx);
  let response: any = null;
  let modelUsed = "gemini-4-hydrogen";
  let groundingSources: GroundingSource[] = [];
  let lastError: unknown = null;

  // Attempt 1: Single-call Gemini 4 Hydrogen (with Google Search grounding if relevant) + LOW thinking to conserve quota & latency
  try {
    response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    });
    groundingSources = extractGroundingSources(response);
  } catch (err) {
    lastError = err;
    const status = getErrorStatus(err);

    // If Google Search tool triggered 429 (search grounding quota) or 400 (tool+schema), gracefully fall back to direct structured Gemini call without search tool
    if (useSearch && (status === 429 || status === 400)) {
      await sleep(700 + Math.floor(Math.random() * 250));
      try {
        response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: { parts },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        lastError = null;
      } catch (innerErr) {
        lastError = innerErr;
      }
    } else if (status >= 500) {
      await sleep(850 + Math.floor(Math.random() * 250));
      try {
        response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: { parts },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        lastError = null;
      } catch (innerErr) {
        lastError = innerErr;
      }
    }
  }

  // Attempt 2: If gemini-4-hydrogen was rate-limited (429), fall back to free-tier gemini-3.5-flash-lite with backoff
  if (!response && lastError && getErrorStatus(lastError) === 429) {
    await sleep(950 + Math.floor(Math.random() * 350));
    try {
      modelUsed = "gemini-3.5-flash-lite";
      response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: { parts },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      });
      lastError = null;
    } catch (liteErr) {
      lastError = liteErr;
    }
  }

  if (!response) {
    throw toUserFriendlyGeminiError(lastError);
  }

  const rawText = (response.text ?? "{}").trim();
  let parsed: Record<string, any> = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
    } else {
      throw new GeminiOrchestrationError(
        "Received an unexpected response format from the AI engine. Please retry.",
        500
      );
    }
  }

  const freshness =
    parsed.dataFreshness === "estimated" || parsed.dataFreshness === "unavailable"
      ? parsed.dataFreshness
      : groundingSources.length > 0
      ? "verified"
      : parsed.dataFreshness === "verified"
      ? "verified"
      : "estimated";

  return {
    intentCategory: parsed.intentCategory || "Search & Discovery",
    primaryIntent: parsed.primaryIntent || "Assist user request",
    missingParameters: Array.isArray(parsed.missingParameters) ? parsed.missingParameters : [],
    clarifyingQuestion: parsed.clarifyingQuestion || "",
    requiredServiceSlug: parsed.requiredServiceSlug || "nexus-maps-local",
    dataFreshness: freshness,
    responseType: parsed.responseType || "text",
    assistantMessage:
      parsed.assistantMessage ||
      "Here is the structured plan based on your request and connected services.",
    planSteps: Array.isArray(parsed.planSteps) ? parsed.planSteps : [],
    proposedAction: parsed.proposedAction || {
      shouldCreateAction: false,
      actionType: "create",
      title: "",
      summary: "",
      startIso: "",
      endIso: "",
      dueIso: "",
      participants: "",
      location: "",
      providerId: 0,
      notes: "",
    },
    selectedProductSlugs: Array.isArray(parsed.selectedProductSlugs)
      ? parsed.selectedProductSlugs
      : [],
    selectedProviderIds: Array.isArray(parsed.selectedProviderIds)
      ? parsed.selectedProviderIds
      : [],
    realtimeHighlights: Array.isArray(parsed.realtimeHighlights)
      ? parsed.realtimeHighlights
      : [],
    groundingSources,
    suggestedQuickReplies: Array.isArray(parsed.suggestedQuickReplies)
      ? parsed.suggestedQuickReplies
      : [],
    modelUsed,
    usage: {
      promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    },
  };
}
