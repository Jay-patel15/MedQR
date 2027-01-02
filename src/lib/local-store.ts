import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  Establishment,
  Medicine,
  Profile,
  RateItem,
  Subscription,
  UserRole,
} from "./database.types";
import {
  DEMO_CLINIC,
  DEMO_MEDICINES,
  DEMO_PHARMACY,
  DEMO_RATE_ITEMS,
} from "./demo-data";

export interface StoredUser {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  password_salt: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

export interface LocalStoreData {
  users: StoredUser[];
  establishments: Establishment[];
  rate_items: RateItem[];
  medicines: Medicine[];
  subscriptions: Subscription[];
}

export const IS_SERVERLESS_RUNTIME = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NETLIFY
);

export const DATA_DIR =
  process.env.MEDQR_DATA_DIR ||
  (IS_SERVERLESS_RUNTIME
    ? path.join(os.tmpdir(), "medqr-data")
    : path.join(process.cwd(), "data"));
export const STORE_PATH = path.join(DATA_DIR, "store.json");

export const DEMO_ACCOUNTS = [
  {
    roleLabel: "Super Admin",
    email: "superadmin@medqr.local",
    password: "SuperAdmin@123",
    description: "Monitor all clinics, labs, pharmacies & manage subscriptions",
  },
  {
    roleLabel: "Clinic Admin",
    email: "clinic@medqr.local",
    password: "Clinic@123",
    description: "Manage Sahyadri Care Clinic 3-language rate card & QR",
  },
  {
    roleLabel: "Pharmacy Admin",
    email: "pharmacy@medqr.local",
    password: "Pharmacy@123",
    description: "Manage Janata Medical medicine stock, CSV upload & QR",
  },
  {
    roleLabel: "Diagnostic Lab Admin",
    email: "lab@medqr.local",
    password: "Lab@123",
    description: "Manage Apex Pathology Lab test rates (14-day trial)",
  },
] as const;

export function hashPassword(password: string, salt?: string): {
  salt: string;
  hash: string;
} {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { salt: actualSalt, hash };
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const actual = Buffer.from(
    crypto.scryptSync(password, salt, 64).toString("hex"),
    "hex"
  );
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function toPublicProfile(user: StoredUser): Profile {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

function buildInitialSeed(): LocalStoreData {
  const now = new Date();
  const isoNow = now.toISOString();
  const plus30Days = new Date(now.getTime() + 30 * 86400_000).toISOString();
  const plus14Days = new Date(now.getTime() + 14 * 86400_000).toISOString();

  const superAdminCreds = hashPassword("SuperAdmin@123");
  const clinicCreds = hashPassword("Clinic@123");
  const pharmacyCreds = hashPassword("Pharmacy@123");
  const labCreds = hashPassword("Lab@123");

  const users: StoredUser[] = [
    {
      id: "user-super-admin",
      email: "superadmin@medqr.local",
      full_name: "Platform Super Admin",
      role: "super_admin",
      password_salt: superAdminCreds.salt,
      password_hash: superAdminCreds.hash,
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "user-clinic-admin",
      email: "clinic@medqr.local",
      full_name: "Dr. Anjali Kulkarni",
      role: "establishment_admin",
      password_salt: clinicCreds.salt,
      password_hash: clinicCreds.hash,
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "user-pharmacy-admin",
      email: "pharmacy@medqr.local",
      full_name: "Rajesh Deshmukh",
      role: "establishment_admin",
      password_salt: pharmacyCreds.salt,
      password_hash: pharmacyCreds.hash,
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "user-lab-admin",
      email: "lab@medqr.local",
      full_name: "Dr. Samir Joshi",
      role: "establishment_admin",
      password_salt: labCreds.salt,
      password_hash: labCreds.hash,
      created_at: isoNow,
      updated_at: isoNow,
    },
  ];

  const clinic: Establishment = {
    ...DEMO_CLINIC,
    owner_id: "user-clinic-admin",
  };

  const pharmacy: Establishment = {
    ...DEMO_PHARMACY,
    owner_id: "user-pharmacy-admin",
  };

  const lab: Establishment = {
    id: "demo-lab-id",
    owner_id: "user-lab-admin",
    slug: "apex-lab",
    name: "Apex Pathology & Diagnostics",
    type: "lab",
    address: "201, Fergusson College Road, Shivajinagar",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411004",
    phone: "+91 98231 77889",
    timings: "Mon–Sun: 7:00 AM – 8:00 PM",
    registration_no: "NABL/MH/2025/09124",
    secondary_licence_no: "CEA/PN/2025/03318",
    licence_holder_name: "Dr. Samir Joshi (MD Pathology)",
    pharmacist_name: null,
    pharmacist_reg_no: null,
    pharmacist_photo_url: null,
    show_ptr_ptc: false,
    last_inventory_updated_at: isoNow,
    created_at: isoNow,
    updated_at: isoNow,
  };

  const labRates: RateItem[] = [
    {
      id: "lr-1",
      establishment_id: lab.id,
      category: "Pathology",
      name_en: "Lipid Profile (Complete)",
      name_mr: "लिपिड प्रोफाइल (कोलेस्टेरॉल तपासणी)",
      name_hi: "लिपिड प्रोफाइल (कोलेस्ट्रॉल जांच)",
      price_inr: 650,
      notes: "10–12 hours fasting required",
      is_active: true,
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "lr-2",
      establishment_id: lab.id,
      category: "Pathology",
      name_en: "Thyroid Profile (T3, T4, TSH)",
      name_mr: "थायरॉईड तपासणी (T3, T4, TSH)",
      name_hi: "थायरॉइड जांच (T3, T4, TSH)",
      price_inr: 500,
      notes: "Same-day digital report",
      is_active: true,
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "lr-3",
      establishment_id: lab.id,
      category: "Packages",
      name_en: "Master Health Checkup (42 Tests)",
      name_mr: "संपूर्ण आरोग्य तपासणी पॅकेज (४२ चाचण्या)",
      name_hi: "संपूर्ण स्वास्थ्य जांच पैकेज (42 टेस्ट)",
      price_inr: 1499,
      notes: "Includes CBC, Lipid, Thyroid, Liver, Kidney, HbA1c",
      is_active: true,
      created_at: isoNow,
      updated_at: isoNow,
    },
  ];

  const subscriptions: Subscription[] = [
    {
      id: "sub-clinic",
      establishment_id: clinic.id,
      plan: "pro",
      status: "active",
      price_inr: 699,
      billing_cycle: "monthly",
      current_period_start: isoNow,
      current_period_end: plus30Days,
      notes: "Paid via UPI — demo active account",
      updated_by: "user-super-admin",
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "sub-pharmacy",
      establishment_id: pharmacy.id,
      plan: "starter",
      status: "active",
      price_inr: 299,
      billing_cycle: "monthly",
      current_period_start: isoNow,
      current_period_end: plus30Days,
      notes: "Retail pharmacy annual customer (billed monthly)",
      updated_by: "user-super-admin",
      created_at: isoNow,
      updated_at: isoNow,
    },
    {
      id: "sub-lab",
      establishment_id: lab.id,
      plan: "free_trial",
      status: "trial",
      price_inr: 0,
      billing_cycle: "monthly",
      current_period_start: isoNow,
      current_period_end: plus14Days,
      notes: "Onboarding 14-day trial",
      updated_by: "user-super-admin",
      created_at: isoNow,
      updated_at: isoNow,
    },
  ];

  return {
    users,
    establishments: [clinic, pharmacy, lab],
    rate_items: [...DEMO_RATE_ITEMS, ...labRates],
    medicines: [...DEMO_MEDICINES],
    subscriptions,
  };
}

let writeLock: Promise<unknown> = Promise.resolve();
let initPromise: Promise<void> | null = null;
let memoryStore: LocalStoreData | null = null;
let useMemoryOnly = false;

function isReadOnlyFsError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException)?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

function getMemoryStore(): LocalStoreData {
  if (!memoryStore) {
    memoryStore = buildInitialSeed();
  }
  return memoryStore;
}

async function ensureStoreFile(): Promise<void> {
  if (useMemoryOnly) {
    getMemoryStore();
    return;
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      try {
        await fs.access(STORE_PATH);
      } catch {
        const seed = buildInitialSeed();
        const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
        await fs.writeFile(tmpPath, JSON.stringify(seed, null, 2), "utf8");
        try {
          await fs.rename(tmpPath, STORE_PATH);
        } catch {
          // Another worker may have just created store.json — clean up temp file.
          await fs.unlink(tmpPath).catch(() => {});
          await fs.access(STORE_PATH);
        }
      }
    } catch (err) {
      if (isReadOnlyFsError(err)) {
        useMemoryOnly = true;
        getMemoryStore();
        return;
      }
      throw err;
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function readStore(): Promise<LocalStoreData> {
  await ensureStoreFile();
  if (useMemoryOnly) {
    return structuredClone(getMemoryStore());
  }
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    return JSON.parse(raw) as LocalStoreData;
  } catch (err) {
    if (isReadOnlyFsError(err)) {
      useMemoryOnly = true;
      return structuredClone(getMemoryStore());
    }
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      initPromise = null;
      await ensureStoreFile();
      if (useMemoryOnly) {
        return structuredClone(getMemoryStore());
      }
      const raw = await fs.readFile(STORE_PATH, "utf8");
      return JSON.parse(raw) as LocalStoreData;
    }
    throw err;
  }
}

export async function mutateStore<T>(
  mutator: (data: LocalStoreData) => T | Promise<T>
): Promise<T> {
  const run = async () => {
    const data = await readStore();
    const result = await mutator(data);
    if (useMemoryOnly) {
      memoryStore = data;
      return result;
    }
    try {
      const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
      await fs.rename(tmpPath, STORE_PATH);
    } catch (err) {
      if (isReadOnlyFsError(err)) {
        useMemoryOnly = true;
        memoryStore = data;
        return result;
      }
      throw err;
    }
    return result;
  };

  const next = writeLock.then(run, run);
  writeLock = next.catch(() => {});
  return next;
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
