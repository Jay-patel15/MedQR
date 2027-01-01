import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { makeId, mutateStore } from "@/lib/local-store";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      establishment_id?: string;
      items?: Record<string, unknown>[];
    };
    const establishmentId = String(body.establishment_id ?? "");
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!establishmentId || rawItems.length === 0) {
      return NextResponse.json(
        { error: "establishment_id and non-empty items array are required." },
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
      const inserted = rawItems
        .map((row) => {
          const nameEn = String(row.name_en ?? "").trim();
          const price = Number(row.price_inr);
          if (!nameEn || Number.isNaN(price) || price < 0) return null;
          return {
            id: makeId("rate"),
            establishment_id: establishmentId,
            category: String(row.category ?? "General").trim() || "General",
            name_en: nameEn,
            name_mr: String(row.name_mr ?? "").trim() || null,
            name_hi: String(row.name_hi ?? "").trim() || null,
            price_inr: price,
            notes: String(row.notes ?? "").trim() || null,
            is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
            created_at: now,
            updated_at: now,
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      data.rate_items.push(...inserted);
      return { items: inserted, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ items: result.items }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Bulk import failed." }, { status: 500 });
  }
}
