(() => {
  const IG_APP_ID = "936619743392459";
  const GRAPHQL_HASHES = {
    followers: "c76146de99bb02f6415203be841dd25a",
    following: "d04b0a864b4b54837c0d870b0e77e076",
  };
  const PROFILE_CACHE_KEY = "ig_tracer_profile_cache";
  const PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;

  function getCookie(name) {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  }

  function extractFromDom() {
    let userId = "";
    let username = "";
    try {
      const html = document.documentElement?.innerHTML || "";
      const idMatch =
        html.match(/"viewerId"\s*:\s*"(\d+)"/) ||
        html.match(/"USER_ID"\s*:\s*"(\d+)"/) ||
        html.match(/"actorID"\s*:\s*"(\d+)"/);
      if (idMatch) userId = idMatch[1];

      const userMatch =
        html.match(/"username"\s*:\s*"([a-zA-Z0-9._]+)"[^}]{0,200}"viewer"/) ||
        html.match(/"viewer"\s*:\s*\{[^}]{0,300}"username"\s*:\s*"([a-zA-Z0-9._]+)"/);
      if (userMatch) username = userMatch[1];

      // Fallback: check Profile / Profil link in IG left sidebar
      if (!username) {
        const navLinks = document.querySelectorAll('a[href^="/"]');
        const reserved = new Set([
          "",
          "explore",
          "reels",
          "direct",
          "accounts",
          "notifications",
          "stories",
          "create",
        ]);
        for (const link of navLinks) {
          const href = (link.getAttribute("href") || "").replace(/^\/|\/$/g, "");
          if (!href || href.includes("/") || reserved.has(href.toLowerCase())) continue;
          const text = (link.textContent || "").trim().toLowerCase();
          const hasProfileImg = Boolean(
            link.querySelector('img[alt*="profile picture"], img[alt*="foto profil"], img[alt*="Profile"]')
          );
          if (hasProfileImg || text === "profile" || text === "profil") {
            username = href;
            break;
          }
        }
      }
    } catch {
      // ignore DOM parse errors
    }
    return { userId, username };
  }

  async function getSessionInfo() {
    let userId = getCookie("ds_user_id") || "";
    let csrfToken = getCookie("csrftoken") || "";
    let hasSession = Boolean(userId);

    try {
      const cookieRes = await chrome.runtime.sendMessage({ type: "GET_IG_COOKIES" });
      if (cookieRes?.ok) {
        if (!userId && cookieRes.userId) userId = cookieRes.userId;
        if (!csrfToken && cookieRes.csrfToken) csrfToken = cookieRes.csrfToken;
        if (cookieRes.hasSession) hasSession = true;
      }
    } catch {
      // Fallback to document.cookie & DOM
    }

    const domInfo = extractFromDom();
    if (!userId && domInfo.userId) {
      userId = domInfo.userId;
    }

    return {
      isLoggedIn: Boolean(userId && (csrfToken || hasSession)),
      userId: userId || "",
      csrfToken: csrfToken || "",
      domUsername: domInfo.username || "",
    };
  }

  function buildHeaders(csrfToken) {
    let wwwClaim = "0";
    try {
      wwwClaim = sessionStorage.getItem("www-claim-v2") || "0";
    } catch {
      wwwClaim = "0";
    }
    return {
      "x-ig-app-id": IG_APP_ID,
      "x-csrftoken": csrfToken,
      "x-requested-with": "XMLHttpRequest",
      "x-asbd-id": "129477",
      "x-ig-www-claim": wwwClaim,
      accept: "*/*",
    };
  }

  async function igFetchJson(url, csrfToken) {
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers: buildHeaders(csrfToken),
    });

    if (response.status === 429) {
      const err = new Error(
        "Instagram membatasi request sementara (HTTP 429). Tunggu 2–5 menit lalu klik Lanjutkan."
      );
      err.code = "RATE_LIMITED";
      throw err;
    }

    if (response.status === 401 || response.status === 403) {
      const err = new Error(
        "Sesi Instagram tidak valid atau memerlukan verifikasi ulang (HTTP " +
          response.status +
          ")."
      );
      err.code = "AUTH_ERROR";
      throw err;
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      const err = new Error(
        "Gagal membaca respon JSON dari Instagram (HTTP " + response.status + ")."
      );
      err.code = "PARSE_ERROR";
      throw err;
    }

    if (
      data?.message === "challenge_required" ||
      data?.message === "checkpoint_required" ||
      data?.checkpoint_url
    ) {
      const err = new Error(
        "Instagram meminta verifikasi keamanan (challenge). Scan dijeda otomatis."
      );
      err.code = "CHALLENGE_REQUIRED";
      throw err;
    }

    if (!response.ok) {
      const err = new Error(data?.message || `Request gagal (HTTP ${response.status}).`);
      err.code = "HTTP_ERROR";
      throw err;
    }

    return data;
  }

  async function fetchCurrentAccountProfile(userId, csrfToken, domUsername = "") {
    // 1. Check short-lived cache so opening popup doesn't spam Instagram API
    try {
      const cachedRes = await chrome.storage.local.get([PROFILE_CACHE_KEY]);
      const cached = cachedRes?.[PROFILE_CACHE_KEY];
      if (
        cached &&
        cached.id === String(userId) &&
        cached.profile?.followersCount > 0 &&
        Date.now() - cached.cachedAt < PROFILE_CACHE_TTL_MS
      ) {
        return cached.profile;
      }
    } catch {
      // ignore cache read error
    }

    let username = domUsername;
    let profile = null;

    // 2. If we have username from DOM, use Instagram's native web_profile_info endpoint
    if (username) {
      try {
        const data = await igFetchJson(
          `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
          csrfToken
        );
        const user = data?.data?.user;
        if (user) {
          profile = {
            id: String(user.id || userId),
            username: user.username || username,
            fullName: user.full_name || "",
            avatarUrl: user.profile_pic_url || "",
            followersCount: Number(user.edge_followed_by?.count || 0),
            followingCount: Number(user.edge_follow?.count || 0),
          };
        }
      } catch {
        // Fall through to graceful fallback
      }
    }

    // 3. Fallback: lightweight edit form endpoint to get username if DOM didn't have it
    if (!profile) {
      try {
        const editData = await igFetchJson(
          "https://www.instagram.com/api/v1/accounts/edit/web_form_data/",
          csrfToken
        );
        const formUsername = editData?.form_data?.username || username;
        const fullName = editData?.form_data?.first_name || "";
        if (formUsername) {
          username = formUsername;
          try {
            const webData = await igFetchJson(
              `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(formUsername)}`,
              csrfToken
            );
            const user = webData?.data?.user;
            if (user) {
              profile = {
                id: String(user.id || userId),
                username: user.username || formUsername,
                fullName: user.full_name || fullName,
                avatarUrl: user.profile_pic_url || "",
                followersCount: Number(user.edge_followed_by?.count || 0),
                followingCount: Number(user.edge_follow?.count || 0),
              };
            }
          } catch {
            profile = {
              id: String(userId),
              username: formUsername,
              fullName,
              avatarUrl: "",
              followersCount: 0,
              followingCount: 0,
            };
          }
        }
      } catch {
        // Ignore and use minimal profile so popup never gets locked out
      }
    }

    // 4. Ultimate fallback (zero extra API calls): still allow scanning by userId!
    if (!profile) {
      profile = {
        id: String(userId),
        username: username || `ig_${userId}`,
        fullName: "",
        avatarUrl: "",
        followersCount: 0,
        followingCount: 0,
      };
    }

    try {
      await chrome.storage.local.set({
        [PROFILE_CACHE_KEY]: {
          id: String(userId),
          cachedAt: Date.now(),
          profile,
        },
      });
    } catch {
      // ignore cache write error
    }

    return profile;
  }

  function normalizeUser(raw) {
    return {
      id: String(raw.pk || raw.id || ""),
      username: String(raw.username || ""),
      fullName: String(raw.full_name || ""),
      isVerified: Boolean(raw.is_verified),
      avatarUrl: String(raw.profile_pic_url || ""),
    };
  }

  async function fetchFriendshipGraphQL({ userId, csrfToken, type, count, maxId }) {
    const queryHash = GRAPHQL_HASHES[type];
    const variables = {
      id: String(userId),
      include_reel: false,
      fetch_mutual: false,
      first: count,
    };
    if (maxId) {
      variables.after = String(maxId);
    }
    const params = new URLSearchParams({
      query_hash: queryHash,
      variables: JSON.stringify(variables),
    });
    const url = `https://www.instagram.com/graphql/query/?${params.toString()}`;
    const data = await igFetchJson(url, csrfToken);

    const edgeContainer =
      type === "followers"
        ? data?.data?.user?.edge_followed_by
        : data?.data?.user?.edge_follow;

    if (!edgeContainer || !Array.isArray(edgeContainer.edges)) {
      return null;
    }

    const users = edgeContainer.edges
      .map((e) => e?.node)
      .filter(Boolean)
      .map(normalizeUser);

    const hasNext = Boolean(edgeContainer.page_info?.has_next_page);
    const nextMaxId =
      hasNext && edgeContainer.page_info?.end_cursor
        ? String(edgeContainer.page_info.end_cursor)
        : null;

    return { users, nextMaxId, totalCount: Number(edgeContainer.count || 0) };
  }

  async function fetchFriendshipRest({ userId, csrfToken, type, count, maxId }) {
    const endpoint = type === "followers" ? "followers" : "following";
    const params = new URLSearchParams({
      count: String(count),
      search_surface: "follow_list_page",
    });
    if (maxId) {
      params.set("max_id", String(maxId));
    }
    const url = `https://www.instagram.com/api/v1/friendships/${encodeURIComponent(userId)}/${endpoint}/?${params.toString()}`;
    const data = await igFetchJson(url, csrfToken);
    const users = Array.isArray(data?.users) ? data.users.map(normalizeUser) : [];
    const nextMaxId = data?.next_max_id ? String(data.next_max_id) : null;
    return { users, nextMaxId, totalCount: 0 };
  }

  async function fetchFriendshipBatch({ userId, csrfToken, type, count, maxId }) {
    // Primary: Instagram Web's native friendships REST endpoint (same as web Followers modal)
    try {
      return await fetchFriendshipRest({
        userId,
        csrfToken,
        type,
        count,
        maxId,
      });
    } catch (restErr) {
      // Do not retry with fallback if rate-limited, auth error, or challenge
      if (
        restErr?.code === "RATE_LIMITED" ||
        restErr?.code === "AUTH_ERROR" ||
        restErr?.code === "CHALLENGE_REQUIRED"
      ) {
        throw restErr;
      }

      // Fallback: GraphQL endpoint
      const gqlResult = await fetchFriendshipGraphQL({
        userId,
        csrfToken,
        type,
        count,
        maxId,
      });
      if (gqlResult) {
        return gqlResult;
      }
      throw restErr;
    }
  }

  window.IGTracerApi = {
    getSessionInfo,
    fetchCurrentAccountProfile,
    fetchFriendshipBatch,
  };
})();
