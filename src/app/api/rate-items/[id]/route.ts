import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { mutateStore } from "@/lib/local-store";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const result = await mutateStore((data) => {
      const item = data.rate_items.find((r) => r.id === id);
      if (!item) return { error: "Rate item not found.", status: 404 as const };

      const est = data.establishments.find((e) => e.id === item.establishment_id);
      if (!est || (user.role !== "super_admin" && est.owner_id !== user.id)) {
        return { error: "Forbidden", status: 403 as const };
      }

      if (body.category !== undefined) {
        item.category = String(body.category).trim() || item.category;
      }
      if (body.name_en !== undefined) {
        item.name_en = String(body.name_en).trim() || item.name_en;
      }
      if (body.name_mr !== undefined) {
        item.name_mr = String(body.name_mr ?? "").trim() || null;
      }
      if (body.name_hi !== undefined) {
        item.name_hi = String(body.name_hi ?? "").trim() || null;
      }
      if (body.price_inr !== undefined) {
        const price = Number(body.price_inr);
        if (!Number.isNaN(price) && price >= 0) item.price_inr = price;
      }
      if (body.notes !== undefined) {
        item.notes = String(body.notes ?? "").trim() || null;
      }
      if (body.is_active !== undefined) {
        item.is_active = Boolean(body.is_active);
      }
      item.updated_at = new Date().toISOString();
      return { item, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ item: result.item });
  } catch {
    return NextResponse.json({ error: "Failed to update rate item." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const result = await mutateStore((data) => {
    const idx = data.rate_items.findIndex((r) => r.id === id);
    if (idx === -1) return { error: "Rate item not found.", status: 404 as const };

    const est = data.establishments.find(
      (e) => e.id === data.rate_items[idx].establishment_id
    );
    if (!est || (user.role !== "super_admin" && est.owner_id !== user.id)) {
      return { error: "Forbidden", status: 403 as const };
    }

    data.rate_items.splice(idx, 1);
    return { ok: true, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
