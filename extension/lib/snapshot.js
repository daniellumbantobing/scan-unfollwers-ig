(() => {
  function dedupeUsers(users) {
    const map = new Map();
    for (const user of users) {
      const key = user.id || user.username.toLowerCase();
      if (!key) continue;
      map.set(key, user);
    }
    return Array.from(map.values());
  }

  function buildSnapshot({ account, followers, following }) {
    const uniqueFollowers = dedupeUsers(followers);
    const uniqueFollowing = dedupeUsers(following);
    return {
      version: 1,
      scannedAt: new Date().toISOString(),
      source: "chrome-extension",
      account: {
        id: String(account.id || ""),
        username: String(account.username || ""),
        fullName: String(account.fullName || ""),
        followersCount: uniqueFollowers.length,
        followingCount: uniqueFollowing.length,
      },
      followers: uniqueFollowers,
      following: uniqueFollowing,
    };
  }

  function computeQuickSummary(snapshot) {
    const followerKeys = new Set(
      snapshot.followers.map((u) => u.id || u.username.toLowerCase())
    );
    const followingKeys = new Set(
      snapshot.following.map((u) => u.id || u.username.toLowerCase())
    );

    let notFollowingBack = 0;
    let mutuals = 0;
    for (const u of snapshot.following) {
      const key = u.id || u.username.toLowerCase();
      if (followerKeys.has(key)) {
        mutuals += 1;
      } else {
        notFollowingBack += 1;
      }
    }

    let fans = 0;
    for (const u of snapshot.followers) {
      const key = u.id || u.username.toLowerCase();
      if (!followingKeys.has(key)) {
        fans += 1;
      }
    }

    return {
      followers: snapshot.followers.length,
      following: snapshot.following.length,
      notFollowingBack,
      fans,
      mutuals,
    };
  }

  window.IGTracerSnapshot = {
    dedupeUsers,
    buildSnapshot,
    computeQuickSummary,
  };
})();
