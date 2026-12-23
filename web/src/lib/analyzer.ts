import type { IGUser, RelationshipAnalysis, SnapshotV1 } from "./types";

export function getUserKey(user: IGUser): string {
  return user.id ? `id:${user.id}` : `u:${user.username.toLowerCase()}`;
}

export function getWhitelistKey(user: IGUser): string {
  return user.id || user.username.toLowerCase();
}

export function analyzeRelationships(snapshot: SnapshotV1): RelationshipAnalysis {
  const useId =
    snapshot.followers.some((u) => Boolean(u.id)) &&
    snapshot.following.some((u) => Boolean(u.id));

  const keyOf = (u: IGUser) =>
    useId && u.id ? u.id : u.username.toLowerCase();

  const followerSet = new Set(snapshot.followers.map(keyOf));
  const followingSet = new Set(snapshot.following.map(keyOf));

  const notFollowingBack: IGUser[] = [];
  const mutuals: IGUser[] = [];

  for (const user of snapshot.following) {
    if (followerSet.has(keyOf(user))) {
      mutuals.push(user);
    } else {
      notFollowingBack.push(user);
    }
  }

  const fans: IGUser[] = [];
  for (const user of snapshot.followers) {
    if (!followingSet.has(keyOf(user))) {
      fans.push(user);
    }
  }

  const totalFollowers = snapshot.followers.length;
  const totalFollowing = snapshot.following.length;
  const ratio =
    totalFollowing > 0 ? Number((totalFollowers / totalFollowing).toFixed(2)) : totalFollowers;

  return {
    notFollowingBack,
    fans,
    mutuals,
    totalFollowers,
    totalFollowing,
    ratio,
  };
}
