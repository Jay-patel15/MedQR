"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  LogOut,
  Pill,
  QrCode,
} from "lucide-react";
import { format } from "date-fns";
import type {
  Establishment,
  Medicine,
  RateItem,
  Subscription,
} from "@/lib/database.types";
import {
  ESTABLISHMENT_TYPE_LABELS,
  SUBSCRIPTION_PLAN_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  isPharmacyType,
  isSubscriptionBlocked,
} from "@/lib/utils";
import { MedQRLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { RateItemsManager } from "@/components/dashboard/rate-items-manager";
import { MedicinesManager } from "@/components/dashboard/medicines-manager";
import { QrStandeeView } from "@/components/dashboard/qr-standee-view";

type Tab = "profile" | "inventory" | "qr";

export function DashboardShell({
  userId,
  userEmail,
  initialEstablishment,
  initialSubscription,
  initialRateItems,
  initialMedicines,
}: {
  userId: string;
  userEmail: string;
  initialEstablishment: Establishment | null;
  initialSubscription: Subscription | null;
  initialRateItems: RateItem[];
  initialMedicines: Medicine[];
}) {
  const router = useRouter();
  const [establishment, setEstablishment] = useState<Establishment | null>(
    initialEstablishment
  );
  const [subscription, setSubscription] = useState<Subscription | null>(
    initialSubscription
  );
  const [rateItems, setRateItems] = useState<RateItem[]>(initialRateItems);
  const [medicines, setMedicines] = useState<Medicine[]>(initialMedicines);
  const [activeTab, setActiveTab] = useState<Tab>(
    initialEstablishment ? "inventory" : "profile"
  );

  const isPharmacy = establishment ? isPharmacyType(establishment.type) : false;

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--color-paper)] flex flex-col">
      {/* Top nav (hidden when printing standee) */}
      <header
        className="no-print sticky top-0 z-30 bg-[color-mix(in_oklab,var(--color-paper)_92%,transparent)] backdrop-blur-sm border-b border-[var(--color-rule)]"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <MedQRLogo />
            {establishment && (
              <div className="hidden md:flex items-center gap-2 border-l border-[var(--color-rule)] pl-3 min-w-0">
                <span className="truncate text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  {establishment.name}
                </span>
                <Badge variant="success" className="text-xs">
                  {ESTABLISHMENT_TYPE_LABELS[establishment.type]}
                </Badge>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {establishment && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/${establishment.slug}`} target="_blank" rel="noopener noreferrer">
                  <span className="hidden sm:inline">View Live Page</span>
                  <span className="sm:hidden">Live</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
            <span className="hidden lg:inline text-xs px-1 truncate max-w-[160px]" style={{ color: 'var(--color-muted)' }}>
              {userEmail}
            </span>
            <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign Out">
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === "profile"
                ? "border-[var(--color-accent)]"
                : "border-transparent"
            }`} style={{ color: activeTab === "profile" ? 'var(--color-accent)' : 'var(--color-ink-2)' }}
          >
            <Building2 className="h-4 w-4" />
            Establishment Profile
          </button>

          <button
            type="button"
            disabled={!establishment}
            onClick={() => setActiveTab("inventory")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              activeTab === "inventory"
                ? "border-[var(--color-accent)]"
                : "border-transparent"
            }`} style={{ color: activeTab === "inventory" ? 'var(--color-accent)' : 'var(--color-ink-2)' }}
          >
            {isPharmacy ? (
              <>
                <Pill className="h-4 w-4" />
                Medicine Stock ({medicines.length})
              </>
            ) : (
              <>
                <ClipboardList className="h-4 w-4" />
                Rate List ({rateItems.length})
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!establishment}
            onClick={() => setActiveTab("qr")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              activeTab === "qr"
                ? "border-[var(--color-accent)]"
                : "border-transparent"
            }`} style={{ color: activeTab === "qr" ? 'var(--color-accent)' : 'var(--color-ink-2)' }}
          >
            <QrCode className="h-4 w-4" />
            QR Standee &amp; Print
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 space-y-5">
        {subscription && (
          <div
            className={`no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              isSubscriptionBlocked(subscription.status)
                ? "border-[oklch(70%_0.12_15)] bg-[oklch(92%_0.06_15)]"
                : subscription.status === "past_due"
                  ? "border-[oklch(70%_0.12_85)] bg-[oklch(92%_0.06_85)]"
                  : "border-[var(--color-rule)] bg-[var(--color-paper)]"
            }`}
          >
            <div className="flex items-center gap-2">
              {isSubscriptionBlocked(subscription.status) ||
              subscription.status === "past_due" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: isSubscriptionBlocked(subscription.status) ? 'oklch(40%_0.11_15)' : 'oklch(40%_0.11_85)' }} />
              ) : (
                <CreditCard className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' }} />
              )}
              <span style={{ color: isSubscriptionBlocked(subscription.status) ? 'oklch(40%_0.11_15)' : subscription.status === "past_due" ? 'oklch(40%_0.11_85)' : 'var(--color-ink)' }}>
                Plan:{" "}
                <strong>{SUBSCRIPTION_PLAN_LABELS[subscription.plan]}</strong>{" "}
                • Status:{" "}
                <strong>{SUBSCRIPTION_STATUS_LABELS[subscription.status]}</strong>
                {isSubscriptionBlocked(subscription.status) &&
                  " — Your public QR page is paused. Contact your platform administrator to reactivate."}
                {subscription.status === "past_due" &&
                  " — Renewal is overdue. Contact your platform administrator."}
              </span>
            </div>
            {subscription.current_period_end && (
              <span className="font-medium opacity-80" style={{ color: 'var(--color-muted)' }}>
                Valid until{" "}
                {format(new Date(subscription.current_period_end), "dd MMM yyyy")}
              </span>
            )}
          </div>
        )}

        {activeTab === "profile" && (
          <ProfileForm
            userId={userId}
            initialEstablishment={establishment}
            onSaved={(saved, newSub) => {
              const wasNew = !establishment;
              setEstablishment(saved);
              if (newSub) setSubscription(newSub);
              if (wasNew) {
                setActiveTab("inventory");
              }
            }}
          />
        )}

        {activeTab === "inventory" && establishment && (
          isPharmacy ? (
            <MedicinesManager
              establishmentId={establishment.id}
              medicines={medicines}
              onMedicinesChange={setMedicines}
              onInventoryUpdated={(ts) =>
                setEstablishment({ ...establishment, last_inventory_updated_at: ts })
              }
            />
          ) : (
            <RateItemsManager
              establishmentId={establishment.id}
              items={rateItems}
              onItemsChange={setRateItems}
            />
          )
        )}

        {activeTab === "qr" && establishment && (
          <QrStandeeView establishment={establishment} />
        )}
      </main>
    </div>
  );
}