import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Bell,
  BookmarkPlus,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ActionItem,
  ConversationItem,
  MessageItem,
  ProductItem,
  RealtimeHighlightItem,
  ServiceItem,
  ServiceProviderItem,
} from "../types/nexus";

interface InteractionViewProps {
  conversations: ConversationItem[];
  activeConversationId: number | null;
  messages: MessageItem[];
  actions: ActionItem[];
  services: ServiceItem[];
  sending: boolean;
  userCity: string;
  onSelectConversation: (id: number | null) => void;
  onDeleteConversation: (id: number) => Promise<void>;
  onSendMessage: (
    text: string,
    attachment?: { mimeType: string; dataBase64: string; name: string }
  ) => Promise<void>;
  onConfirmAction: (actionId: number, overrideParams?: Record<string, unknown>) => Promise<void>;
  onCancelAction: (actionId: number) => Promise<void>;
  onConnectService: (serviceId: number) => Promise<void>;
  onCreateProviderRequest: (provider: ServiceProviderItem) => Promise<void>;
  onCreateRealtimeRequest: (item: RealtimeHighlightItem) => Promise<void>;
}

const STARTER_PROMPTS = [
  "I need to travel to the airport tomorrow morning. Find the best option, check the estimated cost, and remind me before I leave.",
  "What is the live weather forecast in my city today, and remind me at 8 AM if I need an umbrella?",
  "Find top-rated plumbers open today near me with pricing",
  "Compare current prices and specs of MacBook Air M3 vs Dell XPS 13",
];

function ProductThumb({ product }: { product: ProductItem }) {
  const [imgError, setImgError] = useState(false);
  if (imgError || !product.imageUrl) {
    return (
      <div className="aspect-[4/3] w-full rounded-lg bg-muted border border-border flex flex-col items-center justify-center p-4 text-center">
        <Laptop className="w-7 h-7 text-muted-foreground mb-2" />
        <span className="text-xs font-medium text-muted-foreground">{product.name}</span>
      </div>
    );
  }
  return (
    <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-muted border border-border">
      <img
        src={product.imageUrl}
        alt={product.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function InteractionView({
  conversations,
  activeConversationId,
  messages,
  actions,
  services,
  sending,
  userCity,
  onSelectConversation,
  onDeleteConversation,
  onSendMessage,
  onConfirmAction,
  onCancelAction,
  onConnectService,
  onCreateProviderRequest,
  onCreateRealtimeRequest,
}: InteractionViewProps) {
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<{
    mimeType: string;
    dataBase64: string;
    name: string;
  } | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<number | null>(null);
  const [connectingServiceId, setConnectingServiceId] = useState<number | null>(null);
  const [savingHighlightKey, setSavingHighlightKey] = useState<string | null>(null);
  const [requestingProvId, setRequestingProvId] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);
  const [mobileThreadsOpen, setMobileThreadsOpen] = useState(false);
  const [editableTitles, setEditableTitles] = useState<Record<number, string>>({});
  const [editableParticipants, setEditableParticipants] = useState<Record<number, string>>({});
  const [editableDueIso, setEditableDueIso] = useState<Record<number, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const actionById = new Map(actions.map((a) => [a.id, a]));
  const serviceById = new Map(services.map((s) => [s.id, s]));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setVoiceError("Attachment must be smaller than 6 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setAttachment({
        mimeType: file.type || "application/octet-stream",
        dataBase64: base64,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError("Voice recognition is not supported in this browser. Type your request below.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join(" ");
      setInput(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError("Microphone access was blocked or unavailable.");
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    const att = attachment || undefined;
    setInput("");
    setAttachment(null);
    await onSendMessage(text, att);
  };

  const handleCopyMessage = async (msgId: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(msgId);
      toast.success("Copied response to clipboard");
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:h-[calc(100vh-136px)] min-h-[580px]">
      {/* Mobile Threads Bar */}
      <div className="lg:hidden flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMobileThreadsOpen((v) => !v)}
          className="gap-2 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>
            {mobileThreadsOpen ? "Hide Threads" : `Conversations (${conversations.length})`}
          </span>
        </Button>
        <Button
          size="sm"
          onClick={() => {
            onSelectConversation(null);
            setMobileThreadsOpen(false);
          }}
          className="gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Thread</span>
        </Button>
      </div>

      {/* Thread History Panel */}
      <Card
        className={`lg:col-span-3 backdrop-blur-xl bg-card/85 flex-col overflow-hidden py-0 gap-0 ${
          mobileThreadsOpen ? "flex max-h-72" : "hidden lg:flex"
        }`}
      >
        <CardHeader className="p-4 border-b border-border flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold">Conversations</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              onSelectConversation(null);
              setMobileThreadsOpen(false);
            }}
            className="h-7 px-2.5 text-xs gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </Button>
        </CardHeader>

        <ScrollArea className="flex-1">
          <div className="divide-y divide-border/70">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No previous sessions yet. Ask anything on the right.
              </div>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      active ? "bg-accent/70" : "hover:bg-muted/50"
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSelectConversation(conv.id);
                        setMobileThreadsOpen(false);
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div
                        className={`text-sm font-medium truncate ${
                          active ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {conv.title}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 truncate">
                        {conv.primaryIntent} · {new Date(conv.updatedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      onClick={() => onDeleteConversation(conv.id)}
                      title="Delete thread"
                      className="opacity-70 lg:opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </Card>

      {/* Main Orchestration Canvas */}
      <Card className="lg:col-span-9 backdrop-blur-xl bg-card/85 flex flex-col overflow-hidden py-0 gap-0 min-h-[540px]">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-foreground">
              Universal Interaction Engine
            </h1>
            <p className="text-xs text-muted-foreground">
              Context: {userCity} · Live Google Search grounding · Explicit approval gate
            </p>
          </div>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            {messages.length} messages
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-background/35">
          {messages.length === 0 && (
            <div className="max-w-2xl mx-auto py-8 space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold text-foreground text-balance">
                  Ask anything—Project Nexus brings live answers and action plans.
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Request real-time weather, flights, local providers in any city, hardware comparisons, or meeting schedules. Nexus pulls live search findings, presents structured options, and awaits your approval before executing actions.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    onClick={() => onSendMessage(sample)}
                    disabled={sending}
                    className="text-left p-4 bg-card/80 border border-border rounded-xl hover:border-primary/60 hover:bg-accent/40 transition-colors text-sm font-medium text-foreground cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-end"
                >
                  <div className="max-w-xl bg-primary text-primary-foreground rounded-xl px-4 py-3 space-y-1.5 shadow-sm">
                    {msg.attachmentName && (
                      <div className="text-xs opacity-85 flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{msg.attachmentName}</span>
                      </div>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </motion.div>
              );
            }

            const payload = msg.structuredPayload;
            const linkedAction = payload?.actionId ? actionById.get(payload.actionId) : undefined;
            const liveService = payload?.service?.id ? serviceById.get(payload.service.id) : undefined;
            const isServiceConnected = liveService
              ? liveService.connectionStatus === "connected"
              : Boolean(payload?.service?.isConnected);

            const freshnessLabel =
              payload?.dataFreshness === "estimated"
                ? "Estimated Pricing & Timing"
                : payload?.dataFreshness === "unavailable"
                ? "Live Feed Unavailable"
                : "Verified Live Data";

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 max-w-4xl"
              >
                <Card className="backdrop-blur-xl bg-card/90 border border-border/80">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      {payload?.intentCategory ? (
                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                          <span className="font-medium text-primary">{payload.intentCategory}</span>
                          <span aria-hidden="true">·</span>
                          <span>{payload.primaryIntent}</span>
                          <span aria-hidden="true">·</span>
                          <span>{freshnessLabel}</span>
                          {payload.service && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Service: {payload.service.name}</span>
                            </>
                          )}
                        </div>
                      ) : (
                        <div />
                      )}

                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                        title="Copy response"
                        className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                      >
                        {copiedMsgId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </div>

                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>

                    {/* Live Real-Time Search Highlights for Any Scenario */}
                    {payload?.realtimeHighlights && payload.realtimeHighlights.length > 0 && (
                      <div className="border-t border-border pt-4 space-y-3">
                        <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-primary" />
                          <span>Real-Time Results & Actionable Options</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {payload.realtimeHighlights.map((item, idx) => {
                            const highlightKey = `${msg.id}-${idx}`;
                            return (
                              <div
                                key={`${item.title}-${idx}`}
                                className="p-4 rounded-lg border border-border bg-background/55 flex flex-col justify-between gap-3"
                              >
                                <div className="space-y-1.5">
                                  <div className="text-xs text-muted-foreground">
                                    {item.category}
                                    {item.location ? ` · ${item.location}` : ""}
                                  </div>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="text-sm font-semibold text-foreground">
                                      {item.title}
                                    </div>
                                    {item.metric && (
                                      <span className="text-xs font-mono font-semibold text-primary tabular-nums shrink-0">
                                        {item.metric}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground leading-relaxed">
                                    {item.detail}
                                  </p>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={savingHighlightKey === highlightKey}
                                    onClick={async () => {
                                      setSavingHighlightKey(highlightKey);
                                      try {
                                        await onCreateRealtimeRequest(item);
                                      } finally {
                                        setSavingHighlightKey(null);
                                      }
                                    }}
                                    className="h-7 px-2.5 text-xs gap-1 cursor-pointer"
                                  >
                                    <BookmarkPlus className="w-3.5 h-3.5" />
                                    <span>
                                      {savingHighlightKey === highlightKey
                                        ? "Saving..."
                                        : "Save / Request"}
                                    </span>
                                  </Button>
                                  {item.url && (
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                    >
                                      <span>Source</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Grounding Web Sources */}
                    {payload?.groundingSources && payload.groundingSources.length > 0 && (
                      <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                        <span className="font-medium text-foreground">Live Sources:</span>
                        {payload.groundingSources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline truncate max-w-[220px]"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Multi-Step Task Plan */}
                    {payload?.planSteps && payload.planSteps.length > 0 && (
                      <div className="border-t border-border pt-3 space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">
                          Structured Execution Plan
                        </div>
                        <ol className="space-y-1.5">
                          {payload.planSteps.map((step) => {
                            const effectiveStatus =
                              linkedAction?.status === "completed" ? "completed" : step.status;
                            return (
                              <li
                                key={`${step.stepNumber}-${step.title}`}
                                className="flex items-center justify-between gap-3 text-xs py-1.5 px-3 bg-background/55 rounded-md border border-border/80"
                              >
                                <span className="text-foreground">
                                  <span className="font-mono text-muted-foreground mr-2">
                                    0{step.stepNumber}.
                                  </span>
                                  {step.title}
                                </span>
                                <span className="font-mono text-muted-foreground shrink-0">
                                  {step.capability} ·{" "}
                                  <span
                                    className={
                                      effectiveStatus === "completed"
                                        ? "text-emerald-500"
                                        : effectiveStatus === "awaiting_approval"
                                        ? "text-amber-500"
                                        : "text-muted-foreground"
                                    }
                                  >
                                    {effectiveStatus.replace("_", " ")}
                                  </span>
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}

                    {payload?.missingParameters && payload.missingParameters.length > 0 && (
                      <div className="text-xs text-amber-500 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-2.5">
                        Missing details: {payload.missingParameters.join(", ")}
                        {payload.clarifyingQuestion ? ` — ${payload.clarifyingQuestion}` : ""}
                      </div>
                    )}

                    {/* Live-Aware Service Connection Gate */}
                    {payload?.service && !isServiceConnected && (
                      <div className="p-4 bg-background/55 border border-border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-foreground">
                            Authorization required for {payload.service.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Requested scopes: {payload.service.requiredPermissions.join(", ")}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={async () => {
                            setConnectingServiceId(payload.service!.id);
                            try {
                              await onConnectService(payload.service!.id);
                            } finally {
                              setConnectingServiceId(null);
                            }
                          }}
                          disabled={connectingServiceId === payload.service.id}
                          className="cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {connectingServiceId === payload.service.id
                            ? "Authorizing..."
                            : "Grant Permission"}
                        </Button>
                      </div>
                    )}

                    {/* Calendar Preview */}
                    {payload?.calendarPreview && payload.calendarPreview.length > 0 && (
                      <div className="border-t border-border pt-4 space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">
                          Existing Schedule Checked
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {payload.calendarPreview.map((ev) => (
                            <div
                              key={ev.id}
                              className="p-3 bg-background/55 border border-border rounded-lg text-xs"
                            >
                              <div className="font-medium text-foreground">{ev.title}</div>
                              <div className="text-muted-foreground font-mono tabular-nums mt-0.5">
                                {ev.startIso.replace("T", " ").slice(0, 16)} —{" "}
                                {ev.endIso.slice(11, 16)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action Confirmation Gate */}
                    {linkedAction && (
                      <div className="border border-border rounded-lg p-4 bg-background/60 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-medium">
                            {linkedAction.status === "completed" ? (
                              <span className="inline-flex items-center gap-1.5 text-emerald-500">
                                <CheckCircle2 className="w-4 h-4" />
                                Completed · Ref {linkedAction.providerRef}
                              </span>
                            ) : linkedAction.status === "cancelled" ? (
                              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                <XCircle className="w-4 h-4" />
                                Cancelled
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-amber-500">
                                <ShieldCheck className="w-4 h-4" />
                                Awaiting Approval · {linkedAction.serviceName}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono text-muted-foreground">
                            Scopes: {(linkedAction.requiredScopes || []).join(", ")}
                          </span>
                        </div>

                        {linkedAction.status === "awaiting_confirmation" &&
                        linkedAction.actionType === "schedule" ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className="block text-xs text-muted-foreground mb-1">
                                Event Title
                              </label>
                              <Input
                                type="text"
                                value={editableTitles[linkedAction.id] ?? linkedAction.title}
                                onChange={(e) =>
                                  setEditableTitles((p) => ({
                                    ...p,
                                    [linkedAction.id]: e.target.value,
                                  }))
                                }
                                className="h-8 text-sm bg-background"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-muted-foreground mb-1">
                                Participants
                              </label>
                              <Input
                                type="text"
                                value={
                                  editableParticipants[linkedAction.id] ??
                                  String(linkedAction.params?.participants || "Team Sync")
                                }
                                onChange={(e) =>
                                  setEditableParticipants((p) => ({
                                    ...p,
                                    [linkedAction.id]: e.target.value,
                                  }))
                                }
                                className="h-8 text-sm bg-background"
                              />
                            </div>
                            <div className="sm:col-span-2 text-xs text-muted-foreground font-mono tabular-nums flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>
                                {String(linkedAction.params?.startIso || "").replace("T", " ")} →{" "}
                                {String(linkedAction.params?.endIso || "").slice(11, 16) || "30m"}
                              </span>
                            </div>
                          </div>
                        ) : linkedAction.status === "awaiting_confirmation" &&
                          linkedAction.actionType === "reminder" ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className="block text-xs text-muted-foreground mb-1">
                                Reminder Title
                              </label>
                              <Input
                                type="text"
                                value={editableTitles[linkedAction.id] ?? linkedAction.title}
                                onChange={(e) =>
                                  setEditableTitles((p) => ({
                                    ...p,
                                    [linkedAction.id]: e.target.value,
                                  }))
                                }
                                className="h-8 text-sm bg-background"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-muted-foreground mb-1">
                                Remind At
                              </label>
                              <Input
                                type="text"
                                value={
                                  editableDueIso[linkedAction.id] ??
                                  String(
                                    linkedAction.params?.dueIso ||
                                      linkedAction.params?.startIso ||
                                      "Tomorrow 06:15"
                                  )
                                }
                                onChange={(e) =>
                                  setEditableDueIso((p) => ({
                                    ...p,
                                    [linkedAction.id]: e.target.value,
                                  }))
                                }
                                className="h-8 text-sm bg-background font-mono"
                              />
                            </div>
                            <div className="sm:col-span-2 text-xs text-muted-foreground flex items-center gap-2">
                              <Bell className="w-3.5 h-3.5" />
                              <span>{linkedAction.summary}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm font-medium text-foreground">
                            {linkedAction.title}
                            <p className="text-xs font-normal text-muted-foreground mt-0.5">
                              {linkedAction.summary}
                            </p>
                          </div>
                        )}

                        {linkedAction.status === "awaiting_confirmation" && (
                          <div className="flex items-center gap-3 pt-1">
                            <Button
                              size="sm"
                              onClick={async () => {
                                setBusyActionId(linkedAction.id);
                                try {
                                  await onConfirmAction(linkedAction.id, {
                                    title: editableTitles[linkedAction.id] || linkedAction.title,
                                    participants:
                                      editableParticipants[linkedAction.id] ||
                                      linkedAction.params?.participants,
                                    dueIso:
                                      editableDueIso[linkedAction.id] ||
                                      linkedAction.params?.dueIso,
                                  });
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              disabled={busyActionId === linkedAction.id}
                              className="cursor-pointer"
                            >
                              {busyActionId === linkedAction.id
                                ? "Executing..."
                                : "Confirm & Execute"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                setBusyActionId(linkedAction.id);
                                try {
                                  await onCancelAction(linkedAction.id);
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              disabled={busyActionId === linkedAction.id}
                              className="cursor-pointer"
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Seeded Local Partner Results */}
                    {payload?.providers && payload.providers.length > 0 && (
                      <div className="border-t border-border pt-4 space-y-3">
                        <div className="text-xs font-medium text-muted-foreground">
                          Verified Partner Providers
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {payload.providers.map((prov) => (
                            <div
                              key={prov.id}
                              className="p-4 border border-border rounded-lg bg-background/55 flex flex-col justify-between gap-3"
                            >
                              <div className="space-y-1.5">
                                <div className="text-sm font-semibold text-foreground">
                                  {prov.name}
                                </div>
                                <div className="text-xs text-muted-foreground flex items-center gap-2 font-mono tabular-nums">
                                  <span className="inline-flex items-center gap-1 text-foreground">
                                    <Star className="w-3 h-3 text-amber-500" />
                                    {prov.rating.toFixed(1)}
                                  </span>
                                  <span>·</span>
                                  <span>{prov.distanceKm} km</span>
                                  <span>·</span>
                                  <span>{prov.priceRange}</span>
                                </div>
                                <div className="text-xs text-muted-foreground flex items-start gap-1">
                                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>{prov.address}</span>
                                </div>
                                <div className="text-xs text-emerald-500 font-medium">
                                  {prov.availabilityText}
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={requestingProvId === prov.id}
                                onClick={async () => {
                                  setRequestingProvId(prov.id);
                                  try {
                                    await onCreateProviderRequest(prov);
                                  } finally {
                                    setRequestingProvId(null);
                                  }
                                }}
                                className="w-full cursor-pointer"
                              >
                                {requestingProvId === prov.id ? "Preparing..." : "Request Booking"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Product Comparison Matrix */}
                    {payload?.products && payload.products.length > 0 && (
                      <div className="border-t border-border pt-4 space-y-4">
                        <div className="text-xs font-medium text-muted-foreground">
                          Side-by-Side Specification Comparison
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {payload.products.map((prod) => (
                            <div
                              key={prod.id}
                              className="border border-border rounded-lg p-4 bg-background/55 flex flex-col justify-between gap-4"
                            >
                              <div className="space-y-3">
                                <ProductThumb product={prod} />
                                <div>
                                  <div className="text-xs text-muted-foreground">
                                    {prod.brand} · Rating {prod.rating}
                                  </div>
                                  <div className="text-sm font-semibold text-foreground mt-0.5">
                                    {prod.name}
                                  </div>
                                  <div className="text-lg font-semibold text-primary font-mono tabular-nums mt-1">
                                    ${prod.priceUsd.toLocaleString()}
                                  </div>
                                </div>
                                <dl className="divide-y divide-border/70 text-xs">
                                  {Object.entries(prod.specs).map(([k, v]) => (
                                    <div key={k} className="py-1.5 flex justify-between gap-2">
                                      <dt className="text-muted-foreground shrink-0">{k}</dt>
                                      <dd className="text-foreground text-right font-medium">
                                        {v}
                                      </dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                              <a
                                href={prod.purchaseUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 w-full py-2 text-xs font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                              >
                                <span>Buy at {prod.retailerName}</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quick Replies */}
                    {payload?.suggestedQuickReplies && payload.suggestedQuickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {payload.suggestedQuickReplies.map((reply) => (
                          <Button
                            key={reply}
                            variant="outline"
                            size="sm"
                            onClick={() => onSendMessage(reply)}
                            disabled={sending}
                            className="h-7 px-3 text-xs cursor-pointer"
                          >
                            {reply}
                          </Button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}

          {sending && (
            <Card className="max-w-2xl backdrop-blur-xl bg-card/85">
              <CardContent className="p-4 space-y-2.5">
                <div className="text-xs font-medium text-primary">
                  Searching live web data, building execution steps, and checking connected capabilities...
                </div>
                <div className="space-y-2 animate-pulse">
                  <div className="h-3 w-4/5 rounded bg-muted" />
                  <div className="h-3 w-3/5 rounded bg-muted" />
                </div>
              </CardContent>
            </Card>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-border bg-card/90 space-y-2">
          {voiceError && <div className="text-xs text-destructive">{voiceError}</div>}
          {attachment && (
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/30 rounded-md text-xs text-primary">
              <Paperclip className="w-3.5 h-3.5" />
              <span>{attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="hover:text-foreground cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.md,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image or document"
              className="h-10 w-10 cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant={listening ? "destructive" : "outline"}
              size="icon"
              onClick={toggleVoiceInput}
              title={listening ? "Stop voice input" : "Start voice input"}
              className="h-10 w-10 cursor-pointer shrink-0"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything: live weather, flights, local places, product prices, meetings, or reminders..."
              className="flex-1 h-10 bg-background/60 text-sm"
            />
            <Button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-10 px-4 gap-2 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
