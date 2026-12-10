import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CloudSun,
  Compass,
  Plane,
  Plus,
  Send,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ActionItem,
  CalendarEventItem,
  NavTab,
  NexusUser,
  ReminderItem,
  ServiceItem,
} from "../types/nexus";

interface DashboardViewProps {
  user: NexusUser;
  services: ServiceItem[];
  actions: ActionItem[];
  events: CalendarEventItem[];
  reminders: ReminderItem[];
  onQuickPrompt: (promptText: string) => void;
  onNavigate: (tab: NavTab) => void;
  onConfirmAction: (actionId: number) => Promise<void>;
  onCompleteOnboarding: (city: string, country: string, timeZone: string) => Promise<void>;
  onCreateReminder: (title: string, dueIso: string) => Promise<void>;
  onToggleReminder: (id: number, status: "upcoming" | "completed") => Promise<void>;
}

const SCENARIO_CARDS = [
  {
    title: "01. Airport Travel & Reminder",
    prompt:
      "I need to travel to the airport tomorrow morning. Find the best option, check the estimated cost, and remind me before I leave.",
    meta: "Live Search · Transit estimate & departure reminder",
    icon: Plane,
  },
  {
    title: "02. Live Weather & Daily Briefing",
    prompt:
      "Check today's real-time weather forecast in my city and remind me at 8 AM if I need an umbrella.",
    meta: "Live Forecast · Proactive reminder gate",
    icon: CloudSun,
  },
  {
    title: "03. Schedule Meeting Tomorrow",
    prompt: "Schedule a meeting tomorrow at 10 AM",
    meta: "Calendar Sync · Conflict check & approval gate",
    icon: Calendar,
  },
  {
    title: "04. Find Local Services Anywhere",
    prompt: "Find top-rated plumbers open today near me and compare pricing",
    meta: "Live Discovery · Ratings, pricing & request booking",
    icon: Compass,
  },
];

export function DashboardView({
  user,
  services,
  actions,
  events,
  reminders,
  onQuickPrompt,
  onNavigate,
  onConfirmAction,
  onCompleteOnboarding,
  onCreateReminder,
  onToggleReminder,
}: DashboardViewProps) {
  const [prompt, setPrompt] = useState("");
  const [cityInput, setCityInput] = useState(user.locationCity || "Bengaluru");
  const [countryInput, setCountryInput] = useState(user.country || "India");
  const [tzInput, setTzInput] = useState(user.timeZone || "Asia/Kolkata");
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [addingReminder, setAddingReminder] = useState(false);
  const [togglingRemId, setTogglingRemId] = useState<number | null>(null);

  const [newRemTitle, setNewRemTitle] = useState("");
  const [newRemDue, setNewRemDue] = useState(() => {
    const t = new Date(Date.now() + 86400000);
    return `${t.toISOString().slice(0, 10)}T09:00`;
  });

  const connectedCount = services.filter((s) => s.connectionStatus === "connected").length;
  const pendingActions = actions.filter((a) => a.status === "awaiting_confirmation");
  const completedCount = actions.filter((a) => a.status === "completed").length;
  const upcomingReminders = reminders.filter((r) => r.status === "upcoming");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    onQuickPrompt(prompt.trim());
    setPrompt("");
  };

  const handleSaveOnboarding = async () => {
    setSavingOnboarding(true);
    try {
      await onCompleteOnboarding(
        cityInput.trim() || "Bengaluru",
        countryInput.trim() || "India",
        tzInput
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to save workspace preferences.");
    } finally {
      setSavingOnboarding(false);
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRemTitle.trim() || addingReminder) return;
    setAddingReminder(true);
    try {
      await onCreateReminder(newRemTitle.trim(), newRemDue);
      setNewRemTitle("");
    } catch (err: any) {
      toast.error(err?.message || "Unable to create reminder.");
    } finally {
      setAddingReminder(false);
    }
  };

  return (
    <div className="space-y-8">
      {!user.onboardingCompleted && (
        <Card className="backdrop-blur-xl bg-card/85">
          <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                Finish workspace personalization
              </h2>
              <p className="text-xs text-muted-foreground">
                Confirm your city, country, and time zone for real-time local discovery and reminders.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="City"
                className="w-32 h-9"
              />
              <Input
                type="text"
                value={countryInput}
                onChange={(e) => setCountryInput(e.target.value)}
                placeholder="Country"
                className="w-28 h-9"
              />
              <Select value={tzInput} onValueChange={(v) => { if (v) setTzInput(v); }}>
                <SelectTrigger className="w-48 h-9 bg-background/70">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                  <SelectItem value="America/Los_Angeles">America/Los_Angeles (PT)</SelectItem>
                  <SelectItem value="America/New_York">America/New_York (ET)</SelectItem>
                  <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                  <SelectItem value="Asia/Singapore">Asia/Singapore (SGT)</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={handleSaveOnboarding}
                disabled={savingOnboarding}
                className="h-9 px-4 cursor-pointer"
              >
                {savingOnboarding ? "Saving..." : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Primary Interaction Command Deck */}
      <Card className="backdrop-blur-xl bg-card/85 border border-border/80 shadow-xl shadow-primary/5">
        <CardHeader className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
          <div>
            <p className="text-xs text-muted-foreground">
              {user.locationCity}, {user.country} · {user.timeZone} · {user.plan} Plan
            </p>
            <CardTitle className="font-display text-2xl lg:text-[30px] font-semibold text-foreground mt-1 tracking-tight text-balance">
              Welcome back, {user.displayName}
            </CardTitle>
            <CardDescription className="mt-1">
              Ask anything in natural language—live search results, local services, prices, schedules, and multi-step plans.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            onClick={() => onNavigate("interaction")}
            className="text-primary hover:text-primary px-2 gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
          >
            <span>Open full interaction workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-6 pt-2">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <Input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything: live flights, weather, restaurants open now, local repairs, product prices, or reminders..."
              className="flex-1 h-11 px-4 bg-background/65 text-sm"
            />
            <Button
              type="submit"
              disabled={!prompt.trim()}
              className="h-11 px-6 gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Orchestrate</span>
            </Button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SCENARIO_CARDS.map((card, index) => {
              const Icon = card.icon;
              return (
                <motion.button
                  key={card.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: index * 0.04 }}
                  whileHover={{ y: -2 }}
                  onClick={() => onQuickPrompt(card.prompt)}
                  className="text-left p-4 rounded-xl border border-border/80 bg-background/50 hover:border-primary/60 hover:bg-accent/50 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-semibold text-foreground leading-snug">
                      {card.title}
                    </span>
                    <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  </div>
                  <div className="text-xs text-muted-foreground">{card.meta}</div>
                </motion.button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 4-Column Interactive Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate("connections")}
          className="text-left cursor-pointer group"
        >
          <Card className="backdrop-blur-xl bg-card/80 py-5 transition-colors group-hover:border-primary/50">
            <CardContent className="px-5">
              <div className="text-xs text-muted-foreground">Connected Services</div>
              <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                {connectedCount} / {services.length}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          onClick={() => onNavigate("activities")}
          className="text-left cursor-pointer group"
        >
          <Card className="backdrop-blur-xl bg-card/80 py-5 transition-colors group-hover:border-primary/50">
            <CardContent className="px-5">
              <div className="text-xs text-muted-foreground">Awaiting Approval</div>
              <div className="text-2xl font-semibold text-amber-500 mt-2 font-mono tabular-nums">
                {pendingActions.length}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          onClick={() => onNavigate("activities")}
          className="text-left cursor-pointer group"
        >
          <Card className="backdrop-blur-xl bg-card/80 py-5 transition-colors group-hover:border-primary/50">
            <CardContent className="px-5">
              <div className="text-xs text-muted-foreground">Completed Tasks</div>
              <div className="text-2xl font-semibold text-emerald-500 mt-2 font-mono tabular-nums">
                {completedCount}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          onClick={() => onNavigate("activities")}
          className="text-left cursor-pointer group"
        >
          <Card className="backdrop-blur-xl bg-card/80 py-5 transition-colors group-hover:border-primary/50">
            <CardContent className="px-5">
              <div className="text-xs text-muted-foreground">Upcoming Reminders</div>
              <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                {upcomingReminders.length}
              </div>
            </CardContent>
          </Card>
        </button>
      </section>

      {/* Pending Approvals + Upcoming Reminders + Calendar Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 backdrop-blur-xl bg-card/85">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold">Pending Approval Queue</CardTitle>
            <Button
              variant="link"
              size="sm"
              onClick={() => onNavigate("activities")}
              className="text-xs px-0 h-auto cursor-pointer"
            >
              View all tasks
            </Button>
          </CardHeader>

          <CardContent>
            {pendingActions.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-border rounded-lg">
                <CheckCircle2 className="w-6 h-6 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium text-foreground">No pending approvals</p>
                <p className="text-xs text-muted-foreground">
                  Start an interaction above to prepare an action plan for authorization.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {pendingActions.slice(0, 4).map((act) => (
                  <div
                    key={act.id}
                    className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-amber-500 font-medium">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Awaiting Approval · {act.serviceName}</span>
                      </div>
                      <div className="text-sm font-semibold text-foreground truncate">
                        {act.title}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{act.summary}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={async () => {
                        setConfirmingId(act.id);
                        try {
                          await onConfirmAction(act.id);
                        } finally {
                          setConfirmingId(null);
                        }
                      }}
                      disabled={confirmingId === act.id}
                      className="px-3.5 cursor-pointer shrink-0"
                    >
                      {confirmingId === act.id ? "Executing..." : "Approve"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 backdrop-blur-xl bg-card/85">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <span>Upcoming Reminders</span>
            </CardTitle>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {upcomingReminders.length} open
            </span>
          </CardHeader>

          <CardContent className="space-y-4">
            <form onSubmit={handleAddReminder} className="flex gap-2">
              <Input
                type="text"
                value={newRemTitle}
                onChange={(e) => setNewRemTitle(e.target.value)}
                placeholder="Quick reminder..."
                className="flex-1 min-w-0 h-8 text-xs bg-background/60"
              />
              <Input
                type="datetime-local"
                value={newRemDue}
                onChange={(e) => setNewRemDue(e.target.value)}
                className="h-8 px-2 text-xs bg-background/60 w-36 font-mono"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!newRemTitle.trim() || addingReminder}
                className="h-8 w-8 cursor-pointer shrink-0"
                title="Add reminder"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </form>

            {upcomingReminders.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No upcoming reminders. Ask Nexus or add one above.
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {upcomingReminders.slice(0, 4).map((rem) => (
                  <div
                    key={rem.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{rem.title}</div>
                      <div className="text-xs text-muted-foreground font-mono tabular-nums">
                        {rem.dueIso.replace("T", " ").slice(0, 16)}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="icon-xs"
                      disabled={togglingRemId === rem.id}
                      onClick={async () => {
                        setTogglingRemId(rem.id);
                        try {
                          await onToggleReminder(rem.id, "completed");
                        } catch (err: any) {
                          toast.error(err?.message || "Failed to complete reminder.");
                        } finally {
                          setTogglingRemId(null);
                        }
                      }}
                      className="cursor-pointer shrink-0 hover:text-emerald-500"
                      title="Mark done"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 backdrop-blur-xl bg-card/85">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold">Schedule</CardTitle>
            <Button
              variant="link"
              size="sm"
              onClick={() => onQuickPrompt("Schedule a meeting tomorrow at 10 AM")}
              className="text-xs px-0 h-auto cursor-pointer"
            >
              + Schedule
            </Button>
          </CardHeader>

          <CardContent>
            {events.length === 0 ? (
              <div className="py-8 text-center space-y-3 border border-dashed border-border rounded-lg px-4">
                <Clock className="w-6 h-6 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium text-foreground">No upcoming events</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onQuickPrompt("Schedule a meeting tomorrow at 10 AM")}
                  className="cursor-pointer"
                >
                  Book First Slot
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {events.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="text-sm font-medium text-foreground truncate">{ev.title}</div>
                    <div className="text-xs text-muted-foreground font-mono tabular-nums">
                      {ev.startIso.replace("T", " · ").slice(0, 18)}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{ev.location}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
