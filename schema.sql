-- =============================================================================
-- MedQR — Healthcare & Pharmacy Compliance + QR Platform (MVP)
-- Supabase PostgreSQL Schema with RLS
-- =============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- Enum: establishment_type
-- =============================================================================
DROP TYPE IF EXISTS establishment_type CASCADE;
CREATE TYPE establishment_type AS ENUM (
  'clinic',
  'hospital',
  'lab',
  'retail_pharmacy',
  'hospital_pharmacy'
);

-- =============================================================================
-- Table: establishments
-- Stores clinic/hospital/lab/pharmacy profile data
-- =============================================================================
CREATE TABLE IF NOT EXISTS establishments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  type establishment_type NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Maharashtra',
  pincode TEXT,
  phone TEXT,
  timings TEXT,
  registration_no TEXT,           -- clinic/hospital reg no OR drug licence no
  secondary_licence_no TEXT,      -- nullable: e.g., Form 20/21 licence
  licence_holder_name TEXT,
  pharmacist_name TEXT,           -- nullable: for pharmacies
  pharmacist_reg_no TEXT,         -- nullable: for pharmacies
  pharmacist_photo_url TEXT,      -- nullable: Supabase Storage URL
  show_ptr_ptc BOOLEAN DEFAULT false,
  last_inventory_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for establishments
CREATE INDEX IF NOT EXISTS idx_establishments_slug ON establishments(slug);
CREATE INDEX IF NOT EXISTS idx_establishments_owner ON establishments(owner_id);
CREATE INDEX IF NOT EXISTS idx_establishments_type_state ON establishments(type, state);
CREATE INDEX IF NOT EXISTS idx_establishments_last_inv ON establishments(last_inventory_updated_at);

-- =============================================================================
-- Table: rate_items
-- 3-language rate list for Clinics, Hospitals & Labs
-- =============================================================================
DROP TABLE IF EXISTS rate_items CASCADE;
CREATE TABLE IF NOT EXISTS rate_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  establishment_id UUID REFERENCES establishments(id) ON DELETE CASCADE NOT NULL,
  category TEXT NOT NULL,              -- e.g., Consultation, Pathology, Radiology, Room Charges, Procedures
  name_en TEXT NOT NULL,               -- English name (required)
  name_mr TEXT,                        -- Marathi name (nullable)
  name_hi TEXT,                        -- Hindi name (nullable)
  price_inr NUMERIC(12, 2) NOT NULL,   -- Price in ₹ (required)
  notes TEXT,                          -- optional notes
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for rate_items
CREATE INDEX IF NOT EXISTS idx_rate_items_estab ON rate_items(establishment_id);
CREATE INDEX IF NOT EXISTS idx_rate_items_category ON rate_items(category);
CREATE INDEX IF NOT EXISTS idx_rate_items_active ON rate_items(is_active);
CREATE INDEX IF NOT EXISTS idx_rate_items_name_en ON rate_items(name_en);

-- =============================================================================
-- Table: medicines
-- Medicine stock list for Retail & Hospital Pharmacies
-- =============================================================================
DROP TABLE IF EXISTS medicines CASCADE;
CREATE TABLE IF NOT EXISTS medicines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  establishment_id UUID REFERENCES establishments(id) ON DELETE CASCADE NOT NULL,
  brand_name TEXT NOT NULL,            -- Required
  generic_name TEXT,                   -- nullable
  manufacturer TEXT,                   -- nullable
  pack_size TEXT,                      -- e.g., "10 Tablets", "100ml"
  in_stock BOOLEAN DEFAULT true,
  ptr_price NUMERIC(12, 2),            -- Purchase price to retailer (nullable)
  ptc_price NUMERIC(12, 2),            -- Price charged to customer / MRP (nullable)
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for medicines
CREATE INDEX IF NOT EXISTS idx_medicines_estab ON medicines(establishment_id);
CREATE INDEX IF NOT EXISTS idx_medicines_brand ON medicines(brand_name);
CREATE INDEX IF NOT EXISTS idx_medicines_stock ON medicines(in_stock);
CREATE INDEX IF NOT EXISTS idx_medicines_ptr_ptc ON medicines(ptr_price, ptc_price);

-- =============================================================================
-- Enums: user_role, subscription_plan, subscription_status
-- =============================================================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('super_admin', 'establishment_admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE subscription_plan AS ENUM ('free_trial', 'starter', 'pro', 'enterprise');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('trial', 'active', 'past_due', 'suspended', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================================
-- Table: profiles
-- Maps auth.users to platform roles (super_admin vs establishment_admin)
-- =============================================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role user_role NOT NULL DEFAULT 'establishment_admin',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- Helper function for RLS: check whether current user is a super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
$$;

-- Prevent establishment admins from self-escalating their role
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only a super_admin may change user roles.';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_profiles_protect_role ON profiles;
CREATE TRIGGER trigger_profiles_protect_role
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_self_escalation();

-- Auto-create profile row when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NULL),
    'establishment_admin'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- Table: subscriptions
-- Per-establishment subscription & billing record managed by super_admin
-- =============================================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  establishment_id UUID UNIQUE REFERENCES establishments(id) ON DELETE CASCADE NOT NULL,
  plan subscription_plan NOT NULL DEFAULT 'free_trial',
  status subscription_status NOT NULL DEFAULT 'trial',
  price_inr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  current_period_start TIMESTAMPTZ DEFAULT now(),
  current_period_end TIMESTAMPTZ DEFAULT (now() + interval '14 days'),
  notes TEXT,
  updated_by UUID REFERENCES auth.users,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_estab ON subscriptions(establishment_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan ON subscriptions(plan);

-- Auto-provision a 14-day free trial subscription when an establishment is created
CREATE OR REPLACE FUNCTION public.handle_new_establishment_subscription()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.subscriptions (
    establishment_id,
    plan,
    status,
    price_inr,
    billing_cycle,
    current_period_start,
    current_period_end
  )
  VALUES (
    NEW.id,
    'free_trial',
    'trial',
    0,
    'monthly',
    now(),
    now() + interval '14 days'
  )
  ON CONFLICT (establishment_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_create_default_subscription ON establishments;
CREATE TRIGGER trigger_create_default_subscription
  AFTER INSERT ON establishments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_establishment_subscription();

-- =============================================================================
-- Row Level Security (RLS) Policies
-- =============================================================================

-- ---- profiles ----
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile or super admin all" ON profiles;
CREATE POLICY "Users can view own profile or super admin all" ON profiles
  FOR SELECT USING (auth.uid() = id OR public.is_super_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE
  USING (auth.uid() = id OR public.is_super_admin())
  WITH CHECK (auth.uid() = id OR public.is_super_admin());

-- ---- establishments ----
ALTER TABLE establishments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view establishments" ON establishments;
CREATE POLICY "Public can view establishments" ON establishments
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage own establishment" ON establishments;
CREATE POLICY "Users can manage own establishment" ON establishments
  FOR ALL
  USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

-- ---- rate_items ----
ALTER TABLE rate_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active rate items" ON rate_items;
CREATE POLICY "Public can view active rate items" ON rate_items
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Users can manage own establishment rate items" ON rate_items;
CREATE POLICY "Users can manage own establishment rate items" ON rate_items
  FOR ALL
  USING (
    public.is_super_admin()
    OR auth.uid() IN (SELECT owner_id FROM establishments WHERE id = establishment_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR auth.uid() IN (SELECT owner_id FROM establishments WHERE id = establishment_id)
  );

-- ---- medicines ----
ALTER TABLE medicines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view medicines" ON medicines;
CREATE POLICY "Public can view medicines" ON medicines
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage own establishment medicines" ON medicines;
CREATE POLICY "Users can manage own establishment medicines" ON medicines
  FOR ALL
  USING (
    public.is_super_admin()
    OR auth.uid() IN (SELECT owner_id FROM establishments WHERE id = establishment_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR auth.uid() IN (SELECT owner_id FROM establishments WHERE id = establishment_id)
  );

-- ---- subscriptions ----
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners view own subscription or super admin all" ON subscriptions;
CREATE POLICY "Owners view own subscription or super admin all" ON subscriptions
  FOR SELECT USING (
    public.is_super_admin()
    OR auth.uid() IN (SELECT owner_id FROM establishments WHERE id = establishment_id)
  );

DROP POLICY IF EXISTS "Only super admin can manage subscriptions" ON subscriptions;
CREATE POLICY "Only super admin can manage subscriptions" ON subscriptions
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Public-safe view exposing only establishment_id & status (no billing/notes)
CREATE OR REPLACE VIEW public_establishment_status AS
SELECT establishment_id, status
FROM subscriptions;

GRANT SELECT ON public_establishment_status TO anon, authenticated;

-- =============================================================================
-- Storage bucket: pharmacist_photos
-- Stores uploaded pharmacist passport photos
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pharmacist_photos',
  'pharmacist_photos',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view pharmacist photos" ON storage.objects;
CREATE POLICY "Public can view pharmacist photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'pharmacist_photos');

DROP POLICY IF EXISTS "Owners can upload pharmacist photos" ON storage.objects;
CREATE POLICY "Owners can upload pharmacist photos" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'pharmacist_photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners can update pharmacist photos" ON storage.objects;
CREATE POLICY "Owners can update pharmacist photos" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'pharmacist_photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners can delete pharmacist photos" ON storage.objects;
CREATE POLICY "Owners can delete pharmacist photos" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'pharmacist_photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- View: public_establishments_view
-- Pre-computed view for public compliance pages (SSR-friendly)
-- =============================================================================
CREATE OR REPLACE VIEW public_establishments_view WITH (security_invoker = true) AS
SELECT
  e.id,
  e.slug,
  e.name,
  e.type,
  e.address,
  e.city,
  e.state,
  e.pincode,
  e.phone,
  e.timings,
  e.registration_no,
  e.secondary_licence_no,
  e.licence_holder_name,
  e.pharmacist_name,
  e.pharmacist_reg_no,
  e.pharmacist_photo_url,
  e.show_ptr_ptc,
  e.last_inventory_updated_at,
  e.created_at,
  e.updated_at
FROM establishments e
WHERE e.state IS NOT NULL;

-- =============================================================================
-- View: public_rate_items_view
-- Pre-computed view for public rate card display
-- =============================================================================
CREATE OR REPLACE VIEW public_rate_items_view WITH (security_invoker = true) AS
SELECT
  r.id,
  r.establishment_id,
  r.category,
  r.name_en,
  r.name_mr,
  r.name_hi,
  r.price_inr,
  r.is_active,
  e.name AS establishment_name,
  e.slug,
  e.type
FROM rate_items r
JOIN establishments e ON e.id = r.establishment_id
WHERE r.is_active = true;

-- =============================================================================
-- View: public_medicines_view
-- Pre-computed view for public medicine stock display
-- =============================================================================
CREATE OR REPLACE VIEW public_medicines_view WITH (security_invoker = true) AS
SELECT
  m.id,
  m.establishment_id,
  m.brand_name,
  m.generic_name,
  m.manufacturer,
  m.pack_size,
  m.in_stock,
  m.ptr_price,
  m.ptc_price,
  e.name AS establishment_name,
  e.slug,
  e.type,
  e.show_ptr_ptc
FROM medicines m
JOIN establishments e ON e.id = m.establishment_id
WHERE m.in_stock = true
ORDER BY m.brand_name ASC;

-- =============================================================================
-- Audit trigger: update updated_at on establishments
-- =============================================================================
CREATE OR REPLACE FUNCTION handle_updated_at_establishments()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_establishments_updated_at ON establishments;
CREATE TRIGGER trigger_update_establishments_updated_at
  BEFORE UPDATE ON establishments
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at_establishments();

-- =============================================================================
-- Audit trigger: update updated_at on rate_items
-- =============================================================================
CREATE OR REPLACE FUNCTION handle_updated_at_rate_items()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_rate_items_updated_at ON rate_items;
CREATE TRIGGER trigger_update_rate_items_updated_at
  BEFORE UPDATE ON rate_items
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at_rate_items();

-- =============================================================================
-- Audit trigger: update updated_at on medicines
-- =============================================================================
CREATE OR REPLACE FUNCTION handle_updated_at_medicines()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_medicines_updated_at ON medicines;
CREATE TRIGGER trigger_update_medicines_updated_at
  BEFORE UPDATE ON medicines
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at_medicines();

-- Audit trigger: update updated_at on subscriptions
CREATE OR REPLACE FUNCTION handle_updated_at_subscriptions()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER trigger_update_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at_subscriptions();

-- =============================================================================
-- Promote the first Super Admin (run manually after signing up):
--   UPDATE public.profiles SET role = 'super_admin' WHERE email = 'you@example.com';
-- =============================================================================

-- =============================================================================
-- End of schema
-- =============================================================================
GRANT ALL ON ALL TABLES TO authenticated;
GRANT SELECT ON public_establishments_view TO anon;
GRANT SELECT ON public_rate_items_view TO anon;
GRANT SELECT ON public_medicines_view TO anon;
GRANT SELECT ON establishments TO anon;
GRANT SELECT ON rate_items TO anon;
GRANT SELECT ON medicines TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES TO anon;