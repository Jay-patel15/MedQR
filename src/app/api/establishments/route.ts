import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { makeId, mutateStore } from "@/lib/local-store";
import { isPharmacyType, slugify } from "@/lib/utils";
import type { EstablishmentType } from "@/lib/database.types";

const RESERVED_SLUGS = new Set([
  "admin",
  "dashboard",
  "login",
  "api",
  "auth",
  "uploads",
]);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const slug = slugify(String(body.slug ?? ""));
    const type = String(body.type ?? "clinic") as EstablishmentType;

    if (!name || slug.length < 3) {
      return NextResponse.json(
        { error: "Name and a URL slug of at least 3 characters are required." },
        { status: 400 }
      );
    }
    if (RESERVED_SLUGS.has(slug)) {
      return NextResponse.json(
        { error: "That URL slug is reserved. Choose another." },
        { status: 400 }
      );
    }

    const isPharmacy = isPharmacyType(type);
    const result = await mutateStore((data) => {
      if (data.establishments.some((e) => e.slug === slug)) {
        return { error: "That URL slug is already taken.", status: 409 as const };
      }
      const now = new Date();
      const isoNow = now.toISOString();
      const establishment = {
        id: makeId("est"),
        owner_id: user.id,
        slug,
        name,
        type,
        address: String(body.address ?? "").trim() || null,
        city: String(body.city ?? "").trim() || null,
        state: String(body.state ?? "Maharashtra").trim() || "Maharashtra",
        pincode: String(body.pincode ?? "").trim() || null,
        phone: String(body.phone ?? "").trim() || null,
        timings: String(body.timings ?? "").trim() || null,
        registration_no: String(body.registration_no ?? "").trim() || null,
        secondary_licence_no: String(body.secondary_licence_no ?? "").trim() || null,
        licence_holder_name: String(body.licence_holder_name ?? "").trim() || null,
        pharmacist_name: isPharmacy
          ? String(body.pharmacist_name ?? "").trim() || null
          : null,
        pharmacist_reg_no: isPharmacy
          ? String(body.pharmacist_reg_no ?? "").trim() || null
          : null,
        pharmacist_photo_url: isPharmacy
          ? String(body.pharmacist_photo_url ?? "").trim() || null
          : null,
        show_ptr_ptc: isPharmacy ? Boolean(body.show_ptr_ptc) : false,
        last_inventory_updated_at: isoNow,
        created_at: isoNow,
        updated_at: isoNow,
      };
      data.establishments.push(establishment);

      const subscription = {
        id: makeId("sub"),
        establishment_id: establishment.id,
        plan: "free_trial" as const,
        status: "trial" as const,
        price_inr: 0,
        billing_cycle: "monthly" as const,
        current_period_start: isoNow,
        current_period_end: new Date(now.getTime() + 14 * 86400_000).toISOString(),
        notes: "Auto-provisioned 14-day free trial",
        updated_by: user.id,
        created_at: isoNow,
        updated_at: isoNow,
      };
      data.subscriptions.push(subscription);

      return { establishment, subscription, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(
      { establishment: result.establishment, subscription: result.subscription },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create establishment." },
      { status: 500 }
    );
  }
}
