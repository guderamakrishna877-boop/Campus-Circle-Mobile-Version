/**
 * Typed models mirroring the FastAPI response schemas (server/src/schemas/*).
 * These are the contract between the mobile app and the existing backend —
 * keep them in lock-step with the server.
 */

// ---------------------------------------------------------------- primitives
export type UUID = string;
export type ISOTimestamp = string;

export type ListingCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR';
export type ListingStatus = 'ACTIVE' | 'SOLD' | 'RESERVED';
export type VerificationStatus = 'VERIFIED' | 'PENDING' | 'REJECTED' | 'UNVERIFIED';

// ---------------------------------------------------------------------- auth
export interface SendOtpResponse {
  message: string;
  resend_after_seconds: number;
  expires_in_seconds: number;
}

export interface RegistrationTokenResponse {
  registration_token: string;
  token_type: 'registration';
  expires_in: number;
}

export interface RegistrationSessionOut {
  phone: string;
  id_card_uploaded: boolean;
  id_card_size_bytes: number | null;
  expires_in: number;
}

export interface IdCardUploadResponse {
  uploaded: true;
  size_bytes: number;
}

export interface RegisterResponse {
  message: string;
  verification_status: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
}

export interface PasswordResetTokenResponse {
  reset_token: string;
  token_type: 'password_reset';
  expires_in: number;
}

export interface MessageResponse {
  message: string;
}

// --------------------------------------------------------------------- users
export interface College {
  id: UUID;
  name: string;
  short_name?: string | null;
}

export interface Department {
  id: UUID;
  name: string;
}

export interface UserMe {
  id: UUID;
  full_name: string;
  username: string;
  phone: string;
  email: string | null;
  college_email_verified: boolean;
  profile_image_url: string | null;
  college: College | null;
  department: Department | null;
  year_of_study: number | null;
  bio: string | null;
  verification_status: VerificationStatus;
  is_verified: boolean;
  is_admin: boolean;
  hall_ticket_number: string | null;
  created_at: ISOTimestamp | null;
}

export interface UserProfileUpdateRequest {
  full_name?: string | null;
  email?: string | null;
  department_id?: UUID | null;
  year_of_study?: number | null;
  bio?: string | null;
}

export interface ProfileListingPreview {
  id: UUID;
  title: string;
  price: number;
  status: ListingStatus;
  primary_image_url: string | null;
  created_at: ISOTimestamp;
}

export interface ProfileSummary {
  total_listings: number;
  active_listings: number;
  sold_listings: number;
  saved_items: number;
  ratings_count: number;
  rating_average: number | null;
  latest_listings: ProfileListingPreview[];
}

export interface PublicProfile {
  id: UUID;
  full_name: string;
  profile_image_url: string | null;
  college_name: string | null;
  department_name: string | null;
  year_of_study: number | null;
  bio: string | null;
  is_verified: boolean;
  member_since: ISOTimestamp | null;
  active_listings: number;
  sold_listings: number;
  ratings_count: number;
  rating_average: number | null;
  listings: ListingCard[];
  past_listings: ListingCard[];
}

export interface NotificationPreferences {
  email_notifications: boolean;
  message_notifications: boolean;
  offer_notifications: boolean;
  social_notifications: boolean;
  marketing_notifications: boolean;
}

export interface BlockedUser {
  id: UUID;
  full_name: string;
  username: string | null;
  profile_image_url: string | null;
  is_verified: boolean;
  blocked_at: ISOTimestamp;
}

// ---------------------------------------------------------------- listings
export interface ListingSellerBrief {
  id: UUID;
  full_name: string;
  profile_image_url: string | null;
  is_verified: boolean;
}

export interface ListingSummary {
  id: UUID;
  title: string;
  price: number;
  condition: ListingCondition;
  primary_image_url: string | null;
  seller: ListingSellerBrief;
  created_at: ISOTimestamp;
  is_favorited: boolean;
  status: ListingStatus | null;
}

export interface ListingCard extends ListingSummary {
  category_id: UUID;
  category_name: string | null;
  location: string | null;
  negotiable: boolean;
}

export interface ListingPage {
  items: ListingCard[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface ListingMedia {
  id: UUID;
  url: string;
  is_primary: boolean;
  display_order: number;
}

export interface ListingSellerDetail extends ListingSellerBrief {
  college_name: string | null;
  member_since: ISOTimestamp | null;
  active_listings: number;
}

export interface ListingTrust {
  seller_rating: number | null;
  seller_reviews: number;
  seller_sales: number;
  seller_response_minutes: number | null;
  price_vs_average: number | null;
  is_verified_community: boolean;
}

export interface ListingDetail {
  id: UUID;
  title: string;
  description: string | null;
  price: number;
  negotiable: boolean;
  condition: ListingCondition;
  status: ListingStatus;
  location: string | null;
  category_id: UUID;
  category_name: string | null;
  media: ListingMedia[];
  seller: ListingSellerDetail;
  views_count: number;
  favorites_count: number;
  is_owner: boolean;
  is_favorited: boolean;
  conversation_id: UUID | null;
  trust: ListingTrust;
  created_at: ISOTimestamp;
  updated_at: ISOTimestamp;
}

export interface MyListingInsight {
  listing_id: UUID;
  views: number;
  saves: number;
  conversations: number;
  days_listed: number;
}

export interface MyListingsOverview {
  total: number;
  active: number;
  reserved: number;
  sold: number;
  active_value: number;
  total_value: number;
  total_views: number;
  total_saves: number;
  insights: MyListingInsight[];
}

export interface Category {
  id: UUID;
  name: string;
  icon?: string | null;
}

export interface CategoryWithCount extends Category {
  listing_count: number;
}

// ---------------------------------------------------------------- dashboard
export interface DashboardUser {
  id: UUID;
  full_name: string;
  profile_image_url: string | null;
  college_name: string | null;
  department_name: string | null;
  year_of_study: number | null;
  is_verified: boolean;
}

export interface ProfileCompletion {
  percentage: number;
  completed_fields: number;
  total_fields: number;
  is_complete: boolean;
}

export interface CampusStats {
  has_college: boolean;
  college_name: string | null;
  is_verified_community: boolean;
  active_listings: number;
  students: number;
  active_categories: number;
}

export interface MyStats {
  active_listings: number;
  sold_listings: number;
}

export interface TrendingMetric {
  label: string;
  value: number | null;
  available: boolean;
}

export interface Trending {
  most_saved: TrendingMetric;
  recently_added: TrendingMetric;
  selling_fast: TrendingMetric;
  best_deals: TrendingMetric;
}

export interface RecentActivityItem {
  id: UUID;
  activity_type: string;
  message: string;
  listing_id: UUID | null;
  created_at: ISOTimestamp;
}

export interface Dashboard {
  user: DashboardUser;
  profile_completion: ProfileCompletion;
  categories: CategoryWithCount[];
  featured_listings: ListingSummary[];
  saved_items: ListingSummary[];
  saved_items_total: number;
  recent_activity: RecentActivityItem[];
  campus_stats: CampusStats;
  unread_notifications: number;
  unread_messages: number;
  trending: Trending;
  my_stats: MyStats;
}

// -------------------------------------------------------------- favorites
export interface FavoriteAction {
  listing_id: UUID;
  favorited: boolean;
}

// ------------------------------------------------------------- messaging
export interface PersonBrief {
  id: UUID;
  full_name: string;
  username: string | null;
  profile_image_url: string | null;
  is_verified: boolean;
}

export interface ConversationListingBrief {
  id: UUID;
  title: string;
  price: number;
  status: ListingStatus;
  primary_image_url: string | null;
}

export interface LastMessage {
  text: string | null;
  sender_id: UUID;
  created_at: ISOTimestamp;
  is_deleted: boolean;
}

export interface Conversation {
  id: UUID;
  listing: ConversationListingBrief | null;
  other_user: PersonBrief;
  last_message: LastMessage | null;
  unread_count: number;
  updated_at: ISOTimestamp;
  is_muted: boolean;
  is_blocked_by_me: boolean;
  blocked_me: boolean;
}

export interface Message {
  id: UUID;
  conversation_id: UUID;
  sender_id: UUID;
  text: string | null;
  message_type: string;
  media_url: string | null;
  is_mine: boolean;
  created_at: ISOTimestamp;
  updated_at: ISOTimestamp | null;
  is_deleted: boolean;
  is_seen: boolean;
}

export interface UnreadCount {
  unread: number;
}

export interface SharedMediaItem {
  id: UUID;
  message_type: string;
  media_url: string;
  created_at: ISOTimestamp;
  sender_id: UUID;
}

export interface ConversationInfo {
  id: UUID;
  other_user: PersonBrief;
  college_name: string | null;
  member_since: ISOTimestamp | null;
  active_listings: number;
  listings_sold: number;
  message_count: number;
  first_message_at: ISOTimestamp | null;
  last_message_at: ISOTimestamp | null;
  my_messages: number;
  their_messages: number;
  shared_media: SharedMediaItem[];
  shared_media_total: number;
  is_muted: boolean;
  is_blocked_by_me: boolean;
  blocked_me: boolean;
}

// ------------------------------------------------------------ notifications
export interface NotificationProductBrief {
  id: UUID;
  title: string;
  price: number;
  status: ListingStatus;
  primary_image_url: string | null;
}

export interface AppNotification {
  id: UUID;
  type: string;
  message: string | null;
  is_read: boolean;
  created_at: ISOTimestamp;
  updated_at: ISOTimestamp | null;
  listing_id: UUID | null;
  conversation_id: UUID | null;
  offer_id: UUID | null;
  actor: PersonBrief | null;
  listing: NotificationProductBrief | null;
}

export interface NotificationCounts {
  new_message: number;
  listing_favorited: number;
  report_update: number;
  other: number;
}

export interface NotificationPage {
  items: AppNotification[];
  total: number;
  unread: number;
  counts: NotificationCounts;
  counts_by_type: Record<string, number>;
}

// ------------------------------------------------------------------ reports
export type ReportReason =
  | 'FRAUD'
  | 'SCAM'
  | 'FAKE_LISTING'
  | 'PROHIBITED_ITEM'
  | 'SPAM'
  | 'HARASSMENT'
  | 'INCORRECT_INFORMATION'
  | 'OTHER';

/** Safety-report categories — POST /safety/reports|incidents (exact server pattern). */
export type SafetyCategory =
  | 'SCAM'
  | 'SCAM_FAKE_LISTING'
  | 'FAKE_LISTING'
  | 'HARASSMENT'
  | 'PROHIBITED_ITEM'
  | 'BUG'
  | 'OTHER'
  | 'NO_SHOW_UNSAFE_MEETUP';

export type ReportStatus = 'PENDING' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export interface Report {
  id: UUID;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  listing_id: UUID | null;
  listing_title: string | null;
  reported_user_id: UUID | null;
  reported_user_name: string | null;
  safety_category: string | null;
  target_reference: string | null;
  has_evidence: boolean;
  created_at: ISOTimestamp;
}

export interface AdminReport extends Report {
  reporter_id: UUID;
  reporter_name: string | null;
  listing_status: string | null;
  reviewed_at: ISOTimestamp | null;
}

export interface AdminReportPage {
  items: AdminReport[];
  total: number;
}
