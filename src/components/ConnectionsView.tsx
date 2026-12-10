import { useState } from "react";
import { CheckCircle2, Lock, PlugZap, Search, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ServiceItem } from "../types/nexus";

interface ConnectionsViewProps {
  services: ServiceItem[];
  onConnect: (serviceId: number) => Promise<void>;
  onDisconnect: (serviceId: number) => Promise<void>;
}

export function ConnectionsView({
  services,
  onConnect,
  onDisconnect,
}: ConnectionsViewProps) {
  const [filter, setFilter] = useState<"all" | "connected" | "disconnected">("all");
  const [search, setSearch] = useState("");
  const [pendingApproval, setPendingApproval] = useState<ServiceItem | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const visible = services.filter((s) => {
    const statusOk =
      filter === "connected"
        ? s.connectionStatus === "connected"
        : filter === "disconnected"
        ? s.connectionStatus !== "connected"
        : true;
    const qOk =
      !search.trim() ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.provider.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase());
    return statusOk && qOk;
  });

  return (
    <div className="space-y-6">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">
                Connections & Permissions
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Review exact OAuth and API scopes granted to Project Nexus. Revoke access anytime.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-muted/70 rounded-lg self-start">
              {(["all", "connected", "disconnected"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    filter === tab
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter connections..."
              className="pl-10 h-9 bg-background/60"
            />
          </div>
        </CardContent>
      </Card>

      {/* Permission Approval Inline Drawer */}
      {pendingApproval && (
        <Card className="backdrop-blur-xl bg-card/90 border-primary">
          <CardContent className="p-6 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-primary flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Permission Approval Required</span>
              </div>
              <h2 className="text-lg font-semibold text-foreground">
                Authorize {pendingApproval.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                Provider: {pendingApproval.provider} · Auth Method:{" "}
                {pendingApproval.authType.toUpperCase()}
              </p>
            </div>

            <div className="bg-background/60 border border-border rounded-lg p-4 space-y-2">
              <div className="text-xs font-medium text-foreground">
                Nexus is requesting the following minimum scopes:
              </div>
              <ul className="space-y-1 text-xs text-muted-foreground font-mono">
                {pendingApproval.requiredPermissions.map((scope) => (
                  <li key={scope}>• {scope}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-3">
              <Button
                onClick={async () => {
                  setBusyId(pendingApproval.id);
                  try {
                    await onConnect(pendingApproval.id);
                    setPendingApproval(null);
                  } catch (err: any) {
                    toast.error(err?.message || "Failed to connect service.");
                  } finally {
                    setBusyId(null);
                  }
                }}
                disabled={busyId === pendingApproval.id}
                className="cursor-pointer"
              >
                {busyId === pendingApproval.id ? "Authorizing..." : "Approve & Connect"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingApproval(null)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {visible.length === 0 ? (
        <Card className="backdrop-blur-xl bg-card/80">
          <CardContent className="p-10 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              No service connections match your current filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
              className="cursor-pointer"
            >
              Reset Filter
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((svc) => {
            const connected = svc.connectionStatus === "connected";
            return (
              <Card key={svc.id} className="backdrop-blur-xl bg-card/85 flex flex-col justify-between">
                <CardContent className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        {svc.category} · {svc.provider}
                      </span>
                      {connected ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Connected
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">
                          Disconnected
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-foreground">{svc.name}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{svc.description}</p>

                    <div className="pt-2 text-xs text-muted-foreground font-mono">
                      Scopes: {(connected ? svc.grantedScopes : svc.requiredPermissions).join(", ")}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <span className="text-xs text-muted-foreground">
                      {svc.connectedAt
                        ? `Authorized ${new Date(svc.connectedAt).toLocaleDateString()}`
                        : "Not yet authorized"}
                    </span>

                    {connected ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          setBusyId(svc.id);
                          try {
                            await onDisconnect(svc.id);
                          } catch (err: any) {
                            toast.error(err?.message || "Failed to revoke connection.");
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        disabled={busyId === svc.id}
                        className="text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5 cursor-pointer"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                        <span>{busyId === svc.id ? "Revoking..." : "Disconnect"}</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setPendingApproval(svc)}
                        className="gap-1.5 cursor-pointer"
                      >
                        <PlugZap className="w-3.5 h-3.5" />
                        <span>Connect Account</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
