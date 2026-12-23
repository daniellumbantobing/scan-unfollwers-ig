import JSZip from "jszip";
import type { IGUser, SnapshotV1 } from "./types";

interface MetaExportItem {
  title?: string;
  string_list_data?: Array<{
    href?: string;
    value?: string;
    timestamp?: number;
  }>;
}

function extractUsernameFromHref(href?: string): string {
  if (!href || typeof href !== "string") return "";
  try {
    const url = new URL(href);
    const segments = url.pathname
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return "";
    // Handles both /_u/username and /username
    if (segments[0] === "_u" && segments[1]) {
      return segments[1];
    }
    return segments[0];
  } catch {
    return "";
  }
}

function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "").replace(/\/+$/, "");
}

function extractUsersFromMetaList(items: MetaExportItem[]): IGUser[] {
  const users: IGUser[] = [];
  for (const item of items) {
    const entry = item?.string_list_data?.[0];
    const fromValue = entry?.value && !entry.value.startsWith("http") ? entry.value : "";
    const fromTitle = item?.title && !item.title.startsWith("http") ? item.title : "";
    const fromHref = extractUsernameFromHref(entry?.href || entry?.value);
    const username = normalizeUsername(fromValue || fromTitle || fromHref);
    if (!username) continue;
    users.push({
      id: "",
      username,
      fullName: "",
      isVerified: false,
      avatarUrl: "",
    });
  }
  return users;
}

function extractMetaArray(parsed: unknown, preferredKey: string): MetaExportItem[] {
  if (Array.isArray(parsed)) {
    return parsed as MetaExportItem[];
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj[preferredKey])) {
      return obj[preferredKey] as MetaExportItem[];
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) {
        return val as MetaExportItem[];
      }
    }
  }
  return [];
}

function dedupeByUsername(users: IGUser[]): IGUser[] {
  const map = new Map<string, IGUser>();
  for (const u of users) {
    const key = u.username.toLowerCase();
    if (!key) continue;
    map.set(key, u);
  }
  return Array.from(map.values());
}

export async function parseInstagramExportZip(
  file: ArrayBuffer | Uint8Array | Blob,
  accountUsername = "instagram_export"
): Promise<SnapshotV1> {
  const zip = await JSZip.loadAsync(file);
  const paths = Object.keys(zip.files);

  const followerPaths = paths.filter((p) =>
    /(^|\/)followers(_\d+)?\.json$/i.test(p)
  );
  const followingPaths = paths.filter((p) =>
    /(^|\/)following(_\d+)?\.json$/i.test(p)
  );

  if (followerPaths.length === 0 && followingPaths.length === 0) {
    throw new Error(
      "File followers_1.json atau following.json tidak ditemukan di dalam ZIP. Pastikan Anda mengunduh data Instagram dalam format JSON."
    );
  }

  let followers: IGUser[] = [];
  for (const path of followerPaths) {
    const rawText = await zip.files[path].async("text");
    const parsed = JSON.parse(rawText);
    const list = extractMetaArray(parsed, "relationships_followers");
    followers = followers.concat(extractUsersFromMetaList(list));
  }

  let following: IGUser[] = [];
  for (const path of followingPaths) {
    const rawText = await zip.files[path].async("text");
    const parsed = JSON.parse(rawText);
    const list = extractMetaArray(parsed, "relationships_following");
    following = following.concat(extractUsersFromMetaList(list));
  }

  // Try to detect username from personal_information.json if available
  let detectedUsername = accountUsername;
  const personalPath = paths.find((p) =>
    /personal_information\.json$/i.test(p)
  );
  if (personalPath) {
    try {
      const personal = JSON.parse(await zip.files[personalPath].async("text"));
      const val =
        personal?.profile_user?.[0]?.string_map_data?.Username?.value;
      if (typeof val === "string" && val.trim()) {
        detectedUsername = val.trim();
      }
    } catch {
      // ignore optional personal info parse error
    }
  }

  const uniqueFollowers = dedupeByUsername(followers);
  const uniqueFollowing = dedupeByUsername(following);

  return {
    version: 1,
    scannedAt: new Date().toISOString(),
    source: "ig-export-zip",
    account: {
      id: "",
      username: detectedUsername,
      fullName: detectedUsername,
      followersCount: uniqueFollowers.length,
      followingCount: uniqueFollowing.length,
    },
    followers: uniqueFollowers,
    following: uniqueFollowing,
  };
}

export function validateSnapshotJson(data: unknown): SnapshotV1 {
  if (!data || typeof data !== "object") {
    throw new Error("Format JSON tidak valid.");
  }
  const obj = data as Partial<SnapshotV1>;
  if (
    obj.version !== 1 ||
    !obj.account ||
    !Array.isArray(obj.followers) ||
    !Array.isArray(obj.following)
  ) {
    throw new Error(
      "File JSON tidak sesuai format Snapshot v1 (harus memiliki version: 1, account, followers, dan following)."
    );
  }
  return {
    version: 1,
    scannedAt: obj.scannedAt || new Date().toISOString(),
    source: obj.source || "json-import",
    account: {
      id: String(obj.account.id || ""),
      username: String(obj.account.username || "unknown"),
      fullName: String(obj.account.fullName || ""),
      followersCount: obj.followers.length,
      followingCount: obj.following.length,
    },
    followers: obj.followers.map((u) => ({
      id: String(u.id || ""),
      username: String(u.username || ""),
      fullName: String(u.fullName || ""),
      isVerified: Boolean(u.isVerified),
      avatarUrl: String(u.avatarUrl || ""),
    })),
    following: obj.following.map((u) => ({
      id: String(u.id || ""),
      username: String(u.username || ""),
      fullName: String(u.fullName || ""),
      isVerified: Boolean(u.isVerified),
      avatarUrl: String(u.avatarUrl || ""),
    })),
  };
}
