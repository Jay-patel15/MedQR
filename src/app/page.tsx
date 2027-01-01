"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  FileSpreadsheet,
  Menu,
  Pill,
  Printer,
  ShieldCheck,
  X,
} from "lucide-react";
import { MedQRLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { TiltCard } from "@/components/landing/tilt-card";

const HeroStandee3D = dynamic(
  () =>
    import("@/components/landing/hero-standee-3d").then(
      (mod) => mod.HeroStandee3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[300px] sm:h-[420px] lg:h-[500px] items-center justify-center">
        <div
          className="h-72 w-56 rounded-2xl bg-[var(--color-sheet)] border border-[var(--color-rule)] animate-pulse"
          style={{ boxShadow: "var(--shadow-lift)" }}
        />
      </div>
    ),
  }
);

type PreviewTab = "clinic" | "pharmacy" | "lab";

const PREVIEW_DATA: Record<
  PreviewTab,
  {
    title: string;
    subtitle: string;
    reg: string;
    badge: string;
    href: string;
    linkLabel: string;
    rows: Array<{ left: string; sub: string; right: string; highlight?: boolean }>;
  }
> = {
  clinic: {
    title: "Sahyadri Care Clinic",
    subtitle: "Kothrud, Pune · English, Marathi & Hindi",
    reg: "MH/PN/BNR/2024/04812",
    badge: "Clinic",
    href: "/demo-clinic",
    linkLabel: "Open live clinic page",
    rows: [
      { left: "General OPD Consultation", sub: "सामान्य बाह्यरुग्ण तपासणी", right: "₹400.00" },
      { left: "Specialist Consultation (MD)", sub: "विशेषज्ञ चिकित्सक परामर्श", right: "₹700.00", highlight: true },
      { left: "Complete Blood Count (CBC)", sub: "संपूर्ण रक्त तपासणी (CBC)", right: "₹350.00" },
      { left: "Digital Chest X-Ray (PA)", sub: "डिजिटल छातीचा एक्स-रे", right: "₹450.00" },
    ],
  },
  pharmacy: {
    title: "Janata Medical & General Stores",
    subtitle: "Sadashiv Peth, Pune · Form 20/21 & Pharmacist",
    reg: "MH-PZ4-128490",
    badge: "Retail pharmacy",
    href: "/demo-pharmacy",
    linkLabel: "Open live pharmacy page",
    rows: [
      { left: "Dolo 650", sub: "Paracetamol 650 mg · Micro Labs · 15 Tabs", right: "In stock" },
      { left: "Augmentin 625 Duo", sub: "Amoxycillin + Clavulanic Acid · GSK", right: "₹223.10", highlight: true },
      { left: "Pan 40", sub: "Pantoprazole 40 mg · Alkem · 15 Tabs", right: "In stock" },
      { left: "Glycomet-GP 1", sub: "Glimepiride + Metformin · USV", right: "Out of stock" },
    ],
  },
  lab: {
    title: "Apex Pathology & Diagnostics",
    subtitle: "FC Road, Pune · NABL Accredited Lab",
    reg: "NABL/MH/2025/09124",
    badge: "Diagnostic lab",
    href: "/apex-lab",
    linkLabel: "Open live lab page",
    rows: [
      { left: "Lipid Profile (Complete)", sub: "लिपिड प्रोफाइल · 10–12 hrs fasting", right: "₹650.00" },
      { left: "Thyroid Profile (T3, T4, TSH)", sub: "थायरॉईड तपासणी · Same-day report", right: "₹500.00" },
      { left: "Master Health Checkup (42 Tests)", sub: "संपूर्ण आरोग्य तपासणी पॅकेज", right: "₹1,499.00", highlight: true },
      { left: "HbA1c Diabetes Test", sub: "मधुमेह 3 महीने की जांच", right: "₹550.00" },
    ],
  },
};

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<PreviewTab>("clinic");
  const current = PREVIEW_DATA[activePreview];

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--color-paper)]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[color-mix(in_oklab,var(--color-paper)_88%,transparent)] backdrop-blur-md border-b border-[var(--color-rule)]">
        <div className="page-container flex h-16 items-center justify-between gap-4">
          <MedQRLogo showSubtitle />

          <nav className="hidden md:flex items-center gap-5">
            <Link
              href="/demo-clinic"
              className="text-sm font-medium no-underline hover:underline"
              style={{ color: "var(--color-ink-2)" }}
            >
              Demo clinic
            </Link>
            <Link
              href="/demo-pharmacy"
              className="text-sm font-medium no-underline hover:underline"
              style={{ color: "var(--color-ink-2)" }}
            >
              Demo pharmacy
            </Link>
            <Link
              href="/apex-lab"
              className="text-sm font-medium no-underline hover:underline"
              style={{ color: "var(--color-ink-2)" }}
            >
              Demo lab
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium no-underline hover:underline"
              style={{ color: "var(--color-ink)" }}
            >
              Sign in
            </Link>
            <Button asChild size="sm">
              <Link href="/dashboard">Open dashboard</Link>
            </Button>
          </nav>

          <button
            type="button"
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-sheet)]"
            style={{ color: "var(--color-ink)" }}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden bg-[var(--color-sheet)] px-4 py-4 space-y-1 border-t border-[var(--color-rule)] animate-fade-in">
            {[
              { href: "/demo-clinic", label: "Demo clinic" },
              { href: "/demo-pharmacy", label: "Demo pharmacy" },
              { href: "/apex-lab", label: "Demo lab" },
              { href: "/login", label: "Sign in" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block py-2.5 text-sm font-medium no-underline border-b border-[var(--color-rule)]"
                style={{ color: "var(--color-ink)" }}
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3">
              <Button asChild className="w-full" onClick={() => setMobileMenuOpen(false)}>
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* 3D Interactive Studio Hero */}
        <section
          className="relative overflow-hidden border-b border-[var(--color-rule)]"
          style={{
            background:
              "radial-gradient(62% 68% at 72% 48%, oklch(93% 0.018 352 / 0.55) 0%, oklch(95% 0.012 245 / 0.45) 42%, var(--color-paper) 78%)",
          }}
        >
          <div className="page-container py-10 sm:py-14 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
              {/* Left copy */}
              <div className="lg:col-span-5 text-center lg:text-left min-w-0 z-10">
                <h1
                  className="text-3xl sm:text-4xl lg:text-[3.15rem] font-semibold leading-[1.06] max-w-[16ch] mx-auto lg:mx-0"
                  style={{
                    color: "var(--color-ink)",
                    fontFamily: "var(--font-display)",
                    letterSpacing: "-0.03em",
                  }}
                >
                  Public rate cards and drug licences, one scan away
                </h1>
                <p
                  className="mt-5 text-base sm:text-lg leading-relaxed max-w-[44ch] mx-auto lg:mx-0"
                  style={{ color: "var(--color-ink-2)" }}
                >
                  Replace printed wall posters with an up-to-date mobile page for your clinic, hospital, lab, or pharmacy.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
                  <Button asChild size="lg">
                    <Link href="/dashboard">Create your page</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/demo-clinic">View demo</Link>
                  </Button>
                </div>
                <p className="mt-4 text-xs" style={{ color: "var(--color-muted)" }}>
                  Print once. Update prices and stock anytime.
                </p>
              </div>

              {/* Right real-time Three.js 3D Standee */}
              <div className="lg:col-span-7 min-w-0">
                <HeroStandee3D />
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step 3D Tilt Workflow */}
        <section className="py-14 sm:py-20 bg-[var(--color-paper-2)] border-b border-[var(--color-rule)]">
          <div className="page-container">
            <div className="max-w-2xl mb-10">
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-semibold"
                style={{ fontFamily: "var(--font-display)", color: "var(--color-ink)" }}
              >
                How it works
              </h2>
              <p className="mt-2.5 text-sm sm:text-base" style={{ color: "var(--color-muted)" }}>
                Set up your compliance page in minutes and keep it current without reprinting.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  num: "01",
                  icon: ShieldCheck,
                  title: "Add your details",
                  desc: "Enter your registration or drug licence numbers, timings, address, and doctor or pharmacist details.",
                },
                {
                  num: "02",
                  icon: FileSpreadsheet,
                  title: "Upload your list",
                  desc: "Import an existing CSV or Excel file for services or medicine stock. Edit any item anytime.",
                },
                {
                  num: "03",
                  icon: Printer,
                  title: "Print your QR standee",
                  desc: "Download PNG or SVG, or print a counter-ready A4 standee with English, Marathi, and Hindi instructions.",
                },
              ].map((step) => (
                <TiltCard key={step.num} maxTilt={6} className="h-full">
                  <article className="card h-full p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-paper-2)] border border-[var(--color-rule)]"
                          style={{ color: "var(--color-accent)" }}
                        >
                          <step.icon className="h-5 w-5" />
                        </span>
                        <span
                          className="text-xs font-mono-num font-medium"
                          style={{ color: "var(--color-muted)" }}
                        >
                          {step.num}
                        </span>
                      </div>
                      <h3
                        className="text-lg font-semibold"
                        style={{ fontFamily: "var(--font-display)", color: "var(--color-ink)" }}
                      >
                        {step.title}
                      </h3>
                      <p
                        className="mt-2 text-sm leading-relaxed"
                        style={{ color: "var(--color-ink-2)" }}
                      >
                        {step.desc}
                      </p>
                    </div>
                  </article>
                </TiltCard>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive 3D Showcase */}
        <section className="py-14 sm:py-20">
          <div className="page-container">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2
                  className="text-2xl sm:text-3xl lg:text-4xl font-semibold"
                  style={{ fontFamily: "var(--font-display)", color: "var(--color-ink)" }}
                >
                  Preview every format
                </h2>
                <p className="mt-2 text-sm sm:text-base" style={{ color: "var(--color-muted)" }}>
                  See what patients and customers view after scanning your QR code.
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-[var(--color-paper-2)] border border-[var(--color-rule)] p-1 self-start">
                {(
                  [
                    { id: "clinic", label: "Clinic", icon: Building2 },
                    { id: "pharmacy", label: "Pharmacy", icon: Pill },
                    { id: "lab", label: "Lab", icon: ShieldCheck },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePreview(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                      activePreview === item.id
                        ? "bg-[var(--color-ink)] text-[var(--color-sheet)] shadow-sm"
                        : "text-[var(--color-ink-2)] hover:text-[var(--color-ink)]"
                    }`}
                  >
                    <item.icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <TiltCard maxTilt={4}>
              <div className="sheet overflow-hidden">
                <div className="ink-band px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium mb-2">
                      {current.badge}
                    </span>
                    <h3
                      className="text-xl sm:text-2xl font-semibold truncate"
                      style={{ color: "var(--color-sheet)", fontFamily: "var(--font-display)" }}
                    >
                      {current.title}
                    </h3>
                    <p className="text-xs sm:text-sm opacity-80 mt-0.5">
                      {current.subtitle}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-[11px] opacity-65">Licence / Reg. No.</p>
                    <p className="text-sm font-mono-num font-medium">{current.reg}</p>
                  </div>
                </div>

                <div className="divide-y divide-[var(--color-rule)]">
                  {current.rows.map((row) => (
                    <div
                      key={row.left}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-5 sm:px-8 py-4 hover:bg-[var(--color-sheet-2)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p
                          className="text-sm sm:text-base font-medium"
                          style={{
                            color: row.highlight ? "var(--color-accent)" : "var(--color-ink)",
                          }}
                        >
                          {row.left}
                        </p>
                        <p
                          className="text-xs font-devanagari mt-0.5"
                          style={{ color: "var(--color-muted)" }}
                        >
                          {row.sub}
                        </p>
                      </div>
                      <span
                        className="text-sm font-mono-num font-medium shrink-0"
                        style={{
                          color:
                            row.right === "Out of stock"
                              ? "var(--color-muted)"
                              : row.highlight
                                ? "var(--color-accent)"
                                : "var(--color-ink)",
                        }}
                      >
                        {row.right}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--color-paper-2)] px-5 sm:px-8 py-4 border-t border-[var(--color-rule)]">
                  <span className="text-xs" style={{ color: "var(--color-muted)" }}>
                    Sample preview · Prices shown in INR
                  </span>
                  <Link href={current.href} className="text-sm font-medium link">
                    {current.linkLabel}
                  </Link>
                </div>
              </div>
            </TiltCard>
          </div>
        </section>

        {/* Dark Ink CSV / ERP Import Band */}
        <section className="ink-band py-12 sm:py-16">
          <div className="page-container">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <h2 className="text-2xl sm:text-3xl font-semibold">
                  Works with your existing spreadsheets
                </h2>
                <p
                  className="mt-3 text-sm sm:text-base leading-relaxed"
                  style={{ color: "var(--color-paper)" }}
                >
                  Upload CSV or Excel files straight from your billing software. Rupee marks, column names, and stock quantities are detected automatically.
                </p>
              </div>
              <div
                className="lg:col-span-7 overflow-x-auto rounded-2xl p-5 sm:p-6"
                style={{
                  border: "1px solid oklch(32% 0.02 248)",
                  background: "oklch(22% 0.022 248)",
                }}
              >
                <pre
                  className="text-xs sm:text-sm leading-relaxed m-0"
                  style={{ fontFamily: "var(--font-outlier)", color: "var(--color-sheet)" }}
                >
                  <span style={{ color: "oklch(75% 0.16 352)" }}>
                    Item Description;Salt;Company;Closing Qty;Purchase Rate;MRP
                  </span>
                  {"\n"}
                  Dolo 650;Paracetamol 650mg;Micro Labs;42 strips;Rs. 24.50;₹33.76
                  {"\n"}
                  Augmentin 625;Amoxycillin + Clav;GSK;18 strips;162.40;223.10/-
                  {"\n"}
                  Glycomet GP1;Glimepiride + Metformin;USV;0 strips;92.30;128.40
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Built for clinics & pharmacies */}
        <section className="py-14 sm:py-20">
          <div className="page-container">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <TiltCard maxTilt={5}>
                <div className="card h-full p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <Badge variant="success" className="mb-3">
                      Clinics, hospitals &amp; labs
                    </Badge>
                    <h3
                      className="text-xl sm:text-2xl font-semibold"
                      style={{ fontFamily: "var(--font-display)", color: "var(--color-ink)" }}
                    >
                      3-language rate cards
                    </h3>
                    <p
                      className="mt-2.5 text-sm sm:text-base leading-relaxed"
                      style={{ color: "var(--color-ink-2)" }}
                    >
                      Publish consultation, test, and procedure rates in English, Marathi, and Hindi alongside your registration number and timings.
                    </p>
                  </div>
                  <div>
                    <Button asChild variant="outline">
                      <Link href="/demo-clinic">View clinic example</Link>
                    </Button>
                  </div>
                </div>
              </TiltCard>

              <TiltCard maxTilt={5}>
                <div className="card h-full p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <Badge variant="warning" className="mb-3">
                      Retail &amp; hospital pharmacies
                    </Badge>
                    <h3
                      className="text-xl sm:text-2xl font-semibold"
                      style={{ fontFamily: "var(--font-display)", color: "var(--color-ink)" }}
                    >
                      Licence &amp; stock display
                    </h3>
                    <p
                      className="mt-2.5 text-sm sm:text-base leading-relaxed"
                      style={{ color: "var(--color-ink-2)" }}
                    >
                      Show Form 20/21 drug licence details, your registered pharmacist&apos;s photo and registration number, and searchable medicine stock.
                    </p>
                  </div>
                  <div>
                    <Button asChild>
                      <Link href="/demo-pharmacy">View pharmacy example</Link>
                    </Button>
                  </div>
                </div>
              </TiltCard>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 bg-[var(--color-paper-2)] border-t border-[var(--color-rule)]">
        <div
          className="page-container flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
          style={{ color: "var(--color-muted)" }}
        >
          <div className="flex flex-col gap-1">
            <MedQRLogo />
            <span>Healthcare and pharmacy compliance platform</span>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/demo-clinic" className="hover:text-[var(--color-ink)]">
              Demo clinic
            </Link>
            <Link href="/demo-pharmacy" className="hover:text-[var(--color-ink)]">
              Demo pharmacy
            </Link>
            <Link href="/apex-lab" className="hover:text-[var(--color-ink)]">
              Demo lab
            </Link>
            <Link href="/login" className="hover:text-[var(--color-ink)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
