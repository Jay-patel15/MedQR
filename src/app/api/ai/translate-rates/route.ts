import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { mutateStore } from "@/lib/local-store";
import {
  FreeLlmError,
  getPublicFreeLlmStatus,
  translateRateItemsToDevanagari,
} from "@/lib/free-llm";
import type { RateItem } from "@/lib/database.types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(getPublicFreeLlmStatus());
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      items?: Array<{ id?: string; name_en?: string; notes?: string | null }>;
      persist?: boolean;
      overwrite?: boolean;
    };

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const validItems = rawItems
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : undefined,
        name_en: String(item.name_en ?? "").trim(),
        notes: item.notes ? String(item.notes).trim() : null,
      }))
      .filter((item) => item.name_en.length > 0);

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one item with name_en." },
        { status: 400 }
      );
    }

    if (validItems.length > 60) {
      return NextResponse.json(
        { error: "Translate up to 60 items per request." },
        { status: 400 }
      );
    }

    const { translations, model } = await translateRateItemsToDevanagari(
      validItems.map((i) => ({ name_en: i.name_en, notes: i.notes }))
    );

    const persist = Boolean(body.persist);
    const overwrite = Boolean(body.overwrite);
    let updatedItems: RateItem[] = [];

    if (persist && validItems.some((i) => i.id)) {
      updatedItems = await mutateStore((data) => {
        const now = new Date().toISOString();
        const saved: RateItem[] = [];

        validItems.forEach((input, idx) => {
          if (!input.id) return;
          const record = data.rate_items.find((r) => r.id === input.id);
          if (!record) return;
          const est = data.establishments.find(
            (e) => e.id === record.establishment_id
          );
          if (!est || (user.role !== "super_admin" && est.owner_id !== user.id)) {
            return;
          }

          const tr = translations[idx];
          if (!tr) return;
          let changed = false;

          if (tr.name_mr && (overwrite || !record.name_mr)) {
            record.name_mr = tr.name_mr;
            changed = true;
          }
          if (tr.name_hi && (overwrite || !record.name_hi)) {
            record.name_hi = tr.name_hi;
            changed = true;
          }
          if (changed) {
            record.updated_at = now;
            saved.push({ ...record });
          }
        });

        return saved;
      });
    }

    return NextResponse.json({
      translations,
      updatedItems,
      model,
    });
  } catch (err) {
    if (err instanceof FreeLlmError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Translation failed. Please retry." },
      { status: 500 }
    );
  }
}
