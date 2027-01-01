import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { makeId, mutateStore } from "@/lib/local-store";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const establishmentId = String(body.establishment_id ?? "");
    const nameEn = String(body.name_en ?? "").trim();
    const price = Number(body.price_inr);

    if (!establishmentId || !nameEn || Number.isNaN(price) || price < 0) {
      return NextResponse.json(
        { error: "Valid establishment_id, name_en, and price_inr are required." },
        { status: 400 }
      );
    }

    const result = await mutateStore((data) => {
      const est = data.establishments.find((e) => e.id === establishmentId);
      if (!est) return { error: "Establishment not found.", status: 404 as const };
      if (user.role !== "super_admin" && est.owner_id !== user.id) {
        return { error: "Forbidden", status: 403 as const };
      }

      const now = new Date().toISOString();
      const item = {
        id: makeId("rate"),
        establishment_id: establishmentId,
        category: String(body.category ?? "General").trim() || "General",
        name_en: nameEn,
        name_mr: String(body.name_mr ?? "").trim() || null,
        name_hi: String(body.name_hi ?? "").trim() || null,
        price_inr: price,
        notes: String(body.notes ?? "").trim() || null,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
        created_at: now,
        updated_at: now,
      };
      data.rate_items.push(item);
      return { item, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ item: result.item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create rate item." }, { status: 500 });
  }
}
