export type SnapshotSource = "chrome-extension" | "ig-export-zip" | "json-import" | "demo";

export interface IGUser {
  id: string;
  username: string;
  fullName: string;
  isVerified: boolean;
  avatarUrl: string;
}

export interface IGAccountInfo {
  id: string;
  username: string;
  fullName: string;
  followersCount: number;
  followingCount: number;
}

export interface SnapshotV1 {
  version: 1;
  scannedAt: string;
  source: SnapshotSource;
  account: IGAccountInfo;
  followers: IGUser[];
  following: IGUser[];
}

export interface StoredSnapshot extends SnapshotV1 {
  dbId?: number;
  accountId: string;
}

export interface WhitelistEntry {
  dbId?: number;
  accountId: string;
  targetKey: string; // user.id or username.toLowerCase()
  targetId: string;
  targetUsername: string;
  note: string;
  addedAt: string;
}

export interface SettingEntry {
  key: string;
  value: string;
}

export interface RelationshipAnalysis {
  notFollowingBack: IGUser[];
  fans: IGUser[];
  mutuals: IGUser[];
  totalFollowers: number;
  totalFollowing: number;
  ratio: number;
}

export interface UsernameChange {
  id: string;
  oldUsername: string;
  newUsername: string;
  fullName: string;
  avatarUrl: string;
  isVerified: boolean;
}

export interface SnapshotDiffResult {
  matchedBy: "id" | "username";
  oldScannedAt: string;
  newScannedAt: string;
  newUnfollowers: IGUser[];
  newFollowers: IGUser[];
  usernameChanges: UsernameChange[];
  youUnfollowed: IGUser[];
  youFollowed: IGUser[];
  followersDelta: number;
  followingDelta: number;
}
