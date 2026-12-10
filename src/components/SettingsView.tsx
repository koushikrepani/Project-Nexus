import { useState } from "react";
import { User } from "firebase/auth";
import { Bell, Check, Copy, Download, LogOut, Moon, Smartphone, Sun } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "../lib/api";
import { NexusUser, NotificationItem, NotificationPrefs } from "../types/nexus";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsViewProps {
  firebaseUser: User;
  user: NexusUser;
  notifications: NotificationItem[];
  isDark: boolean;
  onToggleTheme: () => void;
  onProfileUpdated: (updated: NexusUser) => void;
  onMarkNotificationsRead: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const PLANS = [
  {
    name: "Free",
    price: "$0 / mo",
    audience: "For personal exploration",
    limits: [
      "50 monthly orchestrations",
      "Up to 3 active connections",
      "7-day activity history",
    ],
  },
  {
    name: "Plus",
    price: "$18 / mo",
    audience: "For daily professionals",
    limits: [
      "500 monthly orchestrations",
      "15 active connections",
      "Multimodal document parsing",
    ],
  },
  {
    name: "Premium",
    price: "$42 / mo",
    audience: "For power & family workflows",
    limits: [
      "2,500 monthly orchestrations",
      "Unlimited connections",
      "Priority execution queues",
    ],
  },
];

export function SettingsView({
  firebaseUser,
  user,
  notifications,
  isDark,
  onToggleTheme,
  onProfileUpdated,
  onMarkNotificationsRead,
  onSignOut,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone || "");
  const [country, setCountry] = useState(user.country || "India");
  const [locationCity, setLocationCity] = useState(user.locationCity);
  const [timeZone, setTimeZone] = useState(user.timeZone || "Asia/Kolkata");
  const [language, setLanguage] = useState(user.language);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(
    user.notificationPrefs || { inApp: true, email: true, reminders: true }
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [switchingPlan, setSwitchingPlan] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await apiFetch<{ user: NexusUser }>(firebaseUser, "/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName,
          phone,
          country,
          locationCity,
          timeZone,
          language,
          notificationPrefs,
        }),
      });
      onProfileUpdated(res.user);
      setSavedNotice(true);
      toast.success("Profile settings updated");
    } catch (err: any) {
      toast.error(err?.message || "Unable to update profile settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPlan = async (planName: string) => {
    setSwitchingPlan(planName);
    try {
      const res = await apiFetch<{ user: NexusUser }>(firebaseUser, "/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ plan: planName }),
      });
      onProfileUpdated(res.user);
      toast.success(`Switched to ${planName} plan`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update subscription plan.");
    } finally {
      setSwitchingPlan(null);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await apiFetch(firebaseUser, "/api/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "project-nexus-personal-export.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Personal data exported");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export personal data.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-foreground">
              Profile, Notifications & Privacy
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Signed in as {user.email} · Manage preferences, appearance, subscription limits, and data export.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start">
            <Button
              variant="outline"
              onClick={onToggleTheme}
              className="gap-2 cursor-pointer"
            >
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              <span>{isDark ? "Obsidian Dark" : "Pearl Light"}</span>
            </Button>
            <Button
              variant="outline"
              onClick={onSignOut}
              className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 backdrop-blur-xl bg-card/85">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Personal Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Display Name</label>
                  <Input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Phone Number</label>
                  <Input
                    type="tel"
                    placeholder="+91 98..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Default City</label>
                  <Input
                    type="text"
                    value={locationCity}
                    onChange={(e) => setLocationCity(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Country</label>
                  <Input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Time Zone</label>
                  <Select value={timeZone} onValueChange={(v) => { if (v) setTimeZone(v); }}>
                    <SelectTrigger className="w-full h-9 bg-background/70">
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
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Language</label>
                  <Select value={language} onValueChange={(v) => { if (v) setLanguage(v); }}>
                    <SelectTrigger className="w-full h-9 bg-background/70">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="English (US)">English (US)</SelectItem>
                      <SelectItem value="English (India)">English (India)</SelectItem>
                      <SelectItem value="English (UK)">English (UK)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="pt-3 border-t border-border space-y-3">
                <div className="text-xs font-medium text-foreground">Notification Preferences</div>
                <div className="flex flex-wrap gap-5 text-xs text-muted-foreground">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={notificationPrefs.inApp}
                      onCheckedChange={(checked) =>
                        setNotificationPrefs((p) => ({ ...p, inApp: Boolean(checked) }))
                      }
                    />
                    <span>In-App Alerts</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={notificationPrefs.email}
                      onCheckedChange={(checked) =>
                        setNotificationPrefs((p) => ({ ...p, email: Boolean(checked) }))
                      }
                    />
                    <span>Email Digests</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={notificationPrefs.reminders}
                      onCheckedChange={(checked) =>
                        setNotificationPrefs((p) => ({ ...p, reminders: Boolean(checked) }))
                      }
                    />
                    <span>Departure & Task Reminders</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={saving} className="cursor-pointer">
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
                {savedNotice && (
                  <span className="text-xs text-emerald-500 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Saved
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 backdrop-blur-xl bg-card/85">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <span>Notifications</span>
            </CardTitle>
            <Button
              variant="link"
              size="sm"
              disabled={markingRead || notifications.every((n) => n.isRead)}
              onClick={async () => {
                setMarkingRead(true);
                try {
                  await onMarkNotificationsRead();
                } finally {
                  setMarkingRead(false);
                }
              }}
              className="text-xs px-0 h-auto cursor-pointer"
            >
              {markingRead ? "Updating..." : "Mark all read"}
            </Button>
          </CardHeader>
          <CardContent>
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No notifications yet.
              </div>
            ) : (
              <div className="divide-y divide-border/70 max-h-72 overflow-y-auto">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{n.title}</span>
                      <span className={n.isRead ? "text-muted-foreground" : "text-primary font-medium"}>
                        {n.isRead ? "Read" : "Unread"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Consumer Subscription Tiers */}
      <Card className="backdrop-blur-xl bg-card/85">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold">Subscription Plan</CardTitle>
            <CardDescription>
              Select the workspace tier that fits your interaction volume.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            disabled={exporting}
            onClick={handleExportData}
            className="gap-2 cursor-pointer self-start"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? "Exporting..." : "Download Personal Data (JSON)"}</span>
          </Button>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLANS.map((plan) => {
              const active = user.plan === plan.name;
              return (
                <div
                  key={plan.name}
                  className={`p-5 rounded-xl border flex flex-col justify-between gap-4 ${
                    active ? "border-primary bg-primary/10" : "border-border bg-background/50"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">{plan.audience}</div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-lg font-semibold text-foreground">{plan.name}</span>
                      <span className="text-sm font-mono font-semibold text-foreground tabular-nums">
                        {plan.price}
                      </span>
                    </div>
                    <ul className="space-y-1.5 pt-2 text-xs text-muted-foreground">
                      {plan.limits.map((lim) => (
                        <li key={lim}>• {lim}</li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    variant={active ? "default" : "outline"}
                    onClick={() => handleSelectPlan(plan.name)}
                    disabled={active || switchingPlan === plan.name}
                    className="w-full cursor-pointer"
                  >
                    {active
                      ? "Current Plan"
                      : switchingPlan === plan.name
                      ? "Switching..."
                      : `Switch to ${plan.name}`}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Mobile App & Native API Companion */}
      <Card className="backdrop-blur-xl bg-card/85">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              <span>Mobile App & Native Companion</span>
            </CardTitle>
            <CardDescription>
              Install Project Nexus directly on Android or iOS as a full-screen mobile app, or connect a native Android client to this backend.
            </CardDescription>
          </div>
          <PWAInstallButton alwaysShowGuide label="Install Mobile App" className="self-start shrink-0" />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-border bg-background/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-muted-foreground">
                Live Mobile API Base URL (Firebase Bearer Auth)
              </div>
              <div className="text-sm font-mono text-foreground truncate mt-0.5">
                {typeof window !== "undefined" ? window.location.origin : ""}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                if (typeof window === "undefined") return;
                try {
                  await navigator.clipboard.writeText(window.location.origin);
                  toast.success("API base URL copied");
                } catch {
                  toast.error("Could not copy URL");
                }
              }}
              className="gap-1.5 shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy URL</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
