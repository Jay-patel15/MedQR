import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { makeId, mutateStore } from "@/lib/local-store";
import type {
  BillingCycle,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/lib/database.types";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ establishmentId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  const { establishmentId } = await params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const price = Number(body.price_inr ?? 0);
    if (Number.isNaN(price) || price < 0) {
      return NextResponse.json(
        { error: "Enter a valid non-negative price." },
        { status: 400 }
      );
    }

    const result = await mutateStore((data) => {
      const est = data.establishments.find((e) => e.id === establishmentId);
      if (!est) return { error: "Establishment not found.", status: 404 as const };

      const now = new Date().toISOString();
      const existing = data.subscriptions.find(
        (s) => s.establishment_id === establishmentId
      );

      if (existing) {
        existing.plan = (body.plan ?? existing.plan) as SubscriptionPlan;
        existing.status = (body.status ?? existing.status) as SubscriptionStatus;
        existing.price_inr = price;
        existing.billing_cycle = (body.billing_cycle ?? existing.billing_cycle) as BillingCycle;
        existing.current_period_end =
          body.current_period_end !== undefined
            ? (body.current_period_end as string | null)
            : existing.current_period_end;
        existing.notes =
          body.notes !== undefined
            ? String(body.notes ?? "").trim() || null
            : existing.notes;
        existing.updated_by = user.id;
        existing.updated_at = now;
        return { subscription: existing, status: 200 as const };
      }

      const subscription = {
        id: makeId("sub"),
        establishment_id: establishmentId,
        plan: (body.plan ?? "free_trial") as SubscriptionPlan,
        status: (body.status ?? "trial") as SubscriptionStatus,
        price_inr: price,
        billing_cycle: (body.billing_cycle ?? "monthly") as BillingCycle,
        current_period_start: now,
        current_period_end: (body.current_period_end as string | null) ?? null,
        notes: String(body.notes ?? "").trim() || null,
        updated_by: user.id,
        created_at: now,
        updated_at: now,
      };
      data.subscriptions.push(subscription);
      return { subscription, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ subscription: result.subscription });
  } catch {
    return NextResponse.json(
      { error: "Failed to save subscription." },
      { status: 500 }
    );
  }
}
