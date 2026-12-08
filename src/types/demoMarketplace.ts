import type { PublicGrowProfile, VerificationTrustLevel } from './businessProfile';

export const DEMO_PRODUCT_CATEGORIES = [
  'Grocery & Spices',
  'Apparel & Textiles',
  'Packaging & Supplies',
  'Home & Kitchenware',
  'Electrical & Lighting',
  'Personal Care & FMCG',
  'Hardware & Industrial',
] as const;

export interface DemoSupplier {
  id: string;
  owner_id: string;
  business_name: string;
  category: string;
  location: string;
  introduction: string;
  is_demo_seeded: boolean;
  is_public_published: boolean;
  verified_trust_level: VerificationTrustLevel | null;
  public_contact: {
    phone: string | null;
    email: string | null;
    website_url: string | null;
  };
  wholesale_details: {
    whatsapp_number: string | null;
    inquiry_note: string | null;
    warehouse_location: string | null;
    bulk_delivery_terms: string | null;
    lead_time: string | null;
  };
  public_profile: PublicGrowProfile;
}

export interface DemoProduct {
  id: string;
  supplier_id: string;
  owner_id: string;
  name: string;
  category: string;
  description: string;
  image_url: string | null;
  wholesale_price: number;
  unit_label: string;
  moq: number;
  is_published: boolean;
  is_demo_seeded: boolean;
  created_at: string;
  updated_at: string;
}

export type DemoConnectionStatus = 'pending' | 'accepted' | 'declined';

export interface DemoConnectionRequest {
  id: string;
  retailer_user_id: string;
  retailer_business_id: string | null;
  retailer_business_name: string;
  retailer_location: string | null;
  retailer_is_demo_seeded: boolean;
  supplier_id: string;
  supplier_name: string;
  supplier_owner_id: string;
  supplier_is_demo_seeded: boolean;
  product_id: string | null;
  product_name: string | null;
  message: string;
  status: DemoConnectionStatus;
  response_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DemoProductInput {
  name: string;
  category: string;
  description: string;
  image_url: string | null;
  wholesale_price: number;
  unit_label: string;
  moq: number;
  is_published: boolean;
}
