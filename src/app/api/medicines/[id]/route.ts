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
      const med = data.medicines.find((m) => m.id === id);
      if (!med) return { error: "Medicine not found.", status: 404 as const };

      const est = data.establishments.find((e) => e.id === med.establishment_id);
      if (!est || (user.role !== "super_admin" && est.owner_id !== user.id)) {
        return { error: "Forbidden", status: 403 as const };
      }

      if (body.brand_name !== undefined) {
        med.brand_name = String(body.brand_name).trim() || med.brand_name;
      }
      if (body.generic_name !== undefined) {
        med.generic_name = String(body.generic_name ?? "").trim() || null;
      }
      if (body.manufacturer !== undefined) {
        med.manufacturer = String(body.manufacturer ?? "").trim() || null;
      }
      if (body.pack_size !== undefined) {
        med.pack_size = String(body.pack_size ?? "").trim() || null;
      }
      if (body.in_stock !== undefined) {
        med.in_stock = Boolean(body.in_stock);
      }
      if (body.ptr_price !== undefined) {
        const ptr =
          body.ptr_price === null || body.ptr_price === ""
            ? null
            : Number(body.ptr_price);
        med.ptr_price = ptr !== null && !Number.isNaN(ptr) ? ptr : null;
      }
      if (body.ptc_price !== undefined) {
        const ptc =
          body.ptc_price === null || body.ptc_price === ""
            ? null
            : Number(body.ptc_price);
        med.ptc_price = ptc !== null && !Number.isNaN(ptc) ? ptc : null;
      }

      const now = new Date().toISOString();
      med.updated_at = now;
      est.last_inventory_updated_at = now;
      return { medicine: med, last_inventory_updated_at: now, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      medicine: result.medicine,
      last_inventory_updated_at: result.last_inventory_updated_at,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update medicine." }, { status: 500 });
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
    const idx = data.medicines.findIndex((m) => m.id === id);
    if (idx === -1) return { error: "Medicine not found.", status: 404 as const };

    const est = data.establishments.find(
      (e) => e.id === data.medicines[idx].establishment_id
    );
    if (!est || (user.role !== "super_admin" && est.owner_id !== user.id)) {
      return { error: "Forbidden", status: 403 as const };
    }

    const now = new Date().toISOString();
    data.medicines.splice(idx, 1);
    est.last_inventory_updated_at = now;
    return { ok: true, last_inventory_updated_at: now, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({
    ok: true,
    last_inventory_updated_at: result.last_inventory_updated_at,
  });
}
