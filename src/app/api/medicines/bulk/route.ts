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
          const brandName = String(row.brand_name ?? "").trim();
          if (!brandName) return null;
          const ptr =
            row.ptr_price !== null && row.ptr_price !== undefined && row.ptr_price !== ""
              ? Number(row.ptr_price)
              : null;
          const ptc =
            row.ptc_price !== null && row.ptc_price !== undefined && row.ptc_price !== ""
              ? Number(row.ptc_price)
              : null;
          return {
            id: makeId("med"),
            establishment_id: establishmentId,
            brand_name: brandName,
            generic_name: String(row.generic_name ?? "").trim() || null,
            manufacturer: String(row.manufacturer ?? "").trim() || null,
            pack_size: String(row.pack_size ?? "").trim() || null,
            in_stock: row.in_stock !== undefined ? Boolean(row.in_stock) : true,
            ptr_price: ptr !== null && !Number.isNaN(ptr) ? ptr : null,
            ptc_price: ptc !== null && !Number.isNaN(ptc) ? ptc : null,
            updated_at: now,
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      data.medicines.push(...inserted);
      est.last_inventory_updated_at = now;
      return {
        medicines: inserted,
        last_inventory_updated_at: now,
        status: 201 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(
      {
        medicines: result.medicines,
        last_inventory_updated_at: result.last_inventory_updated_at,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Bulk import failed." }, { status: 500 });
  }
}
