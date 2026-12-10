export type NavTab =
  | "dashboard"
  | "interaction"
  | "discover"
  | "connections"
  | "activities"
  | "business"
  | "admin"
  | "settings";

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

export interface NexusUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  avatarUrl: string | null;
  role: string;
  plan: string;
  country: string;
  locationCity: string;
  timeZone: string;
  language: string;
  onboardingCompleted: boolean;
  interests: string[];
  notificationPrefs: NotificationPrefs;
  status: string;
}

export interface ServiceItem {
  id: number;
  businessId: number | null;
  slug: string;
  name: string;
  provider: string;
  category: string;
  description: string;
  capabilities: string[];
  requiredPermissions: string[];
  pricingSummary: string;
  availabilityText: string;
  endpointUrl: string | null;
  webhookUrl?: string | null;
  authType: string;
  isSystem: boolean;
  status: string;
  connectionStatus: "connected" | "disconnected" | "attention";
  grantedScopes: string[];
  connectedAt: string | null;
}

export interface ServiceProviderItem {
  id: number;
  businessId: number | null;
  name: string;
  category: string;
  city: string;
  address: string;
  distanceKm: number;
  rating: number;
  reviewCount: number;
  priceRange: string;
  availabilityText: string;
  phone: string;
  verified: boolean;
  capabilities: string[];
}

export interface ProductItem {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  priceUsd: number;
  specs: Record<string, string>;
  imageUrl: string;
  retailerName: string;
  purchaseUrl: string;
  rating: number;
}

export interface CalendarEventItem {
  id: number;
  title: string;
  startIso: string;
  endIso: string;
  participants: string;
  location: string;
  notes: string;
  status: string;
}

export interface ReminderItem {
  id: number;
  actionId: number | null;
  title: string;
  dueIso: string;
  notes: string;
  status: "upcoming" | "completed" | "cancelled";
  createdAt: string;
}

export interface ActionItem {
  id: number;
  userUid: string;
  conversationId: number | null;
  serviceId: number | null;
  serviceName: string;
  actionType: string;
  title: string;
  summary: string;
  originalRequest: string;
  planSteps: PlanStep[];
  dataFreshness: "verified" | "estimated" | "unavailable";
  params: Record<string, unknown>;
  requiredScopes: string[];
  status:
    | "draft"
    | "awaiting_confirmation"
    | "in_progress"
    | "completed"
    | "failed"
    | "cancelled";
  idempotencyKey: string;
  providerRef: string | null;
  resultPayload: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationItem {
  id: number;
  title: string;
  primaryIntent: string;
  createdAt: string;
  updatedAt: string;
}

export interface RealtimeHighlightItem {
  title: string;
  category: string;
  metric: string;
  detail: string;
  location: string;
  url: string;
}

export interface GroundingSourceItem {
  title: string;
  url: string;
}

export interface MessageStructuredPayload {
  intentCategory?: string;
  primaryIntent?: string;
  missingParameters?: string[];
  clarifyingQuestion?: string;
  dataFreshness?: "verified" | "estimated" | "unavailable";
  planSteps?: PlanStep[];
  responseType?: string;
  service?: {
    id: number;
    slug: string;
    name: string;
    provider: string;
    requiredPermissions: string[];
    isConnected: boolean;
  } | null;
  actionId?: number | null;
  providers?: ServiceProviderItem[];
  products?: ProductItem[];
  realtimeHighlights?: RealtimeHighlightItem[];
  groundingSources?: GroundingSourceItem[];
  calendarPreview?: CalendarEventItem[];
  suggestedQuickReplies?: string[];
}

export interface MessageItem {
  id: number;
  conversationId: number;
  role: "user" | "assistant" | "system";
  content: string;
  structuredPayload: MessageStructuredPayload | null;
  attachmentName: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  category: string;
  title: string;
  body: string;
  actionId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface BusinessItem {
  id: number;
  ownerUid: string;
  name: string;
  contactPerson: string;
  email: string;
  contactNumber: string;
  address: string;
  country: string;
  category: string;
  website: string | null;
  verified: boolean;
  plan: string;
  status: string;
  createdAt: string;
}
