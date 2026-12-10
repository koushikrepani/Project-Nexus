import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export interface PlanStep {
  stepNumber: number;
  title: string;
  capability: string;
  status: "pending" | "completed" | "failed" | "awaiting_approval";
}

export interface NotificationPrefs {
  inApp: boolean;
  email: boolean;
  reminders: boolean;
}

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default("Nexus User"),
  phone: text("phone").default(""),
  avatarUrl: text("avatar_url"),
  role: text("role").notNull().default("consumer"),
  plan: text("plan").notNull().default("Free"),
  country: text("country").notNull().default("India"),
  locationCity: text("location_city").notNull().default("Bengaluru"),
  timeZone: text("time_zone").notNull().default("Asia/Kolkata"),
  language: text("language").notNull().default("English (US)"),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  interests: jsonb("interests").$type<string[]>().notNull().default([]),
  notificationPrefs: jsonb("notification_prefs")
    .$type<NotificationPrefs>()
    .notNull()
    .default({ inApp: true, email: true, reminders: true }),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const businesses = pgTable("businesses", {
  id: serial("id").primaryKey(),
  ownerUid: text("owner_uid").notNull(),
  name: text("name").notNull(),
  contactPerson: text("contact_person").notNull().default("Operations Lead"),
  email: text("email").notNull(),
  contactNumber: text("contact_number").notNull(),
  address: text("address").notNull().default("Primary Business Address"),
  country: text("country").notNull().default("India"),
  category: text("category").notNull(),
  website: text("website"),
  verified: boolean("verified").notNull().default(false),
  plan: text("plan").notNull().default("Growth"),
  status: text("status").notNull().default("approved"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").references(() => businesses.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  provider: text("provider").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  requiredPermissions: jsonb("required_permissions").$type<string[]>().notNull().default([]),
  pricingSummary: text("pricing_summary").notNull().default("Included"),
  availabilityText: text("availability_text").notNull().default("24/7 API"),
  endpointUrl: text("endpoint_url"),
  webhookUrl: text("webhook_url"),
  authType: text("auth_type").notNull().default("oauth2"),
  isSystem: boolean("is_system").notNull().default(false),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userConnections = pgTable("user_connections", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  serviceId: integer("service_id")
    .references(() => services.id)
    .notNull(),
  status: text("status").notNull().default("connected"),
  grantedScopes: jsonb("granted_scopes").$type<string[]>().notNull().default([]),
  connectedAt: timestamp("connected_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  title: text("title").notNull(),
  primaryIntent: text("primary_intent").notNull().default("General"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id")
    .references(() => conversations.id)
    .notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  structuredPayload: jsonb("structured_payload").$type<Record<string, unknown> | null>(),
  attachmentName: text("attachment_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const actions = pgTable("actions", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  conversationId: integer("conversation_id").references(() => conversations.id),
  serviceId: integer("service_id").references(() => services.id),
  serviceName: text("service_name").notNull(),
  actionType: text("action_type").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  originalRequest: text("original_request").notNull().default(""),
  planSteps: jsonb("plan_steps").$type<PlanStep[]>().notNull().default([]),
  dataFreshness: text("data_freshness").notNull().default("verified"), // verified | estimated | unavailable
  params: jsonb("params").$type<Record<string, unknown>>().notNull().default({}),
  requiredScopes: jsonb("required_scopes").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("awaiting_confirmation"),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  providerRef: text("provider_ref"),
  resultPayload: jsonb("result_payload").$type<Record<string, unknown> | null>(),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const calendarEvents = pgTable("calendar_events", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  actionId: integer("action_id").references(() => actions.id),
  title: text("title").notNull(),
  startIso: text("start_iso").notNull(),
  endIso: text("end_iso").notNull(),
  participants: text("participants").notNull().default(""),
  location: text("location").notNull().default("Virtual"),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("confirmed"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reminders = pgTable("reminders", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  actionId: integer("action_id").references(() => actions.id),
  title: text("title").notNull(),
  dueIso: text("due_iso").notNull(),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("upcoming"), // upcoming | completed | cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const serviceProviders = pgTable("service_providers", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").references(() => businesses.id),
  name: text("name").notNull(),
  category: text("category").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  distanceKm: doublePrecision("distance_km").notNull().default(1.8),
  rating: doublePrecision("rating").notNull().default(4.8),
  reviewCount: integer("review_count").notNull().default(42),
  priceRange: text("price_range").notNull().default("$35 - $75"),
  availabilityText: text("availability_text").notNull().default("Available today"),
  phone: text("phone").notNull(),
  verified: boolean("verified").notNull().default(true),
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  priceUsd: integer("price_usd").notNull(),
  specs: jsonb("specs").$type<Record<string, string>>().notNull().default({}),
  imageUrl: text("image_url").notNull(),
  retailerName: text("retailer_name").notNull(),
  purchaseUrl: text("purchase_url").notNull(),
  rating: doublePrecision("rating").notNull().default(4.7),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  actionId: integer("action_id").references(() => actions.id),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const usageRecords = pgTable("usage_records", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull(),
  model: text("model").notNull(),
  intentCategory: text("intent_category").notNull(),
  promptTokens: integer("prompt_tokens").notNull().default(0),
  completionTokens: integer("completion_tokens").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorUid: text("actor_uid").notNull(),
  eventType: text("event_type").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id").notNull(),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const conversationsRelations = relations(conversations, ({ many }) => ({
  messages: many(messages),
  actions: many(actions),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const userConnectionsRelations = relations(userConnections, ({ one }) => ({
  service: one(services, {
    fields: [userConnections.serviceId],
    references: [services.id],
  }),
}));
