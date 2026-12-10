import { motion } from "motion/react";
import { ArrowRight, Calendar, Compass, Globe, Layers, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedBackdrop } from "./AnimatedBackdrop";

interface AuthGateProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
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

export function AuthGate({ onSignIn, loading, error }: AuthGateProps) {
  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden">
      <AnimatedBackdrop />

      {/* Strictly 3-zone Top Bar Contract */}
      <header className="relative z-20 border-b border-border bg-background/75 backdrop-blur-xl px-6 lg:px-10 h-16 flex items-center justify-between gap-8 sticky top-0">
        <span className="font-display text-lg font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0">
          Project Nexus
        </span>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
          <a href="#capabilities" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#architecture" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
            Architecture
          </a>
          <a href="#security" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
            Permissions
          </a>
          <a href="#business" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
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

      <main className="relative z-10 flex-1 max-w-[1220px] w-full mx-auto px-6 lg:px-10 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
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
                <span className="text-xs text-muted-foreground">
                  Google OAuth · Scoped execution controls
                </span>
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
        </div>

        <section id="capabilities" className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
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
      </main>
    </div>
  );
}
