import { useEffect, useState } from "react";
import { User } from "firebase/auth";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch } from "../lib/api";
import { BusinessItem, NexusUser, ServiceItem } from "../types/nexus";

interface AdminOverviewData {
  users: NexusUser[];
  businesses: BusinessItem[];
  services: ServiceItem[];
  executionsSummary?: {
    total: number;
    completed: number;
    failed: number;
    awaiting: number;
  };
  usageSummary: {
    totalRequests: number;
    totalTokens: number;
    recentRecords: Array<{
      id: number;
      model: string;
      intentCategory: string;
      promptTokens: number;
      completionTokens: number;
      createdAt: string;
    }>;
  };
  auditLogs: Array<{
    id: number;
    actorUid: string;
    eventType: string;
    resourceType: string;
    resourceId: string;
    summary: string;
    createdAt: string;
  }>;
}

export function AdminView({ firebaseUser }: { firebaseUser: User }) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [auditFilter, setAuditFilter] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AdminOverviewData>(firebaseUser, "/api/admin/overview");
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [firebaseUser.uid]);

  const toggleUserStatus = async (uid: string, current: string) => {
    const key = `user-${uid}`;
    setBusyKey(key);
    try {
      const next = current === "active" ? "suspended" : "active";
      await apiFetch(firebaseUser, `/api/admin/users/${uid}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      toast.success(`User marked ${next}`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update user status.");
    } finally {
      setBusyKey(null);
    }
  };

  const toggleBusinessStatus = async (id: number, current: string) => {
    const key = `biz-status-${id}`;
    setBusyKey(key);
    try {
      const next = current === "approved" ? "suspended" : "approved";
      await apiFetch(firebaseUser, `/api/admin/businesses/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      toast.success(`Business ${next}`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update business status.");
    } finally {
      setBusyKey(null);
    }
  };

  const toggleBusinessVerified = async (id: number, currentVerified: boolean) => {
    const key = `biz-ver-${id}`;
    setBusyKey(key);
    try {
      await apiFetch(firebaseUser, `/api/admin/businesses/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ verified: !currentVerified }),
      });
      toast.success(!currentVerified ? "Business verified" : "Verification removed");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update verification.");
    } finally {
      setBusyKey(null);
    }
  };

  const toggleServiceStatus = async (id: number, currentStatus: string) => {
    const key = `svc-${id}`;
    setBusyKey(key);
    try {
      const next = currentStatus === "active" ? "paused" : "active";
      await apiFetch(firebaseUser, `/api/admin/services/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      toast.success(`Service ${next}`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update service status.");
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !data) {
    return (
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-8 text-sm text-muted-foreground">
          Loading platform governance metrics...
        </CardContent>
      </Card>
    );
  }

  const exec = data?.executionsSummary || {
    total: 0,
    completed: 0,
    failed: 0,
    awaiting: 0,
  };

  const filteredLogs = (data?.auditLogs || []).filter((log) => {
    if (!auditFilter.trim()) return true;
    const q = auditFilter.toLowerCase();
    return (
      log.eventType.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-foreground">
              Platform Administration & Governance
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Monitor accounts, business verification, service capability registries, execution volume, and audit logs. Private conversation payloads remain isolated.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={load}
            disabled={loading}
            className="gap-1.5 cursor-pointer self-start"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-xl text-sm text-destructive">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">Registered Users</div>
                <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                  {data.users.length}
                </div>
              </CardContent>
            </Card>
            <Card className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">Businesses</div>
                <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                  {data.businesses.length}
                </div>
              </CardContent>
            </Card>
            <Card className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">Task Executions</div>
                <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                  {exec.completed} / {exec.total}
                </div>
                <div className="text-xs text-muted-foreground mt-1 font-mono tabular-nums">
                  {exec.awaiting} awaiting · {exec.failed} failed
                </div>
              </CardContent>
            </Card>
            <Card className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">AI Orchestrations</div>
                <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                  {data.usageSummary.totalRequests}
                </div>
              </CardContent>
            </Card>
            <Card className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">Total Tokens Used</div>
                <div className="text-2xl font-semibold text-primary mt-2 font-mono tabular-nums">
                  {data.usageSummary.totalTokens.toLocaleString()}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="backdrop-blur-xl bg-card/85">
              <CardHeader>
                <CardTitle className="text-base font-semibold">User Accounts</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border/70">
                {data.users.map((u) => (
                  <div
                    key={u.uid}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {u.displayName}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {u.email} · {u.plan} · {u.locationCity} · {u.status}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={busyKey === `user-${u.uid}`}
                      onClick={() => toggleUserStatus(u.uid, u.status)}
                      className="cursor-pointer shrink-0"
                    >
                      {busyKey === `user-${u.uid}`
                        ? "Saving..."
                        : u.status === "active"
                        ? "Suspend"
                        : "Activate"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="backdrop-blur-xl bg-card/85">
              <CardHeader>
                <CardTitle className="text-base font-semibold">
                  Business Registry & Verification
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border/70">
                {data.businesses.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground flex items-center gap-1.5 truncate">
                        <span className="truncate">{b.name}</span>
                        {b.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {b.category} · {b.plan} · {b.status} ·{" "}
                        {b.verified ? "Verified" : "Unverified"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={busyKey === `biz-ver-${b.id}`}
                        onClick={() => toggleBusinessVerified(b.id, b.verified)}
                        className="cursor-pointer"
                      >
                        {b.verified ? "Unverify" : "Verify"}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={busyKey === `biz-status-${b.id}`}
                        onClick={() => toggleBusinessStatus(b.id, b.status)}
                        className="cursor-pointer"
                      >
                        {b.status === "approved" ? "Suspend" : "Approve"}
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="backdrop-blur-xl bg-card/85">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base font-semibold">
                Service & Capability Registry
              </CardTitle>
              <span className="text-xs font-mono text-muted-foreground tabular-nums">
                {data.services.length} registered services
              </span>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Category · Auth</TableHead>
                    <TableHead>Capabilities</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Control</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.services.map((svc) => (
                    <TableRow key={svc.id}>
                      <TableCell>
                        <div className="font-medium text-foreground text-xs">{svc.name}</div>
                        <div className="text-xs text-muted-foreground">{svc.provider}</div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {svc.category} · {svc.authType.toUpperCase()}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {svc.capabilities.join(", ")}
                      </TableCell>
                      <TableCell className="text-xs capitalize font-medium">
                        <span
                          className={
                            svc.status === "active" ? "text-emerald-500" : "text-amber-500"
                          }
                        >
                          {svc.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={busyKey === `svc-${svc.id}`}
                          onClick={() => toggleServiceStatus(svc.id, svc.status)}
                          className="cursor-pointer"
                        >
                          {svc.status === "active" ? "Pause" : "Activate"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="backdrop-blur-xl bg-card/85">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base font-semibold">Security & Audit Logs</CardTitle>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="text"
                  value={auditFilter}
                  onChange={(e) => setAuditFilter(e.target.value)}
                  placeholder="Filter audit logs..."
                  className="h-8 pl-8 text-xs bg-background/60"
                />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Summary</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.slice(0, 15).map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs text-primary whitespace-nowrap">
                        {log.eventType}
                      </TableCell>
                      <TableCell className="text-xs text-foreground">{log.summary}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
