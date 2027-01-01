import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  EstablishmentType,
  SubscriptionPlan,
  SubscriptionStatus,
  UserRole,
} from "./database.types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return "—";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function isPharmacyType(type: EstablishmentType): boolean {
  return type === "retail_pharmacy" || type === "hospital_pharmacy";
}

export const ESTABLISHMENT_TYPE_LABELS: Record<EstablishmentType, string> = {
  clinic: "Clinic",
  hospital: "Hospital",
  lab: "Diagnostic Lab",
  retail_pharmacy: "Retail Pharmacy",
  hospital_pharmacy: "Hospital Pharmacy",
};

export const ESTABLISHMENT_TYPE_DESCRIPTIONS: Record<EstablishmentType, string> = {
  clinic: "3-language OPD consultation & procedure rate list",
  hospital: "Department, room charges & treatment rate card",
  lab: "Pathology, radiology & diagnostic test rates",
  retail_pharmacy: "Drug licence display, pharmacist badge & stock lookup",
  hospital_pharmacy: "In-house pharmacy stock, PTR/PTC & pharmacist info",
};

export const DEFAULT_RATE_CATEGORIES = [
  "Consultation",
  "Pathology",
  "Radiology",
  "Procedures",
  "Room Charges",
  "Vaccinations",
  "Packages",
  "Other",
];

export const INDIAN_STATES = [
  "Maharashtra",
  "Karnataka",
  "Gujarat",
  "Delhi",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "West Bengal",
  "Rajasthan",
  "Kerala",
  "Madhya Pradesh",
  "Punjab",
  "Haryana",
  "Bihar",
  "Andhra Pradesh",
  "Odisha",
  "Assam",
  "Jharkhand",
  "Chhattisgarh",
  "Uttarakhand",
  "Goa",
];

export const SUBSCRIPTION_PLAN_LABELS: Record<SubscriptionPlan, string> = {
  free_trial: "Free Trial (14d)",
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

export const SUBSCRIPTION_PLAN_DEFAULT_PRICES: Record<SubscriptionPlan, number> = {
  free_trial: 0,
  starter: 299,
  pro: 699,
  enterprise: 1499,
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  active: "Active",
  past_due: "Past Due",
  suspended: "Suspended",
  cancelled: "Cancelled",
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  establishment_admin: "Establishment Admin",
};

export function isSubscriptionBlocked(status: SubscriptionStatus | null | undefined): boolean {
  return status === "suspended" || status === "cancelled";
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("your-supabase-project-url") &&
      !key.includes("your-supabase-anon-key")
  );
}
