"use client";

import { useMemo, useState } from "react";
import { Languages, Search } from "lucide-react";
import type { RateItem } from "@/lib/database.types";
import { formatINR } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge, Card } from "@/components/ui/card";

type Lang = "en" | "mr" | "hi";

const LANG_OPTIONS: { id: Lang; label: string; native: string }[] = [
  { id: "en", label: "English", native: "EN" },
  { id: "mr", label: "मराठी", native: "MR" },
  { id: "hi", label: "हिन्दी", native: "HI" },
];

export function RateCardView({ items }: { items: RateItem[] }) {
  const [lang, setLang] = useState<Lang>("en");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category))).sort();
    return ["All", ...unique];
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.name_en.toLowerCase().includes(q) ||
        (item.name_mr?.toLowerCase().includes(q) ?? false) ||
        (item.name_hi?.toLowerCase().includes(q) ?? false) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, activeCategory]);

  const grouped = useMemo(() => {
    const map = new Map<string, RateItem[]>();
    for (const item of filtered) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  function primaryName(item: RateItem): string {
    if (lang === "mr" && item.name_mr) return item.name_mr;
    if (lang === "hi" && item.name_hi) return item.name_hi;
    return item.name_en;
  }

  return (
    <div className="space-y-4">
      {/* Controls — plain card */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} />
            <Input
              placeholder="Search service, test, or procedure..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
              aria-label="Search rate list"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <Languages className="h-4 w-4 mr-1 hidden sm:block shrink-0" style={{ color: 'var(--color-muted)' }} />
            <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-1">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLang(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    lang === opt.id
                      ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)] shadow-sm"
                      : "text-[var(--color-ink-2)] hover:text-[var(--color-ink)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category chips */}
        {categories.length > 2 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors border ${
                  activeCategory === cat
                    ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-sheet)]"
                    : "border-[var(--color-rule)] bg-[var(--color-paper-2)] text-[var(--color-ink-2)] hover:border-[var(--color-rule-2)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Results */}
      {grouped.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>No matching services found</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
            Try clearing your search or switching categories.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([category, categoryItems]) => (
            <Card key={category} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--color-rule)] bg-[var(--color-paper-2)] px-4 py-2.5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>{category}</h2>
                <Badge variant="muted">{categoryItems.length}</Badge>
              </div>
              <ul className="divide-y divide-[var(--color-rule)]">
                {categoryItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-[var(--color-paper-2)]/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          lang !== "en" ? "font-devanagari" : ""
                        }`} style={{ color: 'var(--color-ink)' }}
                      >
                        {primaryName(item)}
                      </p>
                      {lang !== "en" && (item.name_mr || item.name_hi) && (
                        <p className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>{item.name_en}</p>
                      )}
                      {item.notes && (
                        <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>{item.notes}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums font-mono" style={{ color: 'var(--color-accent)' }}>
                      {formatINR(item.price_inr)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}