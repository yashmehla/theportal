import type { CommunityType } from "@/types/portal";

export type AnnouncementType = "info" | "success" | "warning" | "urgent";

export type AdminTabId =
  | "overview"
  | "analytics"
  | "reports"
  | "nameRequests"
  | "content"
  | "automod"
  | "users"
  | "spaces"
  | "emojis"
  | "settings"
  | "audit"
  | "health";

export interface AdminStats {
  usersCount: number;
  verifiedUsersCount: number;
  onlineUsersCount: number;
  bannedUsersCount: number;
  timedOutUsersCount: number;
  communitiesCount: number;
  postsCount: number;
  commentsCount: number;
  chatMessagesCount: number;
  dmsCount: number;
  emojisCount: number;
  openReportsCount: number;
  pendingNameRequestsCount: number;
  newUsers24h: number;
  newPosts24h: number;
  newChats24h: number;
  defaultWordListCount: number;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  users: number;
  posts: number;
  comments: number;
  chats: number;
}

export interface ChannelModRow {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export interface AdminCommunityRow {
  _id: string;
  slug: string;
  name: string;
  description: string;
  type: CommunityType;
  icon: string;
  flairs: string[];
  memberCount: number;
  isChatLocked: boolean;
  isPostLocked: boolean;
  slowModeSeconds: number;
  postsCount: number;
  chatsCount: number;
  channelMods: ChannelModRow[];
}

export interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  department: string;
  batchYear: string;
  role: "student" | "faculty" | "mod" | "admin";
  isSuperAdmin: boolean;
  isPrimarySuperAdmin?: boolean;
  emailVerified: boolean;
  isBanned: boolean;
  timeoutUntil: string | null;
  moderationStrikes: number;
  isOnline: boolean;
  lastActiveAt: string | null;
  createdAt: string;
}

export interface UserDossierData {
  user: AdminUserRow & { bio: string };
  activity: {
    postsCount: number;
    commentsCount: number;
    chatsCount: number;
    reportsAgainstCount: number;
  };
  recentPosts: {
    _id: string;
    title: string;
    flair: string;
    score: number;
    createdAt: string;
    communitySlug: string;
    communityName: string;
  }[];
  recentChats: {
    _id: string;
    content: string;
    createdAt: string;
    communitySlug: string;
    communityName: string;
  }[];
  memberships: {
    slug: string;
    name: string;
    type: string;
    role: string;
  }[];
  nameHistory: {
    _id: string;
    currentName: string;
    requestedName: string;
    status: "pending" | "approved" | "rejected";
    reviewNote: string;
    createdAt: string;
  }[];
}

export interface ChatReportRow {
  _id: string;
  messageId: string;
  communitySlug: string;
  reporterEmail: string;
  reportedUserId?: string;
  reportedUserName: string;
  messageContent: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  resolvedBy?: string;
  createdAt: string;
}

export interface NameChangeRequestRow {
  _id: string;
  user: {
    _id: string;
    name: string;
    email: string;
    department: string;
    batchYear: string;
    emailVerified: boolean;
  };
  currentName: string;
  requestedName: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewedByEmail: string;
  reviewNote: string;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface AuditLogRow {
  _id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetLabel: string;
  details?: string;
  createdAt: string;
}

export interface SiteConfigState {
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: AnnouncementType;
  announcementLink: string;
  readOnlyMode: boolean;
  readOnlyMessage: string;
  registrationLocked: boolean;
  chatSlowModeSeconds: number;
  updatedBy: string;
  updatedAt: string | null;
}

export interface SystemHealthData {
  dbStatus: string;
  dbLatencyMs: number;
  pusherConfigured: boolean;
  resendConfigured: boolean;
  googleConfigured: boolean;
  allowedDomain: string | null;
  nodeEnv: string;
  serverTime: string;
}

export interface OverviewResponse {
  stats: AdminStats;
  dailySeries: DailySeriesPoint[];
  departments: { name: string; count: number }[];
  batches: { year: string; count: number }[];
  topSpaces: AdminCommunityRow[];
  communities: AdminCommunityRow[];
  recentAudit: AuditLogRow[];
  siteConfig: SiteConfigState;
  health: SystemHealthData;
}

export interface CustomEmojiRow {
  _id: string;
  name: string;
  imageUrl: string;
}

export interface ToastItem {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}
