"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { addDays, addYears, format } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  IndianRupee,
  Loader2,
  LogOut,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type {
  BillingCycle,
  Establishment,
  EstablishmentType,
  Profile,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  UserRole,
} from "@/lib/database.types";
import {
  ESTABLISHMENT_TYPE_LABELS,
  SUBSCRIPTION_PLAN_DEFAULT_PRICES,
  SUBSCRIPTION_PLAN_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  USER_ROLE_LABELS,
  formatINR,
  isPharmacyType,
} from "@/lib/utils";
import { MedQRLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge, Card } from "@/components/ui/card";

export interface AdminEstablishmentRow extends Establishment {
  ownerEmail: string;
  itemCount: number;
  subscription: Subscription | null;
}

type AdminTab = "establishments" | "users";

function statusVariant(
  status: SubscriptionStatus
): "success" | "warning" | "muted" {
  switch (status) {
    case "active":
      return "success";
    case "trial":
      return "success";
    case "past_due":
    case "suspended":
      return "warning";
    case "cancelled":
    default:
      return "muted";
  }
}

export function AdminConsole({
  currentUserId,
  currentUserEmail,
  initialEstablishments,
  initialProfiles,
}: {
  currentUserId: string;
  currentUserEmail: string;
  initialEstablishments: AdminEstablishmentRow[];
  initialProfiles: Profile[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("establishments");
  const [rows, setRows] = useState<AdminEstablishmentRow[]>(initialEstablishments);
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | EstablishmentType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SubscriptionStatus>("all");

  const [editing, setEditing] = useState<AdminEstablishmentRow | null>(null);
  const [plan, setPlan] = useState<SubscriptionPlan>("free_trial");
  const [status, setStatus] = useState<SubscriptionStatus>("trial");
  const [priceInr, setPriceInr] = useState("0");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [periodEnd, setPeriodEnd] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const stats = useMemo(() => {
    let active = 0;
    let trial = 0;
    let attention = 0;
    let mrr = 0;
    let totalItems = 0;

    for (const row of rows) {
      totalItems += row.itemCount;
      const st = row.subscription?.status ?? "trial";
      if (st === "active") {
        active += 1;
        const price = Number(row.subscription?.price_inr ?? 0);
        mrr += row.subscription?.billing_cycle === "yearly" ? price / 12 : price;
      } else if (st === "trial") {
        trial += 1;
      } else if (st === "past_due" || st === "suspended") {
        attention += 1;
      }
    }

    return { total: rows.length, active, trial, attention, mrr, totalItems };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (typeFilter !== "all" && row.type !== typeFilter) return false;
      const st = row.subscription?.status ?? "trial";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.slug.toLowerCase().includes(q) ||
        (row.city?.toLowerCase().includes(q) ?? false) ||
        (row.registration_no?.toLowerCase().includes(q) ?? false) ||
        row.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [rows, search, typeFilter, statusFilter]);

  function openSubscriptionModal(row: AdminEstablishmentRow) {
    setEditing(row);
    const sub = row.subscription;
    setPlan(sub?.plan ?? "free_trial");
    setStatus(sub?.status ?? "trial");
    setPriceInr(String(sub?.price_inr ?? 0));
    setBillingCycle(sub?.billing_cycle ?? "monthly");
    setPeriodEnd(
      sub?.current_period_end
        ? format(new Date(sub.current_period_end), "yyyy-MM-dd")
        : format(addDays(new Date(), 14), "yyyy-MM-dd")
    );
    setNotes(sub?.notes ?? "");
    setFeedback(null);
  }

  function handlePlanChange(nextPlan: SubscriptionPlan) {
    setPlan(nextPlan);
    setPriceInr(String(SUBSCRIPTION_PLAN_DEFAULT_PRICES[nextPlan]));
    if (nextPlan === "free_trial" && status === "active") {
      setStatus("trial");
    } else if (nextPlan !== "free_trial" && status === "trial") {
      setStatus("active");
    }
  }

  async function handleSaveSubscription(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;

    const numericPrice = Number(priceInr);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setFeedback({ type: "error", text: "Enter a valid non-negative price in INR." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const endIso = periodEnd
        ? new Date(`${periodEnd}T23:59:59.000Z`).toISOString()
        : null;

      const res = await fetch(`/api/admin/subscriptions/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          status,
          price_inr: numericPrice,
          billing_cycle: billingCycle,
          current_period_end: endIso,
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        subscription?: Subscription;
        error?: string;
      };
      if (!res.ok || !json.subscription) {
        throw new Error(json.error || "Failed to save subscription.");
      }

      setRows((prev) =>
        prev.map((row) =>
          row.id === editing.id ? { ...row, subscription: json.subscription! } : row
        )
      );
      setFeedback({
        type: "success",
        text: `Updated subscription for "${editing.name}".`,
      });
      setEditing(null);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save subscription.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(profile: Profile, nextRole: UserRole) {
    if (profile.id === currentUserId && nextRole !== "super_admin") {
      setFeedback({
        type: "error",
        text: "You cannot remove super_admin access from your own account.",
      });
      return;
    }

    setUpdatingRoleId(profile.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${profile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = (await res.json()) as { profile?: Profile; error?: string };
      if (!res.ok || !json.profile) {
        throw new Error(json.error || "Could not update user role.");
      }
      setProfiles((prev) =>
        prev.map((p) => (p.id === profile.id ? json.profile! : p))
      );
      setFeedback({
        type: "success",
        text: `Updated role for ${profile.email ?? profile.id} to ${USER_ROLE_LABELS[nextRole]}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update user role.",
      });
    } finally {
      setUpdatingRoleId(null);
    }
  }

  function handleExportCsv() {
    const csv = Papa.unparse(
      filteredRows.map((row) => ({
        name: row.name,
        slug: row.slug,
        type: row.type,
        city: row.city ?? "",
        state: row.state,
        registration_no: row.registration_no ?? "",
        owner_email: row.ownerEmail,
        item_count: row.itemCount,
        plan: row.subscription?.plan ?? "free_trial",
        status: row.subscription?.status ?? "trial",
        price_inr: row.subscription?.price_inr ?? 0,
        billing_cycle: row.subscription?.billing_cycle ?? "monthly",
        period_end: row.subscription?.current_period_end ?? "",
        notes: row.subscription?.notes ?? "",
      }))
    );
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `medqr-subscriptions-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--color-paper)] flex flex-col">
      <header
        className="sticky top-0 z-30 bg-[color-mix(in_oklab,var(--color-paper)_92%,transparent)] backdrop-blur-sm border-b border-[var(--color-rule)]"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <MedQRLogo />
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 text-[11px] font-medium shrink-0" style={{ color: 'var(--color-sheet)', fontFamily: 'var(--font-body)' }}>
              <ShieldCheck className="h-3 w-3" style={{ color: 'var(--color-sheet)' }} />
              Super admin
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="hidden lg:inline text-xs px-1 truncate max-w-[200px]" style={{ color: 'var(--color-muted)' }}>
              {currentUserEmail}
            </span>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab("establishments")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              tab === "establishments"
                ? "border-[var(--color-accent)]"
                : "border-transparent"
            }`} style={{ color: tab === "establishments" ? 'var(--color-accent)' : 'var(--color-ink-2)' }}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            Establishments &amp; Subscriptions ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              tab === "users"
                ? "border-[var(--color-accent)]"
                : "border-transparent"
            }`} style={{ color: tab === "users" ? 'var(--color-accent)' : 'var(--color-ink-2)' }}
          >
            <Users className="h-4 w-4 shrink-0" />
            Users &amp; Roles ({profiles.length})
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {feedback && (
          <div
            className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
              feedback.type === "success"
                ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                : "border-[oklch(70%_0.12_15)] bg-[oklch(92%_0.06_15)]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--color-accent-deep)' }} />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'oklch(40%_0.11_15)' }} />
            )}
            <span className="flex-1" style={{ color: feedback.type === "success" ? 'var(--color-accent-deep)' : 'oklch(40%_0.11_15)' }}>
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* KPI cards — responsive grid */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Card className="p-4">
            <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>Total Establishments</p>
            <p className="mt-1 text-2xl font-medium font-mono-num" style={{ color: 'var(--color-ink)' }}>{stats.total}</p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>
              {stats.totalItems.toLocaleString("en-IN")} total catalog items
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>Active Paid</p>
            <p className="mt-1 text-2xl font-medium font-mono-num" style={{ color: 'var(--color-success)' }}>{stats.active}</p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>Live subscriptions</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>On Trial</p>
            <p className="mt-1 text-2xl font-medium font-mono-num" style={{ color: 'var(--color-ink)' }}>{stats.trial}</p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>14-day free trial</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>Needs Attention</p>
              {stats.attention > 0 && (
                <AlertTriangle className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
              )}
            </div>
            <p className="mt-1 text-2xl font-medium font-mono-num" style={{ color: stats.attention > 0 ? 'var(--color-accent)' : 'var(--color-ink)' }}>{stats.attention}</p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>Past due / suspended</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>Est. MRR</p>
              <IndianRupee className="h-4 w-4" style={{ color: 'var(--color-muted)' }} />
            </div>
            <p className="mt-1 text-2xl font-medium font-mono-num" style={{ color: 'var(--color-ink)' }}>
              {formatINR(Math.round(stats.mrr))}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>Active recurring</p>
          </Card>
        </section>

        {tab === "establishments" && (
          <div className="card overflow-hidden">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 border-b border-[var(--color-rule)] p-4">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 flex-1 min-w-0">
                <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} />
                  <Input
                    placeholder="Search name, city, slug, licence, email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 h-10"
                  />
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <Select
                    value={typeFilter}
                    onChange={(e) =>
                      setTypeFilter(e.target.value as "all" | EstablishmentType)
                    }
                    className="h-10 w-full sm:w-auto text-xs"
                  >
                    <option value="all">All Types</option>
                    {(Object.keys(ESTABLISHMENT_TYPE_LABELS) as EstablishmentType[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {ESTABLISHMENT_TYPE_LABELS[key]}
                        </option>
                      )
                    )}
                  </Select>
                  <Select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "all" | SubscriptionStatus)
                    }
                    className="h-10 w-full sm:w-auto text-xs"
                  >
                    <option value="all">All Statuses</option>
                    {(Object.keys(SUBSCRIPTION_STATUS_LABELS) as SubscriptionStatus[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {SUBSCRIPTION_STATUS_LABELS[key]}
                        </option>
                      )
                    )}
                  </Select>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleExportCsv} className="w-full sm:w-auto">
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </div>

            {filteredRows.length === 0 ? (
              <div className="p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
                No establishments match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[var(--color-paper-2)] text-xs font-semibold border-b border-[var(--color-rule)]" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                    <tr>
                      <th className="px-4 py-3">Establishment</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3 text-right">Items</th>
                      <th className="px-4 py-3">Subscription</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3">Period End</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-rule)]">
                    {filteredRows.map((row) => {
                      const subStatus = row.subscription?.status ?? "trial";
                      const subPlan = row.subscription?.plan ?? "free_trial";
                      const cycle = row.subscription?.billing_cycle ?? "monthly";
                      const endDate = row.subscription?.current_period_end
                        ? format(new Date(row.subscription.current_period_end), "dd MMM yyyy")
                        : "—";

                      return (
                        <tr key={row.id} className="hover:bg-[var(--color-paper-2)]/70">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                                {row.name}
                              </span>
                              <Link
                                href={`/${row.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-[var(--color-accent)] transition-colors"
                                title="Open live QR page"
                                style={{ color: 'var(--color-muted)' }}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                            <p className="text-xs font-mono" style={{ color: 'var(--color-muted)' }}>
                              /{row.slug}
                              {row.city ? ` • ${row.city}` : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--color-ink-2)' }}>
                            {ESTABLISHMENT_TYPE_LABELS[row.type]}
                          </td>
                          <td className="px-4 py-3 text-xs" style={{ color: 'var(--color-muted)' }}>
                            {row.ownerEmail || "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums font-mono">
                            <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                              {row.itemCount}
                            </span>{" "}
                            <span style={{ color: 'var(--color-muted)' }}>
                              {isPharmacyType(row.type) ? "meds" : "rates"}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1 items-start">
                              <Badge variant={statusVariant(subStatus)}>
                                {SUBSCRIPTION_STATUS_LABELS[subStatus]}
                              </Badge>
                              <span className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                                {SUBSCRIPTION_PLAN_LABELS[subPlan]}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums font-mono whitespace-nowrap">
                            <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                              {formatINR(row.subscription?.price_inr ?? 0)}
                            </span>
                            <span style={{ color: 'var(--color-rule)' }}>
                              /{cycle === "yearly" ? "yr" : "mo"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--color-muted)' }}>
                            {endDate}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openSubscriptionModal(row)}
                            >
                              <Settings2 className="h-3.5 w-3.5" />
                              Manage
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "users" && (
          <div className="card overflow-hidden">
            <div className="border-b border-[var(--color-rule)] p-4">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
                Registered Accounts &amp; Roles
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                Promote trusted operators to Super Admin or keep clinics, labs, and
                pharmacies as Establishment Admins.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--color-paper-2)] text-xs font-semibold border-b border-[var(--color-rule)]" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Change Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-rule)]">
                  {profiles.map((profile) => (
                    <tr key={profile.id} className="hover:bg-[var(--color-paper-2)]/70">
                      <td className="px-4 py-3">
                        <p className="font-medium" style={{ color: 'var(--color-ink)' }}>
                          {profile.full_name || profile.email || profile.id}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>{profile.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={profile.role === "super_admin" ? "success" : "muted"}
                        >
                          {USER_ROLE_LABELS[profile.role]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: 'var(--color-muted)' }}>
                        {format(new Date(profile.created_at), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Select
                          value={profile.role}
                          disabled={
                            updatingRoleId === profile.id ||
                            profile.id === currentUserId
                          }
                          onChange={(e) =>
                            handleRoleChange(profile, e.target.value as UserRole)
                          }
                          className="h-8 w-auto inline-flex text-xs"
                        >
                          <option value="establishment_admin">
                            Establishment Admin
                          </option>
                          <option value="super_admin">Super Admin</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </main>

      {/* Subscription Management Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-accent-soft)]" style={{ color: 'var(--color-accent-deep)' }}>
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
                    Manage Subscription
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    {editing.name} ({ESTABLISHMENT_TYPE_LABELS[editing.type]})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 hover:bg-[var(--color-paper-2)] transition-colors"
                aria-label="Close modal"
                style={{ color: 'var(--color-muted)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSubscription} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sub-plan">Plan Tier</Label>
                  <Select
                    id="sub-plan"
                    value={plan}
                    onChange={(e) => handlePlanChange(e.target.value as SubscriptionPlan)}
                  >
                    {(Object.keys(SUBSCRIPTION_PLAN_LABELS) as SubscriptionPlan[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {SUBSCRIPTION_PLAN_LABELS[key]}
                        </option>
                      )
                    )}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sub-status">Status</Label>
                  <Select
                    id="sub-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                  >
                    {(
                      Object.keys(SUBSCRIPTION_STATUS_LABELS) as SubscriptionStatus[]
                    ).map((key) => (
                      <option key={key} value={key}>
                        {SUBSCRIPTION_STATUS_LABELS[key]}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sub-price">Amount (INR ₹)</Label>
                  <Input
                    id="sub-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sub-cycle">Billing Cycle</Label>
                  <Select
                    id="sub-cycle"
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-end">Current Period End</Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="sub-end"
                    type="date"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="flex-1 min-w-[160px]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPeriodEnd(format(addDays(new Date(), 14), "yyyy-MM-dd"))
                    }
                  >
                    +14d
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPeriodEnd(format(addDays(new Date(), 30), "yyyy-MM-dd"))
                    }
                  >
                    +30d
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPeriodEnd(format(addYears(new Date(), 1), "yyyy-MM-dd"))
                    }
                  >
                    +1y
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-notes">Internal Admin Notes</Label>
                <Textarea
                  id="sub-notes"
                  rows={2}
                  placeholder="UPI ref, invoice number, renewal reminders..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                Setting status to <strong>Suspended</strong> or{" "}
                <strong>Cancelled</strong> temporarily pauses this establishment&apos;s
                public QR compliance page while preserving all data.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Subscription"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}