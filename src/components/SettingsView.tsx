import { useState } from "react";
import { User } from "firebase/auth";
import { Bell, Check, Download, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "../lib/api";
import { NexusUser, NotificationItem, NotificationPrefs } from "../types/nexus";

interface SettingsViewProps {
  firebaseUser: User;
  user: NexusUser;
  notifications: NotificationItem[];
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
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPlan = async (planName: string) => {
    const res = await apiFetch<{ user: NexusUser }>(firebaseUser, "/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ plan: planName }),
    });
    onProfileUpdated(res.user);
    toast.success(`Switched to ${planName} plan`);
  };

  const handleExportData = async () => {
    const data = await apiFetch(firebaseUser, "/api/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-nexus-personal-export.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Personal data exported");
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
              Signed in as {user.email} · Manage preferences, subscription limits, and data export.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={onSignOut}
            className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10 cursor-pointer self-start"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </Button>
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
                  <select
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                    <option value="America/New_York">America/New_York (ET)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
                  >
                    <option value="English (US)">English (US)</option>
                    <option value="English (India)">English (India)</option>
                    <option value="English (UK)">English (UK)</option>
                  </select>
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
              onClick={onMarkNotificationsRead}
              className="text-xs px-0 h-auto cursor-pointer"
            >
              Mark all read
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
                      <span className="text-muted-foreground">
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
            onClick={handleExportData}
            className="gap-2 cursor-pointer self-start"
          >
            <Download className="w-4 h-4" />
            <span>Download Personal Data (JSON)</span>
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
                    disabled={active}
                    className="w-full cursor-pointer"
                  >
                    {active ? "Current Plan" : `Switch to ${plan.name}`}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
