export type InstagramUser = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  isPrivate: boolean;
};

export type Reel = {
  id: string;
  shortcode: string;
  thumbnailUrl: string;
  displayUrl: string;
  playCount: number;
  likeCount: number | null;
  commentCount: number;
  caption: string;
  takenAt: number | null;
  durationSec: number | null;
};

export type ReelsResponse = {
  user: InstagramUser;
  reels: Reel[];
  fetchedAt: string;
};

export type ReelStatsResponse = {
  reel: Reel;
  playCount: number;
  likeCount: number | null;
  commentCount: number;
  fetchedAt: string;
};
