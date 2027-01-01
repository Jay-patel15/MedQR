"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
} from "lucide-react";
import type { Establishment } from "@/lib/database.types";
import { ESTABLISHMENT_TYPE_LABELS, isPharmacyType } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function QrStandeeView({ establishment }: { establishment: Establishment }) {
  const [origin, setOrigin] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [showDevanagari, setShowDevanagari] = useState(true);

  const isPharmacy = isPharmacyType(establishment.type);
  const publicUrl = origin
    ? `${origin}/${establishment.slug}`
    : `https://medqr.in/${establishment.slug}`;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!origin) return;
    const url = `${origin}/${establishment.slug}`;
    let active = true;

    Promise.all([
      QRCode.toDataURL(url, {
        width: 640,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#0F172A", light: "#FFFFFF" },
      }),
      QRCode.toString(url, {
        type: "svg",
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#0F172A", light: "#FFFFFF" },
      }),
    ])
      .then(([dataUrl, svg]) => {
        if (!active) return;
        setQrDataUrl(dataUrl);
        setQrSvg(svg);
      })
      .catch(() => {
        // Keep previous QR state on unexpected error.
      });

    return () => {
      active = false;
    };
  }, [origin, establishment.slug]);

  function handleDownloadPng() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${establishment.slug}-qr.png`;
    a.click();
  }

  function handleDownloadSvg() {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${establishment.slug}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls (hidden when printing) */}
      <div className="card p-4 no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>Public Compliance URL</p>
          <div className="flex items-center gap-1.5 min-w-0">
            <code className="min-w-0 flex-1 truncate rounded-md bg-[var(--color-paper-2)] px-2.5 py-1.5 text-xs font-mono" style={{ color: 'var(--color-ink)' }}>
              {publicUrl}
            </code>
            <Button variant="ghost" size="icon" onClick={handleCopy} aria-label="Copy link">
              {copied ? (
                <Check className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="Open public page">
              <a href={`/${establishment.slug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          </div>
          <label className="inline-flex items-center gap-2 pt-1 text-xs cursor-pointer" style={{ color: 'var(--color-muted)' }}>
            <input
              type="checkbox"
              checked={showDevanagari}
              onChange={(e) => setShowDevanagari(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[var(--color-rule)] text-[var(--color-accent)] focus:ring-[var(--color-accent-soft)]"
            />
            Include Marathi &amp; Hindi scan instructions
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleDownloadPng} disabled={!qrDataUrl}>
            <Download className="h-3.5 w-3.5" />
            PNG
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownloadSvg} disabled={!qrSvg}>
            <Download className="h-3.5 w-3.5" />
            SVG
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print A4 Standee
          </Button>
        </div>
      </div>

      {/* Print-ready A4 standee preview */}
      <div className="mx-auto max-w-lg">
        <div
          className="print-card overflow-hidden rounded-2xl bg-[var(--color-sheet)] border border-[var(--color-rule-2)]"
          style={{ boxShadow: "var(--shadow-lift)" }}
        >
          {/* Top banner */}
          <div className="px-6 py-6 text-center ink-band">
            <p
              className="text-xs font-medium tracking-wide mb-1.5"
              style={{ color: "var(--color-paper)" }}
            >
              {ESTABLISHMENT_TYPE_LABELS[establishment.type]}
            </p>
            <h2
              className="text-2xl font-semibold tracking-tight leading-snug"
              style={{ fontFamily: "var(--font-display)", color: "var(--color-sheet)" }}
            >
              {establishment.name}
            </h2>
            {establishment.city && (
              <p className="mt-1 text-xs" style={{ color: "var(--color-paper)" }}>
                {[establishment.city, establishment.state].filter(Boolean).join(", ")}
              </p>
            )}
          </div>

          {/* QR section */}
          <div className="flex flex-col items-center px-6 py-7 text-center">
            <p className="text-sm font-semibold" style={{ color: "var(--color-ink)", fontFamily: "var(--font-display)" }}>
              {isPharmacy
                ? "Scan for drug licence and stock"
                : "Scan for standard rate register"}
            </p>
            {showDevanagari && (
              <div className="mt-1.5 space-y-0.5 font-devanagari text-xs" style={{ color: "var(--color-ink-2)" }}>
                <p>
                  {isPharmacy
                    ? "औषध परवाना आणि साठा पाहण्यासाठी स्कॅन करा"
                    : "दरपत्रक व नोंदणी तपशील पाहण्यासाठी स्कॅन करा"}
                </p>
                <p>
                  {isPharmacy
                    ? "दवा लाइसेंस और उपलब्धता देखने के लिए स्कैन करें"
                    : "दर सूची और पंजीकरण विवरण के लिए स्कैन करें"}
                </p>
              </div>
            )}

            <div
              className="mt-5 rounded-2xl bg-white p-3 border border-[var(--color-rule)]"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${establishment.name}`}
                  className="h-48 w-48 sm:h-64 sm:w-64"
                />
              ) : (
                <div
                  className="flex h-48 w-48 sm:h-64 sm:w-64 items-center justify-center bg-[var(--color-paper-2)] text-xs"
                  style={{ color: "var(--color-muted)" }}
                >
                  Generating QR
                </div>
              )}
            </div>

            <p
              className="mt-4 max-w-full truncate rounded-full px-3.5 py-1 font-mono-num text-xs bg-[var(--color-paper-2)] border border-[var(--color-rule)]"
              style={{ color: "var(--color-ink-2)" }}
            >
              {publicUrl.replace(/^https?:\/\//, "")}
            </p>
          </div>

          {/* Licence footer strip */}
          <div className="bg-[var(--color-paper-2)] px-6 py-4 text-center space-y-1 border-t border-[var(--color-rule)]">
            {establishment.registration_no && (
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                {isPharmacy ? "Drug Licence No." : "Registration No."}:{" "}
                <span className="font-mono-num">{establishment.registration_no}</span>
              </p>
            )}
            {establishment.secondary_licence_no && (
              <p className="text-[11px] font-mono-num" style={{ color: "var(--color-muted)" }}>
                {establishment.secondary_licence_no}
              </p>
            )}
            {isPharmacy && establishment.pharmacist_name && (
              <p className="text-[11px]" style={{ color: "var(--color-muted)" }}>
                Pharmacist: {establishment.pharmacist_name}
                {establishment.pharmacist_reg_no
                  ? ` (${establishment.pharmacist_reg_no})`
                  : ""}
              </p>
            )}
            <p className="pt-1 text-[10px]" style={{ color: "var(--color-muted)" }}>
              MedQR compliance register
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}