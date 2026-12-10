import type { GrowviaRole } from './growvia';

export type PublicRoute =
  | 'landing'
  | 'about'
  | 'how_it_works'
  | 'features'
  | 'contact'
  | 'login'
  | 'signup'
  | 'forgot_password';

export type AppSection =
  | 'dashboard'
  | 'my-website'
  | 'workspace'
  | 'discover'
  | 'create'
  | 'products'
  | 'connections'
  | 'growth'
  | 'messages'
  | 'notifications'
  | 'account'
  | 'profile'
  | 'cart'
  | 'orders';

export type FeedPostType =
  | 'update'
  | 'promotion'
  | 'offer'
  | 'collaboration';

export interface BusinessReview {
  id: string;
  author_name: string;
  author_role: GrowviaRole;
  rating: number;
  text: string;
  image_url?: string | null;
  created_at: string;
  is_demo_seeded: boolean;
}

export interface FeedPost {
  id: string;
  author_id: string;
  author_name: string;
  author_role: GrowviaRole;
  business_id: string | null;
  business_name: string;
  location: string;
  post_type: FeedPostType;
  title: string;
  body: string;
  offer_badge: string | null;
  linked_product_name: string | null;
  image_url: string | null;
  partners_count: number;
  reviews: BusinessReview[];
  created_at: string;
  is_demo_seeded: boolean;
}

export interface CollaborationOpportunity {
  id: string;
  owner_id: string;
  brand_name: string;
  brand_role: GrowviaRole;
  location: string;
  category: string;
  title: string;
  deliverables: string;
  compensation: string;
  preferred_creator_niche: string;
  status: 'open' | 'paused';
  is_demo_seeded: boolean;
}

export interface CollaborationRequest {
  id: string;
  opportunity_id: string;
  opportunity_title: string;
  brand_name: string;
  creator_user_id: string;
  creator_name: string;
  pitch_message: string;
  proposed_deliverables: string;
  status: 'pending' | 'accepted' | 'declined';
  response_note: string | null;
  created_at: string;
  is_demo_seeded: boolean;
}

export interface ThreadMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: GrowviaRole;
  body: string;
  sent_at: string;
  is_own: boolean;
}

export interface ConversationThread {
  id: string;
  owner_user_id: string;
  counterparty_id: string;
  counterparty_name: string;
  counterparty_role: GrowviaRole;
  counterparty_location: string;
  subject: string;
  unread_count: number;
  updated_at: string;
  is_demo_seeded: boolean;
  messages: ThreadMessage[];
}

export type NotificationCategory =
  | 'connection'
  | 'message'
  | 'growth'
  | 'verification'
  | 'collaboration';

export interface NotificationItem {
  id: string;
  user_id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  target_section: AppSection;
  read: boolean;
  created_at: string;
  is_demo_seeded: boolean;
}

export interface NotificationPreferences {
  connection_updates: boolean;
  new_messages: boolean;
  growth_reviews: boolean;
  collaboration_invites: boolean;
  weekly_digest_email: boolean;
}

export interface PersonalProfileExtras {
  headline: string;
  city: string;
  phone: string;
  bio: string;
}

export interface CreatorPortfolioData {
  handle: string;
  niche: string;
  location: string;
  bio: string;
  rate_summary: string;
  formats: string[];
  audience_reach: string;
  portfolio_highlights: {
    id: string;
    title: string;
    brand: string;
    outcome: string;
  }[];
}

export interface CustomerPreferencesData {
  preferred_city: string;
  interests: string[];
  saved_supplier_ids: string[];
  category_prompt_skipped?: boolean;
  category_selection_saved?: boolean;
}

export type DiscoverCatalogLens =
  | 'wholesale'
  | 'businesses'
  | 'storefronts'
  | 'manufacturers'
  | 'collaborations';

export interface DiscoverFilterState {
  catalogLens: DiscoverCatalogLens;
  businessRoleFilter:
    | 'all'
    | 'wholesaler'
    | 'seller'
    | 'manufacturer'
    | 'retailer';
  searchQuery: string;
  categoryFilter: string;
  locationFilter: string;
  localFirstOnly: boolean;
  sourceFilter: 'all' | 'demo' | 'registered';
}

export interface SupportTicketRecord {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: 'submitted';
  created_at: string;
}

export interface RoleCatalogProduct {
  id: string;
  business_id: string;
  business_name?: string;
  owner_id: string;
  role: 'retailer' | 'seller' | 'manufacturer' | 'wholesaler';
  name: string;
  category: string;
  subcategory?: string;
  product_type?: string;
  description: string;
  image_url: string | null;
  image_storage_path?: string | null;
  image_bucket?: 'product-images' | 'private-product-images' | null;
  price: number;
  selling_price?: number;
  wholesale_price?: number | null;
  unit_label: string;
  moq: number;
  bulk_pricing?: string | null;
  stock_quantity?: number | null;
  availability_status?:
    | 'Ready to Ship'
    | 'Made to Order'
    | 'Pre-order'
    | 'Currently Unavailable';
  audience_visibility?:
    | 'public'
    | 'business'
    | 'retailers'
    | 'customers'
    | 'private';
  lead_time: string;
  specifications: string;
  is_published: boolean;
  is_promoted: boolean;
  is_demo_seeded: boolean;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  imageUrl: string | null;
  businessName: string;
  quantity: number;
  unitLabel: string;
}

export interface OrderRecord {
  id: string;
  items: CartItem[];
  totalAmount: number;
  status: 'placed' | 'processing' | 'shipped' | 'delivered';
  createdAt: string;
}