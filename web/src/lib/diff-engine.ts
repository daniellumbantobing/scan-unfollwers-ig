import type { IGUser, SnapshotDiffResult, SnapshotV1, UsernameChange } from "./types";

function hasIds(users: IGUser[]): boolean {
  return users.length > 0 && users.every((u) => Boolean(u.id));
}

export function diffSnapshots(
  oldSnap: SnapshotV1,
  newSnap: SnapshotV1
): SnapshotDiffResult {
  const canMatchById =
    (oldSnap.followers.length === 0 || hasIds(oldSnap.followers)) &&
    (newSnap.followers.length === 0 || hasIds(newSnap.followers)) &&
    (oldSnap.following.length === 0 || hasIds(oldSnap.following)) &&
    (newSnap.following.length === 0 || hasIds(newSnap.following)) &&
    (oldSnap.followers.length + newSnap.followers.length + oldSnap.following.length + newSnap.following.length > 0);

  const matchedBy: "id" | "username" = canMatchById ? "id" : "username";
  const keyOf = (u: IGUser) =>
    matchedBy === "id" ? u.id : u.username.toLowerCase();

  const oldFollowersMap = new Map(oldSnap.followers.map((u) => [keyOf(u), u]));
  const newFollowersMap = new Map(newSnap.followers.map((u) => [keyOf(u), u]));

  const oldFollowingMap = new Map(oldSnap.following.map((u) => [keyOf(u), u]));
  const newFollowingMap = new Map(newSnap.following.map((u) => [keyOf(u), u]));

  const newUnfollowers: IGUser[] = [];
  const usernameChangesMap = new Map<string, UsernameChange>();

  for (const [key, oldUser] of oldFollowersMap.entries()) {
    const updated = newFollowersMap.get(key);
    if (!updated) {
      newUnfollowers.push(oldUser);
    } else if (
      matchedBy === "id" &&
      oldUser.username.toLowerCase() !== updated.username.toLowerCase()
    ) {
      usernameChangesMap.set(key, {
        id: updated.id,
        oldUsername: oldUser.username,
        newUsername: updated.username,
        fullName: updated.fullName || oldUser.fullName,
        avatarUrl: updated.avatarUrl || oldUser.avatarUrl,
        isVerified: updated.isVerified,
      });
    }
  }

  const newFollowers: IGUser[] = [];
  for (const [key, newUser] of newFollowersMap.entries()) {
    if (!oldFollowersMap.has(key)) {
      newFollowers.push(newUser);
    }
  }

  const youUnfollowed: IGUser[] = [];
  for (const [key, oldUser] of oldFollowingMap.entries()) {
    const updated = newFollowingMap.get(key);
    if (!updated) {
      youUnfollowed.push(oldUser);
    } else if (
      matchedBy === "id" &&
      oldUser.username.toLowerCase() !== updated.username.toLowerCase() &&
      !usernameChangesMap.has(key)
    ) {
      usernameChangesMap.set(key, {
        id: updated.id,
        oldUsername: oldUser.username,
        newUsername: updated.username,
        fullName: updated.fullName || oldUser.fullName,
        avatarUrl: updated.avatarUrl || oldUser.avatarUrl,
        isVerified: updated.isVerified,
      });
    }
  }

  const youFollowed: IGUser[] = [];
  for (const [key, newUser] of newFollowingMap.entries()) {
    if (!oldFollowingMap.has(key)) {
      youFollowed.push(newUser);
    }
  }

  return {
    matchedBy,
    oldScannedAt: oldSnap.scannedAt,
    newScannedAt: newSnap.scannedAt,
    newUnfollowers,
    newFollowers,
    usernameChanges: Array.from(usernameChangesMap.values()),
    youUnfollowed,
    youFollowed,
    followersDelta: newSnap.followers.length - oldSnap.followers.length,
    followingDelta: newSnap.following.length - oldSnap.following.length,
  };
}
