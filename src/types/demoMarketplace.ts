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

export const PRODUCT_AVAILABILITY_STATUSES = [
  'Ready to Ship',
  'Made to Order',
  'Pre-order',
  'Currently Unavailable',
] as const;

export type ProductAvailabilityStatus =
  (typeof PRODUCT_AVAILABILITY_STATUSES)[number];

export const PRODUCT_AUDIENCE_VISIBILITIES = [
  'public',
  'business',
  'retailers',
  'customers',
  'private',
] as const;

export type ProductAudienceVisibility =
  (typeof PRODUCT_AUDIENCE_VISIBILITIES)[number];

export const PRODUCT_AUDIENCE_LABELS: Readonly<
  Record<ProductAudienceVisibility, string>
> = {
  public: 'Public (Everyone)',
  business: 'Business Network',
  retailers: 'Retailers Only',
  customers: 'Customers Only',
  private: 'Private (Owner Only)',
};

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
  business_name?: string;
  name: string;
  category: string;
  subcategory?: string | null;
  product_type?: string | null;
  description: string;
  image_url: string | null;
  image_storage_path?: string | null;
  image_bucket?: 'product-images' | 'private-product-images' | null;
  selling_price?: number;
  wholesale_price: number;
  trade_wholesale_price?: number | null;
  unit_label: string;
  moq: number;
  bulk_pricing?: string | null;
  stock_quantity?: number | null;
  availability_status?: ProductAvailabilityStatus;
  audience_visibility?: ProductAudienceVisibility;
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
  subcategory?: string | null;
  product_type?: string | null;
  description: string;
  image_url: string | null;
  image_file?: File | null;
  selling_price: number;
  wholesale_price: number | null;
  unit_label?: string;
  moq: number;
  bulk_pricing?: string | null;
  stock_quantity?: number | null;
  availability_status: ProductAvailabilityStatus;
  audience_visibility: ProductAudienceVisibility;
  is_published?: boolean;
}

