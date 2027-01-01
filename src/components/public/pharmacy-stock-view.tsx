"use client";

import { useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { CheckCircle2, Clock, Search, XCircle } from "lucide-react";
import type { Medicine } from "@/lib/database.types";
import { formatINR } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge, Card } from "@/components/ui/card";

export function PharmacyStockView({
  medicines,
  showPtrPtc,
  lastUpdatedAt,
}: {
  medicines: Medicine[];
  showPtrPtc: boolean;
  lastUpdatedAt: string | null;
}) {
  const [search, setSearch] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((med) => {
      if (inStockOnly && !med.in_stock) return false;
      if (!q) return true;
      return (
        med.brand_name.toLowerCase().includes(q) ||
        (med.generic_name?.toLowerCase().includes(q) ?? false) ||
        (med.manufacturer?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [medicines, search, inStockOnly]);

  const inStockCount = useMemo(
    () => medicines.filter((m) => m.in_stock).length,
    [medicines]
  );

  let updatedLabel: string | null = null;
  let updatedTitle: string | undefined;
  if (lastUpdatedAt) {
    const parsed = new Date(lastUpdatedAt);
    if (!Number.isNaN(parsed.getTime())) {
      updatedLabel = `${formatDistanceToNow(parsed, { addSuffix: true })}`;
      updatedTitle = format(parsed, "dd MMM yyyy, hh:mm a");
    }
  }

  return (
    <div className="space-y-4">
      <div className="card p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} />
            <Input
              placeholder="Search brand, generic salt, or manufacturer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
              aria-label="Search medicines"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-2 text-xs font-medium select-none shrink-0" style={{ color: 'var(--color-ink-2)' }}>
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-rule)] text-[var(--color-accent)] focus:ring-[var(--color-accent-soft)]"
            />
            In stock only ({inStockCount})
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
          <span>
            Showing <strong style={{ color: 'var(--color-ink)' }}>{filtered.length}</strong> of{" "}
            {medicines.length} medicines
          </span>
          {updatedLabel && (
            <span className="inline-flex items-center gap-1" title={updatedTitle}>
              <Clock className="h-3.5 w-3.5" />
              Inventory updated {updatedLabel}
            </span>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>No medicines found</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
            Try searching by generic molecule name or clearing the stock filter.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((med) => (
            <div key={med.id} className="card p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {med.brand_name}
                  </h3>
                  {med.generic_name && (
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>{med.generic_name}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                    {med.manufacturer && <span>{med.manufacturer}</span>}
                    {med.pack_size && (
                      <span className="rounded bg-[var(--color-paper-2)] px-1.5 py-0.5 font-medium" style={{ color: 'var(--color-ink-2)' }}>
                        {med.pack_size}
                      </span>
                    )}
                  </div>
                </div>
                <div className="shrink-0 flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 sm:gap-1.5 border-t border-[var(--color-rule)] pt-2 sm:border-t-0 sm:pt-0">
                  {med.in_stock ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      In Stock
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <XCircle className="h-3 w-3" />
                      Out of Stock
                    </Badge>
                  )}
                  {showPtrPtc && (med.ptr_price !== null || med.ptc_price !== null) && (
                    <div className="flex items-center gap-3 text-xs tabular-nums font-mono">
                      {med.ptr_price !== null && (
                        <span style={{ color: 'var(--color-muted)' }}>
                          PTR:{" "}
                          <strong style={{ color: 'var(--color-ink)' }}>
                            {formatINR(med.ptr_price)}
                          </strong>
                        </span>
                      )}
                      {med.ptc_price !== null && (
                        <span style={{ color: 'var(--color-muted)' }}>
                          MRP/PTC:{" "}
                          <strong style={{ color: 'var(--color-accent)' }}>
                            {formatINR(med.ptc_price)}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}