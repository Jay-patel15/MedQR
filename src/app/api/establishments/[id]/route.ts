import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { mutateStore } from "@/lib/local-store";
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const result = await mutateStore((data) => {
      const est = data.establishments.find((e) => e.id === id);
      if (!est) {
        return { error: "Establishment not found.", status: 404 as const };
      }
      if (user.role !== "super_admin" && est.owner_id !== user.id) {
        return { error: "Forbidden", status: 403 as const };
      }

      const nextSlug =
        body.slug !== undefined ? slugify(String(body.slug)) : est.slug;
      if (nextSlug.length < 3 || RESERVED_SLUGS.has(nextSlug)) {
        return { error: "Invalid or reserved URL slug.", status: 400 as const };
      }
      if (data.establishments.some((e) => e.id !== id && e.slug === nextSlug)) {
        return { error: "That URL slug is already taken.", status: 409 as const };
      }

      const nextType = (body.type ?? est.type) as EstablishmentType;
      const isPharmacy = isPharmacyType(nextType);

      est.name = body.name !== undefined ? String(body.name).trim() || est.name : est.name;
      est.slug = nextSlug;
      est.type = nextType;
      est.registration_no =
        body.registration_no !== undefined
          ? String(body.registration_no ?? "").trim() || null
          : est.registration_no;
      est.secondary_licence_no =
        body.secondary_licence_no !== undefined
          ? String(body.secondary_licence_no ?? "").trim() || null
          : est.secondary_licence_no;
      est.licence_holder_name =
        body.licence_holder_name !== undefined
          ? String(body.licence_holder_name ?? "").trim() || null
          : est.licence_holder_name;
      est.address =
        body.address !== undefined
          ? String(body.address ?? "").trim() || null
          : est.address;
      est.city =
        body.city !== undefined
          ? String(body.city ?? "").trim() || null
          : est.city;
      est.state =
        body.state !== undefined
          ? String(body.state ?? "Maharashtra").trim() || "Maharashtra"
          : est.state;
      est.pincode =
        body.pincode !== undefined
          ? String(body.pincode ?? "").trim() || null
          : est.pincode;
      est.phone =
        body.phone !== undefined
          ? String(body.phone ?? "").trim() || null
          : est.phone;
      est.timings =
        body.timings !== undefined
          ? String(body.timings ?? "").trim() || null
          : est.timings;
      est.pharmacist_name = isPharmacy
        ? body.pharmacist_name !== undefined
          ? String(body.pharmacist_name ?? "").trim() || null
          : est.pharmacist_name
        : null;
      est.pharmacist_reg_no = isPharmacy
        ? body.pharmacist_reg_no !== undefined
          ? String(body.pharmacist_reg_no ?? "").trim() || null
          : est.pharmacist_reg_no
        : null;
      est.pharmacist_photo_url = isPharmacy
        ? body.pharmacist_photo_url !== undefined
          ? String(body.pharmacist_photo_url ?? "").trim() || null
          : est.pharmacist_photo_url
        : null;
      est.show_ptr_ptc = isPharmacy
        ? body.show_ptr_ptc !== undefined
          ? Boolean(body.show_ptr_ptc)
          : est.show_ptr_ptc
        : false;
      est.updated_at = new Date().toISOString();

      return { establishment: est, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ establishment: result.establishment });
  } catch {
    return NextResponse.json(
      { error: "Failed to update establishment." },
      { status: 500 }
    );
  }
}
