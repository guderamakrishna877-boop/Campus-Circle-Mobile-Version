/**
 * Typed API functions — one per backend endpoint (server/src/routes/*).
 * This is the ONLY place that knows HTTP details; screens call these through
 * React Query hooks. Request/response shapes mirror the FastAPI schemas.
 */
import { api } from './client';
import type {
  BlockedUser,
  Category,
  Conversation,
  ConversationInfo,
  Dashboard,
  FavoriteAction,
  IdCardUploadResponse,
  ListingCard,
  ListingDetail,
  ListingPage,
  ListingSummary,
  Message,
  MessageResponse,
  MyListingsOverview,
  NotificationPage,
  NotificationPreferences,
  PasswordResetTokenResponse,
  ProfileSummary,
  PublicProfile,
  RegistrationSessionOut,
  RegistrationTokenResponse,
  Report,
  AdminReport,
  AdminReportPage,
  SendOtpResponse,
  TokenResponse,
  UnreadCount,
  UserProfileUpdateRequest,
  UserMe,
  UUID,
} from '@/types/api';

type Signal = AbortSignal | undefined;
type Cfg = { signal?: Signal };

// ------------------------------------------------------------------- health
export const getHealth = (cfg?: Cfg) =>
  api.get<{ status: string; database: string }>('/health', cfg).then((r) => r.data);

// --------------------------------------------------------------------- auth
export const sendRegistrationOtp = (phone: string, cfg?: Cfg) =>
  api.post<SendOtpResponse>('/auth/send-otp', { phone }, cfg).then((r) => r.data);

export const verifyRegistrationOtp = (phone: string, otp_code: string, cfg?: Cfg) =>
  api
    .post<RegistrationTokenResponse>('/auth/verify-otp', { phone, otp_code }, cfg)
    .then((r) => r.data);

export const getRegistrationSession = (registrationToken: string, cfg?: Cfg) =>
  api
    .get<RegistrationSessionOut>('/auth/register/session', {
      ...cfg,
      headers: { Authorization: `Bearer ${registrationToken}` },
    })
    .then((r) => r.data);

export function uploadCollegeId(
  registrationToken: string,
  file: { uri: string; name: string; type: string },
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  return api
    .post<IdCardUploadResponse>('/auth/register/id-card', form, {
      headers: { Authorization: `Bearer ${registrationToken}`, 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export const removeCollegeId = (registrationToken: string) =>
  api
    .delete<void>('/auth/register/id-card', {
      headers: { Authorization: `Bearer ${registrationToken}` },
    })
    .then((r) => r.data);

export interface RegisterPayload {
  full_name: string;
  hall_ticket_number: string;
  college_id: UUID;
  password: string;
  confirm_password: string;
}

export const completeRegistration = (registrationToken: string, payload: RegisterPayload) =>
  api
    .post<{ message: string; verification_status: string }>('/auth/register', payload, {
      headers: { Authorization: `Bearer ${registrationToken}` },
    })
    .then((r) => r.data);

export const login = (phone: string, password: string, cfg?: Cfg) =>
  api.post<TokenResponse>('/auth/login', { phone, password }, cfg).then((r) => r.data);

export const logout = () => api.post<void>('/auth/logout').then((r) => r.data);

// ------------------------------------------------------------ password reset
export const sendPasswordResetOtp = (phone: string, cfg?: Cfg) =>
  api.post<MessageResponse>('/auth/password-reset/send-otp', { phone }, cfg).then((r) => r.data);

export const verifyPasswordResetOtp = (phone: string, otp_code: string, cfg?: Cfg) =>
  api
    .post<PasswordResetTokenResponse>('/auth/password-reset/verify-otp', { phone, otp_code }, cfg)
    .then((r) => r.data);

export const resetPassword = (
  resetToken: string,
  password: string,
  confirm_password: string,
) =>
  api
    .post<MessageResponse>(
      '/auth/password-reset/complete',
      { password, confirm_password },
      { headers: { Authorization: `Bearer ${resetToken}` } },
    )
    .then((r) => r.data);

// -------------------------------------------------------------------- users
export const getCurrentUser = (cfg?: Cfg) =>
  api.get<UserMe>('/users/me', cfg).then((r) => r.data);

/** PATCH /users/me — accepts profile fields incl. department_id (server schema). */
export const updateCurrentUser = (
  payload: Partial<UserMe> & Partial<UserProfileUpdateRequest>,
  cfg?: Cfg,
) => api.patch<UserMe>('/users/me', payload, cfg).then((r) => r.data);

export const getDepartments = (cfg?: Cfg) =>
  api.get<{ id: UUID; name: string }[]>('/users/me/departments', cfg).then((r) => r.data);

export const getProfileSummary = (cfg?: Cfg) =>
  api.get<ProfileSummary>('/users/me/summary', cfg).then((r) => r.data);

export function uploadProfilePhoto(
  file: { uri: string; name: string; type: string },
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  return api
    .post<UserMe>('/users/me/photo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export const removeProfilePhoto = () =>
  api.delete<UserMe>('/users/me/photo').then((r) => r.data);

export function submitCollegeId(
  front: { uri: string; name: string; type: string },
  back: { uri: string; name: string; type: string },
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  form.append('front_file', { uri: front.uri, name: front.name, type: front.type } as unknown as Blob);
  form.append('back_file', { uri: back.uri, name: back.name, type: back.type } as unknown as Blob);
  return api
    .put<UserMe>('/users/me/college-id', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export const getNotificationPreferences = (cfg?: Cfg) =>
  api.get<NotificationPreferences>('/users/me/preferences', cfg).then((r) => r.data);

export const updateNotificationPreferences = (
  payload: Partial<NotificationPreferences>,
  cfg?: Cfg,
) => api.patch<NotificationPreferences>('/users/me/preferences', payload, cfg).then((r) => r.data);

export const sendCollegeEmailOtp = (email: string, cfg?: Cfg) =>
  api
    .post<{ message: string; resend_after_seconds?: number }>(
      '/users/me/college-email/send-otp',
      { email },
      cfg,
    )
    .then((r) => r.data);

export const verifyCollegeEmailOtp = (email: string, code: string, cfg?: Cfg) =>
  api
    .post<UserMe>('/users/me/college-email/verify-otp', { email, code }, cfg)
    .then((r) => r.data);

export const listBlockedUsers = (cfg?: Cfg) =>
  api.get<BlockedUser[]>('/users/me/blocks', cfg).then((r) => r.data);

export const blockUser = (userId: UUID, cfg?: Cfg) =>
  api.post<{ user_id: UUID; blocked: boolean }>(`/users/${userId}/block`, {}, cfg).then((r) => r.data);

export const unblockUser = (userId: UUID, cfg?: Cfg) =>
  api.delete<{ user_id: UUID; blocked: boolean }>(`/users/${userId}/block`, cfg).then((r) => r.data);

export const getPublicProfile = (userId: UUID, cfg?: Cfg) =>
  api.get<PublicProfile>(`/users/${userId}`, cfg).then((r) => r.data);

/** Account export (JSON download) — returned as parsed data for sharing. */
export const exportAccountData = (cfg?: Cfg) =>
  api.get<Record<string, unknown>>('/users/me/export', cfg).then((r) => r.data);

// ------------------------------------------------------------ colleges etc.
export const getColleges = (cfg?: Cfg) =>
  api.get<{ id: UUID; name: string; short_name?: string | null }[]>('/colleges', cfg).then((r) => r.data);

export const getCategories = (cfg?: Cfg) =>
  api.get<Category[]>('/categories', cfg).then((r) => r.data);

// ---------------------------------------------------------------- dashboard
export const getDashboard = (cfg?: Cfg) =>
  api.get<Dashboard>('/dashboard', cfg).then((r) => r.data);

// ----------------------------------------------------------------- listings
export interface BrowseParams {
  q?: string;
  category_id?: UUID;
  condition?: string;
  min_price?: number;
  max_price?: number;
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc';
  page?: number;
  page_size?: number;
}

export const browseListings = (params: BrowseParams = {}, cfg?: Cfg) =>
  api.get<ListingPage>('/listings', { ...cfg, params }).then((r) => r.data);

export const getMyListings = (status?: string, cfg?: Cfg) =>
  api
    .get<ListingCard[]>('/listings/mine', { ...cfg, params: status ? { status } : {} })
    .then((r) => r.data);

export const getMyListingsOverview = (cfg?: Cfg) =>
  api.get<MyListingsOverview>('/listings/mine/overview', cfg).then((r) => r.data);

export const getListing = (id: UUID, cfg?: Cfg) =>
  api.get<ListingDetail>(`/listings/${id}`, cfg).then((r) => r.data);

export const getRelatedListings = (id: UUID, cfg?: Cfg) =>
  api.get<ListingCard[]>(`/listings/${id}/related`, cfg).then((r) => r.data);

export interface ListingFormValues {
  title: string;
  price: string | number;
  category_id: UUID;
  condition: string;
  description?: string | null;
  negotiable?: boolean;
  location?: string | null;
}

export function createListing(
  values: ListingFormValues,
  files: { uri: string; name: string; type: string }[] = [],
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  Object.entries(values).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      form.append(k, typeof v === 'boolean' ? String(v) : String(v));
    }
  });
  files.forEach((f) => form.append('images', { uri: f.uri, name: f.name, type: f.type } as unknown as Blob));
  return api
    .post<ListingDetail>('/listings', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export interface ListingPatch {
  title?: string;
  description?: string | null;
  price?: number;
  category_id?: UUID;
  condition?: string;
  negotiable?: boolean;
  location?: string | null;
  status?: 'ACTIVE' | 'SOLD' | 'RESERVED';
}

export const updateListing = (id: UUID, patch: ListingPatch, cfg?: Cfg) =>
  api.patch<ListingDetail>(`/listings/${id}`, patch, cfg).then((r) => r.data);

export const deleteListing = (id: UUID, cfg?: Cfg) =>
  api.delete<void>(`/listings/${id}`, cfg).then((r) => r.data);

export function addListingImages(
  id: UUID,
  files: { uri: string; name: string; type: string }[],
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  files.forEach((f) => form.append('images', { uri: f.uri, name: f.name, type: f.type } as unknown as Blob));
  return api
    .post<ListingDetail>(`/listings/${id}/images`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export const removeListingImage = (id: UUID, mediaId: UUID, cfg?: Cfg) =>
  api.delete<ListingDetail>(`/listings/${id}/images/${mediaId}`, cfg).then((r) => r.data);

export const setPrimaryImage = (id: UUID, mediaId: UUID, cfg?: Cfg) =>
  api.put<ListingDetail>(`/listings/${id}/images/${mediaId}/primary`, {}, cfg).then((r) => r.data);

// ---------------------------------------------------------------- favorites
export const listFavorites = (cfg?: Cfg) =>
  api.get<ListingSummary[]>('/favorites', cfg).then((r) => r.data);

export const addFavorite = (listingId: UUID, cfg?: Cfg) =>
  api.post<FavoriteAction>(`/favorites/${listingId}`, {}, cfg).then((r) => r.data);

export const removeFavorite = (listingId: UUID, cfg?: Cfg) =>
  api.delete<FavoriteAction>(`/favorites/${listingId}`, cfg).then((r) => r.data);

// --------------------------------------------------------------- messaging
export const listConversations = (cfg?: Cfg) =>
  api.get<Conversation[]>('/conversations', cfg).then((r) => r.data);

export const getConversation = (id: UUID, cfg?: Cfg) =>
  api.get<Conversation>(`/conversations/${id}`, cfg).then((r) => r.data);

export const getConversationInfo = (id: UUID, cfg?: Cfg) =>
  api.get<ConversationInfo>(`/conversations/${id}/info`, cfg).then((r) => r.data);

export const startConversation = (
  payload: { listing_id?: UUID; user_id?: UUID },
  cfg?: Cfg,
) => api.post<Conversation>('/conversations', payload, cfg).then((r) => r.data);

export const listMessages = (id: UUID, after?: string, cfg?: Cfg) =>
  api
    .get<Message[]>(`/conversations/${id}/messages`, {
      ...cfg,
      params: after ? { after } : undefined,
    })
    .then((r) => r.data);

export const sendMessage = (id: UUID, text: string, cfg?: Cfg) =>
  api.post<Message>(`/conversations/${id}/messages`, { text }, cfg).then((r) => r.data);

export function sendMessageAttachment(
  id: UUID,
  file: { uri: string; name: string; type: string },
  kind: 'image' | 'audio',
  cfg?: { onUploadProgress?: (pct: number) => void; signal?: Signal },
) {
  const form = new FormData();
  form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  return api
    .post<Message>(`/conversations/${id}/messages/attachments`, form, {
      params: { kind },
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
      signal: cfg?.signal,
      onUploadProgress: (e) => {
        if (e.total && cfg?.onUploadProgress) {
          cfg.onUploadProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      },
    })
    .then((r) => r.data);
}

export const markConversationRead = (id: UUID, cfg?: Cfg) =>
  api.post<UnreadCount>(`/conversations/${id}/read`, {}, cfg).then((r) => r.data);

export const getUnreadMessageCount = (cfg?: Cfg) =>
  api.get<UnreadCount>('/conversations/unread-count', cfg).then((r) => r.data);

export const deleteMessage = (convId: UUID, msgId: UUID, scope: 'me' | 'everyone' = 'me', cfg?: Cfg) =>
  api
    .delete<Message | null>(`/conversations/${convId}/messages/${msgId}`, { ...cfg, params: { scope } })
    .then((r) => r.data ?? null);

export const deleteConversation = (id: UUID, cfg?: Cfg) =>
  api.delete<void>(`/conversations/${id}`, cfg).then(() => true);

export const muteConversation = (id: UUID, cfg?: Cfg) =>
  api.post<Conversation>(`/conversations/${id}/mute`, {}, cfg).then((r) => r.data);

export const unmuteConversation = (id: UUID, cfg?: Cfg) =>
  api.delete<Conversation>(`/conversations/${id}/mute`, cfg).then((r) => r.data);

// ----------------------------------------------------------- notifications
export interface NotificationParams {
  unread_only?: boolean;
  type?: string[];
  limit?: number;
  offset?: number;
}

export const listNotifications = (params: NotificationParams = {}, cfg?: Cfg) =>
  api
    .get<NotificationPage>('/notifications', {
      ...cfg,
      params,
      // `type` is repeated in the query string (?type=a&type=b), like the web.
      paramsSerializer: { indexes: null },
    })
    .then((r) => r.data);

export const getUnreadNotificationCount = (cfg?: Cfg) =>
  api.get<UnreadCount>('/notifications/unread-count', cfg).then((r) => r.data);

export const markNotificationRead = (id: UUID, cfg?: Cfg) =>
  api.post<UnreadCount>(`/notifications/${id}/read`, {}, cfg).then((r) => r.data);

export const markAllNotificationsRead = (cfg?: Cfg) =>
  api.post<UnreadCount>('/notifications/read-all', {}, cfg).then((r) => r.data);

export const deleteNotification = (id: UUID, cfg?: Cfg) =>
  api.delete<void>(`/notifications/${id}`, cfg).then((r) => r.data);

export const deleteAllNotifications = (cfg?: Cfg) =>
  api.delete<void>('/notifications', cfg).then((r) => r.data);

// ------------------------------------------------------------------ reports
export interface ReportCreatePayload {
  listing_id?: UUID;
  reported_user_id?: UUID;
  reason: string;
  description?: string | null;
}

export const createReport = (payload: ReportCreatePayload, cfg?: Cfg) =>
  api.post<Report>('/reports', payload, cfg).then((r) => r.data);

export interface SafetyReportPayload {
  category:
    | 'SCAM'
    | 'SCAM_FAKE_LISTING'
    | 'FAKE_LISTING'
    | 'HARASSMENT'
    | 'PROHIBITED_ITEM'
    | 'BUG'
    | 'OTHER'
    | 'NO_SHOW_UNSAFE_MEETUP';
  description?: string | null;
  target_reference?: string | null;
}

export const createSafetyReport = (payload: SafetyReportPayload, cfg?: Cfg) =>
  api.post<Report>('/safety/reports', payload, cfg).then((r) => r.data);

export function createSafetyIncident(
  payload: SafetyReportPayload,
  evidence?: { uri: string; name: string; type: string } | null,
  cfg?: { signal?: Signal },
) {
  const form = new FormData();
  form.append('category', payload.category);
  if (payload.description) form.append('description', payload.description);
  if (payload.target_reference) form.append('target_reference', payload.target_reference);
  if (evidence) {
    form.append('evidence', { uri: evidence.uri, name: evidence.name, type: evidence.type } as unknown as Blob);
  }
  return api
    .post<Report>('/safety/incidents', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
      signal: cfg?.signal,
    })
    .then((r) => r.data);
}

export const listMyReports = (cfg?: Cfg) => api.get<Report[]>('/reports/mine', cfg).then((r) => r.data);

export const adminListReports = (
  params: { status?: string; limit?: number; offset?: number } = {},
  cfg?: Cfg,
) => api.get<AdminReportPage>('/admin/reports', { ...cfg, params }).then((r) => r.data);

export const adminUpdateReport = (
  id: UUID,
  payload: { status: string; remove_listing?: boolean },
  cfg?: Cfg,
) => api.patch<AdminReport>(`/admin/reports/${id}`, payload, cfg).then((r) => r.data);
