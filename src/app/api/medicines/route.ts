import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { makeId, mutateStore } from "@/lib/local-store";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const establishmentId = String(body.establishment_id ?? "");
    const brandName = String(body.brand_name ?? "").trim();

    if (!establishmentId || !brandName) {
      return NextResponse.json(
        { error: "establishment_id and brand_name are required." },
        { status: 400 }
      );
    }

    const ptr =
      body.ptr_price !== null && body.ptr_price !== undefined && body.ptr_price !== ""
        ? Number(body.ptr_price)
        : null;
    const ptc =
      body.ptc_price !== null && body.ptc_price !== undefined && body.ptc_price !== ""
        ? Number(body.ptc_price)
        : null;

    const result = await mutateStore((data) => {
      const est = data.establishments.find((e) => e.id === establishmentId);
      if (!est) return { error: "Establishment not found.", status: 404 as const };
      if (user.role !== "super_admin" && est.owner_id !== user.id) {
        return { error: "Forbidden", status: 403 as const };
      }

      const now = new Date().toISOString();
      const medicine = {
        id: makeId("med"),
        establishment_id: establishmentId,
        brand_name: brandName,
        generic_name: String(body.generic_name ?? "").trim() || null,
        manufacturer: String(body.manufacturer ?? "").trim() || null,
        pack_size: String(body.pack_size ?? "").trim() || null,
        in_stock: body.in_stock !== undefined ? Boolean(body.in_stock) : true,
        ptr_price: ptr !== null && !Number.isNaN(ptr) ? ptr : null,
        ptc_price: ptc !== null && !Number.isNaN(ptc) ? ptc : null,
        updated_at: now,
      };
      data.medicines.push(medicine);
      est.last_inventory_updated_at = now;
      return { medicine, last_inventory_updated_at: now, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(
      {
        medicine: result.medicine,
        last_inventory_updated_at: result.last_inventory_updated_at,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to add medicine." }, { status: 500 });
  }
}
