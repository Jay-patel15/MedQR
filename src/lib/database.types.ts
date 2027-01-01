export type EstablishmentType =
  | "clinic"
  | "hospital"
  | "lab"
  | "retail_pharmacy"
  | "hospital_pharmacy";

export type UserRole = "super_admin" | "establishment_admin";

export type SubscriptionPlan = "free_trial" | "starter" | "pro" | "enterprise";

export type SubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled";

export type BillingCycle = "monthly" | "yearly";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          establishment_id: string;
          plan: SubscriptionPlan;
          status: SubscriptionStatus;
          price_inr: number;
          billing_cycle: BillingCycle;
          current_period_start: string | null;
          current_period_end: string | null;
          notes: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          establishment_id: string;
          plan?: SubscriptionPlan;
          status?: SubscriptionStatus;
          price_inr?: number;
          billing_cycle?: BillingCycle;
          current_period_start?: string | null;
          current_period_end?: string | null;
          notes?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          establishment_id?: string;
          plan?: SubscriptionPlan;
          status?: SubscriptionStatus;
          price_inr?: number;
          billing_cycle?: BillingCycle;
          current_period_start?: string | null;
          current_period_end?: string | null;
          notes?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      establishments: {
        Row: {
          id: string;
          owner_id: string;
          slug: string;
          name: string;
          type: EstablishmentType;
          address: string | null;
          city: string | null;
          state: string;
          pincode: string | null;
          phone: string | null;
          timings: string | null;
          registration_no: string | null;
          secondary_licence_no: string | null;
          licence_holder_name: string | null;
          pharmacist_name: string | null;
          pharmacist_reg_no: string | null;
          pharmacist_photo_url: string | null;
          show_ptr_ptc: boolean;
          last_inventory_updated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          slug: string;
          name: string;
          type: EstablishmentType;
          address?: string | null;
          city?: string | null;
          state?: string;
          pincode?: string | null;
          phone?: string | null;
          timings?: string | null;
          registration_no?: string | null;
          secondary_licence_no?: string | null;
          licence_holder_name?: string | null;
          pharmacist_name?: string | null;
          pharmacist_reg_no?: string | null;
          pharmacist_photo_url?: string | null;
          show_ptr_ptc?: boolean;
          last_inventory_updated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          slug?: string;
          name?: string;
          type?: EstablishmentType;
          address?: string | null;
          city?: string | null;
          state?: string;
          pincode?: string | null;
          phone?: string | null;
          timings?: string | null;
          registration_no?: string | null;
          secondary_licence_no?: string | null;
          licence_holder_name?: string | null;
          pharmacist_name?: string | null;
          pharmacist_reg_no?: string | null;
          pharmacist_photo_url?: string | null;
          show_ptr_ptc?: boolean;
          last_inventory_updated_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      rate_items: {
        Row: {
          id: string;
          establishment_id: string;
          category: string;
          name_en: string;
          name_mr: string | null;
          name_hi: string | null;
          price_inr: number;
          notes: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          establishment_id: string;
          category: string;
          name_en: string;
          name_mr?: string | null;
          name_hi?: string | null;
          price_inr: number;
          notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          establishment_id?: string;
          category?: string;
          name_en?: string;
          name_mr?: string | null;
          name_hi?: string | null;
          price_inr?: number;
          notes?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      medicines: {
        Row: {
          id: string;
          establishment_id: string;
          brand_name: string;
          generic_name: string | null;
          manufacturer: string | null;
          pack_size: string | null;
          in_stock: boolean;
          ptr_price: number | null;
          ptc_price: number | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          establishment_id: string;
          brand_name: string;
          generic_name?: string | null;
          manufacturer?: string | null;
          pack_size?: string | null;
          in_stock?: boolean;
          ptr_price?: number | null;
          ptc_price?: number | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          establishment_id?: string;
          brand_name?: string;
          generic_name?: string | null;
          manufacturer?: string | null;
          pack_size?: string | null;
          in_stock?: boolean;
          ptr_price?: number | null;
          ptc_price?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_establishment_status: {
        Row: {
          establishment_id: string;
          status: SubscriptionStatus;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_super_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      establishment_type: EstablishmentType;
      user_role: UserRole;
      subscription_plan: SubscriptionPlan;
      subscription_status: SubscriptionStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Subscription = Database["public"]["Tables"]["subscriptions"]["Row"];
export type Establishment = Database["public"]["Tables"]["establishments"]["Row"];
export type RateItem = Database["public"]["Tables"]["rate_items"]["Row"];
export type Medicine = Database["public"]["Tables"]["medicines"]["Row"];
