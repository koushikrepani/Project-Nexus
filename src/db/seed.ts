import { eq } from "drizzle-orm";
import { db } from "./index.ts";
import {
  users,
  services,
  userConnections,
  serviceProviders,
  products,
  calendarEvents,
  businesses,
  notifications,
  reminders,
} from "./schema.ts";

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  avatarUrl?: string
) {
  try {
    const safeName =
      displayName && displayName.trim().length > 0 ? displayName.trim() : email.split("@")[0];
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: safeName,
        avatarUrl: avatarUrl || "/src/assets/images/avatar_nexus_user_1796819883895.jpg",
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error("Database getOrCreateUser failed:", error);
    throw new Error("Failed to synchronize user account.", { cause: error });
  }
}

export async function ensurePlatformCatalogSeeded() {
  try {
    const existingServices = await db.select().from(services).limit(1);
    if (existingServices.length === 0) {
      const [demoBiz] = await db
        .insert(businesses)
        .values({
          ownerUid: "system_nexus",
          name: "VoltCraft & UrbanGrid Partners",
          contactPerson: "Arjun Menon",
          email: "partners@urbangrid.example",
          contactNumber: "+91 80 4112 8900",
          address: "42 Indiranagar 100ft Rd, Bengaluru",
          country: "India",
          category: "Home Services",
          website: "https://urbangrid.example",
          verified: true,
          plan: "Growth",
          status: "approved",
        })
        .returning();

      await db.insert(services).values([
        {
          slug: "google-calendar",
          name: "Calendar & Reminders Sync",
          provider: "Google Workspace Calendar",
          category: "Productivity",
          description:
            "Inspect real-time schedule availability, resolve conflicts, create confirmed calendar events, and manage reminders.",
          capabilities: [
            "check_availability",
            "create_booking",
            "create_reminder",
            "List upcoming meetings",
          ],
          requiredPermissions: ["calendar.events.read", "calendar.events.write", "reminders.write"],
          pricingSummary: "Free with account",
          availabilityText: "Live Sync",
          endpointUrl: "https://www.googleapis.com/calendar/v3/calendars/primary/events",
          authType: "oauth2",
          isSystem: true,
          status: "active",
        },
        {
          slug: "nexus-maps-local",
          name: "Local Service Discovery",
          provider: "Nexus Spatial & Local Directory",
          category: "Home Services",
          description:
            "Locate verified electricians, plumbers, dining venues, and nearby specialists using permitted location coordinates.",
          capabilities: ["search_businesses", "get_business_details", "get_service_pricing"],
          requiredPermissions: ["location.read", "service.request.create"],
          pricingSummary: "No platform fee",
          availabilityText: "Live Directory",
          endpointUrl: "https://api.nexus.local/v1/providers/search",
          authType: "oauth2",
          isSystem: true,
          status: "active",
        },
        {
          slug: "nexus-commerce-compare",
          name: "Commerce & Spec Compare",
          provider: "Nexus Verified Catalog",
          category: "Shopping",
          description:
            "Compare hardware specifications, benchmark pricing across verified retailers, and open direct purchase links.",
          capabilities: ["search_products", "compare_products"],
          requiredPermissions: ["catalog.read"],
          pricingSummary: "Included",
          availabilityText: "Catalog Sync",
          endpointUrl: "https://api.nexus.local/v1/catalog/compare",
          authType: "api_key",
          isSystem: true,
          status: "active",
        },
        {
          slug: "nexus-travel-stays",
          name: "Travel, Airport Transit & Stays",
          provider: "Meridian Mobility & Hospitality API",
          category: "Travel",
          description:
            "Compare airport transfers, intercity transport options, and vetted hotel rates with estimated fares and travel times.",
          capabilities: ["airport_transit", "check_availability", "create_booking"],
          requiredPermissions: ["travel.search", "booking.hold"],
          pricingSummary: "Pay provider directly",
          availabilityText: "Estimated + Live Quotes",
          endpointUrl: "https://api.meridian-stays.example/v2/availability",
          authType: "oauth2",
          isSystem: true,
          status: "active",
        },
        {
          slug: "urbangrid-home-dispatch",
          businessId: demoBiz.id,
          name: "UrbanGrid Home Dispatch",
          provider: "VoltCraft & UrbanGrid Partners",
          category: "Home Services",
          description:
            "Direct certified electrical, plumbing, HVAC, and emergency home maintenance booking with live slot confirmation.",
          capabilities: ["create_booking", "get_service_pricing", "check_availability"],
          requiredPermissions: ["location.read", "contact.share"],
          pricingSummary: "$29 diagnostic",
          availabilityText: "Same-day slots",
          endpointUrl: "https://api.urbangrid.example/v1/dispatch",
          authType: "api_key",
          isSystem: false,
          status: "active",
        },
        {
          slug: "workspace-mail",
          name: "Authorized Mail Dispatch",
          provider: "Workspace Mail Gateway",
          category: "Communication",
          description:
            "Draft and send explicit user-confirmed follow-up summaries and vendor inquiry emails.",
          capabilities: ["Draft email", "Send confirmed message"],
          requiredPermissions: ["mail.send.confirmed"],
          pricingSummary: "Included",
          availabilityText: "On Demand",
          endpointUrl: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
          authType: "oauth2",
          isSystem: true,
          status: "active",
        },
      ]);
    }

    const existingProviders = await db.select().from(serviceProviders);
    if (existingProviders.length === 0) {
      await db.insert(serviceProviders).values([
        {
          name: "VoltCraft Certified Electricians",
          category: "Electrician",
          city: "Bengaluru",
          address: "42 Indiranagar 100ft Rd, Bengaluru",
          distanceKm: 1.4,
          rating: 4.9,
          reviewCount: 184,
          priceRange: "$25 - $65",
          availabilityText: "Next slot today · 2:30 PM",
          phone: "+91 80 4112 8901",
          verified: true,
          capabilities: ["Circuit breaker repair", "Smart panel wiring", "Emergency diagnostics"],
        },
        {
          name: "Apex Spark Electrical & Solar",
          category: "Electrician",
          city: "Bengaluru",
          address: "19 Koramangala 4th Block, Bengaluru",
          distanceKm: 2.8,
          rating: 4.8,
          reviewCount: 112,
          priceRange: "$30 - $80",
          availabilityText: "Available within 90 mins",
          phone: "+91 80 4119 3210",
          verified: true,
          capabilities: ["UPS & inverter setup", "Load balancing", "EV charger installation"],
        },
        {
          name: "FlowGuard Plumbing & Leak Repair",
          category: "Plumber",
          city: "Bengaluru",
          address: "77 HSR Layout Sector 2, Bengaluru",
          distanceKm: 2.1,
          rating: 4.8,
          reviewCount: 147,
          priceRange: "$20 - $60",
          availabilityText: "Next slot today · 3:15 PM",
          phone: "+91 80 4134 5510",
          verified: true,
          capabilities: ["Pipe leak detection", "Water heater service", "Fixture installation"],
        },
        {
          name: "Metro Express Airport Shuttle",
          category: "Airport Transit",
          city: "Bengaluru",
          address: "KIA Express Corridor · Pickup at Doorstep",
          distanceKm: 0.5,
          rating: 4.7,
          reviewCount: 512,
          priceRange: "$14 - $18 (Est. 48 mins)",
          availabilityText: "Departures every 20 mins · 5:00 AM onwards",
          phone: "+91 80 4090 1122",
          verified: true,
          capabilities: ["Guaranteed morning pickup", "Luggage space", "Live flight buffer"],
        },
        {
          name: "Skyline Electric Cab Priority",
          category: "Airport Transit",
          city: "Bengaluru",
          address: "Citywide On-Demand Airport Transfer",
          distanceKm: 0.9,
          rating: 4.9,
          reviewCount: 689,
          priceRange: "$22 - $27 (Est. 38 mins)",
          availabilityText: "Pre-book tomorrow 6:00 AM",
          phone: "+91 80 4099 7788",
          verified: true,
          capabilities: ["Private EV Sedan", "Direct toll expressway", "Flight delay wait"],
        },
        {
          name: "Saffron Hearth Kitchen & Table",
          category: "Restaurant",
          city: "Bengaluru",
          address: "14 Lavelle Road, Bengaluru",
          distanceKm: 1.9,
          rating: 4.8,
          reviewCount: 340,
          priceRange: "$25 - $45 / guest",
          availabilityText: "Tables open tonight · 7:30 PM",
          phone: "+91 80 4110 9922",
          verified: true,
          capabilities: ["Table reservation", "Private dining", "Dietary menu"],
        },
        {
          name: "Meridian Grand Residency",
          category: "Hotel",
          city: "Hyderabad",
          address: "HITEC City Main Rd, Madhapur, Hyderabad",
          distanceKm: 2.1,
          rating: 4.8,
          reviewCount: 428,
          priceRange: "$115 / night",
          availabilityText: "14 rooms available",
          phone: "+91 40 6612 4400",
          verified: true,
          capabilities: ["Free cancellation", "Airport shuttle", "Breakfast included"],
        },
      ]);
    } else if (!existingProviders.some((p) => p.category === "Airport Transit")) {
      await db.insert(serviceProviders).values([
        {
          name: "FlowGuard Plumbing & Leak Repair",
          category: "Plumber",
          city: "Bengaluru",
          address: "77 HSR Layout Sector 2, Bengaluru",
          distanceKm: 2.1,
          rating: 4.8,
          reviewCount: 147,
          priceRange: "$20 - $60",
          availabilityText: "Next slot today · 3:15 PM",
          phone: "+91 80 4134 5510",
          verified: true,
          capabilities: ["Pipe leak detection", "Water heater service", "Fixture installation"],
        },
        {
          name: "Metro Express Airport Shuttle",
          category: "Airport Transit",
          city: "Bengaluru",
          address: "KIA Express Corridor · Pickup at Doorstep",
          distanceKm: 0.5,
          rating: 4.7,
          reviewCount: 512,
          priceRange: "$14 - $18 (Est. 48 mins)",
          availabilityText: "Departures every 20 mins · 5:00 AM onwards",
          phone: "+91 80 4090 1122",
          verified: true,
          capabilities: ["Guaranteed morning pickup", "Luggage space", "Live flight buffer"],
        },
        {
          name: "Skyline Electric Cab Priority",
          category: "Airport Transit",
          city: "Bengaluru",
          address: "Citywide On-Demand Airport Transfer",
          distanceKm: 0.9,
          rating: 4.9,
          reviewCount: 689,
          priceRange: "$22 - $27 (Est. 38 mins)",
          availabilityText: "Pre-book tomorrow 6:00 AM",
          phone: "+91 80 4099 7788",
          verified: true,
          capabilities: ["Private EV Sedan", "Direct toll expressway", "Flight delay wait"],
        },
      ]);
    }

    const existingProducts = await db.select().from(products).limit(1);
    if (existingProducts.length === 0) {
      await db.insert(products).values([
        {
          slug: "thinkpad-x1-carbon-gen13",
          name: "Workspace Pro 14 Carbon",
          brand: "Apex Computing",
          category: "Laptop",
          priceUsd: 1649,
          specs: {
            Processor: "Core Ultra 7 258V (8-Core, 4.8 GHz)",
            Memory: "32 GB LPDDR5x-8533",
            Storage: "1 TB PCIe Gen4 NVMe SSD",
            Display: "14.0\" 2.8K OLED 120Hz Anti-Glare",
            Battery: "57 Wh · up to 16.5 hrs",
            Weight: "1.09 kg (2.40 lbs)",
            Ports: "2x Thunderbolt 4, 2x USB-A, HDMI 2.1",
            BestFor: "Heavy multitasking, coding, travel durability",
          },
          imageUrl: "/src/assets/images/laptop_pro_workstation_1796819883284.jpg",
          retailerName: "Apex Direct Store",
          purchaseUrl: "https://example.com/shop/workspace-pro-14-carbon",
          rating: 4.8,
        },
        {
          slug: "altitude-s14-ultrabook",
          name: "Altitude S14 Ultrabook",
          brand: "Meridian Hardware",
          category: "Laptop",
          priceUsd: 1299,
          specs: {
            Processor: "M-Series Pro 10-Core (Unified NPU)",
            Memory: "24 GB Unified Memory",
            Storage: "512 GB High-Speed NVMe SSD",
            Display: "14.2\" Liquid IPS 2560x1600 120Hz",
            Battery: "66 Wh · up to 19.0 hrs",
            Weight: "1.24 kg (2.73 lbs)",
            Ports: "2x Thunderbolt 4, MagCharge, 3.5mm Audio",
            BestFor: "All-day battery, quiet thermal performance, value",
          },
          imageUrl: "/src/assets/images/laptop_ultrabook_silver_1796819884950.jpg",
          retailerName: "Meridian Certified Retail",
          purchaseUrl: "https://example.com/shop/altitude-s14-ultrabook",
          rating: 4.7,
        },
        {
          slug: "zenstudio-16-creator",
          name: "ZenStudio 16 Creator",
          brand: "Lumen Systems",
          category: "Laptop",
          priceUsd: 2099,
          specs: {
            Processor: "Core Ultra 9 285H + RTX 4070 8GB",
            Memory: "32 GB DDR5-5600",
            Storage: "2 TB PCIe Gen4 NVMe SSD",
            Display: "16.0\" 3.2K Mini-LED 120Hz 1000 nits",
            Battery: "90 Wh · up to 11.5 hrs",
            Weight: "1.85 kg (4.08 lbs)",
            Ports: "2x Thunderbolt 4, SD Express 7.0, HDMI 2.1",
            BestFor: "3D rendering, video grading, GPU workloads",
          },
          imageUrl: "/src/assets/images/laptop_pro_workstation_1796819883284.jpg",
          retailerName: "Lumen Pro Store",
          purchaseUrl: "https://example.com/shop/zenstudio-16-creator",
          rating: 4.9,
        },
      ]);
    }
  } catch (error) {
    console.error("Database catalog seed failed:", error);
    throw new Error("Failed to initialize service catalog.", { cause: error });
  }
}

export async function ensureUserStarterData(userUid: string) {
  try {
    const existingConnections = await db
      .select()
      .from(userConnections)
      .where(eq(userConnections.userUid, userUid))
      .limit(1);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const dd = String(tomorrow.getDate()).padStart(2, "0");

    if (existingConnections.length === 0) {
      const catalog = await db.select().from(services);
      const starterSlugs = ["google-calendar", "nexus-maps-local", "nexus-commerce-compare", "nexus-travel-stays"];
      for (const svc of catalog) {
        if (starterSlugs.includes(svc.slug)) {
          await db.insert(userConnections).values({
            userUid,
            serviceId: svc.id,
            status: "connected",
            grantedScopes: svc.requiredPermissions,
          });
        }
      }

      await db.insert(calendarEvents).values([
        {
          userUid,
          title: "Product Architecture Sync",
          startIso: `${yyyy}-${mm}-${dd}T09:00:00`,
          endIso: `${yyyy}-${mm}-${dd}T09:45:00`,
          participants: "Design & Platform Team",
          location: "Meet Room B",
          notes: "Weekly review before 10:00 AM open slot.",
          status: "confirmed",
        },
        {
          userUid,
          title: "Vendor API Review",
          startIso: `${yyyy}-${mm}-${dd}T14:00:00`,
          endIso: `${yyyy}-${mm}-${dd}T14:30:00`,
          participants: "Partner Engineering",
          location: "Virtual",
          notes: "Confirm webhook signature rotation.",
          status: "confirmed",
        },
      ]);

      await db.insert(notifications).values({
        userUid,
        category: "Security & Permissions",
        title: "Workspace initialized",
        body: "Calendar & Reminders Sync, Local Service Discovery, Commerce Compare, and Travel & Stays are authorized with scoped permissions.",
        isRead: false,
      });
    }

    const existingReminders = await db
      .select()
      .from(reminders)
      .where(eq(reminders.userUid, userUid))
      .limit(1);

    if (existingReminders.length === 0) {
      await db.insert(reminders).values([
        {
          userUid,
          title: "Confirm tomorrow's morning schedule",
          dueIso: `${yyyy}-${mm}-${dd}T08:15:00`,
          notes: "Review calendar availability before 9:00 AM sync.",
          status: "upcoming",
        },
      ]);
    }
  } catch (error) {
    console.error("Failed to seed starter user data:", error);
    throw new Error("Failed to prepare user workspace.", { cause: error });
  }
}
