import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Building2,
  Compass,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Moon,
  Plug,
  Settings,
  Shield,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NavTab, NexusUser } from "../types/nexus";
import { PWAInstallButton } from "./PWAInstallButton";

interface MobileNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingActionsCount: number;
  unreadNotificationsCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  user: NexusUser;
}

const PRIMARY_TABS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Home", icon: LayoutDashboard },
  { id: "interaction", label: "Ask", icon: MessageSquare },
  { id: "discover", label: "Discover", icon: Compass },
  { id: "activities", label: "Tasks", icon: Activity },
];

const MORE_ITEMS: Array<{ id: NavTab; label: string; subtitle: string; icon: typeof Plug }> = [
  {
    id: "connections",
    label: "Connections",
    subtitle: "Authorized apps & scoped permissions",
    icon: Plug,
  },
  {
    id: "business",
    label: "Business Studio",
    subtitle: "Merchant catalogs & service requests",
    icon: Building2,
  },
  {
    id: "admin",
    label: "Admin Console",
    subtitle: "Platform usage & audit logs",
    icon: Shield,
  },
  {
    id: "settings",
    label: "Settings & Privacy",
    subtitle: "Profile, alerts, plan & mobile install",
    icon: Settings,
  },
];

export function MobileNavBar({
  activeTab,
  onSelectTab,
  pendingActionsCount,
  unreadNotificationsCount,
  isDark,
  onToggleTheme,
  user,
}: MobileNavBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreTabActive = MORE_ITEMS.some((item) => item.id === activeTab);

  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    setMoreOpen(false);
  };

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMoreOpen(false)}
              className="md:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="md:hidden fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-border bg-card/95 backdrop-blur-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-border/70">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={
                      user.avatarUrl || "/src/assets/images/avatar_nexus_user_1796819883895.jpg"
                    }
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-muted shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">
                      {user.displayName}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {user.plan} · {user.locationCity}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close mobile menu"
                  className="min-w-[44px] min-h-[44px] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-1.5">
                {MORE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-primary/15 text-primary"
                          : "hover:bg-muted/70 text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium truncate">{item.label}</span>
                          <span className="block text-xs text-muted-foreground truncate">
                            {item.subtitle}
                          </span>
                        </span>
                      </span>
                      {item.id === "settings" && unreadNotificationsCount > 0 && (
                        <span className="text-xs font-mono font-semibold text-primary tabular-nums shrink-0">
                          {unreadNotificationsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-border/70 grid grid-cols-1 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onToggleTheme}
                  className="w-full min-h-[44px] justify-between cursor-pointer"
                >
                  <span>{isDark ? "Switch to Pearl Light" : "Switch to Obsidian Dark"}</span>
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>
                <PWAInstallButton alwaysShowGuide className="w-full" />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-[env(safe-area-inset-bottom)] border-t border-border bg-background/90 backdrop-blur-xl px-2 grid grid-cols-5 items-center"
      >
        {PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badgeCount = item.id === "activities" ? pendingActionsCount : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {active && (
                <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-primary" />
              )}
              <span className="relative">
                <Icon className="w-5 h-5" />
                {badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {badgeCount > 9 ? "9+" : badgeCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            isMoreTabActive || moreOpen
              ? "text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {isMoreTabActive && (
            <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-primary" />
          )}
          <span className="relative">
            <Menu className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
              </span>
            )}
          </span>
          <span className="text-[11px] font-medium leading-none">More</span>
        </button>
      </nav>
    </>
  );
}
