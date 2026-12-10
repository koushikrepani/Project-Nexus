import { useEffect, useState } from "react";
import { User } from "firebase/auth";
import { Building2, CheckCircle2, Pause, Play, Plus, ShieldCheck, Terminal, XCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "../lib/api";
import { ActionItem, BusinessItem, ServiceItem } from "../types/nexus";

interface BusinessViewProps {
  firebaseUser: User;
  onCatalogUpdated: () => Promise<void>;
}

interface BusinessDashboardData {
  businesses: BusinessItem[];
  isOwner: boolean;
  services: ServiceItem[];
  requests: ActionItem[];
  metrics: {
    totalRequests: number;
    completedRequests: number;
    pendingRequests: number;
    failedRequests: number;
    activeIntegrations: number;
  };
}

export function BusinessView({ firebaseUser, onCatalogUpdated }: BusinessViewProps) {
  const [data, setData] = useState<BusinessDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [showAddService, setShowAddService] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const [bizName, setBizName] = useState("");
  const [bizContactPerson, setBizContactPerson] = useState("");
  const [bizEmail, setBizEmail] = useState("");
  const [bizPhone, setBizPhone] = useState("");
  const [bizAddress, setBizAddress] = useState("");
  const [bizCountry, setBizCountry] = useState("India");
  const [bizCity, setBizCity] = useState("Bengaluru");
  const [bizCategory, setBizCategory] = useState("Home Services");
  const [bizWebsite, setBizWebsite] = useState("");
  const [bizPlan, setBizPlan] = useState("Growth");

  const [svcName, setSvcName] = useState("");
  const [svcCategory, setSvcCategory] = useState("Home Services");
  const [svcDesc, setSvcDesc] = useState("");
  const [svcCapabilities, setSvcCapabilities] = useState("check_availability, create_booking");
  const [svcScopes, setSvcScopes] = useState("location.read, service.request.create");
  const [svcEndpoint, setSvcEndpoint] = useState("https://api.example.com/v1/nexus-hook");
  const [svcWebhook, setSvcWebhook] = useState("https://api.example.com/v1/webhooks/status");
  const [svcAuth, setSvcAuth] = useState("api_key");
  const [svcPricing, setSvcPricing] = useState("Standard quote");
  const [svcAvailability, setSvcAvailability] = useState("Available today · 30 min response");

  const [editingSvcId, setEditingSvcId] = useState<number | null>(null);
  const [editPricing, setEditPricing] = useState("");
  const [editAvailability, setEditAvailability] = useState("");
  const [editWebhook, setEditWebhook] = useState("");

  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<BusinessDashboardData>(
        firebaseUser,
        "/api/business/dashboard"
      );
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load business portal.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [firebaseUser.uid]);

  const handleRegisterBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(firebaseUser, "/api/business/register", {
        method: "POST",
        body: JSON.stringify({
          name: bizName,
          contactPerson: bizContactPerson,
          email: bizEmail,
          contactNumber: bizPhone,
          address: bizAddress,
          country: bizCountry,
          city: bizCity,
          category: bizCategory,
          website: bizWebsite,
          plan: bizPlan,
        }),
      });
      setShowRegister(false);
      setBizName("");
      setBizContactPerson("");
      setBizEmail("");
      setBizPhone("");
      setBizAddress("");
      toast.success("Business workspace registered");
      await loadDashboard();
      await onCatalogUpdated();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handlePublishService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.businesses[0]) return;
    setError(null);
    try {
      await apiFetch(firebaseUser, "/api/business/services", {
        method: "POST",
        body: JSON.stringify({
          businessId: data.businesses[0].id,
          name: svcName,
          category: svcCategory,
          description: svcDesc,
          capabilities: svcCapabilities.split(",").map((s) => s.trim()).filter(Boolean),
          requiredPermissions: svcScopes.split(",").map((s) => s.trim()).filter(Boolean),
          endpointUrl: svcEndpoint,
          webhookUrl: svcWebhook,
          authType: svcAuth,
          pricingSummary: svcPricing,
          availabilityText: svcAvailability,
        }),
      });
      setShowAddService(false);
      setSvcName("");
      setSvcDesc("");
      toast.success("Service published to registry");
      await loadDashboard();
      await onCatalogUpdated();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleToggleServiceStatus = async (svc: ServiceItem) => {
    setError(null);
    const nextStatus = svc.status === "active" ? "paused" : "active";
    try {
      await apiFetch(firebaseUser, `/api/business/services/${svc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`Service ${nextStatus}`);
      await loadDashboard();
      await onCatalogUpdated();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveServiceEdit = async (serviceId: number) => {
    setError(null);
    try {
      await apiFetch(firebaseUser, `/api/business/services/${serviceId}`, {
        method: "PATCH",
        body: JSON.stringify({
          pricingSummary: editPricing,
          availabilityText: editAvailability,
          webhookUrl: editWebhook,
        }),
      });
      setEditingSvcId(null);
      toast.success("Service configuration saved");
      await loadDashboard();
      await onCatalogUpdated();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleTestEndpoint = async (serviceId: number) => {
    setTestResult(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        serviceName: string;
        endpointUrl: string;
        httpStatus: number;
      }>(firebaseUser, `/api/business/services/${serviceId}/test`, { method: "POST" });
      setTestResult(
        `${res.serviceName} endpoint check passed (HTTP ${res.httpStatus}) — ${res.endpointUrl}`
      );
      toast.success("Endpoint health check passed");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpdateRequestStatus = async (
    actionId: number,
    status: string,
    note?: string
  ) => {
    try {
      await apiFetch(firebaseUser, `/api/business/requests/${actionId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note }),
      });
      setRejectingId(null);
      setRejectNote("");
      toast.success(`Request marked ${status.replace("_", " ")}`);
      await loadDashboard();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-8 text-sm text-muted-foreground">
          Loading business workspace...
        </CardContent>
      </Card>
    );
  }

  const activeBiz = data?.businesses[0];

  return (
    <div className="space-y-6">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>
                Business Web Workspace ·{" "}
                {activeBiz ? `${activeBiz.name} · ${activeBiz.plan}` : "Unregistered"}
              </span>
              {activeBiz && (
                <>
                  <span>·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      activeBiz.verified ? "text-emerald-500" : "text-amber-500"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {activeBiz.verified ? "Verified Partner" : "Pending Verification"}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-semibold text-foreground mt-1">
              Business Capability & Integration Studio
            </h1>
            {activeBiz && (
              <p className="text-xs text-muted-foreground mt-1">
                Contact: {activeBiz.contactPerson} · {activeBiz.address}, {activeBiz.country}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setShowRegister((v) => !v)}
              className="gap-1.5 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>{showRegister ? "Close Form" : "Register Business"}</span>
            </Button>
            {activeBiz && (
              <Button
                onClick={() => setShowAddService((v) => !v)}
                className="gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddService ? "Close" : "Publish Service"}</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-xl text-sm text-destructive">
          {error}
        </div>
      )}

      {testResult && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-sm text-emerald-500 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{testResult}</span>
        </div>
      )}

      {showRegister && (
        <Card className="backdrop-blur-xl bg-card/85">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Register Business Workspace
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegisterBusiness} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Input
                  required
                  placeholder="Business Name"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                />
                <Input
                  required
                  placeholder="Contact Person Name"
                  value={bizContactPerson}
                  onChange={(e) => setBizContactPerson(e.target.value)}
                />
                <Input
                  required
                  type="email"
                  placeholder="Business Email"
                  value={bizEmail}
                  onChange={(e) => setBizEmail(e.target.value)}
                />
                <Input
                  required
                  placeholder="Contact Number"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                />
                <Input
                  required
                  placeholder="Street Address"
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  className="lg:col-span-2"
                />
                <Input
                  required
                  placeholder="City (e.g. Bengaluru)"
                  value={bizCity}
                  onChange={(e) => setBizCity(e.target.value)}
                />
                <Input
                  placeholder="Country"
                  value={bizCountry}
                  onChange={(e) => setBizCountry(e.target.value)}
                />
                <select
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value)}
                  className="h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
                >
                  <option value="Home Services">Home Services</option>
                  <option value="Electrician">Electrician</option>
                  <option value="Plumber">Plumber</option>
                  <option value="Airport Transit">Airport Transit</option>
                  <option value="Hotel">Hotel</option>
                  <option value="Restaurant">Restaurant</option>
                  <option value="Professional Services">Professional Services</option>
                </select>
                <Input
                  placeholder="Website URL"
                  value={bizWebsite}
                  onChange={(e) => setBizWebsite(e.target.value)}
                />
                <select
                  value={bizPlan}
                  onChange={(e) => setBizPlan(e.target.value)}
                  className="h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
                >
                  <option value="Starter">Starter Plan</option>
                  <option value="Growth">Growth Plan</option>
                  <option value="Enterprise">Enterprise Plan</option>
                </select>
              </div>
              <Button type="submit" className="cursor-pointer">
                Create Business Account
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {showAddService && activeBiz && (
        <Card className="backdrop-blur-xl bg-card/85">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Publish Service, Capabilities & Webhook to Nexus Registry
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublishService} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  required
                  placeholder="Service Name (e.g. Airport Express Shuttle)"
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                />
                <Input
                  required
                  placeholder="Category (e.g. Home Services, Airport Transit)"
                  value={svcCategory}
                  onChange={(e) => setSvcCategory(e.target.value)}
                />
                <Input
                  required
                  placeholder="Capability API Endpoint URL"
                  value={svcEndpoint}
                  onChange={(e) => setSvcEndpoint(e.target.value)}
                  className="font-mono"
                />
                <Input
                  placeholder="Status Webhook Callback URL"
                  value={svcWebhook}
                  onChange={(e) => setSvcWebhook(e.target.value)}
                  className="font-mono"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={svcAuth}
                    onChange={(e) => setSvcAuth(e.target.value)}
                    className="h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
                  >
                    <option value="api_key">API Key</option>
                    <option value="oauth2">OAuth 2.0</option>
                    <option value="webhook">Signed Webhook</option>
                  </select>
                  <Input
                    placeholder="Pricing Summary"
                    value={svcPricing}
                    onChange={(e) => setSvcPricing(e.target.value)}
                  />
                </div>
                <Input
                  placeholder="Availability Schedule (e.g. 24/7 Dispatch)"
                  value={svcAvailability}
                  onChange={(e) => setSvcAvailability(e.target.value)}
                />
                <Input
                  placeholder="Supported Capabilities (comma-separated)"
                  value={svcCapabilities}
                  onChange={(e) => setSvcCapabilities(e.target.value)}
                  className="font-mono"
                />
                <Input
                  placeholder="Required Permissions (comma-separated)"
                  value={svcScopes}
                  onChange={(e) => setSvcScopes(e.target.value)}
                  className="font-mono"
                />
                <Textarea
                  required
                  rows={2}
                  placeholder="Describe what Nexus users can accomplish through this service..."
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  className="md:col-span-2"
                />
              </div>
              <Button type="submit" className="cursor-pointer">
                Publish to Discovery & AI Registry
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: "Total Requests", value: data.metrics.totalRequests },
            { label: "Completed", value: data.metrics.completedRequests },
            { label: "Pending", value: data.metrics.pendingRequests },
            { label: "Failed / Declined", value: data.metrics.failedRequests },
            { label: "Active Integrations", value: data.metrics.activeIntegrations },
          ].map((m) => (
            <Card key={m.label} className="backdrop-blur-xl bg-card/80 py-5">
              <CardContent className="px-5">
                <div className="text-xs text-muted-foreground">{m.label}</div>
                <div className="text-2xl font-semibold text-foreground mt-2 font-mono tabular-nums">
                  {m.value}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="backdrop-blur-xl bg-card/85">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Published Services, Capabilities & Endpoints
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!data || data.services.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No business services published yet. Click Publish Service above to expose an API capability.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {data.services.map((svc) => (
                <div key={svc.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <span>{svc.name}</span>
                        <span className="text-xs font-normal text-muted-foreground">·</span>
                        <span
                          className={`text-xs font-medium capitalize ${
                            svc.status === "active" ? "text-emerald-500" : "text-amber-500"
                          }`}
                        >
                          {svc.status}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground font-mono">
                        {svc.authType.toUpperCase()} · {svc.endpointUrl || "Internal Registry"} ·{" "}
                        {svc.capabilities.join(", ")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {svc.pricingSummary} · {svc.availabilityText}
                        {svc.webhookUrl ? ` · Webhook: ${svc.webhookUrl}` : ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (editingSvcId === svc.id) {
                            setEditingSvcId(null);
                          } else {
                            setEditingSvcId(svc.id);
                            setEditPricing(svc.pricingSummary);
                            setEditAvailability(svc.availabilityText);
                            setEditWebhook(svc.webhookUrl || "");
                          }
                        }}
                        className="cursor-pointer"
                      >
                        {editingSvcId === svc.id ? "Cancel Edit" : "Edit"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleServiceStatus(svc)}
                        className="gap-1 cursor-pointer"
                      >
                        {svc.status === "active" ? (
                          <>
                            <Pause className="w-3.5 h-3.5 text-amber-500" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Activate</span>
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTestEndpoint(svc.id)}
                        className="gap-1.5 cursor-pointer"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Test Connection</span>
                      </Button>
                    </div>
                  </div>

                  {editingSvcId === svc.id && (
                    <div className="p-3 bg-background/60 border border-border rounded-lg grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
                      <Input
                        value={editPricing}
                        onChange={(e) => setEditPricing(e.target.value)}
                        placeholder="Pricing summary"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={editAvailability}
                        onChange={(e) => setEditAvailability(e.target.value)}
                        placeholder="Availability"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={editWebhook}
                        onChange={(e) => setEditWebhook(e.target.value)}
                        placeholder="Webhook URL"
                        className="h-8 text-xs font-mono"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleSaveServiceEdit(svc.id)}
                        className="cursor-pointer"
                      >
                        Save Configuration
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="backdrop-blur-xl bg-card/85">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Customer Requests & Workflow Queue
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!data || data.requests.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No customer service requests queued yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Workflow Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.requests.map((reqItem) => (
                  <TableRow key={reqItem.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">{reqItem.title}</div>
                      <div className="text-xs text-muted-foreground">{reqItem.summary}</div>
                      {reqItem.errorMessage && (
                        <div className="text-xs text-destructive mt-0.5">
                          Note: {reqItem.errorMessage}
                        </div>
                      )}
                      {rejectingId === reqItem.id && (
                        <div className="mt-2 flex items-center gap-2">
                          <Input
                            type="text"
                            placeholder="Reason for declining..."
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                            className="h-7 text-xs max-w-xs"
                          />
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() =>
                              handleUpdateRequestStatus(
                                reqItem.id,
                                "cancelled",
                                rejectNote || "Declined by provider"
                              )
                            }
                            className="cursor-pointer"
                          >
                            Confirm Reject
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectNote("");
                            }}
                            className="cursor-pointer"
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {reqItem.serviceName}
                    </TableCell>
                    <TableCell className="text-xs font-medium capitalize text-foreground">
                      {reqItem.status.replace("_", " ")}
                    </TableCell>
                    <TableCell className="text-right space-x-2 whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => handleUpdateRequestStatus(reqItem.id, "in_progress")}
                        className="cursor-pointer"
                      >
                        Accept / Start
                      </Button>
                      <Button
                        size="xs"
                        onClick={() => handleUpdateRequestStatus(reqItem.id, "completed")}
                        className="cursor-pointer"
                      >
                        Complete
                      </Button>
                      <Button
                        variant="destructive"
                        size="xs"
                        onClick={() => setRejectingId(reqItem.id)}
                        className="gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Reject</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
