"use client";

import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  formatImportMappingSummary,
  parseRateItemImportFile,
  UNIVERSAL_SPREADSHEET_ACCEPT,
} from "@/lib/csv-import";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { RateItem } from "@/lib/database.types";
import { DEFAULT_RATE_CATEGORIES, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge, Card } from "@/components/ui/card";

const EMPTY_FORM = {
  category: "Consultation",
  name_en: "",
  name_mr: "",
  name_hi: "",
  price_inr: "",
  notes: "",
  is_active: true,
};

export function RateItemsManager({
  establishmentId,
  items,
  onItemsChange,
}: {
  establishmentId: string;
  items: RateItem[];
  onItemsChange: (items: RateItem[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [translatingForm, setTranslatingForm] = useState(false);
  const [translatingBatch, setTranslatingBatch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const missingTranslations = useMemo(
    () => items.filter((item) => !item.name_mr?.trim() || !item.name_hi?.trim()),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name_en.toLowerCase().includes(q) ||
        (item.name_mr?.toLowerCase().includes(q) ?? false) ||
        (item.name_hi?.toLowerCase().includes(q) ?? false) ||
        item.category.toLowerCase().includes(q)
    );
  }, [items, search]);

  function startEdit(item: RateItem) {
    setEditingId(item.id);
    setForm({
      category: item.category,
      name_en: item.name_en,
      name_mr: item.name_mr ?? "",
      name_hi: item.name_hi ?? "",
      price_inr: String(item.price_inr),
      notes: item.notes ?? "",
      is_active: item.is_active,
    });
    setError(null);
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category: form.category });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const price = Number(form.price_inr);
    if (!form.name_en.trim() || Number.isNaN(price) || price < 0) {
      setError("Enter a valid English name and price in INR.");
      return;
    }

    const payload = {
      category: form.category.trim() || "Other",
      name_en: form.name_en.trim(),
      name_mr: form.name_mr.trim() || null,
      name_hi: form.name_hi.trim() || null,
      price_inr: price,
      notes: form.notes.trim() || null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/rate-items/${editingId}` : "/api/rate-items",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId ? payload : { establishment_id: establishmentId, ...payload }
          ),
        }
      );
      const json = (await res.json()) as { item?: RateItem; error?: string };
      if (!res.ok || !json.item) {
        throw new Error(json.error || "Failed to save rate item.");
      }

      if (editingId) {
        onItemsChange(
          items.map((row) => (row.id === editingId ? json.item! : row))
        );
        setMessage(`Updated "${json.item.name_en}".`);
        cancelEdit();
      } else {
        onItemsChange([json.item, ...items]);
        setForm({ ...EMPTY_FORM, category: form.category });
        setMessage(`Added "${json.item.name_en}".`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Failed to update rate item."
            : "Failed to add rate item."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item: RateItem) {
    setError(null);
    try {
      const res = await fetch(`/api/rate-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      const json = (await res.json()) as { item?: RateItem; error?: string };
      if (!res.ok || !json.item) {
        throw new Error(json.error || "Could not update item.");
      }
      onItemsChange(items.map((row) => (row.id === item.id ? json.item! : row)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item.");
    }
  }

  async function handleDelete(item: RateItem) {
    setError(null);
    try {
      const res = await fetch(`/api/rate-items/${item.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not delete item.");
      onItemsChange(items.filter((row) => row.id !== item.id));
      if (editingId === item.id) cancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete item.");
    }
  }

  async function handleTranslateForm() {
    if (!form.name_en.trim()) {
      setError("Enter an English service name first to auto-translate.");
      return;
    }
    setTranslatingForm(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/ai/translate-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ name_en: form.name_en.trim(), notes: form.notes.trim() || null }],
        }),
      });
      const json = (await res.json()) as {
        translations?: Array<{ name_mr: string; name_hi: string }>;
        model?: string;
        error?: string;
      };
      if (!res.ok || !json.translations?.[0]) {
        throw new Error(json.error || "Auto-translation failed.");
      }
      const tr = json.translations[0];
      setForm((prev) => ({
        ...prev,
        name_mr: tr.name_mr || prev.name_mr,
        name_hi: tr.name_hi || prev.name_hi,
      }));
      setMessage(
        `Translated into Marathi & Hindi${json.model ? ` (${json.model})` : ""}. Review and click ${
          editingId ? "Save Changes" : "Add to Rate List"
        }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auto-translation failed.");
    } finally {
      setTranslatingForm(false);
    }
  }

  async function handleTranslateMissing() {
    if (missingTranslations.length === 0) return;
    setTranslatingBatch(true);
    setError(null);
    setMessage(null);
    try {
      const batch = missingTranslations.slice(0, 60);
      const res = await fetch("/api/ai/translate-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: batch.map((r) => ({
            id: r.id,
            name_en: r.name_en,
            notes: r.notes,
          })),
          persist: true,
          overwrite: false,
        }),
      });
      const json = (await res.json()) as {
        updatedItems?: RateItem[];
        model?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Batch translation failed.");
      }
      const updated = json.updatedItems ?? [];
      if (updated.length > 0) {
        const byId = new Map(updated.map((u) => [u.id, u]));
        onItemsChange(items.map((row) => byId.get(row.id) ?? row));
      }
      setMessage(
        `Auto-translated ${updated.length} item${updated.length === 1 ? "" : "s"}${
          json.model ? ` using ${json.model}` : ""
        }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch translation failed.");
    } finally {
      setTranslatingBatch(false);
    }
  }

  function downloadCsv(csvContent: string, filename: string) {
    const blob = new Blob([`﻿${csvContent}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadTemplate() {
    const csv = Papa.unparse([
      {
        category: "Consultation",
        name_en: "General OPD Consultation",
        name_mr: "सामान्य बाह्यरुग्ण तपासणी",
        name_hi: "सामान्य ओपीडी परामर्श",
        price_inr: 400,
        notes: "Valid for 5 days follow-up",
      },
      {
        category: "Pathology",
        name_en: "Complete Blood Count (CBC)",
        name_mr: "संपूर्ण रक्त तपासणी (CBC)",
        name_hi: "पूर्ण रक्त जांच (CBC)",
        price_inr: 350,
        notes: "Report in 4 hours",
      },
    ]);
    downloadCsv(csv, "medqr-rate-list-template.csv");
  }

  function handleExportRates() {
    const csv = Papa.unparse(
      items.map((r) => ({
        category: r.category,
        name_en: r.name_en,
        name_mr: r.name_mr ?? "",
        name_hi: r.name_hi ?? "",
        price_inr: r.price_inr,
        notes: r.notes ?? "",
        is_active: r.is_active ? "true" : "false",
      }))
    );
    downloadCsv(csv, "medqr-rate-list-export.csv");
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const parsed = await parseRateItemImportFile(file);
      if (parsed.records.length === 0) {
        const headerHint =
          parsed.headers.length > 0
            ? ` Detected columns: ${parsed.headers.join(", ")}.`
            : "";
        throw new Error(
          `No valid rate-list rows found in ${parsed.sourceInfo}.${headerHint}`
        );
      }

      const records = parsed.records.map((rec) => ({
        establishment_id: establishmentId,
        ...rec,
      }));

      const res = await fetch("/api/rate-items/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ establishment_id: establishmentId, items: records }),
      });
      const json = (await res.json()) as { items?: RateItem[]; error?: string };
      if (!res.ok) throw new Error(json.error || "Bulk import failed.");

      const imported = json.items ?? [];
      onItemsChange([...imported, ...items]);
      const mappingSummary = formatImportMappingSummary(parsed.mapping);
      const skippedNote =
        parsed.skippedCount > 0 ? ` • Skipped ${parsed.skippedCount} blank/invalid row(s)` : "";
      setMessage(
        `Imported ${imported.length} rate items from ${parsed.sourceInfo}${skippedNote}.${
          mappingSummary ? ` Matched: ${mappingSummary}.` : ""
        }`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk import failed.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-[oklch(70%_0.12_15)] bg-[oklch(92%_0.06_15)] p-3 text-sm" style={{ color: 'oklch(40%_0.11_15)' }}>
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-3 text-sm" style={{ color: 'var(--color-accent-deep)' }}>
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{message}</span>
        </div>
      )}

      {/* Bulk import/export toolbar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
            CSV / Excel Rate List Upload &amp; Export
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
            Auto-accepts CSV, TSV, Excel (<code>.xlsx/.xls/.ods</code>), comma/semicolon/tab delimiters, ERP title rows, <code>₹/Rs.</code> symbols &amp; flexible column names.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
            <Download className="h-3.5 w-3.5" />
            Sample CSV
          </Button>
          {items.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleExportRates}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {importing ? "Importing..." : "Upload CSV / Excel"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept={UNIVERSAL_SPREADSHEET_ACCEPT}
            onChange={handleFileImport}
            className="hidden"
          />
        </div>
      </div>

      {/* Add / Edit item form */}
      <div
        ref={formRef}
        className={`card p-5 ${editingId ? "ring-2 ring-[var(--color-accent)]/40 border-[var(--color-accent)]" : ""}`}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
            {editingId ? "Edit Service / Test" : "Add Service / Test"}
          </h3>
          {editingId && (
            <Button variant="ghost" size="sm" onClick={cancelEdit}>
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </Button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="ri-cat">Category</Label>
            <Select
              id="ri-cat"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {DEFAULT_RATE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ri-en">English Name *</Label>
            <Input
              id="ri-en"
              required
              placeholder="General OPD Consultation"
              value={form.name_en}
              onChange={(e) => setForm({ ...form, name_en: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ri-price">Price (INR ₹) *</Label>
            <Input
              id="ri-price"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="400"
              value={form.price_inr}
              onChange={(e) => setForm({ ...form, price_inr: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ri-mr">Marathi Name (मराठी)</Label>
            <Input
              id="ri-mr"
              placeholder="सामान्य बाह्यरुग्ण तपासणी"
              className="font-devanagari"
              value={form.name_mr}
              onChange={(e) => setForm({ ...form, name_mr: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ri-hi">Hindi Name (हिन्दी)</Label>
            <Input
              id="ri-hi"
              placeholder="सामान्य ओपीडी परामर्श"
              className="font-devanagari"
              value={form.name_hi}
              onChange={(e) => setForm({ ...form, name_hi: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ri-notes">Notes (Optional)</Label>
            <Input
              id="ri-notes"
              placeholder="Valid for 5 days follow-up"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--color-ink-2)' }}>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-rule)] text-[var(--color-accent)] focus:ring-[var(--color-accent-soft)]"
              />
              Visible on public QR page
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={translatingForm || !form.name_en.trim()}
                onClick={handleTranslateForm}
              >
                {translatingForm ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {translatingForm ? "Translating..." : "Auto-Translate (MR & HI)"}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingId ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {editingId ? "Save Changes" : "Add to Rate List"}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Existing items */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-rule)] p-4">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} />
            <Input
              placeholder="Search items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {missingTranslations.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                disabled={translatingBatch}
                onClick={handleTranslateMissing}
              >
                {translatingBatch ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {translatingBatch
                  ? "Translating..."
                  : `Translate Missing (${missingTranslations.length})`}
              </Button>
            )}
            <Badge variant="muted">
              {filtered.length} / {items.length} items
            </Badge>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            No rate items yet. Add one above or upload a CSV/Excel sheet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-paper-2)] text-xs font-semibold border-b border-[var(--color-rule)]" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-[var(--color-paper-2)]/70 ${
                      editingId === item.id ? "bg-[var(--color-accent-soft)]/40" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{item.name_en}</p>
                      {(item.name_mr || item.name_hi) && (
                        <p className="text-xs font-devanagari" style={{ color: 'var(--color-muted)' }}>
                          {[item.name_mr, item.name_hi].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--color-muted)' }}>{item.category}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums font-mono" style={{ color: 'var(--color-accent)' }}>
                      {formatINR(item.price_inr)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className="cursor-pointer"
                        title="Click to toggle visibility on public page"
                      >
                        <Badge variant={item.is_active ? "success" : "muted"}>
                          {item.is_active ? "Visible" : "Hidden"}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(item)}
                        aria-label={`Edit ${item.name_en}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item)}
                        aria-label={`Delete ${item.name_en}`}
                        style={{ color: 'oklch(40%_0.11_15)' }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}