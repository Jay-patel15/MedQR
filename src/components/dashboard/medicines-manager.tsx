"use client";

import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  formatImportMappingSummary,
  parseMedicineImportFile,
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
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Medicine } from "@/lib/database.types";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge, Card } from "@/components/ui/card";

const EMPTY_FORM = {
  brand_name: "",
  generic_name: "",
  manufacturer: "",
  pack_size: "",
  ptr_price: "",
  ptc_price: "",
  in_stock: true,
};

export function MedicinesManager({
  establishmentId,
  medicines,
  onMedicinesChange,
  onInventoryUpdated,
}: {
  establishmentId: string;
  medicines: Medicine[];
  onMedicinesChange: (medicines: Medicine[]) => void;
  onInventoryUpdated: (timestamp: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in" | "out">("all");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((med) => {
      if (stockFilter === "in" && !med.in_stock) return false;
      if (stockFilter === "out" && med.in_stock) return false;
      if (!q) return true;
      return (
        med.brand_name.toLowerCase().includes(q) ||
        (med.generic_name?.toLowerCase().includes(q) ?? false) ||
        (med.manufacturer?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [medicines, search, stockFilter]);

  function startEdit(med: Medicine) {
    setEditingId(med.id);
    setForm({
      brand_name: med.brand_name,
      generic_name: med.generic_name ?? "",
      manufacturer: med.manufacturer ?? "",
      pack_size: med.pack_size ?? "",
      ptr_price: med.ptr_price !== null ? String(med.ptr_price) : "",
      ptc_price: med.ptc_price !== null ? String(med.ptc_price) : "",
      in_stock: med.in_stock,
    });
    setError(null);
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!form.brand_name.trim()) {
      setError("Brand name is required.");
      return;
    }

    const ptr = form.ptr_price.trim() ? Number(form.ptr_price) : null;
    const ptc = form.ptc_price.trim() ? Number(form.ptc_price) : null;
    const payload = {
      brand_name: form.brand_name.trim(),
      generic_name: form.generic_name.trim() || null,
      manufacturer: form.manufacturer.trim() || null,
      pack_size: form.pack_size.trim() || null,
      ptr_price: ptr !== null && !Number.isNaN(ptr) ? ptr : null,
      ptc_price: ptc !== null && !Number.isNaN(ptc) ? ptc : null,
      in_stock: form.in_stock,
    };

    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/medicines/${editingId}` : "/api/medicines",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId ? payload : { establishment_id: establishmentId, ...payload }
          ),
        }
      );
      const json = (await res.json()) as {
        medicine?: Medicine;
        last_inventory_updated_at?: string;
        error?: string;
      };
      if (!res.ok || !json.medicine) {
        throw new Error(json.error || "Failed to save medicine.");
      }

      if (editingId) {
        onMedicinesChange(
          medicines.map((row) => (row.id === editingId ? json.medicine! : row))
        );
        setMessage(`Updated "${json.medicine.brand_name}".`);
        cancelEdit();
      } else {
        onMedicinesChange([json.medicine, ...medicines]);
        setForm(EMPTY_FORM);
        setMessage(`Added "${json.medicine.brand_name}".`);
      }

      if (json.last_inventory_updated_at) {
        onInventoryUpdated(json.last_inventory_updated_at);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Failed to update medicine."
            : "Failed to add medicine."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStock(med: Medicine) {
    setError(null);
    try {
      const res = await fetch(`/api/medicines/${med.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ in_stock: !med.in_stock }),
      });
      const json = (await res.json()) as {
        medicine?: Medicine;
        last_inventory_updated_at?: string;
        error?: string;
      };
      if (!res.ok || !json.medicine) {
        throw new Error(json.error || "Could not update stock.");
      }
      onMedicinesChange(medicines.map((row) => (row.id === med.id ? json.medicine! : row)));
      if (json.last_inventory_updated_at) {
        onInventoryUpdated(json.last_inventory_updated_at);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update stock.");
    }
  }

  async function handleDelete(med: Medicine) {
    setError(null);
    try {
      const res = await fetch(`/api/medicines/${med.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        last_inventory_updated_at?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Could not delete medicine.");
      onMedicinesChange(medicines.filter((row) => row.id !== med.id));
      if (editingId === med.id) cancelEdit();
      if (json.last_inventory_updated_at) {
        onInventoryUpdated(json.last_inventory_updated_at);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete medicine.");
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
        brand_name: "Dolo 650",
        generic_name: "Paracetamol 650 mg",
        manufacturer: "Micro Labs Ltd",
        pack_size: "15 Tablets",
        in_stock: "true",
        ptr_price: 24.5,
        ptc_price: 33.76,
      },
      {
        brand_name: "Pan 40",
        generic_name: "Pantoprazole 40 mg",
        manufacturer: "Alkem Laboratories",
        pack_size: "15 Tablets",
        in_stock: "true",
        ptr_price: 112.0,
        ptc_price: 155.0,
      },
    ]);
    downloadCsv(csv, "medqr-medicine-stock-template.csv");
  }

  function handleExportStock() {
    const csv = Papa.unparse(
      medicines.map((m) => ({
        brand_name: m.brand_name,
        generic_name: m.generic_name ?? "",
        manufacturer: m.manufacturer ?? "",
        pack_size: m.pack_size ?? "",
        in_stock: m.in_stock ? "true" : "false",
        ptr_price: m.ptr_price ?? "",
        ptc_price: m.ptc_price ?? "",
      }))
    );
    downloadCsv(csv, "medqr-medicine-stock-export.csv");
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const parsed = await parseMedicineImportFile(file);
      if (parsed.records.length === 0) {
        const headerHint =
          parsed.headers.length > 0
            ? ` Detected columns: ${parsed.headers.join(", ")}.`
            : "";
        throw new Error(
          `No valid medicine rows found in ${parsed.sourceInfo}.${headerHint}`
        );
      }

      const records = parsed.records.map((rec) => ({
        establishment_id: establishmentId,
        ...rec,
      }));

      const res = await fetch("/api/medicines/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ establishment_id: establishmentId, items: records }),
      });
      const json = (await res.json()) as {
        medicines?: Medicine[];
        last_inventory_updated_at?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Bulk import failed.");

      const imported = json.medicines ?? [];
      onMedicinesChange([...imported, ...medicines]);
      const mappingSummary = formatImportMappingSummary(parsed.mapping);
      const skippedNote =
        parsed.skippedCount > 0 ? ` • Skipped ${parsed.skippedCount} blank/invalid row(s)` : "";
      setMessage(
        `Imported ${imported.length} medicines from ${parsed.sourceInfo}${skippedNote}.${
          mappingSummary ? ` Matched: ${mappingSummary}.` : ""
        }`
      );
      if (json.last_inventory_updated_at) {
        onInventoryUpdated(json.last_inventory_updated_at);
      }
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
            CSV / Excel Stock Upload &amp; Export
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
          {medicines.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleExportStock}>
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

      {/* Add / Edit medicine form */}
      <div
        ref={formRef}
        className={`card p-5 ${editingId ? "ring-2 ring-[var(--color-accent)]/40 border-[var(--color-accent)]" : ""}`}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
            {editingId ? "Edit Medicine" : "Add Medicine"}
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
            <Label htmlFor="m-brand">Brand Name *</Label>
            <Input
              id="m-brand"
              required
              placeholder="Dolo 650"
              value={form.brand_name}
              onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="m-generic">Generic / Salt</Label>
            <Input
              id="m-generic"
              placeholder="Paracetamol 650 mg"
              value={form.generic_name}
              onChange={(e) => setForm({ ...form, generic_name: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="m-mfg">Manufacturer</Label>
            <Input
              id="m-mfg"
              placeholder="Micro Labs Ltd"
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="m-pack">Pack Size</Label>
            <Input
              id="m-pack"
              placeholder="15 Tablets / 100 ml"
              value={form.pack_size}
              onChange={(e) => setForm({ ...form, pack_size: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="m-ptr">PTR Price (₹)</Label>
            <Input
              id="m-ptr"
              type="number"
              min="0"
              step="0.01"
              placeholder="24.50"
              value={form.ptr_price}
              onChange={(e) => setForm({ ...form, ptr_price: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="m-ptc">PTC / MRP Price (₹)</Label>
            <Input
              id="m-ptc"
              type="number"
              min="0"
              step="0.01"
              placeholder="33.76"
              value={form.ptc_price}
              onChange={(e) => setForm({ ...form, ptc_price: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--color-ink-2)' }}>
              <input
                type="checkbox"
                checked={form.in_stock}
                onChange={(e) => setForm({ ...form, in_stock: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-rule)] text-[var(--color-accent)] focus:ring-[var(--color-accent-soft)]"
              />
              Currently in stock
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingId ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingId ? "Save Changes" : "Add Medicine"}
            </Button>
          </div>
        </form>
      </div>

      {/* Inventory table */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-rule)] p-4">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} />
              <Input
                placeholder="Search brand, generic, or company..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10"
              />
            </div>
            <div className="inline-flex rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] p-0.5 text-xs">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "in", label: "In Stock" },
                  { id: "out", label: "Out" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStockFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    stockFilter === opt.id
                      ? "bg-[var(--color-paper)] text-[var(--color-ink)] shadow-sm"
                      : "text-[var(--color-ink-2)] hover:text-[var(--color-ink)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <Badge variant="muted">
            {filtered.length} / {medicines.length} medicines
          </Badge>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            No medicines match. Add one above or upload your CSV/Excel stock sheet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-paper-2)] text-xs font-semibold border-b border-[var(--color-rule)]" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                <tr>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Pack</th>
                  <th className="px-4 py-3 text-right">PTR / PTC</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {filtered.map((med) => (
                  <tr
                    key={med.id}
                    className={`hover:bg-[var(--color-paper-2)]/70 ${
                      editingId === med.id ? "bg-[var(--color-accent-soft)]/40" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{med.brand_name}</p>
                      <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                        {[med.generic_name, med.manufacturer].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--color-muted)' }}>
                      {med.pack_size || "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums font-mono">
                      <span style={{ color: 'var(--color-muted)' }}>{formatINR(med.ptr_price)}</span>
                      <span className="mx-1" style={{ color: 'var(--color-rule)' }}>/</span>
                      <span className="font-semibold" style={{ color: 'var(--color-accent)' }}>
                        {formatINR(med.ptc_price)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(med)}
                        className="cursor-pointer"
                        title="Click to toggle stock availability"
                      >
                        <Badge variant={med.in_stock ? "success" : "warning"}>
                          {med.in_stock ? "In Stock" : "Out of Stock"}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(med)}
                        aria-label={`Edit ${med.brand_name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(med)}
                        aria-label={`Delete ${med.brand_name}`}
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