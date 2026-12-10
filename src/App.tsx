import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Building2,
  Compass,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Plug,
  Settings,
  Shield,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { auth, googleAuthProvider } from "./lib/firebase";
import { apiFetch } from "./lib/api";
import {
  ActionItem,
  CalendarEventItem,
  ConversationItem,
  MessageItem,
  NavTab,
  NexusUser,
  NotificationItem,
  RealtimeHighlightItem,
  ReminderItem,
  ServiceItem,
  ServiceProviderItem,
} from "./types/nexus";
import { AnimatedBackdrop } from "./components/AnimatedBackdrop";
import { AuthGate } from "./components/AuthGate";
import { DashboardView } from "./components/DashboardView";
import { InteractionView } from "./components/InteractionView";
import { DiscoverView } from "./components/DiscoverView";
import { ConnectionsView } from "./components/ConnectionsView";
import { ActivitiesView } from "./components/ActivitiesView";
import { BusinessView } from "./components/BusinessView";
import { AdminView } from "./components/AdminView";
import { SettingsView } from "./components/SettingsView";
import { MobileNavBar } from "./components/MobileNavBar";
import { OfflineIndicator } from "./components/PWAInstallButton";

const TOP_NAV: Array<{ id: NavTab; label: string }> = [
  { id: "dashboard", label: "Dashboard" },
  { id: "interaction", label: "Interaction" },
  { id: "discover", label: "Discover" },
  { id: "connections", label: "Connections" },
  { id: "activities", label: "Activities" },
];

const SIDEBAR_ITEMS: Array<{ id: NavTab; label: string; icon: any; section: string }> = [
  { id: "dashboard", label: "Home Dashboard", icon: LayoutDashboard, section: "Consumer" },
  { id: "interaction", label: "Interaction", icon: MessageSquare, section: "Consumer" },
  { id: "discover", label: "Service Discovery", icon: Compass, section: "Consumer" },
  { id: "connections", label: "Connections", icon: Plug, section: "Consumer" },
  { id: "activities", label: "Activities", icon: Activity, section: "Consumer" },
  { id: "business", label: "Business Studio", icon: Building2, section: "Ecosystem" },
  { id: "admin", label: "Admin Console", icon: Shield, section: "Governance" },
  { id: "settings", label: "Settings & Privacy", icon: Settings, section: "Governance" },
];

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = window.localStorage.getItem("nexus_theme");
    return saved ? saved === "dark" : true;
  });

  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [nexusUser, setNexusUser] = useState<NexusUser | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [providers, setProviders] = useState<ServiceProviderItem[]>([]);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [orchestrating, setOrchestrating] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    window.localStorage.setItem("nexus_theme", isDark ? "dark" : "light");
  }, [isDark]);

  const loadWorkspaceData = async (fbUser: User) => {
    const boot = await apiFetch<{
      user: NexusUser;
      notifications: NotificationItem[];
      reminders?: ReminderItem[];
    }>(fbUser, "/api/auth/bootstrap", { method: "POST" });

    setNexusUser(boot.user);
    setNotifications(boot.notifications);
    if (boot.reminders) setReminders(boot.reminders);

    const [svcRes, actRes, evRes, convRes, provRes, remRes] = await Promise.all([
      apiFetch<{ services: ServiceItem[] }>(fbUser, "/api/services"),
      apiFetch<{ actions: ActionItem[] }>(fbUser, "/api/actions"),
      apiFetch<{ events: CalendarEventItem[] }>(fbUser, "/api/calendar/events"),
      apiFetch<{ conversations: ConversationItem[] }>(fbUser, "/api/interactions"),
      apiFetch<{ providers: ServiceProviderItem[] }>(fbUser, "/api/providers"),
      apiFetch<{ reminders: ReminderItem[] }>(fbUser, "/api/reminders"),
    ]);

    setServices(svcRes.services);
    setActions(actRes.actions);
    setEvents(evRes.events);
    setConversations(convRes.conversations);
    setProviders(provRes.providers);
    setReminders(remRes.reminders);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          await loadWorkspaceData(fbUser);
        } catch (err: any) {
          setGlobalError(err.message || "Failed to load workspace.");
        }
      } else {
        setNexusUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      setAuthError(err?.message || "Google sign-in was cancelled or blocked.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab("dashboard");
    setMessages([]);
    setActiveConversationId(null);
  };

  const handleSelectConversation = async (id: number | null) => {
    if (!id || !Number.isSafeInteger(Number(id)) || Number(id) <= 0 || !firebaseUser) {
      setActiveConversationId(null);
      setMessages([]);
      return;
    }
    const validId = Number(id);
    setActiveConversationId(validId);
    try {
      const detail = await apiFetch<{ messages: MessageItem[] }>(
        firebaseUser,
        `/api/interactions/${validId}`
      );
      setMessages(detail.messages);
    } catch (err: any) {
      toast.error(err?.message || "Unable to load conversation.");
    }
  };

  const handleDeleteConversation = async (id: number) => {
    if (!firebaseUser || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) return;
    try {
      await apiFetch(firebaseUser, `/api/interactions/${id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
      toast.success("Conversation removed");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete conversation.");
    }
  };

  const handleSendMessage = async (
    text: string,
    attachment?: { mimeType: string; dataBase64: string; name: string }
  ) => {
    if (!firebaseUser) return;
    setGlobalError(null);
    setOrchestrating(true);
    const tempId = Date.now();
    try {
      const tempUserMsg: MessageItem = {
        id: tempId,
        conversationId: activeConversationId || 0,
        role: "user",
        content: text,
        structuredPayload: null,
        attachmentName: attachment?.name || null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMsg]);

      const res = await apiFetch<{
        conversationId: number;
        assistantMessage: MessageItem;
        createdAction: ActionItem | null;
      }>(firebaseUser, "/api/ai/orchestrate", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          conversationId: activeConversationId,
          cityOverride: nexusUser?.locationCity,
          attachment,
        }),
      });

      const validConvId = Number(res.conversationId);
      if (Number.isSafeInteger(validConvId) && validConvId > 0) {
        setActiveConversationId(validConvId);
        const [detail, convRes, actRes] = await Promise.all([
          apiFetch<{ messages: MessageItem[] }>(
            firebaseUser,
            `/api/interactions/${validConvId}`
          ),
          apiFetch<{ conversations: ConversationItem[] }>(firebaseUser, "/api/interactions"),
          apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions"),
        ]);
        setMessages(detail.messages);
        setConversations(convRes.conversations);
        setActions(actRes.actions);
      }
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      const msg = err.message || "AI orchestration failed.";
      setGlobalError(msg);
      toast.error(msg);
    } finally {
      setOrchestrating(false);
    }
  };

  const handleQuickPrompt = async (promptText: string) => {
    setActiveConversationId(null);
    setMessages([]);
    setActiveTab("interaction");
    await handleSendMessage(promptText);
  };

  const handleConfirmAction = async (
    actionId: number,
    overrideParams?: Record<string, unknown>
  ) => {
    if (!firebaseUser) return;
    setGlobalError(null);
    try {
      await apiFetch(firebaseUser, `/api/actions/${actionId}/confirm`, {
        method: "POST",
        body: JSON.stringify({ overrideParams }),
      });
      const [actRes, evRes, remRes, notifRes] = await Promise.all([
        apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions"),
        apiFetch<{ events: CalendarEventItem[] }>(firebaseUser, "/api/calendar/events"),
        apiFetch<{ reminders: ReminderItem[] }>(firebaseUser, "/api/reminders"),
        apiFetch<{ notifications: NotificationItem[] }>(firebaseUser, "/api/notifications"),
      ]);
      setActions(actRes.actions);
      setEvents(evRes.events);
      setReminders(remRes.reminders);
      setNotifications(notifRes.notifications);
      toast.success("Action confirmed and executed");
    } catch (err: any) {
      const msg = err?.message || "Failed to execute action.";
      setGlobalError(msg);
      if (msg.toLowerCase().includes("connect") || msg.toLowerCase().includes("authorization")) {
        toast.error(msg, {
          action: {
            label: "Connections",
            onClick: () => setActiveTab("connections"),
          },
        });
      } else {
        toast.error(msg);
      }
    }
  };

  const handleCancelAction = async (actionId: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/actions/${actionId}/cancel`, { method: "POST" });
      const actRes = await apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions");
      setActions(actRes.actions);
      toast.info("Action cancelled");
    } catch (err: any) {
      toast.error(err?.message || "Failed to cancel action.");
    }
  };

  const handleRetryAction = async (actionId: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/actions/${actionId}/retry`, { method: "POST" });
      const actRes = await apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions");
      setActions(actRes.actions);
      toast.info("Action reset for confirmation");
    } catch (err: any) {
      toast.error(err?.message || "Failed to retry action.");
    }
  };

  const handleDeleteAction = async (actionId: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/actions/${actionId}`, { method: "DELETE" });
      setActions((prev) => prev.filter((a) => a.id !== actionId));
      toast.success("Task removed from history");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete task.");
    }
  };

  const handleCreateReminder = async (title: string, dueIso: string) => {
    if (!firebaseUser) return;
    const res = await apiFetch<{ reminder: ReminderItem }>(firebaseUser, "/api/reminders", {
      method: "POST",
      body: JSON.stringify({ title, dueIso }),
    });
    setReminders((prev) => [...prev, res.reminder]);
    toast.success("Reminder added");
  };

  const handleToggleReminder = async (
    id: number,
    status: "upcoming" | "completed" | "cancelled"
  ) => {
    if (!firebaseUser) return;
    try {
      const res = await apiFetch<{ reminder: ReminderItem }>(firebaseUser, `/api/reminders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setReminders((prev) => prev.map((r) => (r.id === id ? res.reminder : r)));
      toast.success(status === "completed" ? "Reminder completed" : "Reminder updated");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update reminder.");
    }
  };

  const handleDeleteReminder = async (id: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/reminders/${id}`, { method: "DELETE" });
      setReminders((prev) => prev.filter((r) => r.id !== id));
      toast.success("Reminder deleted");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete reminder.");
    }
  };

  const handleConnectService = async (serviceId: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/services/${serviceId}/connect`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      const [svcRes, notifRes] = await Promise.all([
        apiFetch<{ services: ServiceItem[] }>(firebaseUser, "/api/services"),
        apiFetch<{ notifications: NotificationItem[] }>(firebaseUser, "/api/notifications"),
      ]);
      setServices(svcRes.services);
      setNotifications(notifRes.notifications);
      toast.success("Service permissions granted");
    } catch (err: any) {
      toast.error(err?.message || "Failed to connect service.");
    }
  };

  const handleDisconnectService = async (serviceId: number) => {
    if (!firebaseUser) return;
    try {
      await apiFetch(firebaseUser, `/api/connections/${serviceId}`, { method: "DELETE" });
      const svcRes = await apiFetch<{ services: ServiceItem[] }>(firebaseUser, "/api/services");
      setServices(svcRes.services);
      toast.info("Service disconnected");
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke connection.");
    }
  };

  const handleCreateProviderRequest = async (provider: ServiceProviderItem) => {
    if (!firebaseUser) return;
    try {
      const localService = services.find((s) => s.slug === "nexus-maps-local");
      await apiFetch(firebaseUser, "/api/actions", {
        method: "POST",
        body: JSON.stringify({
          serviceId: localService?.id || null,
          serviceName: provider.name,
          actionType: "request",
          title: `Service Request: ${provider.name}`,
          summary: `${provider.category} in ${provider.city} · ${provider.availabilityText} · ${provider.priceRange}`,
          params: {
            providerId: provider.id,
            phone: provider.phone,
            address: provider.address,
          },
          requiredScopes: ["location.read", "service.request.create"],
          conversationId: activeConversationId,
        }),
      });
      const actRes = await apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions");
      setActions(actRes.actions);
      toast.success(`Prepared booking request for ${provider.name}`);
      setActiveTab("activities");
    } catch (err: any) {
      toast.error(err?.message || "Failed to prepare provider request.");
    }
  };

  const handleCreateRealtimeRequest = async (item: RealtimeHighlightItem) => {
    if (!firebaseUser) return;
    try {
      const localService = services.find((s) => s.slug === "nexus-maps-local");
      await apiFetch(firebaseUser, "/api/actions", {
        method: "POST",
        body: JSON.stringify({
          serviceId: localService?.id || null,
          serviceName: item.title,
          actionType: "request",
          title: `Follow-up: ${item.title}`,
          summary: `${item.category} · ${item.metric} · ${item.detail}`,
          params: {
            location: item.location,
            url: item.url,
            metric: item.metric,
          },
          requiredScopes: ["service.request.create"],
          conversationId: activeConversationId,
        }),
      });
      const actRes = await apiFetch<{ actions: ActionItem[] }>(firebaseUser, "/api/actions");
      setActions(actRes.actions);
      toast.success(`Saved "${item.title}" to Activities for confirmation`);
      setActiveTab("activities");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save request.");
    }
  };

  const handleUpdateCity = async (city: string) => {
    if (!firebaseUser) return;
    try {
      const res = await apiFetch<{ user: NexusUser }>(firebaseUser, "/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ locationCity: city }),
      });
      setNexusUser(res.user);
      toast.success(`Location set to ${city}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update city.");
    }
  };

  const handleCompleteOnboarding = async (
    city: string,
    country: string,
    timeZone: string
  ) => {
    if (!firebaseUser) return;
    const res = await apiFetch<{ user: NexusUser }>(firebaseUser, "/api/profile", {
      method: "PATCH",
      body: JSON.stringify({
        locationCity: city,
        country,
        timeZone,
        onboardingCompleted: true,
      }),
    });
    setNexusUser(res.user);
    toast.success("Workspace preferences saved");
  };

  if (!authReady) {
    return (
      <div className="relative min-h-screen bg-background flex items-center justify-center text-sm text-muted-foreground">
        <AnimatedBackdrop />
        <span className="relative z-10">Initializing Project Nexus...</span>
      </div>
    );
  }

  if (!firebaseUser || !nexusUser) {
    return (
      <>
        <AuthGate
          onSignIn={handleSignIn}
          loading={authLoading}
          error={authError}
          isDark={isDark}
          onToggleTheme={() => setIsDark((v) => !v)}
        />
        <Toaster position="bottom-right" />
      </>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const pendingActionsCount = actions.filter((a) => a.status === "awaiting_confirmation").length;

  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col">
      <AnimatedBackdrop />
      <Toaster position="bottom-right" mobileOffset={{ bottom: 80 }} />
      <OfflineIndicator />

      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="h-14 md:h-16 bg-background/75 backdrop-blur-xl border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8 sticky top-0 z-30">
        <button
          onClick={() => setActiveTab("dashboard")}
          className="font-display text-lg font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0 cursor-pointer"
        >
          Project Nexus
        </button>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
          {TOP_NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nexus-top-nav-underline"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute left-0 right-0 bottom-0 h-0.5 bg-primary rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <Button
            onClick={() => {
              setActiveConversationId(null);
              setMessages([]);
              setActiveTab("interaction");
            }}
            className="px-4 h-9 cursor-pointer whitespace-nowrap shrink-0"
          >
            New Interaction
          </Button>
        </div>
      </header>

      <div className="relative z-10 flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* Sidebar Navigation */}
        <aside className="hidden md:flex w-60 shrink-0 border-r border-border bg-sidebar backdrop-blur-xl flex-col justify-between p-4">
          <div className="space-y-6">
            {(["Consumer", "Ecosystem", "Governance"] as const).map((section) => (
              <div key={section} className="space-y-1">
                <div className="px-3 text-xs font-medium text-muted-foreground pb-1">
                  {section}
                </div>
                {SIDEBAR_ITEMS.filter((i) => i.section === section).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === "settings" && unreadCount > 0 && (
                        <span className="text-xs font-mono text-primary tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDark((v) => !v)}
              className="w-full justify-between text-xs cursor-pointer"
            >
              <span>{isDark ? "Obsidian Dark" : "Pearl Light"}</span>
              {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </Button>

            <button
              onClick={() => setActiveTab("settings")}
              className="w-full flex items-center gap-3 px-1 py-1 rounded-lg hover:bg-muted/50 transition-colors text-left cursor-pointer"
            >
              <img
                src={nexusUser.avatarUrl || "/src/assets/images/avatar_nexus_user_1796819883895.jpg"}
                alt={nexusUser.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover bg-muted shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground truncate">
                  {nexusUser.displayName}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {nexusUser.plan} · {nexusUser.locationCity}
                </div>
              </div>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-8 lg:p-8 min-w-0">
            {globalError && (
              <div className="mb-6 p-4 bg-destructive/10 border border-destructive/30 rounded-xl text-sm text-destructive flex items-center justify-between gap-4">
                <span>{globalError}</span>
                <button
                  onClick={() => setGlobalError(null)}
                  className="text-xs underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === "dashboard" && (
                  <DashboardView
                    user={nexusUser}
                    services={services}
                    actions={actions}
                    events={events}
                    reminders={reminders}
                    onQuickPrompt={handleQuickPrompt}
                    onNavigate={setActiveTab}
                    onConfirmAction={handleConfirmAction}
                    onCompleteOnboarding={handleCompleteOnboarding}
                    onCreateReminder={handleCreateReminder}
                    onToggleReminder={handleToggleReminder}
                  />
                )}

                {activeTab === "interaction" && (
                  <InteractionView
                    conversations={conversations}
                    activeConversationId={activeConversationId}
                    messages={messages}
                    actions={actions}
                    services={services}
                    sending={orchestrating}
                    userCity={nexusUser.locationCity}
                    onSelectConversation={handleSelectConversation}
                    onDeleteConversation={handleDeleteConversation}
                    onSendMessage={handleSendMessage}
                    onConfirmAction={handleConfirmAction}
                    onCancelAction={handleCancelAction}
                    onConnectService={handleConnectService}
                    onCreateProviderRequest={handleCreateProviderRequest}
                    onCreateRealtimeRequest={handleCreateRealtimeRequest}
                  />
                )}

                {activeTab === "discover" && (
                  <DiscoverView
                    providers={providers}
                    services={services}
                    userCity={nexusUser.locationCity}
                    onUpdateCity={handleUpdateCity}
                    onRequestProvider={handleCreateProviderRequest}
                    onConnectService={handleConnectService}
                    onLiveSearchPrompt={handleQuickPrompt}
                  />
                )}

                {activeTab === "connections" && (
                  <ConnectionsView
                    services={services}
                    onConnect={handleConnectService}
                    onDisconnect={handleDisconnectService}
                  />
                )}

                {activeTab === "activities" && (
                  <ActivitiesView
                    actions={actions}
                    reminders={reminders}
                    onConfirm={handleConfirmAction}
                    onCancel={handleCancelAction}
                    onRetry={handleRetryAction}
                    onDeleteAction={handleDeleteAction}
                    onCreateReminder={handleCreateReminder}
                    onToggleReminder={handleToggleReminder}
                    onDeleteReminder={handleDeleteReminder}
                  />
                )}

                {activeTab === "business" && (
                  <BusinessView
                    firebaseUser={firebaseUser}
                    onCatalogUpdated={async () => {
                      const [svcRes, provRes] = await Promise.all([
                        apiFetch<{ services: ServiceItem[] }>(firebaseUser, "/api/services"),
                        apiFetch<{ providers: ServiceProviderItem[] }>(firebaseUser, "/api/providers"),
                      ]);
                      setServices(svcRes.services);
                      setProviders(provRes.providers);
                    }}
                  />
                )}

                {activeTab === "admin" && <AdminView firebaseUser={firebaseUser} />}

                {activeTab === "settings" && (
                  <SettingsView
                    firebaseUser={firebaseUser}
                    user={nexusUser}
                    notifications={notifications}
                    isDark={isDark}
                    onToggleTheme={() => setIsDark((v) => !v)}
                    onProfileUpdated={setNexusUser}
                    onMarkNotificationsRead={async () => {
                      try {
                        await apiFetch(firebaseUser, "/api/notifications/read-all", {
                          method: "POST",
                        });
                        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                        toast.success("All notifications marked read");
                      } catch (err: any) {
                        toast.error(err?.message || "Failed to mark notifications read.");
                      }
                    }}
                    onSignOut={handleSignOut}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <MobileNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingActionsCount={pendingActionsCount}
        unreadNotificationsCount={unreadCount}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        user={nexusUser}
      />
    </div>
  );
}
