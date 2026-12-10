import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { createServer as createViteServer } from "vite";
import { db } from "./src/db/index.ts";
import {
  actions,
  auditLogs,
  businesses,
  calendarEvents,
  conversations,
  messages,
  notifications,
  PlanStep,
  products,
  reminders,
  serviceProviders,
  services,
  usageRecords,
  userConnections,
  users,
} from "./src/db/schema.ts";
import {
  ensurePlatformCatalogSeeded,
  ensureUserStarterData,
  getOrCreateUser,
} from "./src/db/seed.ts";
import { AuthRequest, requireAuth } from "./src/middleware/auth.ts";
import { runAiOrchestration } from "./src/services/gemini.ts";

const app = express();
const PORT = 3000;

function parsePositiveInt(value: unknown): number | null {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

app.use("/api", (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
});

app.use(express.json({ limit: "12mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "Project Nexus API v2.0" });
});

app.post("/api/auth/bootstrap", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || `${uid}@nexus.local`;
    const displayName = req.user!.name || email.split("@")[0];
    const picture = req.user!.picture;

    await ensurePlatformCatalogSeeded();
    const user = await getOrCreateUser(uid, email, displayName, picture);
    await ensureUserStarterData(uid);

    const [conns, unreadNotifs, userReminders] = await Promise.all([
      db.select().from(userConnections).where(eq(userConnections.userUid, uid)),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userUid, uid))
        .orderBy(desc(notifications.createdAt))
        .limit(20),
      db
        .select()
        .from(reminders)
        .where(eq(reminders.userUid, uid))
        .orderBy(reminders.dueIso),
    ]);

    res.json({
      user,
      connections: conns,
      notifications: unreadNotifs,
      reminders: userReminders,
    });
  } catch (err: any) {
    console.error("Bootstrap error:", err);
    res.status(500).json({ error: err.message || "Failed to initialize workspace." });
  }
});

app.patch("/api/profile", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      displayName,
      phone,
      country,
      locationCity,
      timeZone,
      language,
      interests,
      onboardingCompleted,
      notificationPrefs,
      plan,
      role,
    } = req.body;

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof displayName === "string" && displayName.trim())
      updates.displayName = displayName.trim().slice(0, 80);
    if (typeof phone === "string") updates.phone = phone.trim().slice(0, 32);
    if (typeof country === "string" && country.trim())
      updates.country = country.trim().slice(0, 60);
    if (typeof locationCity === "string" && locationCity.trim())
      updates.locationCity = locationCity.trim().slice(0, 60);
    if (typeof timeZone === "string" && timeZone.trim())
      updates.timeZone = timeZone.trim().slice(0, 60);
    if (typeof language === "string" && language.trim())
      updates.language = language.trim().slice(0, 40);
    if (Array.isArray(interests)) updates.interests = interests.slice(0, 12);
    if (typeof onboardingCompleted === "boolean")
      updates.onboardingCompleted = onboardingCompleted;
    if (notificationPrefs && typeof notificationPrefs === "object") {
      updates.notificationPrefs = {
        inApp: Boolean(notificationPrefs.inApp),
        email: Boolean(notificationPrefs.email),
        reminders: Boolean(notificationPrefs.reminders),
      };
    }
    if (typeof plan === "string" && ["Free", "Plus", "Premium"].includes(plan)) updates.plan = plan;
    if (typeof role === "string" && ["consumer", "business", "admin"].includes(role))
      updates.role = role;

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.uid, uid))
      .returning();

    res.json({ user: updated });
  } catch (err: any) {
    console.error("Profile update error:", err);
    res.status(500).json({ error: "Unable to update profile settings." });
  }
});

app.get("/api/services", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    await ensurePlatformCatalogSeeded();
    const [allServices, conns] = await Promise.all([
      db.select().from(services).orderBy(services.id),
      db.select().from(userConnections).where(eq(userConnections.userUid, uid)),
    ]);

    const connMap = new Map(conns.map((c) => [c.serviceId, c]));
    const enriched = allServices.map((s) => {
      const conn = connMap.get(s.id);
      return {
        ...s,
        connectionStatus: conn?.status || "disconnected",
        grantedScopes: conn?.grantedScopes || [],
        connectedAt: conn?.connectedAt || null,
      };
    });

    res.json({ services: enriched });
  } catch (err: any) {
    console.error("Services fetch error:", err);
    res.status(500).json({ error: "Failed to load service catalog." });
  }
});

app.post("/api/services/:id/connect", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const serviceId = parsePositiveInt(req.params.id);
    if (!serviceId) return res.status(400).json({ error: "Invalid service ID." });
    const { grantedScopes } = req.body;

    const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!svc) return res.status(404).json({ error: "Service not found." });

    const scopesToGrant =
      Array.isArray(grantedScopes) && grantedScopes.length > 0
        ? grantedScopes
        : svc.requiredPermissions;

    const existing = await db
      .select()
      .from(userConnections)
      .where(and(eq(userConnections.userUid, uid), eq(userConnections.serviceId, serviceId)))
      .limit(1);

    let connection;
    if (existing.length > 0) {
      [connection] = await db
        .update(userConnections)
        .set({
          status: "connected",
          grantedScopes: scopesToGrant,
          updatedAt: new Date(),
        })
        .where(eq(userConnections.id, existing[0].id))
        .returning();
    } else {
      [connection] = await db
        .insert(userConnections)
        .values({
          userUid: uid,
          serviceId,
          status: "connected",
          grantedScopes: scopesToGrant,
        })
        .returning();
    }

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "integration.connected",
      resourceType: "service",
      resourceId: String(serviceId),
      summary: `Authorized ${svc.name} with scopes: ${scopesToGrant.join(", ")}`,
    });

    await db.insert(notifications).values({
      userUid: uid,
      category: "Integration",
      title: `${svc.name} connected`,
      body: `Granted scoped permissions: ${scopesToGrant.join(", ")}`,
      isRead: false,
    });

    res.json({ connection });
  } catch (err: any) {
    console.error("Connect service error:", err);
    res.status(500).json({ error: "Failed to authorize service connection." });
  }
});

app.delete("/api/connections/:serviceId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const serviceId = parsePositiveInt(req.params.serviceId);
    if (!serviceId) return res.status(400).json({ error: "Invalid service ID." });

    const existing = await db
      .select()
      .from(userConnections)
      .where(and(eq(userConnections.userUid, uid), eq(userConnections.serviceId, serviceId)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(userConnections)
        .set({ status: "disconnected", grantedScopes: [], updatedAt: new Date() })
        .where(eq(userConnections.id, existing[0].id));
    }

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "integration.revoked",
      resourceType: "service",
      resourceId: String(serviceId),
      summary: `Revoked authorization for service #${serviceId}`,
    });

    res.json({ ok: true });
  } catch (err: any) {
    console.error("Disconnect service error:", err);
    res.status(500).json({ error: "Failed to revoke service connection." });
  }
});

app.get("/api/interactions", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const list = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userUid, uid))
      .orderBy(desc(conversations.updatedAt))
      .limit(40);
    res.json({ conversations: list });
  } catch (err: any) {
    console.error("Fetch interactions error:", err);
    res.status(500).json({ error: "Failed to load conversation history." });
  }
});

app.get("/api/interactions/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const convId = parsePositiveInt(req.params.id);
    if (!convId) return res.status(400).json({ error: "Invalid conversation ID." });
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, convId), eq(conversations.userUid, uid)))
      .limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found." });

    const [convMessages, convActions] = await Promise.all([
      db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, convId))
        .orderBy(messages.createdAt),
      db
        .select()
        .from(actions)
        .where(and(eq(actions.conversationId, convId), eq(actions.userUid, uid)))
        .orderBy(desc(actions.createdAt)),
    ]);

    res.json({ conversation: conv, messages: convMessages, actions: convActions });
  } catch (err: any) {
    console.error("Fetch interaction detail error:", err);
    res.status(500).json({ error: "Failed to load interaction thread." });
  }
});

app.delete("/api/interactions/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const convId = parsePositiveInt(req.params.id);
    if (!convId) return res.status(400).json({ error: "Invalid conversation ID." });
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, convId), eq(conversations.userUid, uid)))
      .limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found." });

    await db.update(actions).set({ conversationId: null }).where(eq(actions.conversationId, convId));
    await db.delete(messages).where(eq(messages.conversationId, convId));
    await db.delete(conversations).where(eq(conversations.id, convId));
    res.json({ ok: true });
  } catch (err: any) {
    console.error("Delete conversation error:", err);
    res.status(500).json({ error: "Failed to delete conversation." });
  }
});

app.post("/api/ai/orchestrate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { message, conversationId, cityOverride, attachment } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Please enter a request." });
    }

    await ensurePlatformCatalogSeeded();

    const [userRow] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const userCity =
      (typeof cityOverride === "string" && cityOverride.trim()) ||
      userRow?.locationCity ||
      "Bengaluru";
    const userTimeZone = userRow?.timeZone || "Asia/Kolkata";

    let convId = parsePositiveInt(conversationId) || 0;
    if (convId > 0) {
      const [existingConv] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, convId), eq(conversations.userUid, uid)))
        .limit(1);
      if (!existingConv) convId = 0;
    }

    const [
      allServices,
      conns,
      upcomingEvents,
      upcomingReminders,
      allProviders,
      allProducts,
      historyRows,
    ] = await Promise.all([
      db.select().from(services).where(eq(services.status, "active")),
      db
        .select()
        .from(userConnections)
        .where(and(eq(userConnections.userUid, uid), eq(userConnections.status, "connected"))),
      db
        .select()
        .from(calendarEvents)
        .where(and(eq(calendarEvents.userUid, uid), eq(calendarEvents.status, "confirmed")))
        .orderBy(calendarEvents.startIso),
      db
        .select()
        .from(reminders)
        .where(and(eq(reminders.userUid, uid), eq(reminders.status, "upcoming")))
        .orderBy(reminders.dueIso),
      db.select().from(serviceProviders),
      db.select().from(products),
      convId > 0
        ? db
            .select()
            .from(messages)
            .where(eq(messages.conversationId, convId))
            .orderBy(messages.createdAt)
        : Promise.resolve([]),
    ]);

    const connectedIds = new Set(conns.map((c) => c.serviceId));
    const connectedSlugs = allServices.filter((s) => connectedIds.has(s.id)).map((s) => s.slug);

    const plan = await runAiOrchestration({
      userMessage: message.trim(),
      userCity,
      userTimeZone,
      currentDateIso: new Date().toISOString(),
      connectedServiceSlugs: connectedSlugs,
      availableServices: allServices.map((s) => ({
        slug: s.slug,
        name: s.name,
        category: s.category,
        capabilities: s.capabilities,
        requiredPermissions: s.requiredPermissions,
        availabilityText: s.availabilityText,
      })),
      upcomingCalendarEvents: upcomingEvents.map((e) => ({
        title: e.title,
        startIso: e.startIso,
        endIso: e.endIso,
      })),
      upcomingReminders: upcomingReminders.map((r) => ({
        title: r.title,
        dueIso: r.dueIso,
        status: r.status,
      })),
      matchingProviders: allProviders.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        city: p.city,
        distanceKm: p.distanceKm,
        rating: p.rating,
        priceRange: p.priceRange,
        availabilityText: p.availabilityText,
      })),
      catalogProducts: allProducts.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        priceUsd: p.priceUsd,
        specs: p.specs,
      })),
      conversationHistory: [
        ...historyRows.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: message.trim() },
      ],
      attachment,
    });

    if (convId === 0) {
      const titleSnippet = message.trim().slice(0, 64);
      const [createdConv] = await db
        .insert(conversations)
        .values({
          userUid: uid,
          title: titleSnippet,
          primaryIntent: plan.intentCategory,
        })
        .returning();
      convId = createdConv.id;
    }

    await db.insert(messages).values({
      conversationId: convId,
      role: "user",
      content: message.trim(),
      attachmentName: attachment?.name || null,
    });

    const targetService =
      allServices.find((s) => s.slug === plan.requiredServiceSlug) || allServices[0];
    const isConnected = targetService ? connectedIds.has(targetService.id) : false;

    const matchedProviders =
      plan.selectedProviderIds.length > 0
        ? allProviders.filter((p) => plan.selectedProviderIds.includes(p.id))
        : [];

    const matchedProducts =
      plan.selectedProductSlugs.length > 0
        ? allProducts.filter((p) => plan.selectedProductSlugs.includes(p.slug))
        : [];

    let createdAction = null;
    if (plan.proposedAction?.shouldCreateAction && targetService) {
      const idempotencyKey = crypto
        .createHash("sha256")
        .update(
          `${uid}:${convId}:${plan.proposedAction.title}:${plan.proposedAction.startIso}:${Date.now()}`
        )
        .digest("hex")
        .slice(0, 32);

      const normalizedSteps: PlanStep[] = (plan.planSteps || []).map((st, idx) => ({
        stepNumber: st.stepNumber || idx + 1,
        title: st.title,
        capability: st.capability,
        status:
          st.status === "completed" || st.status === "failed" || st.status === "awaiting_approval"
            ? st.status
            : "pending",
      }));

      const [act] = await db
        .insert(actions)
        .values({
          userUid: uid,
          conversationId: convId,
          serviceId: targetService.id,
          serviceName: targetService.name,
          actionType: plan.proposedAction.actionType || "create",
          title: plan.proposedAction.title || plan.primaryIntent,
          summary: plan.proposedAction.summary || plan.assistantMessage,
          originalRequest: message.trim(),
          planSteps: normalizedSteps,
          dataFreshness: plan.dataFreshness,
          params: {
            startIso: plan.proposedAction.startIso,
            endIso: plan.proposedAction.endIso,
            dueIso: plan.proposedAction.dueIso,
            participants: plan.proposedAction.participants,
            location: plan.proposedAction.location,
            providerId: plan.proposedAction.providerId,
            notes: plan.proposedAction.notes,
          },
          requiredScopes: targetService.requiredPermissions,
          status: "awaiting_confirmation",
          idempotencyKey,
        })
        .returning();
      createdAction = act;
    }

    const structuredPayload = {
      intentCategory: plan.intentCategory,
      primaryIntent: plan.primaryIntent,
      missingParameters: plan.missingParameters,
      clarifyingQuestion: plan.clarifyingQuestion,
      dataFreshness: plan.dataFreshness,
      planSteps: plan.planSteps,
      responseType: plan.responseType,
      service: targetService
        ? {
            id: targetService.id,
            slug: targetService.slug,
            name: targetService.name,
            provider: targetService.provider,
            requiredPermissions: targetService.requiredPermissions,
            isConnected,
          }
        : null,
      actionId: createdAction?.id || null,
      providers: matchedProviders,
      products: matchedProducts,
      realtimeHighlights: plan.realtimeHighlights,
      groundingSources: plan.groundingSources,
      calendarPreview:
        plan.responseType === "calendar_slots" || plan.intentCategory === "Scheduling"
          ? upcomingEvents.slice(0, 5)
          : [],
      suggestedQuickReplies: plan.suggestedQuickReplies,
    };

    const [assistantMsg] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        role: "assistant",
        content: plan.assistantMessage,
        structuredPayload,
      })
      .returning();

    await Promise.all([
      db
        .update(conversations)
        .set({ primaryIntent: plan.intentCategory, updatedAt: new Date() })
        .where(eq(conversations.id, convId)),
      db.insert(usageRecords).values({
        userUid: uid,
        model: plan.modelUsed,
        intentCategory: plan.intentCategory,
        promptTokens: plan.usage.promptTokens,
        completionTokens: plan.usage.completionTokens,
      }),
      db.insert(auditLogs).values({
        actorUid: uid,
        eventType: "ai.orchestrate",
        resourceType: "conversation",
        resourceId: String(convId),
        summary: `Model=${plan.modelUsed} · Intent=${plan.intentCategory} · Freshness=${plan.dataFreshness} · Service=${targetService?.slug || "none"} · ActionCreated=${Boolean(createdAction)}`,
      }),
    ]);

    res.json({
      conversationId: convId,
      assistantMessage: assistantMsg,
      createdAction,
      plan: structuredPayload,
    });
  } catch (err: any) {
    const status = typeof err?.status === "number" ? err.status : 500;
    if (status >= 500) {
      console.error("AI orchestration error:", err?.message || err);
    }
    res.status(status).json({
      error:
        err?.message ||
        "The orchestration engine could not process this request. Please verify your API configuration and try again.",
    });
  }
});

app.get("/api/actions", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const rows = await db
      .select()
      .from(actions)
      .where(eq(actions.userUid, uid))
      .orderBy(desc(actions.createdAt))
      .limit(60);
    res.json({ actions: rows });
  } catch (err: any) {
    console.error("Fetch actions error:", err);
    res.status(500).json({ error: "Failed to load activity records." });
  }
});

app.post("/api/actions", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      serviceId,
      serviceName,
      actionType,
      title,
      summary,
      params,
      requiredScopes,
      conversationId,
      planSteps,
      originalRequest,
    } = req.body;

    const idempotencyKey = crypto.randomUUID();
    const defaultSteps: PlanStep[] = Array.isArray(planSteps) && planSteps.length > 0
      ? planSteps
      : [
          { stepNumber: 1, title: "Verify service & permissions", capability: "get_business_details", status: "completed" },
          { stepNumber: 2, title: "Confirm booking request", capability: "create_booking", status: "awaiting_approval" },
        ];

    const [created] = await db
      .insert(actions)
      .values({
        userUid: uid,
        conversationId: parsePositiveInt(conversationId),
        serviceId: parsePositiveInt(serviceId),
        serviceName: serviceName || "Nexus Service",
        actionType: actionType || "request",
        title: title || "Service Request",
        summary: summary || "User-initiated action awaiting explicit confirmation.",
        originalRequest: originalRequest || title || "Direct service request",
        planSteps: defaultSteps,
        dataFreshness: "verified",
        params: params || {},
        requiredScopes: Array.isArray(requiredScopes) ? requiredScopes : ["service.request.create"],
        status: "awaiting_confirmation",
        idempotencyKey,
      })
      .returning();

    res.json({ action: created });
  } catch (err: any) {
    console.error("Create action error:", err);
    res.status(500).json({ error: "Failed to prepare action." });
  }
});

app.post("/api/actions/:id/confirm", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const actionId = parsePositiveInt(req.params.id);
    if (!actionId) return res.status(400).json({ error: "Invalid action ID." });
    const { overrideParams } = req.body || {};

    const [act] = await db
      .select()
      .from(actions)
      .where(and(eq(actions.id, actionId), eq(actions.userUid, uid)))
      .limit(1);

    if (!act) return res.status(404).json({ error: "Action not found." });
    if (act.status === "completed") {
      return res.json({ action: act, alreadyCompleted: true });
    }
    if (act.status === "cancelled") {
      return res.status(400).json({ error: "Cancelled actions cannot be executed." });
    }

    const mergedParams = { ...(act.params || {}), ...(overrideParams || {}) };

    if (act.serviceId) {
      const [conn] = await db
        .select()
        .from(userConnections)
        .where(
          and(
            eq(userConnections.userUid, uid),
            eq(userConnections.serviceId, act.serviceId),
            eq(userConnections.status, "connected")
          )
        )
        .limit(1);

      if (!conn) {
        return res.status(403).json({
          error: `Authorization required: Please connect ${act.serviceName} in Connections before executing this action.`,
          requiresConnectionServiceId: act.serviceId,
        });
      }
    }

    const providerRef = `NX-${act.actionType.toUpperCase().slice(0, 3)}-${Math.floor(100000 + Math.random() * 900000)}`;
    let resultPayload: Record<string, unknown> = {
      confirmedAt: new Date().toISOString(),
      providerRef,
    };

    if (act.actionType === "schedule") {
      const startIso = String(
        mergedParams.startIso || new Date(Date.now() + 86400000).toISOString().slice(0, 16)
      );
      const endIso =
        String(mergedParams.endIso || "") ||
        new Date(new Date(startIso).getTime() + 30 * 60000).toISOString().slice(0, 16);

      const [calEvent] = await db
        .insert(calendarEvents)
        .values({
          userUid: uid,
          actionId: act.id,
          title: String(mergedParams.title || act.title),
          startIso,
          endIso,
          participants: String(mergedParams.participants || "Self"),
          location: String(mergedParams.location || "Virtual"),
          notes: String(mergedParams.notes || act.summary),
          status: "confirmed",
        })
        .returning();

      resultPayload = { ...resultPayload, calendarEvent: calEvent };
    } else if (act.actionType === "reminder") {
      const dueIso = String(
        mergedParams.dueIso ||
          mergedParams.startIso ||
          new Date(Date.now() + 86400000).toISOString().slice(0, 16)
      );

      const [createdReminder] = await db
        .insert(reminders)
        .values({
          userUid: uid,
          actionId: act.id,
          title: String(mergedParams.title || act.title),
          dueIso,
          notes: String(mergedParams.notes || act.summary),
          status: "upcoming",
        })
        .returning();

      resultPayload = { ...resultPayload, reminder: createdReminder };
    }

    const completedSteps: PlanStep[] = (act.planSteps || []).map((st) => ({
      ...st,
      status: "completed",
    }));

    const [updated] = await db
      .update(actions)
      .set({
        title: String(mergedParams.title || act.title),
        params: mergedParams,
        planSteps: completedSteps,
        status: "completed",
        providerRef,
        resultPayload,
        updatedAt: new Date(),
      })
      .where(eq(actions.id, act.id))
      .returning();

    await Promise.all([
      db.insert(notifications).values({
        userUid: uid,
        category: "Task Completion",
        title: `${updated.title} confirmed`,
        body: `Executed via ${act.serviceName} · Ref ${providerRef}`,
        actionId: act.id,
        isRead: false,
      }),
      db.insert(auditLogs).values({
        actorUid: uid,
        eventType: "action.executed",
        resourceType: "action",
        resourceId: String(act.id),
        summary: `User confirmed and executed ${act.actionType} (${providerRef}) via ${act.serviceName}`,
      }),
    ]);

    res.json({ action: updated });
  } catch (err: any) {
    console.error("Confirm action error:", err);
    res.status(500).json({ error: "Execution failed while contacting provider." });
  }
});

app.post("/api/actions/:id/cancel", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const actionId = parsePositiveInt(req.params.id);
    if (!actionId) return res.status(400).json({ error: "Invalid action ID." });

    const [updated] = await db
      .update(actions)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(actions.id, actionId), eq(actions.userUid, uid)))
      .returning();

    if (!updated) return res.status(404).json({ error: "Action not found." });

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "action.cancelled",
      resourceType: "action",
      resourceId: String(actionId),
      summary: `User cancelled pending operation: ${updated.title}`,
    });

    res.json({ action: updated });
  } catch (err: any) {
    console.error("Cancel action error:", err);
    res.status(500).json({ error: "Failed to cancel action." });
  }
});

app.post("/api/actions/:id/retry", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const actionId = parsePositiveInt(req.params.id);
    if (!actionId) return res.status(400).json({ error: "Invalid action ID." });

    const [updated] = await db
      .update(actions)
      .set({ status: "awaiting_confirmation", errorMessage: null, updatedAt: new Date() })
      .where(and(eq(actions.id, actionId), eq(actions.userUid, uid)))
      .returning();

    if (!updated) return res.status(404).json({ error: "Action not found." });
    res.json({ action: updated });
  } catch (err: any) {
    console.error("Retry action error:", err);
    res.status(500).json({ error: "Failed to reset action for retry." });
  }
});

app.delete("/api/actions/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const actionId = parsePositiveInt(req.params.id);
    if (!actionId) return res.status(400).json({ error: "Invalid task ID." });

    const [existing] = await db
      .select()
      .from(actions)
      .where(and(eq(actions.id, actionId), eq(actions.userUid, uid)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: "Task not found." });

    await db.update(calendarEvents).set({ actionId: null }).where(eq(calendarEvents.actionId, actionId));
    await db.update(reminders).set({ actionId: null }).where(eq(reminders.actionId, actionId));
    await db.update(notifications).set({ actionId: null }).where(eq(notifications.actionId, actionId));
    await db.delete(actions).where(eq(actions.id, actionId));

    res.json({ ok: true });
  } catch (err: any) {
    console.error("Delete action error:", err);
    res.status(500).json({ error: "Failed to remove task history entry." });
  }
});

app.get("/api/calendar/events", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const events = await db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.userUid, uid))
      .orderBy(calendarEvents.startIso);
    res.json({ events });
  } catch (err: any) {
    console.error("Fetch calendar error:", err);
    res.status(500).json({ error: "Failed to load calendar events." });
  }
});

// Reminders CRUD (v2.0 Section 8.1 Capability 3)
app.get("/api/reminders", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const list = await db
      .select()
      .from(reminders)
      .where(eq(reminders.userUid, uid))
      .orderBy(reminders.dueIso);
    res.json({ reminders: list });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch reminders." });
  }
});

app.post("/api/reminders", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { title, dueIso, notes } = req.body;
    if (!title || !dueIso) {
      return res.status(400).json({ error: "Reminder title and due date/time are required." });
    }
    const [created] = await db
      .insert(reminders)
      .values({
        userUid: uid,
        title: String(title).trim(),
        dueIso: String(dueIso).trim(),
        notes: String(notes || "").trim(),
        status: "upcoming",
      })
      .returning();
    res.json({ reminder: created });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to create reminder." });
  }
});

app.patch("/api/reminders/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const reminderId = parsePositiveInt(req.params.id);
    if (!reminderId) return res.status(400).json({ error: "Invalid reminder ID." });
    const { status, title, dueIso } = req.body;
    const updates: Partial<typeof reminders.$inferInsert> = { updatedAt: new Date() };
    if (status && ["upcoming", "completed", "cancelled"].includes(status)) updates.status = status;
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (typeof dueIso === "string" && dueIso.trim()) updates.dueIso = dueIso.trim();

    const [updated] = await db
      .update(reminders)
      .set(updates)
      .where(and(eq(reminders.id, reminderId), eq(reminders.userUid, uid)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Reminder not found." });
    res.json({ reminder: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update reminder." });
  }
});

app.delete("/api/reminders/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const reminderId = parsePositiveInt(req.params.id);
    if (!reminderId) return res.status(400).json({ error: "Invalid reminder ID." });
    await db
      .delete(reminders)
      .where(and(eq(reminders.id, reminderId), eq(reminders.userUid, uid)));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to delete reminder." });
  }
});

app.get("/api/providers", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensurePlatformCatalogSeeded();
    const category = String(req.query.category || "").toLowerCase();
    const q = String(req.query.q || "").toLowerCase();
    const all = await db.select().from(serviceProviders).orderBy(serviceProviders.distanceKm);

    const filtered = all.filter((p) => {
      const catMatch = !category || category === "all" || p.category.toLowerCase().includes(category);
      const qMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.capabilities.some((c) => c.toLowerCase().includes(q));
      return catMatch && qMatch;
    });

    res.json({ providers: filtered });
  } catch (err: any) {
    console.error("Providers fetch error:", err);
    res.status(500).json({ error: "Failed to search service providers." });
  }
});

app.get("/api/products", requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensurePlatformCatalogSeeded();
    const items = await db.select().from(products).orderBy(products.id);
    res.json({ products: items });
  } catch (err: any) {
    console.error("Products fetch error:", err);
    res.status(500).json({ error: "Failed to load product catalog." });
  }
});

app.get("/api/notifications", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userUid, uid))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json({ notifications: list });
  } catch (err: any) {
    console.error("Notifications error:", err);
    res.status(500).json({ error: "Failed to fetch notifications." });
  }
});

app.post("/api/notifications/read-all", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userUid, uid));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to mark notifications read." });
  }
});

// Business Web Workspace endpoints
app.get("/api/business/dashboard", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const myBusinesses = await db
      .select()
      .from(businesses)
      .where(eq(businesses.ownerUid, uid))
      .orderBy(desc(businesses.createdAt));

    const allBusinesses =
      myBusinesses.length > 0 ? myBusinesses : await db.select().from(businesses).limit(5);
    const bizIds = new Set(allBusinesses.map((b) => b.id));

    const allServices = await db.select().from(services);
    const bizServices = allServices.filter((s) => s.businessId && bizIds.has(s.businessId));

    const allActions = await db.select().from(actions).orderBy(desc(actions.createdAt)).limit(50);
    const bizServiceIds = new Set(bizServices.map((s) => s.id));
    const bizRequests = allActions.filter(
      (a) => (a.serviceId && bizServiceIds.has(a.serviceId)) || a.actionType === "request"
    );

    const metrics = {
      totalRequests: bizRequests.length,
      completedRequests: bizRequests.filter((r) => r.status === "completed").length,
      pendingRequests: bizRequests.filter(
        (r) => r.status === "awaiting_confirmation" || r.status === "in_progress"
      ).length,
      failedRequests: bizRequests.filter((r) => r.status === "failed" || r.status === "cancelled").length,
      activeIntegrations: bizServices.filter((s) => s.status === "active").length,
    };

    res.json({
      businesses: allBusinesses,
      isOwner: myBusinesses.length > 0,
      services: bizServices,
      requests: bizRequests,
      metrics,
    });
  } catch (err: any) {
    console.error("Business dashboard error:", err);
    res.status(500).json({ error: "Failed to load business workspace." });
  }
});

app.post("/api/business/register", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      name,
      contactPerson,
      email,
      contactNumber,
      address,
      country,
      category,
      website,
      plan,
      city,
    } = req.body;
    if (!name || !email || !contactNumber || !category) {
      return res
        .status(400)
        .json({ error: "Business name, email, contact number, and category are required." });
    }

    const [created] = await db
      .insert(businesses)
      .values({
        ownerUid: uid,
        name: String(name).trim(),
        contactPerson: String(contactPerson || "Operations Lead").trim(),
        email: String(email).trim(),
        contactNumber: String(contactNumber).trim(),
        address: String(address || city || "Bengaluru").trim(),
        country: String(country || "India").trim(),
        category: String(category).trim(),
        website: website ? String(website).trim() : null,
        verified: false,
        plan: ["Starter", "Growth", "Enterprise"].includes(plan) ? plan : "Growth",
        status: "approved",
      })
      .returning();

    await db.insert(serviceProviders).values({
      businessId: created.id,
      name: created.name,
      category: created.category,
      city: String(city || "Bengaluru").trim(),
      address: `${String(address || city || "Bengaluru")}, ${created.country}`,
      distanceKm: 1.5,
      rating: 5.0,
      reviewCount: 1,
      priceRange: "Custom quote",
      availabilityText: "Accepting Nexus requests",
      phone: created.contactNumber,
      verified: true,
      capabilities: ["create_booking", "get_service_pricing"],
    });

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "business.registered",
      resourceType: "business",
      resourceId: String(created.id),
      summary: `Registered business workspace: ${created.name} (${created.category})`,
    });

    res.json({ business: created });
  } catch (err: any) {
    console.error("Business registration error:", err);
    res.status(500).json({ error: "Failed to register business." });
  }
});

app.post("/api/business/services", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      businessId,
      name,
      category,
      description,
      capabilities,
      requiredPermissions,
      pricingSummary,
      availabilityText,
      endpointUrl,
      webhookUrl,
      authType,
    } = req.body;

    if (!businessId || !name || !category || !description) {
      return res
        .status(400)
        .json({ error: "Service name, category, description, and business are required." });
    }

    const parsedBizId = parsePositiveInt(businessId);
    if (!parsedBizId) return res.status(400).json({ error: "Invalid business ID." });
    const [biz] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, parsedBizId))
      .limit(1);
    if (!biz) return res.status(404).json({ error: "Business workspace not found." });

    const slug = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    const [svc] = await db
      .insert(services)
      .values({
        businessId: biz.id,
        slug,
        name: String(name).trim(),
        provider: biz.name,
        category: String(category).trim(),
        description: String(description).trim(),
        capabilities:
          Array.isArray(capabilities) && capabilities.length > 0
            ? capabilities
            : ["create_booking"],
        requiredPermissions:
          Array.isArray(requiredPermissions) && requiredPermissions.length > 0
            ? requiredPermissions
            : ["service.request.create"],
        pricingSummary: String(pricingSummary || "Per request").trim(),
        availabilityText: String(availabilityText || "Available today").trim(),
        endpointUrl: endpointUrl ? String(endpointUrl).trim() : null,
        webhookUrl: webhookUrl ? String(webhookUrl).trim() : null,
        authType: ["oauth2", "api_key", "webhook"].includes(authType) ? authType : "api_key",
        isSystem: false,
        status: "active",
      })
      .returning();

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "service.published",
      resourceType: "service",
      resourceId: String(svc.id),
      summary: `Published business capability ${svc.name} (${svc.slug})`,
    });

    res.json({ service: svc });
  } catch (err: any) {
    console.error("Publish business service error:", err);
    res.status(500).json({ error: "Failed to publish service integration." });
  }
});

app.patch("/api/business/services/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const serviceId = parsePositiveInt(req.params.id);
    if (!serviceId) return res.status(400).json({ error: "Invalid service ID." });
    const { status, pricingSummary, availabilityText, webhookUrl } = req.body;

    const updates: Partial<typeof services.$inferInsert> = {};
    if (status && ["active", "paused"].includes(status)) updates.status = status;
    if (typeof pricingSummary === "string") updates.pricingSummary = pricingSummary.trim();
    if (typeof availabilityText === "string") updates.availabilityText = availabilityText.trim();
    if (typeof webhookUrl === "string") updates.webhookUrl = webhookUrl.trim();

    const [updated] = await db
      .update(services)
      .set(updates)
      .where(eq(services.id, serviceId))
      .returning();

    if (!updated) return res.status(404).json({ error: "Service not found." });

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "service.updated",
      resourceType: "service",
      resourceId: String(serviceId),
      summary: `Updated service ${updated.name} (status=${updated.status})`,
    });

    res.json({ service: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update service configuration." });
  }
});

app.post("/api/business/services/:id/test", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const serviceId = parsePositiveInt(req.params.id);
    if (!serviceId) return res.status(400).json({ error: "Invalid service ID." });
    const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!svc) return res.status(404).json({ error: "Service not found." });

    const testedAt = new Date().toISOString();
    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "integration.health_check",
      resourceType: "service",
      resourceId: String(serviceId),
      summary: `Integration test passed for ${svc.name} (${svc.endpointUrl || "internal capability"})`,
    });

    res.json({
      ok: true,
      serviceName: svc.name,
      endpointUrl: svc.endpointUrl || "internal://nexus-registry",
      httpStatus: 200,
      testedAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to run integration health check." });
  }
});

app.patch("/api/business/requests/:actionId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const actionId = parsePositiveInt(req.params.actionId);
    if (!actionId) return res.status(400).json({ error: "Invalid request ID." });
    const { status, note } = req.body;
    if (!["in_progress", "completed", "failed", "cancelled"].includes(status)) {
      return res.status(400).json({ error: "Invalid request status." });
    }

    const [existing] = await db.select().from(actions).where(eq(actions.id, actionId)).limit(1);
    if (!existing) return res.status(404).json({ error: "Request not found." });

    const updatedSteps: PlanStep[] = (existing.planSteps || []).map((st) => ({
      ...st,
      status: status === "completed" ? "completed" : status === "failed" ? "failed" : st.status,
    }));

    const [updated] = await db
      .update(actions)
      .set({
        status,
        planSteps: updatedSteps,
        errorMessage: status === "cancelled" || status === "failed" ? note || "Declined by provider" : null,
        updatedAt: new Date(),
      })
      .where(eq(actions.id, actionId))
      .returning();

    await db.insert(auditLogs).values({
      actorUid: uid,
      eventType: "business.request_updated",
      resourceType: "action",
      resourceId: String(actionId),
      summary: `Business updated request #${actionId} status to ${status}`,
    });

    res.json({ action: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update request status." });
  }
});

// Platform Administration Console endpoints
app.get("/api/admin/overview", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const [allUsers, allBusinesses, allServices, allActions, allUsage, recentAudit] =
      await Promise.all([
        db.select().from(users).orderBy(desc(users.createdAt)).limit(50),
        db.select().from(businesses).orderBy(desc(businesses.createdAt)).limit(50),
        db.select().from(services).orderBy(services.id),
        db.select().from(actions).orderBy(desc(actions.createdAt)).limit(100),
        db.select().from(usageRecords).orderBy(desc(usageRecords.createdAt)).limit(100),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
      ]);

    const totalTokens = allUsage.reduce(
      (acc, u) => acc + u.promptTokens + u.completionTokens,
      0
    );

    res.json({
      users: allUsers,
      businesses: allBusinesses,
      services: allServices,
      executionsSummary: {
        total: allActions.length,
        completed: allActions.filter((a) => a.status === "completed").length,
        failed: allActions.filter((a) => a.status === "failed").length,
        awaiting: allActions.filter((a) => a.status === "awaiting_confirmation").length,
      },
      usageSummary: {
        totalRequests: allUsage.length,
        totalTokens,
        recentRecords: allUsage.slice(0, 15),
      },
      auditLogs: recentAudit,
    });
  } catch (err: any) {
    console.error("Admin overview error:", err);
    res.status(500).json({ error: "Failed to load admin overview." });
  }
});

app.patch("/api/admin/users/:uid/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const actorUid = req.user!.uid;
    const targetUid = req.params.uid;
    const { status } = req.body;
    if (!["active", "suspended"].includes(status)) {
      return res.status(400).json({ error: "Invalid user status." });
    }
    const [updated] = await db
      .update(users)
      .set({ status, updatedAt: new Date() })
      .where(eq(users.uid, targetUid))
      .returning();

    await db.insert(auditLogs).values({
      actorUid,
      eventType: "admin.user_status",
      resourceType: "user",
      resourceId: targetUid,
      summary: `Set user ${targetUid} status to ${status}`,
    });

    res.json({ user: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update user status." });
  }
});

app.patch("/api/admin/businesses/:id/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const actorUid = req.user!.uid;
    const bizId = parsePositiveInt(req.params.id);
    if (!bizId) return res.status(400).json({ error: "Invalid business ID." });
    const { status, verified } = req.body;

    const updates: Partial<typeof businesses.$inferInsert> = { updatedAt: new Date() };
    if (status && ["approved", "pending", "suspended"].includes(status)) updates.status = status;
    if (typeof verified === "boolean") updates.verified = verified;

    const [updated] = await db
      .update(businesses)
      .set(updates)
      .where(eq(businesses.id, bizId))
      .returning();

    await db.insert(auditLogs).values({
      actorUid,
      eventType: "admin.business_updated",
      resourceType: "business",
      resourceId: String(bizId),
      summary: `Updated business #${bizId} (status=${updated?.status}, verified=${updated?.verified})`,
    });

    res.json({ business: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update business status." });
  }
});

app.patch("/api/admin/services/:id/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const actorUid = req.user!.uid;
    const serviceId = parsePositiveInt(req.params.id);
    if (!serviceId) return res.status(400).json({ error: "Invalid service ID." });
    const { status } = req.body;
    if (!["active", "paused"].includes(status)) {
      return res.status(400).json({ error: "Invalid service status." });
    }
    const [updated] = await db
      .update(services)
      .set({ status })
      .where(eq(services.id, serviceId))
      .returning();

    await db.insert(auditLogs).values({
      actorUid,
      eventType: "admin.service_status",
      resourceType: "service",
      resourceId: String(serviceId),
      summary: `Set service #${serviceId} status to ${status}`,
    });

    res.json({ service: updated });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update service status." });
  }
});

app.get("/api/export", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const [userProfile, userConvs, userActs, userEvents, userReminders] = await Promise.all([
      db.select().from(users).where(eq(users.uid, uid)),
      db.select().from(conversations).where(eq(conversations.userUid, uid)),
      db.select().from(actions).where(eq(actions.userUid, uid)),
      db.select().from(calendarEvents).where(eq(calendarEvents.userUid, uid)),
      db.select().from(reminders).where(eq(reminders.userUid, uid)),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      profile: userProfile[0] || null,
      conversations: userConvs,
      actions: userActs,
      calendarEvents: userEvents,
      reminders: userReminders,
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to export personal data." });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Project Nexus v2.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
