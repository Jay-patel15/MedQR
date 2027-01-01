"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Upload, UserCheck } from "lucide-react";
import type { Establishment, EstablishmentType, Subscription } from "@/lib/database.types";
import {
  ESTABLISHMENT_TYPE_DESCRIPTIONS,
  ESTABLISHMENT_TYPE_LABELS,
  INDIAN_STATES,
  isPharmacyType,
  slugify,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export function ProfileForm({
  userId,
  initialEstablishment,
  onSaved,
}: {
  userId: string;
  initialEstablishment: Establishment | null;
  onSaved: (establishment: Establishment, subscription?: Subscription | null) => void;
}) {
  const [name, setName] = useState(initialEstablishment?.name ?? "");
  const [slug, setSlug] = useState(initialEstablishment?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialEstablishment?.slug));
  const [type, setType] = useState<EstablishmentType>(
    initialEstablishment?.type ?? "clinic"
  );
  const [registrationNo, setRegistrationNo] = useState(
    initialEstablishment?.registration_no ?? ""
  );
  const [secondaryLicenceNo, setSecondaryLicenceNo] = useState(
    initialEstablishment?.secondary_licence_no ?? ""
  );
  const [licenceHolderName, setLicenceHolderName] = useState(
    initialEstablishment?.licence_holder_name ?? ""
  );
  const [address, setAddress] = useState(initialEstablishment?.address ?? "");
  const [city, setCity] = useState(initialEstablishment?.city ?? "");
  const [state, setState] = useState(initialEstablishment?.state ?? "Maharashtra");
  const [pincode, setPincode] = useState(initialEstablishment?.pincode ?? "");
  const [phone, setPhone] = useState(initialEstablishment?.phone ?? "");
  const [timings, setTimings] = useState(initialEstablishment?.timings ?? "");
  const [pharmacistName, setPharmacistName] = useState(
    initialEstablishment?.pharmacist_name ?? ""
  );
  const [pharmacistRegNo, setPharmacistRegNo] = useState(
    initialEstablishment?.pharmacist_reg_no ?? ""
  );
  const [pharmacistPhotoUrl, setPharmacistPhotoUrl] = useState(
    initialEstablishment?.pharmacist_photo_url ?? ""
  );
  const [showPtrPtc, setShowPtrPtc] = useState(
    initialEstablishment?.show_ptr_ptc ?? false
  );

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isPharmacy = isPharmacyType(type);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please upload a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Pharmacist photo must be smaller than 2 MB.");
      return;
    }

    setUploadingPhoto(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/photo", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Photo upload failed.");
      }
      setPharmacistPhotoUrl(json.url);
      setSuccess("Photo uploaded. Click Save Changes to publish it.");
    } catch (err) {
      setError(
        err instanceof Error ? `Photo upload failed: ${err.message}` : "Photo upload failed."
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanedSlug = slugify(slug);
    if (!name.trim()) {
      setError("Establishment name is required.");
      return;
    }
    if (!cleanedSlug || cleanedSlug.length < 3) {
      setError("Public URL slug must be at least 3 letters/numbers.");
      return;
    }
    if (
      cleanedSlug === "demo-clinic" ||
      cleanedSlug === "demo-pharmacy" ||
      cleanedSlug === "dashboard" ||
      cleanedSlug === "admin" ||
      cleanedSlug === "login"
    ) {
      setError("That URL slug is reserved. Please pick another.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        owner_id: userId,
        name: name.trim(),
        slug: cleanedSlug,
        type,
        registration_no: registrationNo.trim() || null,
        secondary_licence_no: secondaryLicenceNo.trim() || null,
        licence_holder_name: licenceHolderName.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        state: state || "Maharashtra",
        pincode: pincode.trim() || null,
        phone: phone.trim() || null,
        timings: timings.trim() || null,
        pharmacist_name: isPharmacy ? pharmacistName.trim() || null : null,
        pharmacist_reg_no: isPharmacy ? pharmacistRegNo.trim() || null : null,
        pharmacist_photo_url: isPharmacy ? pharmacistPhotoUrl.trim() || null : null,
        show_ptr_ptc: isPharmacy ? showPtrPtc : false,
      };

      const res = await fetch(
        initialEstablishment
          ? `/api/establishments/${initialEstablishment.id}`
          : "/api/establishments",
        {
          method: initialEstablishment ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as {
        establishment?: Establishment;
        subscription?: Subscription;
        error?: string;
      };
      if (!res.ok || !json.establishment) {
        throw new Error(json.error || "Could not save profile.");
      }

      setSlug(json.establishment.slug);
      setSuccess(
        initialEstablishment
          ? "Establishment profile updated."
          : "Establishment created! You can now add rates/stock and print your QR standee."
      );
      onSaved(json.establishment, json.subscription ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-[oklch(70%_0.12_15)] bg-[oklch(92%_0.06_15)] p-3 text-sm" style={{ color: 'oklch(40%_0.11_15)' }}>
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-3 text-sm" style={{ color: 'var(--color-accent-deep)' }}>
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Type selection */}
      <div className="card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
            Establishment Details
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
            This information appears at the top of your public QR compliance page.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ESTABLISHMENT_TYPE_LABELS) as EstablishmentType[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setType(key)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  type === key
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] ring-1 ring-[var(--color-accent)]"
                    : "border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-2)]"
                }`}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  {ESTABLISHMENT_TYPE_LABELS[key]}
                </p>
                <p className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--color-muted)' }}>
                  {ESTABLISHMENT_TYPE_DESCRIPTIONS[key]}
                </p>
              </button>
            )
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="est-name">Establishment Name *</Label>
            <Input
              id="est-name"
              required
              placeholder={
                isPharmacy ? "Janata Medical Stores" : "Sahyadri Care Clinic"
              }
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="est-slug">Public QR URL Slug *</Label>
            <div className="flex items-center rounded-[10px] border border-[var(--color-rule)] bg-[var(--color-paper)] focus-within:ring-2 focus-within:ring-[var(--color-focus)] focus-within:border-[var(--color-accent)] overflow-hidden h-11">
              <span className="inline-flex h-full items-center bg-[var(--color-paper-2)] px-2.5 sm:px-3 text-xs border-r border-[var(--color-rule)] shrink-0" style={{ color: 'var(--color-muted)' }}>
                medqr.in/
              </span>
              <input
                id="est-slug"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                placeholder="sahyadri-clinic-pune"
                className="flex-1 min-w-0 h-full px-3 text-sm outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-no">
              {isPharmacy ? "Drug Licence No." : "Registration No."}
            </Label>
            <Input
              id="reg-no"
              placeholder={isPharmacy ? "MH-PZ4-128490" : "MH/PN/BNR/2024/04812"}
              value={registrationNo}
              onChange={(e) => setRegistrationNo(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sec-lic">
              {isPharmacy ? "Form 20/21 / Secondary Licence" : "Secondary Licence (Optional)"}
            </Label>
            <Input
              id="sec-lic"
              placeholder={
                isPharmacy ? "Form 20/21 — MH-PZ4-128491" : "CEA/MH/2024/00912"
              }
              value={secondaryLicenceNo}
              onChange={(e) => setSecondaryLicenceNo(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="holder-name">
              {isPharmacy ? "Licence Holder Name" : "Doctor / In-Charge Name"}
            </Label>
            <Input
              id="holder-name"
              placeholder={
                isPharmacy ? "Mr. Rajesh Deshmukh" : "Dr. Anjali Kulkarni (MBBS, MD)"
              }
              value={licenceHolderName}
              onChange={(e) => setLicenceHolderName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Contact Phone</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+91 98230 11223"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="timings">Opening Hours / Timings</Label>
          <Input
            id="timings"
            placeholder="Mon–Sat: 9:30 AM – 1:30 PM, 5:30 PM – 9:00 PM"
            value={timings}
            onChange={(e) => setTimings(e.target.value)}
          />
        </div>
      </div>

      {/* Address */}
      <div className="card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>Address &amp; Location</h2>
        <div className="space-y-1.5">
          <Label htmlFor="address">Street Address</Label>
          <Textarea
            id="address"
            rows={2}
            placeholder="Shop 12, Shastri Road, Near Shivaji Chowk"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              placeholder="Pune"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="state">State</Label>
            <Select
              id="state"
              value={state}
              onChange={(e) => setState(e.target.value)}
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pincode">Pincode</Label>
            <Input
              id="pincode"
              inputMode="numeric"
              maxLength={6}
              placeholder="411038"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        </div>
      </div>

      {/* Pharmacy-specific settings */}
      {isPharmacy && (
        <div className="card p-5 sm:p-6 space-y-4 border-[var(--color-accent-soft)]">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5" style={{ color: 'var(--color-accent)' }} />
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', lineHeight: 1.02 }}>
                Pharmacist &amp; Display Settings
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                Displayed prominently on your public pharmacy compliance page.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pharm-name">Registered Pharmacist Name</Label>
              <Input
                id="pharm-name"
                placeholder="Snehal Patil (B.Pharm)"
                value={pharmacistName}
                onChange={(e) => setPharmacistName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pharm-reg">Pharmacist Registration No.</Label>
              <Input
                id="pharm-reg"
                placeholder="MSPC-184290"
                value={pharmacistRegNo}
                onChange={(e) => setPharmacistRegNo(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {pharmacistPhotoUrl ? (
              <img
                src={pharmacistPhotoUrl}
                alt="Pharmacist preview"
                className="h-16 w-16 rounded-xl object-cover border border-[var(--color-rule)]"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-[var(--color-rule)] bg-[var(--color-paper-2)] text-xs" style={{ color: 'var(--color-muted)' }}>
                No photo
              </div>
            )}
            <div className="space-y-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-2 text-xs font-medium hover:bg-[var(--color-paper-2)]" style={{ color: 'var(--color-ink-2)' }}>
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploadingPhoto ? "Uploading..." : "Upload Passport Photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>JPG, PNG, or WebP up to 2 MB</p>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showPtrPtc}
              onChange={(e) => setShowPtrPtc(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--color-rule)] text-[var(--color-accent)] focus:ring-[var(--color-accent-soft)]"
            />
            <span className="text-sm">
              <strong className="font-medium" style={{ color: 'var(--color-ink)' }}>
                Show PTR &amp; PTC/MRP prices publicly
              </strong>
              <span className="block text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                When enabled, customers scanning your QR code can see purchase-to-retailer
                and MRP/price-to-customer amounts.
              </span>
            </span>
          </label>
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : initialEstablishment ? (
            "Save Changes"
          ) : (
            "Create Compliance Page"
          )}
        </Button>
      </div>
    </form>
  );
}