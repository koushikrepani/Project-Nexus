import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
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
import { ActionItem, ReminderItem } from "../types/nexus";

interface ActivitiesViewProps {
  actions: ActionItem[];
  reminders: ReminderItem[];
  onConfirm: (id: number) => Promise<void>;
  onCancel: (id: number) => Promise<void>;
  onRetry: (id: number) => Promise<void>;
  onDeleteAction: (id: number) => Promise<void>;
  onCreateReminder: (title: string, dueIso: string) => Promise<void>;
  onToggleReminder: (id: number, status: "upcoming" | "completed" | "cancelled") => Promise<void>;
  onDeleteReminder: (id: number) => Promise<void>;
}

const STATUS_FILTERS = [
  { id: "all", label: "All Tasks" },
  { id: "awaiting_confirmation", label: "Awaiting Approval" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "failed", label: "Failed" },
];

export function ActivitiesView({
  actions,
  reminders,
  onConfirm,
  onCancel,
  onRetry,
  onDeleteAction,
  onCreateReminder,
  onToggleReminder,
  onDeleteReminder,
}: ActivitiesViewProps) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyRemId, setBusyRemId] = useState<number | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  const [newRemTitle, setNewRemTitle] = useState("");
  const [newRemDue, setNewRemDue] = useState(() => {
    const t = new Date(Date.now() + 86400000);
    return `${t.toISOString().slice(0, 10)}T09:00`;
  });
  const [addingRem, setAddingRem] = useState(false);

  const selectedTask = actions.find((a) => a.id === selectedTaskId) || null;

  const filtered = actions.filter((a) => {
    const statusOk = statusFilter === "all" || a.status === statusFilter;
    const qOk =
      !search.trim() ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.serviceName.toLowerCase().includes(search.toLowerCase()) ||
      (a.providerRef || "").toLowerCase().includes(search.toLowerCase());
    return statusOk && qOk;
  });

  const handleDownloadCsv = () => {
    const header = ["ID", "Title", "Service", "Type", "Status", "ProviderRef", "CreatedAt"];
    const rows = filtered.map((a) => [
      a.id,
      `"${a.title.replace(/"/g, '""')}"`,
      `"${a.serviceName}"`,
      a.actionType,
      a.status,
      a.providerRef || "",
      a.createdAt,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nexus-activity-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Activity CSV exported");
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRemTitle.trim() || addingRem) return;
    setAddingRem(true);
    try {
      await onCreateReminder(newRemTitle.trim(), newRemDue);
      setNewRemTitle("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to add reminder.");
    } finally {
      setAddingRem(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">
                Tasks, Reminders & Activity History
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Inspect multi-step execution plans, external reference IDs, approval history, and upcoming reminders.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={handleDownloadCsv}
              className="gap-2 cursor-pointer self-start"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>
          </div>

          <div className="flex flex-col md:flex-row gap-4 justify-between">
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, services, or reference IDs..."
              className="w-full md:w-80 bg-background/60"
            />

            <div className="flex flex-wrap items-center gap-1 p-1 bg-muted/70 rounded-lg">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === f.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Task Details Inspector */}
      {selectedTask && (
        <Card className="backdrop-blur-xl bg-card/90 border-primary">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-primary font-medium">
                  Task Details · {selectedTask.serviceName} · {selectedTask.dataFreshness} data
                </div>
                <h2 className="text-lg font-semibold text-foreground mt-0.5">
                  {selectedTask.title}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setSelectedTaskId(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-background/60 border border-border rounded-lg space-y-1">
                <div className="font-medium text-muted-foreground">Original Request</div>
                <div className="text-foreground">
                  {selectedTask.originalRequest || selectedTask.summary}
                </div>
              </div>
              <div className="p-3.5 bg-background/60 border border-border rounded-lg space-y-1 font-mono">
                <div className="font-sans font-medium text-muted-foreground">
                  Reference & Scopes
                </div>
                <div className="text-foreground">
                  Ref: {selectedTask.providerRef || "Pending confirmation"}
                </div>
                <div className="text-muted-foreground">
                  Scopes: {(selectedTask.requiredScopes || []).join(", ")}
                </div>
              </div>
            </div>

            {selectedTask.planSteps && selectedTask.planSteps.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">
                  Execution Plan Steps
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedTask.planSteps.map((st) => (
                    <div
                      key={`${st.stepNumber}-${st.title}`}
                      className="p-2.5 bg-background/60 border border-border rounded-md text-xs flex items-center justify-between gap-2"
                    >
                      <span className="text-foreground">
                        0{st.stepNumber}. {st.title}
                      </span>
                      <span className="font-mono text-muted-foreground">{st.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTask.status === "awaiting_confirmation" && (
              <div className="flex items-center gap-3 pt-1">
                <Button
                  size="sm"
                  disabled={busyId === selectedTask.id}
                  onClick={async () => {
                    setBusyId(selectedTask.id);
                    try {
                      await onConfirm(selectedTask.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {busyId === selectedTask.id ? "Executing..." : "Approve & Execute"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === selectedTask.id}
                  onClick={async () => {
                    setBusyId(selectedTask.id);
                    try {
                      await onCancel(selectedTask.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="cursor-pointer"
                >
                  Cancel Task
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Task Execution Table */}
      <Card className="backdrop-blur-xl bg-card/85 overflow-hidden py-0">
        {filtered.length === 0 ? (
          <CardContent className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">No matching operations</p>
            <p className="text-xs text-muted-foreground">
              Operations created via Interaction or Service Discovery appear here.
            </p>
            {(statusFilter !== "all" || search.trim()) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("all");
                  setSearch("");
                }}
                className="cursor-pointer"
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="px-4">Task</TableHead>
                <TableHead className="px-4">Service</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-4">Provider Ref</TableHead>
                <TableHead className="px-4">Updated</TableHead>
                <TableHead className="px-4 text-right">Controls</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((act) => (
                <TableRow key={act.id}>
                  <TableCell className="px-4 max-w-xs">
                    <div className="font-medium text-foreground truncate">{act.title}</div>
                    <div className="text-xs text-muted-foreground truncate">{act.summary}</div>
                  </TableCell>
                  <TableCell className="px-4 text-xs text-muted-foreground whitespace-nowrap">
                    {act.serviceName}
                  </TableCell>
                  <TableCell className="px-4 whitespace-nowrap text-xs font-medium">
                    {act.status === "completed" && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-500">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Completed
                      </span>
                    )}
                    {act.status === "awaiting_confirmation" && (
                      <span className="inline-flex items-center gap-1.5 text-amber-500">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Awaiting Approval
                      </span>
                    )}
                    {act.status === "cancelled" && (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelled
                      </span>
                    )}
                    {act.status === "failed" && (
                      <span className="inline-flex items-center gap-1.5 text-destructive">
                        <XCircle className="w-3.5 h-3.5" />
                        Failed
                      </span>
                    )}
                    {act.status === "in_progress" && (
                      <span className="text-primary">Executing</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {act.providerRef || "—"}
                  </TableCell>
                  <TableCell className="px-4 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {new Date(act.updatedAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon-xs"
                        onClick={() => setSelectedTaskId(act.id)}
                        title="Inspect task details"
                        className="cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      {act.status === "awaiting_confirmation" && (
                        <>
                          <Button
                            size="xs"
                            onClick={async () => {
                              setBusyId(act.id);
                              try {
                                await onConfirm(act.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            disabled={busyId === act.id}
                            className="cursor-pointer"
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={async () => {
                              setBusyId(act.id);
                              try {
                                await onCancel(act.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            disabled={busyId === act.id}
                            className="cursor-pointer"
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                      {act.status === "failed" && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={async () => {
                            setBusyId(act.id);
                            try {
                              await onRetry(act.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          disabled={busyId === act.id}
                          className="gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="icon-xs"
                        disabled={busyId === act.id}
                        onClick={async () => {
                          setBusyId(act.id);
                          try {
                            await onDeleteAction(act.id);
                            if (selectedTaskId === act.id) setSelectedTaskId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        title="Delete task history"
                        className="hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Reminders List & Quick Create */}
      <Card className="backdrop-blur-xl bg-card/85">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-3">
            <CardTitle className="text-base font-semibold">Reminders</CardTitle>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {reminders.length} total
            </span>
          </div>

          <form onSubmit={handleAddReminder} className="flex flex-wrap items-center gap-2">
            <Input
              type="text"
              value={newRemTitle}
              onChange={(e) => setNewRemTitle(e.target.value)}
              placeholder="New reminder..."
              className="w-48 h-8 text-xs bg-background/60"
            />
            <Input
              type="datetime-local"
              value={newRemDue}
              onChange={(e) => setNewRemDue(e.target.value)}
              className="w-40 h-8 text-xs bg-background/60 font-mono"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!newRemTitle.trim() || addingRem}
              className="h-8 gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingRem ? "Adding..." : "Add"}</span>
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {reminders.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No reminders yet. Add one above or ask Nexus in Interaction.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {reminders.map((rem) => (
                <div key={rem.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        rem.status === "completed"
                          ? "line-through text-muted-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {rem.title}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono tabular-nums">
                      Due: {rem.dueIso.replace("T", " ").slice(0, 16)} · {rem.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {rem.status === "upcoming" && (
                      <>
                        <Button
                          size="xs"
                          disabled={busyRemId === rem.id}
                          onClick={async () => {
                            setBusyRemId(rem.id);
                            try {
                              await onToggleReminder(rem.id, "completed");
                            } finally {
                              setBusyRemId(null);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          Done
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={busyRemId === rem.id}
                          onClick={async () => {
                            setBusyRemId(rem.id);
                            try {
                              await onToggleReminder(rem.id, "cancelled");
                            } finally {
                              setBusyRemId(null);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="icon-xs"
                      disabled={busyRemId === rem.id}
                      onClick={async () => {
                        setBusyRemId(rem.id);
                        try {
                          await onDeleteReminder(rem.id);
                        } finally {
                          setBusyRemId(null);
                        }
                      }}
                      className="hover:text-destructive cursor-pointer"
                      title="Delete reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
