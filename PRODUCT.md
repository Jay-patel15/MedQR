# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are establishment admins (clinic, hospital, lab, retail pharmacy, hospital pharmacy) who need to publish and maintain a public compliance page + QR standee. Secondary: super admins monitoring all tenants; public visitors (patients/customers) scanning QR codes to view rate cards or medicine stock.

## Product Purpose

MedQR is a multi-tenant Next.js platform for Indian clinics, hospitals, diagnostic labs, and pharmacies. It generates always-updated, mobile-first public compliance pages (3-language rate cards or drug licence + pharmacist badge + searchable stock) and printable QR standees, with subscription gating and CSV/Excel bulk import.

## Positioning

Indian healthcare compliance (Clinical Establishments Act, Form 20/21 drug licence display) surfaced as a scannable public QR page, editable without a designer or developer.

## Operating Context

Establishments edit via browser dashboard (profile, rates/stock, QR standee print). Public visitors scan QR on mobile. Super admin manages tenants/subscriptions on desktop. Data persisted locally in data/store.json (demo mode); schema.sql provided for Supabase migration.

## Capabilities and Constraints

- Next.js 15 App Router, React 19, Tailwind 3.4, lucide-react, papaparse, xlsx, qrcode, date-fns.
- Local JSON store (no DB required); Supabase optional.
- Auth via signed HttpOnly cookie; middleware guards /dashboard and /admin.
- Must preserve all existing functionality, routes, and data model.
- Dev server runs on :3000.

## Brand Commitments

Name: MedQR. Teal primary (#0F766E-ish). Existing brand mark in src/components/brand/logo.tsx. Indian audience; Marathi/Hindi Devanagari support required.

## Evidence on Hand

README.md, schema.sql, demo data seeded in local-store.ts, existing UI components in src/components.

## Product Principles

- Compliance-first: public page must display licence/registration details accurately.
- Mobile-first public scanning experience.
- Bulk import/export must remain frictionless.
- No data loss on redesign: preserve all workflows.

## Accessibility & Inclusion

Marathi and Hindi (Devanagari) text support; mobile-first public pages; WCAG-friendly contrast expected.