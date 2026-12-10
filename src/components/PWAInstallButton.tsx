import { useState } from "react";
import { CheckCircle2, Download, PlusSquare, Share, Smartphone, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWA";

interface PWAInstallButtonProps {
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg";
  className?: string;
  alwaysShowGuide?: boolean;
  label?: string;
}

export function PWAInstallButton({
  variant = "default",
  size = "default",
  className = "",
  alwaysShowGuide = false,
  label = "Install Mobile App",
}: PWAInstallButtonProps) {
  const { canNativeInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    if (!alwaysShowGuide) return null;
    return (
      <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-500">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Installed on this device</span>
      </div>
    );
  }

  if (!canNativeInstall && !isIOS && !alwaysShowGuide) {
    return null;
  }

  const handleClick = async () => {
    if (canNativeInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("Project Nexus added to your device");
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={handleClick}
        className={`gap-2 cursor-pointer min-h-[44px] md:min-h-0 ${className}`}
      >
        {isIOS ? <Share className="w-4 h-4 shrink-0" /> : <Download className="w-4 h-4 shrink-0" />}
        <span>{label}</span>
      </Button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              <span>Install Project Nexus on Mobile</span>
            </DialogTitle>
            <DialogDescription>
              {isIOS
                ? "Add Project Nexus to your iPhone or iPad Home Screen for a full-screen mobile app experience."
                : "Open this link directly in Chrome or Safari on your mobile browser to install Project Nexus to your home screen."}
            </DialogDescription>
          </DialogHeader>

          {isIOS ? (
            <ol className="space-y-3 text-sm text-muted-foreground pt-1">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline text-foreground mx-0.5" />{" "}
                  <strong className="text-foreground font-medium">Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Scroll down and tap <PlusSquare className="w-3.5 h-3.5 inline text-foreground mx-0.5" />{" "}
                  <strong className="text-foreground font-medium">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Tap <strong className="text-foreground font-medium">Add</strong> to launch Nexus like a native app.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 text-sm text-muted-foreground pt-1">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Open <strong className="text-foreground font-medium">{typeof window !== "undefined" ? window.location.host : "this app"}</strong> in Chrome on Android or Edge/Chrome on desktop (outside embedded preview frames).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Tap the browser menu (<strong className="text-foreground font-medium">Install app</strong> or <strong className="text-foreground font-medium">Add to Home screen</strong>).
                </span>
              </li>
            </ol>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-950 dark:text-amber-200 flex items-center justify-center gap-2 z-40"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>You are offline. Cached screens remain available; live actions require a connection.</span>
    </div>
  );
}
