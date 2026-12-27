export type CommunityType = "college" | "department" | "year" | "club";

export interface AuthorDTO {
  _id: string;
  name: string;
  department?: string;
  batchYear?: string;
  role?: "student" | "faculty" | "admin";
  image?: string;
  emailVerified?: boolean;
  isOnline?: boolean;
}

export interface CommunityDTO {
  _id: string;
  slug: string;
  name: string;
  description: string;
  type: CommunityType;
  icon: string;
  flairs: string[];
  memberCount: number;
  isPrivate: boolean;
  isChatLocked?: boolean;
  isPostLocked?: boolean;
  slowModeSeconds?: number;
  joined: boolean;
}

export interface PostDTO {
  _id: string;
  title: string;
  content: string;
  flair: string;
  mediaUrl?: string | null;
  score: number;
  commentsCount: number;
  isPinned?: boolean;
  isLocked?: boolean;
  createdAt: string;
  userVote: 1 | -1 | 0;
  author: AuthorDTO;
  community: {
    _id: string;
    slug: string;
    name: string;
    icon: string;
    type: CommunityType;
  };
}

export interface CommentDTO {
  _id: string;
  postId: string;
  parentId: string | null;
  content: string;
  score: number;
  createdAt: string;
  userVote: 1 | -1 | 0;
  author: AuthorDTO;
}

export interface ChatReactionDTO {
  key: string;
  count: number;
  reacted: boolean;
}

export interface CustomEmojiDTO {
  _id: string;
  name: string;
  imageUrl: string;
}

export interface DmConversationDTO {
  partner: AuthorDTO;
  lastMessage: string;
  lastMessageFromMe?: boolean;
  lastMessageAt: string;
  unreadCount: number;
}

export interface DirectMessageDTO {
  _id: string;
  content: string;
  isDeleted?: boolean;
  deletedBy?: string;
  isRead?: boolean;
  reactions?: ChatReactionDTO[];
  replyTo?: ChatReplyPreviewDTO | null;
  createdAt: string;
  author: AuthorDTO;
  recipientId: string;
}

export interface ChatReplyPreviewDTO {
  _id: string;
  content: string;
  isDeleted?: boolean;
  author?: {
    name?: string;
  };
}

export interface ChatMessageDTO {
  _id: string;
  content: string;
  isDeleted?: boolean;
  deletedBy?: string;
  reactions?: ChatReactionDTO[];
  replyTo?: ChatReplyPreviewDTO | null;
  createdAt: string;
  author: AuthorDTO;
}

export interface SessionUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  department?: string;
  batchYear?: string;
  role?: string;
  isSuperAdmin?: boolean;
  isPrimarySuperAdmin?: boolean;
  emailVerified?: boolean;
  themePreference?: "system" | "light" | "dark";
}

export type NotificationType =
  | "post_comment"
  | "comment_reply"
  | "chat_reply"
  | "name_review";

export interface NotificationDTO {
  _id: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}
