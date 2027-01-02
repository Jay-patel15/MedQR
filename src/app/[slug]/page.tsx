import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Clock,
  Info,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { readStore } from "@/lib/local-store";
import type { Establishment, Medicine, RateItem } from "@/lib/database.types";
import {
  ESTABLISHMENT_TYPE_LABELS,
  isPharmacyType,
  isSubscriptionBlocked,
} from "@/lib/utils";
import { Badge, Card } from "@/components/ui/card";
import { RateCardView } from "@/components/public/rate-card-view";
import { PharmacyStockView } from "@/components/public/pharmacy-stock-view";

export const dynamic = "force-dynamic";

async function loadEstablishmentBySlug(slug: string): Promise<{
  establishment: Establishment;
  rateItems: RateItem[];
  medicines: Medicine[];
  isDemo: boolean;
  isSuspended: boolean;
} | null> {
  // Ignore static asset probes like /favicon.ico or /robots.txt
  if (!slug || slug.includes(".")) return null;

  const store = await readStore();
  const establishment = store.establishments.find((e) => e.slug === slug);
  if (!establishment) return null;

  const sub = store.subscriptions.find(
    (s) => s.establishment_id === establishment.id
  );
  if (isSubscriptionBlocked(sub?.status)) {
    return {
      establishment,
      rateItems: [],
      medicines: [],
      isDemo: false,
      isSuspended: true,
    };
  }

  if (isPharmacyType(establishment.type)) {
    const medicines = store.medicines
      .filter((m) => m.establishment_id === establishment.id)
      .sort((a, b) => a.brand_name.localeCompare(b.brand_name));
    return {
      establishment,
      rateItems: [],
      medicines,
      isDemo: false,
      isSuspended: false,
    };
  }

  const rateItems = store.rate_items
    .filter((r) => r.establishment_id === establishment.id && r.is_active)
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category) ||
        a.name_en.localeCompare(b.name_en)
    );
  return {
    establishment,
    rateItems,
    medicines: [],
    isDemo: false,
    isSuspended: false,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadEstablishmentBySlug(slug);
  if (!data) {
    return { title: "Establishment Not Found — MedQR" };
  }
  const typeLabel = ESTABLISHMENT_TYPE_LABELS[data.establishment.type];
  return {
    title: `${data.establishment.name} — ${typeLabel} Compliance | MedQR`,
    description: isPharmacyType(data.establishment.type)
      ? `Drug licence details, registered pharmacist info, and medicine stock for ${data.establishment.name}.`
      : `Public 3-language rate card and registration details for ${data.establishment.name}.`,
  };
}

export default async function PublicEstablishmentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await loadEstablishmentBySlug(slug);

  if (!data) {
    notFound();
  }

  const { establishment, rateItems, medicines, isDemo, isSuspended } = data;
  const isPharmacy = isPharmacyType(establishment.type);

  if (isSuspended) {
    return (
      <div className="min-h-screen bg-[var(--color-paper)] flex flex-col items-center justify-center px-4 text-center">
        <Card className="p-8 max-w-md w-full space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-accent-soft)]" style={{ color: 'var(--color-accent-deep)' }}>
            <Info className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
            {establishment.name}
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            This compliance page is temporarily paused. Please contact the
            establishment directly or ask the administrator to reactivate the
            subscription.
          </p>
          {establishment.phone && (
            <p className="pt-2 text-sm font-medium" style={{ color: 'var(--color-accent)' }}>
              <a href={`tel:${establishment.phone.replace(/\s+/g, "")}`} className="link">
                {establishment.phone}
              </a>
            </p>
          )}
        </Card>
      </div>
    );
  }

  const fullAddress = [
    establishment.address,
    establishment.city,
    establishment.state,
    establishment.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  const pharmacistInitials = establishment.pharmacist_name
    ? establishment.pharmacist_name
        .replace(/\(.*?\)/g, "")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("")
    : "RP";

  return (
    <div className="min-h-screen bg-[var(--color-paper)] flex flex-col">
      {isDemo && (
        <div className="bg-[var(--color-accent-soft)] border-b border-[var(--color-accent)] px-4 py-2 text-center text-xs" style={{ color: 'var(--color-accent-deep)' }}>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Info className="h-3.5 w-3.5" />
            Demo Preview — Sample data shown.{" "}
            <Link href="/dashboard" className="underline font-semibold hover:text-[var(--color-accent-deep)] link">
              Create your own compliance page
            </Link>
          </span>
        </div>
      )}

      {/* Branded establishment header */}
      <header className="ink-band">
        <div className="mx-auto max-w-3xl px-4 py-7 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-white/15"
              style={{ color: "var(--color-sheet)" }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {ESTABLISHMENT_TYPE_LABELS[establishment.type]}
            </span>
            {establishment.registration_no && (
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-mono-num bg-white/10"
                style={{ color: "var(--color-paper)" }}
              >
                {isPharmacy ? "DL:" : "Reg:"} {establishment.registration_no}
              </span>
            )}
          </div>

          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight"
            style={{ fontFamily: "var(--font-display)", color: "var(--color-sheet)" }}
          >
            {establishment.name}
          </h1>

          <div className="mt-4 space-y-1.5 text-sm" style={{ color: "var(--color-paper)" }}>
            {fullAddress && (
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--color-muted)' }} />
                <span>{fullAddress}</span>
              </p>
            )}
            {establishment.timings && (
              <p className="flex items-start gap-2">
                <Clock className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--color-muted)' }} />
                <span>{establishment.timings}</span>
              </p>
            )}
            {establishment.phone && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" style={{ color: 'var(--color-muted)' }} />
                <a
                  href={`tel:${establishment.phone.replace(/\s+/g, "")}`}
                  className="font-medium underline decoration-[var(--color-muted)]/60 underline-offset-2 hover:decoration-[var(--color-paper)] link"
                >
                  {establishment.phone}
                </a>
              </p>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 space-y-5">
        {/* Compliance metadata strip — plain card */}
        {(establishment.licence_holder_name ||
          establishment.secondary_licence_no ||
          establishment.registration_no) && (
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {establishment.registration_no && (
                <div>
                  <p className="text-[11px] font-medium" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                    {isPharmacy ? "Drug Licence No." : "Registration No."}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold font-mono" style={{ color: 'var(--color-ink)' }}>
                    {establishment.registration_no}
                  </p>
                </div>
              )}
              {establishment.secondary_licence_no && (
                <div>
                  <p className="text-[11px] font-medium" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                    {isPharmacy ? "Form 20/21 / Secondary" : "Secondary Licence"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold font-mono" style={{ color: 'var(--color-ink)' }}>
                    {establishment.secondary_licence_no}
                  </p>
                </div>
              )}
              {establishment.licence_holder_name && (
                <div>
                  <p className="text-[11px] font-medium" style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}>
                    {isPharmacy ? "Licence Holder" : "In-Charge / Owner"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {establishment.licence_holder_name}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Pharmacist badge for pharmacies — accent card */}
        {isPharmacy && (establishment.pharmacist_name || establishment.pharmacist_reg_no) && (
          <Card className="p-4 flex items-center gap-4 border-[var(--color-accent)]/30">
            {establishment.pharmacist_photo_url ? (
              <img
                src={establishment.pharmacist_photo_url}
                alt={establishment.pharmacist_name ?? "Registered Pharmacist"}
                className="h-16 w-16 rounded-xl object-cover border border-[var(--color-accent)] shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--color-paper)] text-lg font-bold border border-[var(--color-accent)]" style={{ color: 'var(--color-accent-deep)' }}>
                {pharmacistInitials}
              </div>
            )}
            <div className="min-w-0">
              <Badge variant="success" className="mb-1">
                <UserCheck className="h-3 w-3" />
                Registered Pharmacist
              </Badge>
              {establishment.pharmacist_name && (
                <p className="text-sm font-semibold truncate" style={{ color: 'var(--color-ink)' }}>
                  {establishment.pharmacist_name}
                </p>
              )}
              {establishment.pharmacist_reg_no && (
                <p className="text-xs font-mono" style={{ color: 'var(--color-muted)' }}>
                  Reg No: {establishment.pharmacist_reg_no}
                </p>
              )}
            </div>
          </Card>
        )}

        {/* Main section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>
              {isPharmacy ? "Medicine Availability & Stock" : "Standard Rate Card"}
            </h2>
            <Badge variant="muted">
              {isPharmacy ? `${medicines.length} items` : `${rateItems.length} services`}
            </Badge>
          </div>

          {isPharmacy ? (
            <PharmacyStockView
              medicines={medicines}
              showPtrPtc={establishment.show_ptr_ptc}
              lastUpdatedAt={establishment.last_inventory_updated_at}
            />
          ) : (
            <RateCardView items={rateItems} />
          )}
        </section>
      </main>

      <footer className="bg-[var(--color-paper-2)] mt-8 border-t border-[var(--color-rule)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 text-xs sm:px-6" style={{ color: 'var(--color-muted)' }}>
          <span>
            Verified display powered by{" "}
            <Link href="/" className="font-semibold link">
              MedQR
            </Link>
          </span>
          <span>Prices in INR (₹)</span>
        </div>
      </footer>
    </div>
  );
}