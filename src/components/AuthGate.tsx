import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  Globe,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedBackdrop } from "./AnimatedBackdrop";

interface AuthGateProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

const CAPABILITIES = [
  {
    icon: Globe,
    title: "01. Real-Time Live Search & Multi-Step Planning",
    desc: "Retrieves live weather, flights, local places in any city, pricing, and specs—then turns them into structured execution steps.",
  },
  {
    icon: Calendar,
    title: "02. Calendar Conflict Check & Reminders",
    desc: "Inspects existing commitments, proposes open time windows, and writes confirmed events and reminders with audit references.",
  },
  {
    icon: Compass,
    title: "03. Location-Aware Service Discovery",
    desc: "Connects nearby plumbers, electricians, transit, and hospitality partners with transparent pricing and tracked bookings.",
  },
  {
    icon: ShieldCheck,
    title: "04. Business Registry & Scoped Permissions",
    desc: "Every consequential action pauses at an explicit approval gate with transparent permission scopes before execution.",
  },
];

const WORKFLOW_PREVIEWS = [
  {
    id: "travel",
    label: "Airport Transit",
    prompt: "Find the fastest morning ride to the airport and remind me 45 minutes before departure.",
    steps: [
      "01. Live route & fare lookup via Google Search grounding",
      "02. Calendar conflict check for morning departure window",
      "03. Approval gate prepared for reminder at 06:15 AM",
    ],
    outcome: "Estimated fare $24–$32 · 38 min transit · Departure reminder staged",
  },
  {
    id: "weather",
    label: "Weather Briefing",
    prompt: "Check today's live weather forecast in Bengaluru and remind me at 8 AM if rain is likely.",
    steps: [
      "01. Fetch current temperature, humidity, and rain probability",
      "02. Evaluate threshold for umbrella notification",
      "03. Stage 08:00 AM daily reminder awaiting confirmation",
    ],
    outcome: "26°C Scattered showers (65%) · Morning alert queued for approval",
  },
  {
    id: "local",
    label: "Local Services",
    prompt: "Find top-rated plumbers open today near me with transparent pricing.",
    steps: [
      "01. Query location-verified providers and live search listings",
      "02. Compare hourly rates, ratings, and immediate availability",
      "03. Prepare booking request with explicit user confirmation",
    ],
    outcome: "3 verified providers ranked by distance, rating, and availability",
  },
  {
    id: "calendar",
    label: "Calendar Sync",
    prompt: "Schedule a product review tomorrow at 10 AM with the design team.",
    steps: [
      "01. Inspect existing calendar commitments for conflicts",
      "02. Draft 30-minute invite with participants and location",
      "03. Pause at Calendar write scope before saving event",
    ],
    outcome: "Slot open 10:00–10:30 AM · Editable title & attendees ready",
  },
];

const PERMISSION_ROWS = [
  {
    scope: "calendar.events.write",
    purpose: "Create or update confirmed schedule events after explicit approval",
    control: "Revocable per service",
  },
  {
    scope: "reminders.manage",
    purpose: "Stage departure, billing, and follow-up reminders in your queue",
    control: "Editable before save",
  },
  {
    scope: "location.read",
    purpose: "Match local service providers and live transit options to your city",
    control: "Optional city override",
  },
  {
    scope: "service.request.create",
    purpose: "Transmit booking inquiries only when you confirm the target provider",
    control: "Reference-tracked audit",
  },
];

export function AuthGate({
  onSignIn,
  loading,
  error,
  isDark,
  onToggleTheme,
}: AuthGateProps) {
  const [activePreview, setActivePreview] = useState(WORKFLOW_PREVIEWS[0].id);
  const currentPreview =
    WORKFLOW_PREVIEWS.find((p) => p.id === activePreview) || WORKFLOW_PREVIEWS[0];

  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden">
      <AnimatedBackdrop />

      {/* Strictly 3-zone Top Bar Contract */}
      <header className="relative z-20 border-b border-border bg-background/75 backdrop-blur-xl px-6 lg:px-10 h-16 flex items-center justify-between gap-8 sticky top-0">
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0"
        >
          Project Nexus
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
          <a
            href="#capabilities"
            className="hover:text-foreground transition-colors whitespace-nowrap shrink-0"
          >
            Capabilities
          </a>
          <a
            href="#architecture"
            className="hover:text-foreground transition-colors whitespace-nowrap shrink-0"
          >
            Architecture
          </a>
          <a
            href="#security"
            className="hover:text-foreground transition-colors whitespace-nowrap shrink-0"
          >
            Permissions
          </a>
          <a
            href="#business"
            className="hover:text-foreground transition-colors whitespace-nowrap shrink-0"
          >
            For Business
          </a>
        </nav>

        <div className="shrink-0">
          <Button
            onClick={onSignIn}
            disabled={loading}
            className="px-4 py-2 h-9 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loading ? "Signing in..." : "Continue with Google"}
          </Button>
        </div>
      </header>

      <main id="top" className="relative z-10 flex-1 max-w-[1220px] w-full mx-auto px-6 lg:px-10 py-14 lg:py-20 space-y-20">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-wide text-muted-foreground">
                Universal Interaction Platform · Live Web Grounding · Consumer & Business
              </p>
              <h1 className="font-display text-4xl lg:text-[48px] font-semibold leading-[1.08] tracking-tight text-foreground text-balance">
                One intelligent command surface for every connected service.
              </h1>
              <p className="text-base text-muted-foreground leading-relaxed max-w-xl">
                Ask for anything—live travel routes, weather, local services in any city, hardware comparisons, or scheduling. Project Nexus gathers live web intelligence, builds a multi-step plan, and executes actions only after your explicit approval.
              </p>
            </div>

            <div className="space-y-4">
              {error && (
                <div className="p-3.5 bg-destructive/10 border border-destructive/30 rounded-lg text-sm text-destructive">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <Button
                  size="lg"
                  onClick={onSignIn}
                  disabled={loading}
                  className="h-11 px-6 gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{loading ? "Connecting workspace..." : "Sign in to Workspace"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <a
                  href="#architecture"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  Explore how it works
                </a>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <Card className="h-full backdrop-blur-xl bg-card/85 border border-border/80 shadow-2xl shadow-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <span>Unified Orchestration Capabilities</span>
                </CardTitle>
                <CardDescription>
                  Live search grounding paired with permission-gated platform execution.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border/70">
                {CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div key={cap.title} className="py-4 first:pt-2 last:pb-1 flex items-start gap-4">
                      <div className="w-9 h-9 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground">{cap.title}</div>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {cap.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>
        </section>

        {/* Capabilities KPI Strip */}
        <section id="capabilities" className="scroll-mt-24 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Live Grounding", value: "Real-Time Web Search" },
            { label: "Execution Model", value: "Explicit Approval Gate" },
            { label: "Workspaces", value: "Consumer · Business · Admin" },
            { label: "Persistence", value: "Cloud SQL + Audit Trail" },
          ].map((stat) => (
            <Card key={stat.label} className="backdrop-blur-xl bg-card/80 border border-border/70 py-4">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">{stat.label}</div>
                <div className="text-base font-semibold text-foreground mt-1 font-display">
                  {stat.value}
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Architecture Interactive Preview */}
        <section id="architecture" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl lg:text-3xl font-semibold text-foreground text-balance">
                Interactive Request-to-Action Pipeline
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl">
                Preview how natural-language prompts translate into grounded discovery, structured plan steps, and human-approved actions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-muted/70 rounded-lg self-start">
              {WORKFLOW_PREVIEWS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActivePreview(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activePreview === item.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <Card className="backdrop-blur-xl bg-card/85 border border-border/80">
            <CardContent className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-3">
                <div className="text-xs font-medium text-primary">01. Natural-Language Prompt</div>
                <div className="p-4 rounded-xl bg-background/70 border border-border text-sm font-medium text-foreground leading-relaxed">
                  "{currentPreview.prompt}"
                </div>
                <div className="text-xs text-muted-foreground">
                  {currentPreview.outcome}
                </div>
              </div>
              <div className="lg:col-span-7 space-y-2.5">
                <div className="text-xs font-medium text-muted-foreground">
                  02. Orchestrated Execution Plan
                </div>
                {currentPreview.steps.map((step) => (
                  <div
                    key={step}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-background/60 border border-border/80 text-xs text-foreground"
                  >
                    <span>{step}</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Permissions & Security */}
        <section id="security" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-primary">
              <Lock className="w-3.5 h-3.5" />
              <span>Zero Silent Execution</span>
            </div>
            <h2 className="font-display text-2xl lg:text-3xl font-semibold text-foreground text-balance">
              Scoped Permissions & Audit Transparency
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every service connection specifies minimum-privilege scopes. You can inspect, edit parameters, revoke integrations, or export your full activity history anytime.
            </p>
            <Button
              variant="outline"
              onClick={onSignIn}
              disabled={loading}
              className="mt-2 cursor-pointer"
            >
              Review Scopes in Workspace
            </Button>
          </div>

          <Card className="lg:col-span-7 backdrop-blur-xl bg-card/85">
            <CardContent className="p-5 divide-y divide-border/70">
              {PERMISSION_ROWS.map((row) => (
                <div
                  key={row.scope}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-mono font-semibold text-foreground">
                      {row.scope}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{row.purpose}</div>
                  </div>
                  <span className="text-xs font-medium text-primary whitespace-nowrap shrink-0">
                    {row.control}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        {/* Business Studio Callout */}
        <section id="business" className="scroll-mt-24">
          <Card className="backdrop-blur-xl bg-card/85 border border-border/80">
            <CardContent className="p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-primary">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Business Capability Studio</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  Connect your service endpoints directly to consumer demand.
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Register your business, publish API capabilities and status webhooks, test endpoint health, and manage incoming customer booking requests from one operations desk.
                </p>
              </div>
              <Button
                size="lg"
                onClick={onSignIn}
                disabled={loading}
                className="gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
              >
                <span>Launch Business Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border bg-background/70 backdrop-blur-xl px-6 lg:px-10 py-5">
        <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Project Nexus · Universal Interaction Platform</span>
          <div className="flex items-center gap-4">
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-foreground transition-colors">
              Architecture
            </a>
            <a href="#security" className="hover:text-foreground transition-colors">
              Permissions
            </a>
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleTheme}
              className="h-7 px-2.5 text-xs gap-1.5 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
