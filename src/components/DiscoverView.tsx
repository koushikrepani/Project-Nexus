import { useState } from "react";
import { MapPin, Search, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ServiceItem, ServiceProviderItem } from "../types/nexus";

interface DiscoverViewProps {
  providers: ServiceProviderItem[];
  services: ServiceItem[];
  userCity: string;
  onUpdateCity: (city: string) => Promise<void>;
  onRequestProvider: (provider: ServiceProviderItem) => Promise<void>;
  onConnectService: (serviceId: number) => Promise<void>;
}

const CATEGORIES = [
  "All",
  "Electrician",
  "Plumber",
  "Airport Transit",
  "Restaurant",
  "Hotel",
  "Home Services",
  "Productivity",
  "Shopping",
  "Travel",
];

export function DiscoverView({
  providers,
  services,
  userCity,
  onUpdateCity,
  onRequestProvider,
  onConnectService,
}: DiscoverViewProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [locating, setLocating] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<number | null>(null);

  const filteredProviders = providers.filter((p) => {
    const catOk =
      category === "All" ||
      p.category.toLowerCase().includes(category.toLowerCase());
    const qOk =
      !query.trim() ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.city.toLowerCase().includes(query.toLowerCase()) ||
      p.capabilities.some((c) => c.toLowerCase().includes(query.toLowerCase()));
    return catOk && qOk;
  });

  const filteredServices = services.filter((s) => {
    const catOk =
      category === "All" ||
      s.category.toLowerCase().includes(category.toLowerCase());
    const qOk =
      !query.trim() ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase());
    return catOk && qOk;
  });

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Browser geolocation is unavailable.");
      return;
    }
    setLocating(true);
    setGeoStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGeoStatus(
          `Location permitted (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`
        );
        setLocating(false);
      },
      () => {
        setGeoStatus(`Using profile location: ${userCity}`);
        setLocating(false);
      }
    );
  };

  return (
    <div className="space-y-8">
      <Card className="backdrop-blur-xl bg-card/85">
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">
                Discover Services & Local Providers
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Explore connected digital capabilities and verified local businesses near {userCity}.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={userCity}
                onChange={(e) => onUpdateCity(e.target.value)}
                className="h-9 px-3 text-sm bg-background/70 border border-input rounded-lg text-foreground"
              >
                <option value="Bengaluru">Bengaluru</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="San Francisco">San Francisco</option>
                <option value="London">London</option>
              </select>
              <Button
                variant="outline"
                onClick={handleUseLocation}
                disabled={locating}
                className="h-9 gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-primary" />
                <span>{locating ? "Checking..." : "Use GPS"}</span>
              </Button>
            </div>
          </div>

          {geoStatus && <div className="text-xs text-emerald-500">{geoStatus}</div>}

          <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search providers, categories, or capabilities..."
                className="pl-10 h-10 bg-background/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-muted/70 rounded-lg">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    category === cat
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Local Providers Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Local & Partner Service Providers
          </h2>
          <span className="text-xs text-muted-foreground font-mono tabular-nums">
            {filteredProviders.length} results
          </span>
        </div>

        {filteredProviders.length === 0 ? (
          <Card className="backdrop-blur-xl bg-card/80">
            <CardContent className="p-10 text-center text-sm text-muted-foreground">
              No local providers match the current filter. Try asking in Interaction for live local results anywhere.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProviders.map((prov) => (
              <Card key={prov.id} className="backdrop-blur-xl bg-card/85 flex flex-col justify-between">
                <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">
                      {prov.category} · {prov.city} · {prov.distanceKm} km
                    </div>
                    <div className="text-base font-semibold text-foreground">{prov.name}</div>
                    <div className="text-xs text-muted-foreground">{prov.address}</div>
                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-foreground font-medium">
                        <Star className="w-3.5 h-3.5 text-amber-500" />
                        {prov.rating.toFixed(1)} ({prov.reviewCount})
                      </span>
                      <span className="text-muted-foreground">·</span>
                      <span className="text-foreground">{prov.priceRange}</span>
                    </div>
                    <div className="text-xs text-emerald-500 font-medium">
                      {prov.availabilityText}
                    </div>
                    <div className="text-xs text-muted-foreground pt-1">
                      {prov.capabilities.join(" · ")}
                    </div>
                  </div>

                  <Button
                    onClick={async () => {
                      setRequestingId(prov.id);
                      try {
                        await onRequestProvider(prov);
                      } finally {
                        setRequestingId(null);
                      }
                    }}
                    disabled={requestingId === prov.id}
                    className="w-full cursor-pointer"
                  >
                    {requestingId === prov.id ? "Preparing request..." : "Request Service"}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Platform Integrations Catalog */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Digital Service Capabilities
          </h2>
          <span className="text-xs text-muted-foreground font-mono tabular-nums">
            {filteredServices.length} capabilities
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.map((svc) => (
            <Card key={svc.id} className="backdrop-blur-xl bg-card/85 flex flex-col justify-between">
              <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs text-muted-foreground">
                    {svc.category} · {svc.provider}
                  </div>
                  <div className="text-base font-semibold text-foreground">{svc.name}</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {svc.description}
                  </p>
                  <div className="text-xs text-muted-foreground pt-1">
                    Capabilities: {svc.capabilities.join(" · ")}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border">
                  <span className="text-xs font-medium text-muted-foreground">
                    {svc.pricingSummary}
                  </span>
                  {svc.connectionStatus === "connected" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Connected
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onConnectService(svc.id)}
                      className="h-7 px-3 text-xs cursor-pointer"
                    >
                      Connect
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
